const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
require("fake-indexeddb/auto");
const clientId = process.env.FOLIO_GITHUB_CLIENT_ID || "Iv23lirlF54EwsJEjnmc";
const slug = process.env.FOLIO_GITHUB_APP_SLUG || "daily-folio";
for (const method of ["PAT", "device"])
  test(
    `compiled settings → ${method} → cancel → confirm → pull → offline → disable, without live credentials`,
    run.bind(null, method),
  );
test(
  "desktop Git vault detects upstream automatically in the distributed bundle",
  run.bind(null, "git"),
);
test(
  "mobile keeps Git worktrees intact without loading Node modules",
  run.bind(null, "mobile-git"),
);
for (const mode of ["unbound", "changed", "equal", "review"])
  test("upgrade without reviewed headings " + mode, run.bind(null, mode));
for (const mode of [
  "current",
  "legacy",
  "drift",
  "armed",
  "missing",
  "scope",
  "offline",
  "draft",
  "reverse",
  "pending",
  "missing-drift",
  "missing-legacy",
  "equal",
])
  test("startup recovery " + mode, run.bind(null, "startup-" + mode));
async function run(method, t) {
  const { window } = new JSDOM("<main></main>", { pretendToBeVisual: true });
  global.window = window;
  t.after(() => window.close());
  const doc = window.document;
  const proto = window.HTMLElement.prototype;
  proto.empty = function () {
    this.replaceChildren();
  };
  proto.setText = function (v) {
    this.textContent = v;
  };
  proto.createEl = function (tag, opt = {}) {
    const node = doc.createElement(tag);
    node.textContent = opt.text ?? "";
    node.className = opt.cls ?? "";
    for (const k of ["value", "type", "placeholder", "href"])
      if (opt[k]) node[k] = opt[k];
    for (const [k, v] of Object.entries(opt.attr || {}))
      node.setAttribute(k, v);
    this.append(node);
    return node;
  };
  for (const name of ["Div", "Span"])
    proto["create" + name] = function (opt) {
      return this.createEl(name.toLowerCase(), opt);
    };
  proto.addClass = function (k) {
    this.classList.add(k);
  };
  proto.toggleClass = function (k, v) {
    this.classList.toggle(k, v);
  };
  const commands = new Map(),
    settings = new Map(),
    secrets = new Map(),
    notices = [],
    requests = [],
    disk = new Map(),
    events = new Set();
  let stalled = false,
    moved = false;
  const blob = Buffer.from("hello");
  const id = require("node:crypto")
    .createHash("sha1")
    .update("blob 5\0hello")
    .digest("hex");
  class Plugin {
    addCommand(c) {
      commands.set(c.id, c.callback);
    }
    removeCommand(id) {
      commands.delete(id);
    }
    addStatusBarItem() {
      return doc.body.createDiv();
    }
    registerView() {}
    addRibbonIcon() {}
    registerInterval() {}
    registerEvent() {}
    addSettingTab(s) {
      this.settings = s;
    }
  }
  let opened = 0;
  class Vault {
    async process(file, transform) {
      const next = transform(disk.get(file.path));
      disk.set(file.path, next);
      return next;
    }
  }
  const fake = {
    Vault,
    Plugin,
    PluginSettingTab: class {},
    Setting: class {
      constructor(el) {
        this.row = el.createDiv({ cls: "setting-item" });
      }
      setName(text) {
        this.row.setText(text);
        return this;
      }
      addToggle(cb) {
        cb({ setValue: () => ({ onChange: () => {} }) });
        return this;
      }
    },
    ItemView: class {},
    Platform: {},
    setIcon: (el, k) => (el.dataset.icon = k),
    Modal: class {
      modalEl = doc.createElement("aside");
      contentEl = this.modalEl.createDiv();
      setTitle(v) {
        this.modalEl.title = v;
      }
      open() {
        opened++;
        doc.body.append(this.modalEl);
      }
      close() {
        this.modalEl.remove();
        this.onClose?.();
      }
    },
    Notice: class {
      constructor(s) {
        notices.push(s);
      }
    },
    requestUrl: async (req) => {
      const url = new URL(req.url);
      requests.push(url.pathname);
      if (stalled) return new Promise(() => {});
      if (url.host === "github.com") {
        assert.equal(method, "device");
        assert.equal(req.headers?.Authorization, undefined);
        const body = JSON.parse(req.body);
        assert.equal(body.client_id, clientId);
        assert(!body.client_secret);
        const reply = (data) => ({
          status: 200,
          headers: {},
          text: JSON.stringify(data),
        });
        if (url.pathname === "/login/device/code")
          return reply({
            user_code: "FOLI-TEST",
            device_code: "temporary-device",
            interval: 0.01,
            expires_in: 90,
          });
        assert.equal(url.pathname, "/login/oauth/access_token");
        assert.equal(body.device_code, "temporary-device");
        assert(doc.body.textContent.includes("FOLI-TEST"));
        assert(doc.querySelector('a[href="https://github.com/login/device"]'));
        return reply({
          access_token: "demo-token",
          refresh_token: "demo-refresh",
          expires_in: 28800,
        });
      }
      assert.equal(url.host, "api.github.com");
      assert.equal(req.headers.Authorization, "Bearer demo-token");
      const repo = {
        full_name: "owner/notes",
        private: true,
        default_branch: "main",
        permissions: { push: true },
      };
      const routes = {
        "/user/installations": { installations: [{ id: 7 }] },
        "/user/installations/7/repositories": { repositories: [repo] },
        "/user/repos": [repo, { ...repo, full_name: "owner/second" }],
        "/repos/owner/notes/branches": [
          { name: "dev/notes" },
          { name: "main" },
        ],
        "/repos/owner/notes/git/ref/heads/dev/notes": {
          object: { sha: "dev" },
        },
        "/repos/owner/notes/git/commits/dev": { tree: { sha: "devtree" } },
        "/repos/owner/notes/git/trees/devtree": { tree: [] },
        "/repos/owner/notes/git/commits/changed": { tree: { sha: "tree" } },
        "/repos/owner/notes": repo,
        "/repos/owner/notes/git/ref/heads/main": {
          object: { sha: moved ? "changed" : "h" },
        },
        "/repos/owner/notes/git/commits/h": { tree: { sha: "tree" } },
        "/repos/owner/notes/git/trees/tree": {
          tree: [{ type: "blob", path: "phone.md", mode: "100644", sha: id }],
        },
      };
      return {
        status: 200,
        text: JSON.stringify(routes[url.pathname]),
        arrayBuffer: Uint8Array.from(blob).buffer,
        headers: {},
      };
    },
  };
  const bundle = {};
  const stores = new Function(
    "module",
    "require",
    fs.readFileSync(process.env.FOLIO_BUNDLE || "main.js", "utf8") +
      "\nreturn {DeviceStore,emptyState}",
  )(bundle, (k) => {
    if (k === "obsidian") return fake;
    assert.equal(method, "git", "unexpected desktop dependency: " + k);
    return require(k);
  });
  const p = new bundle.exports.default();
  p.app = {
    workspace: {
      containerEl: doc.body,
      onLayoutReady: (fn) => fn(),
      getLeavesOfType: () => [],
    },
    loadLocalStorage: (k) => structuredClone(settings.get(k)),
    saveLocalStorage: (k, v) => settings.set(k, structuredClone(v)),
    secretStorage: {
      getSecret: (k) => secrets.get(k),
      setSecret: (k, v) => secrets.set(k, v),
    },
    vault: {
      configDir: ".obsidian",
      on(k, fn) {
        events.add(fn);
        return fn;
      },
      offref: (fn) => events.delete(fn),
      getFileByPath: (path) => (disk.has(path) ? { path } : null),
      getMarkdownFiles: () => [],
      createBinary: async (k, data) =>
        disk.set(k, Buffer.from(data).toString()),
      adapter: {
        exists: async (p) => disk.has(p),
        stat: async (p) =>
          disk.has(p) ? { type: "file", mtime: 1, size: 5 } : null,
        list: async () => ({ files: [...disk.keys()], folders: [] }),
        process: async (p, update) => disk.set(p, update(disk.get(p))),
        writeBinary: async (p, data) =>
          disk.set(p, Buffer.from(data).toString()),
        readBinary: async (p) => new TextEncoder().encode(disk.get(p)).buffer,
      },
    },
  };
  Object.setPrototypeOf(p.app.vault, Vault.prototype);
  const upgrade = ["unbound", "changed", "equal", "review"].includes(method);
  const binding = crypto.randomUUID();
  if (method.startsWith("startup-")) {
    const mode = method.slice(8),
      path = "daily/2027-01-01.md";
    const short = "甲".repeat(95) + "ab",
      long = short + "\n" + "丙".repeat(237);
    const hash = (text) =>
      require("node:crypto")
        .createHash("sha1")
        .update("blob " + Buffer.byteLength(text) + "\0" + text)
        .digest("hex");
    const key = (name) => "daily-folio-" + name + "-" + binding;
    const draft = "daily-folio-section:" + path + ":body";
    const oldLog = "21:24:40 · 检查 1 项，上传 0 项，需确认 1 项";
    t.mock.method(Date, "now", () => Date.parse("2027-01-01T21:28:00+08:00"));
    disk.set(path, mode === "equal" ? short : long);
    assert.equal(Buffer.byteLength(short), 287);
    assert.equal(Buffer.byteLength(long), 999);
    let cloud = short,
      head = "abcdef1",
      uploads = 0,
      scans = 0,
      layout;
    const containerEl = doc.body.createDiv(),
      icon = containerEl.createDiv();
    icon.addClass("df-sync-icon");
    icon.title = "需确认 1 项";
    p.app.workspace.onLayoutReady = (fn) => {
      layout = fn;
    };
    p.app.workspace.getLeavesOfType = (type) =>
      type === "daily-folio" ? [{ view: { containerEl } }] : [];
    p.app.vault.adapter.stat = async (k) =>
      disk.has(k)
        ? {
            type: "file",
            mtime: Date.parse("2027-01-01T20:52:20+08:00"),
            size: Buffer.byteLength(disk.get(k)),
          }
        : null;
    settings.set("daily-folio-settings", {
      sections: ["日记"],
      startup: false,
    });
    settings.set("daily-folio-sync", {
      binding,
      enabled: true,
      confirmed: true,
      automatic: mode.endsWith("legacy") ? undefined : true,
      repo: "owner/notes",
      branch: "main",
      secret: "test",
    });
    secrets.set("test", JSON.stringify({ access_token: "demo-token" }));
    settings.set(key("queue"), [path]);
    settings.set(key("review"), { queue: [] });
    settings.set(key("risks"), [
      {
        path,
        local: hash(mode.endsWith("drift") ? "old left" : long),
        remote: hash(mode.endsWith("drift") ? "old right" : short),
        manualOnly: false,
        recovery: true,
        reason: "共同基线未核实，无法区分新增和删除，请选择版本",
        interrupted: true,
        mergeable: true,
        guarded: !mode.endsWith("legacy"),
      },
    ]);
    settings.set(key("log"), [oldLog]);
    if (mode === "draft")
      settings.set(draft, { text: "not saved", initial: long });
    if (mode === "offline") settings.set(key("offline"), true);
    if (!mode.startsWith("missing") && mode !== "scope" && mode !== "equal") {
      const store = new stores.DeviceStore(binding),
        state = stores.emptyState();
      state.initialized = true;
      state.base.set(path, hash(short));
      await store.save(state);
      if (mode === "armed") await store.writeGuard(["*"]);
      await store.close();
    }
    if (mode === "pending")
      settings.set(key("pending-writes"), [[path, hash(long)]]);
    if (mode === "scope") disk.set("extra.md", "not approved");
    fake.requestUrl = async (req) => {
      const url = new URL(req.url),
        route = url.pathname.replace("/repos/owner/notes/", "");
      const reply = (data) => ({
        status: 200,
        headers: {},
        text: JSON.stringify(data),
      });
      requests.push(route);
      if (route === "git/ref/heads/main")
        return reply({ object: { sha: head } });
      if (route === "git/commits/" + head)
        return reply({ tree: { sha: "tree" } });
      if (route === "git/trees/tree") {
        scans++;
        return reply({
          tree: [
            {
              type: "blob",
              mode: "100644",
              path,
              sha: hash(cloud),
              size: Buffer.byteLength(cloud),
            },
          ],
        });
      }
      if (route === "commits")
        return reply([
          {
            sha: "1234567",
            commit: {
              committer: {
                date: ["pending", "reverse"].includes(mode)
                  ? "2027-01-01T13:00:00Z"
                  : "2027-01-01T10:20:13Z",
              },
            },
          },
        ]);
      if (route === "commits/1234567")
        return reply({
          sha: "1234567",
          files: [{ filename: path, sha: hash(cloud) }],
        });
      if (route === "git/blobs/" + hash(cloud))
        return {
          ...reply({}),
          arrayBuffer: new TextEncoder().encode(cloud).buffer,
        };
      if (route === "git/blobs") {
        const data = Buffer.from(
          JSON.parse(req.body).content,
          "base64",
        ).toString();
        assert.equal(data, long);
        return reply({ sha: hash(data) });
      }
      if (route === "git/trees") {
        assert.equal(JSON.parse(req.body).tree[0].sha, hash(long));
        return reply({ sha: "next-tree" });
      }
      if (route === "git/commits") return reply({ sha: "abcdef2" });
      if (route === "git/refs/heads/main") {
        assert.equal(req.method, "PATCH");
        uploads++;
        head = "abcdef2";
        cloud = long;
        return reply({});
      }
      throw Error(route);
    };
    const launch = async (plugin) => {
      await plugin.onload();
      const el = doc.body.createDiv();
      plugin.settings
        .getSettingDefinitions()
        .at(-1)
        .items[0].render({
          settingEl: el,
          addToggle: (fn) => fn({ setValue: () => ({ onChange: () => {} }) }),
        });
      assert(!plugin.sync.ready);
      layout();
      const s = plugin.sync;
      for (let n = 0; n < 200 && !s.ready; n++)
        await new Promise((r) => setTimeout(r, 5));
      assert(s.ready);
      await s.running;
      t.diagnostic(
        JSON.stringify({
          mode,
          scans,
          uploads,
          status: s.status,
          label: s.displayLabel,
          error: s.lastError,
          log: s.log[0],
          opened,
        }),
      );
      assert(!s.busy);
      assert(!opened);
      if (["draft", "scope", "offline"].includes(mode)) {
        assert.equal(uploads, 0);
        assert.equal(cloud, short);
        assert.equal(settings.get(key("risks")).length, 1);
        if (mode === "draft") assert.match(s.displayLabel, /草稿/);
        if (mode === "offline") assert.equal(scans, 0);
        if (mode === "scope") {
          assert.equal(s.status, "等待确认");
          assert.match(s.log[0], /启动复核暂停/);
        }
        return;
      }
      const remoteWins = ["reverse", "equal"].includes(mode);
      assert.equal(uploads, remoteWins ? 0 : 1);
      assert.equal(scans, 1);
      assert.equal(settings.get(key("log")).length, 2);
      assert.equal(s.scopePaused, false);
      assert(!s.awaitingUser);
      assert.equal(cloud, remoteWins ? short : long);
      assert.equal(disk.get(path), cloud);
      assert.deepEqual(settings.get(key("queue")), []);
      assert.deepEqual(settings.get(key("risks")), []);
      assert(!settings.get(key("review")));
      assert.match(settings.get(key("log"))[0], /启动复核 · 检查/);
      if (mode !== "equal") {
        const other = remoteWins ? long : short;
        const row = (await s.store.listBackups()).find(
          (r) => r.version === hash(other),
        );
        assert.equal(
          new TextDecoder().decode(await s.store.restore(row.key)),
          other,
        );
      }
      assert.match(s.pendingSummary, /待同步 0 项$/);
      for (const e of [icon, s.bar]) {
        assert.equal(e.getAttribute("aria-label"), "已同步");
        assert(!e.classList.contains("is-syncing"));
      }
      assert.equal(el.querySelector("small").textContent, "已同步");
    };
    try {
      await launch(p);
    } finally {
      p.onunload();
    }
    if (!["draft", "scope", "offline"].includes(mode)) {
      const next = new bundle.exports.default();
      next.app = p.app;
      try {
        await launch(next);
        assert(scans <= 2);
      } finally {
        next.onunload();
      }
    }
    return;
  }
  if (upgrade) {
    settings.set("daily-folio-settings", { sections: ["日记"] });
    if (method !== "unbound") {
      settings.set("daily-folio-sync", {
        binding,
        enabled: true,
        confirmed: true,
        automatic: false,
      });
      const state = stores.emptyState();
      state.initialized = true;
      for (let i = 0; i < 2023; i++) {
        disk.set(i + ".md", "hello");
        state.base.set(i + ".md", id);
      }
      settings.set("daily-folio-queue-" + binding, [...disk.keys()]);
      if (method === "review") {
        settings.set("daily-folio-review-" + binding, true);
        settings.set("daily-folio-risks-" + binding, [
          { path: "0.md", reason: "远端已删除" },
        ]);
      }
      const store = new stores.DeviceStore(binding);
      await store.save(state);
      store.close();
    }
  }
  await p.onload();
  t.after(() => p.onunload());
  const row = p.settings.getSettingDefinitions().at(-1).items[0];
  let toggle;
  row.render({
    settingEl: doc.body.createDiv(),
    addToggle: (fn) =>
      fn({ setValue: () => ({ onChange: (cb) => (toggle = cb) }) }),
  });
  const initial = events.size;
  const wait = async (fn) => {
    for (let i = 0; i < 100; i++) {
      if (fn()) return;
      await new Promise((r) => setTimeout(r, 5));
    }
    assert.fail("waiting for UI " + doc.body.textContent + " " + notices);
  };
  const find = (s) =>
    [...doc.querySelectorAll("button")].find((b) => b.textContent === s);
  const click = async (s) => {
    await wait(() => find(s) && !find(s).disabled);
    find(s).click();
  };
  if (upgrade) {
    const s = p.sync;
    assert(!settings.has("daily-folio-reviewed-headings"));
    if (method === "unbound") {
      assert(!p.protectedEditor("0.md"));
      assert(!s.c.automatic);
      return;
    }
    await wait(() => s.ready);
    if (method === "review") {
      assert(s.awaitingUser);
      assert.equal(s.risks[0].path, "0.md");
      return;
    }
    const files = new Map(s.state.base);
    const uploaded = [];
    if (method === "changed") {
      disk.set("0.md", "world");
      const changedAt = Date.now();
      const stat = p.app.vault.adapter.stat;
      p.app.vault.adapter.stat = async (path) =>
        path === "0.md"
          ? { type: "file", mtime: changedAt, size: 5 }
          : stat(path);
    }
    s.connection = async () => ({
      safe: async () => {},
      remote: {
        snapshot: async () => ({ head: "head", files }),
        read: async () => blob,
        verifyHead: async () => {},
        publish: async (_, outgoing, read) => {
          for (const path of outgoing.keys())
            uploaded.push([path, Buffer.from(await read(path)).toString()]);
          return "next";
        },
      },
    });
    if (method === "changed") {
      s.ui.reviewRisks = async () => assert.fail("unexpected review");
    }
    s.trigger("manual");
    await s.running;
    t.diagnostic(s.status + " " + s.pendingSummary);
    assert.equal(s.waiting.size, 0);
    assert.deepEqual(settings.get("daily-folio-queue-" + binding), []);
    assert(!settings.has("daily-folio-reviewed-headings"));
    if (method === "changed") {
      assert.equal(s.label, "已同步");
      assert.deepEqual(uploaded, [["0.md", "world"]]);
      assert.notEqual(s.state.base.get("0.md"), id);
    } else {
      assert.equal(s.state.base.get("0.md"), id);
      assert.deepEqual(uploaded, []);
    }
    assert.match(s.pendingSummary, /待同步 0 项/);
    return;
  }
  toggle(true);
  assert.equal(requests.length, 0);
  assert(!commands.has("sync"));
  if (method === "git" || method === "mobile-git") {
    fake.Platform.isDesktopApp = fake.Platform.isDesktop = method === "git";
    fake.Platform.isMobile = method === "mobile-git";
    assert.equal(p.sync.canGit, method === "git");
    let workspace;
    if (method === "git") {
      fake.FileSystemAdapter = class {
        getBasePath() {
          return process.cwd();
        }
      };
      Object.setPrototypeOf(
        p.app.vault.adapter,
        fake.FileSystemAdapter.prototype,
      );
      const { git } = await p.sync.desktop(p.sync.c, () => {});
      const dir = fs.mkdtempSync(
        require("node:path").join(require("node:os").tmpdir(), "folio-ui-"),
      );
      const g = (...args) => git.git(dir, ...args);
      await g("init", "-b", "master");
      await g(
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "--allow-empty",
        "-m",
        "initial",
      );
      workspace = { g, identity: () => git.identity(dir) };
    }
    disk.set(".git", "gitdir: example");
    let attempts = 0;
    p.sync.desktop = async () => ({
      root: "/mock",
      git: {
        repository: () => ({
          snapshot: async () => ({ head: "head", files: new Map() }),
        }),
        safePath: async () => {},
        identity: async () => {
          attempts++;
          return workspace.identity();
        },
      },
    });
    await click("开始配置");
    await wait(() => doc.querySelector("aside"));
    assert(!doc.querySelector('[aria-label="同步引擎"]'));
    assert(!find("使用 GitHub 登录"));
    if (p.sync.canGit) {
      await wait(() => find("重新检测"));
      assert(doc.body.textContent.includes("尚未添加远端"));
      await workspace.g(
        "remote",
        "add",
        "origin",
        "git@github.com:owner/notes.git",
      );
      await click("重新检测");
      await wait(() => find("确认同步"));
      assert(doc.body.textContent.includes("owner/notes"));
      assert(doc.body.textContent.includes("同名远端分支 · origin/master"));
      assert.equal(attempts, 2);
    } else {
      assert(doc.body.textContent.includes("移动端无法调用系统 Git"));
      assert(!doc.body.textContent.includes("独立笔记库"));
      assert.equal(attempts, 0);
    }
    assert.equal(requests.length, 0);
    assert(!p.sync.c.binding);
    assert(!p.sync.active);
    return;
  }
  await click("开始配置");
  await wait(() => doc.querySelector("input[type=password]"));
  assert(!doc.querySelector('[aria-label="同步引擎"]'));
  assert(!find("读取本机上游分支"));
  const client = doc.querySelector('[placeholder="联调时填写公开 Client ID"]');
  assert.equal(client.value, clientId);
  assert(client.parentElement.hidden);
  assert(
    doc.querySelector(
      `a[href="https://github.com/apps/${encodeURIComponent(slug)}/installations/new"]`,
    ),
  );
  if (method === "device") {
    await click("使用 GitHub 登录");
  } else {
    doc.querySelector("input[type=password]").value = "demo-token";
    await click("使用令牌");
  }
  const pick = (select, value) => {
    select.value = value;
    select.dispatchEvent(new window.Event("change"));
  };
  await wait(
    () => doc.querySelector('select[aria-label="仓库"]')?.options.length >= 2,
  );
  const repoSelect = doc.querySelector('select[aria-label="仓库"]');
  const branches = doc.querySelector('select[aria-label="分支"]');
  if (method === "PAT") {
    assert(!repoSelect.value);
    assert(branches.disabled);
    pick(repoSelect, "owner/notes");
  }
  await wait(() => find("确认同步"));
  assert.equal(repoSelect.value, "owner/notes");
  assert.equal(branches.value, "main");
  assert(!find("验证连接"));
  assert(!find("检查全库差异"));
  assert.equal(doc.querySelectorAll("aside button.mod-cta").length, 1);
  assert(!p.sync.c.binding);
  assert.equal(disk.size, 0);
  assert.equal(events.size, initial);
  assert(!commands.has("sync"));
  pick(branches, "dev/notes");
  assert(!find("确认同步"));
  await wait(() => find("确认同步"));
  assert(doc.body.textContent.includes("远端变更 0"));
  pick(branches, "dev/notes");
  pick(branches, "main");
  await wait(() => find("确认同步"));
  assert(doc.body.textContent.includes("远端变更 1"));
  if (method === "PAT") moved = true;
  await click("确认同步");
  if (moved) {
    await wait(() => doc.body.textContent.includes("文件在预览后发生变化"));
    assert.equal(disk.size, 0);
    p.sync.ui.dialog.close();
    await wait(() => !p.sync.busy);
    assert(!p.sync.active);
    await click("继续同步设置");
    await click("确认同步");
  }
  await wait(() => !p.sync.busy && disk.size === 1);
  assert.equal(disk.get("phone.md"), "hello");
  assert.equal(p.sync.label, "已同步");
  assert.doesNotMatch(
    JSON.stringify([...settings]),
    /demo-token|demo-refresh|temporary-device|FOLI-TEST/,
  );
  assert.equal(doc.querySelector(".df-sync-icon").dataset.icon, "cloud-check");
  const originalSecret = p.sync.c.secret;
  const savedToken = secrets.get(originalSecret);
  const summary = doc.querySelector(".df-sync-summary-link");
  assert.equal(summary.querySelector("small").textContent, "已同步");
  assert.equal(doc.querySelectorAll(".df-sync-controls button").length, 2);
  summary.click();
  assert.equal(p.sync.c.automatic, false);
  const preAuto = requests.length;
  p.sync.trigger("timer");
  assert.equal(requests.length, preAuto);
  await click("开启自动同步");
  await wait(() => p.sync.c.automatic && !p.sync.busy);
  await click("暂停自动同步");
  await wait(() => !p.sync.c.automatic);
  assert.equal(settings.get("daily-folio-sync").automatic, false);
  commands.get("sync")();
  await wait(() => !p.sync.busy);
  assert.equal(p.sync.c.automatic, false);
  await click("开启自动同步");
  await wait(() => p.sync.c.automatic && !p.sync.busy);
  await click("owner/notes · main");
  await wait(() => find("确认同步"));
  assert(!find("使用 GitHub 登录"));
  assert.equal(doc.querySelector('select[aria-label="分支"]').value, "main");
  p.sync.ui.dialog.close();
  assert.equal(secrets.get(originalSecret), savedToken);
  assert(p.sync.active);
  // A partial resolution updates the remaining count without starting another run.
  disk.set("partial.md", "hello");
  p.sync.state.conflicts.set("partial.md", {
    kind: "delete",
    local: id,
    remote: null,
  });
  // Accept the remote side, then check the ordinary online sync loop.
  disk.set(
    "phone.md",
    "<<<<<<< HEAD\nmac\n=======\nhello\n>>>>>>> origin/main",
  );
  p.sync.state.conflicts.set("phone.md", {
    kind: "markers",
    local: "mac",
    remote: id,
  });
  const beforePartial = requests.length;
  commands.get("sync-status")();
  assert(!find("确认删除"));
  await assert.rejects(p.sync.resolve("partial.md", true), /不支持安全删除/);
  assert.equal(disk.get("partial.md"), "hello");
  await click("保留修改");
  await wait(() => doc.body.textContent.includes("1 个文件需要处理"));
  assert.equal(requests.length, beforePartial);
  assert.equal(notices.length, 0);
  disk.delete("partial.md");
  p.sync.ui.dialog.close();
  commands.get("sync-resolve")();
  await click("保留远端");
  await click("编辑合并结果");
  await click("保存并同步");
  await wait(() => !doc.querySelector("aside") && !p.sync.busy);
  assert(!notices.includes("已保存合并结果"));
  assert.equal(disk.get("phone.md"), "hello");
  assert.equal(p.sync.label, "已同步");
  assert.equal(p.sync.state.conflicts.size, 0);
  assert.equal(
    requests
      .slice(beforePartial)
      .filter((path) => path.endsWith("/git/ref/heads/main")).length,
    1,
  );
  // Use controlled webview timers so no real retry waits or network calls are needed.
  const timers = new Map();
  const set = window.setTimeout.bind(window),
    clear = window.clearTimeout.bind(window);
  let timerId = -10;
  window.setTimeout = (fn, ms, ...args) => {
    if (![3000, 5000, 6001, 10000, 30000].includes(ms))
      return set(fn, ms, ...args);
    const id = --timerId;
    timers.set(id, { fn, ms });
    return id;
  };
  window.clearTimeout = (id) => {
    if (!timers.delete(id)) clear(id);
  };
  const due = (ms) => [...timers.values()].filter((item) => item.ms === ms);
  const fire = (ms) => {
    const [id, { fn }] = [...timers].find(([, item]) => item.ms === ms);
    timers.delete(id);
    fn();
  };
  const change = [...events][initial + 1];
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  t.mock.method(performance, "now", () => Date.now());
  change({ path: "phone.md" });
  change({ path: "phone.md" });
  assert.equal(due(30000).length, 1);
  fire(30000);
  await wait(() => !p.sync.busy);
  // A simulated slow scan on each side of one bulk review. Both limits fire.
  const adapter = p.app.vault.adapter;
  const originalList = adapter.list;
  let reverse = false;
  adapter.list = async (dir) => {
    const listing = await originalList(dir);
    reverse = !reverse;
    if (reverse) listing.files.reverse();
    return listing;
  };
  const savedState = p.sync.state;
  const originalConnection = p.sync.connection;
  const base = new Map(savedState.base);
  for (let i = 0; i < 11; i++) base.set("old" + i, id);
  for (let i = 0; i < 90; i++) disk.set("add" + i, "hello");
  p.sync.state = {
    base,
    initialized: true,
    stamps: new Map(),
    conflicts: new Map(),
  };
  let writes = 0;
  p.sync.connection = async () => ({
    safe: async () => {},
    remote: {
      snapshot: async () => {
        await new Promise((resolve) => window.setTimeout(resolve, 6001));
        return { head: "bulk", files: new Map(base) };
      },
      verifyHead: async (head) => assert(["bulk", "done"].includes(head)),
      read: async () => new Uint8Array(blob),
      publish: async () => {
        writes++;
        return "done";
      },
    },
  });
  const slow = async () => {
    await wait(() => due(6001).length);
    assert.equal(due(5000).length, 0);
    fire(6001);
  };
  const prior = opened;
  p.sync.trigger("timer");
  await slow();
  await wait(() => !p.sync.busy);
  assert.equal(opened, prior);
  assert.equal(p.sync.label, "待审查");
  assert.equal(summary.querySelector("small").textContent, "待审查");
  assert.equal(doc.querySelector(".df-sync-icon").dataset.icon, "cloud-alert");
  summary.click();
  await slow();
  await wait(() => find("确认同步"));
  assert.equal(
    doc.querySelector('select[aria-label="同步策略"]').options.length,
    1,
  );
  p.sync.ui.dialog.close();
  await wait(() => !p.sync.busy);
  p.sync.trigger("timer");
  assert(!p.sync.busy);
  assert.equal(writes, 0);
  fake.Platform.isMobile = true;
  commands.get("sync-status")();
  await click("仅本次允许");
  await slow();
  await wait(() => find("确认同步"));
  p.sync.ui.dialog.close();
  await wait(() => !p.sync.busy);
  commands.get("sync")();
  assert(find("仅本次允许"));
  p.sync.ui.dialog.close();
  fake.Platform.isMobile = false;
  const beforeManual = opened;
  doc.querySelector(".df-sync-icon").click();
  await slow();
  await click("确认同步");
  await slow();
  assert.equal(opened, beforeManual + 1);
  await wait(() => !p.sync.busy);
  adapter.list = originalList;
  assert.equal(opened, beforeManual + 1);
  assert.equal(writes, 1);
  assert.equal(notices.length, 0);
  p.sync.connection = originalConnection;
  p.sync.state = savedState;
  for (let i = 0; i < 90; i++) disk.delete("add" + i);
  fake.Platform.isMobile = true;
  doc.querySelector(".df-sync-summary-link").click();
  await click("同步设置");
  await wait(() => find("断开连接"));
  assert(doc.querySelector("aside").textContent.includes("允许移动网络同步"));
  assert(!doc.querySelector("aside .df-sync-exclusions").open);
  assert(
    !doc.querySelector(".df-sync-controls").textContent.includes("断开连接"),
  );
  p.sync.ui.dialog.close();
  const mobileRows = p.settings.getSettingDefinitions()[0].items;
  assert(mobileRows.some((r) => r.name === "模板文件"));
  assert(mobileRows.some((r) => r.name === "日记模板"));
  change({ path: "phone.md" });
  assert.equal(due(3000).length, 1);
  const before = requests.length;
  fire(3000);
  assert.equal(p.sync.label, "等待 Wi-Fi");
  assert.equal(requests.length, before);
  window.navigator.connection = { type: "wifi" };
  let held = 0,
    deniedOnce = true;
  window.navigator.wakeLock = {
    async request(type) {
      assert.equal(type, "screen");
      if (deniedOnce) {
        deniedOnce = false;
        throw Error("NotAllowedError");
      }
      held++;
      const lock = new window.EventTarget();
      lock.release = async () => {
        held--;
        lock.dispatchEvent(new window.Event("release"));
      };
      return lock;
    },
  };
  stalled = true;
  for (let i = 0; i < 2; i++) {
    if (i === 0) doc.querySelector(".df-sync-controls .df-sync-manual").click();
    else commands.get("sync")();
    p.sync.trigger("timer");
    await wait(() => due(10000).length === 1);
    assert.equal(requests.length, before + i + 1);
    assert.equal(due(5000).length, 0);
    assert(!doc.querySelector("aside"));
    commands.get("sync-status")();
    const panelAction = doc.querySelector("aside .df-sync-manual");
    assert(panelAction.disabled);
    assert.equal(panelAction.textContent, "同步中…");
    assert(find("取消本次同步"));
    await click("收起");
    assert(!doc.querySelector("aside"));
    assert(!doc.body.textContent.includes("亮屏"));
    const action = doc.querySelector(".df-sync-controls .df-sync-manual");
    assert(action.disabled);
    assert(!action.classList.contains("mod-cta"));
    assert.equal(action.textContent, "同步中…");
    action.click();
    assert.equal(requests.length, before + i + 1);
    assert.equal(held, i === 0 ? 0 : 1);
    Object.defineProperty(doc, "hidden", { configurable: true, value: true });
    doc.dispatchEvent(new window.Event("visibilitychange"));
    await wait(() => held === 0);
    delete doc.hidden;
    doc.dispatchEvent(new window.Event("visibilitychange"));
    await wait(() => held === 1);
    fire(10000);
    await wait(() => !p.sync.busy);
    assert(!find("稍后同步"));
    assert.equal(held, 0);
    assert(!action.disabled);
  }
  assert.equal(p.sync.label, "离线使用");
  p.sync.trigger("timer");
  assert.equal(requests.length, before + 2);
  assert.equal(notices.length, 1);
  notices.length = 0;
  stalled = false;
  window.navigator.wakeLock.request = async () => {
    throw Error("denied");
  };
  commands.get("sync-status")();
  doc.querySelector("aside .df-sync-manual").click();
  assert(doc.querySelector(".df-sync-controls .df-sync-manual").disabled);
  await wait(() => !p.sync.busy);
  assert.equal(p.sync.label, "已同步");
  assert(!doc.querySelector(".df-sync-controls .df-sync-manual").disabled);
  commands.get("sync-offline")();
  assert.equal(p.sync.label, "离线使用");
  // Resolve in offline mode so only the explicit save writes the in-memory vault.
  const marked =
    "top\n<<<<<<< HEAD\nmac\n=======\nphone\n>>>>>>> origin/main\nend";
  disk.set("phone.md", marked);
  p.sync.state.conflicts.set("phone.md", {
    kind: "markers",
    local: "old",
    remote: id,
  });
  commands.get("sync-status")();
  await click("解决冲突");
  await wait(() => find("保留本地"));
  assert(find("编辑合并结果").disabled);
  await click("保留本地");
  await click("编辑合并结果");
  const editor = () => doc.querySelector('textarea[aria-label="合并结果"]');
  await wait(() => editor()?.value === "top\nmac\nend");
  await click("重新选择");
  await click("保留远端");
  await click("编辑合并结果");
  await wait(() => editor()?.value === "top\nphone\nend");
  // Select the editor's cancel button, not the one in the hidden comparison view.
  const cancel = [...doc.querySelectorAll("button")].find(
    (b) => b.textContent === "取消" && !b.closest("[hidden]"),
  );
  cancel.click();
  await wait(() => !doc.querySelector("aside"));
  assert.equal(disk.get("phone.md"), marked);
  commands.get("sync-resolve")();
  await click("保留两边（本地在前）");
  await click("编辑合并结果");
  await wait(() => editor()?.value === "top\nmac\nphone\nend");
  await click("保存到本地");
  await wait(() => notices.length > 0);
  assert.match(notices.pop(), /等待冷却/);
  assert.equal(disk.get("phone.md"), marked);
  t.mock.timers.tick(300000);
  disk.set("phone.md", marked + "new");
  await click("保存到本地");
  await wait(() => notices.length > 0);
  assert.match(notices.pop(), /本地文件已变化/);
  assert.equal(disk.get("phone.md"), marked + "new");
  assert(p.sync.state.conflicts.has("phone.md"));
  disk.set("phone.md", marked);
  editor().value = "top\ncustom\nend";
  await click("保存到本地");
  await wait(() => !doc.querySelector("aside"));
  assert(!notices.includes("已保存合并结果"));
  assert.equal(disk.get("phone.md"), "top\ncustom\nend");
  assert(!p.sync.state.conflicts.size);
  const n = requests.length;
  window.dispatchEvent(new window.Event("focus"));
  assert.equal(requests.length, n);
  // Re-open the verified backup through the actual status UI; download is a
  // separate blob, never a write to the vault adapter.
  commands.get("sync-status")();
  await click("本机备份");
  await wait(() => find("预览和导出"));
  const filter = doc.querySelector("aside input");
  filter.value = "phone.md";
  filter.dispatchEvent(new window.Event("input"));
  const detail = [...doc.querySelectorAll("aside details")].find((d) =>
    d.textContent.includes("phone.md"),
  );
  assert(detail);
  detail.open = true;
  detail.querySelector("button").click();
  await wait(() => detail.querySelector("a"));
  const bytes = await require("node:buffer")
    .resolveObjectURL(detail.querySelector("a").href)
    .arrayBuffer();
  assert.equal(
    Buffer.from(bytes).toString(),
    detail.querySelector("textarea").value,
  );
  assert.equal(disk.get("phone.md"), "top\ncustom\nend");
  p.sync.ui.dialog.close();
  // A new conflict, backed-up local priority, then restart with automatic sync paused.
  const left = "local-distinct",
    right = "cloud-distinct";
  disk.set("phone.md", left);
  p.sync.state.stamps.clear();
  const rightId = require("node:crypto")
    .createHash("sha1")
    .update("blob " + right.length + "\0" + right)
    .digest("hex");
  let attempts = 0;
  p.sync.connection = async () => ({
    safe: async () => {},
    remote: {
      snapshot: async () => {
        attempts++;
        return { head: "new", files: new Map([["phone.md", rightId]]) };
      },
      read: async (sha) =>
        sha === id ? new Uint8Array(blob) : new TextEncoder().encode(right),
      verifyHead: async (head) => assert.equal(head, "new"),
      publish: async (head, changes, load, _message, validate) => {
        await validate();
        assert.equal(new TextDecoder().decode(await load("phone.md")), left);
        assert(changes.has("phone.md"));
        return head;
      },
    },
  });
  commands.get("sync")();
  await wait(() => !p.sync.busy);
  assert(!doc.querySelector("aside"));
  const backupRow = (await p.sync.store.listBackups()).find(
    (b) => b.version === rightId,
  );
  assert.equal(
    new TextDecoder().decode(await p.sync.store.restore(backupRow.key)),
    right,
  );
  assert.equal(p.sync.policy.manual, true);
  assert.equal(disk.get("phone.md"), left);
  const beforeRestart = attempts;
  p.sync.configure({ ...p.sync.c });
  await wait(() => p.sync.ready);
  assert.equal(p.sync.label, "离线使用");
  assert.deepEqual(p.sync.risks, []);
  p.sync.trigger("timer");
  assert.equal(attempts, beforeRestart);
  assert.equal(p.sync.policy.manual, true);
  toggle(false);
  assert(!p.sync.active);
  assert(!commands.has("sync"));
  assert.equal(events.size, initial);
  assert(!doc.querySelector(".df-sync-icon"));
  assert.deepEqual(notices, []);
}
