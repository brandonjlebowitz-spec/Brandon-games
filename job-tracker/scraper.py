from __future__ import annotations

import logging
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse, urlunparse

import requests
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT = 15
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; JobTracker/1.0; +https://github.com)"}


@dataclass
class Job:
    title: str
    url: str
    location: str
    company: str
    unique_id: str


def scrape_all(companies: list[dict]) -> dict[str, list[Job]]:
    results: dict[str, list[Job]] = {}
    for cfg in companies:
        name = cfg.get("name", "<unnamed>")
        try:
            jobs = scrape_company(cfg)
            results[name] = jobs
            logger.info("Scraped %d jobs from %s", len(jobs), name)
        except Exception as exc:
            logger.warning("Failed to scrape %s: %s", name, exc)
            results[name] = []
    return results


def scrape_company(cfg: dict) -> list[Job]:
    company_type = cfg.get("type", "").lower()
    dispatch = {
        "greenhouse": scrape_greenhouse,
        "lever": scrape_lever,
        "workday": scrape_workday,
        "generic": scrape_generic,
    }
    if company_type not in dispatch:
        raise ValueError(f"Unknown company type '{company_type}'. Use: greenhouse, lever, workday, generic")
    return dispatch[company_type](cfg)


def scrape_greenhouse(cfg: dict) -> list[Job]:
    slug = cfg["slug"]
    url = f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"
    resp = make_request(url)
    data = resp.json()
    jobs = []
    for item in data.get("jobs", []):
        job_id = str(item["id"])
        location = item.get("location", {}).get("name", "") or ""
        jobs.append(Job(
            title=item["title"],
            url=item["absolute_url"],
            location=location,
            company=cfg["name"],
            unique_id=job_id,
        ))
    return jobs


def scrape_lever(cfg: dict) -> list[Job]:
    slug = cfg["slug"]
    url = f"https://api.lever.co/v0/postings/{slug}?mode=json"
    resp = make_request(url)
    data = resp.json()
    jobs = []
    for item in data:
        posting_id = item["id"]
        location = item.get("categories", {}).get("location", "") or ""
        jobs.append(Job(
            title=item["text"],
            url=item["hostedUrl"],
            location=location,
            company=cfg["name"],
            unique_id=posting_id,
        ))
    return jobs


def scrape_workday(cfg: dict) -> list[Job]:
    base_url = cfg["url"].rstrip("/")
    parsed = urlparse(base_url)

    # Derive tenant and job board from path: /en-US/{JobBoard}  or  /wday/...
    path_parts = [p for p in parsed.path.split("/") if p]

    # Try the Workday CXS REST API
    try:
        # Build CXS endpoint: {scheme}://{host}/wday/cxs/{tenant}/{board}/jobs
        # We extract tenant from subdomain (e.g. acme.wd5.myworkdayjobs.com → acme)
        host = parsed.hostname or ""
        tenant = host.split(".")[0]
        job_board = path_parts[-1] if path_parts else "jobs"
        cxs_url = f"{parsed.scheme}://{parsed.netloc}/wday/cxs/{tenant}/{job_board}/jobs"

        jobs: list[Job] = []
        offset = 0
        limit = 20

        while True:
            resp = make_request(
                cxs_url,
                method="POST",
                json={"limit": limit, "offset": offset, "searchText": "", "locations": [], "facets": {}},
                headers={**HEADERS, "Content-Type": "application/json"},
            )
            payload = resp.json()
            postings = payload.get("jobPostings", [])
            if not postings:
                break

            for item in postings:
                ext_path = item.get("externalPath", "")
                job_url = urljoin(base_url, ext_path)
                unique_id = normalize_url(ext_path) or normalize_url(job_url)
                jobs.append(Job(
                    title=item.get("title", ""),
                    url=job_url,
                    location=item.get("locationsText", "") or "",
                    company=cfg["name"],
                    unique_id=unique_id,
                ))

            total = payload.get("total", 0)
            offset += limit
            if offset >= total:
                break

        return jobs

    except Exception as exc:
        logger.warning("Workday CXS API failed for %s (%s), falling back to HTML parsing", cfg["name"], exc)
        return _scrape_workday_html(cfg, base_url)


def _scrape_workday_html(cfg: dict, base_url: str) -> list[Job]:
    resp = make_request(base_url)
    soup = BeautifulSoup(resp.text, "lxml")
    job_items = soup.select("li[data-automation-id='jobItem']")
    if not job_items:
        logger.warning("Workday HTML fallback: found 0 job items for %s — selectors may need updating", cfg["name"])
    jobs = []
    for item in job_items:
        title_el = item.select_one("a[data-automation-id='jobTitle']")
        if not title_el:
            continue
        title = title_el.get_text(strip=True)
        href = title_el.get("href", "")
        job_url = urljoin(base_url, href)
        location_el = item.select_one("dd[data-automation-id='location']")
        location = location_el.get_text(strip=True) if location_el else ""
        jobs.append(Job(
            title=title,
            url=job_url,
            location=location,
            company=cfg["name"],
            unique_id=normalize_url(job_url),
        ))
    return jobs


def scrape_generic(cfg: dict) -> list[Job]:
    url = cfg["url"]
    selectors = cfg.get("selectors", {})

    for required in ("job_container", "title", "link"):
        if required not in selectors:
            raise KeyError(f"Missing required selector '{required}' for generic company '{cfg['name']}'")

    resp = make_request(url)
    soup = BeautifulSoup(resp.text, "lxml")
    containers = soup.select(selectors["job_container"])
    if not containers:
        logger.warning("Generic scraper: 0 job containers found for %s — check 'job_container' selector", cfg["name"])

    jobs = []
    for container in containers:
        title_el = container.select_one(selectors["title"])
        link_el = container.select_one(selectors["link"])
        if not title_el or not link_el:
            continue
        title = title_el.get_text(strip=True)
        href = link_el.get("href", "")
        job_url = urljoin(url, href)

        location = ""
        if selectors.get("location"):
            loc_el = container.select_one(selectors["location"])
            if loc_el:
                location = loc_el.get_text(strip=True)

        jobs.append(Job(
            title=title,
            url=job_url,
            location=location,
            company=cfg["name"],
            unique_id=normalize_url(job_url),
        ))
    return jobs


def normalize_url(url: str) -> str:
    parsed = urlparse(url)
    clean = urlunparse((parsed.scheme, parsed.netloc, parsed.path.rstrip("/"), "", "", ""))
    return clean


def make_request(url: str, method: str = "GET", **kwargs) -> requests.Response:
    kwargs.setdefault("headers", HEADERS)
    kwargs.setdefault("timeout", REQUEST_TIMEOUT)
    resp = requests.request(method, url, **kwargs)
    resp.raise_for_status()
    return resp
