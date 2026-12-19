"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => DailyFolio
});
module.exports = __toCommonJS(main_exports);
var import_obsidian3 = require("obsidian");

// src/catalog.ts
var import_obsidian = require("obsidian");

// src/core.ts
var pad = (n) => String(n).padStart(2, "0");
function day(t = /* @__PURE__ */ new Date()) {
  return [t.getFullYear(), pad(t.getMonth() + 1), pad(t.getDate())].join("-");
}
var dateOf = (d) => /* @__PURE__ */ new Date(d + "T12:00:00");
var valid = (d) => /^\d{4}-\d\d-\d\d$/.test(d) && day(dateOf(d)) === d;
function shift(d, by) {
  const t = dateOf(d);
  t.setDate(t.getDate() + by);
  return day(t);
}
function key(path, folder) {
  const d = path.slice(folder.length + 1, -3);
  return path === folder + "/" + d + ".md" && valid(d) ? d : "";
}
function checkFolder(f) {
  return f.length > 0 && f.split("/").every(
    (x) => x.trim() === x && !!x && !x.startsWith(".") && !/[\\:*?"<>|\x00-\x1f]/.test(x)
  );
}
var titles = ["\u6BCF\u65E5\u8BFB\u4E86\u542C\u4E86\u770B\u4E86", "\u6BCF\u65E5\u788E\u788E\u5FF5"];
var headings = ["## \u{1F4D6} [[\u6BCF\u65E5\u8BFB\u4E86\u542C\u4E86\u770B\u4E86]]", "## \u{1F4DD} [[\u6BCF\u65E5\u788E\u788E\u5FF5]]"];
var builtin = [
  "---",
  "type: \u65E5\u8BB0",
  "date: {{date}}",
  "weather:",
  "---",
  "",
  headings[0],
  "",
  "",
  headings[1],
  ""
].join("\n");
function template(raw, d) {
  if (!valid(d) || !raw.trim() || raw.includes("<%") || raw.replaceAll("{{date}}", "").includes("{{"))
    throw Error("\u4EC5\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\u3002\u8BF7\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u6216\u79FB\u9664\u811A\u672C\u3002");
  return raw.replaceAll("{{date}}", d);
}
function scan(raw) {
  const lines = [];
  let yaml = false, fence = "", section = -1;
  for (const m of raw.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const text = m[0].trim(), index = m.index;
    if (!index && text === "---") {
      yaml = true;
      continue;
    }
    if (yaml) {
      if (text === "---" || text === "...") yaml = false;
      continue;
    }
    if (fence) {
      if (text.length >= fence.length && text.split("").every((c) => c === fence[0]))
        fence = "";
      continue;
    }
    const block = text.match(/^(`{3,}|~{3,})/);
    if (block) {
      fence = block[1];
      continue;
    }
    const heading = /^#{1,2}\s/.test(m[0]);
    if (heading)
      section = titles.findIndex(
        (t) => text.replace(/^##\s+(?:📖|📝)?\s*/, "").replace(/^\[\[(.*)\]\]$/, "$1") === t
      );
    lines.push({ text, index, end: index + m[0].length, section, heading });
  }
  return { lines, unsafe: !!(yaml || fence) };
}
function append(raw, section, input) {
  if (!input.trim() || !headings[section]) throw Error("\u8BF7\u8F93\u5165\u5185\u5BB9");
  const { lines, unsafe } = scan(raw);
  const targets = lines.filter((l) => l.heading && l.section === section);
  if (unsafe || targets.length > 1)
    throw Error("\u6807\u9898\u91CD\u590D\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const stop = targets.length ? lines.find((l) => l.heading && l.index > targets[0].index)?.index : void 0;
  const before = raw.slice(0, stop ?? raw.length);
  return before + (before && !before.endsWith("\n") ? nl : "") + (!targets.length ? nl + headings[section] + nl : "") + nl + input.trim().replace(/\r?\n/g, nl) + nl + nl + raw.slice(stop ?? raw.length);
}
function summarize(raw) {
  const parts = ["", "", ""];
  let count = 0, photo = "";
  for (const { text, heading, section } of scan(raw).lines) {
    if (!text || text === "---" || heading && (section >= 0 || text.includes("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929")) || /^>\s*\[!warning\].*情绪稳定/.test(text) || /^今天是.*dateformat.*那年今日/.test(text))
      continue;
    photo || (photo = text.match(
      /!\[\[([^|\]]+\.(?:png|jpe?g|webp|gif))(?:\|[^\]]*)?\]\]/i
    )?.[1] || "");
    const s = text.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2").replace(/^#+\s*/, "");
    const i = section < 0 ? 2 : section;
    if (parts[i].length < 240)
      parts[i] = (parts[i] + " " + s).trim().slice(0, 240);
    count += s.replace(/\s/g, "").length;
  }
  return { parts, count, photo };
}
function range(top, height, size, n) {
  return [
    Math.max(0, Math.floor(top / size) - 3),
    Math.min(n, Math.ceil((Math.max(0, top) + height) / size) + 3)
  ];
}
function editable(raw, i) {
  const { lines, unsafe } = scan(raw);
  if (unsafe) throw Error("\u6A21\u677F\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const headers = lines.filter((l) => l.heading);
  const hits = headers.filter((l) => l.section === i);
  if (i < 2 && hits.length > 1) throw Error("\u5B58\u5728\u91CD\u590D\u680F\u76EE\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  if (i < 2 && !hits.length) return null;
  let start = i === 2 ? metadataEnd(raw) : hits[0].end;
  const limit = i === 2 ? raw.length : headers.find((h) => h.index >= start)?.index ?? raw.length;
  const part = raw.slice(start, limit);
  const leading = part.match(
    /^(?:[ \t]*\r?\n)*(?:>\s*\[!warning\][^\n]*情绪稳定[^\n]*\n)?(?:[ \t]*\r?\n)*/
  )?.[0] || "";
  start += leading.length;
  const value = raw.slice(start, limit).replace(/(?:\r?\n)+$/, "");
  return {
    start,
    end: start + value.length,
    value: value.replace(/\r\n/g, "\n")
  };
}
function replacePart(raw, i, text) {
  const slot = editable(raw, i);
  if (!slot) return append(raw, i, text);
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const before = raw.slice(0, slot.start), after = raw.slice(slot.end);
  return before + (before && !before.endsWith("\n") ? nl : "") + text.replace(/\r?\n/g, nl) + (after && !after.startsWith(nl) ? nl + nl : "") + after;
}
function metadataEnd(raw) {
  const meta = raw.match(
    /^---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m
  );
  return meta?.index === 0 ? meta[0].length : 0;
}
function readable(raw) {
  return raw.slice(metadataEnd(raw)).replace(/^---[ \t]*\r?\n/, "").replace(
    /^[ \t]*(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\s*\1[ \t]*\r?$/gim,
    ""
  ).replace(/^今天是.*dateformat.*那年今日.*$/gm, "").replace(/^##\s*(?:📸\s*)?历史上的今天\s*$/gm, "").replace(/^>\s*\[!warning\].*情绪稳定.*$/gm, "").trim();
}
function previewSections(raw) {
  const heads = scan(raw).lines.filter((l) => l.heading);
  const parts = ["", "", ""];
  let offset = 0, i = 2;
  for (const h of heads) {
    parts[i] += raw.slice(offset, h.index);
    i = h.section < 0 ? 2 : h.section;
    offset = i === 2 ? h.index : h.end;
  }
  parts[i] += raw.slice(offset);
  return parts.map(readable);
}

// src/catalog.ts
var Catalog = class {
  constructor(app, folder, notify) {
    this.app = app;
    this.folder = folder;
    this.notify = notify;
    this.rows = /* @__PURE__ */ new Map();
    this.paths = /* @__PURE__ */ new Map();
    this.closed = false;
    this.generation = /* @__PURE__ */ new Map();
    this.queue = [];
    this.running = false;
  }
  async start() {
    const files = this.app.vault.getMarkdownFiles();
    for (const f of files) {
      const d = key(f.path, this.folder);
      if (d) this.paths.set(d, f.path);
    }
    this.notify();
    try {
      let id = this.app.loadLocalStorage("daily-folio-cache");
      if (!id) {
        id = crypto.randomUUID();
        this.app.saveLocalStorage("daily-folio-cache", id);
      }
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(
          "daily-folio-1-" + id + "-" + this.folder,
          1
        );
        req.onupgradeneeded = () => req.result.createObjectStore("summaries");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      if (this.closed) {
        db.close();
        return;
      }
      this.db = db;
    } catch {
    }
    this.queue = [...this.paths.keys()].sort();
    this.pump();
  }
  async pump() {
    if (this.running || this.closed) return;
    this.running = true;
    while (this.queue.length && !this.closed) {
      const batch = this.queue.splice(-16);
      await Promise.all(batch.map((d) => this.read(d, false)));
      if (!this.closed) this.notify();
      await new Promise((r) => setTimeout(r, 12));
    }
    this.running = false;
  }
  focus(prefix) {
    if (!this.queue.length) return;
    const priority = this.queue.filter((d) => d.startsWith(prefix));
    if (priority.length)
      this.queue = this.queue.filter((d) => !d.startsWith(prefix)).concat(priority);
  }
  store() {
    return this.db?.transaction("summaries", "readwrite").objectStore("summaries");
  }
  async read(d, fresh) {
    const path = this.paths.get(d);
    if (!path || this.closed) return;
    const f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof import_obsidian.TFile)) return;
    const stamp = f.stat.mtime + ":" + f.stat.size + ":" + f.stat.ctime;
    const rev = this.generation.get(d);
    const current = () => !this.closed && rev === this.generation.get(d);
    try {
      let row;
      if (!fresh && this.db)
        row = await new Promise((resolve) => {
          const req = this.db.transaction("summaries").objectStore("summaries").get(d);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(void 0);
        });
      if (!current()) return;
      if (!row || row.stamp !== stamp) {
        const raw = await this.app.vault.cachedRead(f);
        if (!current()) return;
        row = { ...summarize(raw), stamp };
        this.rows.set(d, row);
        this.store()?.put(row, d);
      } else this.rows.set(d, row);
    } catch {
    }
  }
  change(path, removed = false) {
    const d = key(path, this.folder);
    if (!d || this.closed) return;
    this.generation.set(d, (this.generation.get(d) || 0) + 1);
    if (removed) {
      this.paths.delete(d);
      this.rows.delete(d);
      this.store()?.delete(d);
      this.notify();
      return;
    }
    this.paths.set(d, path);
    void this.read(d, true).then(() => {
      if (!this.closed) this.notify();
    });
  }
  close() {
    this.closed = true;
    this.db?.close();
  }
};

// src/view.ts
var import_obsidian2 = require("obsidian");
var TYPE = "daily-folio";
var themes = {
  mist: "\u96FE\u84DD",
  vellum: "\u5BA3\u7EB8",
  grove: "\u677E\u5EAD",
  ember: "\u591C\u706F",
  iris: "\u66AE\u7D2B",
  native: "\u8DDF\u968F Obsidian"
};
var labels = ["\u8BFB\u4E86\u542C\u4E86\u770B\u4E86", "\u788E\u788E\u5FF5", "\u5176\u4ED6"];
function button(el, text, fn, icon = "", cls = "") {
  const b = el.createEl("button", {
    cls: "df-btn " + cls,
    attr: { "aria-label": text, title: text }
  });
  if (icon) (0, import_obsidian2.setIcon)(b, icon);
  if (!icon || cls.includes("label")) b.createSpan({ text });
  b.onclick = fn;
  return b;
}
var Folio = class extends import_obsidian2.ItemView {
  constructor(leaf, p) {
    super(leaf);
    this.p = p;
    this.selected = day();
    this.mode = 0;
    this.filter = -1;
    this.q = "";
    this.dates = [];
    this.data = [];
    this.written = [];
    this.compact = false;
    this.frame = 0;
    this.size = 0;
    this.ready = false;
    this.slice = "";
    this.target = "";
    this.lastDay = day();
    this.expanded = "";
    this.pendingEdit = 0;
    this.cards = /* @__PURE__ */ new Map();
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "\u65E5\u9875 \xB7 Daily Folio";
  }
  getIcon() {
    return "book-open";
  }
  async onOpen() {
    const c = this.contentEl;
    c.empty();
    c.addClass("df");
    this.toolbar = c.createDiv({ cls: "df-toolbar" });
    const layout = c.createDiv({ cls: "df-layout" });
    this.side = layout.createDiv({ cls: "df-side" });
    this.scroll = layout.createDiv({ cls: "df-reader" });
    this.cal = this.scroll.createDiv({ cls: "df-cal" });
    this.canvas = this.scroll.createDiv({ cls: "df-canvas" });
    this.scroll.onscroll = () => {
      if (!this.frame)
        this.frame = requestAnimationFrame(() => {
          this.frame = 0;
          this.paint();
        });
    };
    const ro = new ResizeObserver(() => {
      this.compact = c.clientWidth < 830;
      this.update();
    });
    ro.observe(c);
    this.register(() => ro.disconnect());
    this.ready = true;
    this.update();
  }
  async onClose() {
    this.ready = false;
    this.endEdit();
    this.closeHover();
    this.clearCards();
    cancelAnimationFrame(this.frame);
    this.contentEl.empty();
  }
  go(d, mode = 0) {
    if (!valid(d)) return;
    this.selected = d;
    this.mode = mode;
    this.q = "";
    this.filter = -1;
    this.target = d;
    this.p.catalog.focus(d.slice(0, 7));
    this.update();
  }
  bar() {
    const t = this.toolbar;
    t.empty();
    ["\u65E5\u8BB0\u6D41", "\u6708\u89C8", "\u62FC\u8D34", "\u6D1E\u5BDF"].forEach((s, i) => {
      button(
        t,
        s,
        () => {
          this.target = "";
          this.q = "";
          this.filter = -1;
          this.mode = i;
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        this.mode === i ? "active" : ""
      );
    });
    t.createDiv({ cls: "df-spacer" });
    button(
      t,
      "\u56DE\u5230\u6708\u5386",
      () => {
        this.scroll.scrollTop = 0;
        this.paint();
      },
      "calendar-days"
    );
    button(t, "\u641C\u7D22", () => this.search(), "search");
    button(
      t,
      "\u4E3B\u9898\u4E0E\u5E03\u5C40",
      () => {
        const menu = new import_obsidian2.Menu();
        for (const [k, v] of Object.entries(themes))
          menu.addItem(
            (it) => it.setTitle(v).setChecked(k === this.p.opts.theme).onClick(() => {
              this.p.opts.theme = k;
              this.p.save();
            })
          );
        menu.addSeparator();
        menu.addItem(
          (it) => it.setTitle("\u4E13\u6CE8\u6A21\u5F0F").setChecked(this.p.opts.focus).onClick(() => {
            this.p.opts.focus = !this.p.opts.focus;
            this.p.save();
          })
        );
        menu.showAtPosition(this.position());
      },
      "palette"
    );
  }
  position() {
    const r = this.toolbar.getBoundingClientRect();
    return { x: r.right - 150, y: r.bottom };
  }
  search() {
    const m = new import_obsidian2.Modal(this.app);
    m.setTitle("\u641C\u7D22\u65E5\u671F\u4E0E\u6458\u8981");
    const input = m.contentEl.createEl("input", {
      type: "search",
      placeholder: "\u5173\u952E\u8BCD\u6216 YYYY-MM-DD",
      cls: "df-search"
    });
    input.value = this.q;
    const run = () => {
      this.mode = 0;
      this.filter = -1;
      this.target = "";
      this.q = input.value.trim();
      m.close();
      this.update();
      this.scroll.scrollTop = 0;
      this.paint();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") run();
    };
    button(m.contentEl, "\u641C\u7D22", run);
    m.open();
    input.focus();
  }
  calendar() {
    const el = this.cal;
    el.empty();
    const d = this.selected, t = dateOf(d), m = d.slice(0, 7);
    const head = el.createDiv({ cls: "df-head" });
    const monthTitle = head.createEl("label", {
      cls: "df-month-title",
      text: t.getMonth() + 1 + " \u6708 "
    });
    monthTitle.createEl("em", { text: String(t.getFullYear()) });
    const jump = monthTitle.createEl("input", {
      type: "month",
      attr: { "aria-label": "\u8DF3\u5230\u5E74\u6708" }
    });
    jump.value = m;
    jump.onclick = () => {
      try {
        jump.showPicker();
      } catch {
      }
    };
    jump.onchange = () => this.go(jump.value + "-01", this.mode);
    const month = (n) => this.go(
      day(new Date(t.getFullYear(), t.getMonth() + n, 1, 12)),
      this.mode
    );
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u4E0A\u6708", () => month(-1), "chevron-left");
    button(head, "\u4E0B\u6708", () => month(1), "chevron-right");
    button(head, "\u4ECA\u5929", () => this.go(day()));
    const grid = el.createDiv({ cls: "df-month" });
    for (const s of "\u4E00\u4E8C\u4E09\u56DB\u4E94\u516D\u65E5") grid.createEl("small", { text: s });
    const start = (dateOf(m + "-01").getDay() + 6) % 7;
    for (let n = 0; n < start; n++) grid.createSpan();
    for (let n = 1; n <= 31; n++) {
      const k = m + "-" + pad(n);
      if (!valid(k)) break;
      const b = button(
        grid,
        String(n),
        () => this.go(k),
        "",
        k === d ? "active" : ""
      );
      b.title = k;
      if (this.p.catalog.rows.get(k)?.count) b.addClass("marked");
    }
    if (this.q || this.filter >= 0)
      button(el, (this.q || labels[this.filter]) + " \xD7", () => this.go(d));
  }
  stats() {
    const a = this.side;
    a.empty();
    if (this.mode !== 3 && (this.compact || this.p.opts.focus)) return;
    const { rows, paths } = this.p.catalog;
    const m = this.selected.slice(0, 7), today = day();
    const month = this.written.filter((k) => k.startsWith(m));
    let chain = 0;
    for (let d = rows.get(today)?.count ? today : shift(today, -1); rows.get(d)?.count; d = shift(d, -1))
      chain++;
    const card = a.createDiv({ cls: "df-card" });
    card.createEl("b", { text: "\u8BB0\u5F55\u8DB3\u8FF9" });
    const stats = card.createDiv({ cls: "df-numbers" });
    [
      [paths.size, "\u65E5\u671F\u6587\u4EF6"],
      [month.length, "\u672C\u6708\u5199\u8FC7"],
      [chain, "\u8FDE\u7EED\u5929\u6570"]
    ].forEach(([n, l]) => {
      const e = stats.createDiv();
      e.createEl("strong", { text: Number(n).toLocaleString() });
      e.createEl("small", { text: String(l) });
    });
    const heat = card.createDiv({ cls: "df-heat" });
    const end = shift(today, (7 - dateOf(today).getDay()) % 7);
    for (let i = 139; i >= 0; i--) {
      const d = shift(end, -i), n = rows.get(d)?.count || 0;
      const b = button(
        heat,
        d,
        () => this.go(d),
        "",
        "h" + (n > 500 ? 5 : n > 200 ? 4 : n > 80 ? 3 : n ? 2 : 1)
      );
      b.empty();
      b.title = d + " \xB7 " + n + " \u5B57\u7B26";
    }
    const memory = a.createDiv({ cls: "df-card df-years" });
    memory.createEl("b", { text: "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929 \xB7 " + this.selected.slice(5) });
    this.years(memory, this.selected);
    const counts = a.createDiv({ cls: "df-card" });
    counts.createEl("b", { text: m + " \xB7 \u6708\u5EA6\u7247\u6BB5" });
    labels.forEach((s, i) => {
      const n = month.filter((k) => rows.get(k)?.parts[i]).length;
      const b = button(
        counts,
        s + "\u3000" + n + " \u5929",
        () => {
          this.q = "";
          this.mode = 0;
          this.filter = i;
          this.target = "";
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        "df-metric"
      );
      const meter = b.createEl("progress");
      meter.max = month.length || 1;
      meter.value = n;
    });
    if (this.written.length)
      button(
        counts,
        "\u968F\u673A\u56DE\u987E",
        () => this.go(
          this.written[Math.floor(Math.random() * this.written.length)]
        ),
        "shuffle",
        "label"
      );
    if (rows.size !== paths.size)
      a.createEl("small", { text: "\u5DF2\u7D22\u5F15 " + rows.size + " / " + paths.size });
    if (this.p.status) a.createEl("small", { text: this.p.status });
  }
  earlier(d) {
    return this.dates.filter((k) => k < d && k.slice(4) === d.slice(4));
  }
  text(d) {
    return this.p.catalog.rows.get(d)?.parts.filter(Boolean).join("\u3000") || "";
  }
  clearCards() {
    for (const card of this.cards.values()) {
      card.owner.unload();
      card.el.remove();
    }
    this.cards.clear();
  }
  closeHover() {
    window.clearTimeout(this.hoverTimer);
    this.popup?.remove();
    this.popup = void 0;
    this.hoverRender?.unload();
    this.hoverRender = void 0;
  }
  laterClose() {
    window.clearTimeout(this.hoverTimer);
    this.hoverTimer = window.setTimeout(() => this.closeHover(), 260);
  }
  async markdown(host, md, path, owner) {
    host.addClass("df-md");
    host.addClass("markdown-rendered");
    try {
      await import_obsidian2.MarkdownRenderer.render(this.app, md, host, path, owner);
    } catch {
      host.textContent = "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587";
    }
  }
  years(host, d, exit) {
    const dates = this.earlier(d);
    if (!dates.length) host.createEl("p", { text: "\u8FD9\u4E00\u5929\u8FD8\u6CA1\u6709\u5F80\u5E74\u8BB0\u5F55" });
    for (const k of dates) {
      const b = button(
        host,
        k,
        () => {
          this.closeHover();
          exit?.();
          this.go(k);
        },
        "calendar-days",
        "label df-year"
      );
      b.removeAttribute("title");
      const show = () => {
        this.closeHover();
        this.hoverTimer = window.setTimeout(async () => {
          if (!b.isConnected) return;
          const doc = b.ownerDocument;
          const pop = this.popup = doc.body.createDiv({ cls: "df df-hover" });
          pop.dataset.theme = this.p.opts.theme;
          pop.createEl("strong", { text: k });
          pop.onmouseenter = () => window.clearTimeout(this.hoverTimer);
          pop.onmouseleave = () => this.laterClose();
          const content = pop.createDiv();
          const r = b.getBoundingClientRect(), w = doc.documentElement.clientWidth, h = doc.documentElement.clientHeight;
          pop.style.left = Math.max(
            8,
            Math.min(
              w - pop.offsetWidth - 8,
              r.right + 6 + pop.offsetWidth < w ? r.right + 6 : r.left - pop.offsetWidth - 6
            )
          ) + "px";
          pop.style.top = Math.max(8, Math.min(h - Math.min(550, h * 0.7) - 10, r.top - 36)) + "px";
          const path = this.p.catalog.paths.get(k), file = this.app.vault.getAbstractFileByPath(path);
          const owner = this.hoverRender = new import_obsidian2.Component();
          owner.load();
          try {
            if (!(file instanceof import_obsidian2.TFile)) throw Error();
            const raw = await this.app.vault.cachedRead(file);
            if (pop !== this.popup) return;
            await this.markdown(
              content,
              readable(raw) || "\u6682\u65E0\u6B63\u6587",
              path,
              owner
            );
          } catch {
            content.textContent = "\u65E0\u6CD5\u8BFB\u53D6\u65E5\u8BB0";
          }
        }, 160);
      };
      b.onmouseenter = show;
      b.onfocus = show;
      b.onmouseleave = () => this.laterClose();
      b.onblur = () => this.laterClose();
      b.onkeydown = (e) => {
        if (e.key === "Escape") this.closeHover();
      };
    }
  }
  history(d) {
    const m = new import_obsidian2.Modal(this.app);
    m.setTitle("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929 \xB7 " + d.slice(5));
    m.contentEl.addClass("df");
    m.contentEl.dataset.theme = this.p.opts.theme;
    this.years(m.contentEl, d, () => m.close());
    m.onClose = () => this.closeHover();
    m.open();
  }
  writeToday() {
    this.go(day());
    void this.edit(day(), 1);
  }
  endEdit() {
    ++this.pendingEdit;
    this.active?.el.remove();
    this.active = void 0;
    this.slice = "";
  }
  async edit(d, i) {
    if (this.active?.d === d) {
      this.active.area.focus();
      return;
    }
    const token = ++this.pendingEdit;
    const folder = this.p.opts.folder, path = folder + "/" + d + ".md", draft = "daily-folio-inline:" + path + ":" + i;
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base = file instanceof import_obsidian2.TFile ? await this.app.vault.read(file) : null;
      if (!this.ready || token !== this.pendingEdit || this.mode || !this.data.includes(d))
        return;
      const initial = base === null ? "" : editable(base, i)?.value || "";
      const saved = this.app.loadLocalStorage(draft);
      this.endEdit();
      this.expanded = "";
      const el = this.canvas.createDiv({ cls: "df-entry df-edit" });
      const head = el.createDiv({ cls: "df-head" });
      head.createEl("b", { text: d + " \xB7 " + (i === 2 ? "\u6B63\u6587" : labels[i]) });
      head.createDiv({ cls: "df-spacer" });
      const area = el.createEl("textarea", {
        cls: "df-inline",
        placeholder: i === 1 && this.p.opts.prompt ? this.p.opts.prompt : "\u5728\u8FD9\u91CC\u5199\u4E0B Markdown\u2026"
      });
      const hint = el.createEl("small", {
        text: "\u2318 / Ctrl + Enter \u4FDD\u5B58 \xB7 Esc \u6536\u8D77\u5E76\u4FDD\u7559\u8349\u7A3F"
      });
      const conflict = saved && saved.initial !== initial;
      area.value = saved?.text ?? initial;
      if (conflict)
        hint.textContent = "\u539F\u6587\u5DF2\u53D8\u5316\uFF0C\u65E7\u8349\u7A3F\u4EC5\u4F9B\u590D\u5236\u3002\u4E22\u5F03\u8349\u7A3F\u540E\u91CD\u65B0\u7F16\u8F91\u3002";
      else if (saved) hint.textContent = "\u5DF2\u6062\u590D\u672C\u673A\u8349\u7A3F";
      this.active = { d, el, area };
      const finish = () => {
        if (this.active?.el === el) {
          this.endEdit();
          this.update();
        }
      };
      const discard = button(head, "\u53D6\u6D88", () => {
        this.app.saveLocalStorage(draft, null);
        finish();
      });
      discard.title = "\u53D6\u6D88\u7F16\u8F91\u5E76\u4E22\u5F03\u6B64\u8349\u7A3F";
      const save = button(
        head,
        "\u4FDD\u5B58",
        async () => {
          if (save.disabled) return;
          if (area.value === initial) {
            finish();
            return;
          }
          save.disabled = discard.disabled = area.disabled = true;
          try {
            await this.p.write(d, i, area.value, folder, base, true);
            if (this.app.loadLocalStorage(draft)?.text === area.value)
              this.app.saveLocalStorage(draft, null);
            finish();
          } catch (err) {
            new import_obsidian2.Notice(String(err), 8e3);
          } finally {
            save.disabled = discard.disabled = area.disabled = false;
          }
        },
        "",
        "active"
      );
      save.disabled = !!conflict;
      area.readOnly = !!conflict;
      area.oninput = () => this.app.saveLocalStorage(
        draft,
        area.value === initial ? null : { initial, text: area.value }
      );
      area.onkeydown = (e) => {
        if (e.isComposing) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          finish();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          save.click();
        }
      };
      this.paint();
      area.focus({ preventScroll: true });
      area.setSelectionRange(area.value.length, area.value.length);
      el.scrollIntoView({ block: "nearest" });
    } catch (e) {
      new import_obsidian2.Notice(String(e));
    }
  }
  async original(d) {
    const f = this.app.vault.getAbstractFileByPath(
      this.p.catalog.paths.get(d) || ""
    );
    if (f instanceof import_obsidian2.TFile) await this.app.workspace.getLeaf("tab").openFile(f);
    else new import_obsidian2.Notice("\u627E\u4E0D\u5230\u539F\u6587");
  }
  update() {
    if (!this.ready) return;
    const { catalog, opts } = this.p;
    if (this.selected === this.lastDay) this.selected = day();
    this.lastDay = day();
    const el = this.contentEl;
    el.dataset.theme = opts.theme;
    el.toggleClass("df-alone", this.compact || opts.focus);
    el.toggleClass("df-insight", this.mode === 3);
    this.dates = Array.from(catalog.paths.keys()).sort().reverse();
    this.written = this.dates.filter((d) => catalog.rows.get(d)?.count);
    const prefix = this.selected.slice(0, 7);
    const oldHeight = this.cal.offsetHeight;
    const oldTop = this.scroll.scrollTop - oldHeight;
    const oldIndex = Math.max(0, Math.floor(oldTop / this.size) || 0) * (this.mode === 2 ? 2 : 1);
    const oldKey = this.data[oldIndex];
    const fraction = oldTop % this.size;
    this.data = this.q ? this.dates.filter(
      (d) => (d + " " + this.text(d)).toLowerCase().includes(this.q.toLowerCase())
    ) : this.filter >= 0 ? this.written.filter(
      (d) => d.startsWith(prefix) && catalog.rows.get(d)?.parts[this.filter]
    ) : this.mode ? this.dates.filter((d) => d.startsWith(prefix)) : Array.from(/* @__PURE__ */ new Set([this.selected, day(), ...this.dates])).sort().reverse();
    this.bar();
    this.calendar();
    this.stats();
    this.size = this.mode === 1 ? 64 : this.mode === 2 ? 182 : this.compact ? 264 : 246;
    const cols = this.mode === 2 ? 2 : 1;
    this.canvas.style.height = Math.max(1, Math.ceil(this.data.length / cols)) * this.size + "px";
    this.slice = "";
    if (this.target) {
      const i = this.data.indexOf(this.target);
      this.scroll.scrollTop = i > 0 ? this.cal.offsetHeight + Math.floor(i / cols) * this.size : 0;
      this.target = "";
    } else if (oldKey && oldTop > 0) {
      const i = this.data.indexOf(oldKey);
      if (i >= 0)
        this.scroll.scrollTop = this.cal.offsetHeight + Math.floor(i / cols) * this.size + fraction;
    }
    this.paint();
  }
  paint() {
    if (!this.ready) return;
    if (this.mode || !this.data.includes(this.expanded)) this.expanded = "";
    const index = this.data.indexOf(this.active?.d || this.expanded);
    if (this.active && (this.mode !== 0 || index < 0)) this.endEdit();
    if (this.mode === 3) {
      this.clearCards();
      this.slice = "";
      return;
    }
    const cols = this.mode === 2 ? 2 : 1;
    const extra = this.active ? 156 : this.expanded ? 320 : 0;
    if (this.active) {
      this.active.el.style.top = index * this.size + "px";
      this.active.el.style.height = this.size + extra + "px";
    }
    const n = Math.ceil(this.data.length / cols);
    this.canvas.style.height = Math.max(1, n) * this.size + extra + "px";
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const [start, end] = range(
      top > index * this.size ? top - extra : top,
      this.scroll.clientHeight + extra,
      this.size,
      n
    );
    const slice = start + ":" + end;
    if (this.slice === slice) return;
    this.slice = slice;
    this.canvas.querySelector(".df-empty")?.remove();
    if (!this.data.length)
      this.canvas.createEl("p", { cls: "df-empty", text: "\u6682\u65E0\u5339\u914D\u8BB0\u5F55" });
    const keep = /* @__PURE__ */ new Set();
    for (let j = start * cols; j < Math.min(end * cols, this.data.length); j++) {
      const d = this.data[j];
      if (d === this.active?.d) continue;
      keep.add(d);
      const summary = this.p.catalog.rows.get(d);
      const signature = [
        this.mode,
        this.filter,
        this.p.opts.folder,
        summary?.stamp,
        this.expanded === d,
        this.p.catalog.paths.has(d),
        this.lastDay
      ].join("/");
      let card = this.cards.get(d);
      if (!card || card.signature !== signature) {
        card?.owner.unload();
        card?.el.remove();
        const el = this.canvas.createDiv({
          cls: "df-entry df-mode" + this.mode
        });
        const owner = new import_obsidian2.Component();
        owner.load();
        card = { el, owner, signature };
        this.cards.set(d, card);
        void this.renderDay(d, el, owner).catch(() => {
          el.createEl("small", { text: "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587" });
        });
      }
      card.el.style.top = Math.floor(j / cols) * this.size + (j > index ? extra : 0) + "px";
      card.el.toggleClass("df-expanded", this.expanded === d);
      card.el.style.height = this.size + (this.expanded === d ? extra : 0) + "px";
      if (cols === 2) card.el.style.left = j % 2 ? "50%" : "0";
    }
    for (const [d, card] of this.cards)
      if (!keep.has(d)) {
        card.el.remove();
        card.owner.unload();
        this.cards.delete(d);
      }
  }
  async renderDay(d, row, owner) {
    const path = this.p.catalog.paths.get(d);
    const mode = this.mode;
    const open = () => mode ? this.go(d) : path ? void this.original(d) : void this.edit(d, 1);
    const line = row.createDiv({ cls: "df-head" });
    button(line, d + (d === day() ? " \xB7 \u4ECA\u5929" : ""), open, "", "df-date");
    line.createDiv({ cls: "df-spacer" });
    if (!mode) {
      if (path)
        button(
          line,
          this.expanded === d ? "\u6536\u8D77" : "\u5C55\u5F00\u5168\u6587",
          () => {
            this.expanded = this.expanded === d ? "" : d;
            this.endEdit();
            this.paint();
          },
          this.expanded === d ? "chevrons-up" : "chevrons-down"
        );
      button(line, "\u90A3\u5E74\u4ECA\u65E5", () => this.history(d), "history");
      if (path) button(line, "\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00\u539F\u6587", open, "file-text");
    }
    const file = path && this.app.vault.getAbstractFileByPath(path);
    const raw = file instanceof import_obsidian2.TFile ? await this.app.vault.cachedRead(file) : "";
    if (row.parentElement !== this.canvas) return;
    const parts = previewSections(raw);
    if (mode) {
      const md = parts.filter(Boolean).join("\n\n");
      const preview = row.createDiv({ cls: "df-excerpt" });
      preview.tabIndex = 0;
      preview.onclick = (e) => {
        if (!e.target.closest("a")) open();
      };
      preview.onkeydown = (e) => {
        if (e.key === "Enter") open();
      };
      await this.markdown(preview, md || "\u67E5\u770B\u65E5\u8BB0", path || "", owner);
      return;
    }
    if (!path) row.createEl("small", { text: "\u5C1A\u672A\u843D\u7B14 \xB7 \u4FDD\u5B58\u540E\u521B\u5EFA\u6587\u4EF6" });
    for (let i = 0; i < 3; i++) {
      const text = parts[i];
      if (this.filter >= 0 && i !== this.filter || i === 2 && !text)
        continue;
      const part = row.createDiv({ cls: "df-part" });
      const edit = () => void this.edit(d, i);
      if (i < 2)
        button(part, labels[i], edit, i ? "pencil-line" : "book-open", "label");
      const body = part.createDiv({ cls: "df-body" });
      body.tabIndex = 0;
      body.setAttribute("aria-label", "\u7F16\u8F91" + labels[i]);
      body.onclick = (e) => {
        if (e.target.closest("a,button,input,video,audio") || body.ownerDocument.getSelection()?.isCollapsed === false)
          return;
        edit();
      };
      body.onkeydown = (e) => {
        if (e.key === "Enter" && e.target === body) edit();
      };
      if (text) void this.markdown(body, text, path || "", owner);
      else body.createEl("small", { text: "\u70B9\u51FB\u5199\u5165\u2026" });
    }
  }
};

// src/git.ts
async function git(cwd, ...args) {
  const { execFile } = require("node:child_process");
  return new Promise(
    (resolve, reject) => execFile(
      "git",
      ["--literal-pathspecs", ...args],
      {
        cwd,
        timeout: 25e3,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" }
      },
      (err, out) => err ? reject(
        Error("Git " + args[0] + " \u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u3001\u6743\u9650\u548C\u4ED3\u5E93\u72B6\u6001")
      ) : resolve(out.trimEnd())
    )
  );
}
async function identity(root) {
  const g = (...a) => git(root, ...a);
  if (await g("rev-parse", "--show-prefix")) throw Error("\u4EC5\u652F\u6301\u5E93\u6839\u76EE\u5F55\u4ED3\u5E93");
  const branch = await g("symbolic-ref", "--short", "HEAD");
  const remote = await g("config", "--get", "branch." + branch + ".remote");
  if (remote.startsWith("-") || remote === ".") throw Error("\u8BF7\u914D\u7F6E\u8FDC\u7AEF");
  const upstream = await g("rev-parse", "--abbrev-ref", "@{u}");
  if (upstream !== remote + "/" + branch) throw Error("\u9700\u8981\u540C\u540D\u4E0A\u6E38\u5206\u652F");
  const url = await g("remote", "get-url", "--push", "--all", remote);
  if (url.includes("\n") || url !== await g("remote", "get-url", remote))
    throw Error("\u9700\u8981\u552F\u4E00\u4E14\u4E00\u81F4\u7684\u540C\u6B65\u5730\u5740");
  return { remote, branch, url };
}
async function sync(root, repo, files, allowed) {
  const g = (...a) => git(root, ...a);
  const guard = async () => {
    if (!allowed() || JSON.stringify(await identity(root)) !== JSON.stringify(repo))
      throw Error("\u540C\u6B65\u914D\u7F6E\u53D8\u66F4\uFF0C\u5DF2\u6682\u505C");
  };
  await guard();
  await g("fetch", "--no-tags", repo.remote);
  const head = await g("rev-parse", "HEAD");
  if (head !== await g("rev-parse", "@{u}"))
    throw Error("\u672C\u5730\u4E0E\u8FDC\u7AEF\u63D0\u4EA4\u4E0D\u540C\uFF0C\u8BF7\u7528 Git \u540C\u6B65\u540E\u91CD\u8BD5");
  const changes = (await g("status", "--porcelain=v1", "-z", "--untracked-files=all")).split("\0").filter(Boolean);
  if (!changes.length) return;
  const fs = require("node:fs/promises");
  const path = require("node:path");
  for (const state of [
    "MERGE_HEAD",
    "CHERRY_PICK_HEAD",
    "REVERT_HEAD",
    "rebase-apply",
    "rebase-merge"
  ]) {
    const p = await g("rev-parse", "--git-path", state);
    if (await fs.stat(path.resolve(root, p)).then(
      () => true,
      (e) => {
        if (e.code === "ENOENT") return false;
        throw e;
      }
    ))
      throw Error("\u8BF7\u5148\u5B8C\u6210\u5F53\u524D Git \u64CD\u4F5C");
  }
  for (const change of changes) {
    const file = change.slice(3);
    if (![" M ", "?? "].includes(change.slice(0, 3)) || !files.has(file) || await fs.readFile(path.join(root, file), "utf8") !== files.get(file))
      throw Error("\u6709\u5176\u4ED6\u6539\u52A8\u6216\u6682\u5B58\u5185\u5BB9\uFF0C\u8BF7\u624B\u52A8\u540C\u6B65");
  }
  await guard();
  const paths = changes.map((c) => c.slice(3));
  await g("add", "--", ...paths);
  for (const file of paths)
    if (await g("rev-parse", ":" + file) !== await g("hash-object", "--", file) || await fs.readFile(path.join(root, file), "utf8") !== files.get(file))
      throw Error("\u6682\u5B58\u671F\u95F4\u6587\u4EF6\u53D8\u5316\uFF0C\u8BF7\u68C0\u67E5\u6682\u5B58\u533A");
  if (head !== await g("rev-parse", "HEAD")) throw Error("\u5206\u652F\u5DF2\u66F4\u65B0");
  await guard();
  await g("commit", "--only", "-m", "Update daily notes", "--", ...paths);
  const commit = await g("rev-parse", "HEAD");
  if (head !== await g("rev-parse", "HEAD^") || (await g("diff", "--name-only", "-z", head, commit)).split("\0").some((f) => f && !files.has(f)))
    throw Error("\u63D0\u4EA4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u624B\u52A8\u68C0\u67E5");
  for (const f of paths)
    if (await g("rev-parse", commit + ":" + f) !== await g("hash-object", "--", f) || await fs.readFile(path.join(root, f), "utf8") !== files.get(f))
      throw Error("\u63D0\u4EA4\u5185\u5BB9\u6709\u53D8\u5316\uFF0C\u8BF7\u624B\u52A8\u68C0\u67E5");
  await guard();
  await g("push", repo.remote, commit + ":refs/heads/" + repo.branch);
}

// src/main.ts
var defaults = {
  folder: "daily",
  theme: "mist",
  startup: false,
  template: "",
  prompt: "",
  focus: false
};
var DailyFolio = class extends import_obsidian3.Plugin {
  constructor() {
    super(...arguments);
    this.opts = { ...defaults };
    this.status = "";
    this.pending = /* @__PURE__ */ new Map();
    this.busy = false;
    this.stopped = false;
    this.writing = /* @__PURE__ */ new Set();
  }
  async onload() {
    this.opts = {
      ...defaults,
      ...this.app.loadLocalStorage("daily-folio-settings")
    };
    if (!checkFolder(this.opts.folder)) this.opts.folder = "daily";
    this.registerView(TYPE, (l) => new Folio(l, this));
    this.addRibbonIcon("book-open", "\u6253\u5F00\u65E5\u9875", () => void this.open());
    this.addCommand({
      id: "open",
      name: "\u6253\u5F00\u65E5\u9875",
      callback: () => void this.open()
    });
    this.addCommand({
      id: "today",
      name: "\u5199\u4ECA\u5929",
      callback: () => void this.open().then((v) => v?.writeToday())
    });
    this.addCommand({
      id: "history",
      name: "\u90A3\u5E74\u4ECA\u65E5",
      callback: () => void this.open().then((v) => v?.history(day()))
    });
    this.addSettingTab(new Settings(this.app, this));
    this.catalog = new Catalog(
      this.app,
      this.opts.folder,
      () => this.refresh()
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      void this.catalog.start();
      for (const event of ["create", "modify", "delete"]) {
        const callback = (f) => this.catalog.change(f.path, event === "delete");
        this.registerEvent(vault.on(event, callback));
      }
      this.registerEvent(
        vault.on("rename", (f, old) => {
          this.catalog.change(old, true);
          this.catalog.change(f.path);
        })
      );
      if (this.opts.startup) void this.open();
    });
    let today = day();
    this.registerInterval(
      window.setInterval(() => {
        if (today !== day()) {
          today = day();
          this.refresh();
        }
      }, 6e4)
    );
    if (import_obsidian3.Platform.isDesktopApp)
      this.repo = this.app.loadLocalStorage("daily-folio-repo") || void 0;
    if (this.repo) this.status = "Git \u5DF2\u542F\u7528";
  }
  reset() {
    this.catalog?.close();
    this.catalog = new Catalog(
      this.app,
      this.opts.folder,
      () => this.refresh()
    );
    void this.catalog.start();
  }
  save() {
    this.app.saveLocalStorage("daily-folio-settings", this.opts);
    this.refresh();
  }
  refresh() {
    if (this.stopped || this.redraw !== void 0) return;
    this.redraw = window.setTimeout(() => {
      this.redraw = void 0;
      for (const leaf of this.app.workspace.getLeavesOfType(TYPE))
        if (leaf.view instanceof Folio) leaf.view.update();
    }, 110);
  }
  async open() {
    const w = this.app.workspace;
    const leaf = w.getLeavesOfType(TYPE)[0] || w.getLeaf("tab");
    if (leaf.getViewState().type !== TYPE)
      await leaf.setViewState({ type: TYPE, active: true });
    await w.revealLeaf(leaf);
    if (leaf.view instanceof Folio) return leaf.view;
  }
  async write(d, i, text, folder, base, replace = false) {
    if (!valid(d) || !text.trim() || folder !== this.opts.folder || !checkFolder(folder))
      throw Error("\u8BF7\u68C0\u67E5\u65E5\u671F\u3001\u76EE\u5F55\u548C\u5185\u5BB9");
    const path = folder + "/" + d + ".md";
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const v = this.app.vault;
      const f = v.getAbstractFileByPath(path);
      let written = "";
      if (f instanceof import_obsidian3.TFile) {
        await v.process(f, (raw) => {
          if (raw !== base)
            throw Error("\u539F\u6587\u5DF2\u53D8\u5316\u3002\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u5148\u6838\u5BF9\u539F\u6587\u518D\u91CD\u65B0\u6253\u5F00\u8349\u7A3F\u3002");
          return written = replace ? replacePart(raw, i, text) : append(raw, i, text);
        });
      } else {
        if (f || base !== null) throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u6539\u53D8\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
        let raw = builtin;
        if (this.opts.template) {
          const t = v.getAbstractFileByPath(this.opts.template);
          if (!(t instanceof import_obsidian3.TFile) || t.extension !== "md")
            throw Error("\u672A\u627E\u5230\u6A21\u677F");
          raw = await v.read(t);
        }
        written = append(template(raw, d), i, text);
        if (!v.getAbstractFileByPath(folder)) await v.createFolder(folder);
        await v.create(path, written);
      }
      this.catalog.change(path);
      if (this.repo) {
        this.pending.set(path, written);
        this.status = "\u672C\u5730\u5DF2\u5B58 \xB7 \u5F85\u540C\u6B65";
        this.defer();
      }
    } finally {
      this.writing.delete(path);
    }
  }
  get root() {
    const a = this.app.vault.adapter;
    return a instanceof import_obsidian3.FileSystemAdapter ? a.getBasePath() : "";
  }
  get managed() {
    return !!this.repo;
  }
  setRepo(r) {
    this.repo = r;
    this.pending.clear();
    window.clearTimeout(this.schedule);
    this.app.saveLocalStorage("daily-folio-repo", r || null);
    this.status = r ? "Git \u5DF2\u542F\u7528" : "";
    this.refresh();
  }
  defer() {
    window.clearTimeout(this.schedule);
    this.schedule = window.setTimeout(() => void this.flush(), 6e4);
  }
  async flush() {
    if (this.busy || !this.repo || this.stopped) return;
    this.busy = true;
    const r = this.repo, files = new Map(this.pending);
    try {
      this.status = "\u68C0\u67E5 Git\u2026";
      this.refresh();
      await sync(this.root, r, files, () => this.repo === r && !this.stopped);
      if (r !== this.repo) return;
      for (const [path, raw] of files)
        if (this.pending.get(path) === raw) this.pending.delete(path);
      this.status = this.pending.size ? "\u5F85\u540C\u6B65" : "Git \u5DF2\u68C0\u67E5";
      if (this.pending.size) this.defer();
    } catch (e) {
      this.status = "\u540C\u6B65\u6682\u505C";
      new import_obsidian3.Notice(String(e), 9e3);
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
  onunload() {
    this.stopped = true;
    this.catalog.close();
    window.clearTimeout(this.redraw);
    window.clearTimeout(this.schedule);
  }
};
var Settings = class extends import_obsidian3.PluginSettingTab {
  constructor(app, p) {
    super(app, p);
    this.p = p;
  }
  display() {
    const { containerEl: c, p } = this;
    c.empty();
    new import_obsidian3.Setting(c).setName("\u65E5\u9875 \xB7 Daily Folio").setHeading();
    new import_obsidian3.Setting(c).setName("\u542F\u52A8\u65F6\u6253\u5F00\u65E5\u9875").setDesc("\u53EA\u6253\u5F00\u89C6\u56FE\uFF0C\u4E0D\u521B\u5EFA\u6587\u4EF6").addToggle(
      (t) => t.setValue(p.opts.startup).onChange((v) => {
        p.opts.startup = v;
        p.save();
      })
    );
    new import_obsidian3.Setting(c).setName("\u4E3B\u9898").addDropdown(
      (t) => t.addOptions(themes).setValue(p.opts.theme).onChange((v) => {
        p.opts.theme = v;
        p.save();
      })
    );
    let folder = p.opts.folder;
    new import_obsidian3.Setting(c).setName("\u65E5\u8BB0\u76EE\u5F55").setDesc("\u53EA\u8BC6\u522B\u6B64\u76EE\u5F55\u4E0B YYYY-MM-DD.md\uFF0C\u5207\u6362\u76EE\u5F55\u4F1A\u5173\u95ED Git").addText(
      (t) => t.setValue(folder).onChange((v) => {
        folder = v.trim();
      })
    ).addButton(
      (b) => b.setButtonText("\u5E94\u7528").onClick(() => {
        if (!checkFolder(folder)) {
          new import_obsidian3.Notice("\u65E0\u6548\u76EE\u5F55");
          return;
        }
        p.setRepo();
        p.opts.folder = folder;
        p.save();
        p.reset();
        this.display();
      })
    );
    new import_obsidian3.Setting(c).setName("\u6A21\u677F\u6587\u4EF6").setDesc(
      "\u7559\u7A7A\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u3002\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\uFF0C\u4E0D\u6267\u884C Templater \u811A\u672C\u3002"
    ).addText(
      (t) => t.setPlaceholder("templates/journal.md").setValue(p.opts.template).onChange((v) => {
        p.opts.template = v.trim();
        p.save();
      })
    );
    new import_obsidian3.Setting(c).setName("\u788E\u788E\u5FF5\u63D0\u793A").setDesc("\u4EC5\u5728\u5199\u4F5C\u65F6\u663E\u793A").addText(
      (t) => t.setValue(p.opts.prompt).onChange((v) => {
        p.opts.prompt = v;
        p.save();
      })
    );
    if (!import_obsidian3.Platform.isDesktopApp || !p.root) return;
    new import_obsidian3.Setting(c).setName("Git \xB7 \u5F53\u524D\u8BBE\u5907").setHeading();
    new import_obsidian3.Setting(c).setName("\u68C0\u67E5\u672C\u5730\u72B6\u6001").setDesc("\u4E0D\u8054\u7F51\uFF0C\u4E0D\u4FEE\u6539\u4ED3\u5E93").addButton(
      (b) => b.setButtonText("\u68C0\u67E5").onClick(async () => {
        try {
          new import_obsidian3.Notice(
            (await git(p.root, "status", "--short", "--branch")).slice(
              0,
              400
            ),
            8e3
          );
        } catch (e) {
          new import_obsidian3.Notice(String(e));
        }
      })
    );
    new import_obsidian3.Setting(c).setName("\u81EA\u52A8\u63D0\u4EA4\u548C\u63A8\u9001").setDesc(
      "\u4EC5\u7528\u4E8E\u5DF2\u914D\u7F6E\u4E0A\u6E38\u7684\u79C1\u6709\u65E5\u8BB0\u5E93\u3002\u786E\u8BA4\u8FDC\u7AEF\u8BBF\u95EE\u6743\u9650\uFF0C\u5E76\u5173\u95ED\u5176\u4ED6\u81EA\u52A8\u540C\u6B65\u5DE5\u5177\u3002\u4FDD\u5B58 60 \u79D2\u540E\u5C1D\u8BD5\u63A8\u9001\uFF0C\u9000\u51FA\u5E94\u7528\u4F1A\u53D6\u6D88\u5F85\u6267\u884C\u4EFB\u52A1\u3002"
    ).addButton(
      (b) => b.setButtonText(p.managed ? "\u5173\u95ED" : "\u68C0\u67E5\u4E0A\u6E38").onClick(async () => {
        if (p.managed) {
          p.setRepo();
          this.display();
          return;
        }
        try {
          const repo = await identity(p.root);
          if (repo.url.includes("://") && repo.url.split("://")[1].split("/")[0].includes("@"))
            throw Error("\u8BF7\u4F7F\u7528\u4E0D\u542B\u51ED\u636E\u7684\u4ED3\u5E93\u5730\u5740");
          const m = new import_obsidian3.Modal(this.app);
          m.setTitle("\u5141\u8BB8\u5C06\u65E5\u8BB0\u63A8\u9001\u81F3\u6B64\u8FDC\u7AEF\uFF1F");
          m.contentEl.createEl("p", { text: repo.url + " \xB7 " + repo.branch });
          m.contentEl.createEl("p", {
            text: "\u4EC5\u63A8\u9001\u65E5\u9875\u5199\u5165\u7684\u65E5\u671F\u6587\u4EF6\uFF0C\u5305\u542B\u5B8C\u6574\u6B63\u6587\u3002\u4E0D\u4F1A\u81EA\u52A8\u62C9\u53D6\u6216\u5408\u5E76\u3002"
          });
          m.contentEl.createEl("button", { text: "\u5141\u8BB8\u81EA\u52A8\u63A8\u9001" }).onclick = () => {
            p.setRepo(repo);
            m.close();
            this.display();
          };
          m.open();
        } catch (e) {
          new import_obsidian3.Notice(String(e));
        }
      })
    );
    if (p.managed)
      new import_obsidian3.Setting(c).setName(p.status).addButton(
        (b) => b.setButtonText("\u7ACB\u5373\u68C0\u67E5\u5E76\u91CD\u8BD5").onClick(() => p.flush())
      );
  }
};
