#!/usr/bin/env python3

import json
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from manage_content import DAILY_DIR, ENTRIES_PATH, build_daily_entry_data, import_entry, render_daily_note


HOST = "127.0.0.1"
PORT = 8765
ROOT = Path(__file__).resolve().parents[1]


class SyncHandler(BaseHTTPRequestHandler):
    server_version = "AkenSyncServer/1.0"

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS, GET")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            self.respond_json(200, {"status": "ok"})
            return
        if path == "/draft-today":
            today = datetime.now().strftime("%Y-%m-%d")
            entry = build_daily_entry_data(today)
            self.respond_json(200, {"status": "ok", "entry": entry})
            return
        if path != "/health":
            self.respond_json(404, {"error": "Not found"})
            return

    def do_POST(self):
        if urlparse(self.path).path != "/sync-today":
            self.respond_json(404, {"error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length) if length else b"{}"
            payload = json.loads(raw_body.decode("utf-8") or "{}")
            entry = self.validate_entry(payload)
            filename = f"{entry['date']}.md"
            daily_path = DAILY_DIR / filename
            self.persist_entry(entry, daily_path)
            saved_entry = {key: entry[key] for key in ("date", "title")}
        except Exception as exc:  # noqa: BLE001
            self.respond_json(500, {"error": f"同步失败：{exc}"})
            return

        self.respond_json(
            200,
            {
                "status": "ok",
                "date": saved_entry["date"],
                "title": saved_entry["title"],
                "message": f"今天的内容已同步：{saved_entry['title']}",
            },
        )

    def persist_entry(self, entry, daily_path):
        previous_entries = ENTRIES_PATH.read_text(encoding="utf-8")
        previous_daily = daily_path.read_text(encoding="utf-8") if daily_path.exists() else None

        try:
            daily_path.write_text(render_daily_note(entry), encoding="utf-8")
            import_entry({key: entry[key] for key in ("date", "title", "summary", "tag", "level")})
        except Exception:
            ENTRIES_PATH.write_text(previous_entries, encoding="utf-8")
            if previous_daily is None:
                if daily_path.exists():
                    daily_path.unlink()
            else:
                daily_path.write_text(previous_daily, encoding="utf-8")
            raise

    def validate_entry(self, payload):
        today = datetime.now().strftime("%Y-%m-%d")
        entry = {
            "date": str(payload.get("date") or today).strip(),
            "title": str(payload.get("title") or "").strip(),
            "summary": str(payload.get("summary") or "").strip(),
            "tag": str(payload.get("tag") or "学习").strip(),
            "level": int(payload.get("level") or 4),
            "remarks": payload.get("remarks") or ["- 这里只写适合公开展示的内容", "- 不要写隐私信息"],
        }
        if not entry["title"] or not entry["summary"]:
            raise ValueError("标题和摘要不能为空")
        if entry["tag"] not in ["学习", "项目", "工具", "分享"]:
            raise ValueError("分类不合法")
        if entry["level"] < 1 or entry["level"] > 5:
            raise ValueError("信心值必须在 1 到 5 之间")
        if not isinstance(entry["remarks"], list):
            entry["remarks"] = [str(entry["remarks"])]
        entry["remarks"] = [str(item).strip() for item in entry["remarks"] if str(item).strip()]
        if not entry["remarks"]:
            entry["remarks"] = ["- 这里只写适合公开展示的内容"]
        return entry

    def log_message(self, format, *args):  # noqa: A003
        return

    def respond_json(self, status_code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    httpd = ThreadingHTTPServer((HOST, PORT), SyncHandler)
    print(f"Sync server listening on http://{HOST}:{PORT}")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
