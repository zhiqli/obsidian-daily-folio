const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
require("fake-indexeddb/auto");
const bundle = fs.readFileSync(process.env.FOLIO_BUNDLE || "main.js", "utf8");
const noop = () => {};
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup() {
  const { window } = new JSDOM("<!doctype html><body></body>", {
    pretendToBeVisual: true,
  });
  global.window = window;
  const doc = window.document;
  const proto = window.HTMLElement.prototype;
  proto.createEl = function (tag, opt = {}) {
    const node = doc.createElement(tag);
    this.append(node);
    if (opt.text !== undefined) node.textContent = opt.text;
    if (opt.cls) node.className = opt.cls;
    if (opt.type !== undefined) node.type = opt.type;
    if (opt.value !== undefined) node.value = opt.value;
    if (opt.placeholder !== undefined) node.placeholder = opt.placeholder;
    for (const [key, value] of Object.entries(opt.attr || {}))
      node.setAttribute(key, value);
    return node;
  };
  proto.createDiv = function (opt) {
    return this.createEl("div", opt);
  };
  proto.createSpan = function (opt) {
    return this.createEl("span", opt);
  };
  proto.empty = function () {
    this.replaceChildren();
  };
  proto.addClass = function (name) {
    this.classList.add(name);
  };
  proto.toggleClass = function (name, value) {
    this.classList.toggle(name, value);
  };
  proto.setText = function (value) {
    this.textContent = value;
  };
  const notices = [];
  class Modal {
    modalEl = doc.createElement("aside");
    contentEl = this.modalEl.createDiv();
    setTitle(value) {
      this.modalEl.title = value;
    }
    open() {
      doc.body.append(this.modalEl);
    }
    close() {
      this.modalEl.remove();
      this.onClose?.();
    }
  }
  class Notice {
    constructor(message) {
      notices.push(message);
    }
  }
  const fake = {
    Modal,
    Notice,
    Platform: {},
    Plugin: class {},
    PluginSettingTab: class {},
    ItemView: class {},
    setIcon: noop,
  };
  const { DailyFolio, SyncUI, riskPaths } = new Function(
    "module",
    "require",
    bundle + "\nreturn {DailyFolio,SyncUI,riskPaths}",
  )({}, (name) => (name === "obsidian" ? fake : require(name)));
  return { window, doc, noticed: notices, DailyFolio, SyncUI, riskPaths };
}

for (const manualOnly of [true, false])
  test(
    "legacy risk has a backup entry and no version dialog " + manualOnly,
    () => {
      const { doc, SyncUI } = setup();
      const ui = new SyncUI({
        app: {},
        plugin: {},
        c: {},
        policy: {},
        paint: noop,
        risks: [{ path: "note.md", manualOnly, reason: "旧版冲突" }],
        state: { conflicts: new Map() },
        waiting: new Map(manualOnly ? [["note.md", "宿主不支持安全替换"]] : []),
        displayLabel: "待重新同步",
        pendingSummary: "待同步 1 项",
      });
      ui.panel();
      const panel = doc.querySelector("aside");
      assert.match(panel.textContent, /本机备份/);
      assert.match(
        panel.textContent,
        manualOnly ? /宿主不支持安全替换/ : /等待重新同步/,
      );
      assert(!panel.querySelector("select"));
      assert.doesNotMatch(panel.textContent, /选择版本|核对选择/);
      assert.equal(doc.querySelectorAll("aside").length, 1);
    },
  );
test("optional draft lookup, warns about backups and keeps old keys", async () => {
  const { window, doc, DailyFolio, SyncUI } = setup();
  const kv = new Map(),
    path = "2026-12-29.md",
    key = "daily-folio-section:" + path + ":heading:旧栏目",
    draft = { initial: "昨日🌙\n", text: "新稿，甲乙\n" };
  kv.set(key, structuredClone(draft));
  const pl = new DailyFolio();
  pl.app = {
    loadLocalStorage: (name) => structuredClone(kv.get(name)),
    saveLocalStorage: (name, value) => kv.set(name, structuredClone(value)),
  };
  pl.opts = { sections: ["新栏目"], aliases: [], nativeEditor: false };

  const ui = new SyncUI({
    app: pl.app,
    plugin: pl,
    c: {},
    policy: {},
  });
  ui.lookupDraft();
  const aside = doc.querySelector("aside");
  assert.match(aside.textContent, /未识别的草稿不会进入本机备份/);
  assert.match(aside.textContent, /无法自动保护对应文件/);
  assert.match(aside.textContent, /旧键仍保留在本地存储/);
  const inputs = aside.querySelectorAll('input[type="text"]');
  assert.equal(inputs.length, 2);
  inputs[0].value = path;
  inputs[1].value = "旧栏目";
  [...aside.querySelectorAll("button")]
    .find((button) => button.textContent === "查询并保留草稿")
    .click();
  await tick();
  assert.equal(aside.querySelector("textarea").value, draft.text);
  assert(kv.get("daily-folio-draft-keys:" + path).includes(key));
  assert(!aside.querySelector('input[type="checkbox"]'));
  assert.doesNotMatch(aside.textContent, /已核对|保持暂停/);
  assert(!kv.has("daily-folio-reviewed-headings"));
  assert.deepEqual(kv.get(key), draft);
  // Old keys stay recoverable by heading even if the path index is lost later.
  kv.delete("daily-folio-draft-keys:" + path);
  assert.equal(pl.findLegacyDraft(path, "旧栏目"), draft.text);
  assert(kv.get("daily-folio-draft-keys:" + path).includes(key));
});
