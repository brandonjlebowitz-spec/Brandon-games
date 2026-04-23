from __future__ import annotations

import html
import smtplib
from datetime import date
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from scraper import Job


def send_summary(
    new_jobs: dict[str, list[Job]],
    sender: str,
    password: str,
    recipients: list[str],
    subject_prefix: str = "[Job Tracker]",
) -> None:
    msg = MIMEMultipart("alternative")
    msg["Subject"] = _build_subject(new_jobs, subject_prefix)
    msg["From"] = sender
    msg["To"] = ", ".join(recipients)
    msg.attach(MIMEText(_build_plain_body(new_jobs), "plain"))
    msg.attach(MIMEText(_build_html_body(new_jobs), "html"))
    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
        server.login(sender, password)
        server.sendmail(sender, recipients, msg.as_string())


def send_no_new_jobs_email(
    sender: str,
    password: str,
    recipients: list[str],
    subject_prefix: str = "[Job Tracker]",
) -> None:
    today = date.today().isoformat()
    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"{subject_prefix} No new postings today ({today})"
    msg["From"] = sender
    msg["To"] = ", ".join(recipients)
    body = f"No new job postings were found in today's check ({today})."
    msg.attach(MIMEText(body, "plain"))
    with smtplib.SMTP_SSL("smtp.gmail.com", 465) as server:
        server.login(sender, password)
        server.sendmail(sender, recipients, msg.as_string())


def _build_subject(new_jobs: dict[str, list[Job]], prefix: str) -> str:
    today = date.today().isoformat()
    total = sum(len(jobs) for jobs in new_jobs.values())
    companies = ", ".join(new_jobs.keys())
    plural = "s" if total != 1 else ""
    return f"{prefix} {total} new job{plural} at {companies} ({today})"


def _build_html_body(new_jobs: dict[str, list[Job]]) -> str:
    today = date.today().isoformat()
    total = sum(len(jobs) for jobs in new_jobs.values())
    company_count = len(new_jobs)

    parts = [
        "<!DOCTYPE html><html><body>",
        f'<h2 style="font-family:sans-serif">New Job Postings — {today}</h2>',
        f'<p style="font-family:sans-serif">Found <strong>{total}</strong> new posting{"s" if total != 1 else ""} '
        f'across <strong>{company_count}</strong> {"company" if company_count == 1 else "companies"}.</p>',
    ]

    for company, jobs in new_jobs.items():
        parts.append(
            f'<h3 style="font-family:sans-serif;margin-top:24px">'
            f'{html.escape(company)} <span style="color:#666;font-weight:normal">({len(jobs)} new)</span></h3>'
        )
        parts.append('<ul style="font-family:sans-serif;line-height:1.8">')
        for job in jobs:
            title = html.escape(job.title)
            job_url = html.escape(job.url)
            loc = f' <span style="color:#666"> — {html.escape(job.location)}</span>' if job.location else ""
            parts.append(f'<li><a href="{job_url}">{title}</a>{loc}</li>')
        parts.append("</ul>")

    parts.append('<hr style="margin-top:32px">')
    parts.append(
        '<p style="font-family:sans-serif;color:#999;font-size:12px">'
        "Sent by job-tracker. Edit <code>job-tracker/config.yaml</code> to change settings.</p>"
    )
    parts.append("</body></html>")
    return "\n".join(parts)


def _build_plain_body(new_jobs: dict[str, list[Job]]) -> str:
    today = date.today().isoformat()
    total = sum(len(jobs) for jobs in new_jobs.values())
    lines = [
        f"NEW JOB POSTINGS — {today}",
        "=" * 40,
        f"Total: {total} new posting{'s' if total != 1 else ''}",
        "",
    ]
    for company, jobs in new_jobs.items():
        lines.append(f"{company.upper()} ({len(jobs)} new)")
        for job in jobs:
            loc_part = f" | {job.location}" if job.location else ""
            lines.append(f"  - {job.title}{loc_part}")
            lines.append(f"    {job.url}")
        lines.append("")
    return "\n".join(lines)
