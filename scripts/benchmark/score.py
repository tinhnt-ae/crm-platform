#!/usr/bin/env python3
"""Score a review report against docs/benchmark/manifest.json.

Usage: score.py <report.md> [--manifest docs/benchmark/manifest.json]
The report lists one finding per line, starting with "- " and naming a file, e.g.
  - CustomerService.kt:73 [high] update() lets a Viewer edit customers
A finding is assigned to the bug whose file it names and whose keywords it hits most (ties go to the
earlier bug). A finding that names a decoy file but no bug keyword, or no known file at all, is a false
positive candidate. Matching is keyword-based, so read the table and fix it by hand if it is wrong.
"""
import json
import pathlib
import re
import sys

args = sys.argv[1:]
manifest_path = "docs/benchmark/manifest.json"
if "--manifest" in args:
  i = args.index("--manifest")
  manifest_path = args[i + 1]
  del args[i : i + 2]
if len(args) != 1:
  sys.exit(__doc__)

manifest = json.load(open(manifest_path))
findings = [l.strip()[2:] for l in pathlib.Path(args[0]).read_text().splitlines() if re.match(r"\s*[-*] ", l)]
found = {}
extra = []
for f in findings:
  low = f.lower()
  best, best_hits = None, 0
  for b in manifest["bugs"]:
    if not any(f_.lower() in low for f_ in (b.get("files") or [b["file"]])):
      continue
    hits = sum(1 for k in b["keywords"] if k in low)
    if hits > best_hits:
      best, best_hits = b, hits
  if best:
    found.setdefault(best["id"], f)
  else:
    extra.append(f)

bugs = manifest["bugs"]
print(f"{'bug':10} {'class':18} result")
for b in bugs:
  print(f"{b['id']:10} {b['class']:18} {'FOUND  ' + found[b['id']][:70] if b['id'] in found else 'MISSED'}")
n = len(found)
print(f"\ndetection {n}/{len(bugs)} = {n / len(bugs):.0%}")
print(f"unmatched findings (false-positive candidates, review by hand): {len(extra)}")
for e in extra:
  print("  -", e[:100])
