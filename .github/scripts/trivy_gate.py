#!/usr/bin/env python3
"""Turn a Trivy JSON image report into a readable CI summary and a pass/fail gate.

Policy (defaults):
  * Every CRITICAL / HIGH / MEDIUM / LOW finding is reported in the job summary.
  * The build fails when a fixable CRITICAL or HIGH finding exists.
  * Unfixed findings (no upstream fix published) are reported but do not block,
    because there is nothing to upgrade to.
  * MEDIUM can also block via --fail-on-medium.

Usage:
    python .github/scripts/trivy_gate.py --report trivy-report.json \
        --image docvault-user-api:abc123 --fail-on CRITICAL,HIGH
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from collections import Counter

SEVERITY_ORDER = ("CRITICAL", "HIGH", "MEDIUM", "LOW", "UNKNOWN")


def load_findings(report_path: str) -> list[dict[str, str]]:
    with open(report_path, encoding="utf-8") as handle:
        report = json.load(handle)

    findings: list[dict[str, str]] = []
    for result in report.get("Results") or []:
        target = result.get("Target", "unknown")
        for vuln in result.get("Vulnerabilities") or []:
            fixed_version = (vuln.get("FixedVersion") or "").strip()
            findings.append(
                {
                    "id": vuln.get("VulnerabilityID", "unknown"),
                    "package": vuln.get("PkgName", "unknown"),
                    "installed": vuln.get("InstalledVersion", "-"),
                    "fixed": fixed_version or "-",
                    "severity": (vuln.get("Severity") or "UNKNOWN").upper(),
                    "title": (vuln.get("Title") or "").strip(),
                    "target": target,
                    "fixable": "yes" if fixed_version else "no",
                }
            )
    return findings


def counts_by_severity(findings: list[dict[str, str]]) -> Counter[str]:
    counter: Counter[str] = Counter(f["severity"] for f in findings)
    return counter


def sorted_findings(findings: list[dict[str, str]]) -> list[dict[str, str]]:
    order = {severity: index for index, severity in enumerate(SEVERITY_ORDER)}
    return sorted(
        findings,
        key=lambda f: (order.get(f["severity"], len(order)), f["id"], f["package"]),
    )


def markdown_table(rows: list[dict[str, str]]) -> list[str]:
    lines = [
        "| Severity | CVE | Package | Installed | Fixed | Fixable |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for row in rows:
        lines.append(
            f"| {row['severity']} | `{row['id']}` | `{row['package']}` | "
            f"`{row['installed']}` | `{row['fixed']}` | {row['fixable']} |"
        )
    return lines


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--report", required=True, help="Path to Trivy JSON report")
    parser.add_argument("--image", default="image", help="Image reference for messages")
    parser.add_argument(
        "--fail-on",
        default="CRITICAL,HIGH",
        help="Comma-separated severities that block the build (empty disables the gate)",
    )
    parser.add_argument(
        "--fail-on-medium",
        action="store_true",
        help="Also block the build on fixable MEDIUM findings",
    )
    parser.add_argument(
        "--block-unfixed",
        action="store_true",
        help="Block on findings with no published fix as well",
    )
    parser.add_argument(
        "--max-listed",
        type=int,
        default=40,
        help="Maximum blocking rows listed in the job summary",
    )
    args = parser.parse_args()

    findings = load_findings(args.report)
    counts = counts_by_severity(findings)

    blocking_severities = {
        item.strip().upper() for item in args.fail_on.split(",") if item.strip()
    }
    if args.fail_on_medium:
        blocking_severities.add("MEDIUM")

    blocking = [
        f
        for f in findings
        if f["severity"] in blocking_severities
        and (args.block_unfixed or f["fixable"] == "yes")
    ]
    blocking.sort(key=lambda f: SEVERITY_ORDER.index(f["severity"]))

    summary: list[str] = [
        f"## Docker image security report — `{args.image}`",
        "",
        f"*Failing severities: {', '.join(sorted(blocking_severities)) or 'none'} "
        f"(unfixed findings {'block' if args.block_unfixed else 'are reported only'})*",
        "",
        "| Severity | Total | Fixable | Unfixed |",
        "| --- | --- | --- | --- |",
    ]
    for severity in SEVERITY_ORDER:
        total = counts.get(severity, 0)
        if not total and severity not in ("CRITICAL", "HIGH", "MEDIUM"):
            continue
        fixable = sum(1 for f in findings if f["severity"] == severity and f["fixable"] == "yes")
        summary.append(f"| {severity} | {total} | {fixable} | {total - fixable} |")
    summary.append("")

    if findings:
        listed = sorted_findings(findings)[: args.max_listed]
        summary.append("<details><summary>All findings</summary>")
        summary.append("")
        summary.extend(markdown_table(listed))
        if len(findings) > len(listed):
            summary.append("")
            summary.append(f"*{len(findings) - len(listed)} more findings not shown.*")
        summary.append("")
        summary.append("</details>")
        summary.append("")
    else:
        summary.extend(["No vulnerabilities found.", ""])

    if blocking:
        summary.append(f"### Blocking: {len(blocking)} fixable finding(s)")
        summary.append("")
        summary.extend(markdown_table(blocking[: args.max_listed]))
    else:
        summary.append("### Gate passed")
        summary.append("")
        summary.append("No fixable finding at a blocking severity.")

    rendering = "\n".join(summary)
    print(rendering)

    step_summary = os.getenv("GITHUB_STEP_SUMMARY")
    if step_summary:
        with open(step_summary, "a", encoding="utf-8") as handle:
            handle.write(rendering + "\n")

    if blocking:
        for finding in blocking[:20]:
            print(
                f"::error title={finding['severity']} {finding['id']} in "
                f"{finding['package']}::{args.image}: upgrade {finding['package']} "
                f"{finding['installed']} -> {finding['fixed']}"
            )
        print(
            f"::error::{len(blocking)} fixable finding(s) at "
            f"{', '.join(sorted(blocking_severities))} in {args.image}"
        )
        return 1

    return 0


if __name__ == "__main__":
    sys.exit(main())
