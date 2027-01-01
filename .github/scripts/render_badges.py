#!/usr/bin/env python3
"""Render Quorum's dynamic badges as Warp-style SVG plates.

Matches the static badge design in .github/badges/ (warm-carbon flat plate,
hairline border, tight 4px radius, warm label icon, uppercase monospace label,
off-white value, no gradients or neon accents).
The GitHub Actions "Badges" workflow runs this script to validate rendering.
Badge SVGs are committed snapshots in `.github/badges/` on `main` (the only
branch); refresh them locally before a release and commit the result.

Usage:
  python .github/scripts/render_badges.py --out dist-badges
  python .github/scripts/render_badges.py --static --out .github/badges
  python .github/scripts/render_badges.py --self-test
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

# ---------------------------------------------------------------------------
# Warp palette: warm carbon plate, off-white value, warm hairline, muted label.
# Tones below are low-chroma neutrals / earth tints only (no neon accents).
# ---------------------------------------------------------------------------
CARBON = "#2b2622"
HAIRLINE = "#4a423c"
LABEL = "#aea69c"
DIVIDER = "#4a423c"

PALETTES = {
    "lime":   {"accent": "#f7f5f0", "val": "#f7f5f0"},  # passing
    "red":    {"accent": "#d9b3a3", "val": "#ead8cf"},  # failing
    "amber":  {"accent": "#d6c3a2", "val": "#eadfc9"},  # running / queued
    "slate":  {"accent": "#8f877d", "val": "#b8b0a6"},  # unknown / idle
    "cream":  {"accent": "#f7f5f0", "val": "#f7f5f0"},
    "sand":   {"accent": "#dad2c1", "val": "#f7f5f0"},
    "stone":  {"accent": "#c9c0ad", "val": "#f7f5f0"},
    "gold":   {"accent": "#dad2c1", "val": "#f7f5f0"},
    "coral":  {"accent": "#dad2c1", "val": "#f7f5f0"},
    "ember":  {"accent": "#f7f5f0", "val": "#f7f5f0"},
    "sunset": {"accent": "#c9c0ad", "val": "#f7f5f0"},
    "rose":   {"accent": "#dad2c1", "val": "#f7f5f0"},
    "fresh":  {"accent": "#c9c0ad", "val": "#f7f5f0"},
    "pink":   {"accent": "#c9c0ad", "val": "#f7f5f0"},
}

# Static README badges rendered from the same Warp plate as the dynamic set.
# filename -> (label, value, palette, aria-label)
STATIC_BADGES = {
    "license.svg": ("LICENSE", "MIT", "cream", "License: MIT"),
    "agents.svg": ("AGENTS", "34", "cream", "Agents: 34"),
    "platforms.svg": ("PLATFORMS", "WIN · MAC · LINUX", "stone", "Platforms: Windows, macOS, Linux"),
    "node.svg": ("RUNTIME", "NODE 22+", "stone", "Runtime: Node.js 22 or newer"),
    "stages.svg": ("WORKFLOW", "3 GATED STAGES", "sand", "Workflow: 3 gated stages"),
    "docs.svg": ("DOCS", "COMPLETE", "cream", "Docs: complete"),
    "prs.svg": ("CONTRIBUTIONS", "PRS WELCOME", "stone", "Contributions: PRs welcome"),
}

MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

# Small line icons centered on the 14x14 icon box around (23, 22), one per label.
# `{c}` is replaced with the palette accent colour for filled details.
ICONS = {
    "CI": '<path d="M16.5 22h3l1.8-4.5 3.4 9 1.8-4.5h3"/>',
    "CODEQL": '<path d="M23 15.5l5.5 2.2v4.1c0 3.4-2.3 5.6-5.5 6.7-3.2-1.1-5.5-3.3-5.5-6.7v-4.1z"/>'
              '<path d="M20.7 22.2l1.7 1.7 3.2-3.4"/>',
    "RELEASE": '<path d="M16.5 16.5h4.2l6.8 6.8-4.2 4.2-6.8-6.8z"/>'
               '<circle cx="18.8" cy="18.8" r="1" fill="{c}" stroke="none"/>',
    "STARS": '<path d="M23 16.2l1.8 3.7 4.1.6-3 2.9.7 4.1-3.6-1.9-3.6 1.9.7-4.1-3-2.9 4.1-.6z" '
             'fill="{c}" stroke="none"/>',
    "FORKS": '<circle cx="19" cy="17.5" r="2"/><circle cx="27" cy="17.5" r="2"/>'
             '<circle cx="23" cy="26.5" r="2"/>'
             '<path d="M19 19.5v.5a3 3 0 0 0 3 3h2a3 3 0 0 0 3-3v-.5M23 23v1.5"/>',
    "ISSUES": '<circle cx="23" cy="22" r="6.2"/>'
              '<circle cx="23" cy="22" r="1.2" fill="{c}" stroke="none"/>',
    "LAST COMMIT": '<circle cx="23" cy="22" r="3.2"/>'
                   '<path d="M16.2 22h3.6M26.2 22h3.6"/>',
    "CONTRIBUTORS": '<circle cx="20.5" cy="19" r="2.4"/>'
                    '<path d="M16.5 27.5c0-2.4 1.8-4 4-4s4 1.6 4 4"/>'
                    '<path d="M25.5 17.5a2 2 0 0 1 0 4"/>'
                    '<path d="M26.5 23.7c2 .4 3.5 1.8 3.5 3.8"/>',
    "DOWNLOADS": '<path d="M23 16v8.5M19.5 21.5L23 25l3.5-3.5"/>'
                 '<path d="M17.5 26.5h11"/>',
    # Static badge labels (kept here so the renderer can reproduce them too).
    "AGENTS": '<rect x="17.5" y="19" width="11" height="8" rx="2.2"/>'
              '<path d="M23 19v-3M16 22.5v1.5M30 22.5v1.5"/>'
              '<circle cx="23" cy="15.5" r="1.1" fill="{c}" stroke="none"/>'
              '<circle cx="20.3" cy="23" r="1" fill="{c}" stroke="none"/>'
              '<circle cx="25.7" cy="23" r="1" fill="{c}" stroke="none"/>',
    "PLATFORMS": '<circle cx="23" cy="22" r="6.3"/><path d="M16.7 22h12.6"/>'
                 '<path d="M23 15.7c2 1.7 3.1 3.8 3.1 6.3s-1.1 4.6-3.1 6.3'
                 'c-2-1.7-3.1-3.8-3.1-6.3s1.1-4.6 3.1-6.3z"/>',
    "RUNTIME": '<rect x="16.5" y="16.5" width="13" height="11" rx="2"/>'
               '<path d="M19 20.5l2.3 2.1-2.3 2.1M23.5 25h3.2"/>',
    "WORKFLOW": '<rect x="16.5" y="16.5" width="4.7" height="4.7" rx="1.2"/>'
                '<path d="M20.1 21.2v2.3a1.2 1.2 0 0 0 1.2 1.2h3"/>'
                '<rect x="24.4" y="23.5" width="4.7" height="4.7" rx="1.2"/>',
    "DOCS": '<path d="M18 15.8h6.5l3 3v9.4H18z"/><path d="M24.5 15.8v3h3"/>'
            '<path d="M20.5 22h4.5M20.5 24.8h4.5"/>',
    "LICENSE": '<path d="M18 15.8h6.5l3 3v9.4H18z"/><path d="M24.5 15.8v3h3"/>'
               '<path d="M20.3 23.2l1.9 1.9 3.3-3.5"/>',
    "CONTRIBUTIONS": '<circle cx="18" cy="17" r="2"/><circle cx="18" cy="27" r="2"/>'
                     '<circle cx="28" cy="27" r="2"/><path d="M18 19v6"/>'
                     '<path d="M28 25v-4a3 3 0 0 0-3-3h-4"/>'
                     '<path d="M22.8 16.3L21 18l1.8 1.7"/>',
}
ICON_FALLBACK = '<path d="M23 16.5l5.5 5.5-5.5 5.5-5.5-5.5z"/>'


def badge_icon(label: str, color: str) -> str:
    """Return the warm line icon group for a badge label."""
    inner = ICONS.get(label, ICON_FALLBACK).format(c=color)
    return (
        f'<g class="icon" fill="none" stroke="{color}" stroke-width="1.7" '
        f'stroke-linecap="round" stroke-linejoin="round">{inner}</g>'
    )


def badge_svg(label: str, value: str, palette: str, aria: str = "") -> str:
    """Return a standalone Warp-style SVG plate for one badge."""
    pal = PALETTES[palette]
    accent = pal["accent"]
    val_fill = pal["val"]

    label = label.upper()
    value = value.upper()
    # Geometry tuned against the static badges in .github/badges/.
    divider = round(36 + len(label) * 8.6 + 14)
    value_x = divider + 12
    value_w = len(value) * 9.9
    width = round(value_x + value_w + 16)
    aria_xml = escape(aria or f"{label}: {value}", {'"': "&quot;"})
    label_xml = escape(label)
    value_xml = escape(value)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="44" viewBox="0 0 {width} 44" role="img" aria-label="{aria_xml}">
  <rect x="0.5" y="0.5" width="{width - 1}" height="43" rx="4" fill="{CARBON}" stroke="{HAIRLINE}" stroke-width="1"/>
  {badge_icon(label, accent)}
  <text x="36" y="26" font-family="{MONO}" font-size="11.5" font-weight="500" letter-spacing="1.3" fill="{LABEL}">{label_xml}</text>
  <line x1="{divider}" y1="12" x2="{divider}" y2="32" stroke="{DIVIDER}" stroke-width="1"/>
  <text x="{value_x}" y="27" font-family="{MONO}" font-size="14" font-weight="700" letter-spacing="1" fill="{val_fill}">{value_xml}</text>
</svg>
"""


