"""Notify admin on deployment transitions, independently of website availability."""
import os
import sys
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from pathlib import Path

from monitor_email import RECIPIENT, SENDER, decide, deliver


STAGES = {
    "ci": "Pemeriksaan otomatis (CI) sebelum pemasangan",
    "setup": "Persiapan lingkungan deployment",
    "ssh": "Koneksi SSH ke Hostinger",
    "composer": "Instalasi dependensi PHP (Composer)",
    "build": "Pembuatan aset frontend",
    "remote": "Pembaruan aplikasi di Hostinger",
    "migration": "Pembaruan database (migrasi)",
    "sync": "Sinkronisasi aset ke Hostinger",
}


def decision(stage):
    return decide(bool(stage), False, prefix="geliyat-deploy-")


def message(event, stage):
    mail = EmailMessage()
    mail["From"] = SENDER
    mail["To"] = RECIPIENT
    if event == "down" and stage in STAGES:
        subject = "Pembaruan website gagal"
        advice = "Hubungi penanggung jawab teknis untuk memeriksa kegagalan ini."
        if stage == "migration":
            subject = "PENTING — " + subject
            advice = "Segera hubungi penanggung jawab teknis. Periksa database sebelum mencoba kembali."
        body = f"Tahap: {STAGES[stage]}.\n{advice}"
    elif event == "up" and not stage:
        subject = "Pembaruan website kembali berhasil"
        body = "Pemasangan versi terbaru di Hostinger berhasil setelah kegagalan sebelumnya."
    else:
        raise ValueError("Status deployment tidak sesuai")
    now = datetime.now(timezone(timedelta(hours=7)))
    link = (f"https://github.com/{os.environ['GITHUB_REPOSITORY']}/actions/runs/"
            f"{os.environ['GITHUB_RUN_ID']}/attempts/{os.environ['GITHUB_RUN_ATTEMPT']}")
    mail["Subject"] = "[Geliyat] " + subject
    mail.set_content(f"{body}\n\nWaktu laporan: {now:%d-%m-%Y %H:%M} WIB\nDetail teknis: {link}\n")
    return mail


def send(event, stage):
    deliver(message(event, stage), os.environ.pop("SMTP_PASSWORD"))
    Path("deploy-receipt.txt").write_text(event, encoding="utf-8")


if __name__ == "__main__":
    stage = os.environ["FAILED_STAGE"]
    if sys.argv[1] == "decide":
        event = decision(stage)
        print("Notifikasi deployment:", event or "tidak ada perubahan")
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print("event=" + event, file=output)
    elif sys.argv[1] == "send":
        send(os.environ["EVENT"], stage)
    else:
        raise SystemExit("Perintah tidak dikenal")
