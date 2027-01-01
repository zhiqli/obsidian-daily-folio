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
  let head = options.head ?? "head";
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
    setIcon: (el, name) => {
      el.dataset.icon = name;
    },
  };
  const {
    DailyFolio,
    createGit,
    GitHub,
    Paused,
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
      "\nreturn {createGit,Paused,GitHub,DailyFolio,Folio,DeviceStore,SyncController,encode,decode,blobId,emptyState,DailyFolio}",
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
  for (const [path, text] of Object.entries(baseFiles)) {
    const id = await blobId(encode(text));
    state.base.set(path, id);
    objects.set(id, encode(text));
  }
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
  if (options.clock) {
    sync.c.minutes = options.clock.minutes;
    window.setInterval = (callback, delay) => {
      Object.assign(options.clock, { callback, delay });
      return 1;
    };
  }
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
    Paused,
    SyncController,
    GitHub,
    createGit,
    sync,
    disk,
    mtimes,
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
    assert.equal(
      h.sync.waiting.get(path),
      {
        "open.md": "无法确认 Markdown 输入状态",
        "edit.md": "无法确认拾日编辑状态",
        "draft.md": "有本机草稿",
        "unsaved.md": "有未保存草稿",
      }[path],
    );
    assert.equal(h.disk.get(path), path + "-local");
    assert.equal(h.cloud.get(path), "old");
    assert.equal(h.state.base.get(path), bases.get(path));
  }
  assert.equal(h.sync.waiting.has("safe.md"), false);
  assert.equal(h.cloud.get("safe.md"), "safe.md-local");
  assert.notEqual(h.state.base.get("safe.md"), bases.get("safe.md"));
  assert.match(h.sync.status, /^尚未同步 · 4 项 · /);
  assert.match(h.sync.status, /有本机草稿/);
  assert.notEqual(h.sync.label, "已同步");
  assert.match(h.sync.pendingSummary, /待同步 4 项$/);
  h.sync.ui.panel();
  const panel = h.doc.body.textContent;
  for (const path of ["open.md", "edit.md", "draft.md", "unsaved.md"])
    assert(panel.includes(path + " · " + h.sync.waiting.get(path)));
  assert(
    panel.includes(
      "自动同步保护打开的文件，最近修改后等待 5 分钟。手动同步可立即上传已保存且与磁盘一致的打开笔记。输入、组词、保存中、有草稿或无法核实的文件会跳过并提示原因。远端改动仍需关闭编辑器后核对。",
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

for (const size of [2022, 2023, 3232])
  test("mixed vault with placeholder leaves: " + size, async (t) => {
    const paths = [
      ".gitignore",
      "a.jpg",
      "b.py",
      "c.html",
      ".obsidian/hotkeys.json",
      "open.md",
      "draft.md",
      "old.md",
      "opening.md",
    ];
    while (paths.length < size) paths.push("note" + paths.length + ".md");
    const h = await boot({
      diskFiles: Object.fromEntries(paths.map((p) => [p, "# sample"])),
      remoteFiles: {},
      baseFiles: {},
    });
    t.after(h.cleanup);
    const leaf = (view) => ({ view: { containerEl: h.doc.body, ...view } });
    h.leaves.markdown = [
      leaf({ file: null }),
      leaf({ file: { path: "open.md" } }),
    ];
    h.leaves["daily-folio"] = [
      leaf({}),
      { ...leaf({}), isDeferred: true },
      leaf({ protects: (p) => p === "old.md" }),
    ];
    h.kv.set("daily-folio-draft-keys:draft.md", ["legacy"]);
    h.kv.set("legacy", { text: "draft" });
    let reviews = 0;
    h.sync.ui.confirm = async () => {
      reviews++;
      return "merge";
    };
    h.sync.trigger("manual");
    await h.sync.running;
    t.diagnostic([h.sync.status, h.cloud.size].join(" "));
    assert.equal(reviews, 1);
    const protectedPaths = ["open.md", "draft.md", "old.md"];
    assert.equal(h.sync.waiting.size, protectedPaths.length);
    assert.match(h.sync.pendingSummary, /待同步 3 项$/);
    for (const p of paths) {
      if (protectedPaths.includes(p)) {
        assert.equal(
          h.sync.waiting.get(p),
          {
            "open.md": "无法确认 Markdown 编辑状态",
            "old.md": "旧版拾日仍在编辑或有草稿",
            "draft.md": "有本机草稿",
          }[p],
        );
        assert(!h.cloud.has(p));
        assert(!h.state.base.has(p));
      } else assert.equal(h.cloud.get(p), h.disk.get(p), p);
    }
  });

test("opening a Folio editor protects only its target", async (t) => {
  const h = await boot();
  t.after(h.cleanup);
  const view = Object.assign(Object.create(h.Folio.prototype), {
    opening: new Map([[1, "opening.md"]]),
  });
  h.leaves["daily-folio"] = [{ view }];
  assert(h.pl.protectedEditor("opening.md"));
  assert(!h.pl.protectedEditor("other.md"));
});

for (const mobile of [false, true])
  for (const folio of [false, true])
    for (const remove of [false, true])
      for (const change of [
        "head-input",
        "head-save",
        "refresh-input",
        "refresh-save",
        "refresh-remote",
        "refresh-disk",
        "refresh-draft",
        ...(remove
          ? []
          : [
              "refresh-delete",
              "refresh-buffer",
              "refresh-ime",
              "refresh-open-disk",
              "refresh-open-remote",
              "refresh-open-draft",
              "refresh-open-delete",
              "timer",
              "online",
            ]),
      ]) {
        test(
          [
            mobile ? "mobile" : "desktop",
            folio ? "Folio" : "Markdown",
            remove ? "remove" : "write",
            change,
          ].join(" "),
          (t) => publicationRace(t, { mobile, folio, remove, change }),
        );
      }

async function publicationRace(t, { mobile, folio, remove, change }) {
  const p = "a.md",
    original = { [p]: "old" };
  const h = await boot({
    mobile,
    automatic: true,
    diskFiles: remove ? {} : { [p]: "new" },
    remoteFiles: original,
    baseFiles: original,
  });
  t.after(h.cleanup);
  const s = h.sync,
    base = h.state.base.get(p);
  s.ui.reviewRisks = async () => new Map([[p, "local"]]);
  s.ui.confirm = async () => "merge";
  let now = Date.now(),
    auth = {
      access_token: "mock",
      refresh_token: "mock",
      expires: now + 61000,
    };
  t.mock.method(Date, "now", () => now);
  let head = "h",
    staged = false,
    injected = false,
    patches = 0,
    refreshes = 0;
  const opened = /^refresh-(buffer|ime|open-)/.test(change)
    ? openSaved(h, folio ? "daily-folio" : "markdown", "new")
    : null;
  change = change.replace("refresh-open-", "refresh-");
  const inject = () => {
    injected = true;
    if (change === "refresh-buffer") {
      if (folio) opened.active.area.value = "unsaved";
      else opened.editor.getValue = () => "unsaved";
      return;
    }
    if (change === "refresh-ime") {
      if (folio) opened.active.composing = true;
      else opened.editor.cm.composing = true;
      return;
    }
    if (change === "refresh-remote") {
      head = "other";
      h.cloud.set(p, "remote");
      return;
    }
    if (change === "refresh-delete") {
      h.disk.delete(p);
      return;
    }
    if (change === "refresh-disk") {
      h.disk.set(p, "abc");
      return;
    }
    if (change === "refresh-draft") {
      h.kv.set("daily-folio-section:a.md:body", { text: "draft" });
      return;
    }
    if (folio)
      h.leaves["daily-folio"] = [
        {
          view: Object.assign(Object.create(h.Folio.prototype), {
            opening: new Map(),
            active: { d: p },
            p: { path: (x) => x },
            containerEl: h.doc.body,
          }),
        },
      ];
    else h.leaves.markdown = [{ view: { file: { path: p } } }];
    s.edits.changed(p, change.endsWith("save"));
    if (change.endsWith("save")) h.disk.set(p, "saved");
  };
  const id = await h.blobId(h.encode("new"));
  const remote = new h.GitHub(
    { ...s.c, client: "fixture" },
    async (req) => {
      const x = new URL(req.url).pathname.split("/git/").pop();
      let data = {};
      if (x.includes("access_token")) {
        refreshes++;
        inject();
        data = { access_token: "updated" };
      } else if (x.startsWith("ref/")) {
        data = { object: { sha: head } };
        if (staged && !injected) {
          if (change.startsWith("head-")) inject();
          else now += 2000;
        }
      } else if (x.startsWith("commits/")) data = { tree: { sha: "tree" } };
      else if (x.startsWith("trees/"))
        data = {
          tree: [{ path: p, type: "blob", mode: "100644", sha: base }],
        };
      else if (x === "blobs") data = { sha: id };
      else if (x.startsWith("blobs/"))
        return {
          status: 200,
          headers: {},
          arrayBuffer: h.encode("old").buffer,
        };
      else if (x === "trees") {
        assert.equal(JSON.parse(req.body).tree[0].sha, remove ? null : id);
        data = { sha: "next" };
      } else if (x === "commits") {
        staged = true;
        data = { sha: "commit" };
      } else if (["PATCH", "DELETE"].includes(req.method)) {
        patches++;
        assert.deepEqual(JSON.parse(req.body), {
          sha: "commit",
          force: false,
        });
        head = "commit";
        if (remove) h.cloud.delete(p);
        else h.cloud.set(p, "new");
      } else throw Error(x);
      return { status: 200, headers: {}, text: JSON.stringify(data) };
    },
    { read: () => auth, write: (v) => (auth = v) },
    () => {},
  );
  s.connection = async () => ({ remote, safe: async () => {} });
  s.trigger(["timer", "online"].includes(change) ? change : "manual");
  await s.running;
  assert(injected, s.status + " " + s.lastError);
  assert.equal(refreshes, change.startsWith("head-") ? 0 : 1);
  assert.equal(patches, 0);
  assert.equal(h.cloud.get(p), change === "refresh-remote" ? "remote" : "old");
  assert.equal(s.state.base.get(p), base);
  assert.equal((await s.store.load()).base.get(p), base);
  assert.notEqual(s.label, "已同步");
  if (change === "refresh-buffer")
    assert.equal(
      folio ? opened.active.area.value : opened.editor.getValue(),
      "unsaved",
    );
  if (change === "refresh-input") {
    // The user discards the transient input, closes the editor and confirms again.
    h.leaves.markdown = [];
    h.leaves["daily-folio"] = [];
    s.trigger("manual");
    await s.running;
    assert.equal(patches, 1, s.status);
    assert.equal(h.cloud.get(p), remove ? undefined : "new");
    assert.equal(s.state.base.get(p), remove ? undefined : id);
    assert.equal(s.label, "已同步");
  }
}

function retainedView(h) {
  const view = {
    containerEl: h.doc.body,
    opening: new Set([1]),
    protects(path) {
      return (
        this.opening.size > 0 ||
        (!!this.active && this.p.path(this.active.d) === path)
      );
    },
  };
  h.leaves["daily-folio"] = [{ view }];
  return view;
}
async function manual(h) {
  h.sync.trigger("manual");
  await h.sync.running;
}
for (const mobile of [false, true])
  for (const n of [2022, 2023, 3232])
    test(
      "retained editor " + (mobile ? "mobile " : "desktop ") + n,
      async (t) => {
        const diskFiles = Object.fromEntries(
          Array.from({ length: n }, (_, i) => [
            i + (i % 10 ? ".md" : ".jpg"),
            "text",
          ]),
        );
        const h = await boot({
          diskFiles,
          baseFiles: {},
          remoteFiles: {},
          mobile,
        });
        t.after(h.cleanup);
        const old = retainedView(h);
        h.sync.ui.confirm = async () => "merge";
        await manual(h);
        assert.match(h.sync.label, /旧版拾日正在加载/);
        assert.equal(h.sync.waiting.size, 0);
        assert.equal(h.cloud.size, 0);
        assert.equal(h.sync.state.base.size, 0);
        old.p = {
          path: (d) => d + ".md",
          writing: new Set(["3.md"]),
          sync: {
            edits: {
              generation: new Map([
                ["1.md", 1],
                ["6.md", 2],
              ]),
            },
            failedDrafts: new Map([["k", { path: "4.md" }]]),
          },
        };
        old.active = { d: "2" };
        h.kv.set("daily-folio-draft-keys:5.md", ["draft"]);
        h.kv.set("draft", { text: "draft" });
        await manual(h);
        assert.deepEqual([...h.sync.waiting.keys()].sort(), [
          "1.md",
          "2.md",
          "3.md",
          "4.md",
          "5.md",
          "6.md",
        ]);
        assert.deepEqual([...old.opening], [1]);
        assert.equal(h.cloud.size, n - 6);
        assert.equal(h.cloud.get("7.md"), "text");
        assert.equal(h.cloud.get("0.jpg"), "text");
        old.opening.clear();
        await manual(h);
        assert.deepEqual([...h.sync.waiting.keys()].sort(), [
          "2.md",
          "3.md",
          "4.md",
          "5.md",
        ]);
        assert.equal(h.cloud.size, n - 4);
        old.active = undefined;
        old.p.writing.clear();
        old.p.sync.failedDrafts.clear();
        h.kv.delete("draft");
        await manual(h);
        assert.equal(h.cloud.size, n);
        assert.equal(h.sync.label, "已同步");
      },
    );

async function restartPending(h) {
  const s = h.sync;
  const store = s.store;
  s.unload();
  await store.close();
  const next = (h.pl.sync = new h.SyncController(h.pl));
  next.start();
  await h.wait(() => next.ready);
  assert.equal(next.label, "待审查");
  assert(!next.busy);
  return next;
}
for (const mobile of [false, true])
  for (const folio of [false, true])
    for (const size of [1, 3232])
      test(
        [
          "resolve after protection",
          mobile ? "mobile" : "desktop",
          folio ? "folio" : "markdown",
          size,
        ].join(" "),
        async (t) => {
          const diskFiles = Object.fromEntries(
            Array.from({ length: size }, (_, i) => [i + ".md", "local"]),
          );
          const baseFiles = size === 1 ? { "0.md": "old" } : {};
          const h = await boot({
            mobile,
            diskFiles,
            baseFiles,
            remoteFiles: baseFiles,
          });
          t.after(h.cleanup);
          const s = h.sync;
          s.ui.confirm = async () => "merge";
          if (folio) {
            const view = retainedView(h);
            view.p = {
              sync: {
                edits: {
                  generation: new Map(
                    Object.keys(diskFiles).map((p, i) => [p, i + 1]),
                  ),
                },
              },
            };
          } else h.leaves.markdown = [{ view: { file: { path: "0.md" } } }];
          if (size > 1 && !folio)
            for (const p of Object.keys(diskFiles))
              s.failedDrafts.set(p, { path: p });
          await manual(h);
          assert.equal(s.waiting.size, size);
          h.leaves.markdown = [];
          h.leaves["daily-folio"] = [];
          s.failedDrafts.clear();
          if (size === 1) {
            h.modify("0.md", "old");
            h.cloud.delete("0.md");
          } else {
            for (const [p, text] of h.disk) h.cloud.set(p, text);
            h.cloud.set("0.md", "remote");
          }
          s.ui.reviewRisks = async () => assert.fail("unexpected dialog");
          if (size === 1) staging(h);
          await manual(h);
          assertIdle(h);
          assert.deepEqual((await s.store.load()).base, s.state.base);
          assert.equal(s.waiting.size, 0);
          assert.deepEqual(s.risks, []);
          assert.equal(h.cloud.get("0.md"), size === 1 ? undefined : "local");
          s.ui.panel();
          assert(!h.doc.body.textContent.includes("文件已打开或有草稿"));
          s.ui.dialog.close();
          const next = await restartQueue(h);
          await manual(h);
          assertIdle(h);
          assert.deepEqual(next.state.base, s.state.base);
        },
      );

test("incomplete scan retains previous holds; cancelled backup keeps live edits and newly queued events", async (t) => {
  const h = await boot({
    diskFiles: { "a.md": "old", "b.md": "new" },
    baseFiles: { "a.md": "old", "b.md": "old" },
    remoteFiles: { "a.md": "old", "b.md": "old" },
  });
  t.after(h.cleanup);
  h.leaves.markdown = [{ view: { file: { path: "b.md" } } }];
  await manual(h);
  const snapshot = h.remote.snapshot;
  h.remote.snapshot = async () => {
    throw Error("offline");
  };
  await manual(h);
  assert(h.sync.waiting.has("b.md"));
  h.remote.snapshot = snapshot;
  h.cloud.delete("a.md");
  staging(h);
  h.sync.store.backup = async () => {
    h.modify("c.md", "late");
    throw new h.Paused("取消");
  };

  await manual(h);
  assert(h.sync.waiting.has("b.md"));
  assert(h.sync.changed.has("c.md"));
  assert.match(h.sync.pendingSummary, /待同步 3 项$/);
  const next = await restartQueue(h);
  assert.deepEqual([...next.changed].sort(), ["a.md", "b.md", "c.md"]);
  assert.match(next.pendingSummary, /数量待核实/);
});

test("cancel bulk confirmation refreshes holds and preserves differences before risk review", async (t) => {
  const files = Object.fromEntries(
    Array.from({ length: 101 }, (_, i) => [i + ".md", "x"]),
  );
  const h = await boot({ diskFiles: files, remoteFiles: {}, baseFiles: {} });
  t.after(h.cleanup);
  h.sync.waiting.set("obsolete.md", "文件已打开或有草稿");
  h.sync.ui.confirm = async () => {
    h.leaves.markdown = [{ view: { file: { path: "1.md" } } }];
    throw new h.Paused("取消");
  };
  await manual(h);
  assert.deepEqual([...h.sync.waiting.keys()], ["1.md"]);
  assert.equal(h.cloud.size, 0);
  assert.equal(h.state.base.size, 0);
  assert.match(h.sync.pendingSummary, /待同步 101 项$/);
  const next = await restartPending(h);
  t.after(() => next.unload());
  assert.match(next.pendingSummary, /待同步 101 项$/);
});

async function restartQueue(h) {
  const previous = h.sync,
    store = previous.store;
  previous.unload();
  await store.close();
  const next = (h.sync = h.pl.sync = new h.SyncController(h.pl));
  next.connection = previous.connection;
  next.start();
  await h.wait(() => next.ready);
  await next.running;
  return next;
}

for (const mobile of [false, true])
  for (const folio of [false, true])
    test(
      [
        "unverified startup queue",
        mobile ? "mobile" : "desktop",
        folio ? "folio" : "Markdown",
      ].join(" "),
      async (t) => {
        const original = Object.fromEntries(
          Array.from({ length: 3232 }, (_, i) => [i + ".md", "old"]),
        );
        const h = await boot({
          mobile,
          automatic: true,
          baseFiles: original,
          remoteFiles: original,
          diskFiles: { ...original, "1.md": "new" },
        });
        t.after(() => {
          h.sync.unload();
          h.cleanup();
        });
        const old = retainedView(h);
        if (!folio) h.leaves.markdown = [{ view: { file: null } }];
        const queueKey = "daily-folio-queue-" + h.binding;
        h.kv.set(queueKey, Object.keys(original));
        const base = new Map(h.state.base),
          sent = [];
        const publish = h.remote.publish;
        h.remote.publish = async (...args) => {
          sent.push([...args[1].keys()]);
          return publish(...args);
        };
        for (let n = 0; n < 2; n++) {
          const s = await restartQueue(h);
          assert.match(s.label, /旧版拾日正在加载/);
          assert.match(s.pendingSummary, /待同步 数量待核实$/);
          assert.equal(s.waiting.size, 0);
          assert.equal(s.changed.size, 3232);
          assert.deepEqual(h.kv.get(queueKey), Object.keys(original));
          assert.deepEqual(s.state.base, base);
          assert.deepEqual((await s.store.load()).base, base);
          assert.equal(h.snapshots.length, 0);
          assert.deepEqual(sent, []);
          const icon = h.doc.body.createDiv();
          s.icon(icon);
          const settings = h.doc.body.createDiv();
          s.ui.controls(settings, () => {});
          h.commands.get("sync-status")();
          for (const value of [
            icon.title,
            icon.getAttribute("aria-label"),
            settings.textContent,
            s.ui.dialog.contentEl.textContent,
          ]) {
            assert.match(value, /旧版拾日正在加载/);
            assert.match(value, /数量待核实/);
            assert.doesNotMatch(value, /3232 项|待同步 0 项|已同步/);
          }
          s.ui.dialog.close();
        }
        old.opening.clear();
        h.sync.ui.reviewRisks = async (risks) => {
          assert.deepEqual(
            risks.map((r) => r.path),
            ["1.md"],
          );
          assert.deepEqual(sent, []);
          return new Map([["1.md", "local"]]);
        };
        await manual(h);
        assert.deepEqual(sent, [["1.md"]]);
        assert.equal(h.cloud.get("1.md"), "new");
        assert.equal(
          (await h.sync.store.load()).base.get("1.md"),
          await h.blobId(h.encode("new")),
        );
        assert.deepEqual(h.kv.get(queueKey), []);
        assert.match(h.sync.pendingSummary, /待同步 0 项$/);
        assert.equal(h.sync.label, "已同步");
        await manual(h);
        assert.deepEqual(sent, [["1.md"]]);
        assert.match(h.sync.pendingSummary, /待同步 0 项$/);
      },
    );

test("unscanned legacy review queue retains risk and events through failed snapshot and restart", async (t) => {
  const h = await boot();
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  const risk = { path: "a.md", reason: "远端已删除" };
  h.kv.set("daily-folio-queue-" + h.binding, ["a.md", "stale.md"]);
  h.kv.set("daily-folio-review-" + h.binding, true);
  h.kv.set("daily-folio-risks-" + h.binding, [risk]);
  const s = await restartQueue(h);
  assert.match(s.pendingSummary, /数量待核实/);
  h.remote.snapshot = async () => {
    h.modify("new.md", "new");
    throw Error("offline");
  };
  await manual(h);
  for (const controller of [s, await restartQueue(h)]) {
    assert.match(controller.pendingSummary, /数量待核实/);
    assert.deepEqual(controller.risks, [risk]);
    assert.deepEqual([...controller.changed].sort(), [
      "a.md",
      "new.md",
      "stale.md",
    ]);
    assert.deepEqual(controller.state.base, h.state.base);
  }
});

test("an event after a verified review invalidates the count without dropping the persisted queue", async (t) => {
  const h = await boot({
    diskFiles: { "a.md": "old", "b.md": "old" },
    remoteFiles: {},
  });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  h.sync.ui.reviewRisks = async () => {
    throw new h.Paused("取消");
  };
  await manual(h);
  assert.match(h.sync.pendingSummary, /待同步 2 项$/);
  h.modify("c.md", "late");
  const next = await restartQueue(h);
  assert.match(next.pendingSummary, /数量待核实/);
  for (const p of ["a.md", "b.md", "c.md"]) assert(next.changed.has(p));
  assert.equal(next.risks.length, 0);
});

function openSaved(h, type, text, path = "a.md") {
  const view =
    type === "markdown"
      ? {
          file: { path },
          editor: { getValue: () => text, cm: { composing: false } },
        }
      : Object.assign(Object.create(h.Folio.prototype), {
          containerEl: h.doc.body,
          opening: new Map(),
          p: { path: (x) => x, opts: {} },
          active: {
            config: JSON.stringify(Array(5)),
            d: path,
            path,
            base: text,
            initial: text,
            area: { value: text },
            composing: false,
            inputting: false,
          },
        });
  h.leaves[type].push({ view });
  return view;
}
for (const type of ["markdown", "daily-folio"])
  test("saved open upload 2023 " + type, async (t) => {
    const h = await boot({
      automatic: true,
      diskFiles: {
        "a.md": "old",
        ...Object.fromEntries(
          Array.from({ length: 2022 }, (_, i) => [i + ".md", "same"]),
        ),
      },
    });
    t.after(h.cleanup);
    h.modify("a.md", "saved");
    openSaved(h, type, "saved");
    h.sync.trigger("timer");
    await h.sync.running;
    assert(h.sync.waiting.has("a.md"));
    assert.equal(h.cloud.get("a.md"), "old");
    h.sync.trigger("manual");
    await h.sync.running;
    t.diagnostic(h.sync.log[0]);
    assert.match(h.sync.log[0], /检查 1 项，上传 1 项/);
    assert(!h.sync.edits.times.has("a.md"));
    assert.equal(h.cloud.get("a.md"), "saved");
    assert.equal(h.sync.waiting.size, 0);
    assert.equal(h.state.base.get("a.md"), await h.blobId(h.encode("saved")));
  });
for (const type of ["markdown", "daily-folio"]) {
  for (const reason of [
    "未保存",
    "正在输入",
    "组词",
    "正在保存",
    "草稿",
    "无法确认",
  ]) {
    test(type + " manual skips " + reason, async (t) => {
      const h = await boot();
      t.after(h.cleanup);
      const base = h.state.base.get("a.md");
      h.modify("a.md", "saved");
      const view = openSaved(h, type, "saved");
      const a = view.active ?? view.editor;
      if (reason === "未保存") {
        if (view.active) a.area.value = "unsaved";
        else a.getValue = () => "unsaved";
      }
      if (reason === "正在输入") a.inputting = true;
      if (reason === "组词") (a.cm ?? a).composing = true;
      if (reason === "正在保存") h.pl.writing.add("a.md");
      if (reason === "草稿")
        h.kv.set("daily-folio-section:a.md:body", { text: "draft" });
      if (reason === "无法确认") delete (a.cm ?? a).composing;
      h.sync.trigger("manual");
      await h.sync.running;
      assert.match(h.sync.waiting.get("a.md"), new RegExp(reason));
      assert.equal(h.state.base.get("a.md"), base);
      assert.equal(h.cloud.get("a.md"), "old");
      assert.match(h.sync.log[0], /检查 1 项，上传 0 项/);
    });
  }
  for (const incoming of [null, "remote"])
    test(type + " open holds incoming " + incoming, async (t) => {
      const h = await boot();
      t.after(h.cleanup);
      const base = h.state.base.get("a.md");
      openSaved(h, type, "old");
      h.setRemote("a.md", incoming);
      h.sync.trigger("manual");
      await h.sync.running;
      assert(h.sync.waiting.has("a.md"));
      assert.equal(h.disk.get("a.md"), "old");
      assert.equal(h.state.base.get("a.md"), base);
      assert.deepEqual(h.writes, []);
    });
}

for (const event of ["beforeinput", "compositionstart"])
  test("unchanged Markdown input during publish " + event, async (t) => {
    const h = await boot();
    t.after(h.cleanup);
    h.modify("a.md", "saved");
    const view = openSaved(h, "markdown", "saved");
    view.containerEl = h.doc.body;
    const publish = h.remote.publish;
    h.remote.publish = (...args) => {
      h.doc.body.dispatchEvent(new h.window.Event(event));
      return publish(...args);
    };
    await manual(h);
    assert.equal(h.cloud.get("a.md"), "old");
    assert.equal(h.sync.waiting.get("a.md"), "编辑状态已变化");
  });
for (const other of ["markdown", "daily-folio"])
  test("check every editor including " + other, async (t) => {
    const h = await boot();
    t.after(h.cleanup);
    h.modify("a.md", "saved");
    openSaved(h, "markdown", "saved");
    const v = openSaved(h, other, "saved");
    if (v.editor) v.editor.cm.compositionStarted = true;
    else v.active.area.value = "unsaved";
    await manual(h);
    assert.equal(h.cloud.get("a.md"), "old");
    assert.match(h.sync.waiting.get("a.md"), /组词|未保存/);
  });
for (const change of ["stale", "path", "opening", "unreadable", "saving"]) {
  test("unsafe open editor " + change, async (t) => {
    const h = await boot();
    t.after(h.cleanup);
    h.modify("a.md", "saved");
    const v = openSaved(
      h,
      change === "unreadable" ? "markdown" : "daily-folio",
      "saved",
    );
    if (change === "stale") v.active.base = "old";
    if (change === "path") v.p.path = () => "moved.md";
    if (change === "opening") v.opening.set(1, "a.md");
    if (change === "unreadable")
      v.editor.getValue = () => {
        throw Error("detached");
      };
    if (change === "saving") v.active.area.disabled = true;
    await manual(h);
    assert.equal(h.cloud.get("a.md"), "old");
    assert.match(h.sync.waiting.get("a.md"), /不一致|无法确认|加载|保存/);
  });
}

for (const mobile of [false, true])
  for (const type of ["markdown", "daily-folio"]) {
    test("repeat saved 2023 " + type + " mobile=" + mobile, async (t) => {
      const path = "2022-01-01.md",
        saved = "## 日志\n刚保存，中文🏔️\n";
      const h = await boot({
        mobile,
        automatic: true,
        diskFiles: {
          [path]: "初始🌙\n",
          ...Object.fromEntries(
            Array.from({ length: 2022 }, (_, i) => [i + ".md", "same"]),
          ),
        },
      });
      t.after(h.cleanup);
      h.modify(path, saved);
      openSaved(h, type, saved, path);
      await manual(h);
      const s = h.sync;
      assert.match(s.log[0], /检查 1 项，上传 1 项，冲突 0 项/);
      assert.match(s.pendingSummary, /待同步 0 项$/);
      assert.equal(h.cloud.get(path), saved);
      await manual(h);
      t.diagnostic([s.log[0], s.status, s.pendingSummary].join(" "));
      assert.match(s.log[0], /检查 0 项，上传 0 项，冲突 0 项/);
      assert.equal(s.waiting.size, 0);
      assert.equal(s.status, "已同步");
      assert.equal(s.displayLabel, "已同步");
      assert.match(s.pendingSummary, /待同步 0 项$/);
      s.ui.panel();
      assert.match(h.doc.body.textContent, /待同步 0 项/);
      s.ui.dialog.close();
    });
    test(
      "mixed protected differences " + type + " mobile=" + mobile,
      async (t) => {
        const h = await boot({
          mobile,
          automatic: true,
          diskFiles: {
            "a.md": "same",
            "b.md": "old",
            "c.md": "old",
            "d.md": "old",
          },
        });
        t.after(h.cleanup);
        openSaved(h, type, "same");
        openSaved(h, type, "unsaved", "b.md");
        h.modify("b.md", "saved");
        h.modify("d.md", "safe");
        await manual(h);
        const s = h.sync;
        assert.equal(h.cloud.get("d.md"), "safe");
        assert.deepEqual([...s.waiting.keys()], ["b.md"]);
        assert.match(s.pendingSummary, /待同步 1 项$/);
        h.setRemote("c.md", null);
        s.ui.reviewRisks = async () => {
          throw new h.Paused("取消");
        };
        await manual(h);
        assert.deepEqual([...s.waiting.keys()], ["b.md", "c.md"]);
        assert.match(s.waiting.get("c.md"), /安全/);
        assert.deepEqual(new Set(s.changed), new Set(["b.md", "c.md"]));
        assert.match(s.pendingSummary, /待同步 2 项$/);
        assert.equal(h.disk.get("c.md"), "old");
      },
    );
  }

test("protected equal notes checkpoint their common version and a failed rescan cannot report zero", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: { "a.md": "same" },
    baseFiles: { "a.md": "old" },
  });
  t.after(h.cleanup);
  const s = h.sync,
    base = await h.blobId(h.encode("same"));
  openSaved(h, "markdown", "same");
  s.trigger("timer");
  await s.running;
  assert.match(s.pendingSummary, /待同步 0 项$/);
  assert.equal(s.state.base.get("a.md"), base);
  assert.equal((await s.store.load()).base.get("a.md"), base);
  assert.equal(s.state.head, "head");
  h.remote.snapshot = async () => {
    throw Error("offline");
  };
  await manual(h);
  assert.match(s.pendingSummary, /数量待核实/);
  assert.doesNotMatch(s.displayLabel, /已同步/);
});

