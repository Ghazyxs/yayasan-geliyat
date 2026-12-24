import unittest
from unittest.mock import patch

from monitor import check, main


class MonitorTest(unittest.TestCase):
    @patch("monitor.subprocess.run")
    def test_response(self, run):
        run.return_value.returncode = 0
        page = b'<script data-page="app">{"component":"public\\/donasi"}</script>/build/assets/app-a.js'
        run.return_value.stdout = page + b"200"
        self.assertIsNone(check("/donasi"))
        self.assertTrue(check("/"))
        for body in (b"Maintenance200", b"Application up503", b"302"):
            run.return_value.stdout = body
            self.assertTrue(check("/up"))
        run.return_value.stdout = b"Error200"
        self.assertTrue(check("/donasi"))
        run.return_value.returncode = 28
        self.assertTrue(check("/up"))

    @patch.dict("os.environ", {"GITHUB_STEP_SUMMARY": "", "GITHUB_OUTPUT": ""})
    @patch("monitor.time.sleep")
    @patch("monitor.check")
    def test_retry_and_report_failure(self, probe, sleep):
        probe.side_effect = ["HTTP 503", None, None, None]
        with patch("builtins.print"):
            self.assertEqual(main(), 0)
        sleep.assert_called_once_with(10)
        probe.side_effect = ["HTTP 503"] * 3 + [None, None]
        with patch("builtins.print"):
            self.assertEqual(main(), 2)
