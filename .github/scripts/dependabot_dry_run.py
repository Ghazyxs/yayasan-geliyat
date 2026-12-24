"""Read-only evaluation. Never install or execute anything from the PR."""
import base64
import json
import os
import re
import subprocess


PACKAGES = {
    "composer.lock": {"doctrine/deprecations", "symfony/polyfill-mbstring",
                      "symfony/polyfill-intl-grapheme"},
    "package-lock.json": {"clsx", "tailwind-merge", "class-variance-authority"},
}
VERSION = r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"


def version(text):
    if not re.fullmatch(VERSION, text):
        return None
    return tuple(map(int, text.split(".")))


def without(data, *keys):
    return {k: v for k, v in data.items() if k not in keys}


def lock_update(path, before, after):
    if path not in PACKAGES or without(before, "packages") != without(after, "packages"):
        return None
    npm = path == "package-lock.json"
    old, new = before["packages"], after["packages"]
    if npm:
        if old.keys() != new.keys():
            return None
        keys = [key for key in old if old[key] != new[key]]
    else:
        if len(old) != len(new):
            return None
        keys = [i for i in range(len(old)) if old[i] != new[i]]
    if len(keys) != 1:
        return None

    key = keys[0]
    a, b = old[key], new[key]
    name = key.removeprefix("node_modules/") if npm else b["name"]
    if name not in PACKAGES[path]:
        return None
    previous, current = a["version"], b["version"]
    if not npm:
        previous, current = previous.removeprefix("v"), current.removeprefix("v")
    x, y = version(previous), version(current)
    if not x or not y or not x[0] or x[:2] != y[:2] or y <= x:
        return None

    if npm:
        fields = ("version", "resolved", "integrity")
        if (key != f"node_modules/{name}" or b.get("hasInstallScript")
                or b["resolved"] != f"https://registry.npmjs.org/{name}/-/{name}-{current}.tgz"
                or not re.fullmatch(r"sha512-[A-Za-z0-9+/]{86}==", b["integrity"])
                or a["integrity"] == b["integrity"]):
            return None
    else:
        fields = ("version", "source", "dist", "time", "published-time")
        ref = b["source"]["reference"]
        if (not re.fullmatch("[a-f0-9]{40}", ref) or ref == a["source"]["reference"]
                or b["source"] != {"type": "git", "url": f"https://github.com/{name}.git", "reference": ref}
                or b["dist"]["type"] != "zip" or b["dist"]["reference"] != ref
                or b["dist"]["url"] != f"https://api.github.com/repos/{name}/zipball/{ref}"
                or without(a["dist"], "url", "reference") != without(b["dist"], "url", "reference")):
            return None
    if without(a, *fields) == without(b, *fields):
        return name, previous, current
    return None


def fixes_alert(alert, path, update):
    name, previous, current = update
    dep = alert["dependency"]
    vuln = alert["security_vulnerability"]
    advisory = alert["security_advisory"]
    ecosystem = "npm" if path == "package-lock.json" else "composer"
    # Only support unambiguous ranges; more complex advisories require review.
    match = re.fullmatch(rf"(?:>=\s*({VERSION}),\s*)?<\s*({VERSION})", vuln["vulnerable_version_range"])
    return bool(match and alert["state"] == "open" and not advisory.get("withdrawn_at")
                and re.fullmatch(r"GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}", advisory["ghsa_id"])
                and dep["manifest_path"] == path and dep["package"]["ecosystem"] == ecosystem
                and dep["package"]["name"] == name
                and (vuln["first_patched_version"] or {}).get("identifier") == current == match[2]
                and version(previous) < version(current)
                and (not match[1] or version(previous) >= version(match[1])))


def bot(user):
    return bool(user and user.get("id") == 49699333 and user.get("login") == "dependabot[bot]")


def evaluate(pr, commit, base, path, update, alerts, ci_ok, deploy_ok):
    reasons = []
    if (not bot(pr["user"]) or pr["state"] != "open" or pr["draft"] is not False
            or pr["base"]["ref"] != "main" or pr["base"]["sha"] != base
            or pr["head"]["repo"]["full_name"] != pr["base"]["repo"]["full_name"]):
        reasons.append("Identitas atau target PR tidak memenuhi syarat")
    if (pr["commits"] != 1 or not commit or not bot(commit["author"])
            or not commit["commit"]["verification"]["verified"]
            or commit["sha"] != pr["head"]["sha"]
            or [p["sha"] for p in commit["parents"]] != [base]):
        reasons.append("Perlu satu commit Dependabot terverifikasi di atas main terbaru")
    if pr["mergeable"] is not True or pr["mergeable_state"] != "clean":
        reasons.append("Konflik atau status merge belum bersih")
    if pr["changed_files"] != 1 or path not in PACKAGES:
        reasons.append("Perubahan di luar satu lockfile")
    if not update:
        reasons.append("Tidak terbukti satu patch stabil dalam daftar izin")
    if alerts is None:
        reasons.append("Data alert tidak tersedia")
    elif not alerts or (update and not any(fixes_alert(a, path, update) for a in alerts)):
        reasons.append("Tidak ada alert terbuka yang cocok")
    if not ci_ok:
        reasons.append("CI terbaru belum terbukti lolos")
    if not deploy_ok:
        reasons.append("Deployment main belum terbukti sukses")
    return reasons


