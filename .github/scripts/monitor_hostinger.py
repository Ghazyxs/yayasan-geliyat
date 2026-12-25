"""Run from the deployed Laravel root under the Hostinger cron lock."""
import json
import subprocess
import time
from pathlib import Path

from monitor import confirmed, probe
from monitor_email import deliver, message


def notify(event, failures):
    mail = message(event, ",".join(failures), failures, "Hostinger")
    # Read the existing credential through a private pipe, never via cron arguments or logs.
    password = subprocess.check_output([
        "/opt/alt/php84/usr/bin/php", "-d", "display_errors=0", "-r",
        '$config = require "bootstrap/cache/config.php";'
        '$smtp = $config["mail"]["mailers"]["smtp"];'
        'if ($smtp["username"] !== "humas@geliyat.or.id") { exit(1); }'
        'echo $smtp["password"];',
    ], stderr=subprocess.DEVNULL, timeout=10)
    deliver(mail, password.decode("utf-8"))


def save(path, status, retry_at):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps({"status": status, "retry_at": retry_at}), encoding="utf-8")
    temp.replace(path)


def run(path):
    failures = probe()
    if failures:
        time.sleep(30)
        second = probe()
        failures = confirmed(failures, second)
        if second and not failures:
            print("Halaman yang gagal berbeda. Status sebelumnya dipertahankan.")
            return

    state = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {
        "status": "up", "retry_at": 0,
    }
    current = "down" if failures else "up"
    if current == state["status"] or time.time() < state["retry_at"]:
        return
    # Reserve the retry window before SMTP, including if cron is interrupted.
    save(path, state["status"], time.time() + 3600)
    notify(current, failures)
    save(path, current, 0)
    print("Email diterima server SMTP:", current)


if __name__ == "__main__":
    run(Path("storage/framework/monitor-hostinger.json"))
