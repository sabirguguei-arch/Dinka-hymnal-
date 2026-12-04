#!/usr/bin/env python3
"""Restore the PNG app icons / splash screens from app/icons-base64.json.

The GitHub connector cannot push binary files, so the icons are stored as
base64 text in the repo and decoded back into place by this script (used by
the GitHub Actions build and by anyone cloning the branch).
"""
import base64
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    bundle_path = os.path.join(ROOT, "app", "icons-base64.json")
    with open(bundle_path, encoding="utf-8") as f:
        bundle = json.load(f)
    count = 0
    for rel, b64 in bundle["files"].items():
        dest = os.path.join(ROOT, "app", rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, "wb") as out:
            out.write(base64.b64decode(b64))
        count += 1
    print(f"Restored {count} icon files from {bundle_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