async function common(t, type, mobile = false) {
  const h = await boot({
    mobile,
    diskFiles: { "a.md": "B" },
    baseFiles: { "a.md": "A" },
  });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  h.view = openSaved(h, type, "B");
  return h;
}
async function baseline(h, text) {
  const id = await h.blobId(h.encode(text));
  assert.equal(h.sync.state.base.get("a.md"), id);
  assert.equal((await h.sync.store.load()).base.get("a.md"), id);
}
for (const type of ["markdown", "daily-folio"]) {
  for (const mobile of [true, false]) {
    for (const mode of ["local", "remote", "offline", "restart"]) {
      test(
        "common baseline " + type + " mobile=" + mobile + " " + mode,
        async (t) => {
          const h = await common(t, type, mobile);
          await manual(h);
          await baseline(h, "B");
          assert.equal(h.sync.label, "已同步");
          if (mode === "restart") {
            await restartQueue(h);
            await manual(h); // Verify equality in the new session before editing.
          }
          if (mode === "offline") {
            const old = h.remote.snapshot;
            h.remote.snapshot = async () => {
              throw Error("offline");
            };
            await manual(h);
            assert.notEqual(h.sync.label, "已同步");
            h.remote.snapshot = old;
          }
          await baseline(h, "B");
          h.leaves[type] = [];
          if (mode === "remote") h.setRemote("a.md", "A");
          else h.modify("a.md", "A");
          await manual(h);
          assert.equal(h.disk.get("a.md"), "A");
          assert.equal(h.cloud.get("a.md"), "A");
          await baseline(h, "A");
          assert.equal(h.sync.label, "已同步");
          assert.equal(
            (await h.sync.store.listBackups()).length,
            mode === "remote" ? 1 : 0,
          );
        },
      );
    }
    for (const reason of ["未保存", "组词", "正在保存", "草稿"]) {
      test(
        "equal but editing " + type + " mobile=" + mobile + " " + reason,
        async (t) => {
          const h = await boot({ mobile });
          t.after(h.cleanup);
          const v = openSaved(h, type, "old"),
            a = v.active ?? v.editor;
          if (reason === "未保存") {
            if (v.active) a.area.value = "draft";
            else a.getValue = () => "draft";
          }
          if (reason === "组词") (a.cm ?? a).composing = true;
          if (reason === "正在保存") h.pl.writing.add("a.md");
          if (reason === "草稿")
            h.sync.failedDrafts.set("bad", { path: "a.md", text: "draft" });
          await manual(h);
          assert.match(
            h.sync.status,
            new RegExp("编辑内容尚未同步.*" + reason),
          );
          assert.match(h.sync.pendingSummary, /待同步 1 项$/);
          assert.equal(h.disk.get("a.md"), "old");
          assert.equal(h.cloud.get("a.md"), "old");
          await baseline(h, "old");
          assert.match(h.sync.log[0], /检查 0 项，上传 0 项/);
        },
      );
    }
  }
  test("real git equal and revert " + type, (t) => gitRevert(t, false));
  test("real git same session guard failure " + type, (t) =>
    gitRevert(t, true),
  );
  for (const side of ["local", "remote"])
    test("git preflight blocked " + type + " " + side, (t) =>
      gitRevert(t, side),
    );
  for (const side of ["local", "remote"])
    for (const automatic of [false, true])
      test("git stale clean " + type + " " + side + " " + automatic, (t) =>
        gitRevert(t, side, automatic),
      );
  for (const side of ["local", "remote"])
    for (const automatic of [false, true])
      test("git no evidence " + type + side + automatic, (t) =>
        gitRevert(t, side, automatic, "none"),
      );
  async function gitRevert(t, failure, automatic, backend = "db") {
    const h = await common(t, type);
    const root = fs.mkdtempSync(
      require("node:path").join(require("node:os").tmpdir(), "folio-common-"),
    );
    const git = (cwd, ...args) =>
      require("node:child_process")
        .execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" })
        .trim();
    const peer = root + "/peer",
      work = root + "/work";
    git(root, "init", "-b", "main", peer);
    git(peer, "config", "receive.denyCurrentBranch", "updateInstead");
    git(peer, "config", "user.name", "Test");
    git(peer, "config", "user.email", "test@example.invalid");
    git(peer, "config", "commit.gpgsign", "false");
    for (const value of ["A", "B"]) {
      fs.writeFileSync(peer + "/a.md", value);
      git(peer, "add", "a.md");
      git(
        peer,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "-m",
        value,
      );
      if (value === "A") {
        git(root, "clone", "--no-local", peer, work);
        git(work, "config", "user.name", "Test");
        git(work, "config", "user.email", "test@example.invalid");
        git(work, "config", "commit.gpgsign", "false");
      }
    }
    const client = h.createGit({ isDesktop: true }),
      repo = client.repository(work, await client.identity(work));
    h.sync.connection = async () => ({ remote: repo, safe: async () => {} });
    const path = work + "/a.md";
    h.pl.app.vault.adapter.readBinary = async () =>
      h.encode(fs.readFileSync(path, "utf8")).buffer;
    if (failure === "remote" || backend === "none") {
      const set = h.disk.set.bind(h.disk);
      h.disk.set = (p, text) => {
        fs.writeFileSync(path, text);
        return set(p, text);
      };
    }
    for (const value of ["B", "A"]) {
      const remote = failure === "remote";
      if (value === "A" && remote) {
        h.leaves[type] = [];
        fs.writeFileSync(peer + "/a.md", "A");
        git(
          peer,
          "-c",
          "user.name=Test",
          "-c",
          "user.email=test@example.invalid",
          "-c",
          "commit.gpgsign=false",
          "commit",
          "-am",
          "revert",
        );
      } else if (value === "A") {
        h.leaves[type] = [];
        h.modify("a.md", "A");
      }
      if (!remote || value === "B") fs.writeFileSync(path, value);
      if (failure && value === "B") {
        if (automatic !== undefined) {
          await staleClean(h, backend, automatic);
          continue;
        }
        const restore = breakJournal(h, "marker");
        if (failure !== true) {
          h.sync.store.writeGuard = async () => {
            throw Error("abort");
          };
          h.pl.app.saveLocalStorage = () => {
            throw Error("quota");
          };
        }
        await manual(h);
        restore();
        assert.notEqual(h.sync.label, "已同步");
        await baseline(h, "A");
        assert.equal(git(work, "show", ":a.md"), "A");
        assert.equal(git(work, "show", "HEAD:a.md"), "A");
        continue;
      }
      if (failure) {
        if (automatic) {
          const later = Date.now() + 301000;
          t.mock.method(Date, "now", () => later);
          t.mock.method(performance, "now", () => later);
        }
        if (automatic !== undefined) await restartQueue(h);
        h.sync.ui.reviewRisks = async () => {
          throw new h.Paused("cancel");
        };
        if (!automatic) await manual(h);
        if (backend === "none") {
          assertIdle(h);
          await baseline(h, "B");
          assert.equal(fs.readFileSync(path, "utf8"), "B");
          for (const [dir, ref] of [
            [work, ":a.md"],
            [work, "HEAD:a.md"],
            [peer, "HEAD:a.md"],
          ])
            assert.equal(git(dir, "show", ref), "B");
          const [copy] = await h.sync.store.listBackups();
          assert.equal(h.decode(await h.sync.store.restore(copy.key)), "A");
          continue;
        }
        assertIdle(h);
        const expected = remote ? "B" : "A";
        assert.equal(fs.readFileSync(path, "utf8"), expected);
        assert.equal(git(peer, "show", "HEAD:a.md"), expected);
        assert.equal(git(work, "show", ":a.md"), expected);
        assert.equal(git(work, "show", "HEAD:a.md"), expected);

        const store = h.sync.store;
        const copies = await Promise.all(
          (await store.listBackups()).map(async (b) =>
            h.decode(await store.restore(b.key)),
          ),
        );
        assert.deepEqual(copies.sort(), ["A", "B"]);
      }
      await manual(h);
      assert.equal(h.sync.label, "已同步", h.sync.lastError);
      const winner = failure && remote ? "B" : value;
      await baseline(h, winner);
      assert.equal(fs.readFileSync(path, "utf8"), winner);
      assert.equal(git(work, "show", ":a.md"), winner);
      assert.equal(git(work, "show", "HEAD:a.md"), winner);
      assert.equal(git(peer, "show", "HEAD:a.md"), winner);

      assert.equal(git(work, "status", "--porcelain"), "");
      if (!failure) assert.deepEqual(await h.sync.store.listBackups(), []);
    }
  }
}
for (const mode of ["save", "cancel", "disk", "head", "editor", "finish"]) {
  test("common version interrupted " + mode, async (t) => {
    const h = await common(t, "markdown"),
      s = h.sync;
    const stop = async () => {
      throw new h.Paused("取消");
    };
    if (mode === "save")
      s.store.save = async () => {
        throw Error("quota");
      };
    if (mode === "cancel") {
      h.remote.verifyHead = async () => {
        s.ui.cancelled = true;
      };
    }
    if (mode === "disk")
      h.remote.verifyHead = async () => {
        h.disk.set("a.md", "A");
      };
    if (mode === "head") h.remote.verifyHead = stop;
    if (mode === "editor")
      h.remote.verifyHead = async () => {
        h.view.editor.getValue = () => "draft";
      };
    if (mode === "finish") h.remote.finish = stop;
    await manual(h);
    assert.notEqual(s.label, "已同步");
    await baseline(h, mode === "finish" ? "B" : "A");
    h.leaves.markdown = [];
    h.modify("a.md", "A");
    h.remote.verifyHead = async () => {};
    delete h.remote.finish;
    await restartQueue(h);
    h.sync.ui.confirm = async () => "merge";
    h.sync.ui.reviewRisks = stop;
    await manual(h);
    await assertRecovery(h, "local");
  });
}

