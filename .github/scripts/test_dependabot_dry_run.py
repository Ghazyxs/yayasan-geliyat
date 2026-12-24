from copy import deepcopy
import unittest
from unittest.mock import patch

from dependabot_dry_run import ci_passed, evaluate, lock_update


def npm(version, digest):
    return {"packages": {"node_modules/clsx": {
        "version": version,
        "integrity": "sha512-" + digest * 86 + "==",
        "resolved": f"https://registry.npmjs.org/clsx/-/clsx-{version}.tgz",
    }}}


class PolicyTest(unittest.TestCase):
    def setUp(self):
        self.before = npm("2.1.1", "A")
        self.after = npm("2.1.2", "B")
        bot = {"id": 49699333, "login": "dependabot[bot]"}
        self.pr = {
            "state": "open", "draft": False, "user": bot, "commits": 1,
            "changed_files": 1, "mergeable_state": "clean", "mergeable": True,
            "head": {"sha": "head", "repo": {"full_name": "org/repo"}},
            "base": {"sha": "base", "repo": {"full_name": "org/repo"}, "ref": "main"},
        }
        self.commit = {"sha": "head", "parents": [{"sha": "base"}], "author": bot,
                       "commit": {"verification": {"verified": True}}}
        self.alert = {
            "state": "open", "security_advisory": {"ghsa_id": "GHSA-2345-6789-cfgh"},
            "dependency": {"manifest_path": "package-lock.json", "package": {"name": "clsx", "ecosystem": "npm"}},
            "security_vulnerability": {"first_patched_version": {"identifier": "2.1.2"},
                                       "vulnerable_version_range": ">= 2.0.0, < 2.1.2"},
        }

    def reasons(self, **changes):
        args = dict(pr=self.pr, commit=self.commit, base="base", path="package-lock.json",
                    update=lock_update("package-lock.json", self.before, self.after),
                    alerts=[self.alert], ci_ok=True, deploy_ok=True)
        return evaluate(**(args | changes))

    def test_verified_security_patch(self):
        self.assertEqual(self.reasons(), [])

    def test_ci_must_match_current_commit(self):
        run = {"id": 10, "head_sha": "head", "conclusion": "success"}
        jobs = [run | {"name": name} for name in ("ci (8.4)", "ci (8.5)")]
        for results, expected in [
            (jobs, True), (jobs[:1], False),
            ([jobs[0], jobs[1] | {"head_sha": "old"}], False),
            ([jobs[0], jobs[1] | {"conclusion": "skipped"}], False),
            ([jobs[0], jobs[1] | {"conclusion": "failure"}], False),
        ]:
            with patch("dependabot_dry_run.get", side_effect=[{"workflow_runs": [run]}, {"jobs": results}]):
                self.assertEqual(ci_passed("head"), expected)

    def test_incomplete_evidence(self):
        for changes in [dict(alerts=None), dict(alerts=[]), dict(base="stale"),
                        dict(ci_ok=False), dict(deploy_ok=False), dict(commit=None),
                        dict(path="package.json"), dict(update=None)]:
            with self.subTest(changes=changes):
                self.assertTrue(self.reasons(**changes))
        self.commit["commit"]["verification"]["verified"] = False
        self.assertTrue(self.reasons())

    def test_manual_pr_or_conflict(self):
        for change in [dict(user={"login": "human"}), dict(commits=2), dict(changed_files=2),
                       dict(draft=True), dict(mergeable_state="dirty"), dict(mergeable=None)]:
            self.assertTrue(self.reasons(pr=self.pr | change))

    def test_unrelated_or_inadequate_fix(self):
        self.assertTrue(self.reasons(update=("tailwind-merge", "2.1.1", "2.1.2")))
        self.assertTrue(self.reasons(alerts=[self.alert | {"state": "dismissed"}]))
        self.alert["security_vulnerability"]["vulnerable_version_range"] = "< 2.1.0"
        self.assertTrue(self.reasons())

    def test_version_boundaries(self):
        for old, new in [("2.1.1", "3.0.0"), ("2.1.1", "2.2.0"), ("0.1.1", "0.1.2"),
                         ("2.1.1", "2.1.2-rc.1"), ("2.1.1", "2.1.0")]:
            self.assertIsNone(lock_update("package-lock.json", npm(old, "A"), npm(new, "B")))

    def test_reject_other_changes(self):
        for change in [dict(hasInstallScript=True), dict(resolved="https://example.org/a.tgz"),
                       dict(integrity=""), dict(dependencies={"new": "1"})]:
            after = deepcopy(self.after)
            after["packages"]["node_modules/clsx"].update(change)
            self.assertIsNone(lock_update("package-lock.json", self.before, after))
        self.after["packages"]["node_modules/other"] = {}
        self.assertIsNone(lock_update("package-lock.json", self.before, self.after))

    def test_composer(self):
        def lock(version, ref):
            name = "doctrine/deprecations"
            return {"packages": [{"name": name, "version": version,
                "source": {"type": "git", "url": f"https://github.com/{name}.git", "reference": ref},
                "dist": {"type": "zip", "url": f"https://api.github.com/repos/{name}/zipball/{ref}",
                         "reference": ref}}]}
        before, after = lock("v1.2.0", "a"*40), lock("v1.2.1", "b"*40)
        self.assertEqual(lock_update("composer.lock", before, after), ("doctrine/deprecations", "1.2.0", "1.2.1"))
        after["packages"][0]["autoload"] = {"files": ["new.php"]}
        self.assertIsNone(lock_update("composer.lock", before, after))
