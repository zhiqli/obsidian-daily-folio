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

// src/covers.ts
function imagePath(path) {
  return /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path) && !/[\\:|\[\]#"\x00-\x1f]/.test(path) && !path.split("/").some((s) => !s || s === "." || s === "..");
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
function heatWindow(today, selected) {
  const end = shift(weekStart(today), 6);
  const start = shift(end, -139);
  const first = selected < start || selected > end ? shift(weekStart(selected), -133) : start;
  return Array.from({ length: 140 }, (_, i) => shift(first, i));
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
  return before + (before && !before.endsWith("\n") ? nl : "") + (!targets.length ? nl + headings[section] + nl : "") + nl + input.trim().replace(/\r?\n/g, nl) + nl + nl + raw.slice(stop ?? raw.length);
}
function completeTodo(raw, todo) {
  const current = summarize(raw).todos.find((t) => t.offset === todo.offset);
  if (!current || current.text !== todo.text)
    throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
  return raw.slice(0, todo.offset) + "x" + raw.slice(todo.offset + 1);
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
      const task = text.match(/^(?:[-*+]|\d+[.)])[ \t]+\[ \][ \t]+(.+)$/);
      if (task)
        todos.push({
          offset: index + raw.slice(index, end).indexOf("[ ]") + 1,
          text: task[1]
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
  return raw.slice(metadataEnd(raw)).replace(/^---[ \t]*\r?\n/, "").replace(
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
    if (!value || /^(?:[-+*]|\|?[-:| ]+\|?|%%|\^\w+)$/.test(value)) continue;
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
  constructor(app, folder, notify, names) {
    this.app = app;
    this.folder = folder;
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
    const stamp = "3:" + JSON.stringify(this.names) + ":" + f.stat.mtime + ":" + f.stat.size + ":" + f.stat.ctime;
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
async function saveImage(app, source, image) {
  const ext = formats[image.type];
  if (!ext || !image.size)
    throw Error("\u8BF7\u9009\u62E9 PNG\u3001JPEG\u3001GIF\u3001WebP \u6216 AVIF \u56FE\u7247");
  const date = source.slice(-13, -3);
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
async function png(app, doc, file) {
  const bytes = await app.vault.readBinary(file);
  if (/\.png$/i.test(file.path))
    return new Blob([bytes], { type: "image/png" });
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const canvas = doc.createElement("canvas");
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
    new win.ClipboardItem({ "image/png": png(app, doc, file) })
  ]);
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
    this.q = "";
    this.dates = [];
    this.data = [];
    this.written = [];
    this.compact = false;
    this.frame = 0;
    this.size = 0;
    this.ready = false;
    this.target = "";
    this.lastDay = day();
    this.todoPage = 0;
    this.pendingEdit = 0;
    this.cards = /* @__PURE__ */ new Map();
    this.offsets = [0];
    this.columns = 1;
    this.cells = /* @__PURE__ */ new Map();
    this.buffered = false;
  }
  get config() {
    return JSON.stringify([this.p.opts.folder, this.p.opts.sections]);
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
    const c = this.contentEl;
    c.empty();
    c.addClass("df");
    this.toolbar = c.createDiv({ cls: "df-toolbar" });
    const layout = c.createDiv({ cls: "df-layout" });
    this.side = layout.createDiv({ cls: "df-side" });
    this.scroll = layout.createDiv({ cls: "df-reader" });
    this.cal = this.scroll.createDiv({ cls: "df-cal" });
    this.canvas = this.scroll.createDiv({ cls: "df-canvas" });
    this.scroll.onscroll = () => this.queuePaint();
    this.measure = new ResizeObserver((entries) => this.measured(entries));
    this.register(() => this.measure?.disconnect());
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
    this.measure?.disconnect();
    this.frame && cancelAnimationFrame(this.frame);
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
    this.q = "";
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
    if (this.compact || this.p.opts.focus) {
      button(t, "\u968F\u673A\u56DE\u987E", () => this.randomDay(), "shuffle");
      button(t, "\u5386\u53F2\u4E0A\u7684\u4ECA\u5929", () => this.go(day()), "history");
    }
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
        menu.addItem(
          (it) => it.setTitle("\u7F16\u8F91\u65E5\u8BB0\u680F\u76EE").setIcon("list").onClick(() => this.p.configureSections())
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
      text: MONTHS[t.getMonth()] + " "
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
    for (const s of WEEKDAYS) grid.createEl("small", { text: s });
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
    if (this.q) button(el, this.q + " \xD7", () => this.go(d));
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
    this.years(memory, this.selected);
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
    const key2 = card.createDiv({ cls: "df-heat-key" });
    const short = (d) => d.slice(5).replace("-", ".");
    key2.createSpan({
      text: short(monday) + " \u2013 " + short(shift(monday, 6))
    });
    key2.createDiv({ cls: "df-spacer" });
    key2.createSpan({ text: "\u5C11" });
    for (let i = 1; i <= 5; i++)
      key2.createSpan().style.backgroundColor = "var(--heat" + i + ")";
    key2.createSpan({ text: "\u591A" });
  }
  imageFile(path, source) {
    if (!imagePath(path)) return null;
    const file = this.app.vault.getAbstractFileByPath(path) || this.app.metadataCache?.getFirstLinkpathDest(path, source);
    return file instanceof import_obsidian2.TFile && imagePath(file.path) ? file : null;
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
    head.createDiv({ cls: "df-spacer" });
    button(head, "\u6DFB\u52A0\u4ECA\u5929\u7684\u5F85\u529E", () => this.addTodo(), "plus");
    const limit = 5;
    let total = 0;
    const list = card.createDiv({ cls: "df-todo-list" });
    for (const d of this.dates) {
      const tasks = this.p.catalog.rows.get(d)?.todos;
      if (!tasks?.length) continue;
      const start = this.todoPage * limit - total;
      total += tasks.length;
      if (start >= tasks.length || start + limit <= 0) continue;
      for (const task of tasks.slice(Math.max(0, start), start + limit)) {
        const row = list.createDiv({ cls: "df-todo" });
        const check = row.createEl("input", {
          type: "checkbox",
          attr: { "aria-label": "\u5B8C\u6210 " + task.text }
        });
        check.onchange = async () => {
          check.disabled = true;
          try {
            if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u5F53\u5929\u7684\u7F16\u8F91");
            await this.p.finishTodo(d, task);
          } catch (e) {
            check.checked = false;
            check.disabled = false;
            new import_obsidian2.Notice(String(e));
          }
        };
        const title = task.text.replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/(\*\*|__|~~|\x60)(.+?)\1/g, "$2");
        const link2 = button(row, title, () => this.go(d), "", "df-todo-link");
        link2.title = d + " \xB7 " + task.text;
        link2.createEl("small", {
          text: d === today ? "\u4ECA\u5929" : d.slice(0, 4) === today.slice(0, 4) ? d.slice(5).replace("-", ".") : d.slice(2).replaceAll("-", ".")
        });
      }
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
    const i = sections.length - 1;
    const modal = new import_obsidian2.Modal(this.app);
    modal.setTitle("\u6DFB\u52A0\u5F85\u529E");
    const panel = modal.contentEl;
    panel.createEl("small", { text: d + " \xB7 " + label(sections[i]) });
    const input = panel.createEl("input", {
      type: "text",
      cls: "df-search",
      placeholder: "\u8981\u505A\u4EC0\u4E48\uFF1F"
    });
    const save = button(
      panel,
      "\u6DFB\u52A0\u5230\u4ECA\u5929",
      async () => {
        const text = input.value.trim();
        if (!text || save.disabled) return;
        save.disabled = input.disabled = true;
        try {
          if (this.active?.d === d) throw Error("\u8BF7\u5148\u4FDD\u5B58\u6216\u6536\u8D77\u4ECA\u5929\u7684\u7F16\u8F91");
          if (sections !== this.p.opts.sections || day() !== d)
            throw Error("\u65E5\u671F\u6216\u680F\u76EE\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00");
          const file = this.app.vault.getAbstractFileByPath(
            folder + "/" + d + ".md"
          );
          const base = file instanceof import_obsidian2.TFile ? await this.app.vault.read(file) : null;
          await this.p.write(d, i, "- [ ] " + text, folder, base);
          this.todoPage = 0;
          modal.close();
        } catch (e) {
          new import_obsidian2.Notice(String(e));
          save.disabled = input.disabled = false;
        }
      },
      "",
      "mod-cta"
    );
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        save.click();
      }
    };
    modal.open();
    input.focus();
  }
  randomDay() {
    const candidates = this.written.filter((k) => k !== this.selected);
    const d = candidates[Math.floor(Math.random() * candidates.length)] || this.written[0];
    if (d) this.go(d);
  }
  earlier(d) {
    return this.dates.filter((k) => k < d && k.slice(4) === d.slice(4));
  }
  text(d) {
    return this.p.catalog.rows.get(d)?.parts.filter(Boolean).join("\u3000") || "";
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
      await import_obsidian2.MarkdownRenderer.render(this.app, md, host, path, owner);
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
      if (!(file instanceof import_obsidian2.TFile)) return;
      this.closeHover();
      this.source = anchor;
      this.hoverTimer = window.setTimeout(async () => {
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
        const owner = this.hoverRender = new import_obsidian2.Component();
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
      }, 160);
    };
    anchor.onmouseenter = show;
    anchor.onfocus = show;
    anchor.onmouseleave = () => {
      if (this.source === anchor && !this.popup) this.closeHover();
    };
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
      this.attachPreview(
        b,
        () => this.app.vault.getAbstractFileByPath(
          this.p.catalog.paths.get(k)
        )
      );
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
    const folder = this.p.opts.folder, path = folder + "/" + d + ".md", draft = "daily-folio-section:" + path + ":" + (names[i] === void 0 ? "body" : "heading:" + label(names[i]));
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base = file instanceof import_obsidian2.TFile ? await this.app.vault.read(file) : null;
      if (!this.ready || config !== this.config || token !== this.pendingEdit || this.mode || !this.data.includes(d))
        return;
      const initial = base === null ? "" : editable(base, i, names)?.value || "";
      const legacy = "daily-folio-inline:" + path + ":" + i;
      const previous = this.app.loadLocalStorage(legacy);
      if (previous && previous.initial === initial && !this.app.loadLocalStorage(draft)) {
        this.app.saveLocalStorage(draft, previous);
        this.app.saveLocalStorage(legacy, null);
      }
      const saved = this.app.loadLocalStorage(draft);
      this.endEdit();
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
      const hint = el.createEl("small", {
        text: "\u2318 / Ctrl + Enter \u4FDD\u5B58 \xB7 Esc \u6536\u8D77\u5E76\u4FDD\u7559\u8349\u7A3F"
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
        const start = area.selectionStart, end = area.selectionEnd;
        area.readOnly = save.disabled = discard.disabled = upload.disabled = true;
        try {
          const attachment = await saveImage(this.app, path, image);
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
          new import_obsidian2.Notice(String(e));
        } finally {
          area.readOnly = save.disabled = discard.disabled = upload.disabled = false;
        }
      };
      const upload = button(
        head,
        "\u63D2\u5165\u56FE\u7247",
        filePicker(el, insert),
        "image-plus"
      );
      upload.disabled = !!conflict;
      pasteImages(area, insert);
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
      const remember = () => this.app.saveLocalStorage(
        draft,
        area.value === initial ? null : { initial, text: area.value }
      );
      area.oninput = remember;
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
  queuePaint() {
    if (this.frame || !this.ready) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  }
  rebuild() {
    this.columns = this.mode === 2 ? 2 : 1;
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
    this.data = this.q ? this.dates.filter(
      (d) => (d + " " + this.text(d)).toLowerCase().includes(this.q.toLowerCase())
    ) : Array.from(dates).filter((d) => !this.mode || d.startsWith(prefix)).sort().reverse();
    if (this.active && (this.mode || !this.data.includes(this.active.d) || this.active.config !== this.config))
      this.endEdit();
    this.bar();
    this.calendar();
    this.stats();
    this.size = this.mode === 1 ? 106 : this.mode === 2 ? 210 : this.compact ? 270 : 240;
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
      this.active.el.style.height = "400px";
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
        const owner = new import_obsidian2.Component();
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
            el.style.minHeight = "";
          }
        });
      }
      card.el.style.top = this.offsets[Math.floor(j / this.columns)] + "px";
      if (this.mode) card.el.style.height = this.size + "px";
      if (this.columns === 2) card.el.style.left = j % 2 ? "50%" : "0";
    }
  }
  chooseCover(d, base, cover) {
    const folder = this.p.opts.folder;
    const modal = new import_obsidian2.Modal(this.app);
    modal.setTitle(d + " \xB7 " + (cover ? "\u66F4\u6362\u5C01\u9762" : "\u9009\u62E9\u5C01\u9762"));
    const panel = modal.contentEl;
    const source = folder + "/" + d + ".md";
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
          if (closed || folder !== this.p.opts.folder) return;
          attachment = (await saveImage(this.app, source, blob)).path;
          if (closed) throw Error("\u5DF2\u5173\u95ED\u5C01\u9762\u9009\u62E9");
          path = attachment;
        }
        await this.p.setCover(d, folder, base, path);
        modal.close();
      } catch (e) {
        new import_obsidian2.Notice(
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
            new import_obsidian2.Notice("\u5C01\u9762\u5DF2\u590D\u5236");
          } catch (e) {
            new import_obsidian2.Notice(String(e));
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
    const raw = file instanceof import_obsidian2.TFile ? await this.app.vault.cachedRead(file) : "";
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
var defaults2 = {
  sections: defaults,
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
    this.opts = { ...defaults2 };
    this.status = "";
    this.pending = /* @__PURE__ */ new Map();
    this.busy = false;
    this.stopped = false;
    this.writing = /* @__PURE__ */ new Set();
  }
  async onload() {
    const saved = this.app.loadLocalStorage("daily-folio-settings");
    this.opts = {
      ...defaults2,
      ...saved
    };
    if (!checkFolder(this.opts.folder)) this.opts.folder = "daily";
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
      this.opts.folder,
      () => this.refresh(),
      this.opts.sections
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      if (!saved?.sections) {
        const recent = vault.getMarkdownFiles().filter((f) => key(f.path, this.opts.folder)).sort((a, b) => b.path.localeCompare(a.path)).slice(0, 3);
        const samples = recent.map(
          (f) => this.app.metadataCache?.getFileCache?.(f)?.headings?.filter((h) => h.level === 2).map((h) => h.heading) || []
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
      () => this.refresh(),
      this.opts.sections
    );
    void this.catalog.start();
  }
  configureSections() {
    const m = new import_obsidian3.Modal(this.app);
    m.setTitle("\u65E5\u8BB0\u680F\u76EE");
    m.contentEl.createEl("p", {
      text: "\u6BCF\u884C\u4E00\u4E2A\u4E8C\u7EA7\u6807\u9898\uFF0C\u652F\u6301\u666E\u901A\u6587\u5B57\u3001\u8868\u60C5\u548C [[\u53CC\u94FE]]\u3002\u53EF\u589E\u5220\u6216\u8C03\u6574\u987A\u5E8F\u3002\u4EC5\u5F71\u54CD\u8BC6\u522B\u548C\u65B0\u65E5\u8BB0\uFF0C\u4E0D\u6279\u91CF\u6539\u5199\u65E7\u6587\u4EF6\u3002"
    });
    const input = m.contentEl.createEl("textarea", { cls: "df-config" });
    input.value = this.opts.sections.join("\n");
    const save = m.contentEl.createEl("button", {
      text: "\u5E94\u7528\u680F\u76EE",
      cls: "mod-cta"
    });
    save.onclick = () => {
      try {
        const list = sectionsOf(input.value);
        this.opts.sections = list;
        this.save();
        this.reset();
        m.close();
      } catch (e) {
        new import_obsidian3.Notice(String(e));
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
    if (!path || !(file instanceof import_obsidian3.TFile) || !row?.todos.includes(todo))
      throw Error("\u5F85\u529E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const written = await vault.process(file, (raw) => {
        if (row !== this.catalog.rows.get(d) || file.path !== path)
          throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5");
        return completeTodo(raw, todo);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  draftCover(d) {
    return this.app.loadLocalStorage(
      "daily-folio-cover:" + this.opts.folder + "/" + d + ".md"
    ) || "";
  }
  async setCover(d, folder, base, image) {
    const v = this.app.vault;
    if (!valid(d) || folder !== this.opts.folder || !checkFolder(folder))
      throw Error("\u65E5\u8BB0\u76EE\u5F55\u6216\u65E5\u671F\u5DF2\u53D8\u5316");
    if (image && (!imagePath(image) || !(v.getAbstractFileByPath(image) instanceof import_obsidian3.TFile)))
      throw Error("\u627E\u4E0D\u5230\u5E93\u5185\u56FE\u7247");
    const path = folder + "/" + d + ".md";
    if (this.writing.has(path)) throw Error("\u6B63\u5728\u4FDD\u5B58");
    this.writing.add(path);
    try {
      const file = v.getAbstractFileByPath(path);
      if (!file && base === null) {
        this.app.saveLocalStorage("daily-folio-cover:" + path, image || null);
        this.refresh();
        return;
      }
      if (!(file instanceof import_obsidian3.TFile) || base === null)
        throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9");
      const written = await v.process(file, (raw) => {
        if (raw !== base) throw Error("\u65E5\u8BB0\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u5C01\u9762");
        return withCover(raw, image);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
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
          return written = replace ? replacePart(raw, i, text, this.opts.sections) : append(raw, i, text, this.opts.sections);
        });
      } else {
        if (f || base !== null) throw Error("\u6587\u4EF6\u72B6\u6001\u5DF2\u6539\u53D8\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u8349\u7A3F");
        let raw = builtinFor(this.opts.sections);
        if (this.opts.template) {
          const t = v.getAbstractFileByPath(this.opts.template);
          if (!(t instanceof import_obsidian3.TFile) || t.extension !== "md")
            throw Error("\u672A\u627E\u5230\u6A21\u677F");
          raw = await v.read(t);
        }
        written = append(template(raw, d), i, text, this.opts.sections);
        const cover = this.draftCover(d);
        if (cover) written = withCover(written, cover);
        if (!v.getAbstractFileByPath(folder)) await v.createFolder(folder);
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
    new import_obsidian3.Setting(c).setName("\u62FE\u65E5 \xB7 Daily Folio").setHeading();
    new import_obsidian3.Setting(c).setName("\u542F\u52A8\u65F6\u6253\u5F00\u62FE\u65E5").setDesc("\u53EA\u6253\u5F00\u89C6\u56FE\uFF0C\u4E0D\u521B\u5EFA\u6587\u4EF6").addToggle(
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
    new import_obsidian3.Setting(c).setName("\u65E5\u8BB0\u680F\u76EE").setDesc("\u7BA1\u7406\u6807\u9898\u3001\u987A\u5E8F\u4E0E\u65B0\u65E5\u8BB0\u6A21\u677F").addButton(
      (b) => b.setButtonText("\u7F16\u8F91\u680F\u76EE").onClick(() => p.configureSections())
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
    new import_obsidian3.Setting(c).setName("\u5199\u4F5C\u63D0\u793A").setDesc("\u4EC5\u5728\u5199\u4F5C\u65F6\u663E\u793A").addText(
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
            text: "\u4EC5\u63A8\u9001\u62FE\u65E5\u5199\u5165\u7684\u65E5\u671F\u6587\u4EF6\uFF0C\u5305\u542B\u5B8C\u6574\u6B63\u6587\u3002\u4E0D\u4F1A\u81EA\u52A8\u62C9\u53D6\u6216\u5408\u5E76\u3002"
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
