import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import monitor_hostinger as host


@patch("monitor_hostinger.time.sleep")
@patch("monitor_hostinger.probe")
@patch("monitor_hostinger.notify")
class HostingTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.state = Path(directory.name) / "monitor.json"

    def test_only_repeated_failures_and_one_recovery(self, notify, probe, sleep):
        first = {"/": "HTTP 503", "/up": "Timeout (TCP)"}
        second = {"/": "HTTP 503", "/donasi": "HTTP 504"}
        probe.side_effect = [first, second, first, second, first, {"/donasi": "HTTP 504"}, {}, {}]
        for _ in range(5):
            host.run(self.state)
        self.assertEqual([call.args for call in notify.call_args_list],
                         [("down", {"/": "HTTP 503"}), ("up", {})])

    def test_smtp_backoff_preserves_last_delivery(self, notify, probe, sleep):
        probe.return_value = {"/": "Timeout (TLS)"}
        notify.side_effect = OSError
        with patch("monitor_hostinger.time.time", return_value=10000):
            with self.assertRaises(OSError):
                host.run(self.state)
            host.run(self.state)
        self.assertEqual(notify.call_count, 1)
        notify.side_effect = None
        with patch("monitor_hostinger.time.time", return_value=13601):
            host.run(self.state)
        self.assertEqual(notify.call_count, 2)
        notify.assert_called_with("down", probe.return_value)
