# Repo Audit: 首页数据流、发布流程与风险梳理

## 1. 目标

这份文档面向后续要修复、重构或继续扩展这个站点的人，重点回答 3 个问题：

1. 首页的数据从哪里来，经过哪些状态，再渲染到哪里。
2. `scripts/` 里的内容发布流程怎么跑，手工命令和前端一键发布分别经过什么链路。
3. 当前已经确认的风险点有哪些，优先该先修什么。

---

## 2. 仓库主链路

- [index.html](./index.html)：首页骨架，声明所有首页区块和交互节点。
- [app.js](./app.js)：首页数据装载、浏览器本地态合并、DOM 渲染、表单交互、本地同步服务调用。
- [content/projects.json](./content/projects.json)：项目卡片、代表作品、最终交付入口的数据源。
- [content/entries.json](./content/entries.json)：首页时间线和 hero 最新进展的数据源。
- [content/daily/](./content/daily/)：每日公开记录 Markdown 源文件。
- [scripts/manage_content.py](./scripts/manage_content.py)：内容维护 CLI。
- [scripts/sync_server.py](./scripts/sync_server.py)：把前端按钮接到本地文件写入流程的 HTTP 服务。

### 当前修复进展

- 已完成：
  默认日期改为本地时区格式；
  站点更新检测已覆盖仓库根目录全部 HTML 页面；
  同步流程增加了失败回滚；
  hero 指标文案已改成“项目记录”；
  首页主要文本渲染已从内容插值 `innerHTML` 改为 `textContent`
- 待处理：
  草稿推断对补录历史内容和手动覆盖场景仍然不够稳

---

## 3. 首页数据流

### 3.1 Source of Truth

- 文件真相：
  `content/projects.json`、`content/entries.json`、`content/daily/*.md`
- 浏览器临时态：
  `localStorage["aken-ai-journey-entries"]`
- 运行时派生态：
  `app.js` 里的 `projects`、`defaultEntries`、`entries`

### 3.2 初始化链路

```mermaid
flowchart TD
  A["content/projects.json"] --> C["loadContentSources()"]
  B["content/entries.json"] --> C
  C --> D["defaultEntries / projects"]
  E["localStorage"] --> F["loadEntries(defaultEntries)"]
  D --> F
  F --> G["entries"]
  D --> H["renderTimeline(entries, projects)"]
  G --> H
  H --> I["Hero 指标"]
  H --> J["时间线"]
  H --> K["代表作品"]
  H --> L["项目入口"]
  H --> M["最终交付资源区"]
```

### 3.3 首页各区块由谁驱动

- Hero 卡片：
  来自 `entries` 的首条记录，更新 `#latestFocus`、`#latestSummary`、`#latestDate`、`#totalEntries`、`#projectCount`
- 代表作品：
  来自 `projects.slice(0, 4)`，渲染到 `#featuredWorkList`
- 项目入口：
  来自完整 `projects`，渲染到 `#projectGrid`
- 最终交付资源区：
  来自 `projects.filter(project.showInResources !== false)`，渲染到 `#resourceGrid`
- 时间线：
  来自排序后的 `entries`，渲染到 `#timelineList`

### 3.4 本地覆盖态如何生效

- 首次打开页面时，如果没有 `localStorage`，页面直接使用 `entries.json`
- 如果浏览器里已有本地 entries，`loadEntries()` 会把本地内容与文件内容合并
- “恢复默认记录”按钮会把 `localStorage` 直接重写为 `defaultEntries`，相当于丢弃浏览器覆盖态

### 3.5 首页交互链路

#### 生成今日草稿

```mermaid
flowchart LR
  A["点击 生成今日草稿"] --> B["GET /draft-today"]
  B --> C["sync_server.py"]
  C --> D["build_daily_entry_data(today)"]
  D --> E["返回 entry JSON"]
  E --> F["fillForm(entry)"]
```

说明：

