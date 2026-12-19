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
  disconnect() {}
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
    this.name = path.split("/").at(-1);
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
  Modal: class {
    contentEl = window.document.createElement("div");
    setTitle() {}
    open() {
      window.document.body.append(this.contentEl);
    }
    close() {
      this.contentEl.remove();
    }
  },
  Platform: {},
  setIcon: (el, n) => (el.textContent = n),
};
const exportsObj = {};
new Function("module", "require", fs.readFileSync("main.js", "utf8"))(
  exportsObj,
  (k) => (k === "obsidian" ? fake : require(k)),
);
test("compiled plugin loads, browses, detects stale writes and saves into Markdown", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2026, 11, 19, 12).getTime(),
  });
  const p = new exportsObj.exports.default();
  const files = new Map(),
    store = new Map();
  for (let i = 0; i < 120; i++) {
    const path =
      "daily/" +
      new Date(Date.UTC(2026, 11, 18 - i)).toISOString().slice(0, 10) +
      ".md";
    files.set(path, "## 📝 [[随想]]\nA paragraph <script>test</script>");
  }
  const image = new TFile("photos/test.jpg");
  const vault = {
    getFiles: () => [image],
    getResourcePath: (f) => "app://local/" + f.path,
    on() {},
    getMarkdownFiles: () => [...files.keys()].map((k) => new TFile(k)),
    getAbstractFileByPath: (k) =>
      k === image.path
        ? image
        : files.has(k)
          ? new TFile(k)
          : k === "daily"
            ? {}
            : null,
    read: (f) => files.get(f.path),
    cachedRead: (f) => files.get(f.path),
    create: async (k, v) => {
      assert(!files.has(k));
      files.set(k, v);
    },
    process: async (f, fn) => {
      const written = fn(files.get(f.path));
      files.set(f.path, written);
      return written;
    },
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
  assert(!c.textContent.includes("记录足迹"));
  assert.equal(c.querySelectorAll(".df-heat button").length, 140);
  assert.ok(
    c
      .querySelector('.df-heat [aria-current="date"]')
      .title.includes("2026-12-19 · 周六"),
  );
  assert(c.querySelector(".df-heat").textContent.includes("12月"));
  assert(c.querySelector(".df-heat-key").textContent.includes("12.14 – 12.20"));
  assert(!c.querySelector(".df-album"));
  for (const mode of [0, 1, 2]) {
    v.go("2026-12-19", mode);
    c.querySelector(".df-write").click();
    assert(c.querySelector("textarea"));
    c.querySelector("textarea").onkeydown({
      key: "Escape",
      stopPropagation() {},
    });
    assert.equal(files.size, 120);
  }
  c.querySelector(".df-write").click();
  const late = c.querySelector("textarea");
  late.value = "test";
  late.oninput();
  t.mock.timers.setTime(new Date(2026, 11, 20, 0, 1).getTime());
  v.update();
  assert.equal(v.selected, "2026-12-20");
  assert.equal(c.querySelector("textarea"), late);
  assert(c.querySelector('[data-date="2026-12-20"] .df-write'));
  assert.equal(files.size, 120);
  late.onkeydown({ key: "Escape", stopPropagation() {} });
  t.mock.timers.setTime(new Date(2026, 11, 19, 12).getTime());
  v.update();
  if (process.env.FOLIO_HTML)
    fs.writeFileSync(
      process.env.FOLIO_HTML,
      "<style>body{margin:0;font-family:sans-serif}.view-content{height:100vh}button{display:inline-flex;justify-content:center;align-items:center}" +
        fs.readFileSync("styles.css", "utf8") +
        "</style>" +
        c.outerHTML,
    );
  c.querySelector('[aria-label="添加封面"]').click();
  window.document.querySelector(".df-picker button").click();
  await new Promise((r) => setTimeout(r, 10));
  v.update();
  assert.equal(files.size, 120);
  assert.equal(p.draftCover("2026-12-19"), image.path);
  assert(c.querySelector(".df-mode0 .df-cover"));
  assert(c.querySelector(".df-album .df-thumb"));
  v.go("2026-12-18", 1);
  await new Promise((r) => setTimeout(r, 10));
  assert.match(
    c.querySelector(".df-mode1 .df-excerpt").textContent,
    /^A paragraph/,
  );
  assert(
    !c.querySelector(".df-mode1 .df-excerpt").textContent.includes("随想"),
  );
  assert.equal(
    c.querySelector('.df-mode1[data-date="2026-12-18"] .df-date strong')
      .textContent,
    "18",
  );
  v.go("2026-12-18", 2);
  assert(c.querySelector(".df-mode2"));
  c.querySelector(".df-write").click();
  assert.equal(c.querySelector("textarea").value, "test");
  c.querySelector(".df-edit .active").click();
  await new Promise((r) => setTimeout(r, 20));
  v.go("2026-12-28");
  assert(c.querySelector(".df-album").textContent.includes("最近照片"));
  c.querySelector(".df-photos button").click();
  assert.equal(v.selected, "2026-12-19");
  assert.equal(files.size, 121);
  const path = "daily/2026-12-19.md",
    raw = files.get(path);
  assert(raw.includes("test"));
  assert(raw.includes('folio-cover: "[[photos/test.jpg]]"'));
  assert.equal(p.draftCover("2026-12-19"), "");
  await assert.rejects(p.write("2026-12-19", 1, "duplicate", "daily", null));
  assert.equal(files.get(path), raw);
  await p.write("2026-12-19", 0, "new", "daily", raw);
  assert(files.get(path).includes("new") && files.get(path).includes("test"));
  await assert.rejects(p.setCover("2026-12-19", "daily", raw, ""));
  assert(files.get(path).includes("folio-cover"));
  await p.setCover("2026-12-19", "daily", files.get(path), "");
  assert(!files.get(path).includes("folio-cover"));
  assert(files.get(path).includes("new"));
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
  history[0].onmouseleave();
  await new Promise((r) => setTimeout(r, 300));
  assert(window.document.querySelector(".df-hover"));
  window.document.body.dispatchEvent(
    new window.Event("pointerdown", { bubbles: true }),
  );
  assert(!window.document.querySelector(".df-hover"));
  const wiki = c.createEl("a", { cls: "internal-link" });
  wiki.dataset.href = "Other";
  p.app.metadataCache = {
    getFirstLinkpathDest: (dest, source) =>
      dest === "Other" ? new TFile("daily/2024-12-19.md") : null,
  };
  const md = fake.MarkdownRenderer.render;
  fake.MarkdownRenderer.render = (_a, _m, h) => h.append(wiki);
  const host = c.createDiv();
  await v.markdown(host, "[[Other]]", "daily/2026-12-19.md", {});
  fake.MarkdownRenderer.render = md;
  wiki.onmouseenter();
  await new Promise((r) => setTimeout(r, 200));
  assert(
    window.document.querySelector(".df-hover-body").textContent.length > 1900,
  );
  assert(!c.textContent.includes("月度片段"));
  for (let i = 0; i < 15; i++) {
    const prev = v.selected;
    c.querySelector(".df-random").click();
    assert.notEqual(prev, v.selected);
  }
  c.querySelector(".df-today").click();
  assert.equal(v.selected, v.lastDay);
  const reader = c.querySelector(".df-reader");
  Object.defineProperty(reader, "clientHeight", { value: 800 });
  for (const [j, d] of v.data.entries())
    v.cells.set(d, j % 5 === 0 ? 1700 : 150);
  v.rebuild();
  for (const fraction of [0, 1, 0.1, 0.82, 0.15, 1, 0.6, 0.3, 0.99, 0]) {
    reader.scrollTop = Math.floor(fraction * v.offsets.at(-1));
    v.paint();
    const cards = Array.from(c.querySelectorAll(".df-entry"));
    assert(cards.length > 0 && cards.length < 16);
    assert(
      cards.some((el) => {
        const i = v.data.indexOf(el.dataset.date);
        return (
          v.offsets[i] <= reader.scrollTop &&
          v.offsets[i + 1] >= reader.scrollTop
        );
      }),
    );
    assert(cards.every((el) => !el.style.height));
  }
  await v.onClose();
  assert(!window.document.querySelector(".df-hover"));
  p.onunload();
  window.close();
});