for (const phase of ["checkpoint", "finish", "final"]) {
  test("edit during common version " + phase, async (t) => {
    const h = await common(t, "markdown");
    const s = h.sync,
      save = s.store.save.bind(s.store);
    const type = () => {
      h.view.editor.getValue = () => "draft";
    };
    s.store.save = async (checkpoint) => {
      await save(checkpoint);
      if (
        (phase === "checkpoint" && !checkpoint.head) ||
        (phase === "final" && checkpoint.head)
      )
        type();
    };
    if (phase === "finish") h.remote.finish = async () => type();
    await manual(h);
    assert.match(s.status, /编辑内容尚未同步.*未保存/);
    assert.equal(h.view.editor.getValue(), "draft");
    assert.equal(h.cloud.get("a.md"), "B");
    await baseline(h, "B");
  });
}

function breakJournal(h, mode) {
  const app = h.pl.app,
    write = app.saveLocalStorage;
  const store = h.sync.store,
    save = store.save,
    guard = store.writeGuard;
  const fail = async () => {
    throw Error("quota");
  };
  if (mode !== "db")
    app.saveLocalStorage = (key, value) => {
      if (key === "daily-folio-unverified-base-" + h.binding && value) {
        if (mode === "silent") return;
        throw Error("marker quota");
      }
      write(key, value);
    };
  if (["both", "db", "fallback"].includes(mode)) store.save = fail;
  if (mode === "fallback") store.writeGuard = fail;
  return () => {
    app.saveLocalStorage = write;
    store.save = save;
    store.writeGuard = guard;
  };
}
for (const type of ["markdown", "daily-folio"])
  for (const mobile of [true, false])
    for (const side of ["local", "remote"])
      for (const mode of ["marker", "both", "db", "fallback"]) {
        test(
          "journal restart " + [type, mobile, side, mode].join(" "),
          async (t) => {
            const h = await common(t, type, mobile),
              restore = breakJournal(h, mode);
            await manual(h);
            restore();
            assert.notEqual(h.sync.label, "已同步");
            await baseline(h, "A");
            if (mode === "fallback")
              assert.deepEqual(
                h.kv.get("daily-folio-scan-guard-" + h.binding),
                ["a.md"],
              );
            else assert.deepEqual(await h.sync.store.loadGuard(), ["a.md"]);
            h.leaves[type] = [];
            if (side === "local") h.modify("a.md", "A");
            else h.setRemote("a.md", "A");
            await restartQueue(h);
            const s = h.sync;
            s.ui.reviewRisks = async () => {
              throw new h.Paused("cancel");
            };
            await manual(h);
            await assertRecovery(h, side);
            await manual(h);
            assertIdle(h);

            assert.deepEqual(await s.store.loadGuard(), []);
            assert(!h.kv.get("daily-folio-scan-guard-" + h.binding));
            assert(!h.kv.get("daily-folio-unverified-base-" + h.binding));
          },
        );
      }