class GitHub:
    def __init__(self, repo: str, token: str = "", api: str = "https://api.github.com"):
        self.repo = repo
        self.token = token
        self.api = api.rstrip("/")

    def request(self, path: str):
        url = path if path.startswith("http") else f"{self.api}{path}"
        req = urllib.request.Request(url, method="GET")
        req.add_header("Accept", "application/vnd.github+json")
        req.add_header("User-Agent", "quorum-badges")
        req.add_header("X-GitHub-Api-Version", "2022-11-28")
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = resp.read()
            link = resp.headers.get("Link", "") or ""
            data = json.loads(body.decode("utf-8")) if body else None
            return data, link


def workflow_state(gh: GitHub, name: str, branch: str = "main") -> tuple[str, str]:
    """Return (value, state) for the latest run of a named workflow on branch."""
    try:
        workflows, _ = gh.request("/repos/{}/actions/workflows?per_page=100".format(gh.repo))
        target = None
        for wf in (workflows or {}).get("workflows", []):
            if (wf.get("name") or "").lower() == name.lower():
                target = wf
                break
        if not target:
            return "NO RUNS", "slate"
        runs, _ = gh.request(
            f"/repos/{gh.repo}/actions/workflows/{target['id']}/runs"
            f"?branch={urllib.parse.quote(branch)}&per_page=1"
        )
        items = (runs or {}).get("workflow_runs", [])
        if not items:
            return "NO RUNS", "slate"
        run = items[0]
        status = (run.get("status") or "").lower()
        conclusion = (run.get("conclusion") or "").lower()
        if status == "completed":
            if conclusion == "success":
                return "PASSING", "pass"
            if conclusion in ("failure", "timed_out", "startup_failure", "action_required"):
                return "FAILING", "red"
            return (conclusion or "IDLE").upper(), "slate"
        return (status or "queued").upper(), "amber"
    except Exception as exc:  # noqa: BLE001 - keep rendering other badges
        print(f"warning: workflow {name} status failed: {exc}", file=sys.stderr)
        return "UNKNOWN", "slate"


