const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
require("fake-indexeddb/auto");
const bundle = fs.readFileSync(process.env.FOLIO_BUNDLE || "main.js", "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

async function boot(options = {}) {
  const {
    diskFiles = { "a.md": "old" },
    remoteFiles = diskFiles,
    baseFiles = diskFiles,
    mobile = false,
    automatic = false,
    mobileData = true,
  } = options;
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
  class Setting {
    constructor(el) {
      this.row = el.createDiv({ cls: "setting-item" });
    }
  }
  const disk = new Map(Object.entries(diskFiles));
  const cloud = new Map(Object.entries(remoteFiles));
  const mtimes = new Map();
  const writes = [];
  const kv = new Map();
  const events = {};
  const leaves = { markdown: [], "daily-folio": [] };
  const commands = new Map();
  const objects = new Map();
  const snapshots = [];
  let head = "head";
  class Vault {
    async process(file, transform) {
      const old = disk.get(file.path) ?? "";
      const next = transform(old);
      writes.push("process:" + file.path);
      disk.set(file.path, next);
      return next;
    }
  }
  const fake = {
    Vault,
    Plugin: class {},
    Modal,
    Notice,
    Setting,
    ItemView: class {},
    PluginSettingTab: class {},
    Platform: {
      isMobile: mobile,
      isDesktopApp: !mobile,
      isMacOS: false,
      isIosApp: false,
      isDesktop: !mobile,
    },
    setIcon: () => {},
  };
  const {
    DailyFolio,
    Folio,
    DeviceStore,
    SyncController,
    encode,
    decode,
    blobId,
    emptyState,
  } = new Function(
    "module",
    "require",
    bundle +
      "\nreturn {DailyFolio,Folio,DeviceStore,SyncController,encode,decode,blobId,emptyState,DailyFolio}",
  )({}, (name) => (name === "obsidian" ? fake : require(name)));
  const vault = new Vault();
  Object.assign(vault, {
    configDir: ".obsidian",
    on: (key, fn) => {
      events[key] = fn;
      return fn;
    },
    offref: () => {},
    getFileByPath: (path) => (disk.has(path) ? { path } : null),
    createBinary: async (path, bytes) => {
      writes.push("create:" + path);
      disk.set(path, decode(new Uint8Array(bytes)));
    },
    adapter: {
      exists: async (path) => disk.has(path),
      list: async (dir) =>
        dir
          ? { files: [], folders: [] }
          : { files: [...disk.keys()], folders: [] },
      stat: async (path) =>
        disk.has(path)
          ? {
              type: "file",
              mtime: mtimes.get(path) ?? 1,
              size: encode(disk.get(path)).length,
            }
          : null,
      readBinary: async (path) => encode(disk.get(path)).buffer,
      process: async () => {
        throw Error("adapter.process must not be used");
      },
      writeBinary: async () => {
        throw Error("adapter.writeBinary must not be used");
      },
      remove: async () => {
        throw Error("adapter.remove must not be used");
      },
    },
  });
  const workspace = {
    containerEl: doc.body,
    getLeavesOfType: (type) => leaves[type] ?? [],
    on: (key, fn) => {
      events["workspace:" + key] = fn;
      return fn;
    },
    offref: () => {},
  };
  const pl = new DailyFolio();
  pl.app = {
    vault,
    workspace,
    loadLocalStorage: (key) => structuredClone(kv.get(key)),
    saveLocalStorage: (key, value) => kv.set(key, structuredClone(value)),
    fileManager: {
      trashFile: async () => {
        throw Error("sync must not trash local files");
      },
    },
  };
  pl.opts = { sections: ["日记"], aliases: [], nativeEditor: true };
  pl.catalog = { source: { key: () => true } };
  pl.addCommand = (command) => commands.set(command.id, command.callback);
  pl.removeCommand = (id) => commands.delete(id);
  pl.addStatusBarItem = () => doc.createElement("div");
  const binding = crypto.randomUUID();
  const sync = (pl.sync = new SyncController(pl));
  const state = emptyState();
  state.initialized = true;
  for (const [path, text] of Object.entries(baseFiles))
    state.base.set(path, await blobId(encode(text)));
  const store = (sync.store = new DeviceStore(binding));
  await store.save(state);
  sync.state = state;
  Object.assign(sync.c, {
    enabled: true,
    automatic,
    confirmed: true,
    mobileData,
    binding,
    repo: "owner/notes",
    branch: "main",
  });
  sync.persist();
  const remote = {
    async snapshot() {
      const files = new Map();
      for (const [path, text] of cloud) {
        const bytes = encode(text);
        const id = await blobId(bytes);
        objects.set(id, bytes);
        files.set(path, id);
      }
      snapshots.push(new Set(files.keys()));
      return { head, files };
    },
    async verifyHead(value) {
      if (value !== head) throw Error("changed head");
    },
    async read(id) {
      return objects.get(id);
    },
    async publish(oldHead, changes, load, _message, validate) {
      const next = new Map();
      for (const [path, id] of changes)
        next.set(path, id ? decode(await load(path)) : null);
      await validate?.();
      assert.equal(oldHead, head);
      for (const [path, text] of next)
        if (text === null) cloud.delete(path);
        else cloud.set(path, text);
      head += "!";
      return head;
    },
  };
  sync.connection = async () => ({ safe: async () => {}, remote });
  sync.ready = true;
  sync.watch();
  const modify = (path, content) => {
    disk.set(path, content);
    mtimes.set(path, Date.now());
    events.modify({ path });
  };
  const touch = (path) => {
    mtimes.set(path, Date.now());
    events.modify({ path });
  };
  const setRemote = (path, content) => {
    if (content === null) cloud.delete(path);
    else cloud.set(path, content);
  };
  const wait = async (fn) => {
    for (let i = 0; i < 200; i++) {
      if (fn()) return;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.fail("waiting for " + sync.status + " " + notices.join(" | "));
  };
  const find = (text) =>
    [...doc.querySelectorAll("button")].find((b) => b.textContent === text);
  const click = async (text) => {
    const button = find(text);
    assert(button, "missing button " + text);
    button.click();
    await tick();
    await sync.running;
  };
  const cleanup = () => {
    sync.unload();
    window.close();
  };
  return {
    window,
    doc,
    pl,
    sync,
    disk,
    cloud,
    writes,
    kv,
    events,
    leaves,
    notices,
    snapshots,
    remote,
    state,
    encode,
    decode,
    blobId,
    Folio,
    modify,
    touch,
    setRemote,
    wait,
    find,
    click,
    commands,
    cleanup,
    binding,
  };
}

test("manual sync at 0s uploads safe local edits, applies remote updates and clears cooldown records", async (t) => {
  const h = await boot({
    diskFiles: { "a.md": "a0", "b.md": "b0", "c.md": "c0" },
    automatic: true,
  });
  t.after(h.cleanup);
  h.modify("a.md", "a-local");
  h.modify("b.md", "b-local");
  h.setRemote("c.md", "c-remote");
  h.touch("c.md");
  const baseA = h.state.base.get("a.md");
  const baseC = h.state.base.get("c.md");
  h.sync.trigger("timer");
  await h.sync.running;
  for (const path of ["a.md", "b.md", "c.md"])
    assert.equal(h.sync.waiting.get(path), "等待冷却");
  assert.equal(h.cloud.get("a.md"), "a0");
  assert.equal(h.disk.get("c.md"), "c0");
  assert.equal(h.state.base.get("a.md"), baseA);
  h.sync.trigger("manual");
  await h.sync.running;
  assert.equal(h.sync.waiting.size, 0);
  assert.equal(h.cloud.get("a.md"), "a-local");
  assert.equal(h.cloud.get("b.md"), "b-local");
  assert.equal(h.disk.get("c.md"), "c-remote");
  assert.equal(h.state.base.get("a.md"), await h.blobId(h.encode("a-local")));
  assert.equal(h.state.base.get("c.md"), await h.blobId(h.encode("c-remote")));
  assert.notEqual(h.state.base.get("a.md"), baseA);
  assert.notEqual(h.state.base.get("c.md"), baseC);
  assert.equal(h.sync.label, "已同步");
  assert.equal(h.sync.status, "已同步");
  assert.deepEqual(h.kv.get("daily-folio-edits"), []);
  // Residual wall/monotonic cooldown entries must not delay the next automatic run.
  // Set the adapter mtime back to an old value without emitting an edit event.
  const oldStat = h.pl.app.vault.adapter.stat;
  h.pl.app.vault.adapter.stat = async (path) =>
    path === "a.md"
      ? {
          type: "file",
          mtime: 1,
          size: h.encode(h.disk.get(path)).length,
        }
      : oldStat(path);
  h.setRemote("a.md", "a-remote-2");
  h.sync.trigger("timer");
  await h.sync.running;
  assert.equal(h.sync.waiting.size, 0);
  assert.equal(h.disk.get("a.md"), "a-remote-2");
  assert.equal(h.cloud.get("a.md"), "a-remote-2");
  assert.equal(h.sync.label, "已同步");
});

test("manual sync skips open, editing, unsaved and indexed draft files with visible reasons and no baseline advance", async (t) => {
  const h = await boot({
    diskFiles: {
      "open.md": "old",
      "edit.md": "old",
      "draft.md": "old",
      "unsaved.md": "old",
      "safe.md": "old",
    },
  });
  t.after(h.cleanup);
  const bases = new Map(h.state.base);
  h.leaves.markdown = [
    {
      view: {
        file: { path: "open.md" },
        editor: { getValue: () => "open.md-local" },
      },
    },
  ];
  const folioView = Object.assign(Object.create(h.Folio.prototype), {
    opening: new Set(),
    active: { d: "edit.md" },
    p: { path: (x) => x },
    containerEl: h.doc.body,
  });
  h.leaves["daily-folio"] = [{ view: folioView }];
  const draftKey = "daily-folio-section:draft.md:heading:旧栏目";
  h.kv.set(draftKey, { initial: "old", text: "draft.md-draft" });
  h.kv.set("daily-folio-draft-keys:draft.md", [draftKey]);
  h.pl.draftTitles.add("旧栏目");
  h.sync.failedDrafts.set("daily-folio-section:unsaved.md:heading:日记", {
    initial: "old",
    text: "unsaved",
    path: "unsaved.md",
  });
  for (const path of [
    "open.md",
    "edit.md",
    "draft.md",
    "unsaved.md",
    "safe.md",
  ])
    h.modify(path, path + "-local");
  h.sync.trigger("manual");
  await h.sync.running;
  for (const path of ["open.md", "edit.md", "draft.md", "unsaved.md"]) {
    assert.equal(h.sync.waiting.get(path), "文件已打开或有草稿");
    assert.equal(h.disk.get(path), path + "-local");
    assert.equal(h.cloud.get(path), "old");
    assert.equal(h.state.base.get(path), bases.get(path));
  }
  assert.equal(h.sync.waiting.has("safe.md"), false);
  assert.equal(h.cloud.get("safe.md"), "safe.md-local");
  assert.notEqual(h.state.base.get("safe.md"), bases.get("safe.md"));
  assert.match(h.sync.status, /^尚未同步 · 4 项 · /);
  assert.match(h.sync.status, /文件已打开或有草稿/);
  assert.notEqual(h.sync.label, "已同步");
  assert.match(h.sync.pendingSummary, /待同步 4 项$/);
  h.sync.ui.panel();
  const panel = h.doc.body.textContent;
  for (const path of ["open.md", "edit.md", "draft.md", "unsaved.md"])
    assert(panel.includes(path + " · 文件已打开或有草稿"));
  assert(
    panel.includes(
      "自动同步等待最近修改 5 分钟；手动同步立即同步所有可安全处理的本地改动，仍在编辑或有草稿的文件会跳过并提示原因。",
    ),
  );
  assert(!panel.includes("核对旧草稿"));
  assert(!h.kv.has("daily-folio-reviewed-headings"));
  h.sync.ui.dialog.close();
  // Closing/clearing the remaining protections lets the next manual run upload
  // all recently modified files immediately, without waiting five minutes.
  h.leaves.markdown = [];
  h.leaves["daily-folio"] = [];
  h.sync.failedDrafts.clear();
  h.kv.delete(draftKey);
  h.kv.delete("daily-folio-draft-keys:draft.md");
  h.pl.draftTitles.clear();
  h.sync.trigger("manual");
  await h.sync.running;
  assert.equal(h.sync.waiting.size, 0);
  for (const path of ["open.md", "edit.md", "draft.md", "unsaved.md"])
    assert.equal(h.cloud.get(path), path + "-local");
  assert.equal(h.sync.label, "已同步");
});

test("manual sync on mobile data requires permission for every task unless permanently enabled", async (t) => {
  const h = await boot({
    diskFiles: { "a.md": "old" },
    mobile: true,
    mobileData: false,
  });
  t.after(h.cleanup);
  h.window.navigator.connection = { type: "cellular" };
  h.modify("a.md", "a1");
  h.sync.trigger("manual");
  await tick();
  assert.equal(h.sync.status, "等待 Wi-Fi");
  assert.equal(h.snapshots.length, 0);
  assert.equal(h.sync.c.mobileData, false);
  assert(h.find("仅本次允许"));
  await h.click("仅本次允许");
  assert.equal(h.snapshots.length, 1);
  assert.equal(h.cloud.get("a.md"), "a1");
  assert.equal(h.sync.c.mobileData, false);
  assert.equal(h.sync.label, "已同步");
  h.modify("a.md", "a2");
  h.sync.trigger("manual");
  await tick();
  assert.equal(h.sync.status, "等待 Wi-Fi");
  assert.equal(h.snapshots.length, 1);
  assert(h.find("仅本次允许"));
  assert(h.find("始终允许移动网络同步"));
  await h.click("始终允许移动网络同步");
  assert.equal(h.snapshots.length, 2);
  assert.equal(h.cloud.get("a.md"), "a2");
  assert.equal(h.sync.c.mobileData, true);
  assert.equal(h.kv.get("daily-folio-sync").mobileData, true);
  assert.equal(h.sync.label, "已同步");
});