for (const mode of ["silent", "marker", "both", "db", "fallback"]) {
  test("journal retry equal " + mode, async (t) => {
    const h = await common(t, "markdown"),
      restore = breakJournal(h, mode);
    await manual(h);
    restore();
    assert.notEqual(h.sync.label, "已同步");
    await baseline(h, "A");
    await restartQueue(h);
    await manual(h);
    await baseline(h, "B");
    assert.deepEqual(await h.sync.store.loadGuard(), []);
    assert.equal(h.sync.label, "已同步");
    h.leaves.markdown = [];
    h.modify("a.md", "A");
    await manual(h);
    assert.equal(h.cloud.get("a.md"), "A");
    await baseline(h, "A");
  });
}
test("journal scoped to binding and affected paths", async (t) => {
  const h = await common(t, "markdown"),
    restore = breakJournal(h, "both");
  h.modify("other.md", "local");
  await manual(h);
  restore();
  assert.deepEqual(await h.sync.store.loadGuard(), ["a.md"]);
  const isolated = new h.sync.store.constructor(crypto.randomUUID());
  assert.deepEqual(await isolated.loadGuard(), []);
  await isolated.close();
  await restartQueue(h);
  await manual(h);
  assert.equal(h.cloud.get("other.md"), "local");
  await baseline(h, "B");
  assert.deepEqual(await h.sync.store.loadGuard(), []);
});
test("neither journal writable stops before scan", async (t) => {
  const h = await common(t, "markdown"),
    app = h.pl.app,
    write = app.saveLocalStorage;
  const store = h.sync.store,
    guard = store.writeGuard;
  store.writeGuard = async () => {
    throw Error("IDB quota");
  };
  app.saveLocalStorage = () => {
    throw Error("local quota");
  };
  try {
    await manual(h);
  } finally {
    app.saveLocalStorage = write;
    store.writeGuard = guard;
  }
  assert.equal(h.sync.busy, false);
  assert.match(h.sync.status, /暂停/);
  assert.equal(h.snapshots.length, 0);
  assert.deepEqual(h.writes, []);
  await baseline(h, "A");
  await manual(h);
  await baseline(h, "B");
});
test("journal interrupted after arming backs up before local priority on restart", async (t) => {
  const h = await common(t, "markdown");
  await h.sync.store.writeGuard(["*"]);
  h.leaves.markdown = [];
  h.modify("a.md", "A");
  await restartQueue(h);
  h.sync.ui.reviewRisks = async () => {
    throw new h.Paused("cancel");
  };
  await manual(h);
  await assertRecovery(h, "local");
});

test("partial scan journals common versions before later read failure", async (t) => {
  const h = await common(t, "markdown");
  h.modify("later.md", "local");
  const adapter = h.pl.app.vault.adapter,
    read = adapter.readBinary;
  adapter.readBinary = async (p) => {
    if (p === "later.md") throw Error("read failure");
    return read(p);
  };
  await manual(h);
  assert.match(h.sync.pendingSummary, /数量待核实/);
  assert.deepEqual(await h.sync.store.loadGuard(), ["a.md"]);
  adapter.readBinary = read;
  h.leaves.markdown = [];
  h.modify("a.md", "A");
  await restartQueue(h);
  h.sync.ui.reviewRisks = async () => {
    throw new h.Paused("cancel");
  };
  await manual(h);
  await assertRecovery(h, "local");
});

for (const type of ["markdown", "daily-folio"])
  for (const mobile of [false, true])
    for (const side of ["local", "remote"])
      for (const silent of [false, true])
        test(
          "automatic fallback after 301s " +
            [type, mobile, side, silent].join(" "),
          async (t) => {
            let now = Date.now();
            t.mock.method(Date, "now", () => now);
            const h = await common(t, type, mobile);
            const s = h.sync,
              app = h.pl.app,
              write = app.saveLocalStorage;
            s.c.automatic = true;
            s.persist();
            const attempts = [];
            s.store.writeGuard = async (paths) => {
              attempts.push(["guard", paths]);
              throw Error("guard unavailable");
            };
            app.saveLocalStorage = (key, value) => {
              if (key === "daily-folio-unverified-base-" + h.binding && value) {
                attempts.push(["marker", value]);
                if (silent) return;
                throw Error("quota");
              }
              write(key, value);
            };
            await manual(h);
            app.saveLocalStorage = write;
            assert.deepEqual(attempts, [
              ["guard", ["*"]],
              ["guard", ["a.md"]],
              ["marker", ["a.md"]],
            ]);
            assert.notEqual(s.label, "已同步");
            assert.deepEqual(h.kv.get("daily-folio-scan-guard-" + h.binding), [
              "a.md",
            ]);
            h.leaves[type] = [];
            if (side === "local") h.modify("a.md", "A");
            else h.setRemote("a.md", "A");
            now += 301000;
            await restartQueue(h);
            await assertRecovery(h, side);
            assert.deepEqual(h.writes, []);
          },
        );
for (const silent of [true, false])
  test("journal cleanup failure " + silent, async (t) => {
    const h = await common(t, "markdown"),
      app = h.pl.app,
      write = app.saveLocalStorage;
    app.saveLocalStorage = (key, value) => {
      if (key === "daily-folio-unverified-base-" + h.binding && !value) {
        if (silent) return;
        throw Error("clear");
      }
      write(key, value);
    };
    await manual(h);
    app.saveLocalStorage = write;
    assert.notEqual(h.sync.label, "已同步");
    await baseline(h, "B");
    assert.deepEqual(await h.sync.store.loadGuard(), ["a.md"]);
    h.leaves.markdown = [];
    h.modify("a.md", "A");
    await restartQueue(h);
    h.sync.ui.reviewRisks = async () => {
      throw new h.Paused("cancel");
    };
    await manual(h);
    await assertRecovery(h, "local");
  });

for (const type of ["markdown", "daily-folio"])
  for (const mobile of [false, true])
    for (const side of ["local", "remote"])
      for (const retry of ["same", "restart", "timer", "boot"])
        for (const silent of [false, true])
          test(
            "both scan guards fail " +
              [type, mobile, side, retry, silent].join(" "),
            async (t) => {
              let now = Date.now();
              t.mock.method(Date, "now", () => now);
              t.mock.method(performance, "now", () => now);
              const h = await common(t, type, mobile),
                app = h.pl.app,
                write = app.saveLocalStorage,
                store = h.sync.store,
                guard = store.writeGuard;
              h.sync.c.automatic = ["timer", "boot"].includes(retry);
              h.sync.persist();
              let primary = 0,
                secondary = 0;
              store.writeGuard = async () => {
                primary++;
                throw Error("abort");
              };
              app.saveLocalStorage = (k, v) => {
                if (k === "daily-folio-scan-guard-" + h.binding && v) {
                  secondary++;
                  if (silent) return;
                  throw Error("quota");
                }
                write(k, v);
              };
              await manual(h);
              app.saveLocalStorage = write;
              store.writeGuard = guard;
              assert.deepEqual(
                [primary, secondary, h.snapshots.length],
                [1, 1, 0],
              );
              assert.match(h.sync.status, /暂停/);
              await baseline(h, "A");
              h.leaves[type] = [];
              if (side === "local") h.modify("a.md", "A");
              else h.setRemote("a.md", "A");
              now += 301000;
              if (["boot", "restart"].includes(retry)) await restartQueue(h);
              const s = h.sync;
              s.ui.reviewRisks = async () => {
                throw new h.Paused("cancel");
              };
              if (retry !== "boot") {
                s.trigger(retry === "timer" ? "timer" : "manual");
                await s.running;
              }
              await assertRecovery(h, side);
              await manual(h);
              assertIdle(h);
            },
          );
