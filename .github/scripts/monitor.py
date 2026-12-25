"""Report fixed paths, status and timings only. Never log website content or cookies."""
import json
import os
import re
import subprocess
import time
from pathlib import Path


PAGES = {"/up": None, "/": "welcome", "/donasi": "public/donasi"}


def check(path):
    result = subprocess.run([
        "curl", "--disable", "--silent", "--connect-timeout", "10", "--max-time", "15",
        "--max-filesize", "1048576", "--write-out",
        r"\n%{http_code} %{time_namelookup} %{time_connect} %{time_appconnect} "
        "%{time_starttransfer} %{time_total}",
        "https://geliyat.or.id" + path,
    ], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    body, _, metrics = result.stdout.rpartition(b"\n")
    status, *times = metrics.split()
    dns, tcp, tls, first, total = map(float, times)
    print(f"{path} curl={result.returncode} HTTP={int(status)} "
          f"detik kumulatif: DNS={dns} TCP={tcp} TLS={tls} TTFB={first} total={total}")
    if result.returncode == 28:
        for stage, elapsed in [("DNS", dns), ("TCP", tcp), ("TLS", tls), ("respons", first)]:
            if not elapsed:
                return f"Timeout ({stage})"
        return "Timeout (unduhan)"
    if result.returncode:
        return {6: "Resolusi DNS gagal", 7: "Koneksi gagal", 35: "Koneksi TLS gagal",
                60: "Verifikasi sertifikat TLS gagal"}.get(result.returncode, f"curl {result.returncode}")
    if status != b"200":
        return f"HTTP {int(status)}"
    if path == "/up":
        return None if b"Application up" in body else "Respons kesehatan tidak sesuai"

    page = re.search(rb'<script\b[^>]*\bdata-page="app"[^>]*>(.*?)</script>', body, re.S)
    if not page:
        return "Data halaman tidak ditemukan"
    try:
        data = json.loads(page[1])
    except ValueError:
        return "Data halaman tidak valid"
    if not isinstance(data, dict) or data.get("component") != PAGES[path]:
        return "Halaman tidak sesuai"
    if b"/build/assets/app-" not in body:
        return "Referensi aset tidak ditemukan"
    return None


def probe():
    lines = ["## Status website Geliyat", ""]
    failed = {}
    for path in PAGES:
        for attempt in range(1, 4):
            error = check(path)
            if not error:
                break
            if attempt < 3:
                time.sleep(10)
        if error:
            failed[path] = error
        lines.append(f"- `{path}`: {error or 'OK'} (percobaan {attempt})")
    report = "\n".join(lines)           
    print(report)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text(report, encoding="utf-8")
    return failed


def confirmed(first, second):
    return {path: error for path, error in second.items() if path in first}


def main():
    failed = probe()
    previous = os.getenv("FIRST_FAILURES")
    if failed and previous:
        failed = confirmed(json.loads(previous), failed)
        if not failed:
            print("Halaman yang gagal berbeda. Status sebelumnya dipertahankan.")
            return 2
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print("failed=" + ",".join(failed), file=output)
            print("details=" + json.dumps(failed), file=output)
    # Exit 2 requests a second probe. A script error (exit 1) must fail immediately.
    return 2 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