def _get(gh: GitHub, path: str, default=None):
    try:
        data, _ = gh.request(path)
        return data if data is not None else default
    except Exception as exc:  # noqa: BLE001
        print(f"warning: GET {path} failed: {exc}", file=sys.stderr)
        return default


def _npm_package_exists(package: str) -> bool:
    """Return True when the package is published in the npm registry."""
    url = "https://registry.npmjs.org/" + urllib.parse.quote(package, safe="@")
    try:
        req = urllib.request.Request(url, method="GET")
        req.add_header("User-Agent", "quorum-badges")
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return isinstance(data.get("versions"), dict) and bool(data["versions"])
    except Exception:  # noqa: BLE001 - fall back to the pending badge
        return False


def npm_downloads(package: str = "@bhany_24/quorum") -> tuple[str, str]:
    """Return (value, palette) for weekly npm downloads.

    Weekly downloads are used because they are current and directional. The
    downloads API returns 404 until npm records the first download, so a
    published package with no stats yet renders 0 while an unpublished package
    renders PENDING.
    """
    url = (
        "https://api.npmjs.org/downloads/point/last-week/"
        + urllib.parse.quote(package, safe="@/")
    )
    try:
        req = urllib.request.Request(url, method="GET")
        req.add_header("User-Agent", "quorum-badges")
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        downloads = data.get("downloads")
        if isinstance(downloads, int):
            return f"{downloads:,}", "gold"
        return "?", "slate"
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            if _npm_package_exists(package):
                return "0", "gold"
            return "PENDING", "slate"
        print(f"warning: npm downloads failed: {exc}", file=sys.stderr)
        return "?", "slate"
    except Exception as exc:  # noqa: BLE001 - keep rendering other badges
        print(f"warning: npm downloads failed: {exc}", file=sys.stderr)
        return "?", "slate"


