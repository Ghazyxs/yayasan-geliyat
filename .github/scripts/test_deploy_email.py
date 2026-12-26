import json
import os
import unittest
from datetime import datetime, timezone
from unittest.mock import patch

import deploy_email
from monitor_email import last_status


def receipt(event, index, prefix="geliyat-deploy-"):
    return {"name": prefix + event, "id": index, "expired": False,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "workflow_run": {"head_branch": "main", "head_repository_id": 1}}


@patch.dict("os.environ", GITHUB_REPOSITORY="org/repo", GITHUB_REPOSITORY_ID="1",
            GITHUB_RUN_ID="123", GITHUB_RUN_ATTEMPT="2")
class DeploymentTest(unittest.TestCase):
    @patch("deploy_email.Path.write_text")
    @patch("monitor_email.smtplib.SMTP_SSL")
    @patch("monitor_email.subprocess.check_output")
    def test_fifty_successes_five_failures_and_recovery_send_two_emails(self, api, smtp, write):
        history = []
        for stage in [""] * 50 + ["ssh"] * 5 + ["", ""]:
            api.return_value = json.dumps([{"artifacts": history}])
            event = deploy_email.decision(stage)
            if event:
                with patch.dict(os.environ, SMTP_PASSWORD="dummy"):
                    deploy_email.send(event, stage)
                history.append(receipt(write.call_args.args[0] + "-2", len(history) + 1))
        sent = smtp.return_value.__enter__.return_value.send_message.call_args_list
        self.assertEqual([call.args[0]["Subject"] for call in sent], [
            "[Geliyat] Pembaruan website gagal",
            "[Geliyat] Pembaruan website kembali berhasil",
        ])
        self.assertEqual(write.call_count, 2)

    @patch("monitor_email.subprocess.check_output")
    def test_only_first_failure_and_recovery_notify(self, api):
        history = [receipt("down", 1, "geliyat-notified-")]
        for stage, expected in [("", ""), ("ci", "down"), ("build", ""),
                                ("migration", ""), ("", "up"), ("", ""), ("ssh", "down")]:
            api.return_value = json.dumps([{"artifacts": history}])
            self.assertEqual(deploy_email.decision(stage), expected)
            if expected:
                history.append(receipt(expected + "-2", len(history) + 1))
        self.assertEqual(last_status(history, "1"), "down")

    @patch("monitor_email.subprocess.check_output")
    def test_smtp_backoff_is_separate(self, api):
        history = [receipt("error-1", 1)]
        api.return_value = json.dumps([{"artifacts": history}])
        with self.assertRaises(SystemExit):
            deploy_email.decision("sync")
        self.assertEqual(last_status(history, "1"), "up")

    def test_mail_has_fixed_stage_no_logs_or_attachments(self):
        for stage, label in [("ci", "CI"), ("build", "frontend"), ("ssh", "SSH"),
                             ("composer", "Composer"), ("sync", "aset"), ("migration", "migrasi")]:
            mail = deploy_email.message("down", stage)
            self.assertIn(label, mail.get_content())
            self.assertIn("WIB", mail.get_content())
            self.assertIn("org/repo/actions/runs/123/attempts/2", mail.get_content())
            self.assertEqual(mail["To"], "admin@geliyat.or.id")
            self.assertEqual(mail.get_content_type(), "text/plain")
            self.assertFalse(mail.is_multipart())
        self.assertIn("PENTING", mail["Subject"])
        self.assertIn("berhasil", deploy_email.message("up", "")["Subject"])
        with self.assertRaises(ValueError):
            deploy_email.message("up", "build")

    @patch.dict("os.environ", SMTP_PASSWORD="dummy")
    @patch("deploy_email.Path.write_text")
    @patch("deploy_email.deliver", side_effect=SystemExit("SMTP gagal"))
    def test_failed_send_never_writes_delivery_receipt(self, deliver, write):
        with self.assertRaises(SystemExit):
            deploy_email.send("down", "build")
        write.assert_not_called()
