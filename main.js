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
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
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
var import_obsidian8 = require("obsidian");

// src/covers.ts
function imagePath(path) {
  return /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path) && !/[\\:|[\]#"]/.test(path) && !Array.from(path).some((c) => c.charCodeAt(0) < 32) && !path.split("/").some((s) => !s || s === "." || s === "..");
}
function metadata(raw) {
  if (!/^---[ \t]*(?:\r?\n|$)/.test(raw)) return "";
  return raw.match(
    /^---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m
  )?.[0] ?? null;
}
function fields(meta) {
  return Array.from(
    meta.matchAll(
      /^[ \t]*(?:folio-cover|'folio-cover'|"folio-cover")[ \t]*:[^\n]*\n/gm
    )
  );
}
function link(line) {
  const value = line.slice(line.indexOf(":") + 1).trim();
  const path = value.match(/^(["']?)\[\[([^\]]+)\]\]\1$/)?.[2];
  return path && imagePath(path) ? path : "";
}
function coverOf(raw) {
  const first = fields(metadata(raw) || "")[0];
  return first && !/^\s/.test(first[0]) ? link(first[0]) : "";
}
function withCover(raw, path) {
  if (path && !imagePath(path))
    throw Error("\u8BF7\u9009\u62E9\u5E93\u5185\u56FE\u7247\uFF0C\u6587\u4EF6\u540D\u4E0D\u80FD\u5305\u542B\u53CC\u94FE\u7279\u6B8A\u7B26\u53F7");
  const meta = metadata(raw);
  if (meta === null || raw.startsWith("\uFEFF"))
    throw Error("\u8BF7\u5148\u68C0\u67E5\u65E5\u8BB0\u5F00\u5934\u7684\u5C5E\u6027\u533A");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const line = path ? "folio-cover: " + JSON.stringify("[[" + path + "]]") + nl : "";
  if (!meta) return line ? "---" + nl + line + "---" + nl + raw : raw;
  const matches = fields(meta);
  const field = matches[0];
  if (matches.length > 1 || field && (/^\s/.test(field[0]) || !link(field[0])))
    throw Error("\u65E0\u6CD5\u5B89\u5168\u4FEE\u6539 folio-cover\uFF0C\u8BF7\u5728\u539F\u6587\u68C0\u67E5\u8BE5\u5C5E\u6027");
  const start = field?.index ?? meta.indexOf("\n") + 1;
  const end = start + (field?.[0].length || 0);
  return raw.slice(0, start) + line + raw.slice(end);
}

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
function weekStart(d) {
  return shift(d, -((dateOf(d).getDay() + 6) % 7));
}
function historyDates(date, dates, around = false) {
  if (!around)
    return dates.filter((d) => d < date && d.slice(4) === date.slice(4));
  const available = new Set(dates);
  const year = Number(date.slice(0, 4));
  const anchors = new Set(
    dates.flatMap((d) => {
      const y = Number(d.slice(0, 4));
      return [y - 1, y, y + 1];
    })
  );
  const found = /* @__PURE__ */ new Set();
  for (const y of anchors) {
    if (y >= year) continue;
    const anniversary = y + date.slice(4);
    const center = valid(anniversary) ? anniversary : y + "-02-28";
    for (let offset = -3; offset <= 3; offset++) {
      const d = shift(center, offset);
      if (d < date && available.has(d)) found.add(d);
    }
  }
  return [...found].sort().reverse();
}
function heatWindow(today, selected) {
  const end = shift(weekStart(today), 6);
  const start = shift(end, -139);
  const first = selected < start || selected > end ? shift(weekStart(selected), -133) : start;
  return Array.from({ length: 140 }, (_, i) => shift(first, i));
}
function checkFolder(f) {
  return f.length > 0 && f.split("/").every(
    (x) => x.trim() === x && !!x && !x.startsWith(".") && !/[\\:*?"<>|]/.test(x) && !Array.from(x).some((c) => c.charCodeAt(0) < 32)
  );
}
var defaults = ["\u8BB0\u5F55", "\u968F\u60F3"];
function label(s) {
  return s.trim().replace(/^##\s+/, "").replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, "").replace(/^\[\[([^|\]]+)(?:\|[^\]]+)?\]\]$/, "$1").trim();
}
function sectionsOf(input) {
  const list = input.split(/\r?\n/).map((s) => s.trim().replace(/^##\s+/, "")).filter(Boolean);
  const names = list.map(label);
  if (!list.length || names.some((s) => !s || /^#|^历史上的今天$|<%|\{\{/.test(s)) || new Set(names).size !== list.length)
    throw Error("\u8BF7\u586B\u5199\u4E0D\u91CD\u590D\u7684\u4E8C\u7EA7\u6807\u9898\uFF0C\u6BCF\u884C\u4E00\u4E2A\uFF0C\u4E0D\u542B\u811A\u672C\u6216\u5386\u53F2\u4E0A\u7684\u4ECA\u5929");
  return list;
}
function aliasesOf(input, names) {
  const current = new Set(names.map(label));
  const used = new Set(current);
  const aliases = [];
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const split = Array.from(line.matchAll(/=/g)).find(
      ({ index }) => current.has(label(line.slice(0, index)))
    )?.index;
    if (split === void 0)
      throw Error("\u8BF7\u6309\u300C\u5F53\u524D\u680F\u76EE = \u65E7\u6807\u9898\u300D\u586B\u5199\uFF0C\u6BCF\u884C\u4E00\u6761");
    const section = label(line.slice(0, split));
    const alias = line.slice(split + 1).trim();
    const old = label(alias);
    if (!old) throw Error("\u8BF7\u6309\u300C\u5F53\u524D\u680F\u76EE = \u65E7\u6807\u9898\u300D\u586B\u5199\uFF0C\u6BCF\u884C\u4E00\u6761");
    if (used.has(old) || old === "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929")
      throw Error("\u65E7\u6807\u9898\u91CD\u590D\u6216\u5DF2\u7528\u4F5C\u680F\u76EE\uFF1A" + old);
    used.add(old);
    aliases.push([section, alias]);
  }
  return aliases;
}
function inferSections(samples) {
  if (samples.length < 2) return defaults;
  const common = samples[0].filter(
    (h) => samples.every((list) => list.includes(h)) && label(h) !== "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929"
  );
  try {
    return sectionsOf(common.join("\n"));
  } catch {
    return defaults;
  }
}
function builtinFor(names) {
  return [
    "---",
    "type: \u65E5\u8BB0",
    "date: {{date}}",
    "weather:",
    "---",
    "",
    ...names.map((s) => "## " + s + "\n"),
    ""
  ].join("\n");
}
var builtin = builtinFor(defaults);
function template(raw, d) {
  if (!valid(d) || !raw.trim() || raw.includes("<%") || raw.replaceAll("{{date}}", "").includes("{{"))
    throw Error("\u4EC5\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\u3002\u8BF7\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u6216\u79FB\u9664\u811A\u672C\u3002");
  return raw.replaceAll("{{date}}", d);
}
function scan(raw, names = defaults) {
  const lines = [];
  const normalized = names.map(label);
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
      section = text.startsWith("## ") ? normalized.indexOf(label(text)) : -1;
    lines.push({ text, index, end: index + m[0].length, section, heading });
  }
  return { lines, unsafe: !!(yaml || fence) };
}
function append(raw, section, input, names = defaults) {
  const headings = names.map((s) => "## " + s);
  if (!input.trim() || !headings[section]) throw Error("\u8BF7\u8F93\u5165\u5185\u5BB9");
  const { lines, unsafe } = scan(raw, names);
  const targets = lines.filter((l) => l.heading && l.section === section);
  if (unsafe || targets.length > 1)
    throw Error("\u6807\u9898\u91CD\u590D\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const stop = targets.length ? lines.find((l) => l.heading && l.index > targets[0].index)?.index : void 0;
  const before = raw.slice(0, stop ?? raw.length);
  return before + (before && !before.endsWith("\n") ? nl : "") + (!targets.length ? nl + headings[section] + nl : "") + nl + input.replace(/^\n+|\n+$/g, "").replace(/\r?\n/g, nl) + nl + nl + raw.slice(stop ?? raw.length);
}
function completeTodo(raw, todo, toggle) {
  const current = summarize(raw).todos.find((t) => t.offset === todo.offset);
  if (!current || current.text !== todo.text || current.inProgress !== todo.inProgress)
    throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
  if (!toggle)
    return raw.slice(0, todo.offset) + "x" + raw.slice(todo.offset + 1);
  const start = raw.lastIndexOf("\n", todo.offset) + 1;
  const newline2 = raw.indexOf("\n", todo.offset);
  const end = newline2 < 0 ? raw.length : newline2 - Number(raw[newline2 - 1] === "\r");
  const updated = toggle(raw.slice(start, end));
  if (!updated)
    return raw.slice(0, start) + raw.slice(newline2 < 0 ? end : newline2 + 1);
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  return raw.slice(0, start) + updated.replace(/\r?\n/g, eol) + raw.slice(end);
}
function summarize(raw, names = defaults) {
  const parts = Array(names.length + 1).fill("");
  let count = 0;
  const todos = [];
  let comment = "";
  for (const { text, heading, section, index, end } of scan(raw, names).lines) {
    if (!text || text === "---" || heading && (section >= 0 || text.includes("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929")) || /^>\s*\[!warning\].*情绪稳定/.test(text) || /^今天是.*dateformat.*那年今日/.test(text))
      continue;
    if (comment) {
      if (text.includes(comment)) comment = "";
    } else if (text.startsWith("%%") && !text.includes("%%", 2)) comment = "%%";
    else if (text.startsWith("<!--") && !text.includes("-->")) comment = "-->";
    else {
      const task = text.match(/^(?:[-*+]|\d+[.)])[ \t]+\[([ /])\][ \t]+(.+)$/);
      if (task)
        todos.push({
          offset: index + raw.slice(index, end).indexOf("[") + 1,
          text: task[2],
          ...task[1] === "/" ? { inProgress: true } : {}
        });
    }
    const s = text.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2").replace(/^#+\s*/, "");
    const i = section < 0 ? names.length : section;
    if (parts[i].length < 240)
      parts[i] = (parts[i] + " " + s).trim().slice(0, 240);
    count += s.replace(/\s/g, "").length;
  }
  return { parts, count, todos, cover: coverOf(raw) };
}
function editable(raw, i, names = defaults) {
  const { lines, unsafe } = scan(raw, names);
  if (unsafe) throw Error("\u6A21\u677F\u6216\u4EE3\u7801\u5757\u672A\u95ED\u5408\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  const headers = lines.filter((l) => l.heading);
  const hits = headers.filter((l) => l.section === i);
  if (i < names.length && hits.length > 1)
    throw Error("\u5B58\u5728\u91CD\u590D\u680F\u76EE\uFF0C\u8BF7\u6253\u5F00\u539F\u6587\u7F16\u8F91");
  if (i < names.length && !hits.length) return null;
  let start = i === names.length ? metadataEnd(raw) : hits[0].end;
  const limit = i === names.length ? raw.length : headers.find((h) => h.index >= start)?.index ?? raw.length;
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
function replacePart(raw, i, text, names = defaults) {
  const slot = editable(raw, i, names);
  if (!slot) return append(raw, i, text, names);
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const before = raw.slice(0, slot.start), after = raw.slice(slot.end);
  return before + (before && !before.endsWith("\n") ? nl : "") + text.replace(/\r?\n/g, nl) + (after && !after.startsWith(nl) ? nl + nl : "") + after;
}
function metadataEnd(raw) {
  return metadata(raw)?.length ?? 0;
}
function readable(raw) {
  return readableBody(raw.slice(metadataEnd(raw)));
}
function readableBody(raw) {
  return raw.replace(/^---[ \t]*\r?\n/, "").replace(
    /^[ \t]*(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\s*\1[ \t]*\r?$/gim,
    ""
  ).replace(
    /^([ \t]*(?:>[ \t]*)+)(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\1\2[ \t]*\r?$/gim,
    ""
  ).replace(/^今天是.*dateformat.*那年今日.*$/gm, "").replace(/^##\s*(?:📸\s*)?历史上的今天\s*$/gm, "").replace(/^>\s*\[!warning\].*情绪稳定.*$/gm, "").trim();
}
function previewSections(raw, names = defaults) {
  const heads = scan(raw, names).lines.filter((l) => l.heading);
  const parts = Array(names.length + 1).fill("");
  let offset = 0, i = names.length;
  for (const h of heads) {
    parts[i] += raw.slice(offset, h.index);
    i = h.section < 0 ? names.length : h.section;
    offset = i === names.length ? h.index : h.end;
  }
  parts[i] += raw.slice(offset);
  return parts.map(readable);
}
function journalMatcher(names, aliases, keyword, section) {
  const titles = new Map(names.map((name) => [label(name), label(name)]));
  for (const [name, alias] of aliases)
    if (titles.has(name)) titles.set(label(alias), name);
  const query = keyword.trim().replace(/\s+/g, " ");
  const pattern = query && new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu");
  return (raw, date) => {
    const matchDate = /^\d{4}(?:-\d\d){0,2}$/.test(query) && date.startsWith(query);
    const headings = scan(raw).lines.filter((line) => line.heading);
    const matches = [];
    let start = metadataEnd(raw);
    let title = "";
    let current;
    function collect(end) {
      if (section && current !== section) return;
      const body = readableBody(raw.slice(start, end));
      if (!body) return;
      const name = current || title || "\u6B63\u6587";
      if (!pattern || matchDate) {
        matches.push({ section: name, markdown: body });
        return;
      }
      const breaks = scan(body).lines.filter((line) => !line.text);
      let offset = 0;
      for (const stop of [...breaks.map((line) => line.end), body.length]) {
        const markdown = body.slice(offset, stop).trim();
        offset = stop;
        const text = markdown.replace(/\s+/g, " ");
        const hit = pattern.exec(text);
        if (!hit) continue;
        const left = Math.max(0, hit.index - 36);
        const right = hit.index + hit[0].length;
        const end2 = Math.min(text.length, right + 64);
        matches.push({
          section: name,
          markdown,
          excerpt: {
            before: (left ? "\u2026" : "") + text.slice(left, hit.index),
            match: hit[0],
            after: text.slice(right, end2) + (end2 < text.length ? "\u2026" : "")
          }
        });
      }
    }
    for (const heading of headings) {
      collect(heading.index);
      title = label(heading.text.replace(/^#{1,2}\s+/, ""));
      current = /^##\s/.test(heading.text) ? titles.get(title) : void 0;
      start = heading.end;
    }
    collect(raw.length);
    if (matchDate && !section && !matches.length)
      matches.push({ section: "\u6B63\u6587", markdown: "" });
    return matches;
  };
}
function rowAt(offsets, pixel) {
  let lo = 0, hi = offsets.length - 1;
  while (lo + 1 < hi) {
    const m = lo + hi >>> 1;
    if (offsets[m] <= pixel) lo = m;
    else hi = m;
  }
  return lo;
}
function monthExcerpt(raw, names = defaults) {
  const found = /* @__PURE__ */ new Map();
  let attachment = false;
  let code = false;
  const source = readable(raw);
  for (const { text, section } of scan(source, names).lines) {
    if (!text || /^#{1,6}(?:\s|$)|^(?:-{3,}|_{3,}|\*{3,})$/.test(text))
      continue;
    const value = text.replace(/^(?:>\s*)+/, "").replace(/^\[![^\]]+\][+-]?\s*/, "").replace(/^(?:[-+*]|\d+[.)])(?:\s+\[[ xX-]\])?(?:\s+|$)/, "").replace(/!\[\[[^\]]+\]\]|!\[[^\]]*\]\([^)]+\)/g, () => {
      attachment = true;
      return "";
    }).trim();
    if (!value || /^#{1,6}(?:\s|$)|^(?:[-+*]|\|?[-:| ]+\|?|%%|\^\w+)$/.test(value))
      continue;
    const lines = found.get(section) || [];
    if (lines.length < 3) lines.push(value);
    found.set(section, lines);
  }
  if (!found.size) {
    if (attachment) return ["\u542B\u9644\u4EF6"];
    code = /^(?:`{3,}|~{3,})/m.test(source);
    return [code ? "\u542B\u4EE3\u7801\u7247\u6BB5" : "\u6682\u65E0\u6B63\u6587"];
  }
  const groups = Array.from(found.values());
  const choices = groups.map((lines) => lines[0]);
  if (choices.length === 1) choices.push(...groups[0].slice(1));
  return choices.slice(0, 3);
}

// src/catalog.ts
var Catalog = class {
  constructor(app, source, notify, names) {
    this.app = app;
    this.source = source;
    this.notify = notify;
    this.names = names;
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
      const d = this.source.key(f.path);
      if (d) this.paths.set(d, f.path);
    }
    this.notify();
    try {
      const stored = this.app.loadLocalStorage("daily-folio-cache");
      let id = typeof stored === "string" ? stored : "";
      if (!id) {
        id = crypto.randomUUID();
        this.app.saveLocalStorage("daily-folio-cache", id);
      }
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(
          "daily-folio-2-" + id + "-" + JSON.stringify([this.source.folder, this.source.format]),
          1
        );
        req.onupgradeneeded = () => req.result.createObjectStore("summaries");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? Error("\u65E0\u6CD5\u6253\u5F00\u65E5\u8BB0\u7F13\u5B58"));
      });
      if (this.closed) {
        db.close();
        return;
      }
      this.db = db;
    } catch {
    }
    this.queue = [...this.paths.keys()].sort();
    void this.pump();
  }
  async pump() {
    if (this.running || this.closed) return;
    this.running = true;
    while (this.queue.length && !this.closed) {
      const batch = this.queue.splice(-16);
      await Promise.all(batch.map((d) => this.read(d, false)));
      if (!this.closed) this.notify();
      await new Promise((r) => window.setTimeout(r, 12));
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
    const stamp = "4:" + JSON.stringify(this.names) + ":" + f.stat.mtime + ":" + f.stat.size + ":" + f.stat.ctime;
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
        row = { ...summarize(raw, this.names), stamp };
        this.rows.set(d, row);
        this.store()?.put(row, d);
      } else this.rows.set(d, row);
    } catch {
    }
  }
  change(path, removed = false) {
    const d = this.source.key(path);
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
var import_obsidian5 = require("obsidian");

// src/images.ts
var formats = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/avif": "avif"
};
function filePicker(host, select) {
  const picker = host.createEl("input", { type: "file" });
  picker.hidden = true;
  picker.accept = Object.keys(formats).join(",");
  picker.onchange = () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (file) select(file);
  };
  return () => picker.click();
}
function pasteImages(host, select) {
  host.onpaste = (event) => {
    const file = Array.from(event.clipboardData?.files || []).find(
      (f) => f.type.startsWith("image/")
    );
    if (!file) return;
    event.preventDefault();
    event.stopPropagation();
    select(file);
  };
}
async function saveImage(app, source, date, image) {
  const ext = formats[image.type];
  if (!ext || !image.size)
    throw Error("\u8BF7\u9009\u62E9 PNG\u3001JPEG\u3001GIF\u3001WebP \u6216 AVIF \u56FE\u7247");
  const path = await app.fileManager.getAvailablePathForAttachment(
    date + "-" + Date.now() + "." + ext,
    source
  );
  if (!imagePath(path)) throw Error("\u9644\u4EF6\u76EE\u5F55\u5305\u542B\u65E0\u6CD5\u7528\u4E8E\u56FE\u7247\u94FE\u63A5\u7684\u5B57\u7B26");
  return app.vault.createBinary(path, await image.arrayBuffer());
}
async function clipboardImage(doc) {
  const clipboard = doc.defaultView?.navigator.clipboard;
  if (!clipboard?.read) throw Error("\u8BF7\u5728\u7A97\u53E3\u4E2D\u6309 \u2318 / Ctrl + V \u7C98\u8D34\u56FE\u7247");
  const items = await clipboard.read();
  for (const item of items) {
    const type = item.types.find(
      (t) => Object.prototype.hasOwnProperty.call(formats, t)
    );
    if (type) return item.getType(type);
  }
  throw Error("\u526A\u8D34\u677F\u91CC\u6CA1\u6709\u652F\u6301\u7684\u56FE\u7247");
}
async function png(app, file) {
  const bytes = await app.vault.readBinary(file);
  if (/\.png$/i.test(file.path))
    return new Blob([bytes], { type: "image/png" });
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const canvas = createEl("canvas");
  try {
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw Error("\u65E0\u6CD5\u8F6C\u6362\u56FE\u7247");
    context.drawImage(bitmap, 0, 0);
    return await new Promise(
      (resolve, reject) => canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(Error("\u65E0\u6CD5\u590D\u5236\u56FE\u7247")),
        "image/png"
      )
    );
  } finally {
    bitmap.close();
  }
}
async function copyImage(app, doc, file) {
  const win = doc.defaultView;
  if (!win?.navigator.clipboard?.write || !win.ClipboardItem)
    throw Error("\u5F53\u524D\u8BBE\u5907\u4E0D\u652F\u6301\u590D\u5236\u56FE\u7247");
  await win.navigator.clipboard.write([
    new win.ClipboardItem({ "image/png": png(app, file) })
  ]);
}

// src/deadlines.ts
function deadline(text, today) {
  const match = /(?:📅\uFE0F?\s*(\d{4}-\d\d-\d\d)(?!\d)|\[\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\]|\(\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\))/i.exec(
    text
  );
  const due = match && (match[1] || match[2] || match[3]);
  if (!due || !valid(due)) return { title: text, due: "", late: 0 };
  return {
    title: text.replace(match[0], "").trim() || "\u5F85\u529E",
    due,
    late: Math.max(0, (Date.parse(today) - Date.parse(due)) / 864e5)
  };
}
function pendingTasks(dates, rows, today, firstDay) {
  const list = [];
  for (const d of dates) {
    if (d > today) continue;
    if (d < firstDay) break;
    for (const task of rows.get(d)?.todos || [])
      list.push({ d, task, ...deadline(task.text, today) });
  }
  return list.sort((a, b) => b.late - a.late);
}

// src/journal-search.ts
var import_obsidian2 = require("obsidian");
var pageSize = 12;
var JournalSearch = class extends import_obsidian2.Modal {
  constructor(plugin, selected) {
    super(plugin.app);
    this.plugin = plugin;
    this.selected = selected;
    this.run = 0;
  }
  focusKeyword() {
    this.query?.focus();
  }
  onClose() {
    this.run++;
    this.owner?.unload();
    this.owner = void 0;
    this.query = void 0;
    this.contentEl.empty();
  }
  onOpen() {
    this.setTitle("\u641C\u7D22\u65E5\u8BB0");
    const panel = this.contentEl;
    panel.addClass("df");
    panel.addClass("df-journal-search");
    panel.dataset.theme = this.plugin.opts.theme;
    const form = panel.createEl("form");
    const query = this.query = form.createEl("input", {
      type: "search",
      cls: "df-search",
      attr: {
        "aria-label": "\u5173\u952E\u8BCD\u6216\u65E5\u671F",
        placeholder: "\u5173\u952E\u8BCD\u6216 YYYY-MM-DD"
      }
    });
    const filters = form.createDiv({ cls: "df-search-filters" });
    const column = filters.createEl("label", { text: "\u680F\u76EE" }).createEl("select");
    column.createEl("option", { text: "\u5168\u90E8\u680F\u76EE" }).value = "";
    for (const name of this.plugin.opts.sections.map(label))
      column.createEl("option", { text: name, value: name });
    const from = filters.createEl("label", { text: "\u5F00\u59CB\u65E5\u671F" }).createEl("input", { type: "date" });
    const to = filters.createEl("label", { text: "\u7ED3\u675F\u65E5\u671F" }).createEl("input", { type: "date" });
    const actions = form.createDiv({ cls: "df-search-actions" });
    const month = actions.createEl("button", {
      type: "button",
      text: "\u6240\u9009\u6708\u4EFD"
    });
    month.title = this.selected.slice(0, 7);
    month.onclick = () => {
      const date = dateOf(this.selected);
      from.value = this.selected.slice(0, 7) + "-01";
      to.value = day(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
    };
    actions.createEl("button", {
      type: "submit",
      text: "\u641C\u7D22",
      cls: "mod-cta"
    });
    const status = panel.createEl("p", {
      cls: "df-search-status",
      attr: { role: "status" }
    });
    const results = panel.createDiv({ cls: "df-search-results" });
    const pages = panel.createDiv({ cls: "df-search-actions" });
    const resetPage = () => {
      this.owner?.unload();
      this.owner = void 0;
      results.empty();
      pages.empty();
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      const run = ++this.run;
      const start = from.value, end = to.value;
      if (start && !valid(start) || end && !valid(end) || start && end && start > end) {
        status.textContent = "\u8BF7\u9009\u62E9\u6709\u6548\u65E5\u671F\uFF0C\u7ED3\u675F\u65E5\u671F\u4E0D\u80FD\u65E9\u4E8E\u5F00\u59CB\u65E5\u671F\u3002";
        return;
      }
      const keyword = query.value.trim(), section = column.value;
      if (!keyword && !section && !start && !end) {
        status.textContent = "\u8F93\u5165\u5173\u952E\u8BCD\uFF0C\u6216\u9009\u62E9\u680F\u76EE\u548C\u65E5\u671F\u8303\u56F4\u3002";
        return;
      }
      resetPage();
      status.textContent = "\u6B63\u5728\u641C\u7D22\u65E5\u8BB0\u2026";
      void search(run, keyword, section, start, end).catch(() => {
        if (run === this.run) status.textContent = "\u641C\u7D22\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002";
      });
    };
    const search = async (run, keyword, section, start, end) => {
      const { catalog, opts } = this.plugin;
      const match = journalMatcher(
        opts.sections,
        opts.aliases,
        keyword,
        section
      );
      const dates = Array.from(catalog.paths.keys()).sort().reverse().filter((date) => (!start || date >= start) && (!end || date <= end));
      const found = [];
      let unavailable = 0;
      for (let i = 0; i < dates.length && run === this.run; i += 16) {
        const batch = await Promise.all(
          dates.slice(i, i + 16).map(async (date) => {
            const path = catalog.paths.get(date);
            if (!path) return [];
            const file = this.app.vault.getAbstractFileByPath(path);
            if (!(file instanceof import_obsidian2.TFile)) return [];
            try {
              const raw = await this.app.vault.cachedRead(file);
              return run === this.run && catalog.paths.get(date) === path ? match(raw, date).map((hit) => ({ ...hit, date, path })) : [];
            } catch {
              unavailable++;
              return [];
            }
          })
        );
        for (const hits of batch) for (const hit of hits) found.push(hit);
        if (i + 16 < dates.length)
          await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
      if (run !== this.run) return;
      const count = new Set(found.map(({ date }) => date)).size;
      status.textContent = (count ? `${count} \u5929 \xB7 ${found.length} \u6761\u7ED3\u679C` : "\u6682\u65E0\u5339\u914D\u8BB0\u5F55") + (unavailable ? `\uFF08${unavailable} \u7BC7\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF09` : "");
      if (found.length) renderPage(found, 0);
    };
    const renderPage = (found, page) => {
      resetPage();
      const owner = this.owner = new import_obsidian2.Component();
      owner.load();
      let date = "";
      let article = results;
      for (const hit of found.slice(page * pageSize, (page + 1) * pageSize)) {
        if (hit.date !== date) {
          date = hit.date;
          article = results.createEl("article", { cls: "df-search-day" });
          const header = article.createDiv({ cls: "df-search-day-header" });
          header.createEl("h3", { text: date });
          header.createEl("button", {
            type: "button",
            text: "\u6253\u5F00\u539F\u6587"
          }).onclick = () => {
            const file = this.app.vault.getAbstractFileByPath(hit.path);
            if (!(file instanceof import_obsidian2.TFile)) {
              new import_obsidian2.Notice("\u627E\u4E0D\u5230\u539F\u6587\uFF0C\u8BF7\u91CD\u65B0\u641C\u7D22");
              return;
            }
            this.close();
            void this.app.workspace.getLeaf("tab").openFile(file);
          };
        }
        const entry = article.createDiv({ cls: "df-search-hit" });
        const preview = (host) => {
          const body = host.createDiv({
            cls: "df-search-body markdown-rendered"
          });
          if (!hit.markdown) body.textContent = "\u6682\u65E0\u6B63\u6587";
          else
            void import_obsidian2.MarkdownRenderer.render(
              this.app,
              hit.markdown,
              body,
              hit.path,
              owner
            ).catch(() => {
              body.textContent = hit.markdown;
            });
        };
        if (hit.excerpt) {
          const detail = entry.createEl("details");
          const summary = detail.createEl("summary");
          summary.createEl("strong", { text: hit.section });
          const snippet = summary.createSpan({ cls: "df-search-snippet" });
          snippet.createSpan({ text: hit.excerpt.before });
          snippet.createEl("mark", { text: hit.excerpt.match });
          snippet.createSpan({ text: hit.excerpt.after });
          detail.ontoggle = () => {
            if (detail.open && !detail.querySelector(".df-search-body"))
              preview(detail);
          };
        } else {
          entry.createEl("strong", { text: hit.section });
          preview(entry);
        }
      }
      const total = Math.ceil(found.length / pageSize);
      if (total < 2) return;
      const move = (target) => {
        renderPage(found, target);
        results.tabIndex = -1;
        results.focus();
        results.scrollIntoView({ block: "start" });
      };
      const back = pages.createEl("button", { type: "button", text: "\u4E0A\u4E00\u9875" });
      back.disabled = page === 0;
      back.onclick = () => move(page - 1);
      pages.createSpan({ text: `${page + 1} / ${total}` });
      const next = pages.createEl("button", { type: "button", text: "\u4E0B\u4E00\u9875" });
      next.disabled = page + 1 === total;
      next.onclick = () => move(page + 1);
    };
  }
};

// src/todo.ts
var import_obsidian3 = require("obsidian");

// src/task-line.ts
var priorities = {
  highest: "\u{1F53A}",
  high: "\u23EB",
  medium: "\u{1F53C}",
  low: "\u{1F53D}",
  lowest: "\u23EC"
};
var taskDates = [
  ["due", "\u622A\u6B62\u65E5\u671F", "\u{1F4C5}"],
  ["start", "\u5F00\u59CB\u65E5\u671F", "\u{1F6EB}"],
  ["scheduled", "\u8BA1\u5212\u65E5\u671F", "\u23F3"],
  ["created", "\u521B\u5EFA\u65E5\u671F", "\u2795"],
  ["completion", "\u5B8C\u6210\u65E5\u671F", "\u2705"],
  ["cancelled", "\u53D6\u6D88\u65E5\u671F", "\u274C"]
];
function taskLine(fields2) {
  const title = fields2.title?.trim();
  if (!title || /[\r\n]/.test(title)) throw Error("\u8BF7\u586B\u5199\u4E00\u884C\u5F85\u529E\u5185\u5BB9");
  const status = fields2.status === "custom" ? fields2.marker : fields2.status || " ";
  if (!status || status.length !== 1 || /[\r\n[\]]/.test(status))
    throw Error("\u8BF7\u586B\u5199\u4E00\u4E2A\u6709\u6548\u7684\u81EA\u5B9A\u4E49\u72B6\u6001\u5B57\u7B26");
  const tags = fields2.tags?.split(/[\s,，]+/).filter(Boolean) ?? [];
  const parts = [
    "- [" + status + "] " + title,
    ...new Set(tags.map((tag) => tag.startsWith("#") ? tag : "#" + tag))
  ];
  const field = (key, emoji, value) => {
    if (value?.trim())
      parts.push(
        fields2.format === "dataview" ? `[${key}:: ${value.trim()}]` : `${emoji} ${value.trim()}`
      );
  };
  const priority = fields2.priority;
  if (Object.prototype.hasOwnProperty.call(priorities, priority))
    parts.push(
      fields2.format === "dataview" ? `[priority:: ${priority}]` : priorities[priority]
    );
  for (const [key, label2, emoji] of taskDates) {
    const date = fields2[key];
    if (date && !valid(date)) throw Error("\u8BF7\u68C0\u67E5" + label2);
    field(key, emoji, date);
  }
  field("repeat", "\u{1F501}", fields2.repeat);
  field("onCompletion", "\u{1F3C1}", fields2.onCompletion);
  const id = fields2.id?.trim();
  const depends = fields2.depends?.split(/[\s,，]+/).filter(Boolean) ?? [];
  if ([id, ...depends].some((value) => value && /[\s,[\]()]/.test(value)))
    throw Error("\u4EFB\u52A1 ID \u4E0D\u80FD\u542B\u7A7A\u683C\u3001\u9017\u53F7\u6216\u62EC\u53F7");
  if (id && depends.includes(id)) throw Error("\u5F85\u529E\u4E0D\u80FD\u4F9D\u8D56\u81EA\u5DF1");
  field("id", "\u{1F194}", id);
  field("dependsOn", "\u26D4", [...new Set(depends)].join(","));
  return parts.join(" ");
}

// src/todo.ts
function tasksApi(app) {
  const host = app;
  return host.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1;
}
function openTodoComposer(app, { date, theme, sections, write }) {
  const modal = new import_obsidian3.Modal(app);
  modal.setTitle("\u6DFB\u52A0\u5F85\u529E");
  let closed = false, saving = false, nativeRun = 0;
  modal.onClose = () => {
    closed = true;
  };
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-composer");
  panel.dataset.theme = theme;
  const form = panel.createEl("form");
  const fields2 = {};
  const field = (parent, title2) => parent.createEl("label", { cls: "df-compose-field", text: title2 });
  const input = (parent, key, title2, type = "text", placeholder = "") => {
    const label2 = field(parent, title2);
    if (type === "date") label2.addClass("df-compose-date");
    const element = label2.createEl("input", { type, attr: { placeholder } });
    fields2[key] = element;
    return element;
  };
  const choose = (parent, key, title2, options) => {
    const select = field(parent, title2).createEl("select");
    for (const [value, text] of options)
      select.createEl("option", { text }).value = value;
    fields2[key] = select;
    return select;
  };
  const hero = form.createDiv({ cls: "df-compose-hero" });
  const destination = hero.createDiv({ cls: "df-compose-destination" });
  (0, import_obsidian3.setIcon)(destination.createSpan(), "calendar-check");
  destination.createSpan({ text: date });
  const title = input(hero, "title", "\u5F85\u529E\u5185\u5BB9", "text", "\u8981\u505A\u4EC0\u4E48\uFF1F");
  title.addClass("df-search");
  const basics = form.createDiv({ cls: "df-compose-grid" });
  const section = choose(
    basics,
    "section",
    "\u5199\u5165\u680F\u76EE",
    sections.map((name, index) => [String(index), label(name)])
  );
  section.value = String(sections.length - 1);
  const status = choose(basics, "status", "\u72B6\u6001", [
    [" ", "\u5F85\u529E"],
    ["/", "\u8FDB\u884C\u4E2D"],
    ["x", "\u5DF2\u5B8C\u6210"],
    ["-", "\u5DF2\u53D6\u6D88"],
    ["custom", "\u81EA\u5B9A\u4E49"]
  ]);
  choose(basics, "priority", "\u4F18\u5148\u7EA7", [
    ["", "\u666E\u901A"],
    ["highest", "\u{1F53A} \u6700\u9AD8"],
    ["high", "\u23EB \u9AD8"],
    ["medium", "\u{1F53C} \u4E2D"],
    ["low", "\u{1F53D} \u4F4E"],
    ["lowest", "\u23EC \u6700\u4F4E"]
  ]);
  const [due, dueLabel] = taskDates[0];
  input(basics, due, dueLabel, "date");
  const marker2 = input(basics, "marker", "\u72B6\u6001\u5B57\u7B26", "text", "\u4F8B\u5982 >");
  marker2.setAttribute("maxlength", "1");
  marker2.parentElement.hidden = true;
  const more = form.createEl("details", { cls: "df-compose-more" });
  more.createEl("summary", { text: "\u66F4\u591A\u8BBE\u7F6E" });
  const optional = more.createDiv({ cls: "df-compose-grid" });
  for (const [key, label2] of taskDates.slice(1))
    input(optional, key, label2, "date");
  input(optional, "repeat", "\u91CD\u590D\u89C4\u5219", "text", "every week on Monday");
  input(optional, "tags", "\u6807\u7B7E", "text", "#\u5DE5\u4F5C #\u9605\u8BFB");
  input(optional, "id", "\u4EFB\u52A1 ID", "text", "\u4F8B\u5982 plan01");
  input(optional, "depends", "\u4F9D\u8D56\u4EFB\u52A1 ID", "text", "\u591A\u4E2A ID \u7528\u9017\u53F7\u5206\u9694");
  choose(optional, "onCompletion", "\u5B8C\u6210\u540E", [
    ["", "\u9ED8\u8BA4"],
    ["keep", "\u4FDD\u7559"],
    ["delete", "\u5220\u9664\u5DF2\u5B8C\u6210\u9879"]
  ]);
  choose(optional, "format", "\u5C5E\u6027\u683C\u5F0F", [
    ["emoji", "Tasks Emoji"],
    ["dataview", "Dataview"]
  ]);
  const footer = form.createDiv({ cls: "df-compose-footer" });
  const message = footer.createEl("p", {
    cls: "df-compose-error",
    attr: { role: "status" }
  });
  const buttons = footer.createDiv({ cls: "df-compose-actions" });
  const native = tasksApi(app);
  const advanced = native?.createTaskLineModal && buttons.createEl("button", { type: "button", text: "\u7528 Tasks \u65B0\u5EFA" });
  const save = buttons.createEl("button", {
    type: "submit",
    cls: "mod-cta",
    text: "\u6DFB\u52A0\u5230\u4ECA\u5929",
    attr: { "aria-label": "\u6DFB\u52A0\u5230\u4ECA\u5929" }
  });
  const store = async (line) => {
    if (saving || closed) return;
    saving = save.disabled = true;
    if (advanced) advanced.disabled = true;
    message.textContent = "";
    try {
      await write(Number(section.value), line);
      modal.close();
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      saving = save.disabled = false;
      if (advanced) advanced.disabled = false;
    }
  };
  if (advanced)
    advanced.onclick = async () => {
      const run = ++nativeRun;
      try {
        const line = await native.createTaskLineModal();
        if (!closed && run === nativeRun && line.trim()) await store(line);
      } catch (error) {
        if (!closed) message.textContent = String(error);
      }
    };
  status.onchange = () => {
    marker2.parentElement.hidden = status.value !== "custom";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      void store(
        taskLine(
          Object.fromEntries(
            Object.entries(fields2).map(([key, control]) => [
              key,
              control.value
            ])
          )
        )
      );
    } catch (error) {
      message.textContent = error instanceof Error ? error.message : String(error);
      if (!title.value.trim()) title.focus();
    }
  };
  modal.open();
  title.focus();
  return modal;
}

// src/markdown-input.ts
async function indentation(vault) {
  try {
    const raw = JSON.parse(
      await vault.adapter.read(vault.configDir + "/app.json")
    );
    if (raw && typeof raw === "object") {
      const width = "tabSize" in raw && typeof raw.tabSize === "number" && Number.isInteger(raw.tabSize) && raw.tabSize >= 1 && raw.tabSize <= 16 ? raw.tabSize : 4;
      return {
        width,
        unit: "useTab" in raw && raw.useTab === false ? " ".repeat(width) : "	"
      };
    }
  } catch {
  }
  return { width: 4, unit: "	" };
}
function replace(from, to, text, start = from + text.length, end = start) {
  return { from, to, text, start, end };
}
function inFence(text) {
  let fence = "";
  for (const match of text.matchAll(
    /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})(.*)$/gm
  )) {
    if (!fence) fence = match[1];
    else if (match[1].startsWith(fence) && !match[2].trim()) fence = "";
  }
  return !!fence;
}
var marker = /^([ \t]*(?:>[ \t]*)*)([-+*]|(\d{1,9})[.)])([ \t]+)(?:\[([^\]\n])\]([ \t]+))?/;
function lineStart(value, at) {
  return at === 0 ? 0 : value.lastIndexOf("\n", at - 1) + 1;
}
function lineEnd(value, at) {
  const end = value.indexOf("\n", at);
  return end < 0 ? value.length : end;
}
function newline(value, start, end) {
  const from = lineStart(value, start);
  const left = value.slice(from, start);
  const spaces = /^[ \t]*/.exec(left)?.[0] ?? "";
  const prefix = /^[ \t]*(?:>[ \t]*)*/.exec(left)?.[0] ?? "";
  const item = marker.exec(left);
  const quoted = prefix.includes(">");
  if (!item && !quoted && !spaces) return;
  const code = inFence(value.slice(0, from));
  if (code) return replace(start, end, "\n" + (quoted ? prefix : spaces));
  const last = lineEnd(value, end);
  const empty = (length) => !left.slice(length).trim() && !value.slice(end, last).trim();
  if (item) {
    const [, indent2, bullet, number, gap, task, taskGap] = item;
    if (empty(item[0].length)) return replace(from, last, quoted ? indent2 : "");
    const next = number ? String(Number(number) + 1).padStart(number.length, "0") + bullet.slice(-1) : bullet;
    return replace(
      start,
      end,
      "\n" + indent2 + next + gap + (task === void 0 ? "" : "[ ]" + taskGap)
    );
  }
  if (quoted && empty(prefix.length))
    return replace(from, last, prefix.slice(0, prefix.lastIndexOf(">")));
  return replace(start, end, "\n" + prefix);
}
function indent(value, start, end, back, unit, width) {
  const from = lineStart(value, start);
  const to = lineEnd(
    value,
    end > start && value[end - 1] === "\n" ? end - 1 : end
  );
  const block = value.slice(from, to);
  if (!back && start === end && !marker.test(block) && value.slice(from, start).trim())
    return replace(start, end, unit);
  let offset = from, a = start, b = end;
  const text = block.split("\n").map((line) => {
    const quote = /^(?:[ \t]*>[ \t]?)+/.exec(line)?.[0] ?? "";
    const body = line.slice(quote.length);
    const at = offset + quote.length;
    offset += line.length + 1;
    const remove = back ? body.startsWith("	") ? 1 : Math.min(width, /^ */.exec(body)?.[0].length ?? 0) : 0;
    const add = back ? "" : unit;
    const delta = (pos) => pos < at ? 0 : add.length - Math.min(remove, pos - at);
    a += delta(start);
    b += delta(end);
    return quote + add + body.slice(remove);
  }).join("\n");
  return replace(from, to, text, a, b);
}
function editHistory(area, save) {
  const snapshot = () => ({
    value: area.value,
    start: area.selectionStart,
    end: area.selectionEnd
  });
  let current = snapshot();
  const undo = [], redo = [];
  let lastTime = 0, lastType = "";
  const before = () => {
    if (current.value === area.value) current = snapshot();
  };
  const record = (type = "") => {
    if (current.value !== area.value) {
      const now = Date.now();
      const combine = type === lastType && [
        "insertText",
        "deleteContentBackward",
        "deleteContentForward"
      ].includes(type) && now - lastTime < 650 && current.start === current.end && current.start === previousEnd;
      if (!combine) undo.push(current);
      current = snapshot();
      previousEnd = current.end;
      lastTime = now;
      lastType = type;
      redo.length = 0;
      const max = Math.min(
        100,
        Math.max(2, Math.floor(2e6 / Math.max(1, current.value.length)))
      );
      if (undo.length > max) undo.splice(0, undo.length - max);
    }
    save();
  };
  let previousEnd = current.end;
  const restore = (forward) => {
    const target = (forward ? redo : undo).pop();
    if (!target) return;
    (forward ? undo : redo).push(snapshot());
    current = target;
    lastType = "";
    area.value = current.value;
    area.setSelectionRange(current.start, current.end);
    save();
  };
  return { before, record, restore };
}
function markdownInput(area, options, history, close) {
  const run = (event, change) => {
    if (!change || event && !event.cancelable || area.disabled || area.readOnly)
      return;
    event?.preventDefault();
    event?.stopPropagation();
    const { from, to, text, start, end } = change;
    if (area.value.slice(from, to) === text) return;
    history.before();
    const direction = area.selectionDirection;
    area.setRangeText(text, from, to, "end");
    area.setSelectionRange(start, end, direction);
    history.record();
    close();
  };
  const restore = (event, forward) => {
    if (!event.cancelable || area.disabled || area.readOnly) return;
    event.preventDefault();
    event.stopPropagation();
    history.restore(forward);
    close();
  };
  const shiftIndent = (back, event = null) => run(
    event,
    indent(
      area.value,
      area.selectionStart,
      area.selectionEnd,
      back,
      options.unit,
      options.width
    )
  );
  return {
    shiftIndent,
    beforeinput(event) {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo")
        return restore(event, event.inputType === "historyRedo");
      history.before();
      if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph")
        run(event, newline(area.value, area.selectionStart, area.selectionEnd));
    },
    keydown(event) {
      if (event.altKey || event.isComposing || event.defaultPrevented) return;
      const { value, selectionStart: a, selectionEnd: b } = area;
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === "z" || event.ctrlKey && key === "y")
          return restore(event, event.shiftKey || key === "y");
        if (event.shiftKey || key !== "b" && key !== "i") return;
        const mark = key === "b" ? "**" : "*";
        const n = mark.length;
        const selected = value.slice(a, b);
        if (a >= n && value.slice(a - n, a) === mark && value.slice(b, b + n) === mark)
          run(event, replace(a - n, b + n, selected, a - n, b - n));
        else run(event, replace(a, b, mark + selected + mark, a + n, b + n));
      } else if (event.key === "Tab") shiftIndent(event.shiftKey, event);
      else if (event.key === "Enter") {
        if (event.shiftKey) run(event, replace(a, b, "\n"));
        else run(event, newline(value, a, b));
      }
    }
  };
}

// src/wiki-suggest.ts
var import_obsidian4 = require("obsidian");
var nextId = 0;
function atCursor(value, caret) {
  const open = /\[\[([^[\]\r\n|]*)$/.exec(value.slice(0, caret));
  if (!open) return;
  const escapes = /\\+$/.exec(value.slice(0, open.index));
  if (escapes && escapes[0].length % 2) return;
  const after = value.slice(caret);
  const closed = /^[^[\]\r\n|]*(\|[^[\]\r\n]*)?\]\]/.exec(after);
  return {
    start: open.index,
    end: caret + (closed?.[0].length ?? Number(after.startsWith("]"))),
    query: open[1],
    alias: closed?.[1]
  };
}
var normalize = (value) => value.normalize("NFKC").toLowerCase();
function rank(text, query) {
  if (text === query) return 0;
  if (text.startsWith(query)) return 1;
  return text.includes(query) ? 2 : Infinity;
}
function wikiSuggest(app, area, source, remember) {
  const list = area.parentElement.createDiv({
    cls: "df-wiki-suggest",
    attr: { role: "listbox", "aria-label": "\u5E93\u5185\u94FE\u63A5" }
  });
  list.id = "df-wiki-" + ++nextId;
  list.hidden = true;
  area.setAttribute("aria-autocomplete", "list");
  area.setAttribute("aria-controls", list.id);
  let context;
  let entries;
  let choices = [];
  let active = 0;
  const close = () => {
    list.hidden = true;
    list.empty();
    area.removeAttribute("aria-activedescendant");
    context = entries = void 0;
    choices = [];
  };
  const fileLink = (file) => app.metadataCache.fileToLinktext(file, source, true);
  const notes = (query) => {
    entries ?? (entries = app.vault.getFiles().map((file) => ({
      file,
      name: file.extension === "md" ? file.basename : file.name,
      aliases: (0, import_obsidian4.parseFrontMatterAliases)(
        app.metadataCache.getFileCache(file)?.frontmatter ?? null
      ) ?? []
    })));
    return entries.flatMap(({ file, name, aliases }) => {
      const nameRank = rank(normalize(name), query);
      const pathRank = rank(normalize(file.path), query) + 2;
      const alias = aliases.find(
        (alias2) => Number.isFinite(rank(normalize(alias2), query))
      );
      const aliasRank = alias ? rank(normalize(alias), query) + 0.5 : Infinity;
      const score = Math.min(nameRank, pathRank, aliasRank);
      if (!Number.isFinite(score)) return [];
      const display = aliasRank === score ? alias : void 0;
      return [
        {
          title: display || name,
          detail: file.path,
          score: score + (file.extension === "md" ? 0 : 0.25),
          link: () => fileLink(file) + (display && !context?.alias ? "|" + display : "")
        }
      ];
    }).sort(
      (a, b) => a.score - b.score || a.title.localeCompare(b.title) || a.detail.localeCompare(b.detail)
    );
  };
  const sections = (target, query) => {
    const file = target ? app.metadataCache.getFirstLinkpathDest(target, source) : app.vault.getAbstractFileByPath(source);
    if (!(file instanceof import_obsidian4.TFile)) return [];
    const cache = app.metadataCache.getFileCache(file);
    const keys = query.startsWith("^") ? Object.keys(cache?.blocks || {}).map((id) => "^" + id) : (cache?.headings || []).map(({ heading }) => heading);
    return [...new Set(keys)].filter((name) => normalize(name).includes(query)).map((name) => ({
      title: name,
      detail: file.path,
      link: () => (target ? fileLink(file) : "") + "#" + name
    }));
  };
  const select = (index) => {
    const option = choices[index];
    if (!context || !option || area.disabled || area.readOnly) return;
    const { start, end, alias } = context;
    area.setRangeText(
      "[[" + option.link() + (alias || "") + "]]",
      start,
      end,
      "end"
    );
    close();
    remember();
    area.focus({ preventScroll: true });
  };
  const highlight = (scrolled = false) => {
    for (const [index, option2] of Array.from(list.children).entries())
      option2.setAttribute("aria-selected", String(index === active));
    const option = list.children[active];
    if (option) {
      area.setAttribute("aria-activedescendant", option.id);
      if (scrolled) option.scrollIntoView({ block: "nearest" });
    } else area.removeAttribute("aria-activedescendant");
  };
  const update = () => {
    context = !area.readOnly && !area.disabled && area.selectionStart === area.selectionEnd ? atCursor(area.value, area.selectionStart) : void 0;
    if (!context) return close();
    const split = context.query.indexOf("#");
    choices = (split < 0 ? notes(normalize(context.query.trim())) : sections(
      context.query.slice(0, split).trim(),
      normalize(context.query.slice(split + 1).trim())
    )).slice(0, 8);
    active = 0;
    list.empty();
    list.hidden = !choices.length;
    for (const [index, item] of choices.entries()) {
      const option = list.createEl("button", {
        type: "button",
        attr: { role: "option", id: list.id + "-" + index }
      });
      option.tabIndex = -1;
      option.createSpan({ text: item.title });
      if (item.detail) option.createEl("small", { text: item.detail });
      option.onpointerdown = (event) => event.preventDefault();
      option.onclick = () => select(index);
    }
    highlight();
  };
  const keydown = (event) => {
    if (list.hidden || event.ctrlKey || event.metaKey || event.altKey)
      return false;
    if (event.key === "Escape") close();
    else if (event.key === "Enter" || event.key === "Tab") {
      if (event.shiftKey) return false;
      select(active);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      active = (active + (event.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length;
      highlight(true);
    } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  return { update, close, keydown };
}

// src/view.ts
var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
var WEEKDAYS = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
var TYPE = "daily-folio";
var themes = {
  mist: "\u96FE\u84DD",
  vellum: "\u5BA3\u7EB8",
  grove: "\u677E\u5EAD",
  ember: "\u591C\u706F",
  iris: "\u66AE\u7D2B",
  native: "\u8DDF\u968F Obsidian"
};
function button(el, text, fn, icon = "", cls = "") {
  const b = el.createEl("button", {
    cls: "df-btn " + cls,
    attr: { "aria-label": text, title: text }
  });
  if (icon) (0, import_obsidian5.setIcon)(b, icon);
  if (!icon || cls.includes("label")) b.createSpan({ text });
  b.onclick = () => {
    void fn();
  };
  return b;
}
var Folio = class extends import_obsidian5.ItemView {
  constructor(leaf, p) {
    super(leaf);
    this.p = p;
    this.selected = day();
    this.mode = 0;
    this.dates = [];
    this.data = [];
    this.written = [];
    this.compact = false;
    this.phone = false;
    this.pending = [];
    this.overdue = 0;
    this.frame = 0;
    this.size = 0;
    this.ready = false;
    this.target = "";
    this.lastDay = day();
    this.indent = { unit: "	", width: 4 };
    this.todoPage = 0;
    this.taskDay = "";
    this.pendingEdit = 0;
    this.cards = /* @__PURE__ */ new Map();
    this.offsets = [0];
    this.columns = 1;
    this.cells = /* @__PURE__ */ new Map();
    this.buffered = false;
  }
  get config() {
    return JSON.stringify([
      this.p.opts.folder,
      this.p.opts.dateFormat,
      this.p.opts.sections,
      this.p.opts.template
    ]);
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "\u62FE\u65E5 \xB7 Daily Folio";
  }
  getIcon() {
    return "calendar-heart";
  }
  async onOpen() {
    void indentation(this.app.vault).then((options) => {
      this.indent = options;
    });
    const c = this.contentEl;
    c.empty();
    c.addClass("df");
    this.toolbar = c.createDiv({ cls: "df-toolbar" });
    const layout = c.createDiv({ cls: "df-layout" });
    this.side = layout.createDiv({ cls: "df-side" });
    this.scroll = layout.createDiv({ cls: "df-reader" });
    this.cal = this.scroll.createDiv({ cls: "df-cal" });
    this.canvas = this.scroll.createDiv({ cls: "df-canvas" });
    c.onclick = (event) => {
      const target = event.target;
      if (target.matches(
        ".df-toolbar, .df-toolbar-actions, .df-layout, .df-side, .df-reader, .df-canvas, .df-entry, .df-cal, .df-cal .df-head, .df-cal .df-spacer, .df-month, .df-month > span, .df-month > small"
      ))
        this.openCalendar();
    };
    this.scroll.onscroll = () => this.queuePaint();
    this.measure = new ResizeObserver((entries) => this.measured(entries));
    this.register(() => this.measure?.disconnect());
    const ro = new ResizeObserver(() => {
      this.compact = c.clientWidth < 830;
      this.phone = c.clientWidth <= 600;
      this.update();
    });
    ro.observe(c);
    this.register(() => ro.disconnect());
    this.ready = true;
    this.update();
    this.p.previewSourceOnce();
  }
  async onClose() {
    this.ready = false;
    this.searchModal?.close();
    this.calendarModal?.close();
    this.todoModal?.close();
    this.historyReader?.close();
    this.historyModal?.close();
    this.contentEl.onclick = null;
    this.measure?.disconnect();
    this.frame && window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.endEdit();
    this.closeHover();
    this.clearCards();
    this.contentEl.empty();
  }
  go(d, mode = 0) {
    if (!valid(d)) return;
    this.closeHover();
    this.selected = d;
    this.mode = mode;
    this.target = d;
    this.p.catalog.focus(d.slice(0, 7));
    this.update();
  }
  bar() {
    const t = this.toolbar;
    t.empty();
    ["\u65E5\u8BB0\u6D41", "\u6708\u89C8", "\u62FC\u8D34", "\u6D1E\u5BDF"].forEach((s, i) => {
      const tab = button(
        t,
        s,
        () => {
          this.target = "";
          this.mode = i;
          if (i === 3) {
            this.todoPage = 0;
            this.side.scrollTop = 0;
          }
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        this.mode === i ? "active" : ""
      );
      tab.setAttribute("aria-pressed", String(this.mode === i));
      if (i === 3 && this.overdue) {
        tab.createSpan({
          cls: "df-alert",
          text: this.overdue > 99 ? "99+" : String(this.overdue)
        });
        tab.title = "\u6709 " + this.overdue + " \u9879\u903E\u671F";
        tab.setAttribute("aria-label", "\u6D1E\u5BDF\uFF0C" + tab.title);
      }
    });
    const actions = t.createDiv({ cls: "df-toolbar-actions" });
    button(actions, "\u6253\u5F00\u65E5\u5386", () => this.openCalendar(), "calendar-days");
    if (this.compact || this.p.opts.focus) {
      button(actions, "\u968F\u673A\u56DE\u987E", () => this.randomDay(), "shuffle");
      button(actions, "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929", () => this.history(day()), "history");
    }
    button(actions, "\u4ECA\u5929", () => this.go(day()));
    button(actions, "\u641C\u7D22", () => this.search(), "search");
    button(
      actions,
      "\u4E3B\u9898\u4E0E\u5E03\u5C40",
      () => {
        const menu = new import_obsidian5.Menu();
        for (const [k, v] of Object.entries(themes))
          menu.addItem(
            (it) => it.setTitle(v).setChecked(k === this.p.opts.theme).onClick(() => {
              this.p.opts.theme = k;
              this.p.save();
            })
          );
        menu.addItem(
          (it) => it.setTitle("\u65E5\u8BB0\u6A21\u677F").setIcon("list").onClick(() => this.p.configureSections())
        );
        menu.addItem(
          (it) => it.setTitle("\u65E5\u8BB0\u6765\u6E90").setIcon("folder-open").onClick(() => this.p.configureSource())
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
    this.searchModal?.close();
    this.closeHover();
    const modal = new JournalSearch(this.p, this.selected);
    this.searchModal = modal;
    modal.open();
    modal.focusKeyword();
  }
  calendar() {
    this.drawCalendar(
      this.cal,
      this.selected,
      (d) => this.go(d),
      (d) => this.go(d, this.mode)
    );
  }
  openCalendar() {
    if (this.calendarModal) return;
    const modal = this.calendarModal = new import_obsidian5.Modal(this.app);
    modal.setTitle("\u8DF3\u5230\u65E5\u671F");
    const panel = modal.contentEl;
    panel.addClass("df");
    panel.addClass("df-calendar-popup");
    panel.dataset.theme = this.p.opts.theme;
    const select = (d) => {
      modal.close();
      this.go(d, this.mode === 3 ? 0 : this.mode);
    };
    const navigate = (d) => this.drawCalendar(panel, d, select, navigate, true);
    modal.onClose = () => {
      this.calendarModal = void 0;
    };
    modal.open();
    navigate(this.selected);
  }
  drawCalendar(el, d, select, navigate, popup = false) {
    el.empty();
    const t = dateOf(d), m = d.slice(0, 7);
    const head = el.createDiv({ cls: "df-head" });
    if (popup) {
      const jump = head.createEl("input", {
        type: "month",
        attr: { "aria-label": "\u8DF3\u5230\u5E74\u6708" },
        value: m
      });
      jump.onchange = () => {
        const target = jump.value + "-01";
        if (valid(target)) navigate(target);
      };
    } else {
      const title = head.createEl("button", {
        type: "button",
        cls: "df-month-title",
        text: MONTHS[t.getMonth()] + " ",
        attr: { "aria-label": "\u6253\u5F00\u65E5\u5386\uFF0C" + m, "aria-haspopup": "dialog" }
      });
      title.createEl("em", { text: String(t.getFullYear()) });
      title.onclick = () => this.openCalendar();
    }
    const month = (n) => navigate(day(new Date(t.getFullYear(), t.getMonth() + n, 1, 12)));
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u4E0A\u6708", () => month(-1), "chevron-left");
    button(head, "\u4E0B\u6708", () => month(1), "chevron-right");
    const grid = el.createDiv({ cls: "df-month" });
    for (const s of WEEKDAYS) grid.createEl("small", { text: s });
    const start = (dateOf(m + "-01").getDay() + 6) % 7;
    for (let n = 0; n < start; n++) grid.createSpan();
    for (let n = 1; n <= 31; n++) {
      const k = m + "-" + pad(n);
      if (!valid(k)) break;
      const b = button(
        grid,
        String(n),
        () => select(k),
        "",
        k === this.selected ? "active" : ""
      );
      b.title = k;
      if (k === this.selected) b.setAttribute("aria-current", "date");
      if (this.p.catalog.rows.get(k)?.count) b.addClass("marked");
    }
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
    this.heatmap(card, today);
    const memory = a.createDiv({ cls: "df-card df-years" });
    button(
      memory,
      "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929",
      () => this.go(day()),
      "history",
      "label df-today"
    );
    memory.createEl("small", { text: this.selected.slice(5) });
    if (this.written.length)
      button(
        memory,
        "\u968F\u673A\u56DE\u987E",
        () => {
          this.randomDay();
        },
        "shuffle",
        "label df-random"
      );
    const earlier = this.earlier(this.selected);
    this.years(memory, earlier.slice(0, 3));
    if (!earlier.length || earlier.length > 3)
      button(
        memory,
        earlier.length ? "\u67E5\u770B\u5168\u90E8\u5F80\u5E74\u8BB0\u5F55" : "\u770B\u770B\u5F80\u5E74\u8FD9\u4E00\u5468",
        () => this.history(this.selected, !earlier.length)
      );
    this.todos(a, today);
    if (rows.size !== paths.size)
      a.createEl("small", { text: "\u5DF2\u7D22\u5F15 " + rows.size + " / " + paths.size });
    if (this.p.status) a.createEl("small", { text: this.p.status });
  }
  heatmap(card, today) {
    const days = heatWindow(today, this.selected);
    const heat = card.createDiv({ cls: "df-heat" });
    const monday = weekStart(this.selected);
    const month = (d) => MONTHS[Number(d.slice(5, 7)) - 1];
    const weekday = (i) => WEEKDAYS[i % 7];
    const place = (el, col, row) => {
      el.style.gridColumn = String(col + 2);
      el.style.gridRow = String(row + 2);
    };
    for (const i of [0, 2, 4, 6]) {
      const w = heat.createSpan({ text: weekday(i) });
      place(w, -1, i);
    }
    let lastMonth = -4;
    days.forEach((d, i) => {
      const col = Math.floor(i / 7);
      if ((d <= today || this.selected > today) && (!i && Number(d.slice(-2)) <= 10 || d.endsWith("-01"))) {
        if (col - lastMonth >= 3) {
          const name = heat.createSpan({
            text: month(d),
            cls: "df-heat-month"
          });
          place(name, col, -1);
          if (col >= 18) name.addClass("df-heat-right");
          if (d.slice(0, 7) === today.slice(0, 7)) name.addClass("df-current");
          lastMonth = col;
        }
      }
      const n = this.p.catalog.rows.get(d)?.count || 0;
      const label2 = [d, weekday(i), d === today ? "\u4ECA\u5929" : "", n + " \u5B57\u7B26"].filter(Boolean).join(" \xB7 ");
      const cell = button(
        heat,
        label2,
        () => this.go(d),
        "",
        "h" + (n > 500 ? 5 : n > 200 ? 4 : n > 80 ? 3 : n ? 2 : 1)
      );
      cell.empty();
      place(cell, col, i % 7);
      if (d === today) cell.setAttribute("aria-current", "date");
      if (d === this.selected) cell.addClass("df-selected");
      if (d > today && !n) cell.addClass("df-future");
    });
    const short = (d) => d.slice(5).replace("-", ".");
    card.createDiv({
      cls: "df-heat-week",
      text: short(monday) + " \u2013 " + short(shift(monday, 6))
    });
  }
  imageFile(path, source) {
    if (!imagePath(path)) return null;
    const file = this.app.vault.getAbstractFileByPath(path) || this.app.metadataCache?.getFirstLinkpathDest(path, source);
    return file instanceof import_obsidian5.TFile && imagePath(file.path) ? file : null;
  }
  photo(host, file, cls) {
    host.createEl("img", {
      cls,
      attr: {
        loading: "lazy",
        decoding: "async",
        alt: file.name,
        src: this.app.vault.getResourcePath(file)
      }
    });
  }
  todos(side, today) {
    const card = side.createDiv({ cls: "df-card df-todos" });
    const head = card.createDiv({ cls: "df-head" });
    head.createEl("b", { text: "\u5F85\u529E" });
    const count = head.createEl("small");
    count.title = "\u8FD1 30 \u5929\u672A\u5B8C\u6210\u7684\u5F85\u529E";
    if (this.overdue) {
      card.addClass("df-has-overdue");
      head.createSpan({
        cls: "df-alert",
        text: this.overdue + " \u9879\u903E\u671F",
        attr: { role: "status" }
      });
    }
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u6DFB\u52A0\u4ECA\u5929\u7684\u5F85\u529E", () => this.addTodo(), "plus");
    const limit = 5;
    const total = this.pending.length;
    const list = card.createDiv({ cls: "df-todo-list" });
    const start = this.todoPage * limit;
    for (const { d, task, title: subject, due, late } of this.pending.slice(
      start,
      start + limit
    )) {
      const row = list.createDiv({ cls: "df-todo" });
      const check = row.createEl("input", {
        type: "checkbox",
        attr: { "aria-label": "\u5B8C\u6210 " + task.text }
      });
      check.indeterminate = !!task.inProgress;
      if (task.inProgress) {
        check.setAttribute("aria-checked", "mixed");
        check.setAttribute("aria-label", "\u8FDB\u884C\u4E2D\uFF0C\u6807\u8BB0\u5B8C\u6210 " + task.text);
      }
      check.onchange = async () => {
        check.disabled = true;
        check.removeAttribute("aria-checked");
        try {
          if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u5F53\u5929\u7684\u7F16\u8F91");
          await this.p.finishTodo(d, task);
        } catch (e) {
          check.checked = false;
          check.indeterminate = !!task.inProgress;
          if (task.inProgress) check.setAttribute("aria-checked", "mixed");
          check.disabled = false;
          new import_obsidian5.Notice(String(e));
        }
      };
      const title = subject.replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/(\*\*|__|~~|\x60)(.+?)\1/g, "$2");
      const link2 = button(row, title, () => this.go(d), "", "df-todo-link");
      link2.title = d + " \xB7 " + task.text;
      if (late) row.addClass("df-late");
      const when = late ? "\u903E\u671F " + late + " \u5929" : due === today ? "\u4ECA\u5929\u622A\u6B62" : due ? due.slice(5).replace("-", ".") + " \u622A\u6B62" : "";
      if (when) link2.setAttribute("aria-label", title + "\uFF0C" + when);
      link2.createEl("small", {
        text: when || (d === today ? "\u4ECA\u5929" : d.slice(0, 4) === today.slice(0, 4) ? d.slice(5).replace("-", ".") : d.slice(2).replaceAll("-", "."))
      });
      if (task.inProgress)
        row.createEl("small", { cls: "df-todo-progress", text: "\u8FDB\u884C\u4E2D" });
    }
    count.textContent = String(total);
    const pages = Math.ceil(total / limit);
    if (this.todoPage && this.todoPage >= pages) {
      this.todoPage = Math.max(0, pages - 1);
      card.remove();
      this.todos(side, today);
      return;
    }
    if (!total) card.createEl("small", { text: "\u6CA1\u6709\u5F85\u529E\u4E8B\u9879" });
    if (pages > 1) {
      const nav = card.createDiv({ cls: "df-todo-nav" });
      const turn = (n) => {
        this.todoPage += n;
        this.stats();
      };
      button(nav, "\u4E0A\u4E00\u9875\u5F85\u529E", () => turn(-1), "chevron-left").disabled = !this.todoPage;
      nav.createEl("small", { text: this.todoPage + 1 + " / " + pages });
      button(nav, "\u4E0B\u4E00\u9875\u5F85\u529E", () => turn(1), "chevron-right").disabled = this.todoPage === pages - 1;
    }
  }
  addTodo() {
    const d = day();
    const { folder, sections } = this.p.opts;
    const path = this.p.path(d);
    this.todoModal?.close();
    this.todoModal = openTodoComposer(this.app, {
      date: d,
      theme: this.p.opts.theme,
      sections,
      write: async (i, line) => {
        if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u4ECA\u5929\u7684\u7F16\u8F91");
        if (folder !== this.p.opts.folder || sections !== this.p.opts.sections || day() !== d)
          throw Error("\u65E5\u671F\u6216\u680F\u76EE\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
        if (!sections[i]) throw Error("\u8BF7\u9009\u62E9\u5199\u5165\u680F\u76EE");
        const file = this.app.vault.getAbstractFileByPath(path);
        const base = file instanceof import_obsidian5.TFile ? await this.app.vault.read(file) : null;
        await this.p.write(d, i, line, folder, base, false, path);
        this.todoPage = 0;
      }
    });
  }
  randomDay() {
    const candidates = this.written.filter((k) => k !== this.selected);
    const d = candidates[Math.floor(Math.random() * candidates.length)] || this.written[0];
    if (d) this.go(d);
  }
  earlier(d, around = false) {
    return historyDates(d, this.dates, around).filter((date) => {
      const row = this.p.catalog.rows.get(date);
      return !row || row.count || row.cover;
    });
  }
  clearCards() {
    for (const card of this.cards.values()) {
      this.dispose(card);
    }
    this.cards.clear();
  }
  closeHover() {
    window.clearTimeout(this.hoverTimer);
    this.removePopupEvents?.();
    this.removePopupEvents = void 0;
    this.popup?.remove();
    this.popup = void 0;
    this.source = void 0;
    this.hoverRender?.unload();
    this.hoverRender = void 0;
  }
  async markdown(host, md, path, owner) {
    host.addClass("df-md");
    host.addClass("markdown-rendered");
    try {
      await import_obsidian5.MarkdownRenderer.render(this.app, md, host, path, owner);
      for (const check of host.querySelectorAll(
        'input.task-list-item-checkbox[data-task="/"], .task-list-item[data-task="/"] > input.task-list-item-checkbox, .task-list-item[data-task="/"] > p > input.task-list-item-checkbox'
      )) {
        check.checked = false;
        check.indeterminate = true;
        check.setAttribute("aria-label", "\u8FDB\u884C\u4E2D");
      }
      if (!host.isConnected || host.closest(".df-hover")) return;
      for (const link2 of host.querySelectorAll(
        "a.internal-link"
      )) {
        const dest = link2.dataset.href || link2.getAttribute("href");
        if (!dest) continue;
        this.attachPreview(
          link2,
          () => this.app.metadataCache.getFirstLinkpathDest(
            dest.split("#")[0] || path,
            path
          )
        );
      }
    } catch {
      host.textContent = "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587";
    }
  }
  attachPreview(anchor, resolve) {
    const show = () => {
      if (this.source === anchor && this.popup) return;
      const file = resolve();
      if (!(file instanceof import_obsidian5.TFile)) return;
      this.closeHover();
      this.source = anchor;
      const renderPreview = async () => {
        if (!anchor.isConnected || this.source !== anchor) return;
        const doc = anchor.ownerDocument;
        const pop = this.popup = doc.body.createDiv({ cls: "df df-hover" });
        pop.dataset.theme = this.p.opts.theme;
        pop.setAttribute("role", "dialog");
        const head = pop.createDiv({ cls: "df-head" });
        head.createEl("strong", {
          text: file.basename || file.path.split("/").pop()?.replace(/\.md$/, "")
        });
        head.createDiv({ cls: "df-spacer" });
        button(head, "\u5173\u95ED\u9884\u89C8", () => this.closeHover(), "x");
        const content = pop.createDiv({ cls: "df-hover-body" });
        const r = anchor.getBoundingClientRect(), w = doc.documentElement.clientWidth, h = doc.documentElement.clientHeight;
        const x = r.right + pop.offsetWidth + 8 < w ? r.right - 1 : r.left - pop.offsetWidth + 1;
        pop.style.left = Math.max(8, Math.min(w - pop.offsetWidth - 8, x)) + "px";
        pop.style.top = Math.max(8, Math.min(h - Math.min(550, h * 0.7) - 10, r.top - 28)) + "px";
        const outside = (e) => {
          if (!pop.contains(e.target) && !anchor.contains(e.target))
            this.closeHover();
        };
        const escape = (e) => {
          if (e.key === "Escape") this.closeHover();
        };
        doc.addEventListener("pointerdown", outside, true);
        doc.addEventListener("keydown", escape, true);
        this.removePopupEvents = () => {
          doc.removeEventListener("pointerdown", outside, true);
          doc.removeEventListener("keydown", escape, true);
        };
        const owner = this.hoverRender = new import_obsidian5.Component();
        owner.load();
        try {
          if (file.extension && file.extension !== "md") {
            if (/^(png|webp|gif|jpeg|jpg|avif)$/i.test(file.extension))
              content.createEl("img", {
                attr: {
                  src: this.app.vault.getResourcePath(file),
                  alt: file.basename
                }
              });
            else content.createEl("small", { text: "\u70B9\u51FB\u94FE\u63A5\u6253\u5F00\u9644\u4EF6" });
            return;
          }
          const raw = await this.app.vault.cachedRead(file);
          if (this.popup === pop)
            await this.markdown(
              content,
              readable(raw) || "\u6682\u65E0\u6B63\u6587",
              file.path,
              owner
            );
        } catch {
          content.textContent = "\u65E0\u6CD5\u8BFB\u53D6\u7B14\u8BB0";
        }
      };
      this.hoverTimer = window.setTimeout(() => {
        void renderPreview();
      }, 160);
    };
    anchor.onmouseenter = show;
    anchor.onfocus = show;
    anchor.onmouseleave = () => {
      if (this.source === anchor && !this.popup) this.closeHover();
    };
  }
  years(host, dates, exit) {
    const catalog = this.p.catalog;
    for (const k of dates) {
      const path = catalog.paths.get(k);
      const file = path ? this.app.vault.getAbstractFileByPath(path) : null;
      const card = host.createDiv({ cls: "df-history-card" });
      const b = button(
        card,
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
      this.attachPreview(b, () => file instanceof import_obsidian5.TFile ? file : null);
      const row = catalog.rows.get(k);
      const actions = card.createDiv({ cls: "df-history-actions" });
      const addCover = (cover) => {
        const image = this.imageFile(cover, path || "");
        if (image) {
          this.photo(card, image, "df-history-photo");
          card.appendChild(actions);
        }
      };
      if (row) addCover(row.cover);
      if (file instanceof import_obsidian5.TFile)
        void Promise.resolve(this.app.vault.cachedRead(file)).then((raw) => {
          if (!card.isConnected || catalog !== this.p.catalog || catalog.paths.get(k) !== path)
            return;
          if (!row) addCover(coverOf(raw));
          const excerpt = monthExcerpt(raw, this.p.opts.sections).join(" \xB7 ").slice(0, 150);
          if (excerpt !== "\u6682\u65E0\u6B63\u6587") {
            card.createEl("p", { cls: "df-history-excerpt", text: excerpt });
            card.appendChild(actions);
          }
        }).catch(() => {
        });
      if (file instanceof import_obsidian5.TFile)
        button(
          actions,
          "\u9605\u8BFB\u5168\u6587",
          () => this.readHistory(k, file),
          "book-open",
          "label"
        );
    }
  }
  readHistory(date, file) {
    this.closeHover();
    this.historyReader?.close();
    const modal = this.historyReader = new import_obsidian5.Modal(this.app);
    modal.setTitle("\u5F80\u5E74\u65E5\u8BB0 \xB7 " + date);
    const panel = modal.contentEl;
    panel.addClass("df");
    panel.addClass("df-history-reader");
    panel.dataset.theme = this.p.opts.theme;
    const actions = panel.createDiv({ cls: "df-history-actions" });
    button(
      actions,
      "\u6253\u5F00\u539F\u6587",
      () => {
        modal.close();
        this.historyModal?.close();
        void this.original(date);
      },
      "external-link",
      "label"
    );
    const content = panel.createDiv({ cls: "df-history-full" });
    content.textContent = "\u6B63\u5728\u8BFB\u53D6\u65E5\u8BB0\u2026";
    const owner = new import_obsidian5.Component();
    owner.load();
    modal.onClose = () => {
      this.closeHover();
      owner.unload();
      this.historyReader = void 0;
    };
    modal.open();
    void Promise.resolve(this.app.vault.cachedRead(file)).then((raw) => {
      if (this.historyReader !== modal) return;
      content.empty();
      return this.markdown(
        content,
        readable(raw) || "\u6682\u65E0\u6B63\u6587",
        file.path,
        owner
      );
    }).catch(() => {
      if (this.historyReader === modal)
        content.textContent = "\u65E0\u6CD5\u8BFB\u53D6\u65E5\u8BB0\uFF0C\u8BF7\u6253\u5F00\u539F\u6587";
    });
  }
  history(d, around = false) {
    this.historyModal?.close();
    const m = new import_obsidian5.Modal(this.app);
    this.historyModal = m;
    m.setTitle("\u5386\u53F2\u4E0A\u7684\u4ECA\u5929 \xB7 " + d.slice(5));
    const panel = m.contentEl;
    panel.addClass("df");
    panel.dataset.theme = this.p.opts.theme;
    const controls = panel.createDiv({ cls: "df-history-switch" });
    const same = button(controls, "\u5F80\u5E74\u540C\u65E5", () => render(false));
    const week = button(controls, "\u5F80\u5E74\u8FD9\u4E00\u5468", () => render(true));
    const cards = panel.createDiv({ cls: "df-history-list" });
    const render = (range) => {
      this.closeHover();
      same.setAttribute("aria-pressed", String(!range));
      week.setAttribute("aria-pressed", String(range));
      cards.empty();
      const dates = this.earlier(d, range);
      if (!dates.length)
        cards.createEl("p", {
          text: range ? "\u5F80\u5E74\u524D\u540E\u4E09\u5929\u90FD\u6CA1\u6709\u8BB0\u5F55" : "\u8FD9\u4E00\u5929\u8FD8\u6CA1\u6709\u5F80\u5E74\u8BB0\u5F55"
        });
      this.years(cards, dates, () => m.close());
    };
    m.onClose = () => {
      this.closeHover();
      this.historyModal = void 0;
    };
    m.open();
    render(around);
  }
  openMonth() {
    this.go(day(), 1);
  }
  writeToday() {
    this.go(day());
    void this.edit(day(), this.p.opts.sections.length - 1);
  }
  endEdit() {
    ++this.pendingEdit;
    this.active?.el.remove();
    this.active = void 0;
    this.buffered = true;
  }
  async edit(d, i) {
    if (this.active?.d === d) {
      this.active.area.focus();
      return;
    }
    const names = this.p.opts.sections, config = this.config;
    const token = ++this.pendingEdit;
    const folder = this.p.opts.folder, path = this.p.path(d), draft = "daily-folio-section:" + path + ":" + (names[i] === void 0 ? "body" : "heading:" + label(names[i]));
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base = file instanceof import_obsidian5.TFile ? await this.app.vault.read(file) : null;
      const indent2 = this.indent;
      if (!this.ready || config !== this.config || token !== this.pendingEdit || this.mode || !this.data.includes(d))
        return;
      const section = base === null ? null : editable(base, i, names);
      const initial = section?.value ?? "";
      const legacy = "daily-folio-inline:" + path + ":" + i;
      const readDraft = (key) => {
        const value = this.app.loadLocalStorage(key);
        if (value && typeof value === "object" && "text" in value && typeof value.text === "string" && "initial" in value && typeof value.initial === "string")
          return { text: value.text, initial: value.initial };
      };
      const previous = readDraft(legacy);
      if (previous && previous.initial === initial && !readDraft(draft)) {
        this.app.saveLocalStorage(draft, previous);
        this.app.saveLocalStorage(legacy, null);
      }
      const saved = readDraft(draft);
      this.endEdit();
      if (this.p.opts.nativeEditor && file instanceof import_obsidian5.TFile && section && !saved) {
        this.update();
        const leaf = this.app.workspace.getLeaf("tab");
        await leaf.openFile(file, { active: true, state: { mode: "source" } });
        if (leaf.view instanceof import_obsidian5.MarkdownView && leaf.view.file?.path === path) {
          const editor = leaf.view.editor;
          const raw = editor.getValue();
          const current = editable(raw, i, names);
          if (current) {
            const offset = !current.value && current.end < raw.length && raw.slice(0, current.end).endsWith("\n\n") ? current.end - 1 : current.end;
            const pos = editor.offsetToPos(offset);
            editor.setCursor(pos);
            editor.scrollIntoView({ from: pos, to: pos }, true);
          }
          editor.focus();
        }
        return;
      }
      const el = this.canvas.createDiv({ cls: "df-entry df-edit" });
      const head = el.createDiv({ cls: "df-head" });
      head.createEl("b", {
        text: d + " \xB7 " + (i === names.length ? "\u6B63\u6587" : label(names[i]))
      });
      head.createDiv({ cls: "df-spacer" });
      const area = el.createEl("textarea", {
        cls: "df-inline",
        placeholder: this.p.opts.prompt ? this.p.opts.prompt : "\u5728\u8FD9\u91CC\u5199\u4E0B Markdown\u2026"
      });
      area.style.tabSize = String(indent2.width);
      const footer = el.createDiv({ cls: "df-editor-footer" });
      const hint = footer.createEl("small", {
        text: this.phone ? "\u70B9\u4FDD\u5B58\u5199\u5165\u65E5\u8BB0\uFF0C\u53D6\u6D88\u4F1A\u4E22\u5F03\u8349\u7A3F" : "\u2318 / Ctrl + Enter \u4FDD\u5B58 \xB7 Esc \u6536\u8D77\u5E76\u4FDD\u7559\u8349\u7A3F"
      });
      const conflict = saved && saved.initial !== initial;
      area.value = saved?.text ?? initial;
      if (conflict)
        hint.textContent = "\u539F\u6587\u5DF2\u53D8\u5316\uFF0C\u65E7\u8349\u7A3F\u4EC5\u4F9B\u590D\u5236\u3002\u4E22\u5F03\u8349\u7A3F\u540E\u91CD\u65B0\u7F16\u8F91\u3002";
      else if (saved) hint.textContent = "\u5DF2\u6062\u590D\u672C\u673A\u8349\u7A3F";
      this.active = { config, d, el, area };
      const finish = () => {
        if (this.active?.el === el) {
          this.endEdit();
          this.update();
        }
      };
      const insert = async (image) => {
        if (save.disabled || area.readOnly || this.active?.el !== el) return;
        links.close();
        const start = area.selectionStart, end = area.selectionEnd;
        area.readOnly = save.disabled = discard.disabled = upload.disabled = true;
        try {
          const attachment = await saveImage(this.app, path, d, image);
          if (this.active?.el !== el || config !== this.config)
            throw Error("\u7F16\u8F91\u5DF2\u5173\u95ED\uFF0C\u56FE\u7247\u5DF2\u4FDD\u5B58\u5728 " + attachment.path);
          const link2 = this.app.fileManager.generateMarkdownLink(
            attachment,
            path
          );
          area.setRangeText(
            link2.startsWith("!") ? link2 : "!" + link2,
            start,
            end,
            "end"
          );
          remember();
          area.focus({ preventScroll: true });
        } catch (e) {
          new import_obsidian5.Notice(String(e));
        } finally {
          area.readOnly = save.disabled = discard.disabled = upload.disabled = false;
        }
      };
      const upload = button(
        head,
        "\u63D2\u5165\u56FE\u7247",
        filePicker(el, (file2) => void insert(file2)),
        "image-plus"
      );
      upload.disabled = !!conflict;
      pasteImages(area, (file2) => void insert(file2));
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
            if (config !== this.config)
              throw Error("\u680F\u76EE\u8BBE\u7F6E\u5DF2\u4FEE\u6539\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
            await this.p.write(d, i, area.value, folder, base, true, path);
            if (readDraft(draft)?.text === area.value)
              this.app.saveLocalStorage(draft, null);
            finish();
          } catch (err) {
            new import_obsidian5.Notice(String(err), 8e3);
          } finally {
            save.disabled = discard.disabled = area.disabled = false;
          }
        },
        "",
        "active"
      );
      save.disabled = !!conflict;
      area.readOnly = !!conflict;
      const history = editHistory(
        area,
        () => this.app.saveLocalStorage(
          draft,
          area.value === initial ? null : { initial, text: area.value }
        )
      );
      const remember = () => history.record();
      const links = wikiSuggest(this.app, area, path, remember);
      const markdown = markdownInput(area, indent2, history, links.close);
      let composing = false;
      if (this.phone && !conflict) {
        for (const back of [true, false]) {
          const control = button(
            footer,
            back ? "\u51CF\u5C11\u7F29\u8FDB" : "\u589E\u52A0\u7F29\u8FDB",
            () => {
              if (composing || area.disabled || area.readOnly) return;
              area.focus({ preventScroll: true });
              markdown.shiftIndent(back);
            },
            back ? "indent-decrease" : "indent-increase"
          );
          control.onpointerdown = (event) => event.preventDefault();
        }
      }
      area.addEventListener("beforeinput", (event) => {
        if (!composing) markdown.beforeinput(event);
      });
      area.oninput = (event) => {
        if (composing || event?.isComposing) return;
        history.record(event?.inputType);
        links.update();
      };
      area.addEventListener("compositionstart", () => {
        composing = true;
        history.before();
        links.close();
      });
      area.addEventListener("compositionend", () => {
        composing = false;
        remember();
        links.update();
      });
      area.onclick = () => {
        if (!composing) links.update();
      };
      area.onkeyup = (event) => {
        if (!composing && ["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
          links.update();
      };
      area.onblur = links.close;
      area.onkeydown = (e) => {
        if (composing || e.isComposing) return;
        if (links.keydown(e)) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          finish();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          save.click();
          return;
        }
        markdown.keydown(e);
      };
      this.paint();
      area.focus({ preventScroll: true });
      area.setSelectionRange(area.value.length, area.value.length);
      el.scrollIntoView({ block: "nearest" });
    } catch (e) {
      new import_obsidian5.Notice(String(e));
    }
  }
  async original(d) {
    const f = this.app.vault.getAbstractFileByPath(
      this.p.catalog.paths.get(d) || ""
    );
    if (f instanceof import_obsidian5.TFile) await this.app.workspace.getLeaf("tab").openFile(f);
    else new import_obsidian5.Notice("\u627E\u4E0D\u5230\u539F\u6587");
  }
  queuePaint() {
    if (this.frame || !this.ready) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  }
  rebuild() {
    this.columns = this.mode === 2 && !this.phone ? 2 : 1;
    const offsets = [0];
    for (let i = 0; i < this.data.length; i += this.columns) {
      const d = this.data[i];
      const height = this.mode ? this.size : this.active?.d === d ? 400 : this.cells.get(d) || this.size;
      offsets.push(offsets[offsets.length - 1] + height);
    }
    this.offsets = offsets;
    this.canvas.style.height = Math.max(this.size, offsets[offsets.length - 1]) + "px";
  }
  capture() {
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const row = rowAt(this.offsets, top);
    return {
      key: this.data[row * this.columns],
      delta: top - this.offsets[row],
      top
    };
  }
  restore(a) {
    if (!a.key || a.top <= 0) return;
    const j = this.data.indexOf(a.key);
    if (j < 0) return;
    const row = Math.floor(j / this.columns);
    this.scroll.scrollTop = this.cal.offsetHeight + this.offsets[row] + Math.min(a.delta, this.offsets[row + 1] - this.offsets[row] - 1);
  }
  measured(entries) {
    if (!this.ready || this.mode) return;
    let changed = false;
    for (const entry of entries) {
      const el = entry.target, d = el.dataset.date;
      if (!d || this.cards.get(d)?.el !== el || !el.isConnected) continue;
      const h = Math.ceil(
        entry.borderBoxSize?.[0]?.blockSize || el.offsetHeight
      );
      if (h > 0 && h !== this.cells.get(d)) {
        this.cells.set(d, h);
        changed = true;
      }
    }
    if (changed) {
      this.buffered = true;
      this.queuePaint();
    }
  }
  update() {
    if (!this.ready) return;
    const { catalog, opts } = this.p;
    const anchor = this.capture();
    if (this.selected === this.lastDay) this.selected = day();
    this.lastDay = day();
    const el = this.contentEl;
    el.dataset.theme = opts.theme;
    el.toggleClass("df-alone", this.compact || opts.focus);
    el.toggleClass("df-insight", this.mode === 3);
    this.dates = Array.from(catalog.paths.keys()).sort().reverse();
    this.written = this.dates.filter((d) => catalog.rows.get(d)?.count);
    const prefix = this.selected.slice(0, 7);
    const dates = new Set(this.dates);
    dates.add(this.lastDay);
    if (!this.mode) {
      dates.add(this.selected);
      if (this.active) dates.add(this.active.d);
    }
    this.data = Array.from(dates).filter((d) => !this.mode || d.startsWith(prefix)).sort().reverse();
    if (this.active && (this.mode || !this.data.includes(this.active.d) || this.active.config !== this.config))
      this.endEdit();
    if (this.lastDay !== this.taskDay) {
      this.taskDay = this.lastDay;
      this.todoPage = 0;
    }
    this.pending = pendingTasks(
      this.dates,
      catalog.rows,
      this.lastDay,
      shift(this.lastDay, -29)
    );
    this.overdue = this.pending.filter((t) => t.late > 0).length;
    this.bar();
    this.calendar();
    this.stats();
    this.size = this.mode === 1 ? 106 : this.mode === 2 ? this.phone ? 258 : 210 : this.compact ? 270 : 240;
    this.rebuild();
    if (this.target) {
      const j = this.data.indexOf(this.target);
      this.scroll.scrollTop = j > 0 ? this.cal.offsetHeight + this.offsets[Math.floor(j / this.columns)] : 0;
      this.target = "";
    } else this.restore(anchor);
    this.paint();
  }
  dispose(card) {
    this.measure?.unobserve?.(card.el);
    card.el.remove();
    try {
      card.owner.unload();
    } catch (e) {
      console.warn("Daily Folio renderer cleanup", e);
    }
  }
  paint() {
    if (!this.ready) return;
    if (this.mode === 3) {
      this.clearCards();
      return;
    }
    if (this.buffered) {
      const anchor = this.capture();
      this.buffered = false;
      this.rebuild();
      this.restore(anchor);
    }
    if (this.active) {
      const j = this.data.indexOf(this.active.d);
      this.active.el.style.top = this.offsets[j] + "px";
    }
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const first = Math.max(0, rowAt(this.offsets, top) - 3) * this.columns;
    const end = Math.min(
      this.data.length,
      (rowAt(this.offsets, top + this.scroll.clientHeight) + 4) * this.columns
    );
    this.canvas.querySelector(".df-empty")?.remove();
    if (!this.data.length)
      this.canvas.createEl("p", { cls: "df-empty", text: "\u6682\u65E0\u5339\u914D\u8BB0\u5F55" });
    const keep = new Set(this.data.slice(first, end));
    if (this.active) keep.delete(this.active.d);
    for (const [d, card] of this.cards)
      if (!keep.has(d)) {
        this.cards.delete(d);
        this.dispose(card);
      }
    for (let j = first; j < end; j++) {
      const d = this.data[j];
      if (!keep.has(d)) continue;
      const summary = this.p.catalog.rows.get(d);
      const signature = [
        this.mode,
        this.config,
        summary?.stamp,
        summary?.todos.length,
        this.p.catalog.paths.has(d),
        summary?.cover ?? (!this.p.catalog.paths.has(d) ? this.p.draftCover(d) : ""),
        this.lastDay
      ].join("/");
      let card = this.cards.get(d);
      if (!card || card.signature !== signature) {
        if (card) this.dispose(card);
        const el = this.canvas.createDiv({
          cls: "df-entry df-mode" + this.mode
        });
        el.dataset.date = d;
        const owner = new import_obsidian5.Component();
        owner.load();
        card = { el, owner, signature };
        this.cards.set(d, card);
        if (!this.mode) {
          el.style.minHeight = (this.cells.get(d) || this.size) + "px";
          this.measure?.observe(el);
        }
        void this.renderDay(d, el, owner).catch(() => {
          el.createEl("small", { text: "\u9884\u89C8\u4E0D\u53EF\u7528\uFF0C\u8BF7\u6253\u5F00\u539F\u6587" });
        }).finally(() => {
          if (!this.mode && this.cards.get(d)?.el === el) {
            el.style.removeProperty("min-height");
          }
        });
      }
      card.el.style.top = this.offsets[Math.floor(j / this.columns)] + "px";
      if (this.mode) card.el.style.height = this.size + "px";
      card.el.style.left = this.columns === 2 && j % 2 ? "50%" : "0";
    }
  }
  chooseCover(d, base, cover) {
    const folder = this.p.opts.folder;
    const modal = new import_obsidian5.Modal(this.app);
    modal.setTitle(d + " \xB7 " + (cover ? "\u66F4\u6362\u5C01\u9762" : "\u9009\u62E9\u5C01\u9762"));
    const panel = modal.contentEl;
    const source = this.p.path(d);
    const doc = panel.ownerDocument;
    let closed = false, busy = false;
    modal.onClose = () => {
      closed = true;
    };
    const apply = async (value) => {
      if (busy || closed) return;
      busy = true;
      panel.setAttribute("aria-busy", "true");
      let attachment = "";
      try {
        let path;
        if (typeof value === "string") path = value;
        else {
          const blob = await value;
          if (closed || source !== this.p.path(d)) return;
          attachment = (await saveImage(this.app, source, d, blob)).path;
          if (closed) throw Error("\u5DF2\u5173\u95ED\u5C01\u9762\u9009\u62E9");
          path = attachment;
        }
        await this.p.setCover(d, folder, base, path, source);
        modal.close();
      } catch (e) {
        new import_obsidian5.Notice(
          String(e) + (attachment ? "\uFF0C\u56FE\u7247\u4FDD\u5B58\u5728 " + attachment : "")
        );
      } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
      }
    };
    const actions = panel.createDiv({ cls: "df-image-actions" });
    const upload = (file) => void apply(file);
    button(actions, "\u4E0A\u4F20\u56FE\u7247", filePicker(panel, upload), "upload", "label");
    button(
      actions,
      "\u7C98\u8D34\u56FE\u7247",
      () => {
        if (!busy) void apply(clipboardImage(doc));
      },
      "clipboard-paste",
      "label"
    ).title = "\u7C98\u8D34\u56FE\u7247 \xB7 \u2318 / Ctrl + V";
    pasteImages(panel, upload);
    const current = this.imageFile(cover, source);
    if (current)
      button(
        actions,
        "\u590D\u5236\u56FE\u7247",
        async () => {
          try {
            await copyImage(this.app, doc, current);
            new import_obsidian5.Notice("\u5C01\u9762\u5DF2\u590D\u5236");
          } catch (e) {
            new import_obsidian5.Notice(String(e));
          }
        },
        "copy",
        "label"
      );
    const input = panel.createEl("input", {
      type: "search",
      cls: "df-search",
      placeholder: "\u641C\u7D22\u5E93\u5185\u56FE\u7247\u540D\u79F0\u6216\u8DEF\u5F84"
    });
    const grid = panel.createDiv({ cls: "df-picker" });
    const controls = panel.createDiv({ cls: "df-picker-controls" });
    if (cover) button(controls, "\u79FB\u9664\u5C01\u9762", () => void apply(""));
    controls.createDiv({ cls: "df-spacer" });
    const files = this.app.vault.getFiles().filter((f) => imagePath(f.path)).sort((a, b) => b.stat.mtime - a.stat.mtime);
    const limit = 18;
    let offset = 0, matches = files;
    const prev = button(
      controls,
      "\u4E0A\u4E00\u9875",
      () => {
        offset -= limit;
        render();
      },
      "chevron-left"
    );
    const page = controls.createEl("small");
    const next = button(
      controls,
      "\u4E0B\u4E00\u9875",
      () => {
        offset += limit;
        render();
      },
      "chevron-right"
    );
    const render = () => {
      grid.empty();
      if (!matches.length)
        grid.createEl("p", {
          text: files.length ? "\u6CA1\u6709\u5339\u914D\u7684\u56FE\u7247" : "\u4E0A\u4F20\u56FE\u7247\u6216\u6309 \u2318 / Ctrl + V \u7C98\u8D34\u3002"
        });
      for (const f of matches.slice(offset, offset + limit)) {
        const tile = button(grid, f.path, () => void apply(f.path));
        tile.empty();
        this.photo(tile, f, "df-thumb");
        tile.createSpan({ text: f.name });
      }
      grid.scrollTop = 0;
      prev.disabled = offset === 0;
      next.disabled = offset + limit >= matches.length;
      page.textContent = matches.length ? 1 + offset / limit + " / " + Math.ceil(matches.length / limit) : "";
    };
    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      matches = files.filter((f) => f.path.toLowerCase().includes(q));
      offset = 0;
      render();
    };
    render();
    modal.open();
    input.focus();
  }
  async renderDay(d, row, owner) {
    const path = this.p.catalog.paths.get(d);
    const mode = this.mode;
    const open = () => mode ? this.go(d) : path ? void this.original(d) : void this.edit(d, this.p.opts.sections.length - 1);
    const line = row.createDiv({ cls: "df-head" });
    if (mode === 1) {
      const date = button(line, d, open, "", "df-date");
      date.empty();
      date.createEl("strong", { text: d.slice(-2) });
      date.createEl("small", {
        text: d === day() ? "\u4ECA\u5929" : WEEKDAYS[(dateOf(d).getDay() + 6) % 7]
      });
    } else
      button(line, d + (d === day() ? " \xB7 \u4ECA\u5929" : ""), open, "", "df-date");
    line.createDiv({ cls: "df-spacer" });
    const file = path && this.app.vault.getAbstractFileByPath(path);
    const raw = file instanceof import_obsidian5.TFile ? await this.app.vault.cachedRead(file) : "";
    if (row.parentElement !== this.canvas) return;
    const names = this.p.opts.sections;
    const cover = path ? coverOf(raw) : this.p.draftCover(d);
    const image = this.imageFile(cover, path || "");
    if (!mode) {
      if (d === day() && !path)
        button(
          line,
          "\u5199\u4ECA\u5929",
          () => this.writeToday(),
          "pen-line",
          "label df-write"
        );
      button(
        line,
        cover ? "\u66F4\u6362\u6216\u79FB\u9664\u5C01\u9762" : "\u6DFB\u52A0\u5C01\u9762",
        () => this.chooseCover(d, path ? raw : null, cover),
        cover ? "image" : "image-plus"
      );
      if (image) this.photo(row, image, "df-cover");
      else if (cover)
        row.createEl("small", { text: "\u627E\u4E0D\u5230\u5C01\u9762\u56FE\u7247\uFF0C\u53EF\u91CD\u65B0\u9009\u62E9" });
    }
    if (mode && image) this.photo(row, image, "df-cover");
    if (mode && !path) {
      button(
        row,
        "\u5199\u4ECA\u5929",
        () => this.writeToday(),
        "pen-line",
        "label df-write"
      );
      return;
    }
    if (mode) {
      const md = mode === 1 ? monthExcerpt(raw, names).join("  \n") : readable(raw);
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
    if (!path)
      row.createEl("small", {
        text: cover ? "\u5C01\u9762\u5DF2\u6682\u5B58\uFF0C\u4FDD\u5B58\u6B63\u6587\u540E\u4E00\u8D77\u5199\u5165\u65E5\u8BB0" : "\u4FDD\u5B58\u6B63\u6587\u540E\u624D\u4F1A\u521B\u5EFA\u65E5\u8BB0"
      });
    const parts = previewSections(raw, names);
    const renders = [];
    for (let i = 0; i < parts.length; i++) {
      const text = parts[i];
      if (i === names.length && !text) continue;
      const part = row.createDiv({ cls: "df-part" });
      const edit = () => {
        this.closeHover();
        void this.edit(d, i);
      };
      const name = i === names.length ? "\u6B63\u6587" : label(names[i]);
      if (i < names.length) {
        const title = button(part, name, edit, "", "label");
        const link2 = names[i].match(/\[\[([^|\]]+)/)?.[1];
        if (link2)
          this.attachPreview(
            title,
            () => this.app.metadataCache.getFirstLinkpathDest(link2, path || "")
          );
      }
      const body = part.createDiv({ cls: "df-body" });
      body.tabIndex = 0;
      body.setAttribute("aria-label", "\u7F16\u8F91" + name);
      body.onclick = (e) => {
        if (e.target.closest("a,button,input,video,audio") || body.ownerDocument.getSelection()?.isCollapsed === false)
          return;
        edit();
      };
      body.onkeydown = (e) => {
        if (e.key === "Enter" && e.target === body) edit();
      };
      if (text) renders.push(this.markdown(body, text, path || "", owner));
      else body.createEl("small", { text: "\u70B9\u51FB\u5199\u5165\u2026" });
    }
    await Promise.all(renders);
  }
};

// src/journal-source.ts
var import_obsidian6 = require("obsidian");
var moment = import_obsidian6.moment;
var defaultDateFormat = "YYYY-MM-DD";
var JournalSource = class {
  constructor(folder, format) {
    this.folder = folder;
    this.format = format;
    if (folder && !checkFolder(folder)) throw Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u5E93\u5185\u76F8\u5BF9\u76EE\u5F55");
    if (!format || format.length > 150) throw Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684\u65E5\u671F\u683C\u5F0F");
    for (const date of ["2024-02-29", "2025-01-03", "2026-12-31"]) {
      if (this.key(this.path(date)) !== date)
        throw Error("\u65E5\u671F\u683C\u5F0F\u5FC5\u987B\u80FD\u552F\u4E00\u8BC6\u522B\u5E74\u3001\u6708\u3001\u65E5\uFF0C\u4F8B\u5982 YYYY/YYYY-MM-DD");
    }
  }
  path(date) {
    if (!valid(date)) throw Error("\u65E5\u8BB0\u65E5\u671F\u65E0\u6548");
    const name = this.format === defaultDateFormat ? date : moment(date, defaultDateFormat, "en", true).locale(moment.locale()).format(this.format);
    if (!checkFolder(name) || name.toLowerCase().endsWith(".md"))
      throw Error("\u65E5\u671F\u683C\u5F0F\u751F\u6210\u4E86\u65E0\u6548\u8DEF\u5F84\uFF0C\u8BF7\u7701\u7565 .md \u540E\u7F00");
    return (this.folder ? this.folder + "/" : "") + name + ".md";
  }
  key(path) {
    const prefix = this.folder ? this.folder + "/" : "";
    if (!path.startsWith(prefix) || !path.endsWith(".md")) return "";
    const name = path.slice(prefix.length, -3);
    if (this.format === defaultDateFormat) return valid(name) ? name : "";
    const parsed = moment(name, this.format, true);
    if (!parsed.isValid() || parsed.format(this.format) !== name) return "";
    const date = day(parsed.toDate());
    return valid(date) ? date : "";
  }
};
async function officialDailyNotes(app) {
  const { adapter, configDir } = app.vault;
  try {
    const raw = await adapter.read(configDir + "/daily-notes.json");
    const options = JSON.parse(raw);
    if (!options || typeof options !== "object" || Array.isArray(options))
      return null;
    const path = (value) => typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
    return {
      folder: path(options.folder),
      format: typeof options.format === "string" ? options.format.trim() || defaultDateFormat : defaultDateFormat,
      template: path(options.template)
    };
  } catch {
    try {
      const enabled = JSON.parse(
        await adapter.read(configDir + "/core-plugins.json")
      );
      if (Array.isArray(enabled) ? enabled.includes("daily-notes") : enabled && typeof enabled === "object" && "daily-notes" in enabled && enabled["daily-notes"] === true)
        return { folder: "", format: defaultDateFormat, template: "" };
    } catch {
    }
    return null;
  }
}

// src/source-preview.ts
var import_obsidian7 = require("obsidian");
function openSourcePreview(plugin, detect) {
  const { app, opts } = plugin;
  const modal = new import_obsidian7.Modal(app);
  modal.setTitle("\u65E5\u8BB0\u6765\u6E90");
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-source-preview");
  panel.dataset.theme = opts.theme;
  const input = (name, value, placeholder) => panel.createEl("label", { cls: "df-source-field", text: name }).createEl("input", { type: "text", value, attr: { placeholder } });
  const folder = input("\u65E5\u8BB0\u76EE\u5F55", opts.folder, "\u7559\u7A7A\u8868\u793A\u5E93\u6839\u76EE\u5F55");
  const format = input("\u65E5\u671F\u683C\u5F0F", opts.dateFormat, "YYYY/YYYY-MM-DD");
  const templatePath = input("\u6A21\u677F\u6587\u4EF6", opts.template, "\u7559\u7A7A\u4F7F\u7528\u5185\u7F6E\u6A21\u677F");
  const actions = panel.createDiv({ cls: "df-source-actions" });
  const read = actions.createEl("button", {
    text: "\u8BFB\u53D6\u5B98\u65B9 Daily Notes \u8BBE\u7F6E"
  });
  const builtin2 = actions.createEl("button", { text: "\u4F7F\u7528\u5185\u7F6E\u6A21\u677F" });
  const details = panel.createDiv({ cls: "df-source-details" });
  const summary = details.createEl("p", { attr: { role: "status" } });
  const detectionInfo = details.createEl("p");
  const samples = details.createEl("ul");
  const templateInfo = details.createEl("p");
  const apply = panel.createEl("button", { cls: "mod-cta", text: "\u5E94\u7528\u6765\u6E90" });
  let closed = false;
  let revision = 0;
  let selection;
  modal.onClose = () => {
    closed = true;
  };
  const preview = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = void 0;
    samples.empty();
    templateInfo.textContent = "";
    try {
      const source = new JournalSource(
        folder.value.trim(),
        format.value.trim() || defaultDateFormat
      );
      const matches = app.vault.getMarkdownFiles().flatMap((file) => {
        const date = source.key(file.path);
        return date ? [{ date, path: file.path }] : [];
      }).sort((a, b) => a.date.localeCompare(b.date));
      summary.textContent = matches.length ? `\u5339\u914D ${matches.length.toLocaleString()} \u7BC7 \xB7 ${matches[0].date} \u81F3 ${matches[matches.length - 1].date}` : "\u6B64\u76EE\u5F55\u548C\u65E5\u671F\u683C\u5F0F\u6682\u672A\u5339\u914D\u5230\u65E5\u8BB0";
      for (const { path: path2 } of matches.slice(-3).reverse())
        samples.createEl("li", { text: path2 });
      if (!matches.length)
        samples.createEl("li", {
          text: "\u4ECA\u5929\u7684\u6587\u4EF6\u8DEF\u5F84 \xB7 " + source.path(day())
        });
      let path = templatePath.value.trim();
      templateInfo.textContent = path ? "\u6B63\u5728\u68C0\u67E5\u6A21\u677F\u2026" : "\u6A21\u677F \xB7 \u4F7F\u7528\u62FE\u65E5\u5185\u7F6E\u6A21\u677F";
      let status = templateInfo.textContent;
      if (path) {
        const file = app.vault.getAbstractFileByPath(path) || app.vault.getAbstractFileByPath(path + ".md");
        if (!(file instanceof import_obsidian7.TFile) || file.extension !== "md")
          throw Error("\u627E\u4E0D\u5230\u6A21\u677F\u6587\u4EF6\u3002\u8BF7\u68C0\u67E5\u8DEF\u5F84\u6216\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u3002");
        try {
          template(await app.vault.cachedRead(file), day());
        } catch {
          throw Error(
            "\u6A21\u677F\u4E0D\u53EF\u76F4\u63A5\u4F7F\u7528\u3002\u62FE\u65E5\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\uFF0C\u53EF\u6539\u7528\u5185\u7F6E\u6A21\u677F\u3002"
          );
        }
        path = file.path;
        status = "\u6A21\u677F \xB7 \u53EF\u76F4\u63A5\u4F7F\u7528 \xB7 " + path;
      }
      if (closed || revision !== id) return;
      templateInfo.textContent = status;
      selection = { source, templatePath: path };
      if (plugin.managed && (source.folder !== opts.folder || source.format !== opts.dateFormat))
        templateInfo.createEl("small", {
          text: " \xB7 \u5207\u6362\u65E5\u8BB0\u6765\u6E90\u540E\u9700\u91CD\u65B0\u542F\u7528\u62FE\u65E5 Git \u540C\u6B65"
        });
      apply.disabled = false;
    } catch (error) {
      if (closed || revision !== id) return;
      const message = error instanceof Error ? error.message : String(error);
      if (!samples.childElementCount) summary.textContent = message;
      else templateInfo.textContent = message;
    }
  };
  const readSettings = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = void 0;
    summary.textContent = "\u6B63\u5728\u8BFB\u53D6\u5B98\u65B9 Daily Notes \u8BBE\u7F6E\u2026";
    detectionInfo.textContent = "";
    const options = await officialDailyNotes(app);
    if (closed || revision !== id) return;
    if (options) {
      folder.value = options.folder;
      format.value = options.format;
      templatePath.value = options.template;
    }
    await preview();
    if (!options && !closed && revision === id + 1)
      detectionInfo.textContent = "\u672A\u8BFB\u53D6\u5230\u5B98\u65B9 Daily Notes \u8BBE\u7F6E\uFF0C\u53EF\u624B\u52A8\u586B\u5199\u3002";
  };
  folder.oninput = format.oninput = templatePath.oninput = () => void preview();
  read.onclick = () => void readSettings();
  builtin2.onclick = () => {
    templatePath.value = "";
    void preview();
  };
  apply.onclick = () => {
    if (!selection) return;
    plugin.applySource(selection.source, selection.templatePath);
    modal.close();
  };
  modal.open();
  if (detect) void readSettings();
  else void preview();
  return modal;
}

// src/main.ts
var desktopGit;
var defaults2 = {
  sections: defaults,
  aliases: [],
  folder: "daily",
  dateFormat: defaultDateFormat,
  sourceReviewed: false,
  theme: "mist",
  startup: false,
  nativeEditor: false,
  template: "",
  prompt: "",
  focus: false
};
var DailyFolio = class extends import_obsidian8.Plugin {
  constructor() {
    super(...arguments);
    this.opts = { ...defaults2 };
    this.status = "";
    this.pending = /* @__PURE__ */ new Map();
    this.busy = false;
    this.stopped = false;
    this.writing = /* @__PURE__ */ new Set();
  }
  async onload() {
    if (false)
      desktopGit = (await null).createGit(import_obsidian8.Platform);
    const saved = this.app.loadLocalStorage("daily-folio-settings");
    this.opts = {
      ...defaults2,
      ...saved,
      sourceReviewed: saved?.sourceReviewed ?? !!saved
    };
    let source;
    try {
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    } catch {
      this.opts.folder = defaults2.folder;
      this.opts.dateFormat = defaults2.dateFormat;
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    }
    this.registerView(TYPE, (l) => new Folio(l, this));
    this.addRibbonIcon("calendar-heart", "\u6253\u5F00\u62FE\u65E5", () => void this.open());
    this.addCommand({
      id: "open",
      name: "\u6253\u5F00\u62FE\u65E5",
      callback: () => void this.open()
    });
    this.addCommand({
      id: "month",
      name: "\u6253\u5F00\u62FE\u65E5\u6708\u89C8",
      callback: () => void this.open().then((v) => v?.openMonth())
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
      source,
      () => this.refresh(),
      this.opts.sections
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      if (!saved?.sections) {
        const recent = vault.getMarkdownFiles().map((f) => ({ f, date: source.key(f.path) })).filter(({ date }) => date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
        const samples = recent.map(
          ({ f }) => this.app.metadataCache?.getFileCache?.(f)?.headings?.filter((h) => h.level === 2).map((h) => h.heading) || []
        );
        this.opts.sections = inferSections(samples);
        this.save();
        this.reset();
      } else void this.catalog.start();
      for (const event of ["create", "modify", "delete"]) {
        const callback = (f) => this.catalog.change(f.path, event === "delete");
        this.registerEvent(vault.on(event, callback));
      }
      this.registerEvent(
        vault.on("rename", (f, old) => {
          if (f instanceof import_obsidian8.TFolder) {
            this.reset();
            return;
          }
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
    if (desktopGit && import_obsidian8.Platform.isDesktopApp)
      this.repo = this.app.loadLocalStorage("daily-folio-repo") ?? void 0;
    if (this.repo) this.status = "Git \u5DF2\u542F\u7528";
  }
  reset() {
    this.catalog?.close();
    this.catalog = new Catalog(
      this.app,
      new JournalSource(this.opts.folder, this.opts.dateFormat),
      () => this.refresh(),
      this.opts.sections
    );
    void this.catalog.start();
  }
  path(d) {
    return this.catalog.source.path(d);
  }
  configureSource(detect = false) {
    this.sourceModal?.close();
    this.sourceModal = openSourcePreview(this, detect);
  }
  previewSourceOnce() {
    if (this.opts.sourceReviewed) return;
    this.opts.sourceReviewed = true;
    this.save();
    this.configureSource(true);
  }
  applySource(source, templatePath) {
    const changed = source.folder !== this.opts.folder || source.format !== this.opts.dateFormat;
    if (changed && this.repo) this.setRepo();
    this.opts.folder = source.folder;
    this.opts.dateFormat = source.format;
    this.opts.template = templatePath;
    this.opts.sourceReviewed = true;
    this.save();
    if (changed) this.reset();
  }
  configureSections() {
    const m = new import_obsidian8.Modal(this.app);
    m.setTitle("\u65E5\u8BB0\u6A21\u677F");
    m.contentEl.createEl("p", {
      text: "\u6BCF\u884C\u4E00\u4E2A\u4E8C\u7EA7\u6807\u9898\uFF0C\u652F\u6301\u666E\u901A\u6587\u5B57\u3001\u8868\u60C5\u548C [[\u53CC\u94FE]]\u3002\u53EF\u589E\u5220\u6216\u8C03\u6574\u987A\u5E8F\u3002\u4EC5\u5F71\u54CD\u8BC6\u522B\u548C\u65B0\u65E5\u8BB0\uFF0C\u4E0D\u6279\u91CF\u6539\u5199\u65E7\u6587\u4EF6\u3002"
    });
    const input = m.contentEl.createEl("textarea", { cls: "df-config" });
    input.setAttribute("aria-label", "\u65E5\u8BB0\u680F\u76EE");
    input.value = this.opts.sections.join("\n");
    m.contentEl.createEl("p", {
      text: "\u65E7\u6807\u9898\u6BCF\u884C\u4E00\u6761\uFF0C\u4F8B\u5982\u300C\u968F\u60F3 = \u6BCF\u65E5\u788E\u788E\u5FF5\u300D\u3002\u7528\u4E8E\u641C\u7D22\u548C\u7B5B\u9009\u3002"
    });
    const aliases = m.contentEl.createEl("textarea", {
      cls: "df-config df-aliases",
      attr: { "aria-label": "\u65E7\u6807\u9898\u522B\u540D" }
    });
    aliases.value = this.opts.aliases.map(([name, alias]) => name + " = " + alias).join("\n");
    const templateFile = m.contentEl.createEl("label", {
      cls: "df-template-file",
      text: "\u6A21\u677F\u6587\u4EF6\uFF08\u9009\u586B\uFF09"
    }).createEl("input", {
      type: "text",
      value: this.opts.template,
      attr: { placeholder: "\u7559\u7A7A\u4F7F\u7528\u5185\u7F6E\u6A21\u677F", "aria-label": "\u6A21\u677F\u6587\u4EF6" }
    });
    const save = m.contentEl.createEl("button", {
      text: "\u4FDD\u5B58\u6A21\u677F",
      cls: "mod-cta"
    });
    save.onclick = () => {
      try {
        const list = sectionsOf(input.value);
        const mapping = aliasesOf(aliases.value, list);
        this.opts.sections = list;
        this.opts.aliases = mapping;
        this.opts.template = templateFile.value.trim();
        this.save();
        this.reset();
        m.close();
      } catch (e) {
        new import_obsidian8.Notice(String(e));
      }
    };
    m.open();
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
  saved(path, written) {
    this.catalog.change(path);
    if (this.repo) {
      this.pending.set(path, written);
      this.status = "\u672C\u5730\u5DF2\u5B58 \xB7 \u5F85\u540C\u6B65";
      this.defer();
    }
  }
  async finishTodo(d, todo) {
    const path = this.catalog.paths.get(d);
    const row = this.catalog.rows.get(d);
    const vault = this.app.vault;
    const file = path && vault.getAbstractFileByPath(path);
    if (!path || !(file instanceof import_obsidian8.TFile) || !row?.todos.includes(todo))
      throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const written = await vault.process(file, (raw) => {
        if (row !== this.catalog.rows.get(d) || file.path !== path)
          throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
        const api = tasksApi(this.app);
        if (api?.executeToggleTaskDoneCommand)
          return completeTodo(
            raw,
            todo,
            (line) => api.executeToggleTaskDoneCommand(line, path)
          );
        if (/🔁|🏁\s*delete|(?:\[|\()(?:repeat|onCompletion)::/i.test(todo.text))
          throw Error("\u8BF7\u542F\u7528 Tasks \u63D2\u4EF6\u6765\u5904\u7406\u91CD\u590D\u89C4\u5219\u6216\u5B8C\u6210\u540E\u64CD\u4F5C");
        return completeTodo(raw, todo);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  draftCover(d) {
    const path = this.app.loadLocalStorage(
      "daily-folio-cover:" + this.path(d)
    );
    return typeof path === "string" ? path : "";
  }
  async setCover(d, folder, base, image, expectedPath) {
    const v = this.app.vault;
    if (!valid(d) || folder !== this.opts.folder)
      throw Error("\u65E5\u8BB0\u76EE\u5F55\u6216\u65E5\u671F\u5DF2\u53D8\u5316");
    if (image && (!imagePath(image) || !(v.getAbstractFileByPath(image) instanceof import_obsidian8.TFile)))
      throw Error("\u627E\u4E0D\u5230\u5E93\u5185\u56FE\u7247");
    const path = this.path(d);
    if (expectedPath !== void 0 && expectedPath !== path)
      throw Error("\u65E5\u8BB0\u6765\u6E90\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5C01\u9762");
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const file = v.getAbstractFileByPath(path);
      if (!file && base === null) {
        this.app.saveLocalStorage("daily-folio-cover:" + path, image || null);
        this.refresh();
        return;
      }
      if (!(file instanceof import_obsidian8.TFile) || base === null)
        throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
      const written = await v.process(file, (raw) => {
        if (this.path(d) !== path || raw !== base)
          throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5C01\u9762");
        return withCover(raw, image);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  async write(d, i, text, folder, base, replace2 = false, expectedPath) {
    if (!valid(d) || !text.trim() || folder !== this.opts.folder)
      throw Error("\u8BF7\u68C0\u67E5\u65E5\u671F\u3001\u76EE\u5F55\u548C\u5185\u5BB9");
    const path = this.path(d);
    const { sections, template: templatePath } = this.opts;
    const check = () => {
      if (this.stopped || this.path(d) !== path || expectedPath !== void 0 && expectedPath !== path || sections !== this.opts.sections || templatePath !== this.opts.template)
        throw Error("\u65E5\u8BB0\u6765\u6E90\u6216\u6A21\u677F\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
    };
    check();
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const v = this.app.vault;
      const f = v.getAbstractFileByPath(path);
      let written = "";
      if (f instanceof import_obsidian8.TFile) {
        await v.process(f, (raw) => {
          check();
          if (raw !== base)
            throw Error("\u539F\u6587\u5DF2\u53D8\u5316\u3002\u8349\u7A3F\u5DF2\u4FDD\u7559\uFF0C\u8BF7\u5148\u6838\u5BF9\u539F\u6587\u518D\u91CD\u65B0\u6253\u5F00\u8349\u7A3F\u3002");
          return written = replace2 ? replacePart(raw, i, text, sections) : append(raw, i, text, sections);
        });
      } else {
        if (f || base !== null) throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u6539\u53D8\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
        let raw = builtinFor(sections);
        if (templatePath) {
          const t = v.getAbstractFileByPath(templatePath);
          if (!(t instanceof import_obsidian8.TFile) || t.extension !== "md")
            throw Error("\u672A\u627E\u5230\u6A21\u677F");
          raw = await v.read(t);
        }
        check();
        written = append(template(raw, d), i, text, sections);
        const cover = this.draftCover(d);
        if (cover) written = withCover(written, cover);
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (v.getAbstractFileByPath(parent)) continue;
          try {
            await v.createFolder(parent);
          } catch (error) {
            if (!(v.getAbstractFileByPath(parent) instanceof import_obsidian8.TFolder))
              throw error;
          }
          check();
        }
        await v.create(path, written);
        if (cover) this.app.saveLocalStorage("daily-folio-cover:" + path, null);
      }
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  get root() {
    const a = this.app.vault.adapter;
    return a instanceof import_obsidian8.FileSystemAdapter ? a.getBasePath() : "";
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
    if (!desktopGit || this.busy || !this.repo || this.stopped) return;
    this.busy = true;
    const r = this.repo, files = new Map(this.pending);
    try {
      this.status = "\u68C0\u67E5 Git\u2026";
      this.refresh();
      await desktopGit.sync(
        this.root,
        r,
        files,
        () => this.repo === r && !this.stopped
      );
      if (r !== this.repo) return;
      for (const [path, raw] of files)
        if (this.pending.get(path) === raw) this.pending.delete(path);
      this.status = this.pending.size ? "\u5F85\u540C\u6B65" : "Git \u5DF2\u68C0\u67E5";
      if (this.pending.size) this.defer();
    } catch (e) {
      this.status = "\u540C\u6B65\u6682\u505C";
      new import_obsidian8.Notice(String(e), 9e3);
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
  onunload() {
    this.stopped = true;
    this.sourceModal?.close();
    this.catalog.close();
    window.clearTimeout(this.redraw);
    window.clearTimeout(this.schedule);
  }
};
var Settings = class extends import_obsidian8.PluginSettingTab {
  constructor(app, p) {
    super(app, p);
    this.p = p;
  }
  // Obsidian before 1.13 renders the same definitions manually.
  display() {
    const c = this.containerEl;
    c.empty();
    for (const group of this.getSettingDefinitions()) {
      new import_obsidian8.Setting(c).setName(group.heading).setHeading();
      for (const row of group.items) {
        const setting = new import_obsidian8.Setting(c).setName(row.name);
        if (row.desc) setting.setDesc(row.desc);
        row.render(setting);
      }
    }
  }
  getSettingDefinitions() {
    const p = this.p;
    const journal = [];
    const groups = [
      { type: "group", heading: "\u65E5\u8BB0\u4E0E\u5916\u89C2", items: journal }
    ];
    journal.push({
      name: "\u542F\u52A8\u65F6\u6253\u5F00\u62FE\u65E5",
      desc: "\u53EA\u6253\u5F00\u89C6\u56FE\uFF0C\u4E0D\u521B\u5EFA\u6587\u4EF6",
      render: (setting) => {
        setting.addToggle(
          (t) => t.setValue(p.opts.startup).onChange((v) => {
            p.opts.startup = v;
            p.save();
          })
        );
      }
    });
    journal.push({
      name: "\u4F7F\u7528\u539F\u751F\u7F16\u8F91\u5668",
      desc: "\u70B9\u5DF2\u6709\u65E5\u8BB0\u7684\u680F\u76EE\u65F6\uFF0C\u5728 Obsidian \u7F16\u8F91\u5668\u4E2D\u6253\u5F00\u539F\u6587\u3002\u672A\u521B\u5EFA\u7684\u65E5\u8BB0\u3001\u7F3A\u5C11\u7684\u680F\u76EE\u548C\u672C\u673A\u8349\u7A3F\u4ECD\u5728\u62FE\u65E5\u5185\u7F16\u8F91\u3002",
      render: (setting) => {
        setting.addToggle(
          (t) => t.setValue(p.opts.nativeEditor).onChange((v) => {
            p.opts.nativeEditor = v;
            p.save();
          })
        );
      }
    });
    journal.push({
      name: "\u4E3B\u9898",
      desc: "",
      render: (setting) => {
        setting.addDropdown(
          (t) => t.addOptions(themes).setValue(p.opts.theme).onChange((v) => {
            p.opts.theme = v;
            p.save();
          })
        );
      }
    });
    journal.push({
      name: "\u65E5\u8BB0\u6A21\u677F",
      desc: "\u7BA1\u7406\u6807\u9898\u3001\u987A\u5E8F\u4E0E\u65B0\u65E5\u8BB0\u6A21\u677F",
      render: (setting) => {
        setting.addButton(
          (b) => b.setButtonText("\u7F16\u8F91\u6A21\u677F").onClick(() => p.configureSections())
        );
      }
    });
    journal.push({
      name: "\u65E5\u8BB0\u6765\u6E90",
      desc: "\u9884\u89C8\u5339\u914D\u7684\u65E5\u8BB0\uFF0C\u8BBE\u7F6E\u76EE\u5F55\u548C\u65E5\u671F\u683C\u5F0F",
      render: (setting) => {
        setting.addButton(
          (b) => b.setButtonText("\u9884\u89C8\u4E0E\u8BBE\u7F6E").onClick(() => p.configureSource())
        );
      }
    });
    journal.push({
      name: "\u6A21\u677F\u6587\u4EF6",
      desc: "\u7559\u7A7A\u4F7F\u7528\u5185\u7F6E\u6A21\u677F\u3002\u652F\u6301\u9759\u6001 Markdown \u548C {{date}}\uFF0C\u4E0D\u6267\u884C Templater \u811A\u672C\u3002",
      render: (setting) => {
        setting.addText(
          (t) => t.setPlaceholder("templates/journal.md").setValue(p.opts.template).onChange((v) => {
            p.opts.template = v.trim();
            p.save();
          })
        );
      }
    });
    journal.push({
      name: "\u5199\u4F5C\u63D0\u793A",
      desc: "\u4EC5\u5728\u5199\u4F5C\u65F6\u663E\u793A",
      render: (setting) => {
        setting.addText(
          (t) => t.setValue(p.opts.prompt).onChange((v) => {
            p.opts.prompt = v;
            p.save();
          })
        );
      }
    });
    if (!desktopGit || !import_obsidian8.Platform.isDesktopApp || !p.root) return groups;
    const { git, identity } = desktopGit;
    const repo = [];
    groups.push({ type: "group", heading: "Git \xB7 \u5F53\u524D\u8BBE\u5907", items: repo });
    repo.push({
      name: "\u68C0\u67E5\u672C\u5730\u72B6\u6001",
      desc: "\u4E0D\u8054\u7F51\uFF0C\u4E0D\u4FEE\u6539\u4ED3\u5E93",
      render: (setting) => {
        setting.addButton(
          (b) => b.setButtonText("\u68C0\u67E5").onClick(async () => {
            try {
              new import_obsidian8.Notice(
                (await git(p.root, "status", "--short", "--branch")).slice(
                  0,
                  400
                ),
                8e3
              );
            } catch (e) {
              new import_obsidian8.Notice(String(e));
            }
          })
        );
      }
    });
    repo.push({
      name: "\u81EA\u52A8\u63D0\u4EA4\u548C\u63A8\u9001",
      desc: "\u4EC5\u7528\u4E8E\u5DF2\u914D\u7F6E\u4E0A\u6E38\u7684\u79C1\u6709\u65E5\u8BB0\u5E93\u3002\u786E\u8BA4\u8FDC\u7AEF\u8BBF\u95EE\u6743\u9650\uFF0C\u5E76\u5173\u95ED\u5176\u4ED6\u81EA\u52A8\u540C\u6B65\u5DE5\u5177\u3002\u4FDD\u5B58 60 \u79D2\u540E\u5C1D\u8BD5\u63A8\u9001\uFF0C\u9000\u51FA\u5E94\u7528\u4F1A\u53D6\u6D88\u5F85\u6267\u884C\u4EFB\u52A1\u3002",
      render: (setting) => {
        const status = setting.descEl.createDiv();
        const retry = setting.controlEl.createEl("button", {
          text: "\u7ACB\u5373\u68C0\u67E5\u5E76\u91CD\u8BD5"
        });
        setting.addButton((b) => {
          const refresh = () => {
            b.setButtonText(p.managed ? "\u5173\u95ED" : "\u68C0\u67E5\u4E0A\u6E38");
            status.setText(p.managed ? p.status : "");
            retry.hidden = !p.managed;
          };
          refresh();
          retry.onclick = () => {
            void p.flush().finally(refresh);
          };
          b.onClick(async () => {
            if (p.managed) {
              p.setRepo();
              refresh();
              return;
            }
            try {
              const repo2 = await identity(p.root);
              if (repo2.url.includes("://") && repo2.url.split("://")[1].split("/")[0].includes("@"))
                throw Error("\u8BF7\u4F7F\u7528\u4E0D\u542B\u51ED\u636E\u7684\u4ED3\u5E93\u5730\u5740");
              const m = new import_obsidian8.Modal(this.app);
              m.setTitle("\u5141\u8BB8\u5C06\u65E5\u8BB0\u63A8\u9001\u81F3\u6B64\u8FDC\u7AEF\uFF1F");
              m.contentEl.createEl("p", {
                text: repo2.url + " \xB7 " + repo2.branch
              });
              m.contentEl.createEl("p", {
                text: "\u4EC5\u63A8\u9001\u62FE\u65E5\u5199\u5165\u7684\u65E5\u671F\u6587\u4EF6\uFF0C\u5305\u542B\u5B8C\u6574\u6B63\u6587\u3002\u4E0D\u4F1A\u81EA\u52A8\u62C9\u53D6\u6216\u5408\u5E76\u3002"
              });
              m.contentEl.createEl("button", { text: "\u5141\u8BB8\u81EA\u52A8\u63A8\u9001" }).onclick = () => {
                p.setRepo(repo2);
                m.close();
                refresh();
              };
              m.open();
            } catch (e) {
              new import_obsidian8.Notice(String(e));
            }
          });
        });
      }
    });
    return groups;
  }
};