for (const restart of [true, false])
  test(
    "session prearmed before total storage failure " + restart,
    async (t) => {
      const h = await common(t, "markdown"),
        app = h.pl.app,
        write = app.saveLocalStorage,
        store = h.sync.store,
        guard = store.writeGuard;
      store.writeGuard = async () => {
        throw Error("abort");
      };
      app.saveLocalStorage = () => {
        throw Error("quota");
      };
      try {
        await manual(h);
      } finally {
        app.saveLocalStorage = write;
        store.writeGuard = guard;
      }
      assert.equal(h.snapshots.length, 0);
      h.leaves.markdown = [];
      h.modify("a.md", "A");
      if (restart) await restartQueue(h);
      h.sync.ui.reviewRisks = async () => {
        throw new h.Paused("cancel");
      };
      await manual(h);
      await assertRecovery(h, "local");
    },
  );

async function assertRecovery(h, side) {
  const local = side === "local" ? "A" : "B";
  assertIdle(h);
  assert.equal(h.disk.get("a.md"), local);
  assert.equal(h.cloud.get("a.md"), local);
  await baseline(h, local);
  const rows = await h.sync.store.listBackups();
  const copies = await Promise.all(
    rows
      .filter((b) => b.path === "a.md")
      .map(async (b) => h.decode(await h.sync.store.restore(b.key))),
  );
  assert.deepEqual(copies.sort(), ["A", "B"]);
  assert.equal(h.sync.risks.length, 0);
  assert.equal(h.doc.querySelectorAll("aside").length, 0);
}
function assertIdle(h) {
  const s = h.sync;
  assert.equal(s.label, "已同步");
  assert.equal(s.displayLabel, "已同步");
  assert.match(s.pendingSummary, /待同步 0 项$/);
  const icon = h.doc.body.createDiv();
  s.icon(icon);
  assert.equal(icon.dataset.icon, "cloud-check");
  assert.equal(icon.getAttribute("aria-label"), "已同步");
  assert.deepEqual(h.kv.get("daily-folio-queue-" + h.binding), []);
  assert.equal(s.queueMarked, false);
}
for (const event of ["focus", "visibility", "online", "excluded"]) {
  test("one event per second " + event, async (t) => {
    let now = Date.now();
    t.mock.method(Date, "now", () => now);
    const h = await boot({ automatic: true });
    t.after(h.cleanup);
    await manual(h);
    const fire = (name) => h.window.dispatchEvent(new h.window.Event(name));
    for (let i = 1; i <= 61; i++) {
      now += 1000;
      if (event === "focus") fire(event);
      if (event === "online") {
        fire("offline");
        fire("online");
      }
      if (event === "visibility") {
        Object.defineProperty(h.doc, "hidden", {
          configurable: true,
          value: !!(i % 2),
        });
        h.doc.dispatchEvent(new h.window.Event("visibilitychange"));
      }
      if (event === "excluded") {
        for (const action of ["modify", "create", "delete"])
          for (const path of [
            ".obsidian/workspace.json",
            ".obsidian/plugins/daily-folio/data.json",
            ".obsidian/plugins/other/main.js",
            ".git/index",
            ".env",
          ])
            h.events[action]({ path });
        h.events.rename(
          { path: ".obsidian/workspace-mobile.json" },
          ".obsidian/workspace.json",
        );
      }
      await h.sync.running;
      assertIdle(h);
    }
    assert.equal(h.snapshots.length, event === "excluded" ? 1 : 3);
    await manual(h);
    assert.equal(h.snapshots.length, event === "excluded" ? 2 : 4);
  });
}
for (const minutes of [0, -1, 1 / 60, NaN, 1441, 1, 5, 1440]) {
  test("validated timer " + minutes, async (t) => {
    const clock = { minutes };
    const h = await boot({ automatic: true, clock });
    t.after(h.cleanup);
    assert.equal(
      clock.delay,
      ([1, 5, 1440].includes(minutes) ? minutes : 5) * 60000,
    );
    clock.callback();
    await h.sync.running;
    assertIdle(h);
    assert.equal(h.snapshots.length, 1);
  });
}
for (const mode of ["inline", "late", "concurrent", "unrelated"]) {
  test("host event " + mode, async (t) => {
    const h = await boot({ automatic: true });
    t.after(h.cleanup);
    const set = h.disk.set.bind(h.disk);
    h.disk.set = (path, text) => {
      set(path, text);
      if (mode !== "late") h.events.modify({ path });
      return h.disk;
    };
    h.setRemote("a.md", "incoming");
    if (mode === "concurrent" || mode === "unrelated")
      h.remote.finish = async () =>
        h.modify(mode === "concurrent" ? "a.md" : "b.md", "real edit");
    await manual(h);
    if (mode === "late") {
      h.events.modify({ path: "a.md" });
      await h.wait(() => !h.sync.changed.size);
    }
    if (mode === "inline" || mode === "late") {
      assertIdle(h);
      assert.equal(h.snapshots.length, 1);
      h.modify("a.md", "different");
      await tick();
      assert(h.sync.changed.has("a.md"));
    } else {
      const p = mode === "concurrent" ? "a.md" : "b.md";
      assert.deepEqual([...h.sync.changed], [p]);
      assert.equal(h.disk.get(p), "real edit");
      assert.equal(h.sync.status, "待同步");
    }
  });
}
for (const review of [false, true]) {
  test("legacy queue after full comparison review=" + review, async (t) => {
    const h = await boot({
      automatic: true,
      diskFiles: Object.fromEntries(
        Array.from({ length: 1010 }, (_, i) => [i + ".md", "A"]),
      ),
    });
    t.after(() => {
      h.sync.unload();
      h.cleanup();
    });
    h.kv.set("daily-folio-queue-" + h.binding, [...h.disk.keys(), "*"]);
    if (review) h.kv.set("daily-folio-review-" + h.binding, true);
    const s = await restartQueue(h);
    assertIdle(h);
    assert(!s.awaitingUser);
    assert.equal(h.snapshots.length, 1);
    h.events.modify({ path: ".obsidian/hotkeys.json" });
    assert(s.changed.has(".obsidian/hotkeys.json"));
    assert.match(s.pendingSummary, /数量待核实/);
  });
}
for (const mobile of [true, false])
  test("rename and edit debounce mobile=" + mobile, async (t) => {
    const h = await boot({ mobile, automatic: true });
    t.after(h.cleanup);
    await manual(h);
    const timers = new Map();
    let key = 0;
    h.window.setTimeout = (fn, ms) => {
      timers.set(++key, { fn, ms });
      return key;
    };
    h.window.clearTimeout = (id) => timers.delete(id);
    h.events.rename({ path: ".obsidian/workspace.json" }, "a.md");
    h.events.rename({ path: "b.md" }, ".obsidian/workspace.json");
    h.events.create({ path: "c.md" });
    h.events.delete({ path: "d.md" });
    assert.deepEqual([...h.sync.changed], ["a.md", "b.md", "c.md", "d.md"]);
    assert.equal(timers.size, 1);
    const timer = [...timers.values()][0];
    assert.equal(timer.ms, mobile ? 3000 : 30000);
    timer.fn();
    await h.sync.running;
    assert.equal(h.snapshots.length, 2);
    assertIdle(h);
  });
test("late duplicate writes and unrelated changes stay distinct", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: { "a.md": "A", "b.md": "B" },
  });
  t.after(h.cleanup);
  h.setRemote("a.md", "new A");
  h.setRemote("b.md", "new B");
  await manual(h);
  for (const path of ["a.md", "b.md", "a.md"]) h.events.modify({ path });
  await h.wait(() => !h.sync.changed.size);
  assertIdle(h);
  h.events.modify({ path: "a.md" });
  h.modify("other.md", "fresh");
  await h.wait(() => !h.sync.changed.has("a.md"));
  assert.deepEqual([...h.sync.changed], ["other.md"]);
  assert.match(h.sync.pendingSummary, /数量待核实/);
});
test("excluded nested paths do not trigger until ignore rules change", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: { ".gitignore": "ignored/", "a.md": "A" },
  });
  t.after(h.cleanup);
  await manual(h);
  h.events.modify({ path: "ignored/a.md" });
  assertIdle(h);
  h.modify(".gitignore", "");
  h.modify("ignored/a.md", "new");
  assert(h.sync.changed.has("ignored/a.md"));
  await manual(h);
  assert.equal(h.cloud.get("ignored/a.md"), "new");
});
test("quick focus checks never skip a queued path", async (t) => {
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  t.mock.method(performance, "now", () => now);
  const h = await boot({ automatic: true });
  t.after(h.cleanup);
  await manual(h);
  let lists = 0;
  const adapter = h.pl.app.vault.adapter,
    list = adapter.list;
  adapter.list = async (dir) => {
    lists++;
    return list(dir);
  };
  h.remote.snapshot = async () => undefined;
  now += 31000;
  h.sync.trigger("focus");
  await h.sync.running;
  assert.equal(lists, 0);
  h.modify("a.md", "new");
  now += 301000;
  h.sync.trigger("focus");
  await h.sync.running;
  assert.equal(lists, 1);
  assert.equal(h.cloud.get("a.md"), "new");
  assertIdle(h);
});

for (const proof of ["active", null])
  test(
    "restart distinguishes missing token from interrupted session " + proof,
    async (t) => {
      const h = await boot();
      t.after(() => {
        h.sync.unload();
        h.cleanup();
      });
      await manual(h);
      const old = h.sync,
        store = old.store;
      old.unload();
      await store.close();
      h.kv.set("daily-folio-session-" + h.binding, proof);
      h.disk.set("a.md", "local");
      const s = (h.sync = h.pl.sync = new h.SyncController(h.pl));
      s.connection = old.connection;
      s.start();
      await h.wait(() => s.ready);
      s.ui.reviewRisks = async () => {
        throw new h.Paused("cancel");
      };
      await manual(h);
      if (!proof) {
        assertIdle(h);
        assert.equal(h.cloud.get("a.md"), "local");
        return;
      }
      assertIdle(h);
      assert.equal(h.cloud.get("a.md"), "local");

      assert.equal(h.disk.get("a.md"), "local");
      assert.equal((await s.store.listBackups()).length, 2);
    },
  );

// Simulate a previous clean shutdown, then fail activation in a fresh
// controller. Neither the previous session nor the new one shares RAM.
async function staleClean(h, backend, automatic = false) {
  const s = h.sync,
    key = "daily-folio-session-" + h.binding,
    app = h.pl.app,
    write = app.saveLocalStorage,
    proto = IDBObjectStore.prototype,
    put = proto.put;
  await s.store.save(s.state);
  s.c.automatic = automatic;
  s.persist();
  let aborted = 0;
  proto.put = function (value, name) {
    if (backend === "none") {
      if (name === "scan-guard") aborted++;
      return this.get(name);
    }
    const request = put.apply(this, arguments),
      tx = this.transaction;
    if (
      name === "scan-guard" ||
      (backend === "local" && name === "review-required")
    ) {
      request.addEventListener("success", () => tx.abort());
      if (name === "scan-guard") aborted++;
    }
    return request;
  };
  app.saveLocalStorage = (k, v) => {
    if (k === key && v === "clean") return write(k, v);
    if (backend === "none" || /session-|unverified-base-|scan-guard-/.test(k))
      return;
    if (backend === "db" && k === "daily-folio-recovery-" + h.binding) return;
    write(k, v);
  };
  try {
    await restartQueue(h);
    if (!automatic) await manual(h);
    assert.equal(aborted, 1);
    assert.equal(h.snapshots.length, 0);
    assert.match(h.sync.status, /暂停/);
    assert.equal(h.kv.get(key), "clean");
    assert.equal(await h.sync.store.recoveryRequired(), backend === "db");
    assert.equal(
      !!h.kv.get("daily-folio-recovery-" + h.binding),
      backend === "local",
    );
    await baseline(h, "A");
  } finally {
    proto.put = put;
    app.saveLocalStorage = write;
  }
}

for (const mobile of [false, true])
  for (const type of ["markdown", "daily-folio"])
    for (const side of ["local", "remote"])
      for (const automatic of [false, true])
        for (const backend of ["db", "local", "none"])
          test(
            ["stale clean", type, mobile, side, automatic, backend].join(" "),
            async (t) => {
              const h = await common(t, type, mobile);
              await staleClean(h, backend, automatic);
              h.leaves[type] = [];
              const local = side === "local";
              (local ? h.disk : h.cloud).set("a.md", "A");
              const s = await restartQueue(h);
              s.ui.reviewRisks = async () => {
                throw new h.Paused("cancel");
              };
              if (!automatic) await manual(h);
              if (backend === "none") {
                assertIdle(h);
                await baseline(h, "B");
                assert.equal(h.disk.get("a.md"), "B");
                assert.equal(h.cloud.get("a.md"), "B");
                const [copy] = await s.store.listBackups();
                assert.equal(h.decode(await s.store.restore(copy.key)), "A");
                return;
              }
              await assertRecovery(h, side);
              await manual(h);
              assertIdle(h);

              assert.equal(await s.store.recoveryRequired(), false);
              assert(!h.kv.get("daily-folio-recovery-" + h.binding));
              await baseline(h, local ? "A" : "B");
              assert.equal(s.label, "已同步");
            },
          );

