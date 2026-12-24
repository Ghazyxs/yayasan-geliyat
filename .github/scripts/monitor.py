"""Only report fixed paths and status codes. Never log website content or cookies."""
import json
import os
import re
import subprocess
import time
from pathlib import Path


PAGES = {"/up": None, "/": "welcome", "/donasi": "public/donasi"}


def check(path):
    result = subprocess.run([
        "curl", "--disable", "--silent", "--connect-timeout", "5", "--max-time", "15",
        "--max-filesize", "1048576", "--write-out", "%{http_code}",
        "https://geliyat.or.id" + path,
    ], capture_output=True)
    if result.returncode:
        return f"curl {result.returncode}"
    body, status = result.stdout[:-3], result.stdout[-3:]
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


def main():
    lines = ["## Status website Geliyat", ""]
    failed = []
    for path in PAGES:
        for attempt in range(1, 4):
            error = check(path)
            if not error:
                break
            if attempt < 3:
                time.sleep(10)
        if error:
            failed.append(path)
        lines.append(f"- `{path}`: {error or 'OK'} (percobaan {attempt})")
    report = "\n".join(lines)
    print(report)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        Path(os.environ["GITHUB_STEP_SUMMARY"]).write_text(report, encoding="utf-8")
    if os.getenv("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as output:
            print("failed=" + ",".join(failed), file=output)
    # Exit 2 requests a second probe. A script error (exit 1) must fail immediately.
    return 2 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
