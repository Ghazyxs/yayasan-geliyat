import json
import smtplib
import unittest
from unittest.mock import patch

from monitor_email import decide, send


def receipt(status, number, branch="main"):
    return {"name": "geliyat-notified-" + status, "expired": False, "id": number,
            "created_at": f"2026-12-{number:02d}", "workflow_run": {
                "head_branch": branch, "head_repository_id": 1}}


class EmailTest(unittest.TestCase):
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