for (const legacy of [true, false])
  for (const automatic of [true, false])
    for (const side of ["local", "remote"])
      test(
        ["clean restart single change", legacy, automatic, side].join(" "),
        async (t) => {
          const h = await boot({ automatic });
          t.after(() => {
            h.sync.unload();
            h.cleanup();
          });
          if (!legacy) await manual(h);
          const s = h.sync,
            store = s.store;
          s.unload();
          await store.close();
          const key = "daily-folio-session-" + h.binding;
          if (legacy) h.kv.delete(key);
          else assert.equal(h.kv.get(key), "clean");
          (side === "local" ? h.disk : h.cloud).set("a.md", "new");

          const next = (h.sync = h.pl.sync = new h.SyncController(h.pl));
          next.connection = s.connection;
          next.start();
          await h.wait(() => next.ready);
          await next.running;
          next.ui.reviewRisks = async () => {
            throw new h.Paused("cancel");
          };
          if (!automatic) await manual(h);
          assertIdle(h);
          const retry = await restartQueue(h);
          await manual(h);
          assert.equal(retry.label, "已同步");
          assert.equal(h.disk.get("a.md"), "new");
          assert.equal(h.cloud.get("a.md"), "new");
          await baseline(h, "new");
        },
      );

test("no durable writes leave the old clean snapshot indistinguishable", async (t) => {
  const h = await common(t, "markdown"),
    s = h.sync,
    app = h.pl.app,
    write = app.saveLocalStorage,
    proto = IDBObjectStore.prototype,
    put = proto.put;
  await s.store.save(s.state);
  const prior = await s.store.load();
  const store = s.store;
  s.unload();
  await store.close();
  const previous = structuredClone(h.kv);
  assert.equal(previous.get("daily-folio-session-" + h.binding), "clean");
  const next = (h.sync = h.pl.sync = new h.SyncController(h.pl));
  next.connection = s.connection;
  try {
    app.saveLocalStorage = () => {};
    proto.put = function () {
      const req = put.apply(this, arguments),
        tx = this.transaction;
      req.addEventListener("success", () => tx.abort());
      return req;
    };
    next.start();
    await h.wait(() => next.ready);
    await manual(h);
    assert.match(next.status, /重启可能无法识别撤回/);
    assert.equal(h.snapshots.length, 0);
    assert.deepEqual(h.kv, previous);
    assert.deepEqual(await next.store.load(), prior);
    assert.deepEqual(await next.store.loadGuard(), []);
    assert.equal(await next.store.recoveryRequired(), false);
  } finally {
    proto.put = put;
    app.saveLocalStorage = write;
  }
  h.leaves.markdown = [];
  h.disk.set("a.md", "A");
  next.ui.reviewRisks = async () => {
    throw new h.Paused("cancel");
  };
  await manual(h);
  await assertRecovery(h, "local");
});

for (const type of ["markdown", "daily-folio"]) {
  test(
    "open inherited saved file uploads without review " + type,
    async (t) => {
      const h = await boot();
      t.after(() => {
        h.sync.unload();
        h.cleanup();
      });
      await manual(h);
      h.disk.set("a.md", "new");
      const s = await restartQueue(h);
      openSaved(h, type, "new");
      s.ui.reviewRisks = async () => assert.fail("unexpected review");
      await manual(h);
      assert.equal(h.disk.get("a.md"), "new");
      assert.equal(s.risks.length, 0);
      assert.equal(h.cloud.get("a.md"), "new");
      await baseline(h, "new");
      assertIdle(h);
    },
  );
  test(
    "same stamp same HEAD manual after verified restart " + type,
    async (t) => {
      const h = await boot();
      t.after(() => {
        h.sync.unload();
        h.cleanup();
      });
      await manual(h);
      const s = await restartQueue(h);
      const original = h.remote.snapshot;
      h.remote.snapshot = async (head) =>
        head === "head" ? undefined : original();
      await manual(h);
      assertIdle(h);
      h.disk.set("a.md", "new");
      openSaved(h, type, "new");
      await manual(h);
      assert.equal(h.cloud.get("a.md"), "new");
      assert.match(s.log[0], /上传 1 项/);
      await manual(h);
      assertIdle(h);
    },
  );
}

test("2023 unchanged files rehash at startup and manually, not on periodic scans", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: Object.fromEntries(
      Array.from({ length: 2023 }, (_, i) => [i + ".md", "日记正文"]),
    ),
  });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  await manual(h);
  const adapter = h.pl.app.vault.adapter,
    read = adapter.readBinary;
  let reads = 0;
  adapter.readBinary = async (p) => {
    reads++;
    return read(p);
  };
  for (const why of ["start", "manual", "timer"]) {
    reads = 0;
    const start = performance.now();
    if (why === "start") await restartQueue(h);
    else {
      h.sync.trigger(why);
      await h.sync.running;
    }
    t.diagnostic(
      why + " reads=" + reads + " ms=" + Math.round(performance.now() - start),
    );
    assert.equal(reads, why === "timer" ? 0 : 2023);
    assertIdle(h);
  }
});

for (const automatic of [true, false])
  test(
    "0.8.12 restart reclassifies seven legacy manualOnly paths " + automatic,
    async (t) => {
      const h = await boot({
        automatic,
        diskFiles: {
          "article.md": "old",
          ...Object.fromEntries(
            Array.from({ length: 2022 }, (_, i) => [i + ".md", "same"]),
          ),
        },
      });
      t.after(() => {
        h.sync.unload();
        h.cleanup();
      });
      const paths = [
        "article.md",
        "daily/2027-01-01.md",
        ...Array.from({ length: 5 }, (_, i) => "images/" + i + ".png"),
      ];
      for (const p of paths) h.disk.set(p, "new");
      openSaved(h, "markdown", "new", "article.md");
      for (const name of ["queue", "unverified-base"])
        h.kv.set("daily-folio-" + name + "-" + h.binding, paths);
      await h.sync.store.writeGuard(paths);
      h.kv.set("daily-folio-review-" + h.binding, { queue: paths });
      h.kv.set(
        "daily-folio-risks-" + h.binding,
        paths.map((path) => ({
          path,
          manualOnly: true,
          reason: "共同基线未核实",
          remote: h.state.base.get(path) ?? null,
        })),
      );
      const s = await restartQueue(h);
      if (automatic) {
        assert.equal(h.cloud.get("article.md"), "old");
        assert.deepEqual([...s.waiting.keys()], ["article.md"]);
        for (const path of paths.slice(1))
          assert.equal(h.cloud.get(path), "new");
      }
      s.ui.confirm = s.ui.reviewRisks = async () =>
        assert.fail("unexpected review");
      await manual(h);
      assertIdle(h);
      assert.equal(h.cloud.size, 2029);
      for (const path of paths) assert.equal(h.cloud.get(path), "new");
      assert.deepEqual(h.kv.get("daily-folio-risks-" + h.binding), []);
      assert(!h.kv.get("daily-folio-review-" + h.binding));
      assert.deepEqual(await s.store.loadGuard(), []);
      await restartQueue(h);
      if (!automatic) await manual(h);
      assertIdle(h);
    },
  );

function staging(h, onMove = () => {}) {
  const adapter = h.pl.app.vault.adapter;
  adapter.mkdir = async () => {};
  adapter.rename = async (p, q) => {
    onMove(p);
    assert.match(q, /^\.daily-folio-sync\//);
    assert(!h.disk.has(q));
    h.disk.set(q, h.disk.get(p));
    h.disk.delete(p);
    h.events.delete({ path: p });
  };
  adapter.remove = async (p) => {
    assert.match(p, /^\.daily-folio-sync\//);
    h.disk.delete(p);
  };
}
for (const automatic of [true, false])
  test(
    "0.8.12 unilateral changes and non-overlapping merge " + automatic,
    async (t) => {
      const h = await boot({
        automatic,
        diskFiles: {
          "a.md": "one\nmid\nend",
          "b.md": "old",
          "c.md": "old",
          "d.md": "old",
          "e.jpg": "old",
        },
      });
      t.after(h.cleanup);
      staging(h);
      h.disk.delete("b.md");
      h.cloud.delete("c.md");
      h.cloud.set("d.md", "new");
      h.cloud.set("e.jpg", "new");
      h.cloud.set("f.jpg", "added");
      h.disk.set("a.md", "local\nmid\nend");
      h.cloud.set("a.md", "one\nmid\nremote");
      const set = h.disk.set.bind(h.disk);
      h.disk.set = (p, v) => {
        set(p, v);
        h.events.modify({ path: p });
        return h.disk;
      };
      h.sync.ui.confirm = h.sync.ui.reviewRisks = async () =>
        assert.fail("unexpected review");
      h.sync.trigger(automatic ? "timer" : "manual");
      await h.sync.running;
      assertIdle(h);
      const expected = {
        "a.md": "local\nmid\nremote",
        "d.md": "new",
        "e.jpg": "new",
        "f.jpg": "added",
      };
      const live = new Map(h.disk);
      const retained = await h.sync.store.originals();
      assert.equal(retained.length, 2);
      for (const { staged } of retained) {
        assert.equal(live.get(staged), "old");
        live.delete(staged);
      }
      assert.deepEqual(Object.fromEntries(live), expected);
      assert.deepEqual(Object.fromEntries(h.cloud), expected);
      assert.equal((await h.sync.store.listBackups()).length, 6);
      await manual(h);
      assertIdle(h);
    },
  );

test("0.8.12 concurrent save during staged deletion is restored", async (t) => {
  const h = await boot();
  t.after(h.cleanup);
  staging(h, (p) => h.disk.set(p, "new draft"));
  h.cloud.clear();
  await manual(h);
  assert.equal(h.disk.get("a.md"), "new draft");
  assert.notEqual(h.sync.label, "已同步");
  await baseline(h, "old");
});

test("0.8.12 no dialog for overlapping text and delete/edit while unrelated uploads continue", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: { "a.md": "old", "b.md": "old" },
  });
  t.after(h.cleanup);
  staging(h);
  h.disk.set("a.md", "local");
  h.cloud.set("a.md", "remote");
  h.disk.set("b.md", "changed");
  h.cloud.delete("b.md");
  h.disk.set("safe.md", "safe");
  h.sync.trigger("timer");
  await h.sync.running;
  assert.equal(h.cloud.get("safe.md"), "safe");
  assertIdle(h);
  assert.equal(h.sync.risks.length, 0);

  h.sync.trigger("timer");
  await h.sync.running;
  assert.equal((await h.sync.store.listBackups()).length, 4);
  assert.equal(h.doc.querySelectorAll("aside").length, 0);
  await manual(h);
  assertIdle(h);
  assert.equal(h.disk.get("a.md"), "local");
  assert.equal(h.disk.get("b.md"), "changed");
  assert.deepEqual(h.disk, h.cloud);
  assert.equal(h.doc.querySelectorAll("aside").length, 0);
});

test("verified identical restart disarms an interrupted session on the automatic scan", async (t) => {
  const h = await boot({ automatic: true });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  const old = h.sync;
  const store = old.store;
  old.unload();
  await store.close();
  h.kv.set("daily-folio-session-" + h.binding, "active");
  const s = (h.sync = h.pl.sync = new h.SyncController(h.pl));
  s.connection = old.connection;
  s.start();
  await h.wait(() => s.ready);
  await s.running;
  assertIdle(h);
  h.disk.set("a.md", "changed");
  s.trigger("timer");
  await s.running;
  assertIdle(h);
  assert.equal(h.cloud.get("a.md"), "changed");
});

