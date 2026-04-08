const STORAGE_KEY = "aken-ai-journey-entries";

const timelineList = document.querySelector("#timelineList");
const totalEntriesNode = document.querySelector("#totalEntries");
const projectCountNode = document.querySelector("#projectCount");
const latestDateNode = document.querySelector("#latestDate");
const latestFocusNode = document.querySelector("#latestFocus");
const latestSummaryNode = document.querySelector("#latestSummary");
const featuredWorkList = document.querySelector("#featuredWorkList");
const projectGrid = document.querySelector("#projectGrid");
const resourceGrid = document.querySelector("#resourceGrid");
const entryForm = document.querySelector("#entryForm");
const resetButton = document.querySelector("#resetButton");
const formStatus = document.querySelector("#formStatus");
const copySummaryButton = document.querySelector("#copySummaryButton");
const draftTodayButton = document.querySelector("#draftTodayButton");
const publishTodayButton = document.querySelector("#publishTodayButton");
const discardDraftButton = document.querySelector("#discardDraftButton");
const entryDateInput = document.querySelector("#entryDate");
const entryTitleInput = document.querySelector("#entryTitle");
const entrySummaryInput = document.querySelector("#entrySummary");
const entryTagInput = document.querySelector("#entryTag");
const entryLevelInput = document.querySelector("#entryLevel");
const SYNC_ENDPOINT = "http://127.0.0.1:8765/sync-today";
const DRAFT_ENDPOINT = "http://127.0.0.1:8765/draft-today";

const fallbackProjects = [];
const fallbackEntries = [];

function readEmbeddedJson(scriptId, fallback) {
  const node = document.querySelector(`#${scriptId}`);
  if (!node) {
    return fallback;
  }

  try {
    const parsed = JSON.parse(node.textContent || "");
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

async function loadJson(path, fallback) {
  try {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) {
      return fallback;
    }
    return await response.json();
  } catch {
    return fallback;
  }
}

async function loadContentSources() {
  const embeddedProjects = readEmbeddedJson("initialProjectsData", fallbackProjects);
  const embeddedEntries = readEmbeddedJson("initialEntriesData", fallbackEntries);
  const [projects, entries] = await Promise.all([
    loadJson("./content/projects.json", embeddedProjects),
    loadJson("./content/entries.json", embeddedEntries),
  ]);

  return {
    projects: Array.isArray(projects) ? projects : embeddedProjects,
    entries: Array.isArray(entries) ? entries : embeddedEntries,
  };
}

function loadEntries(defaultEntries) {
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return [...defaultEntries];
  }

  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) {
      return [...defaultEntries];
    }
    return mergeEntries(defaultEntries, parsed);
  } catch {
    return [...defaultEntries];
  }
}

function saveEntries(entries) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    return a.date < b.date ? 1 : -1;
  });
}

function formatLocalDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function mergeEntries(...entryGroups) {
  const merged = new Map();
  entryGroups.flat().forEach((entry) => {
    if (!entry || !entry.date || !entry.title) {
      return;
    }
    const key = `${entry.date}::${entry.title}`;
    if (!merged.has(key)) {
      merged.set(key, entry);
    }
  });
  return sortEntries([...merged.values()]);
}

function levelLabel(level) {
  return `信心值 ${"★".repeat(level)}`;
}

function projectEntryCount(entries) {
  return entries.filter((entry) => entry.tag === "项目").length;
}

function appendTextElement(parent, tagName, text, className = "") {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  element.textContent = text;
  parent.appendChild(element);
  return element;
}

function renderFeatured(projects) {
  featuredWorkList.innerHTML = "";

  projects.slice(0, 4).forEach((project, index) => {
    const item = document.createElement("a");
    item.className = "project-link-card";
    item.href = project.detailPage || project.finalDeliverableUrl || "#";

    const article = document.createElement("article");
    article.className = "featured-card";
    const top = document.createElement("div");
    top.className = "featured-top";
    appendTextElement(top, "span", project.tag, "featured-type");
    appendTextElement(top, "span", project.date, "featured-date");
    article.appendChild(top);
    appendTextElement(article, "h3", project.title);
    appendTextElement(article, "p", project.summary);
    appendTextElement(article, "span", `代表成果 ${index + 1}`, "featured-highlight");
    item.appendChild(article);
    featuredWorkList.appendChild(item);
  });
}

