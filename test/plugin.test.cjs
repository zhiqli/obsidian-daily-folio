const { test } = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const fs = require("node:fs");
const { window } = new JSDOM('<body><div class="view-content"></div></body>', {
  pretendToBeVisual: true,
});
global.window = window;
global.ResizeObserver = class {
  observe() {}
};
global.cancelAnimationFrame = () => {};
const el = window.HTMLElement.prototype;
el.createEl = function (tag, o = {}) {
  const x = window.document.createElement(tag);
  x.textContent = o.text || "";
  x.className = o.cls || "";
  for (const [k, v] of Object.entries(o.attr || {})) x.setAttribute(k, v);
  if (o.type) x.type = o.type;
  if (o.value) x.value = o.value;
  this.append(x);
  return x;
};
el.createSpan = function (o) {
  return this.createEl("span", o);
};
el.createDiv = function (o) {
  return this.createEl("div", o);
};
el.addClass = function (s) {
  this.classList.add(s);
};
el.toggleClass = function (s, b) {
  this.classList.toggle(s, b);
};
el.empty = function () {
  this.replaceChildren();
};
class TFile {
  constructor(path) {
    this.path = path;
    this.stat = { mtime: 1, size: 50, ctime: 1 };
  }
}
class Plugin {
  registerView(k, fn) {
    this.factory = fn;
  }
  registerEvent() {}
  registerInterval() {}
  addCommand() {}
  addRibbonIcon() {}
  addSettingTab() {}
}
class ItemView {
  constructor(leaf) {
    this.app = leaf.app;
    this.contentEl = window.document.querySelector("div");
  }
  register() {}
}
el.scrollIntoView = () => {};
const fake = {
  Component: class {
    load() {}
    unload() {}
  },
  MarkdownRenderer: {
    render(app, md, host, path) {
      host.textContent = md;
      host.dataset.source = path;
    },
  },

  Plugin,
  TFile,
  ItemView,
  PluginSettingTab: class {},
  Modal: class {},
  Platform: {},
  setIcon: (el, n) => (el.textContent = n),
};
const exportsObj = {};
new Function("module", "require", fs.readFileSync("main.js", "utf8"))(
  exportsObj,
  (k) => (k === "obsidian" ? fake : require(k)),
);
test("compiled plugin loads, browses, detects stale writes and saves into Markdown", async () => {
  const p = new exportsObj.exports.default();
  const files = new Map(),
    store = new Map();
  for (let i = 0; i < 120; i++) {
    const path =
      "daily/" +
      new Date(Date.UTC(2026, 11, 18 - i)).toISOString().slice(0, 10) +
      ".md";
    files.set(path, "## 📝 [[每日碎碎念]]\nA paragraph <script>test</script>");
  }
  const vault = {
    on() {},
    getMarkdownFiles: () => [...files.keys()].map((k) => new TFile(k)),
    getAbstractFileByPath: (k) =>
      files.has(k) ? new TFile(k) : k === "daily" ? {} : null,
    read: (f) => files.get(f.path),
    cachedRead: (f) => files.get(f.path),
    create: async (k, v) => {
      assert(!files.has(k));
      files.set(k, v);
    },
    process: async (f, fn) => files.set(f.path, fn(files.get(f.path))),
  };
  p.app = {
    vault,
    workspace: {
      onLayoutReady(fn) {
        fn();
      },
      getLeavesOfType: () => [],
    },
    loadLocalStorage: (k) => store.get(k),
    saveLocalStorage: (k, v) => store.set(k, v),
  };
  await p.onload();
  const v = p.factory({ app: p.app });
  await v.onOpen();
  for (let i = 0; i < 50 && p.catalog.rows.size < 120; i++)
    await new Promise((r) => setTimeout(r, 10));
  assert.equal(p.catalog.rows.size, 120);
  v.go("2026-12-19");
  const c = v.contentEl;
  assert.equal(files.size, 120);
  assert.equal(c.querySelectorAll("script").length, 0);
  assert(c.querySelectorAll(".df-entry").length < 12);
  assert.equal(c.querySelectorAll(".df-month button").length, 31);
  if (process.env.FOLIO_HTML)
    fs.writeFileSync(
      process.env.FOLIO_HTML,
      "<style>body{margin:0;font-family:sans-serif}.view-content{height:100vh}button{display:inline-flex;justify-content:center;align-items:center}" +
        fs.readFileSync("styles.css", "utf8") +
        "</style>" +
        c.outerHTML,
    );
  v.go("2026-12-18", 1);
  assert(c.querySelector(".df-mode1"));
  v.go("2026-12-18", 2);
  assert(c.querySelector(".df-mode2"));
  await p.write("2026-12-19", 1, "test", "daily", null);
  assert.equal(files.size, 121);
  const path = "daily/2026-12-19.md",
    raw = files.get(path);
  assert(raw.includes("test"));
  await assert.rejects(p.write("2026-12-19", 1, "duplicate", "daily", null));
  assert.equal(files.get(path), raw);
  await p.write("2026-12-19", 0, "new", "daily", raw);
  assert(files.get(path).includes("new") && files.get(path).includes("test"));
  v.go("2026-12-19");
  await new Promise((r) => setTimeout(r, 20));
  const body = c.querySelector('.df-body[data-source="daily/2026-12-19.md"]');
  assert(body);
  assert(!c.textContent.includes("记一笔"));
  body.click();
  await new Promise((r) => setTimeout(r, 10));
  const area = c.querySelector("textarea");
  assert.equal(area.value, "new");
  area.value = "**edited**";
  area.oninput();
  v.update();
  assert.equal(c.querySelector("textarea"), area);
  c.querySelector(".df-edit .active").click();
  await new Promise((r) => setTimeout(r, 20));
  assert(
    files.get(path).includes("**edited**") && !files.get(path).includes("new"),
  );
  assert(!c.querySelector("textarea"));
  for (const year of [2024, 2025]) {
    const k = year + "-12-19";
    const pth = "daily/" + k + ".md";
    files.set(pth, "Long ".repeat(400));
    p.catalog.paths.set(k, pth);
  }
  v.update();
  const history = c.querySelectorAll(".df-year");
  assert.equal(history.length, 2);
  history[0].onmouseenter();
  await new Promise((r) => setTimeout(r, 200));
  assert(window.document.querySelector(".df-hover").textContent.length > 1900);
  await v.onClose();
  assert(!window.document.querySelector(".df-hover"));
  p.onunload();
  window.close();
});
