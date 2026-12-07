(() => {
  "use strict";

  const STORAGE_KEY = "creatorkit.ideas.v1";
  const $ = (selector) => document.querySelector(selector);
  const form = $("#idea-form");
  const ideaList = $("#idea-list");
  const emptyState = $("#empty-state");
  const editDialog = $("#edit-dialog");

  let ideas = loadIdeas();

  function loadIdeas() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(stored) ? stored.filter((item) =>
        item && typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.status === "string"
      ) : [];
    } catch {
      return [];
    }
  }

  function saveIdeas() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ideas));
      return true;
    } catch {
      showMessage("Could not save. Check your browser storage settings.", true);
      return false;
    }
  }

  function showMessage(message, isError = false) {
    const target = $("#form-message");
    target.textContent = message;
    target.style.color = isError ? "var(--red)" : "var(--green)";
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function render() {
    const query = $("#search-input").value.trim().toLowerCase();
    const filter = $("#status-filter").value;
    const visibleIdeas = ideas.filter((idea) => {
      const matchesQuery = [idea.title, idea.notes, idea.platform]
        .join(" ").toLowerCase().includes(query);
      return matchesQuery && (filter === "all" || idea.status === filter);
    });

    $("#total-count").textContent = String(ideas.length);
    $("#progress-count").textContent = String(ideas.filter((idea) => idea.status === "In progress").length);
    $("#ready-count").textContent = String(ideas.filter((idea) => idea.status === "Ready").length);

    ideaList.replaceChildren();
    if (visibleIdeas.length === 0) {
      const state = emptyState.cloneNode(true);
      state.hidden = false;
      if (ideas.length > 0) {
        state.querySelector("h3").textContent = "No matching ideas";
        state.querySelector("p").textContent = "Try another search or status filter.";
        state.querySelector("button").hidden = true;
      }
      ideaList.append(state);
      return;
    }

    visibleIdeas.slice().sort((a, b) => b.createdAt - a.createdAt).forEach((idea) => {
      const card = createElement("article", "idea-card");
      const top = createElement("div", "idea-card-top");
      const info = document.createElement("div");
      info.append(
        createElement("h3", "", idea.title),
        createElement("div", "idea-meta", idea.platform + " · " + formatDate(idea.createdAt))
      );
      const statusClass = idea.status === "Ready" ? "ready" :
        idea.status === "In progress" ? "progress" :
        idea.status === "Published" ? "published" : "";
      top.append(info, createElement("span", "status-pill " + statusClass, idea.status));
      card.append(top);
      if (idea.notes) card.append(createElement("p", "idea-notes", idea.notes));

      const actions = createElement("div", "idea-actions");
      const edit = createElement("button", "text-button", "Edit");
      edit.type = "button";
      edit.addEventListener("click", () => openEdit(idea.id));
      const remove = createElement("button", "text-button danger", "Delete");
      remove.type = "button";
      remove.addEventListener("click", () => deleteIdea(idea.id));
      actions.append(edit, remove);
      card.append(actions);
      ideaList.append(card);
    });
  }

  function formatDate(timestamp) {
    return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function addIdea(event) {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    if (!title) return;

    ideas.push({
      id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2),
      title,
      platform: String(data.get("platform") || "YouTube"),
      notes: String(data.get("notes") || "").trim(),
      status: "Idea",
      createdAt: Date.now()
    });

    if (saveIdeas()) {
      form.reset();
      showMessage("Idea saved on this device.");
      render();
    }
  }

  function openEdit(id) {
    const idea = ideas.find((item) => item.id === id);
    if (!idea) return;
    $("#edit-id").value = idea.id;
    $("#edit-title").value = idea.title;
    $("#edit-platform").value = idea.platform;
    $("#edit-status").value = idea.status;
    $("#edit-notes").value = idea.notes || "";
    editDialog.showModal();
  }

  function saveEdit(event) {
    event.preventDefault();
    const id = $("#edit-id").value;
    const idea = ideas.find((item) => item.id === id);
    if (!idea) return;
    idea.title = $("#edit-title").value.trim();
    idea.platform = $("#edit-platform").value;
    idea.status = $("#edit-status").value;
    idea.notes = $("#edit-notes").value.trim();
    if (saveIdeas()) {
      editDialog.close();
      render();
    }
  }

  function deleteIdea(id) {
    const idea = ideas.find((item) => item.id === id);
    if (!idea || !window.confirm("Delete this idea? This cannot be undone.")) return;
    ideas = ideas.filter((item) => item.id !== id);
    if (saveIdeas()) render();
  }

  function generateTitles() {
    const topic = $("#topic-input").value.trim();
    const results = $("#title-results");
    results.replaceChildren();
    if (!topic) {
      results.append(createElement("p", "form-message", "Enter a topic first."));
      return;
    }

    const templates = [
      "Everything You Need to Know About {topic}",
      "I Tried {topic} — Here's What I Learned",
      "The Truth About {topic}",
      "5 Things Nobody Tells You About {topic}",
      "A Beginner's Guide to {topic}"
    ];

    templates.forEach((template) => {
      const row = createElement("div", "title-result");
      const title = createElement("span", "", template.replace("{topic}", topic));
      const copy = createElement("button", "copy-button", "Copy");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(title.textContent);
          copy.textContent = "Copied";
        } catch {
          copy.textContent = "Select text";
        }
      });
      row.append(title, copy);
      results.append(row);
    });
  }

  function exportIdeas() {
    const blob = new Blob([JSON.stringify(ideas, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "creatorkit-ideas.json";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  form.addEventListener("submit", addIdea);
  $("#edit-form").addEventListener("submit", saveEdit);
  $("#search-input").addEventListener("input", render);
  $("#status-filter").addEventListener("change", render);
  $("#generate-button").addEventListener("click", generateTitles);
  $("#export-button").addEventListener("click", exportIdeas);
  $("#top-add-button").addEventListener("click", () => {
    $("#idea-title").focus();
    $("#new-idea").scrollIntoView({ behavior: "smooth", block: "center" });
  });
  $("#empty-add-button").addEventListener("click", () => $("#idea-title").focus());

  render();
})();