- 前端不直接写文件
- 前端只拿一份服务端生成的草稿 JSON，然后填进表单

#### 确认同步到网站

```mermaid
flowchart LR
  A["提交 entryForm"] --> B["POST /sync-today"]
  B --> C["sync_server.py validate_entry()"]
  C --> D["写入 content/daily/YYYY-MM-DD.md"]
  D --> E["import_daily_entry()"]
  E --> F["更新 content/entries.json"]
  F --> G["前端重新 loadContentSources()"]
  G --> H["重新渲染首页"]
  H --> I["写回 localStorage"]
```

说明：

- 前端同步完成后会重新读取文件内容源
- 前端仍会把当前提交的 `entry` 合并回本地 `entries`，所以页面最终显示受到“文件真相 + 浏览器临时态”共同影响

#### 复制分享简介

- 不读服务端
- 直接用当前内存中的 `entries` 拼接分享文案

#### 放弃草稿

- 只重置表单，不改文件，不改 `entries.json`

---

## 4. `scripts/` 内容发布流程

### 4.1 手工 CLI 路径

#### A. 生成当天公开草稿

命令：

```bash
python3 scripts/manage_content.py draft-daily
```

行为：

- 推断当天日期
- 根据 `projects.json` 的 `date` 字段、站点文件 mtime、`public-files` mtime 生成标题/分类/摘要/备注
- 写入 `content/daily/YYYY-MM-DD.md`

#### B. 导入 Markdown 到首页时间线

命令：

```bash
python3 scripts/manage_content.py import-daily YYYY-MM-DD.md
```

行为：

- 读取 `content/daily/YYYY-MM-DD.md`
- 解析标题、分类、摘要、信心值
- 插入到 `content/entries.json`
- 通过 `normalize_entries()` 按 `date + title` 去重并按日期倒序排序

#### C. 更新项目最终交付物

命令：

```bash
python3 scripts/manage_content.py update-project-link --slug <slug> --url <url>
```

行为：

- 修改 `content/projects.json` 中对应项目的最终交付链接
- 可选改写最终交付标题和摘要

### 4.2 前端一键发布路径

前端一键发布不是另一套系统，本质上只是把 CLI 背后的逻辑包成了本地 HTTP 接口。

#### `GET /draft-today`

- 调用 `build_daily_entry_data(today)`
- 返回 JSON 草稿
- 不落盘

#### `POST /sync-today`

- 校验标题、摘要、分类、信心值
- 写入 `content/daily/YYYY-MM-DD.md`
- 调共享导入逻辑更新 `content/entries.json`
- 如果中途失败，回滚 `entries.json` 和当天 Markdown 到之前状态
- 返回成功消息给前端

### 4.3 草稿生成规则

`draft-daily` 和 `/draft-today` 都依赖同一套推断规则：

- 项目更新：
  `projects.json` 中 `public == true` 且 `date == 当天`
- 站点更新：
  仓库根目录全部 `.html` 页面，以及 `styles.css`、`app.js`、`project-detail.js` 的文件修改日期等于当天
- 公开交付物更新：
  `public-files/` 下预设目录里的任意文件修改日期等于当天

### 4.4 已知失败模式

- 同步服务未启动：
  前端“生成今日草稿”和“确认同步到网站”都会失败
- 前端同步成功但浏览器态未清理：
  页面可能继续显示合并后的本地态，而不是纯文件态
- 补录历史内容或复杂回填场景：
  草稿生成规则仍可能和真实工作内容不完全一致

---

## 5. 风险与优先级

## P1

### P1-1 时区默认日期错误

- 状态：
  已修复
- 文件：
  [app.js](./app.js)
- 位置：
  `setTodayDefault()`
- 当前行为：
  使用本地日期格式化函数生成 `YYYY-MM-DD`
- 修复结果：
  不再依赖 UTC `toISOString()`，本地早晨不会默认成前一天

### P1-2 站点更新漏检

- 状态：
  已修复
