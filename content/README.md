# 内容源说明

这个目录是网站的本地内容源。

## 文件

- `projects.json`
  - 记录每个项目的标题、摘要、详情页、最终交付物链接
  - 首页作品区和“最终交付物”区直接读取这里
- `entries.json`
  - 记录默认的每日更新内容
  - 首页时间线在没有浏览器本地新增记录时，会先读取这里
- `../scripts/manage_content.py`
  - 用命令行追加每日更新
  - 用命令行更新项目最终交付链接
  - 用命令行导入每日原稿到时间线
  - 用命令行自动生成每日公开草稿
- `daily/YYYY-MM-DD.md`
  - 每天的公开学习记录原稿
- `../scripts/import_daily_entry.py`
  - 兼容旧习惯的导入入口，内部复用 `manage_content.py`

## 维护方式

以后更新网站时，优先更新这里，而不是直接把内容写死在页面里。

项目层面的收尾约定见：

- `../WORKFLOW.md`

推荐流程：

1. 新项目出现时，补一条 `projects.json`
2. 先用脚本自动生成当天草稿，再按需要微调
3. 如果项目有新的最终交付物链接，用脚本更新 `finalDeliverableUrl`
4. 用导入命令把当天适合公开的记录同步进 `entries.json`

## 常用命令

追加一条公开更新：

```bash
python3 scripts/manage_content.py add-entry \
  --date 2026-03-27 \
  --title "完成一个新项目页" \
  --summary "把项目整理成可公开展示的详情页。" \
  --tag 项目 \
  --level 4
```

查看当前项目列表：

```bash
python3 scripts/manage_content.py list-projects
```

更新某个项目的最终交付物链接：

```bash
python3 scripts/manage_content.py update-project-link \
  --slug developer-community-research \
  --url "https://example.com/docx/123"
```

先自动生成今天的公开草稿：

```bash
python3 scripts/manage_content.py draft-daily
```

指定日期重生成：

```bash
python3 scripts/manage_content.py draft-daily --date 2026-03-27 --force
```

把每日原稿导入网站时间线：

```bash
python3 scripts/manage_content.py import-daily 2026-03-27.md
```

兼容旧命令：

```bash
python3 scripts/import_daily_entry.py 2026-03-27.md
```

## 约定

- 只写适合公开展示的内容
- 涉及隐私的项目不要写到这里
- `finalDeliverableUrl` 填最终交付物，而不是中间过程文件
- 导入每日原稿时，会按 `日期 + 标题` 去重，重复导入不会生成两条
- 项目完成或有可公开更新时，默认检查是否需要同步交付物和每日总结