def format_commit_date(dt: datetime, now: datetime) -> str:
    if dt.date() == now.date():
        return "TODAY"
    if dt.year == now.year:
        return f"{dt.strftime('%b').upper()} {dt.day}"
    return f"{dt.strftime('%b').upper()} {dt.day}, {dt.year}"


def collect(gh: GitHub, now: datetime) -> dict[str, tuple[str, str, str]]:
    """Fetch live data and return {filename: (label, value, palette)}."""
    repo_data = _get(gh, f"/repos/{gh.repo}", {}) or {}
    stars = repo_data.get("stargazers_count")
    forks = repo_data.get("forks_count")
    stars_txt = str(stars) if isinstance(stars, int) else "?"
    forks_txt = str(forks) if isinstance(forks, int) else "?"

    # Open issues (exclude pull requests via the search API).
    issues_txt = "?"
    search = _get(
        gh,
        "/search/issues?q="
        + urllib.parse.quote(f"repo:{gh.repo} type:issue state:open")
        + "&per_page=1",
        {},
    ) or {}
    if isinstance(search.get("total_count"), int):
        issues_txt = f"{search['total_count']} OPEN"
    else:
        issues = _get(gh, f"/repos/{gh.repo}/issues?state=open&per_page=100", []) or []
        count = sum(1 for item in issues if "pull_request" not in item)
        issues_txt = f"{count} OPEN"

    # Contributors (anon=true includes email-only contributors; Link last page = count).
    contributors_txt = "?"
    try:
        data, link = gh.request(f"/repos/{gh.repo}/contributors?per_page=1&anon=1")
        last = re.search(r'[?&]page=(\d+)>;\s*rel="last"', link or "")
        if last:
            contributors_txt = last.group(1)
        elif isinstance(data, list):
            contributors_txt = str(len(data))
    except Exception as exc:  # noqa: BLE001
        print(f"warning: contributors failed: {exc}", file=sys.stderr)

    # Latest release tag.
    release_txt = "NONE"
    rel = _get(gh, f"/repos/{gh.repo}/releases/latest", None)
    if isinstance(rel, dict) and rel.get("tag_name"):
        release_txt = str(rel["tag_name"])
    else:
        rels = _get(gh, f"/repos/{gh.repo}/releases?per_page=1", []) or []
        if rels and isinstance(rels[0], dict) and rels[0].get("tag_name"):
            release_txt = str(rels[0]["tag_name"])

    downloads_val, downloads_pal = npm_downloads()

    # Last commit date on main.
    commit_txt = "?"
    commits = _get(gh, f"/repos/{gh.repo}/commits?sha=main&per_page=1", []) or []
    if commits:
        commit = commits[0].get("commit", {}) or {}
        stamp = (commit.get("committer") or {}).get("date") or (commit.get("author") or {}).get("date")
        if stamp:
            try:
                dt = datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(timezone.utc)
                commit_txt = format_commit_date(dt, now)
            except ValueError:
                commit_txt = "?"

    ci_val, ci_state = workflow_state(gh, "CI")
    cq_val, cq_state = workflow_state(gh, "CodeQL")

    def pass_palette(state: str, passing: str) -> str:
        if state == "pass":
            return passing
        if state in ("red", "amber", "slate"):
            return state
        return "slate"

    return {
        "ci.svg": ("CI", ci_val, pass_palette(ci_state, "lime")),
        "codeql.svg": ("CODEQL", cq_val, pass_palette(cq_state, "coral")),
        "release.svg": ("RELEASE", release_txt, "rose"),
        "downloads.svg": ("DOWNLOADS", downloads_val, downloads_pal),
        "stars.svg": ("STARS", stars_txt, "gold"),
        "forks.svg": ("FORKS", forks_txt, "sunset"),
        "issues.svg": ("ISSUES", issues_txt, "fresh"),
        "commit.svg": ("LAST COMMIT", commit_txt, "ember"),
        "contributors.svg": ("CONTRIBUTORS", contributors_txt, "pink"),
    }