- 文件：
  [scripts/manage_content.py](./scripts/manage_content.py)
- 位置：
  `list_site_pages()` / `detect_site_updates()`
- 当前行为：
  自动扫描仓库根目录全部 `.html` 页面，再叠加共享站点文件一起检查
- 修复结果：
  项目详情页 HTML 改动现在会被草稿系统识别

### P1-3 同步链路非原子

- 状态：
  已缓解
- 文件：
  [scripts/sync_server.py](./scripts/sync_server.py)
- 位置：
  `persist_entry()`
- 当前行为：
  写入前会先备份 `entries.json` 和当天 Markdown，失败时回滚
- 残余风险：
  这仍然不是严格意义上的事务写入，但已经显著降低半同步状态残留概率

## P2

### P2-1 Hero 指标语义可能误导

- 状态：
  已修复
- 文件：
  [app.js](./app.js)、[index.html](./index.html)
- 位置：
  `projectEntryCount()` / hero 文案
- 当前行为：
  统计 tag 为“项目”的时间线条目数，并显示为“项目记录”
- 修复结果：
  展示文案与统计口径已经一致

### P2-2 `innerHTML` 注入面偏大

- 状态：
  已修复
- 文件：
  [app.js](./app.js)
- 位置：
  `appendTextElement()`、`renderFeatured()`、`renderProjectGrid()`、`renderResources()`、`renderTimeline()`
- 当前行为：
  主要文本字段通过显式创建节点并写入 `textContent` 挂载
- 修复结果：
  主要内容渲染已不再把文本插值进 `innerHTML` 模板字符串

### P2-3 草稿推断对补录场景不稳

- 文件：
  [scripts/manage_content.py](./scripts/manage_content.py)
- 位置：
  `build_daily_entry_data()`
- 当前行为：
  强依赖“当天日期”和文件 mtime
- 风险：
  补写历史内容、回填项目日期、只整理旧交付物时，生成结果可能和真实工作内容不一致
- 建议动作：
  后续把“自动推断”和“手动覆盖”拆开，让草稿更可控

---

## 6. 建议修复顺序

1. 继续优化草稿推断策略，让补录历史内容和手动覆盖场景更稳定。
2. 视需要决定是否引入更严格的事务式写入或文件锁，进一步收紧同步链路。
3. 如果后续内容源会扩大到外部输入，再补更系统的内容校验和渲染约束。

---

## 7. 验证清单

### 首页冷启动

- 删除浏览器本地 `aken-ai-journey-entries`
- 打开首页
- 确认 hero、代表作品、项目入口、时间线、最终交付资源区都能从文件内容源正常渲染

### 浏览器覆盖态

- 手动在浏览器里产生本地 entries 覆盖态
- 点击“恢复默认记录”
- 确认首页回退到 `content/entries.json` 的内容

### 草稿链路

- 启动 `python3 scripts/sync_server.py`
- 点击“生成今日草稿”
- 确认表单中的标题、分类、摘要与当天项目/站点/public-files 修改情况一致

### 发布链路

- 提交一条有效表单
- 确认同日期 Markdown 文件写入成功
- 确认 `content/entries.json` 同步更新
- 对同一份 Markdown 重复执行导入时，不应产生重复条目

### 边界场景

- 在 UTC+8 本地早晨打开页面，默认日期仍应是本地当天
- 只修改项目详情页时，草稿应能识别为站点更新
- 当同步流程中途失败时，应能明确判断哪些文件已经写入、哪些还没写入

---

## 8. 结论

这个 repo 的结构并不复杂，但它的状态来源分成了三层：

- 仓库文件内容源
- 浏览器本地覆盖态
- 本地 HTTP 同步服务

真正的脆弱点不在页面样式，而在“多状态源 + 两步写入 + 基于日期推断”的组合上。后续所有改动，优先保护这三件事：

1. 不把内容写到错误日期。
2. 不遗漏当天真实更新。
3. 不让发布流程留下难以发现的半同步状态。
