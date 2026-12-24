"""Notify only on confirmed changes. Never log SMTP replies or credentials."""
import json
import os
import smtplib
import ssl
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path


SENDER = "humas@geliyat.or.id"
RECIPIENT = "admin@geliyat.or.id"
PAGES = {"/": "Beranda", "/donasi": "Donasi", "/up": "Kesehatan aplikasi"}


def last_status(artifacts, repo_id):
    receipts = []
    for item in artifacts:
        if not item["name"].startswith("geliyat-notified-") or item["expired"]:
            continue
        run = item["workflow_run"]
        if run["head_branch"] != "main" or str(run["head_repository_id"]) != repo_id:
            continue
        if item["name"] == "geliyat-notified-error":
            when = datetime.fromisoformat(item["created_at"].replace("Z", "+00:00"))
            if datetime.now(timezone.utc) - when < timedelta(hours=1):
                raise SystemExit("SMTP gagal sebelumnya. Tunda pengiriman otomatis selama satu jam.")
        elif item["name"] in ("geliyat-notified-up", "geliyat-notified-down"):
            receipts.append(item)
    if not receipts:
        return "up"
    latest = max(receipts, key=lambda item: (item["created_at"], item["id"]))
    return latest["name"].removeprefix("geliyat-notified-")


def decide(failed, test):
    if test:
        return "test"
    repo = os.environ["GITHUB_REPOSITORY"]
    pages = json.loads(subprocess.check_output([
        "gh", "api", "--paginate", "--slurp", f"repos/{repo}/actions/artifacts?per_page=100",
    ], timeout=45))
    previous = last_status([a for page in pages for a in page["artifacts"]],
                           os.environ["GITHUB_REPOSITORY_ID"])
    current = "down" if failed else "up"
    return current if previous != current else ""


def message(event, failed):
    mail = EmailMessage()
    mail["From"] = SENDER
    mail["To"] = RECIPIENT
    if event == "test":
        subject = "UJI — Notifikasi pemantauan website"
        body = "Ini email uji dari pemantauan Geliyat. Tidak ada tindakan yang diperlukan."
    elif event == "down" and failed:
        subject = "Gangguan akses website terdeteksi"
        pages = ", ".join(PAGES[path] for path in failed.split(","))
        body = (f"Pemeriksaan ulang geliyat.or.id gagal untuk: {pages}.\n"
                "Mohon cek akses website dan hubungi penanggung jawab teknis jika masih bermasalah.")
    elif event == "up" and not failed:
        subject = "Website kembali dapat diakses"
        body = "Beranda, halaman donasi, dan pemeriksaan kesehatan geliyat.or.id kembali normal."
    else:
        raise ValueError("Status tidak sesuai")
    now = datetime.now(timezone(timedelta(hours=7)))
    mail["Subject"] = "[Geliyat] " + subject
    mail.set_content(f"{body}\n\nWaktu pemeriksaan: {now:%d-%m-%Y %H:%M} WIB\n")
    return mail


def send(event, failed):
    mail = message(event, failed)
    password = os.environ.pop("SMTP_PASSWORD")
    if not password:
        raise SystemExit("SMTP_PASSWORD belum tersedia.")
    try:
        with smtplib.SMTP_SSL("smtp.hostinger.com", 465, timeout=20,
                              context=ssl.create_default_context()) as smtp:
            smtp.login(SENDER, password)
            smtp.send_message(mail)
    except OSError as error:
        raise SystemExit(f"Pengiriman SMTP gagal: {type(error).__name__}") from None
    if event != "test":
        Path("receipt.txt").write_text(event, encoding="utf-8")


if __name__ == "__main__":
    failed = os.environ["FAILED_PATHS"]
    if sys.argv[1] == "decide":
        event = decide(failed, os.environ.get("TEST_EMAIL") == "true")
        print("Notifikasi:", event or "tidak ada perubahan")
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print("event=" + event, file=output)
    elif sys.argv[1] == "send":
        send(os.environ["EVENT"], failed)
        print("Email diterima server SMTP:", os.environ["EVENT"])
    else:
        raise SystemExit("Perintah tidak dikenal")