for (const mobile of [false, true])
  for (const binary of [false, true])
    test(
      "retained original survives cross-process late fsync mobile=" +
        mobile +
        " binary=" +
        binary,
      async (t) => {
        const p = binary ? "a.png" : "a.md",
          draft = "并发新稿🌙";
        const h = await boot({
          mobile,
          automatic: true,
          diskFiles: { [p]: "旧" },
          remoteFiles: binary ? { [p]: "远端" } : {},
        });
        const root =
          fs.mkdtempSync(
            require("node:path").join(
              require("node:os").tmpdir(),
              "folio-retained-",
            ),
          ) + "/";
        const v = h.pl.app.vault;
        fs.writeFileSync(root + p, "旧");
        fs.utimesSync(root + p, 1000, 1000);
        const fd = fs.openSync(root + p, "r+");
        t.after(() => {
          fs.closeSync(fd);
          h.sync.unload();
          h.cleanup();
          fs.rmSync(root, { recursive: true, force: true });
        });
        function child(text) {
          require("node:child_process").execFileSync(
            process.execPath,
            [
              "-e",
              `const f=require("node:fs");f.ftruncateSync(3,0);f.writeSync(3,process.argv[1],0,"utf8");f.fsyncSync(3)`,
              text,
            ],
            { stdio: ["ignore", "pipe", "pipe", fd] },
          );
        }
        let reads = 0,
          removed = false;
        v.getFileByPath = (x) => (fs.existsSync(root + x) ? { path: x } : null);
        v.createBinary = async (x, b) =>
          fs.writeFileSync(root + x, Buffer.from(b), { flag: "wx" });
        Object.assign(v.adapter, {
          exists: async (x) => fs.existsSync(root + x),
          mkdir: async (x) => fs.mkdirSync(root + x),
          stat: async (x) => {
            const st = fs.statSync(root + x, { throwIfNoEntry: false });
            return st
              ? {
                  type: st.isDirectory() ? "folder" : "file",
                  mtime: st.mtimeMs,
                  size: st.size,
                }
              : null;
          },
          list: async () => ({
            files: fs.existsSync(root + p) ? [p] : [],
            folders: [],
          }),
          rename: async (x, y) => fs.renameSync(root + x, root + y),
          readBinary: async (x) => {
            const bytes = Uint8Array.from(fs.readFileSync(root + x)).buffer;
            // The second staged snapshot has already been taken. Write through
            // the original open descriptor before the former unlink call.
            if (x.startsWith(".daily-folio-sync/") && ++reads === 2)
              child(draft);
            return bytes;
          },
          remove: async () => {
            removed = true;
            throw Error("must never unlink retained original");
          },
        });
        await manual(h);
        assert(!removed);
        const [record] = await h.sync.store.originals();
        assert(record, h.sync.displayLabel + " " + h.sync.lastError);
        assert.equal(record.path, p);
        assert.equal(
          fs.statSync(root + record.staged).ino,
          fs.fstatSync(fd).ino,
        );
        assert.equal(fs.readFileSync(root + record.staged, "utf8"), draft);
        assert.equal(h.sync.label, "待审查");
        assert.deepEqual(h.kv.get("daily-folio-queue-" + h.binding), [p]);
        assert.equal(h.sync.risks[0].original.staged, record.staged);
        const rows = await h.sync.store.listBackups();
        const copies = await Promise.all(
          rows.map(async (row) =>
            h.decode(await h.sync.store.restore(row.key)),
          ),
        );
        assert(copies.includes(draft) && copies.includes("旧"));
        if (binary) assert.equal(fs.readFileSync(root + p, "utf8"), "远端");
        else assert(!fs.existsSync(root + p));
        const s = await restartQueue(h);
        assert.equal(s.label, "待审查");
        assert.equal(s.risks[0].original.staged, record.staged);
        await s.acknowledgeOriginal(s.risks[0]);
        await s.running;
        assertIdle(h);
        child("再次晚写");
        await restartQueue(h);
        assert.equal(h.sync.label, "待审查");
        assert.equal(fs.readFileSync(root + record.staged, "utf8"), "再次晚写");
        assert.equal(
          h.sync.risks[0].original.version,
          await h.blobId(h.encode("再次晚写")),
        );
      },
    );
test("original index failure stops before move", async (t) => {
  const h = await boot();
  t.after(h.cleanup);
  staging(h);
  h.cloud.clear();
  h.sync.store.retain = async () => {
    throw Error("index unavailable");
  };
  await manual(h);
  assert.equal(h.disk.get("a.md"), "old");
  assert.notEqual(h.sync.label, "已同步");
  await baseline(h, "old");
});

const pair287 = "甲".repeat(95) + "ab";
const pair413 = pair287 + ("\n" + "乙".repeat(20) + "cd").repeat(2);
for (const automatic of [true, false])
  for (const local of [true, false])
    for (const mode of ["trusted", "absent", "recovery", "recovery-no-base"])
      for (const [name, long, short] of [
        ["287/413", pair413, pair287],
        ["head", "首\n中\n尾", "中\n尾"],
        ["middle", "首\n中\n尾", "首\n尾"],
        ["tail", "首\n中\n尾", "首\n中"],
        ["contained", "首\n中\n尾", "中"],
        ["section", "## 正文\n内容\n", "## 正文\n"],
      ])
        for (const action of ["delete", "append"])
          test(
            [
              "0.8.13",
              name,
              mode,
              action,
              local ? "local" : "remote",
              automatic ? "auto" : "manual",
            ].join(" "),
            async (t) => {
              const path = "daily/2027-01-01.md";
              const initial = action === "append" ? short : long;
              const target = action === "append" ? long : short;
              const hasBase = mode === "trusted" || mode === "recovery";
              const h = await boot({
                automatic,
                diskFiles: { [path]: initial },
                baseFiles: hasBase ? { [path]: initial } : {},
              });
              t.after(() => {
                h.sync.unload();
                h.cleanup();
              });
              if (name === "287/413") {
                assert.equal(h.encode(short).length, 287);
                assert.equal(h.encode(long).length, 413);
              }
              (local ? h.disk : h.cloud).set(path, target);
              const original = [h.disk.get(path), h.cloud.get(path)];
              const hash = async (value) => h.blobId(h.encode(value));
              const key = (name) => "daily-folio-" + name + "-" + h.binding;
              if (mode.startsWith("recovery")) {
                h.kv.set(key("queue"), []);
                h.kv.set(key("review"), { queue: [] });
                h.kv.set(key("unverified-base"), [path]);
                h.kv.set(key("risks"), [
                  {
                    path,
                    local: await hash(original[0]),
                    remote: await hash(original[1]),
                    manualOnly: false,
                    recovery: true,
                    reason: "共同基线未核实，请核对双方版本",
                  },
                ]);
              }
              for (let restart = 0; restart < 2; restart++) {
                const s = await restartQueue(h);
                let asked = 0;
                s.ui.reviewRisks = async () => {
                  asked++;
                  throw new h.Paused("等待确认");
                };
                if (!automatic) await manual(h);
                const settings = h.doc.body.createDiv();
                s.ui.controls(settings, () => {});
                assert.equal(
                  settings.querySelector("small").textContent,
                  s.displayLabel,
                );
                assert.equal(s.bar.getAttribute("aria-label"), s.displayLabel);
                if (mode === "trusted") {
                  assertIdle(h);
                  assert.equal(asked, 0);
                  assert.deepEqual(
                    [h.disk.get(path), h.cloud.get(path)],
                    [target, target],
                  );
                  assert.deepEqual(s.risks, []);
                  assert(!h.kv.get(key("review")));
                  assert.deepEqual(h.notices, []);
                  if (local) assert.deepEqual(h.writes, []);
                  continue;
                }
                assert.equal(asked, 0);
                assertIdle(h);
                assert.deepEqual(
                  [h.disk.get(path), h.cloud.get(path)],
                  [original[0], original[0]],
                );
                assert.deepEqual(h.writes, []);
                assert.equal(
                  (await s.store.load()).base.get(path),
                  await hash(original[0]),
                );
                const backups = await s.store.listBackups();

                assert.deepEqual(
                  new Set(
                    await Promise.all(
                      backups.map(async (row) =>
                        h.decode(await s.store.restore(row.key)),
                      ),
                    ),
                  ),
                  new Set(original),
                );
                assert(!h.kv.get(key("review")));
              }
            },
          );

test("0.8.13 recovery protects deletion, truncation, partial lines, binary and overlapping text", async (t) => {
  const diskFiles = {
    "a.md": "first\nsecond",
    "b.md": "a",
    "c.png": "file",
    "d.md": "local",
    "e.md": "keep",
  };
  const h = await boot({ automatic: true, diskFiles });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  staging(h);
  h.disk.set("a.md", "first");
  h.cloud.set("b.md", "another");
  h.cloud.set("c.png", "file\nmore");
  h.cloud.set("d.md", "remote");
  h.cloud.delete("e.md");
  const paths = Object.keys(diskFiles);
  h.kv.set(
    "daily-folio-risks-" + h.binding,
    paths.map((path) => ({ path, recovery: true, manualOnly: false })),
  );
  const before = new Map(h.disk),
    cloud = new Map(h.cloud);
  const s = await restartQueue(h);
  assertIdle(h);
  assert.deepEqual(h.disk, before);
  assert.deepEqual(h.cloud, before);
  const rows = await s.store.listBackups();
  assert.equal(rows.length, 10);
  for (const path of paths) {
    const row = rows.find((b) => b.path === path && b.source.includes("远端"));
    assert(row);
    const saved = h.decode(await s.store.restore(row.key));
    assert.equal(saved, cloud.get(path) ?? "远端不存在 · " + path);
  }
  s.trigger("timer");
  await s.running;
  assert.equal(h.notices.length, 0);
  assert.equal(h.doc.querySelectorAll("aside").length, 0);

  assertIdle(h);
  assert.deepEqual(h.disk, h.cloud);
});
test("0.8.13 failed upload shows specific reason in panel and notice", async (t) => {
  const h = await boot();
  t.after(h.cleanup);
  h.disk.set("a.md", "changed");
  h.remote.publish = async () => {
    throw Error("synthetic upload refused");
  };
  await manual(h);
  h.sync.bar.click();
  assert.match(h.doc.body.textContent, /synthetic upload refused/);
  assert.match(h.notices[0], /synthetic upload refused/);
  assert.equal(h.sync.bar.dataset.icon, "cloud-alert");
});

const early = Date.parse("2027-01-01T18:20:13+08:00");
const late = Date.parse("2027-01-01T18:21:48+08:00");
const timedPath = "daily/2027-01-01.md";
async function timedFixture(
  t,
  automatic,
  local,
  remote,
  mtime,
  committed,
  mode = "recovery",
  mobile = false,
) {
  t.mock.method(Date, "now", () => late + 600000);
  const path = timedPath;
  const h = await boot({
    head: "a0b1c15",
    automatic,
    mobile,
    diskFiles: { [path]: local },
    remoteFiles: { [path]: remote },
    baseFiles: mode === "missing" ? {} : { [path]: pair287 },
  });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  h.mtimes.set(path, mtime);
  const left = await h.blobId(h.encode(local)),
    right = await h.blobId(h.encode(remote));
  if (mode === "recovery") {
    const set = (name, value) =>
      h.kv.set("daily-folio-" + name + "-" + h.binding, value);
    set("queue", []);
    set("review", { queue: [] });
    set("unverified-base", [path]);
    set("risks", [
      {
        path,
        local: left,
        remote: right,
        recovery: true,
        manualOnly: false,
        reason: "共同基线未核实，请核对双方版本",
      },
    ]);
  }
  const snapshot = h.remote.snapshot;
  h.remote.snapshot = async () => {
    const snap = await snapshot();
    snap.fileTime = async (p, id) => {
      assert.equal(snap.head, "a0b1c15");
      assert.equal(p, path);
      assert.equal(id, right);
      return typeof committed === "function" ? committed(h) : committed;
    };
    return snap;
  };
  return h;
}
for (const automatic of [true, false])
  for (const local of [true, false])
    for (const append of [true, false])
      for (const mode of ["missing", "recovery"])
        for (const mobile of [true, false])
          test(
            [
              "0.8.13 timed 287/413",
              automatic,
              local,
              append,
              mode,
              mobile,
            ].join(" "),
            async (t) => {
              const winner = append ? pair413 : pair287,
                other = append ? pair287 : pair413;
              assert.equal(late - early, 95000);
              const h = await timedFixture(
                t,
                automatic,
                local ? winner : other,
                local ? other : winner,
                local ? late : early,
                local ? early : late,
                mode,
                mobile,
              );
              for (let i = 0; i < 2; i++) {
                const s = await restartQueue(h);
                s.ui.reviewRisks = async () => assert.fail("unexpected review");
                if (!automatic) await manual(h);
                assertIdle(h);
                assert.equal(h.disk.get(timedPath), winner);
                assert.equal(h.cloud.get(timedPath), winner);
                if (local) assert.deepEqual(h.writes, []);
                assert.deepEqual(h.notices, []);
                assert.equal(h.doc.querySelectorAll("aside").length, 0);
                assert.deepEqual(
                  h.kv.get("daily-folio-risks-" + h.binding),
                  [],
                );
                assert(!h.kv.get("daily-folio-review-" + h.binding));
                assert(
                  !h.kv.get("daily-folio-unverified-base-" + h.binding)?.length,
                );
                const settings = h.doc.body.createDiv();
                s.ui.controls(settings, () => {});
                assert.equal(
                  settings.querySelector("small").textContent,
                  "已同步",
                );
                if (!mobile)
                  assert.equal(s.bar.getAttribute("aria-label"), "已同步");
                const [backup] = await s.store.listBackups();
                assert.equal(
                  h.decode(await s.store.restore(backup.key)),
                  other,
                );
              }
            },
          );
for (const [name, mtime, date] of [
  ["equal", early, early],
  ["subsecond", early + 999, early],
  ["future", late + 700000, early],
  ["remote future", early, late + 700000],
  ["missing", early, undefined],
  ["invalid", early, NaN],
  ["sentinel", 1, late],
  [
    "lookup failure",
    late,
    () => {
      throw Error("no history");
    },
  ],
])
  test("0.8.13 time review " + name, async (t) => {
    const h = await timedFixture(t, true, pair413, pair287, mtime, date);
    const s = await restartQueue(h);
    assertIdle(h);
    assert.equal(h.disk.get(timedPath), pair413);
    assert.equal(h.cloud.get(timedPath), pair413);

    assert.equal((await s.store.listBackups()).length, 2);
  });
test("0.8.13 file timestamp changes during history lookup", async (t) => {
  const h = await timedFixture(t, true, pair413, pair287, early, (h) => {
    h.mtimes.set(timedPath, late + 1);
    return late;
  });
  const s = await restartQueue(h);
  assert.match(s.status, /文件时间/);
  assert.equal(h.disk.get(timedPath), pair413);
  assert.equal(h.cloud.get(timedPath), pair287);
});