def get(endpoint):
    repo = os.environ["GITHUB_REPOSITORY"]
    return json.loads(subprocess.check_output(
        ["gh", "api", "--method", "GET", f"repos/{repo}/{endpoint}"], timeout=25,
    ))


def ci_passed(sha):
    runs = get(f"actions/workflows/tests.yml/runs?event=pull_request&head_sha={sha}&per_page=1")["workflow_runs"]
    if not runs or runs[0]["conclusion"] != "success" or runs[0]["head_sha"] != sha:
        return False
    jobs = get(f"actions/runs/{runs[0]['id']}/jobs")["jobs"]
    return ({"ci (8.4)", "ci (8.5)"} <= {j["name"] for j in jobs}
            and all(j["head_sha"] == sha and j["conclusion"] == "success" for j in jobs))


def inspect_pr(number, sha, base, alerts, deploy_ok):
    pr = get(f"pulls/{number}")
    if pr["head"]["sha"] != sha:
        return ["Commit berubah saat diperiksa"]
    commit = get(f"commits/{sha}") if pr["commits"] == 1 else None
    path = update = None
    if pr["changed_files"] == 1:
        files = get(f"pulls/{number}/files")
        if len(files) == 1 and files[0]["status"] == "modified":
            path = files[0]["filename"]
        if path in PACKAGES:
            locks = []
            for ref in (base, sha):
                file = get(f"contents/{path}?ref={ref}")
                if file["type"] != "file" or file["encoding"] != "base64":
                    return ["Lockfile tidak dapat diverifikasi"]
                locks.append(json.loads(base64.b64decode(file["content"])))
            update = lock_update(path, *locks)
    reasons = evaluate(pr, commit, base, path, update, alerts, ci_passed(sha), deploy_ok)
    if not reasons:
        latest = get(f"pulls/{number}")
        if (latest["head"]["sha"] != sha or latest["base"]["sha"] != base
                or latest["state"] != "open" or latest["draft"] is not False
                or latest["mergeable_state"] != "clean" or latest["base"]["ref"] != "main"):
            return ["PR berubah saat diperiksa"]
    return reasons


def main():
    base = get("branches/main")["commit"]["sha"]
    runs = get("actions/workflows/deploy-preview.yml/runs?branch=main&event=push&per_page=1")["workflow_runs"]
    deployed = bool(runs and runs[0]["head_sha"] == base and runs[0]["conclusion"] == "success")
    try:
        alerts = get("dependabot/alerts?state=open&per_page=100")
        if not isinstance(alerts, list) or len(alerts) >= 100:
            alerts = None
    except (subprocess.SubprocessError, ValueError):
        alerts = None
    lines = ["## Simulasi Dependabot — tanpa merge", "",
             f"Main: `{base[:8]}` · Alert terbuka: {len(alerts) if alerts is not None else 'tidak tersedia'}", ""]
    target = os.getenv("HEAD_SHA")
    pulls = get("pulls?state=open&base=main&per_page=100")
    if len(pulls) == 100:
        lines.append("Pemeriksaan terbatas pada 100 PR terbaru. Tinjau sisanya secara manual.")
    for item in pulls:
        number, sha = item["number"], item["head"]["sha"]
        if target and target != sha:
            continue
        if not bot(item["user"]):
            reasons = ["Pembuat bukan Dependabot"]
        else:
            try:
                reasons = inspect_pr(number, sha, base, alerts, deployed)
            except (subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError):
                reasons = ["Data GitHub atau lockfile tidak dapat diverifikasi"]
        decision = "MANUAL — " + "; ".join(reasons) if reasons else "ELIGIBLE (simulasi saja)"
        lines.append(f"- #{number} `{sha[:8]}`: {decision}")
    if not any(line.startswith("- #") for line in lines):
        lines.append("Tidak ada PR terbuka yang cocok dengan commit ini.")
    report = "\n".join(lines)
    print(report)
    if os.getenv("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            print(report, file=summary)


if __name__ == "__main__":
    main()
