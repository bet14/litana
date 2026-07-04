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

/* Report page: prev/next chunk nav arrows.
   Primary source: the #litana-nav-data <script> tag baked into this report's
   own HTML by rebuild_index() - works even when the report is opened
   directly via file:// (double-click), since it needs no network/fetch call.
   Fallback: fetch assets/files.json (only works when served over http(s),
   e.g. via serve.bat) - kept for reports generated before this feature
   existed, whose HTML wasn't regenerated yet. */
function chunkNumber(filename) {
  const match = /^chunk[_-]?0*(\d+)/i.exec(filename || "");
  return match ? parseInt(match[1], 10) : null;
}

function buildNavArrow(direction, neighbor) {
  const a = document.createElement("a");
  a.id = `nav-${direction}`;
  a.className = `nav-arrow nav-${direction}`;
  a.innerHTML = direction === "prev" ? "&larr;" : "&rarr;";
  if (neighbor) {
    a.href = `${neighbor.filename}.html`;
    const label = neighbor.chunk_label || neighbor.filename;
    a.title = label;
    a.setAttribute("aria-label", `${direction === "prev" ? "Chunk trước" : "Chunk sau"}: ${label}`);
  } else {
    a.classList.add("disabled");
    a.setAttribute("aria-disabled", "true");
    a.setAttribute("aria-label", direction === "prev" ? "Không có chunk trước" : "Không có chunk sau");
  }
  document.body.appendChild(a);
}

function initNavArrowsFromEmbeddedData() {
  const el = document.getElementById("litana-nav-data");
  if (!el) return false;
  let data;
  try {
    data = JSON.parse(el.textContent || "{}");
  } catch {
    return false;
  }
  if (!data || (!data.prev && !data.next)) return false;
  buildNavArrow("prev", data.prev || null);
  buildNavArrow("next", data.next || null);
  return true;
}

function initNavArrowsFromFetch() {
  const stem = decodeURIComponent(location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
  if (!stem || stem === "index") return;
  fetch("assets/files.json")
    .then((r) => r.json())
    .then((files) => {
      const current = files.find((f) => f.filename === stem);
      if (!current) return;
      const currentKey = `${normalizeKey(current.title)}|||${normalizeKey(current.author)}`;
      const sameWork = files
        .filter((f) => `${normalizeKey(f.title)}|||${normalizeKey(f.author)}` === currentKey)
        .sort((a, b) => (chunkNumber(a.filename) ?? 0) - (chunkNumber(b.filename) ?? 0));
      const idx = sameWork.findIndex((f) => f.filename === stem);
      buildNavArrow("prev", idx > 0 ? sameWork[idx - 1] : null);
      buildNavArrow("next", idx < sameWork.length - 1 ? sameWork[idx + 1] : null);
    })
    .catch(() => {});
}

function initNavArrows() {
  if (initNavArrowsFromEmbeddedData()) return;
  initNavArrowsFromFetch();
}

document.addEventListener("DOMContentLoaded", initNavArrows);

/* Arrow keys jump to the prev/next chunk button, unless the user is typing
   in a text field (e.g. the vocab search box). */
document.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const active = document.activeElement;
  const typing = active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
  if (typing) return;
  const target = document.getElementById(e.key === "ArrowLeft" ? "nav-prev" : "nav-next");
  if (target && !target.classList.contains("disabled")) {
    window.location.href = target.getAttribute("href");
  }
});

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

/* Folds AI-extracted title/author to a comparable key: strips accents,
   lowercases, collapses whitespace. The AI re-guesses title/author separately
   for every chunk, so the same book can come back as "Du cote de chez Swann"
   for one chunk and "Du côté de chez Swann" for another - grouping on the raw
   string would split one work into several index entries. Mirrors
   _normalize_key() in core/html_generator.py. */
function normalizeKey(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

function mostCommon(counts) {
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

function groupByWork(files) {
  const groups = new Map();
  files.forEach((f) => {
    const key = `${normalizeKey(f.title)}|||${normalizeKey(f.author)}`;
    if (!groups.has(key)) {
      groups.set(key, { titleCounts: new Map(), authorCounts: new Map(), items: [] });
    }
    const g = groups.get(key);
    const title = f.title || "Không rõ tựa đề";
    const author = f.author || "";
    g.titleCounts.set(title, (g.titleCounts.get(title) || 0) + 1);
    g.authorCounts.set(author, (g.authorCounts.get(author) || 0) + 1);
    g.items.push(f);
  });
  return [...groups.values()].map((g) => ({
    title: mostCommon(g.titleCounts),
    author: mostCommon(g.authorCounts),
    items: g.items,
  }));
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
