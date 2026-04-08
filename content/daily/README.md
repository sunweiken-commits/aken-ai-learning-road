# 每日记录

这里放每天的公开学习记录原稿。

建议一个文件一天，命名格式：

- `YYYY-MM-DD.md`

例如：

- `2026-03-27.md`

可以先自动生成一份草稿，再按需要改。

推荐命令：

```bash
python3 scripts/manage_content.py draft-daily
```

写完之后，可以用脚本把其中适合公开展示的内容同步到 `content/entries.json`。

导入命令：

```bash
python3 scripts/manage_content.py import-daily 2026-03-27.md
```
