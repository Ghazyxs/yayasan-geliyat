import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from monitor import check, main


class MonitorTest(unittest.TestCase):
    @patch("monitor.probe")
    def test_github_reports_only_confirmed_paths_and_no_false_recovery(self, probe):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "output"
            with patch.dict("os.environ", GITHUB_OUTPUT=str(output), FIRST_FAILURES='{"/":"HTTP 503"}'):
                probe.return_value = {"/up": "Timeout (TCP)"}
                self.assertEqual(main(), 2)
                self.assertFalse(output.exists())
                probe.return_value["/"] = "HTTP 503"
                self.assertEqual(main(), 2)
                self.assertEqual(output.read_text(), 'failed=/\ndetails={"/": "HTTP 503"}\n')

    @patch("monitor.subprocess.run")
    def test_response(self, run):
        run.return_value.returncode = 0
        page = b'<script data-page="app">{"component":"public\\/donasi"}</script>/build/assets/app-a.js'
        timings = b" 0.01 0.02 0.03 0.04 0.05"
        run.return_value.stdout = page + b"\n200" + timings
        self.assertIsNone(check("/donasi"))
        self.assertTrue(check("/"))
        for body in (b"Maintenance\n200", b"Application up\n503", b"\n302"):
            run.return_value.stdout = body + timings
            self.assertTrue(check("/up"))
        run.return_value.stdout = b"Error\n200" + timings
        self.assertTrue(check("/donasi"))
        run.return_value.returncode = 28
        self.assertTrue(check("/up"))

    @patch("monitor.subprocess.run")
    def test_timeout_stage_without_leaking_response(self, run):
        run.return_value.returncode = 28
        for times, stage in [(b"0 0 0 0", "DNS"), (b"1 0 0 0", "TCP"),
                             (b"1 2 0 0", "TLS"), (b"1 2 3 0", "respons"),
                             (b"1 2 3 4", "unduhan")]:
            run.return_value.stdout = b"private\n000 " + times + b" 15"
            with patch("builtins.print") as log:
                error = check("/up")
                self.assertIn("Timeout", error)
                self.assertIn(stage, error)
                self.assertNotIn("private", str(log.call_args))
        run.return_value.returncode = 60
        self.assertIn("sertifikat", check("/up"))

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
