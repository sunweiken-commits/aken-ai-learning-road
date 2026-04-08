async function hydrateProjectDetail() {
  const slug = document.body.dataset.projectSlug;
  if (!slug) {
    return;
  }

  try {
    const response = await fetch("./content/projects.json", { cache: "no-store" });
    if (!response.ok) {
      return;
    }

    const projects = await response.json();
    const project = Array.isArray(projects) ? projects.find((item) => item.slug === slug) : null;
    if (!project) {
      return;
    }

    const titleNode = document.querySelector("[data-project-title]");
    const leadNode = document.querySelector("[data-project-lead]");
    const tagNode = document.querySelector("[data-project-tag]");
    const dateNode = document.querySelector("[data-project-date]");
    const primaryActionNode = document.querySelector("[data-project-primary-action]");
    const deliverableCardTitleNode = document.querySelector("[data-project-deliverable-title]");
    const deliverableCardSummaryNode = document.querySelector("[data-project-deliverable-summary]");
    const finalActionNode = document.querySelector("[data-project-final-link]");

    document.title = `${project.title} | 阿肯的 AI 学习之路`;

    if (titleNode) {
      titleNode.textContent = project.title;
    }
    if (leadNode) {
      leadNode.textContent = project.summary;
    }
    if (tagNode) {
      tagNode.textContent = project.tag;
    }
    if (dateNode) {
      dateNode.textContent = project.date;
    }
    if (primaryActionNode) {
      primaryActionNode.href = project.finalDeliverableUrl || project.detailPage || "#";
      primaryActionNode.textContent = `打开${project.finalDeliverableTitle || "最终交付"}`;
    }
    if (deliverableCardTitleNode) {
      deliverableCardTitleNode.textContent = project.finalDeliverableTitle || project.title;
    }
    if (deliverableCardSummaryNode) {
      deliverableCardSummaryNode.textContent = project.finalDeliverableSummary || project.summary;
    }
    if (finalActionNode) {
      finalActionNode.href = project.finalDeliverableUrl || project.detailPage || "#";
    }
  } catch {
    // Keep static fallback content when content source is unavailable.
  }
}

hydrateProjectDetail();
