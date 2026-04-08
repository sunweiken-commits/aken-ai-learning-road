#!/usr/bin/env python3

import argparse
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from manage_content import import_daily_entry  # noqa: E402


def build_parser():
    parser = argparse.ArgumentParser(description="Import a public daily markdown note into entries.json.")
    parser.add_argument("filename", help="Markdown filename inside content/daily, e.g. 2026-03-27.md")
    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    import_daily_entry(args)


if __name__ == "__main__":
    main()
