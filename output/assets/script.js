/* LitAna shared behaviour - shared by every generated report/index page. */

(function initTheme() {
  const saved = localStorage.getItem("litana-theme");
  const preferred = saved || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", preferred);
})();

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("litana-theme", next);
}

function toggleSidebar() {
  const sidebar = document.querySelector("nav.sidebar");
  const overlay = document.querySelector(".sidebar-overlay");
  if (!sidebar) return;
  const open = sidebar.classList.toggle("open");
  if (overlay) overlay.classList.toggle("open", open);
}

function closeSidebar() {
  const sidebar = document.querySelector("nav.sidebar");
  const overlay = document.querySelector(".sidebar-overlay");
  if (sidebar) sidebar.classList.remove("open");
  if (overlay) overlay.classList.remove("open");
}

function copyQuote(button) {
  const quoteEl = button.closest(".evidence, .example").querySelector("blockquote");
  const text = quoteEl ? quoteEl.textContent.trim() : "";
  navigator.clipboard.writeText(text).then(() => {
    const original = button.textContent;
    button.textContent = "Đã copy";
    setTimeout(() => { button.textContent = original; }, 1200);
  });
}

function filterVocab(input) {
  const query = input.value.trim().toLowerCase();
  const rows = document.querySelectorAll("table.vocab-table tbody tr");
  rows.forEach((row) => {
    const match = row.textContent.toLowerCase().includes(query);
    row.style.display = match ? "" : "none";
  });
}

/* Index page: expects a global
   LITANA_FILES = [{file, filename, chunk_label, title, author, date, mtime}, ...] */
function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function fmtMtime(ts) {
  if (!ts) return "";
  const d = new Date(ts * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function groupByWork(files) {
  const groups = new Map();
  files.forEach((f) => {
    const key = `${f.title || ""}|||${f.author || ""}`;
    if (!groups.has(key)) {
      groups.set(key, {
        title: f.title || "Không rõ tựa đề",
        author: f.author || "",
        items: [],
      });
    }
    groups.get(key).items.push(f);
  });
  return [...groups.values()];
}

function renderIndexPage() {
  const workList = document.getElementById("work-list");
  if (!workList || typeof LITANA_FILES === "undefined") return;

  const query = (document.getElementById("search-input")?.value || "").trim().toLowerCase();
  const matches = (f) => !query
    || (f.title || "").toLowerCase().includes(query)
    || (f.author || "").toLowerCase().includes(query)
    || (f.chunk_label || "").toLowerCase().includes(query)
    || (f.filename || "").toLowerCase().includes(query);

  const filtered = LITANA_FILES.filter(matches);

  const recent = [...filtered].sort((a, b) => (b.mtime || 0) - (a.mtime || 0)).slice(0, 5);
  document.getElementById("recent-row").innerHTML = recent.map((f) => `
    <a class="recent-card" href="${f.file}">
      <span class="chunk-num">${escapeHtml(f.chunk_label || f.filename)}</span>
      <span class="fname">${escapeHtml(f.title || f.filename)}</span>
      <span class="mtime">${fmtMtime(f.mtime)}</span>
    </a>`).join("");

  const groups = groupByWork(filtered).sort((a, b) => a.title.localeCompare(b.title, "vi"));
  groups.forEach((g) => g.items.sort((a, b) => (
    (a.chunk_label || a.filename).localeCompare(b.chunk_label || b.filename, "vi", { numeric: true })
  )));

  workList.innerHTML = groups.map((g) => `
    <details class="work-group" open>
      <summary>
        <span class="work-title">${escapeHtml(g.title)}</span>
        ${g.author ? `<span class="work-author">${escapeHtml(g.author)}</span>` : ""}
        <span class="work-count">${g.items.length} chunk</span>
      </summary>
      <div class="work-chunks">
        ${g.items.map((f) => `
          <a href="${f.file}">
            <span class="chunk-num">${escapeHtml(f.chunk_label || f.filename)}</span>
            <span class="mtime">${fmtMtime(f.mtime)}</span>
          </a>`).join("")}
      </div>
    </details>`).join("");

  document.getElementById("empty-msg").style.display = filtered.length ? "none" : "block";
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("work-list") && typeof LITANA_FILES !== "undefined") {
    renderIndexPage();
  }
});
