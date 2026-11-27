#!/usr/bin/env python3
"""Semantic versioning for DocVault images, derived from git tags.

Rules
-----
* Releases are git tags of the form ``vMAJOR.MINOR.PATCH``.
* If ``HEAD`` is exactly tagged, that version is the release version.
* Otherwise the next version is derived from conventional commits since the
  highest reachable tag:
    - ``type!:`` or a ``BREAKING CHANGE`` footer  -> major
    - ``feat:`` / ``feat(scope):``                -> minor
    - anything else                               -> patch
  and the image is tagged as a pre-release ``vX.Y.Z-<shortsha>`` so every
  build is versioned and sortable, but never mistaken for a release.

Usage
-----
    python .github/scripts/semver.py version                  # print info
    python .github/scripts/semver.py version --output out.txt # GITHUB_OUTPUT
    python .github/scripts/semver.py next --bump auto         # next release
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys

TAG_RE = re.compile(r"^v(\d+)\.(\d+)\.(\d+)$")
BREAKING_RE = re.compile(r"^[a-zA-Z]+(\([^)]+\))?!:")


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], text=True).strip()


def parse_tags(*extra_args: str) -> list[tuple[int, int, int]]:
    raw = git("tag", "--list", "v*", *extra_args)
    versions = []
    for line in raw.splitlines():
        match = TAG_RE.match(line.strip())
        if match:
            versions.append(tuple(int(part) for part in match.groups()))
    return sorted(versions)


def tag_name(version: tuple[int, int, int]) -> str:
    return "v{}.{}.{}".format(*version)


def bump(version: tuple[int, int, int], kind: str) -> tuple[int, int, int]:
    major, minor, patch = version
    if kind == "major":
        return major + 1, 0, 0
    if kind == "minor":
        return major, minor + 1, 0
    return major, minor, patch + 1


def detect_bump(revision_range: str | None) -> str:
    args = ["log", "--format=%s%x00%b%x00"]
    if revision_range:
        args.append(revision_range)
    raw = git(*args)
    fields = [field.strip() for field in raw.split("\x00") if field.strip()]

    subjects = fields[0::2]
    bodies = fields[1::2]

    if any(BREAKING_RE.match(subject) for subject in subjects):
        return "major"
    for body in bodies:
        upper = body.upper()
        if "BREAKING CHANGE" in upper or "BREAKING-CHANGE" in upper:
            return "major"
    if any(re.match(r"^feat(\([^)]+\))?:", subject, re.IGNORECASE) for subject in subjects):
        return "minor"
    return "patch"


def short_sha() -> str:
    return git("rev-parse", "--short=7", "HEAD")


def version_info(override: str) -> dict[str, str]:
    sha = short_sha()
    reachable = parse_tags("--merged", "HEAD")
    all_versions = parse_tags()
    head_tags = {name for name in git("tag", "--points-at", "HEAD").splitlines()}

    if override:
        clean = override.strip().lstrip("vV")
        match = TAG_RE.match(f"v{clean}")
        if not match:
            raise SystemExit(f"invalid version override: {override!r} (expected e.g. 1.4.0)")
        return {
            "version": clean,
            "image_tag": f"v{clean}",
            "sha_tag": f"sha-{sha}",
            "release": "true",
            "previous_tag": tag_name(all_versions[-1]) if all_versions else "",
        }

    if reachable:
        current = reachable[-1]
        current_tag = tag_name(current)
    else:
        current = (0, 0, 0)
        current_tag = ""

    if current_tag and current_tag in head_tags:
        return {
            "version": f"{current[0]}.{current[1]}.{current[2]}",
            "image_tag": current_tag,
            "sha_tag": f"sha-{sha}",
            "release": "true",
            "previous_tag": current_tag,
        }

    kind = detect_bump(f"{current_tag}..HEAD" if current_tag else None)
    nxt = bump(current, kind)
    number = f"{nxt[0]}.{nxt[1]}.{nxt[2]}"
    return {
        "version": number,
        "image_tag": f"v{number}-{sha}",
        "sha_tag": f"sha-{sha}",
        "release": "false",
        "previous_tag": current_tag,
    }


def next_release(forced_bump: str) -> dict[str, str]:
    versions = parse_tags()
    current = versions[-1] if versions else (0, 0, 0)
    current_tag = tag_name(current) if versions else ""
    kind = forced_bump if forced_bump != "auto" else detect_bump(f"{current_tag}..HEAD" if current_tag else None)
    nxt = bump(current, kind)
    return {
        "version": "{}.{}.{}".format(*nxt),
        "tag": tag_name(nxt),
        "bump": kind,
        "previous_tag": current_tag,
    }


def write_outputs(info: dict[str, str]) -> None:
    destination = os.getenv("GITHUB_OUTPUT")
    if not destination:
        return
    with open(destination, "a", encoding="utf-8") as handle:
        for key, value in info.items():
            handle.write(f"{key}={value}\n")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    subparsers = parser.add_subparsers(dest="command", required=True)

    version_parser = subparsers.add_parser("version", help="Resolve the version of HEAD")
    version_parser.add_argument("--override", default="", help="Exact release version (for example 1.4.0)")
    version_parser.add_argument("--output", default=None, help="Write key=value lines to this file")

    next_parser = subparsers.add_parser("next", help="Compute the next release tag")
    next_parser.add_argument("--bump", default="auto", choices=["auto", "major", "minor", "patch"])
    next_parser.add_argument("--output", default=None, help="Write key=value lines to this file")

    args = parser.parse_args()

    if args.command == "version":
        info = version_info(args.override)
        for key, value in info.items():
            print(f"{key}={value}")
        if args.output:
            write_outputs(info)
        return 0

    info = next_release(args.bump)
    for key, value in info.items():
        print(f"{key}={value}")
    if args.output:
        write_outputs(info)
    return 0


if __name__ == "__main__":
    sys.exit(main())