const evening = Date.parse("2027-01-01T20:52:20+08:00");
const pair999 = pair287 + "\n" + "丙".repeat(237);
async function upgradeFixture(
  t,
  local,
  remote,
  mtime,
  committed,
  stale = false,
  automatic = true,
) {
  const h = await timedFixture(t, automatic, local, remote, mtime, committed);
  Date.now.mock.mockImplementation(() => evening + 600000);
  const [risk] = h.kv.get("daily-folio-risks-" + h.binding);
  risk.mergeable = true;
  if (stale) {
    risk.local = await h.blobId(h.encode("old local"));
    risk.remote = await h.blobId(h.encode("old remote"));
  } else risk.interrupted = true;
  return h;
}
for (const automatic of [true, false])
  for (const stale of [true, false])
    for (const upload of [true, false])
      for (const append of [true, false])
        test(`0.8.14 upgrade stale=${stale} automatic=${automatic} upload=${upload} append=${append}`, async (t) => {
          const winner = append ? pair999 : pair287;
          const other = append ? pair287 : pair999;
          assert.equal(Buffer.byteLength(pair999), 999);
          assert.equal(Buffer.byteLength(pair287), 287);
          const h = await upgradeFixture(
            t,
            upload ? winner : other,
            upload ? other : winner,
            upload ? evening : early,
            upload ? early : evening,
            stale,
            automatic,
          );
          for (let i = 0; i < 2; i++) {
            const s = await restartQueue(h);
            if (!automatic) await manual(h);
            assertIdle(h);
            assert.equal(h.doc.querySelectorAll("aside").length, 0);
            assert.equal(h.disk.get(timedPath), winner);
            assert.equal(h.cloud.get(timedPath), winner);
            assert.deepEqual(s.risks, []);
            assert.deepEqual(h.kv.get("daily-folio-risks-" + h.binding), []);
            assert(!h.kv.get("daily-folio-review-" + h.binding));
            assert.deepEqual(await s.store.loadGuard(), []);
            assert.deepEqual(h.notices, []);
            assert.equal(s.busy, false);
            assert(!s.bar.classList.contains("is-syncing"));
          }
        });
test("0.8.14 repeated automatic scans settle with a clickable cloud", async (t) => {
  const h = await upgradeFixture(t, pair999, pair287, evening, evening);
  const s = await restartQueue(h);
  const settings = h.doc.body.createDiv();
  s.ui.controls(settings, () => {});
  const containerEl = h.doc.body.createDiv();
  const icon = containerEl.createDiv();
  icon.addClass("df-sync-icon");
  h.leaves["daily-folio"].push({ view: { containerEl } });
  for (let i = 0; i < 3239; i++) {
    h.disk.set(i + ".md", "equal");
    h.cloud.set(i + ".md", "equal");
  }
  const observed = [];
  const paint = s.paint.bind(s);
  s.paint = () => {
    paint();
    observed.push([s.progress, icon.classList.contains("is-syncing")]);
  };
  const logs = s.log.length;
  for (let i = 0; i < 2; i++) {
    s.trigger("timer");
    await s.running;
    for (const el of [s.bar, icon]) {
      assert(!el.classList.contains("is-syncing"));
      assert(!el.classList.contains("has-conflicts"));
      assert.equal(el.getAttribute("aria-label"), "已同步");
    }
    assert.equal(settings.querySelector("small").textContent, "已同步");
    assert(!s.busy);
    assert.equal(s.log.length, logs);
  }
  assert(observed.some(([text]) => /已跳过 3240 .*剩余 0/.test(text)));
  assert.equal(h.doc.querySelectorAll("aside").length, 0);
  s.bar.click();
  assert.match(h.doc.body.textContent, /待同步 0 项/);
  s.ui.dialog.close();

  assertIdle(h);
});
for (const mode of [
  "session",
  "scan",
  "database",
  "local",
  "guarded",
  "incomplete",
]) {
  test("0.8.14 durable protection " + mode, async (t) => {
    const h = await upgradeFixture(t, pair999, pair287, evening, early);
    const key = (name) => "daily-folio-" + name + "-" + h.binding;
    if (mode === "scan") await h.sync.store.writeGuard(["*"]);
    if (mode === "database") await h.sync.store.requireRecovery(true);
    if (mode === "local") h.kv.set(key("recovery"), true);
    if (mode === "guarded") h.kv.get(key("risks"))[0].guarded = true;
    if (mode === "incomplete") h.kv.set(key("review"), true);
    if (mode === "session") {
      h.sync.busy = true;
      h.kv.set(key("session"), "active");
    }
    for (let i = 0; i < 2; i++) {
      const s = await restartQueue(h);
      assertIdle(h);
      assert.equal((await s.store.listBackups()).length, 2);
      assert.equal(h.disk.get(timedPath), pair999);
      assert.equal(h.cloud.get(timedPath), pair999);
    }
  });
}
test("0.8.14 failed process after disk write cannot promote sync mtime", async (t) => {
  const h = await upgradeFixture(t, pair999, pair287, early, evening, true);
  const vault = h.pl.app.vault;
  const processFile = vault.process;
  Object.getPrototypeOf(vault).process = async (...args) => {
    await processFile.apply(vault, args);
    h.mtimes.set(timedPath, evening);
    throw Error("after write");
  };
  const failed = await restartQueue(h);
  assert.equal(h.disk.get(timedPath), pair287);
  assert(!failed.busy);
  assert(!failed.bar.classList.contains("is-syncing"));
  assert.equal(failed.bar.dataset.icon, "cloud-alert");
  assert.match(failed.lastError, /after write/);
  Object.getPrototypeOf(vault).process = processFile;
  h.cloud.set(timedPath, pair413);
  const snapshot = h.remote.snapshot;
  h.remote.snapshot = async () => ({
    ...(await snapshot()),
    fileTime: async () => early,
  });
  const s = await restartQueue(h);
  assertIdle(h);
  assert.equal(h.disk.get(timedPath), pair287);
  assert.equal(h.cloud.get(timedPath), pair287);
  const row = (await s.store.listBackups()).find((b) =>
    b.source.includes("远端"),
  );
  assert.equal(h.decode(await s.store.restore(row.key)), pair413);
});
test("0.8.14 open editor delays upgrade until safe", async (t) => {
  const h = await upgradeFixture(t, pair999, pair287, early, evening);
  h.leaves.markdown = [{ view: { file: { path: timedPath } } }];
  const s = await restartQueue(h);
  assert.equal(h.disk.get(timedPath), pair999);
  assert(s.waiting.has(timedPath));
  h.leaves.markdown = [];
  s.trigger("timer");
  await s.running;
  assertIdle(h);
  assert.equal(h.disk.get(timedPath), pair287);
});
for (const committed of [undefined, NaN, evening + 999, evening + 900000]) {
  test("0.8.14 ambiguous review " + committed, async (t) => {
    const h = await upgradeFixture(t, pair999, pair287, evening, committed);
    const s = await restartQueue(h);
    assertIdle(h);
    assert.equal((await s.store.listBackups()).length, 2);
    assert.equal(h.disk.get(timedPath), pair999);
    assert.equal(h.cloud.get(timedPath), pair999);
    assert(!s.busy);
    assert(!s.bar.classList.contains("is-syncing"));
    assert.equal(s.progress, "");
  });
}
test("0.8.14 local copy of previous remote has no independent edit time", async (t) => {
  const h = await upgradeFixture(t, pair999, pair287, evening, early, true);
  h.kv.get("daily-folio-risks-" + h.binding)[0].remote = await h.blobId(
    h.encode(pair999),
  );
  const s = await restartQueue(h);
  assertIdle(h);
  assert.equal(h.cloud.get(timedPath), pair999);
  assert.equal((await s.store.listBackups()).length, 2);
});
test("0.8.14 failed upload ends progress on every surface", async (t) => {
  const h = await boot();
  t.after(h.cleanup);
  const s = h.sync;
  const settings = h.doc.body.createDiv();
  s.ui.controls(settings, () => {});
  const containerEl = h.doc.body.createDiv();
  const icon = containerEl.createDiv();
  icon.addClass("df-sync-icon");
  h.leaves["daily-folio"].push({ view: { containerEl } });
  h.disk.set("a.md", "changed");
  h.remote.publish = async () => {
    throw Error("upload refused");
  };
  await manual(h);
  assert(!s.busy);
  assert.equal(s.progress, "");
  assert.match(s.displayLabel, /同步失败.*upload refused/);
  for (const el of [s.bar, icon]) {
    assert(!el.classList.contains("is-syncing"));
    assert.equal(el.dataset.icon, "cloud-alert");
    assert.equal(el.getAttribute("aria-label"), s.displayLabel);
  }
  assert.equal(settings.querySelector("small").textContent, s.displayLabel);
});

for (const automatic of [true, false])
  for (const recovery of [true, false]) {
    test(
      "0.8.14 complementary journal sections " + automatic + " " + recovery,
      async (t) => {
        const a = "## A\nfirst\n## B\n",
          b = "## A\n## B\nsecond\n";
        const h = await timedFixture(
          t,
          automatic,
          a,
          b,
          early,
          early,
          recovery ? "recovery" : "missing",
        );
        const s = await restartQueue(h);
        if (!automatic) await manual(h);
        assertIdle(h);
        assert.equal(h.disk.get(timedPath), "## A\nfirst\n## B\nsecond\n");
        assert.deepEqual(h.disk, h.cloud);
        const rows = await s.store.listBackups();
        assert.deepEqual(
          new Set(
            await Promise.all(
              rows.map(async (r) => h.decode(await s.store.restore(r.key))),
            ),
          ),
          new Set([a, b]),
        );
      },
    );
    test(
      "0.8.14 overlapping replacement ignores newer remote clock " +
        automatic +
        " " +
        recovery,
      async (t) => {
        const h = await timedFixture(
          t,
          automatic,
          "title\nleft",
          "title\nright",
          early,
          evening,
          recovery ? "recovery" : "missing",
        );
        const s = await restartQueue(h);
        if (!automatic) await manual(h);
        assertIdle(h);
        assert.equal(h.cloud.get(timedPath), "title\nleft");
        assert.deepEqual(h.disk, h.cloud);
        const row = (await s.store.listBackups()).find((b) =>
          b.source.includes("远端"),
        );
        assert.equal(h.decode(await s.store.restore(row.key)), "title\nright");
      },
    );
  }
for (const kind of ["missing", "corrupt", "quota", "upload"]) {
  test("0.8.14 preserve old risk until verified " + kind, async (t) => {
    const h = await upgradeFixture(
      t,
      pair999,
      pair287,
      evening,
      evening,
      false,
      false,
    );
    const key = (n) => "daily-folio-" + n + "-" + h.binding;
    h.kv.set(key("queue"), [timedPath]);
    h.kv.set(key("review"), { queue: [timedPath] });
    const s = await restartQueue(h);
    const store = s.store,
      restore = store.restore.bind(store);
    const publish = h.remote.publish;
    let sent = 0;
    h.remote.publish = async (...args) => {
      sent++;
      if (kind === "upload") throw Error("upload rejected");
      return publish(...args);
    };
    store.restore = async (key) => {
      if (key.includes("远端")) {
        if (kind === "quota") throw Error("backup quota");
        if (kind === "corrupt") return h.encode("bad");
        if (kind === "missing") throw Error("missing bytes");
      }
      return restore(key);
    };
    await manual(h);
    assert.equal(sent, kind === "upload" ? 1 : 0);
    assert.equal(h.disk.get(timedPath), pair999);
    assert.equal(h.cloud.get(timedPath), pair287);
    assert.deepEqual(h.kv.get(key("queue")), [timedPath]);
    assert(h.kv.get(key("review")));
    assert.equal(h.kv.get(key("risks")).length, 1);
    assert(!s.busy);
    assert(!s.bar.classList.contains("is-syncing"));
    assert.match(s.displayLabel, /同步失败/);
    store.restore = restore;
    h.remote.publish = publish;
    await manual(h);
    assertIdle(h);
    assert.equal(h.cloud.get(timedPath), pair999);
    assert(!h.kv.get(key("review")));
    assert.deepEqual(h.kv.get(key("risks")), []);
  });
}
test("0.8.14 binary collision and local deletion recover exact remote bytes after restart", async (t) => {
  const h = await boot({
    automatic: true,
    diskFiles: { "a.png": "old", "b.md": "old", "safe.md": "old" },
  });
  t.after(() => {
    h.sync.unload();
    h.cleanup();
  });
  h.disk.set("a.png", "\0left\0");
  h.disk.delete("b.md");
  h.disk.set("safe.md", "another");
  h.cloud.set("a.png", "\0right\0");
  h.cloud.set("b.md", "remote");
  h.sync.trigger("timer");
  await h.sync.running;
  assertIdle(h);
  assert.deepEqual(h.cloud, h.disk);
  const s = await restartQueue(h);
  assertIdle(h);
  const rows = await s.store.listBackups();
  for (const [path, bytes] of [
    ["a.png", "\0right\0"],
    ["b.md", "remote"],
  ]) {
    const row = rows.find((r) => r.path === path && r.source.includes("远端"));
    assert.equal(row.version, await h.blobId(h.encode(bytes)));
    assert.deepEqual(await s.store.restore(row.key), h.encode(bytes));
  }
});