def write_badges(out_dir: Path, badges: dict[str, tuple[str, str, str]]) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, (label, value, palette) in badges.items():
        svg = badge_svg(label, value, palette)
        ET.fromstring(svg)  # fail loudly on malformed output
        (out_dir / name).write_text(svg, encoding="utf-8", newline="\n")


def write_static_badges(out_dir: Path) -> int:
    """Write the committed README static badges in the Warp plate style."""
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, (label, value, palette, aria) in STATIC_BADGES.items():
        svg = badge_svg(label, value, palette, aria)
        ET.fromstring(svg)
        (out_dir / name).write_text(svg, encoding="utf-8", newline="\n")
    return len(STATIC_BADGES)


def self_test() -> int:
    """Offline render test covering every palette and workflow state."""
    samples = {
        "ci-pass.svg": ("CI", "PASSING", "lime"),
        "ci-fail.svg": ("CI", "FAILING", "red"),
        "ci-run.svg": ("CI", "RUNNING", "amber"),
        "ci-idle.svg": ("CI", "NO RUNS", "slate"),
        "codeql.svg": ("CODEQL", "PASSING", "coral"),
        "release.svg": ("RELEASE", "v4.4.11", "rose"),
        "downloads.svg": ("DOWNLOADS", "12,345", "gold"),
        "stars.svg": ("STARS", "0", "gold"),
        "forks.svg": ("FORKS", "0", "sunset"),
        "issues.svg": ("ISSUES", "0 OPEN", "fresh"),
        "commit.svg": ("LAST COMMIT", "TODAY", "ember"),
        "contributors.svg": ("CONTRIBUTORS", "2", "pink"),
    }
    # Cover every remaining palette too.
    for i, name in enumerate(sorted(PALETTES)):
        samples[f"palette-{i}.svg"] = ("TEST", name.upper(), name)
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp)
        write_badges(out, samples)
        for path in sorted(out.glob("*.svg")):
            root = ET.parse(path).getroot()
            width = int(root.attrib["width"])
            height = int(root.attrib["height"])
            if height != 44 or width < 120:
                print(f"self-test failed: {path.name} has bad size {width}x{height}", file=sys.stderr)
                return 1
            text = path.read_text(encoding="utf-8")
            if "None" in text or "nan" in text.lower():
                print(f"self-test failed: {path.name} contains placeholder text", file=sys.stderr)
                return 1
            if 'class="icon"' not in text or '<circle cx="23" cy="22" r="4"' in text:
                print(f"self-test failed: {path.name} is missing its label icon", file=sys.stderr)
                return 1
            if 'rx="4"' not in text or CARBON not in text or "linearGradient" in text or "url(#" in text:
                print(f"self-test failed: {path.name} does not use the Warp plate style", file=sys.stderr)
                return 1
    print(f"self-test ok ({len(samples)} dynamic sample badges)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Render Quorum badges")
    parser.add_argument("--repo", default="Beso1227/quorum")
    parser.add_argument("--out", default="dist-badges")
    parser.add_argument("--token", default=os.environ.get("GITHUB_TOKEN", ""))
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--static", action="store_true", help="render the committed static README badges")
    parser.add_argument("--date", default="", help="override UTC now (ISO 8601) for testing")
    args = parser.parse_args()

    if args.self_test:
        return self_test()

    if args.static:
        count = write_static_badges(Path(args.out))
        print(f"rendered {count} static badges to {args.out}")
        return 0

    now = (
        datetime.fromisoformat(args.date.replace("Z", "+00:00")).astimezone(timezone.utc)
        if args.date
        else datetime.now(timezone.utc)
    )
    gh = GitHub(args.repo, args.token)
    badges = collect(gh, now)
    write_badges(Path(args.out), badges)
    print(f"rendered {len(badges)} badges to {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
