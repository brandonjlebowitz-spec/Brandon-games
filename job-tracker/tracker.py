#!/usr/bin/env python3
from __future__ import annotations

import json
import logging
import os
import sys
from pathlib import Path

import yaml

from emailer import send_no_new_jobs_email, send_summary
from scraper import Job, scrape_all

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

CONFIG_PATH = Path(__file__).parent / "config.yaml"
SEEN_JOBS_PATH = Path(__file__).parent / "seen_jobs.json"


def load_config(path: Path = CONFIG_PATH) -> dict:
    if not path.exists():
        logger.error("Config file not found: %s", path)
        sys.exit(1)
    with open(path) as f:
        cfg = yaml.safe_load(f)
    for key in ("companies", "email"):
        if not cfg or key not in cfg:
            logger.error("Missing required config key: '%s'", key)
            sys.exit(1)
    if not cfg["companies"]:
        logger.error("Config 'companies' list is empty — add at least one company")
        sys.exit(1)
    return cfg


def load_seen_jobs(path: Path = SEEN_JOBS_PATH) -> dict[str, set[str]]:
    if not path.exists():
        return {}
    try:
        with open(path) as f:
            data = json.load(f)
        return {company: set(ids) for company, ids in data.items()}
    except (json.JSONDecodeError, ValueError) as exc:
        logger.error("seen_jobs.json is corrupted (%s) — resetting to empty", exc)
        return {}


def save_seen_jobs(seen: dict[str, set[str]], path: Path = SEEN_JOBS_PATH) -> None:
    serializable = {company: sorted(ids) for company, ids in seen.items()}
    tmp = path.with_suffix(".json.tmp")
    with open(tmp, "w") as f:
        json.dump(serializable, f, indent=2)
        f.write("\n")
    os.replace(tmp, path)


def find_new_jobs(
    scraped: dict[str, list[Job]],
    seen: dict[str, set[str]],
) -> dict[str, list[Job]]:
    new: dict[str, list[Job]] = {}
    for company, jobs in scraped.items():
        seen_ids = seen.get(company, set())
        fresh = [j for j in jobs if j.unique_id not in seen_ids]
        if fresh:
            new[company] = fresh
    return new


def update_seen(
    seen: dict[str, set[str]],
    new_jobs: dict[str, list[Job]],
) -> dict[str, set[str]]:
    updated = {company: set(ids) for company, ids in seen.items()}
    for company, jobs in new_jobs.items():
        updated.setdefault(company, set())
        for job in jobs:
            updated[company].add(job.unique_id)
    return updated


def main() -> None:
    cfg = load_config()
    seen = load_seen_jobs()

    sender = os.environ.get("GMAIL_SENDER", cfg["email"].get("sender", ""))
    password = os.environ.get("GMAIL_APP_PASSWORD", "")
    raw_recipients = os.environ.get("RECIPIENT_EMAILS", "")
    recipients = [r.strip() for r in raw_recipients.split(",") if r.strip()]
    subject_prefix = cfg["email"].get("subject_prefix", "[Job Tracker]")
    send_if_empty = cfg["email"].get("send_if_no_new_jobs", False)

    if not sender or not password or not recipients:
        logger.error(
            "Missing email credentials. Set GMAIL_SENDER, GMAIL_APP_PASSWORD, "
            "and RECIPIENT_EMAILS environment variables (or GitHub Secrets)."
        )
        sys.exit(1)

    scraped = scrape_all(cfg["companies"])

    new_jobs = find_new_jobs(scraped, seen)
    total_new = sum(len(jobs) for jobs in new_jobs.values())

    if total_new == 0:
        logger.info("No new jobs found.")
        if send_if_empty:
            try:
                send_no_new_jobs_email(sender, password, recipients, subject_prefix)
                logger.info("Sent 'no new jobs' email to %s", recipients)
            except Exception as exc:
                logger.error("Failed to send email: %s", exc)
                sys.exit(1)
        return

    logger.info("Found %d new job(s) across %d company/companies.", total_new, len(new_jobs))

    updated_seen = update_seen(seen, new_jobs)
    save_seen_jobs(updated_seen)
    logger.info("Updated seen_jobs.json")

    try:
        send_summary(new_jobs, sender, password, recipients, subject_prefix)
        logger.info("Email sent to %s", recipients)
    except Exception as exc:
        logger.error("Failed to send email: %s", exc)
        sys.exit(1)


if __name__ == "__main__":
    main()
