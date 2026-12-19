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
const notices = [];
const fake = {
  Notice: class {
    constructor(message) {
      notices.push(message);
    }
  },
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
  const previousDay = "daily/2026-12-18.md";
  files.set(
    previousDay,
    files.get(previousDay) +
      "\n- [ ] 整理 [[笔记|读书笔记]]\n- [ ] 取快递\n- [ ] 确认酒店预订\n- [x] 已完成",
  );
  const bytes = new Map();
  const image = new TFile("photos/test.jpg");
  const vault = {
    getFiles: () => [
      image,
      ...Array.from(bytes.keys(), (path) => new TFile(path)),
    ],
    createBinary: async (path, data) => {
      assert(!bytes.has(path));
      bytes.set(path, data);
      return new TFile(path);
    },
    readBinary: async (f) => bytes.get(f.path),
    getResourcePath: (f) => "app://local/" + f.path,
    on() {},
    getMarkdownFiles: () => [...files.keys()].map((k) => new TFile(k)),
    getAbstractFileByPath: (k) =>
      k === image.path
        ? image
        : files.has(k) || bytes.has(k)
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
    fileManager: {
      getAvailablePathForAttachment: async (filename, source) => {
        assert.equal(source, "daily/2026-12-19.md");
        return "images/" + bytes.size + "-" + filename;
      },
      generateMarkdownLink: (file, source) => "[[" + file.path + "]]",
    },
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
      .title.includes("2026-12-19 · Sat"),
  );
  assert(c.querySelector(".df-heat").textContent.includes("Dec"));
  assert.equal(c.querySelector(".df-heat-week").textContent, "12.14 – 12.20");
  assert(!c.querySelector(".df-heat-key"));
  assert(!c.querySelector('.df-cal [aria-label="今天"]'));
  assert(
    c.querySelector('.df-toolbar [aria-label="今天"] + [aria-label="搜索"]'),
  );
  assert(!c.querySelector(".df-album"));
  assert(c.querySelector(".df-month-title").textContent.startsWith("Dec"));
  assert.equal(c.querySelector(".df-month small").textContent, "Mon");
  assert(c.querySelector(".df-heat").textContent.includes("Wed"));
  assert(
    !c.querySelector(
      '.df-entry [aria-label="那年今日"],.df-entry [aria-label="在新标签页打开原文"]',
    ),
  );
  assert.equal(c.querySelectorAll(".df-todo").length, 3);
  assert.equal(
    c.querySelector(".df-todo-link span").textContent,
    "整理 读书笔记",
  );
  assert(c.querySelector(".df-todo-link").textContent.includes("12.18"));
  const taskDays = ["2026-11-19", "2026-11-20", "2026-12-20"];
  for (const d of taskDays) {
    const path = "daily/" + d + ".md";
    files.set(path, "- [ ] task " + d);
    p.catalog.change(path);
  }
  await new Promise((r) => setTimeout(r, 10));
  v.go("2026-11-19", 1);
  const todoText = () => c.querySelector(".df-todos").textContent;
  assert.equal(c.querySelector(".df-todos .df-head small").textContent, "4");
  assert(!todoText().includes("task 2026-11-19"));
  assert(todoText().includes("task 2026-11-20"));
  assert(!todoText().includes("task 2026-12-20"));
  c.querySelector('.df-toolbar [aria-label="今天"]').click();
  assert.equal(v.selected, "2026-12-19");
  assert(c.querySelector(".df-mode0 .df-write"));
  t.mock.timers.setTime(new Date(2026, 11, 20, 0, 1).getTime());
  v.update();
  assert(!todoText().includes("task 2026-11-20"));
  assert(todoText().includes("task 2026-12-20"));
  t.mock.timers.setTime(new Date(2026, 11, 19, 12).getTime());
  for (const d of taskDays) {
    const path = "daily/" + d + ".md";
    assert.equal(files.get(path), "- [ ] task " + d);
    if (d === "2026-12-20") files.delete(path);
    else files.set(path, "## 记录");
    p.catalog.change(path, !files.has(path));
  }
  await new Promise((r) => setTimeout(r, 10));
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
  c.querySelector('[data-date="2026-12-19"] [aria-label="添加封面"]').click();
  window.document.querySelector(".df-picker button").click();
  await new Promise((r) => setTimeout(r, 10));
  v.update();
  assert.equal(files.size, 120);
  assert.equal(p.draftCover("2026-12-19"), image.path);
  assert(c.querySelector(".df-mode0 .df-cover"));
  assert(!c.querySelector(".df-album"));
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
  c.querySelector(".df-todo-link").click();
  assert.equal(v.selected, "2026-12-18");
  v.go("2026-12-19");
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
  const wait = () => new Promise((r) => setTimeout(r, 10));
  v.update();
  const original = files.get(previousDay);
  c.querySelector(".df-todo input").click();
  await wait();
  v.update();
  assert.equal(files.get(previousDay), original.replace("[ ]", "[x]"));
  assert.equal(c.querySelectorAll(".df-todo").length, 2);
  c.querySelector('[aria-label="添加今天的待办"]').click();
  window.document.querySelector(".df-search").value = "复习笔记";
  window.document.querySelector('[aria-label="添加到今天"]').click();
  await wait();
  v.update();
  assert(files.get(path).includes("- [ ] 复习笔记"));
  assert.equal(c.querySelector(".df-todo-link span").textContent, "复习笔记");
  const stale = p.catalog.rows.get("2026-12-19").todos[0];
  const before = files.get(path);
  files.set(path, before.replace("复习笔记", "整理笔记"));
  await assert.rejects(p.finishTodo("2026-12-19", stale));
  assert(files.get(path).includes("- [ ] 整理笔记"));
  files.set(path, before);
  const extra = "daily/2026-12-15.md";
  files.set(extra, "- [ ] 1\n- [ ] 2\n- [ ] 3\n- [ ] 4\n");
  p.catalog.change(extra);
  await wait();
  v.update();
  assert.equal(c.querySelectorAll(".df-todo").length, 5);
  c.querySelector('[aria-label="下一页待办"]').click();
  assert.equal(c.querySelectorAll(".df-todo").length, 2);
  c.querySelector('[aria-label="上一页待办"]').click();

  const png = new File(
    [
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      ),
    ],
    "pic.png",
    { type: "image/png" },
  );
  const paste = (target, files) => {
    const e = new window.Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(e, "clipboardData", { value: { files } });
    target.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const doc = window.document;
  c.querySelector('[data-date="2026-12-19"] [aria-label="添加封面"]').click();
  const choose = doc.querySelector('input[type="file"]');
  Object.defineProperty(choose, "files", { value: [png] });
  choose.onchange();
  await wait();
  v.update();
  await wait();
  assert.equal(bytes.size, 1, JSON.stringify(notices));
  assert(files.get(path).includes('folio-cover: "[[images/0-'));
  assert(c.querySelector(".df-cover"));
  c.querySelector('[aria-label="更换或移除封面"]').click();
  assert(!paste(doc.querySelector(".df-search"), []));
  assert(paste(doc.querySelector(".df-search"), [png]));
  await wait();
  v.update();
  await wait();
  assert(files.get(path).includes('folio-cover: "[[images/1-'));
  let copied;
  window.ClipboardItem = class {
    constructor(data) {
      this.data = data;
    }
  };
  Object.defineProperty(window.navigator, "clipboard", {
    value: {
      write: async (items) => {
        copied = await items[0].data["image/png"];
      },
      read: async () => [{ types: ["image/png"], getType: async () => png }],
    },
  });
  c.querySelector('[aria-label="更换或移除封面"]').click();
  doc.querySelector('[aria-label="复制图片"]').click();
  await wait();
  assert.equal(copied.size, png.size);
  assert.deepEqual(notices, ["封面已复制"]);
  doc.querySelector('[aria-label="粘贴图片"]').click();
  await wait();
  v.update();
  await wait();
  assert(files.get(path).includes('folio-cover: "[[images/2-'));
  c.querySelector('.df-body[data-source="daily/2026-12-19.md"]').click();
  await wait();
  const editor = c.querySelector("textarea");
  assert(paste(editor, [png]));
  await wait();
  assert(editor.value.includes("![[images/3-"));
  c.querySelector(".df-edit .active").click();
  await wait();
  assert(files.get(path).includes("![[images/3-"));
  assert.equal(files.size, 121);
  assert.equal(bytes.size, 4);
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
