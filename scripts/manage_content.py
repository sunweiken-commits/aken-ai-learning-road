#!/usr/bin/env python3

import argparse
import json
import re
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CONTENT_DIR = ROOT / "content"
ENTRIES_PATH = CONTENT_DIR / "entries.json"
PROJECTS_PATH = CONTENT_DIR / "projects.json"
DAILY_DIR = CONTENT_DIR / "daily"
SITE_FILES = ["styles.css", "app.js", "project-detail.js"]
PUBLIC_FILE_GROUPS = {
    "service-provider": "服务商工作台",
    "developer-research": "开发者社区调研",
    "workout-tool": "运动计划台",
    "ai-ecosystem": "AI 生态图谱",
}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def write_text(path, content):
    path.write_text(content, encoding="utf-8")


def normalize_entries(entries):
    deduped = []
    seen = set()
    for entry in entries:
        key = (entry["date"], entry["title"])
        if key in seen:
            continue
        seen.add(key)
        deduped.append(entry)
    return sorted(deduped, key=lambda item: item["date"], reverse=True)


def extract_field(text, label):
    pattern = rf"### {re.escape(label)}\n(.+?)(?:\n## |\n### |\Z)"
    match = re.search(pattern, text, re.S)
    if not match:
        raise SystemExit(f"Missing field: {label}")
    return match.group(1).strip()


def parse_daily_entry(path):
    text = path.read_text(encoding="utf-8")
    head_match = re.search(r"# 日期：([0-9]{4}-[0-9]{2}-[0-9]{2})", text)
    if not head_match:
        raise SystemExit("Missing date header like '# 日期：2026-03-27'")

    return {
        "date": head_match.group(1),
        "title": extract_field(text, "标题"),
        "summary": extract_field(text, "摘要"),
        "tag": extract_field(text, "分类"),
        "level": int(extract_field(text, "信心值")),
    }


def read_projects():
    return read_json(PROJECTS_PATH)


def detect_project_updates(date_text):
    projects = read_projects()
    return [project for project in projects if project.get("public") and project.get("date") == date_text]


def file_modified_on(path, date_text):
    if not path.exists():
        return False
    modified = datetime.fromtimestamp(path.stat().st_mtime).strftime("%Y-%m-%d")
    return modified == date_text


def list_site_pages():
    return sorted(path.name for path in ROOT.glob("*.html") if path.is_file())


def detect_site_updates(date_text):
    changed = []
    site_files = list_site_pages() + SITE_FILES
    for file_name in site_files:
        if file_modified_on(ROOT / file_name, date_text):
            changed.append(file_name)
    return changed


def detect_public_asset_updates(date_text):
    changed_groups = []
    public_root = ROOT / "public-files"
    for folder_name, label in PUBLIC_FILE_GROUPS.items():
        folder = public_root / folder_name
        if not folder.exists():
            continue
        if any(file_modified_on(path, date_text) for path in folder.rglob("*") if path.is_file()):
            changed_groups.append(label)
    return changed_groups


def build_draft_title(project_updates, site_updates, asset_updates):
    if len(project_updates) >= 2:
        return "整理并上线今天的作品更新"
    if project_updates:
        return f"推进{project_updates[0]['title']}并同步作品站"
    if site_updates:
        return "优化个人作品站并整理公开内容"
    if asset_updates:
        return f"整理{asset_updates[0]}的公开交付物"
    return "整理今天的公开学习内容"


def build_draft_tag(project_updates, site_updates, asset_updates):
    if project_updates or site_updates:
        return "项目"
    if asset_updates:
        return "分享"
    return "学习"


def build_draft_summary(project_updates, site_updates, asset_updates):
    if len(project_updates) >= 2:
        titles = "、".join(project["title"] for project in project_updates[:3])
        return f"把 {titles} 等项目的公开交付物和作品信息整理进个人站点，首页展示与最终入口一起完成更新。"
    if project_updates and site_updates:
        return f"推进 {project_updates[0]['title']}，同时更新作品站结构与最终交付入口，让今天的进展可以直接对外展示。"
    if project_updates:
        return f"继续推进 {project_updates[0]['title']}，并把适合公开的成果整理成可分享的页面或交付物。"
    if site_updates:
        return "继续优化个人作品站的结构、文案和内容源，让项目展示更清楚、后续更新更省力。"
    if asset_updates:
        return f"整理 {asset_updates[0]} 相关的公开文件与交付物，让已有成果更适合直接展示。"
    return "记录今天适合公开展示的学习和项目进展，后续可以直接同步到网站时间线。"


def build_remark_lines(project_updates, site_updates, asset_updates):
    lines = ["- 这里只写适合公开展示的内容", "- 不要写隐私信息"]
    if project_updates:
        lines.append("- 今天涉及的公开项目：" + "、".join(project["title"] for project in project_updates[:4]))
    if site_updates:
        lines.append("- 今天更新了站点文件：" + "、".join(site_updates))
    if asset_updates:
        lines.append("- 今天整理了公开交付物：" + "、".join(asset_updates))
    return lines


def build_daily_entry_data(date_text):
    project_updates = detect_project_updates(date_text)
    site_updates = detect_site_updates(date_text)
    asset_updates = detect_public_asset_updates(date_text)
    return {
        "date": date_text,
        "title": build_draft_title(project_updates, site_updates, asset_updates),
        "tag": build_draft_tag(project_updates, site_updates, asset_updates),
        "summary": build_draft_summary(project_updates, site_updates, asset_updates),
        "level": 4,
        "remarks": build_remark_lines(project_updates, site_updates, asset_updates),
    }