function renderProjectGrid(projects) {
  projectGrid.innerHTML = "";

  projects.forEach((project) => {
    const item = document.createElement("a");
    item.className = "project-link-card";
    item.href = project.detailPage || project.finalDeliverableUrl || "#";

    const article = document.createElement("article");
    article.className = `project-card ${project.accentClass || ""}`.trim();
    appendTextElement(article, "span", project.tag, "tag");
    appendTextElement(article, "h3", project.title);
    appendTextElement(article, "p", project.summary);
    appendTextElement(article, "span", "查看详情", "project-link-label");
    item.appendChild(article);
    projectGrid.appendChild(item);
  });
}

function renderResources(projects) {
  resourceGrid.innerHTML = "";

  projects
    .filter((project) => project.showInResources !== false)
    .forEach((project) => {
      const item = document.createElement("a");
      item.className = "resource-card";
      item.href = project.finalDeliverableUrl || project.detailPage || "#";
      appendTextElement(item, "span", project.finalDeliverableLabel || "最终交付");
      appendTextElement(item, "strong", project.finalDeliverableTitle || project.title);
      appendTextElement(item, "em", project.finalDeliverableSummary || project.summary);
      resourceGrid.appendChild(item);
    });
}

function renderTimeline(entries, projects, highlightedEntryKey = "") {
  const sortedEntries = sortEntries(entries);
  timelineList.innerHTML = "";

  sortedEntries.forEach((entry) => {
    const item = document.createElement("article");
    item.className = "timeline-item";
    const entryKey = `${entry.date}::${entry.title}`;
    if (entryKey === highlightedEntryKey) {
      item.classList.add("timeline-item-highlighted");
    }

    appendTextElement(item, "div", entry.date, "timeline-date");

    const track = document.createElement("div");
    track.className = "timeline-track";
    track.setAttribute("aria-hidden", "true");
    item.appendChild(track);

    const content = document.createElement("div");
    content.className = "timeline-content";
    appendTextElement(content, "h3", entry.title);
    appendTextElement(content, "p", entry.summary);

    const meta = document.createElement("div");
    meta.className = "timeline-meta";
    appendTextElement(meta, "span", entry.tag, "meta-pill");
    appendTextElement(meta, "span", levelLabel(entry.level), "meta-pill");
    content.appendChild(meta);
    item.appendChild(content);

    timelineList.appendChild(item);
  });

  totalEntriesNode.textContent = String(sortedEntries.length);
  projectCountNode.textContent = String(projectEntryCount(sortedEntries));
  if (sortedEntries.length > 0) {
    latestDateNode.textContent = sortedEntries[0].date;
    latestFocusNode.textContent = sortedEntries[0].title;
    latestSummaryNode.textContent = sortedEntries[0].summary;
  }

  renderFeatured(projects);
  renderProjectGrid(projects);
  renderResources(projects);

  if (highlightedEntryKey) {
    const highlighted = timelineList.querySelector(".timeline-item-highlighted");
    if (highlighted) {
      highlighted.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}

function setTodayDefault() {
  entryDateInput.value = formatLocalDate();
}

function resetToDefaults(defaultEntries, projects) {
  saveEntries(defaultEntries);
  renderTimeline(defaultEntries, projects);
  setTodayDefault();
  entryForm.reset();
  entryTagInput.value = "学习";
  entryLevelInput.value = "4";
  setTodayDefault();
  formStatus.textContent = "已恢复为首版默认记录";
}

function buildShareText(entries) {
  const latest = sortEntries(entries)[0];
  const lines = [
    "阿肯的 AI 学习之路",
    `最近更新: ${latest ? latest.date : "暂无"}`,
    latest ? `这次进步: ${latest.title}` : "这次进步: 暂无",
    latest ? latest.summary : "正在持续记录学习和项目成长。",
    `累计记录: ${entries.length} 条`,
  ];
  return lines.join("\n");
}

async function copyText(text, successMessage, fallbackMessage) {
  try {
    await navigator.clipboard.writeText(text);
    formStatus.textContent = successMessage;
  } catch {
    window.prompt("复制下面这句话，然后发给我：", text);
    formStatus.textContent = fallbackMessage;
  }
}

async function syncToday(entry) {
  const response = await fetch(SYNC_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(entry),
  });

  if (!response.ok) {
    let detail = "同步服务暂时不可用";
    try {
      const payload = await response.json();
      if (payload.error) {
        detail = payload.error;
      }
    } catch {}
    throw new Error(detail);
  }

  return response.json();
}

async function fetchTodayDraft() {
  const response = await fetch(DRAFT_ENDPOINT, { cache: "no-store" });
  if (!response.ok) {
    throw new Error("暂时拿不到今日草稿");
  }
  const payload = await response.json();
  return payload.entry;
}

function buildLocalDraft(projects) {
  const today = formatLocalDate();
  const todaysProjects = projects.filter((project) => project.public !== false && project.date === today);

  if (todaysProjects.length >= 2) {
    const titles = todaysProjects.slice(0, 3).map((project) => project.title).join("、");
    return {
      date: today,
      title: "整理并上线今天的作品更新",
      summary: `把 ${titles} 等项目的公开交付物和作品信息整理进个人站点，先生成一版可修改的今日草稿。`,
      tag: "项目",
      level: 4,
    };
  }

  if (todaysProjects.length === 1) {
    const [project] = todaysProjects;
    return {
      date: today,
      title: `推进${project.title}并整理公开内容`,
      summary: `继续推进 ${project.title}，并先整理一版适合公开展示的今日记录，稍后可以手动补充细节后再同步。`,
      tag: "项目",
      level: 4,
    };
  }

  return {
    date: today,
    title: "整理今天的公开学习内容",
    summary: "先生成一版本地草稿，把今天适合公开展示的学习、项目或工具进展整理成一句可分享的话。",
    tag: "学习",
    level: 4,
  };
}

function fillForm(entry) {
  entryDateInput.value = entry.date || "";
  entryTitleInput.value = entry.title || "";
  entrySummaryInput.value = entry.summary || "";
  entryTagInput.value = entry.tag || "学习";
  entryLevelInput.value = String(entry.level || 4);
}

async function initPage() {
  let { projects, entries: defaultEntries } = await loadContentSources();
  let entries = loadEntries(defaultEntries);

  renderTimeline(entries, projects);
  setTodayDefault();

  entryForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(entryForm);
    const entry = {
      date: String(formData.get("entryDate") || "").trim(),
      title: String(formData.get("entryTitle") || "").trim(),
      summary: String(formData.get("entrySummary") || "").trim(),
      tag: String(formData.get("entryTag") || "学习").trim(),
      level: Number(formData.get("entryLevel") || 4),
    };

    if (!entry.date || !entry.title || !entry.summary) {
      formStatus.textContent = "先把日期、标题和摘要补完整，再决定是否同步";
      return;
    }

    publishTodayButton.disabled = true;
    formStatus.textContent = "正在把这版内容同步到网站...";

    try {
      const result = await syncToday(entry);
      const updated = await loadContentSources();
      projects = updated.projects;
      defaultEntries = updated.entries;
      entries = mergeEntries([entry], defaultEntries, entries);
      saveEntries(entries);
      renderTimeline(entries, projects, `${entry.date}::${entry.title}`);
      formStatus.textContent = result.message || "今天的内容已经同步到网站";
    } catch (error) {
      formStatus.textContent = error instanceof Error ? error.message : "同步失败，请稍后再试";
    } finally {
      publishTodayButton.disabled = false;
    }
  });

  resetButton.addEventListener("click", () => {
    resetToDefaults(defaultEntries, projects);
    entries = [...defaultEntries];
  });

  copySummaryButton.addEventListener("click", async () => {
    const text = buildShareText(entries);
    await copyText(text, "分享简介已复制到剪贴板", "浏览器未能自动复制，已经弹出手动复制窗口");
  });

  draftTodayButton.addEventListener("click", async () => {
    draftTodayButton.disabled = true;
    formStatus.textContent = "正在生成今天的草稿...";

    try {
      const entry = await fetchTodayDraft();
      fillForm(entry);
      formStatus.textContent = "草稿已填进表单，你可以修改后再决定是否同步";
    } catch (error) {
      const fallbackDraft = buildLocalDraft(projects);
      fillForm(fallbackDraft);
      formStatus.textContent = "未连接同步服务，已先生成一版本地草稿；你可以修改后再同步";
    } finally {
      draftTodayButton.disabled = false;
    }
  });

  discardDraftButton.addEventListener("click", () => {
    entryForm.reset();
    entryTagInput.value = "学习";
    entryLevelInput.value = "4";
    setTodayDefault();
    formStatus.textContent = "这版草稿已放弃，你可以重新生成或手动填写";
  });
}

initPage();
