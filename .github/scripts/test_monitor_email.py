import json
import smtplib
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

from monitor_email import decide, last_status, message, send


def receipt(status, number, branch="main"):
    return {"name": "geliyat-notified-" + status, "expired": False, "id": number,
            "created_at": f"2026-12-{number:02d}", "workflow_run": {
                "head_branch": branch, "head_repository_id": 1}}


class EmailTest(unittest.TestCase):
    def test_timeout_is_not_reported_as_confirmed_outage(self):
        mail = message("down", "/up", {"/up": "Timeout (TCP)"})
        self.assertIn("Timeout", mail["Subject"])
        self.assertIn("TCP", mail.get_content())
        self.assertIn("GitHub", mail.get_content())
        mail = message("down", "/", {"/": "HTTP 503"}, "Hostinger")
        self.assertIn("HTTP 503", mail.get_content())
        self.assertIn("Hostinger", mail.get_content())

    def test_backoff_does_not_replace_delivery_receipt(self):
        failure = receipt("error", 2)
        events = [failure, receipt("down", 1)]
        failure["created_at"] = "2020-01-01T00:00:00Z"
        self.assertEqual(last_status(events, "1"), "down")
        failure["created_at"] = datetime.now(timezone.utc).isoformat()
        with self.assertRaises(SystemExit):
            last_status(events, "1")

    @patch.dict("os.environ", GITHUB_REPOSITORY="org/repo", GITHUB_REPOSITORY_ID="1")
    @patch("monitor_email.subprocess.check_output")
    def test_incident_and_recovery(self, api):
        events = []
        for failed, expected in [("", ""), ("/", "down"), ("/donasi", ""),
                                 ("", "up"), ("", ""), ("/up", "down")]:
            api.return_value = json.dumps([{"artifacts": [receipt("down", 30, "feature")]},
                                           {"artifacts": events}])
            self.assertEqual(decide(failed, False), expected)
            if expected:
                events.insert(0, receipt(expected, len(events) + 1))

    @patch.dict("os.environ", SMTP_PASSWORD="dummy")
    @patch("monitor_email.Path.write_text")
    @patch("monitor_email.smtplib.SMTP_SSL")
    def test_delivery_records_incident(self, connect, write):
        send("down", "/donasi")
        mail = connect.return_value.__enter__.return_value.send_message.call_args.args[0]
        self.assertIn("Donasi", mail.get_content())
        self.assertIn("WIB", mail.get_content())
        write.assert_called_once_with("down", encoding="utf-8")

    @patch.dict("os.environ", SMTP_PASSWORD="dummy")
    @patch("monitor_email.Path.write_text")
    @patch("monitor_email.smtplib.SMTP_SSL")
    def test_test_email_does_not_change_state(self, connect, write):
        send(decide("", True), "")
        mail = connect.return_value.__enter__.return_value.send_message.call_args.args[0]
        self.assertIn("UJI", mail["Subject"])
        self.assertEqual(mail["To"], "admin@geliyat.or.id")
        self.assertEqual(mail["From"], "humas@geliyat.or.id")
        write.assert_not_called()

    @patch.dict("os.environ", SMTP_PASSWORD="dummy")
    @patch("monitor_email.Path.write_text")
    @patch("monitor_email.smtplib.SMTP_SSL")
    def test_failed_delivery_does_not_record_success(self, connect, write):
        connect.return_value.__enter__.return_value.login.side_effect = (
            smtplib.SMTPAuthenticationError(535, b"private"))
        with self.assertRaisesRegex(SystemExit, "SMTPAuthenticationError$"):
            send("down", "/donasi")
        write.assert_not_called()