def render_daily_note(entry):
    remarks = "\n".join(entry.get("remarks", []))
    return (
        f"# 日期：{entry['date']}\n\n"
        "## 公开记录\n\n"
        f"### 标题\n{entry['title']}\n\n"
        f"### 分类\n{entry['tag']}\n\n"
        f"### 信心值\n{entry['level']}\n\n"
        f"### 摘要\n{entry['summary']}\n\n"
        "## 备注\n\n"
        f"{remarks}\n"
    )


def render_daily_draft(date_text, project_updates, site_updates, asset_updates):
    return render_daily_note(
        {
            "date": date_text,
            "title": build_draft_title(project_updates, site_updates, asset_updates),
            "tag": build_draft_tag(project_updates, site_updates, asset_updates),
            "summary": build_draft_summary(project_updates, site_updates, asset_updates),
            "level": 4,
            "remarks": build_remark_lines(project_updates, site_updates, asset_updates),
        }
    )


def add_entry(args):
    entries = read_json(ENTRIES_PATH)
    entries.insert(
        0,
        {
            "date": args.date,
            "title": args.title,
            "summary": args.summary,
            "tag": args.tag,
            "level": args.level,
        },
    )
    write_json(ENTRIES_PATH, normalize_entries(entries))
    print(f"Added entry: {args.date} | {args.title}")


def update_project_link(args):
    projects = read_json(PROJECTS_PATH)
    for project in projects:
        if project["slug"] == args.slug:
            project["finalDeliverableUrl"] = args.url
            if args.title:
                project["finalDeliverableTitle"] = args.title
            if args.summary:
                project["finalDeliverableSummary"] = args.summary
            write_json(PROJECTS_PATH, projects)
            print(f"Updated project link: {args.slug}")
            return

    raise SystemExit(f"Project slug not found: {args.slug}")


def list_projects(_args):
    projects = read_json(PROJECTS_PATH)
    for project in projects:
        print(f"{project['slug']}: {project['title']} -> {project['finalDeliverableUrl']}")


def import_entry(entry, source_label=""):
    entries = read_json(ENTRIES_PATH)
    entries.insert(0, entry)
    write_json(ENTRIES_PATH, normalize_entries(entries))
    if source_label:
        print(f"Imported daily entry: {source_label}")


def import_daily_entry(args):
    source = DAILY_DIR / args.filename
    if not source.exists():
        raise SystemExit(f"File not found: {source}")

    import_entry(parse_daily_entry(source), args.filename)


def draft_daily(args):
    date_text = args.date or datetime.now().strftime("%Y-%m-%d")
    target = DAILY_DIR / f"{date_text}.md"
    if target.exists() and not args.force:
        raise SystemExit(f"Draft already exists: {target}. Use --force to overwrite.")

    write_text(target, render_daily_note(build_daily_entry_data(date_text)))
    print(f"Drafted daily note: {target.name}")


def build_parser():
    parser = argparse.ArgumentParser(description="Manage local website content sources.")
    subparsers = parser.add_subparsers(dest="command", required=True)

    add_entry_parser = subparsers.add_parser("add-entry", help="Append a public daily entry.")
    add_entry_parser.add_argument("--date", required=True, help="Entry date in YYYY-MM-DD.")
    add_entry_parser.add_argument("--title", required=True, help="Short title.")
    add_entry_parser.add_argument("--summary", required=True, help="Public summary.")
    add_entry_parser.add_argument("--tag", default="学习", choices=["学习", "项目", "工具", "分享"], help="Entry tag.")
    add_entry_parser.add_argument("--level", default=4, type=int, choices=range(1, 6), help="Confidence level 1-5.")
    add_entry_parser.set_defaults(func=add_entry)

    update_project_parser = subparsers.add_parser("update-project-link", help="Update a project's final deliverable link.")
    update_project_parser.add_argument("--slug", required=True, help="Project slug from content/projects.json.")
    update_project_parser.add_argument("--url", required=True, help="Final deliverable URL.")
    update_project_parser.add_argument("--title", help="Optional final deliverable title override.")
    update_project_parser.add_argument("--summary", help="Optional final deliverable summary override.")
    update_project_parser.set_defaults(func=update_project_link)

    list_projects_parser = subparsers.add_parser("list-projects", help="List project slugs and final links.")
    list_projects_parser.set_defaults(func=list_projects)

    import_daily_parser = subparsers.add_parser("import-daily", help="Import one public daily note into entries.json.")
    import_daily_parser.add_argument("filename", help="Markdown filename inside content/daily, e.g. 2026-03-27.md")
    import_daily_parser.set_defaults(func=import_daily_entry)

    draft_daily_parser = subparsers.add_parser("draft-daily", help="Generate a daily markdown draft from local public content.")
    draft_daily_parser.add_argument("--date", help="Draft date in YYYY-MM-DD. Defaults to today.")
    draft_daily_parser.add_argument("--force", action="store_true", help="Overwrite the existing daily draft for this date.")
    draft_daily_parser.set_defaults(func=draft_daily)

    return parser


def main():
    parser = build_parser()
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
