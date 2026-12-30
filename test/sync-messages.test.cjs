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
  const {
    DailyFolio,
    SyncUI,
    riskPaths,
  } = new Function(
    "module",
    "require",
    bundle + "\nreturn {DailyFolio,SyncUI,riskPaths}",
  )({}, (name) => (name === "obsidian" ? fake : require(name)));
  return { window, doc, noticed: notices, DailyFolio, SyncUI, riskPaths };
}

test("manual-only review dialog only offers and confirms the local choice", async () => {
  const { doc, SyncUI } = setup();
  const ui = new SyncUI({
    app: {},
    plugin: {},
    c: {},
    policy: {},
    paint: noop,
  });
  const pending = ui.reviewRisks([
    {
      path: "note.md",
      local: "aaaaaaaa",
      remote: null,
      reason: "远端已删除或不存在",
      manualOnly: true,
    },
  ]);
  const aside = doc.querySelector("aside");
  const select = aside.querySelector("select");
  assert.deepEqual(
    [...select.options].map((option) => option.value),
    ["", "local"],
  );
  assert.match(aside.textContent, /仅可保留本地/);
  select.value = "local";
  [...aside.querySelectorAll("button")]
    .find((button) => button.textContent === "核对选择")
    .click();
  await tick();
  assert.equal(
    [...aside.querySelectorAll("button")].some((button) =>
      button.textContent.includes("确认执行所选覆盖与删除"),
    ),
    false,
  );
  const confirm = [...aside.querySelectorAll("button")].find(
    (button) => button.textContent === "确认保留本地版本",
  );
  assert(confirm);
  confirm.click();
  assert.equal((await pending).get("note.md"), "local");
  assert(!doc.querySelector("aside"));
});

test("normal review dialog keeps the overwrite and delete confirmation", async () => {
  const { doc, SyncUI } = setup();
  const ui = new SyncUI({
    app: {},
    plugin: {},
    c: {},
    policy: {},
    paint: noop,
  });
  const pending = ui.reviewRisks([
    {
      path: "note.md",
      local: "aaaaaaaa",
      remote: "bbbbbbbb",
      reason: "双方均已修改",
      manualOnly: false,
    },
  ]);
  const aside = doc.querySelector("aside");
  const select = aside.querySelector("select");
  assert.deepEqual(
    [...select.options].map((option) => option.value),
    ["", "local", "remote"],
  );
  select.value = "remote";
  [...aside.querySelectorAll("button")]
    .find((button) => button.textContent === "核对选择")
    .click();
  await tick();
  [...aside.querySelectorAll("button")]
    .find((button) => button.textContent === "确认执行所选覆盖与删除")
    .click();
  assert.equal((await pending).get("note.md"), "remote");
});

test("legacy draft review requires acknowledgement, warns about backups and keeps old keys", async () => {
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
  assert.equal(pl.needsDraftReview, true);
  let painted = 0;
  const ui = new SyncUI({
    app: pl.app,
    plugin: pl,
    c: {},
    policy: {},
    paint: () => painted++,
  });
  ui.draftReview();
  const aside = doc.querySelector("aside");
  assert.match(aside.textContent, /未查询的旧草稿不会进入本机备份/);
  assert.match(aside.textContent, /确认核对后不再自动保护/);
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
  assert(
    kv.get("daily-folio-draft-keys:" + path).includes(key),
  );
  const confirm = [...aside.querySelectorAll("button")].find(
    (button) => button.textContent === "我已核对本库所有旧栏目及草稿",
  );
  assert(confirm);
  assert.equal(confirm.disabled, true);
  confirm.click();
  assert.equal(pl.needsDraftReview, true);
  const ack = aside.querySelector('input[type="checkbox"]');
  assert(ack);
  ack.checked = true;
  ack.dispatchEvent(new window.Event("change"));
  assert.equal(confirm.disabled, false);
  confirm.click();
  await tick();
  assert.equal(pl.needsDraftReview, false);
  assert.equal(kv.get("daily-folio-reviewed-headings"), true);
  assert.deepEqual(kv.get(key), draft);
  assert(painted > 0);
  assert(!doc.querySelector("aside"));
  // Old keys stay recoverable by heading even if the path index is lost later.
  kv.delete("daily-folio-draft-keys:" + path);
  assert.equal(pl.findLegacyDraft(path, "旧栏目"), draft.text);
  assert(kv.get("daily-folio-draft-keys:" + path).includes(key));
});
