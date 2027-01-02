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
el.removeClass = function (s) {
  this.classList.remove(s);
};
el.addClass = function (s) {
  this.classList.add(s);
};
el.toggleClass = function (s, b) {
  this.classList.toggle(s, b);
};
el.setCssProps = function (props) {
  for (const [key, value] of Object.entries(props))
    this.style.setProperty(key, value);
};
el.setText = function (v) {
  this.textContent = v;
};
el.empty = function () {
  this.replaceChildren();
};
class TFile {
  constructor(path) {
    this.path = path;
    this.name = path.split("/").at(-1);
    this.extension = this.name.split(".").at(-1);
    this.basename = this.name.slice(0, -1 - this.extension.length);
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
  addSettingTab(tab) {
    this.settingsTab = tab;
  }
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
let noticeDuration;
const fake = {
  moment: require("moment"),
  parseFrontMatterAliases: (frontmatter) => frontmatter?.aliases ?? null,
  Notice: class {
    constructor(message, duration) {
      noticeDuration = duration;
      notices.push(message);
    }
  },
  Component: class {
    load() {}
    unload() {}
  },
  MarkdownView: class {},
  MarkdownRenderer: {
    async render(app, md, host, path) {
      host.textContent = md;
      host.dataset.source = path;
    },
  },

  Plugin,
  TFile,
  TFolder: class {},
  ItemView,
  PluginSettingTab: class {},
  Modal: class {
    contentEl = window.document.createElement("div");
    constructor(app) {
      this.app = app;
    }
    setTitle() {}
    open() {
      window.document.body.append(this.contentEl);
      this.onOpen?.();
    }
    close() {
      this.contentEl.remove();
      this.onClose?.();
    }
  },
  Platform: {},
  setIcon: (el, n) => (el.textContent = n),
};
const exportsObj = {};
const bundle = fs.readFileSync(process.env.FOLIO_BUNDLE || "main.js", "utf8");
test("Obsidian renderer never loads Node built-ins with browser import()", () => {
  assert.doesNotMatch(bundle, /import\(\s*["']node:/);
});
new Function("module", "require", bundle)(exportsObj, (k) =>
  k === "obsidian" ? fake : require(k),
);
test("template picker validates vault files, preserves local choices and rechecks before creation", async () => {
  const doc = window.document;
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  const click = (host, label) => {
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === label,
    );
    assert(button, label);
    button.click();
  };
  const a = "Templates/Sub/Daily.md",
    b = "Notes/Daily.md";
  const files = new Map();
  let folder = "Templates";
  const vault = {
    configDir: ".custom",
    adapter: {
      read: async (path) => {
        assert.equal(path, ".custom/templates.json");
        return JSON.stringify({ folder });
      },
    },
    getMarkdownFiles: () => [...files.keys()].map((path) => new TFile(path)),
    getAbstractFileByPath: (path) => (files.has(path) ? new TFile(path) : null),
    read: async (file) => {
      const raw = files.get(file.path);
      if (raw === null) throw Error("EACCES");
      return raw;
    },
    createFolder: async () => {},
    create: async (path, raw) => {
      assert(!files.has(path));
      files.set(path, raw);
    },
  };
  const key = "daily-folio-settings";
  const desktop = new Map([[key, { sections: ["日志"], prompt: "保留" }]]),
    phone = new Map();
  async function boot(store) {
    const p = new exportsObj.exports.default();
    p.app = {
      vault,
      workspace: { onLayoutReady() {}, getLeavesOfType: () => [] },
      loadLocalStorage: (k) => structuredClone(store.get(k)),
      saveLocalStorage: (k, value) => store.set(k, structuredClone(value)),
    };
    await p.onload();
    const host = doc.body.createDiv();
    const row = p.settingsTab
      .getSettingDefinitions()[0]
      .items.find((r) => r.name === "模板文件");
    row.render({ settingEl: host, controlEl: host });
    await tick();
    return { p, host };
  }
  let { p, host } = await boot(desktop);
  const picker = async () => {
    click(host, p.opts.template ? "更换" : "选择模板");
    await tick();
    const panel = doc.querySelector(".df-template-picker");
    assert.notEqual(panel.querySelector("input"), doc.activeElement);
    return panel;
  };
  let panel = await picker();
  assert.match(panel.textContent, /请先在库内创建 Markdown 文件/);
  click(panel, "取消");
  files.set(b, "普通 {{date}}");
  files.set(a, "模板");
  panel = await picker();
  assert.match(panel.textContent, /\/Templates/);
  assert(!panel.querySelector("small"));
  click(panel, "📁 Sub");
  assert.equal(panel.querySelector("small").textContent, a);
  click(panel, "上级");
  click(panel, "库根");
  assert(!panel.querySelector("small"));
  const search = panel.querySelector("input");
  search.value = "zzz";
  search.oninput();
  assert.match(panel.textContent, /没有搜索结果/);
  click(panel, "清空");
  search.value = "sub/DAILY";
  search.oninput();
  assert.equal(panel.querySelectorAll("small").length, 1);
  panel.querySelector("small").click();
  await tick();
  assert.equal(desktop.get(key).template, a);
  assert.equal(host.querySelector("small").textContent, a);
  const original = structuredClone(desktop.get(key));
  const manual = async (value) => {
    const input = host.querySelector("input");
    input.value = value;
    input.oninput();
    click(host, "应用");
    await tick();
  };
  const sample = [
    "---",
    "type: 日记",
    `date: <% moment(tp.file.title,'YYYY-MM-DD').format("dddd, MMMM DD, YYYY") %>`,
    'weather: <%tp.file.include("[[weather]]")%>',
    "---",
    "## 日志",
    "",
    "```dataview",
    "TABLE date, weather",
    "```",
  ].join("\n");
  files.set(a, sample);
  const offer = async () => {
    panel = await picker();
    panel.querySelector("small").click();
    await tick();
    assert(
      panel.textContent.includes(
        "第 3、4 行使用了 Templater。兼容模式会将日期写为日记日期（YYYY-MM-DD），天气留空，不引用 weather 笔记。原模板保持不变。",
      ),
    );
  };
  let copied;
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: async (text) => {
        copied = text;
      },
    },
  });
  await offer();
  click(panel, "复制警告信息");
  await tick();
  assert.equal(
    copied,
    panel.querySelector(".df-template-diagnostic").textContent,
  );
  assert(copied.includes(a) && panel.textContent.includes("已复制"));
  click(panel, "取消");
  assert.deepEqual(desktop.get(key), original);
  await offer();
  click(panel, "使用静态兼容模式");
  await tick();
  assert.equal(desktop.get(key).staticTemplate, true);
  p.onunload();
  host.remove();
  ({ p, host } = await boot(desktop));
  assert.match(host.textContent, /已启用静态兼容模式/);
  const created = "daily/2024-02-29.md";
  await p.write("2024-02-29", 0, "补写", "daily", null);
  const note = files.get(created);
  assert.match(note, /date: 2024-02-29\nweather:\n---/);
  assert(
    note.includes("补写") &&
      note.includes("```dataview\nTABLE date, weather\n```") &&
      !note.includes("<%"),
  );
  assert.equal(files.get(a), sample);
  files.set(
    a,
    sample +
      "\n" +
      Array(120).fill("<% tp.file.title %>").join("\n") +
      "\n{{time}}\n<script>",
  );
  await assert.rejects(
    p.write("2024-03-01", 0, "草稿", "daily", null),
    /第 11、12/,
  );
  assert(!files.has("daily/2024-03-01.md"));
  vault.process = async (file, change) =>
    files.set(file.path, change(files.get(file.path)));
  await p.write("2024-02-29", 0, "更新", "daily", note);
  assert(files.get(created).includes("更新"));
  files.delete(created);
  panel = await picker();
  panel.querySelector("small").click();
  await tick();
  click(panel, "复制错误信息");
  await tick();
  const diagnostic = panel.querySelector(".df-template-diagnostic");
  assert.equal(copied, diagnostic.textContent);
  assert(
    copied.includes(a) &&
      copied.includes("129、130 行") &&
      copied.includes("第 132 行") &&
      !copied.includes("tp.file"),
  );
  window.navigator.clipboard.writeText = async () => {
    throw Error("denied");
  };
  click(panel, "复制错误信息");
  await tick();
  assert.match(panel.textContent, /手动复制/);
  const range = doc.createRange();
  range.selectNodeContents(diagnostic);
  assert.equal(range.toString(), copied);
  delete window.navigator.clipboard;
  click(panel, "取消");
  files.set(a, sample);
  await manual(a);
  click(host, "使用静态兼容模式");
  await tick();
  assert.equal(p.opts.staticTemplate, true);
  files.set(a, "模板");
  await manual(a);
  assert.deepEqual(desktop.get(key), original);
  await manual("/private/tmp/secret.md");
  assert(!host.textContent.includes("secret.md"));
  assert.match(host.textContent, /相对路径/);
  await manual(b.toLowerCase());
  assert.match(host.textContent, /大小写/);
  for (const [raw, reason] of [
    ["  \n", /为空/],
    ["<% x %>", /受限标记/],
    ["<script>", /脚本/],
    ["{{time}}", /双花括号/],
    [null, /无法读取/],
  ]) {
    files.set(b, raw);
    await manual(b);
    assert.match(host.textContent, reason);
    assert.deepEqual(desktop.get(key), original);
  }
  folder = "empty";
  panel = await picker();
  assert.equal(panel.querySelector("small").textContent, a);
  click(panel, "库根");
  click(panel, "📁 Notes");
  panel.querySelector("small").click();
  await tick();
  assert.match(panel.textContent, /无法读取/);
  click(panel, "取消");
  assert.deepEqual(desktop.get(key), original);
  files.set(b, "普通 {{date}}");
  folder = "";
  panel = await picker();
  assert.equal(panel.querySelector("small").textContent, a);
  click(panel, "库根");
  click(panel, "📁 Notes");
  panel.querySelector("small").click();
  await tick();
  assert.equal(desktop.get(key).template, b);
  p.onunload();
  host.remove();
  ({ p, host } = await boot(desktop));
  assert.equal(p.opts.template, b);
  const other = await boot(phone);
  assert.equal(other.p.opts.template, "");
  click(other.host, "选择模板");
  await tick();
  const mobile = doc.querySelector(".df-template-picker");
  click(mobile, "📁 Sub");
  mobile.querySelector("small").click();
  await tick();
  assert.equal(phone.get(key).template, a);
  assert.equal(desktop.get(key).template, b);
  other.p.onunload();
  other.host.remove();
  files.set("teMplate/A.md", "x");
  files.delete(b);
  panel = await picker();
  assert.match(panel.textContent, /📁 teMplate/);
  assert.match(panel.textContent, /📁 Templates/);
  click(panel, "取消");
  files.delete("teMplate/A.md");
  for (let i = 0; i < 81; i++) files.set("Notes/Batch/" + i + ".md", "x");
  panel = await picker();
  panel.querySelector("input").value = "NOTES/batch";
  panel.querySelector("input").oninput();
  assert.equal(panel.querySelectorAll("small").length, 80);
  click(panel, "显示更多");
  assert.equal(panel.querySelectorAll("small").length, 81);
  click(panel, "取消");
  for (let i = 0; i < 81; i++) files.delete("Notes/Batch/" + i + ".md");
  const write = () => p.write("2026-12-20", 0, "正文", "daily", null);
  const guidance =
    "，拾日无法套用。请保留原件，另存静态副本。仅日记日期可改用 {{date}}。原设置已保留。";
  for (const [raw, reason] of [
    ["标题\n<ScRiPt>\n</sCrIPT>", "第 2、3 行含 script 脚本标记"],
    ["标题\n<%*\nconst a = 2\n%>", "第 2 行含 Templater 标记"],
    ["<% tp.date.now() %> #example", "第 1 行含 Templater 标记"],
  ]) {
    files.set(b, raw);
    panel = await picker();
    panel.querySelector("small").click();
    await tick();
    assert(panel.textContent.includes(reason + guidance), panel.textContent);
    click(panel, "取消");
    await manual(b);
    assert(host.textContent.includes(reason + guidance));
    await assert.rejects(write(), { message: reason + guidance });
    assert.equal(files.get(b), raw);
    assert.equal(files.size, 2);
    assert.equal(desktop.get(key).template, b);
  }
  files.set(b, "{{time}}");
  await assert.rejects(write(), /双花括号/);
  files.delete(b);
  files.set("Moved/Daily.md", "普通 {{date}}");
  await assert.rejects(write(), /找不到模板/);
  assert.equal(files.size, 2);
  p.onunload();
  host.remove();
  ({ p, host } = await boot(desktop));
  assert.match(host.textContent, /找不到模板/);
  assert.equal(p.opts.template, b);
  await manual("Moved/Daily.md");
  await write();
  assert.match(files.get("daily/2026-12-20.md"), /普通 2026-12-20/);
  assert.equal(files.get("Moved/Daily.md"), "普通 {{date}}");
  click(host, "清除");
  click(doc.body.lastElementChild, "取消");
  assert.equal(p.opts.template, "Moved/Daily.md");
  click(host, "清除");
  click(doc.body.lastElementChild, "确认清除");
  assert.deepEqual(desktop.get(key), { ...original, template: "" });
  await p.write("2026-12-21", 0, "正文", "daily", null);
  assert.match(files.get("daily/2026-12-21.md"), /## 日志/);
  p.onunload();
  host.remove();
});
for (const blank of ["", " \t\n"]) {
  for (const failure of [
    "null",
    "stamp",
    "silent",
    "silentStamp",
    "guard",
    "guardStamp",
    "all",
    "interrupted",
  ]) {
    test(
      "legacy storage recovery " + failure + " " + JSON.stringify(blank),
      async () => {
        const key = "daily-folio-settings",
          path = "work.md";
        const store = new Map([[key, { template: path, sections: ["日志"] }]]);
        const file = new TFile(path);
        let raw = failure === "null" || failure === "silent" ? "OK" : blank;
        let broken = true,
          created;
        const vault = {
          on() {},
          getMarkdownFiles: () => [file],
          getAbstractFileByPath: (k) => (k === path ? file : null),
          read: async () => raw,
          createFolder: async () => {},
          create: async (k, v) => {
            created = v;
          },
        };
        async function boot() {
          const p = new exportsObj.exports.default();
          p.app = {
            vault: failure === "all" ? vault : { ...vault },
            workspace: {
              onLayoutReady(fn) {
                if (!broken || failure !== "interrupted") fn();
              },
              getLeavesOfType: () => [],
            },
            loadLocalStorage: (k) => structuredClone(store.get(k)),
            saveLocalStorage: (k, v) => {
              if (broken) {
                if (failure === "all") throw Error("full");
                if (k === "daily-folio-blank-migration-v1") {
                  if (failure === "guard") return;
                  if (failure === "guardStamp" && v !== "blocked")
                    throw Error("full");
                }
                if (k === key) {
                  if (failure === "silentStamp" && v.legacyBlank) return;
                  if (failure === "null" && v.legacyBlank === null)
                    throw Error("full");
                  if (failure === "stamp" && v.legacyBlank) throw Error("full");
                  if (failure === "silent") return;
                }
              }
              store.set(k, structuredClone(v));
            },
          };
          await p.onload();
          await new Promise((resolve) => setImmediate(resolve));
          return p;
        }
        const save = (p) => p.write("2026-11-10", 0, "正文", "daily", null);
        let p = await boot();
        if (failure === "all") assert.match(notices.pop(), /重启后可能丢失/);
        if (["null", "silent", "guard"].includes(failure))
          assert.match(notices.pop(), /已停用兼容/);
        if (failure !== "interrupted" && raw === blank)
          await assert.rejects(save(p), /模板内容为空/);
        assert.equal(p.opts.legacyBlank, null);
        assert.equal(created, undefined);
        p.onunload();
        raw = blank;
        broken = false;
        p = await boot();
        await assert.rejects(save(p), /模板内容为空/);
        assert.equal(created, undefined);
        assert.equal(store.get(key).legacyBlank, null);
        p.onunload();
        p = await boot();
        await assert.rejects(save(p), /模板内容为空/);
        raw = "OK {{date}}";
        await save(p);
        assert.match(created, /OK 2026-11-10/);
        p.onunload();
      },
    );
  }
}
for (const blank of ["", " \t\n"]) {
  test("upgrade blank template " + JSON.stringify(blank), async () => {
    const key = "daily-folio-settings",
      path = "Templates/Old.md";
    const initial = {
      template: path,
      sections: ["日志", "读书"],
      prompt: "保留",
    };
    const files = new Map(),
      refs = new Map(),
      events = new Map();
    const store = new Map();
    const doc = window.document;
    const tick = () => new Promise((resolve) => setImmediate(resolve));
    const vault = {
      on(k, fn) {
        events.set(k, fn);
      },
      getMarkdownFiles: () => [...refs.values()],
      getAbstractFileByPath: (k) => refs.get(k),
      read: async (f) => {
        const raw = files.get(f.path);
        if (raw === null) throw Error("denied");
        return raw;
      },
      createFolder: async () => {},
      create: async (k, v) => {
        assert(!files.has(k));
        files.set(k, v);
      },
    };
    let p,
      host,
      layout,
      failStamp = false,
      beforeLayout;
    async function boot(raw, reset = true) {
      p?.onunload();
      host?.remove();
      if (reset) {
        store.clear();
        store.set(key, structuredClone(initial));
        files.clear();
        refs.clear();
        if (raw !== undefined) {
          files.set(path, raw);
          refs.set(path, new TFile(path));
        }
        for (const k of ["Blank.md", "Good.md"]) refs.set(k, new TFile(k));
        files.set("Blank.md", blank);
        files.set("Good.md", "新 {{date}}");
      }
      p = new exportsObj.exports.default();
      p.app = {
        vault,
        workspace: {
          onLayoutReady(fn) {
            layout = fn;
          },
          getLeavesOfType: () => [],
        },
        loadLocalStorage: (k) => structuredClone(store.get(k)),
        saveLocalStorage: (k, v) => {
          if (failStamp && k === key && v.legacyBlank) throw Error("full");
          store.set(k, structuredClone(v));
        },
      };
      await p.onload();
      beforeLayout?.();
      layout();
      await tick();
      host = doc.body.createDiv();
      p.settingsTab
        .getSettingDefinitions()[0]
        .items.find((r) => r.name === "模板文件")
        .render({ settingEl: host, controlEl: host });
      await tick();
    }
    const click = (root, label) =>
      [...root.querySelectorAll("button")]
        .find((b) => b.textContent === label)
        .click();
    async function manual(k) {
      const input = host.querySelector("input");
      input.value = k;
      input.oninput();
      click(host, "应用");
      await tick();
    }
    const save = async (n) => {
      const d = "2026-11-" + n;
      await p.write(d, 1, "正文", "daily", null);
      return files.get("daily/" + d + ".md");
    };
    const body = async (n) => {
      assert.equal(await save(n), "正文\n");
      assert.equal(notices.pop(), "日记已保存。旧模板为空，本次仅写入正文。");
      assert.deepEqual(store.get(key).sections, initial.sections);
      assert.equal(store.get(key).prompt, "保留");
    };
    const blocked = async (n) => {
      await assert.rejects(save(n), /模板内容为空，请补充内容或更换模板/);
      assert(!files.has("daily/2026-11-" + n + ".md"));
    };
    await boot(blank);
    await body(10);
    await body(11);
    await boot(undefined, false);
    for (const k of [path, "Blank.md", "Templates"]) {
      await manual(k);
      assert.equal(p.opts.template, path);
    }
    click(host, "更换");
    await tick();
    const picker = doc.querySelector(".df-template-picker");
    [...picker.querySelectorAll("small")]
      .find((e) => e.textContent === path)
      .click();
    await tick();
    assert.match(picker.textContent, /模板内容为空/);
    click(picker, "取消");
    click(host, "清除");
    click(doc, "取消");
    p.configureSource();
    await tick();
    const preview = doc.querySelector(".df-source-preview");
    assert.match(preview.textContent, /模板内容为空/);
    assert(preview.querySelector(".mod-cta").disabled);
    click(preview, "选择模板");
    await tick();
    const nested = doc.querySelector(".df-template-picker");
    assert.equal(doc.activeElement.textContent, "取消");
    click(nested, "取消");
    assert(preview.isConnected);
    assert(!nested.isConnected);
    const persist = p.app.saveLocalStorage;
    p.app.saveLocalStorage = () => {};
    await manual("Good.md");
    assert.match(host.textContent, /无法保存模板设置/);
    p.app.saveLocalStorage = persist;
    await body(12);
    files.set(path, "日期 {{date}}");
    assert.match(await save(13), /日期 2026-11-13/);
    files.set(path, blank);
    await blocked(14);
    await boot(undefined, false);
    await blocked(15);
    await boot(blank);
    click(host, "清除");
    click(doc, "确认清除");
    await manual(path);
    assert.equal(p.opts.template, "");
    assert.match(await save(16), /## 读书/);
    await boot(blank);
    await manual("Good.md");
    await manual(path);
    assert.equal(p.opts.template, "Good.md");
    assert.match(await save(17), /新 2026-11-17/);
    files.set("Good.md", blank);
    await blocked(18);
    await boot(blank);
    files.set(path, "{{time}}");
    await assert.rejects(save(19), /双花括号/);
    files.set(path, blank);
    await blocked(19);
    await boot(blank);
    files.set(path, "普通");
    await manual(path);
    files.set(path, blank);
    await blocked(20);
    for (const raw of ["普通", null, undefined]) {
      await boot(raw);
      files.set(path, blank);
      refs.set(path, new TFile(path));
      await blocked(21);
    }
    await boot(blank);
    events.get("modify")(refs.get(path));
    await blocked(22);
    await boot(blank);
    refs.set(path, new TFile(path));
    await blocked(23);
    await boot(blank);
    refs.get(path).stat.mtime++;
    await boot(undefined, false);
    await blocked(24);
    failStamp = true;
    await boot(blank);
    failStamp = false;
    await blocked(25);
    await boot(undefined, false);
    await blocked(25);
    beforeLayout = () => {
      assert.equal(store.get(key).legacyBlank, null);
      refs.set(path, new TFile(path));
      files.set(path, blank);
    };
    await boot(undefined);
    beforeLayout = undefined;
    await body(26);
    await boot("有效 {{date}}");
    assert.match(await save(27), /有效 2026-11-27/);
    files.set(path, blank);
    await blocked(28);
    await boot(blank);
    files.set(path, null);
    await assert.rejects(save(29), /无法读取/);
    assert(!files.has("daily/2026-11-29.md"));
    await boot(blank);
    events.get("rename")(new TFile("Moved.md"), path);
    await blocked(30);
    p.onunload();
    host.remove();
  });
}
test("compiled plugin loads, browses, detects stale writes and saves into Markdown", async (t) => {
  t.after(() => window.close());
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
  let officialSettings;
  const folders = new Map([["daily", new fake.TFolder()]]);
  const vault = {
    configDir: ".obsidian",
    adapter: {
      read: async (path) => {
        if (path === ".obsidian/daily-notes.json" && officialSettings)
          return JSON.stringify(officialSettings);
        throw Error("missing configuration");
      },
    },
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
          : (folders.get(k) ?? null),
    createFolder: async (path) => {
      assert(!folders.has(path));
      folders.set(path, new fake.TFolder());
    },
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
  assert.deepEqual([...p.opts.sections], []);
  await p.write("2026-12-20", 0, "原文", "daily", null);
  assert.equal(files.get("daily/2026-12-20.md"), "原文\n");
  files.delete("daily/2026-12-20.md");
  p.opts.sections = ["记录", "随想"];
  p.reset();
  const groups = p.settingsTab.getSettingDefinitions();
  assert.equal(groups.length, 2);
  assert.equal(groups[1].heading, "GitHub 同步");
  assert.equal(p.sync.active, false);
  assert.equal(groups[0].heading, "日记与外观");
  assert.deepEqual(
    groups[0].items.map((row) => row.name),
    [
      "启动时打开拾日",
      "使用原生编辑器",
      "主题",
      "日记模板",
      "日记来源",
      "模板文件",
      "写作提示",
      "天气",
      "自动记录天气",
      "题图保存目录",
    ],
  );
  const v = p.factory({ app: p.app });
  await v.onOpen();
  assert(window.document.querySelector(".df-source-preview"));
  assert.equal(files.size, 120);
  p.sourceModal.close();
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
  c.querySelector(".df-cal .df-spacer").click();
  const calendar = window.document.querySelector(".df-calendar-popup");
  assert(calendar);
  calendar.querySelector('[aria-label="上月"]').click();
  assert.equal(v.selected, "2026-12-19");
  assert.equal(calendar.querySelector('input[type="month"]').value, "2026-11");
  calendar.querySelector('button[title="2026-11-18"]').click();
  assert.equal(v.selected, "2026-11-18");
  assert.equal(files.size, 120, "browsing another month must not create notes");
  assert(!window.document.querySelector(".df-calendar-popup"));
  c.querySelector('.df-toolbar [aria-label="今天"]').click();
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
  v.phone = true;
  c.querySelector(".df-write").click();
  const late = c.querySelector("textarea");
  late.value = "- 一";
  late.setSelectionRange(3, 3);
  late.oninput();
  c.querySelector('[aria-label="增加缩进"]').click();
  assert.equal(late.value, "\t- 一");
  c.querySelector('[aria-label="减少缩进"]').click();
  assert.equal(late.value, "- 一");
  v.phone = false;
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
  p.opts.template = "moved.md";
  c.querySelector(".df-write").click();
  assert.equal(c.querySelector("textarea").value, "test");
  c.querySelector(".df-edit .active").click();
  await new Promise((r) => setTimeout(r, 20));
  assert.match(notices.pop(), /找不到模板/);
  assert.match(
    c.querySelector(".df-edit .df-template-diagnostic").textContent,
    /moved.md/,
  );
  assert.equal(noticeDuration, 8000);
  assert.equal(c.querySelector("textarea").value, "test");
  assert([...store.values()].some((value) => value?.text === "test"));
  assert.equal(files.size, 120);
  p.opts.template = "";
  v.update();
  v.go("2026-12-19");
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
  async function matrix(area, path, phone, native) {
    const original = p.sync,
      workspace = p.app.workspace,
      adapter = vault.adapter;
    const sync = (p.sync = new original.constructor(p));
    const before = files.get(path),
      initial = area.value;
    const hash = (text) =>
      require("node:crypto")
        .createHash("sha1")
        .update("blob " + Buffer.byteLength(text) + "\0" + text)
        .digest("hex");
    const editor = native ? window.document.body.createEl("textarea") : area;
    editor.value = initial;
    const view = {
      file: new TFile(path),
      editor: { getValue: () => editor.value },
    };
    v.containerEl = c;
    p.app.workspace = {
      ...workspace,
      containerEl: c,
      getLeavesOfType: (type) =>
        type === "markdown" && native
          ? [{ view: { file: new TFile("other.md") } }, { view }]
          : type === "daily-folio"
            ? [{ view: v }]
            : [],
    };
    fake.Platform.isMobile = phone;
    const names = ["桌面", "移动"],
      mark = names[+phone] + (native ? "原生" : "拾日");
    const backups = [];
    sync.store = {
      loadGuard: async () => [],
      originals: async () => [],
      recoveryRequired: async () => false,
      writeGuard: async () => {},
      save: async () => {},
      settle: async () => 0,
      backup: async (...args) => backups.push(args),
    };
    Object.assign(sync.c, {
      enabled: true,
      confirmed: true,
      automatic: true,
      mobileData: true,
      binding: "sample",
    });
    sync.state.initialized = true;
    sync.state.base.set(path, hash(before));
    sync.ready = true;
    vault.adapter = {
      ...adapter,
      exists: async (x) => x === path,
      list: async () => ({ files: [path], folders: [] }),
      stat: async () => ({ type: "file", mtime: 1, size: before.length }),
      readBinary: async () => new TextEncoder().encode(files.get(path)).buffer,
    };
    let remote = before,
      calls = 0;
    sync.connection = async () => ({
      safe: async () => {},
      remote: {
        snapshot: async () => {
          calls++;
          return {
            head: "mock-" + calls,
            files:
              remote === null ? new Map() : new Map([[path, hash(remote)]]),
          };
        },
        read: async () => {
          throw Error("network unavailable");
        },
        publish: async () => {
          throw Error("protected publish");
        },
      },
    });
    const input = (text, type) => {
      editor.value = text;
      editor.dispatchEvent(new window.InputEvent("input", { inputType: type }));
    };
    const cycle = async () => {
      const prev = calls;
      sync.trigger("timer");
      sync.trigger("manual");
      sync.trigger("hide");
      await sync.running;
      assert.equal(calls, prev + 1);
      assert.equal(files.get(path), before);
      assert.equal(sync.state.base.get(path), hash(before));
      if (remote && remote !== before) {
        assert.match(sync.lastError, /network unavailable/);
        assert.equal(notices.pop(), "network unavailable");
        assert.equal(sync.waiting.size, 0);
      } else assert.equal(sync.lastError, "");
    };
    editor.focus();
    editor.dispatchEvent(new window.CompositionEvent("compositionstart"));
    input(mark, "insertCompositionText");
    await cycle();
    editor.dispatchEvent(new window.CompositionEvent("compositionend"));
    input(mark + "粘贴", "insertFromPaste");
    input(mark + "粘", "deleteContentBackward");
    editor.setSelectionRange(0, 2);
    await cycle();
    remote = "remote-" + mark;
    await cycle();
    assert.equal(backups.length, 1);
    remote = null;
    await cycle();
    assert(sync.waiting.has(path));
    v.update();
    assert.equal(editor.value, mark + "粘");
    assert.equal(editor.selectionStart, 0);
    assert.equal(editor.selectionEnd, 2);
    assert.equal(window.document.activeElement, editor);
    if (!native) {
      editor.dispatchEvent(
        new window.KeyboardEvent("keydown", {
          key: "z",
          metaKey: true,
          cancelable: true,
        }),
      );
      assert.equal(editor.value, mark + "粘贴");
      const save = p.app.saveLocalStorage;
      p.app.saveLocalStorage = () => {
        throw Error("quota");
      };
      input("未落盘-" + mark, "insertText");
      assert(c.textContent.includes("尚未保存，请先复制或导出"));
      assert.equal(
        [...sync.failedDrafts.values()].find((x) => x.path === path).text,
        editor.value,
      );
      p.app.saveLocalStorage = save;
      input(initial, "insertFromPaste");
      assert.equal(sync.failedDrafts.size, 0);
    } else editor.remove();
    p.sync = original;
    p.app.workspace = workspace;
    vault.adapter = adapter;
    fake.Platform.isMobile = false;
  }
  await matrix(area, path, false, false);
  const reading = new TFile("reading/读书笔记.md"),
    archive = new TFile("archive/读书笔记.md");
  const allFiles = vault.getFiles;
  vault.getFiles = () => [...allFiles(), reading, archive];
  p.app.metadataCache = {
    getFileCache: (file) =>
      file === reading
        ? {
            frontmatter: { aliases: ["读书卡"] },
            headings: [{ heading: "读后心得" }],
            blocks: { quote: {} },
          }
        : null,
    getFirstLinkpathDest: (link) =>
      link === "reading/读书笔记" ? reading : null,
    fileToLinktext: (file, source) => {
      assert.equal(source, path);
      return file.path.replace(/\.md$/, "");
    },
  };
  const writeToArea = (text, caret = text.length) => {
    area.value = text;
    area.setSelectionRange(caret, caret);
    area.oninput();
  };
  const press = (key) =>
    area.onkeydown(new window.KeyboardEvent("keydown", { key }));
  const keyboard = (key, opts = {}) =>
    area.dispatchEvent(
      new window.KeyboardEvent("keydown", {
        key,
        cancelable: true,
        bubbles: true,
        ...opts,
      }),
    );
  writeToArea("- 第一条");
  assert.equal(keyboard("Enter"), false);
  assert.equal(area.value, "- 第一条\n- ");
  keyboard("Tab");
  assert.equal(area.value, "- 第一条\n\t- ");
  keyboard("Tab", { shiftKey: true });
  assert.equal(area.value, "- 第一条\n- ");
  keyboard("Enter");
  assert.equal(area.value, "- 第一条\n");
  keyboard("z", { metaKey: true });
  assert.equal(area.value, "- 第一条\n- ");
  keyboard("z", { metaKey: true, shiftKey: true });
  assert.equal(area.value, "- 第一条\n");
  writeToArea("- [x] 完成");
  assert.equal(keyboard("Enter", { isComposing: true }), true);
  assert.equal(area.value, "- [x] 完成");
  area.dispatchEvent(
    new window.InputEvent("beforeinput", {
      inputType: "insertLineBreak",
      cancelable: true,
    }),
  );
  assert.equal(area.value, "- [x] 完成\n- [ ] ");
  writeToArea("文字");
  area.setSelectionRange(0, 2);
  keyboard("b", { metaKey: true });
  assert.equal(area.value, "**文字**");
  keyboard("b", { metaKey: true });
  assert.equal(area.value, "文字");
  const beforeLink = files.get(path);
  writeToArea("**edited** [[");
  assert.equal(c.querySelector(".df-wiki-suggest").hidden, false);
  writeToArea("**edited** [[读书");
  assert.equal(c.querySelectorAll(".df-wiki-suggest [role=option]").length, 2);
  press("ArrowDown");
  press("Enter");
  assert.match(area.value, /\[\[reading\/读书笔记\]\]/);
  writeToArea("**edited** [[读书卡");
  press("Enter");
  assert.equal(area.value, "**edited** [[reading/读书笔记|读书卡]]");
  writeToArea("**edited** [[读书卡|自定义名称]]", "**edited** [[读书卡".length);
  c.querySelector(".df-wiki-suggest [role=option]").click();
  assert.equal(area.value, "**edited** [[reading/读书笔记|自定义名称]]");
  writeToArea("**edited** [[reading/读书笔记#读后");
  press("Tab");
  assert.equal(area.value, "**edited** [[reading/读书笔记#读后心得]]");
  writeToArea("**edited** [[reading/读书笔记#^qu");
  press("Escape");
  assert.equal(c.querySelector(".df-wiki-suggest").hidden, true);
  assert.equal(c.querySelector("textarea"), area);
  writeToArea("**edited** [[reading/读书笔记#^quo");
  press("Enter");
  assert.equal(area.value, "**edited** [[reading/读书笔记#^quote]]");
  assert.equal(files.get(path), beforeLink);
  v.update();
  assert.equal(c.querySelector("textarea"), area);
  c.querySelector(".df-edit .active").click();
  await new Promise((r) => setTimeout(r, 20));
  assert(
    files.get(path).includes("**edited**") && !files.get(path).includes("new"),
  );
  assert(files.get(path).includes("[[reading/读书笔记#^quote]]"));
  assert(!c.querySelector("textarea"));
  const wait = () => new Promise((r) => setTimeout(r, 10));
  v.update();
  const native = new fake.MarkdownView();
  let focused = false,
    position;
  native.editor = {
    getValue: () => files.get(path),
    offsetToPos: (n) => n,
    setCursor: (n) => (position = n),
    scrollIntoView() {},
    focus() {
      focused = true;
    },
  };
  p.app.workspace.getLeaf = () => ({
    view: native,
    async openFile(file, options) {
      native.file = file;
      assert.equal(options.state.mode, "source");
    },
  });
  p.opts.nativeEditor = true;
  c.querySelector('.df-body[data-source="daily/2026-12-19.md"]').click();
  await wait();
  assert.equal(focused, true);
  await matrix({ value: files.get(path) }, path, false, true);
  await matrix({ value: files.get(path) }, path, true, true);
  assert.equal(
    position,
    files.get(path).indexOf("#^quote]]") + "#^quote]]".length,
  );
  assert(!c.querySelector("textarea"));
  p.opts.nativeEditor = false;
  // Open a very long entry below the first row. The keyboard must only resize
  // the writing surface, never move the footer offscreen or steal a mid-note caret.
  const longPath = "daily/2026-12-17.md",
    prior = files.get(longPath);
  const longText = "一段很长的文字\n".repeat(500) + "最后一行";
  files.set(longPath, "## 随想\n" + longText);
  v.phone = true;
  const viewport = Object.assign(new window.EventTarget(), {
    height: 800,
    offsetTop: 0,
  });
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: viewport,
  });
  c.getBoundingClientRect = () => ({ top: 60, bottom: 800 });
  Object.defineProperty(window.HTMLTextAreaElement.prototype, "scrollHeight", {
    configurable: true,
    get: () => 14000,
  });
  await v.edit("2026-12-17", 1);
  const surface = c.querySelector(":scope > .df-edit-phone");
  assert(surface && c.classList.contains("df-writing"));
  assert.equal(surface.style.top, "");
  const longArea = surface.querySelector("textarea");
  await matrix(longArea, longPath, true, false);
  assert.equal(longArea.selectionStart, longText.length);
  assert.equal(longArea.scrollTop, 14000);
  const fixedSave = surface.querySelector(
    '.df-editor-footer [aria-label="保存"]',
  );
  assert(fixedSave);
  assert.equal(surface.querySelectorAll('[aria-label="保存"]').length, 1);
  viewport.height = 470;
  longArea.scrollTop = 13100;
  viewport.dispatchEvent(new window.Event("resize"));
  assert.equal(surface.style.getPropertyValue("--df-edit-bottom"), "330px");
  assert.equal(longArea.scrollTop, 14000);
  longArea.setSelectionRange(7, 7);
  longArea.scrollTop = 40;
  viewport.offsetTop = 80;
  viewport.dispatchEvent(new window.Event("scroll"));
  assert.equal(surface.style.getPropertyValue("--df-edit-top"), "20px");
  assert.equal(longArea.scrollTop, 40);
  v.update();
  assert.equal(surface.style.top, "");
  longArea.value += "\n补写";
  longArea.oninput();
  fixedSave.click();
  await wait();
  assert.equal(files.get(longPath), "## 随想\n" + longText + "\n补写");
  assert(!c.classList.contains("df-writing"));
  assert(!surface.isConnected);
  viewport.height = 800;
  viewport.dispatchEvent(new window.Event("resize"));
  assert.equal(surface.style.getPropertyValue("--df-edit-bottom"), "250px");
  delete window.visualViewport;
  delete window.HTMLTextAreaElement.prototype.scrollHeight;
  delete c.getBoundingClientRect;
  files.set(longPath, prior);
  v.phone = false;
  const original = files.get(previousDay);
  c.querySelector(".df-todo input").click();
  await wait();
  v.update();
  assert.equal(files.get(previousDay), original.replace("[ ]", "[x]"));
  assert.equal(c.querySelectorAll(".df-todo").length, 2);
  c.querySelector('[aria-label="添加今天的待办"]').click();
  const composer = window.document.querySelector(".df-composer");
  assert(composer.querySelector("details").textContent.includes("依赖任务 ID"));
  assert.equal(
    composer.querySelectorAll('.df-compose-date > input[type="date"]').length,
    6,
  );
  composer.querySelector(".df-search").value = "复习笔记";
  composer.querySelector('[aria-label="添加到今天"]').click();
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

  files.set(
    extra,
    "- [ ] 归还图书 📅 2026-12-16\n- [/] 预约体检 [due:: 2026-12-19]",
  );
  p.catalog.change(extra);
  await wait();
  v.phone = v.compact = true;
  v.go("2026-12-19", 2);
  assert.equal(v.columns, 1);
  assert.equal(c.querySelector(".df-toolbar .df-alert").textContent, "1");
  c.querySelector(".df-toolbar .df-alert").click();
  assert.equal(v.mode, 3);
  assert.equal(c.querySelector(".df-late small").textContent, "逾期 3 天");
  assert(c.querySelector(".df-todos").textContent.includes("今天截止"));
  const progress = c.querySelector('[aria-label^="进行中，标记完成"]');
  assert(progress.indeterminate);
  assert.equal(progress.checked, false);
  assert.equal(
    progress.closest(".df-todo").querySelector(".df-todo-progress").textContent,
    "进行中",
  );
  if (process.env.FOLIO_MOBILE)
    fs.writeFileSync(process.env.FOLIO_MOBILE, c.outerHTML);
  c.querySelector(".df-late input").click();
  await wait();
  v.update();
  assert(!c.querySelector(".df-alert"));
  assert(files.get(extra).includes("[x] 归还图书"));
  c.querySelector('[aria-label^="进行中，标记完成"]').click();
  await wait();
  v.update();
  assert(files.get(extra).includes("[x] 预约体检"));
  assert(!c.querySelector(".df-todo-progress"));
  v.compact = v.phone = false;
  v.go("2026-12-19", 2);
  assert.equal(v.columns, 2);
  v.go("2026-12-19");
  await wait();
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
  const weatherCalls = [];
  fake.requestUrl = async ({ url }) => {
    weatherCalls.push(url);
    return {
      text: JSON.stringify(
        url.includes("geocoding")
          ? {
              results: [
                {
                  name: "北京",
                  country: "中国",
                  latitude: 39.9,
                  longitude: 116.4,
                },
              ],
            }
          : { current: { temperature_2m: 11.7, weather_code: 2, is_day: 1 } },
      ),
    };
  };
  const weatherButton = () =>
    c.querySelector('[data-date="2026-12-19"] .df-weather');
  assert(!p.opts.city);
  const beforeWeather = files.get(path);
  weatherButton().click();
  assert.equal(weatherCalls.length, 0);
  doc.querySelector(".df-weather-search input").value = "北京";
  doc.querySelector(".df-weather-search button").click();
  await wait();
  doc.querySelector(".df-weather-settings > div:last-of-type button").click();
  v.update();
  await wait();
  assert.match(weatherButton().textContent, /北京 多云 12°C/);
  assert.equal(files.get(path), beforeWeather);
  weatherButton().click();
  await wait();
  assert.equal(weatherCalls.length, 2);
  const weatherAction = (title) =>
    [...doc.querySelectorAll(".df-weather-settings button")].find(
      (b) => b.textContent === title,
    );
  const entry = { weather: null };
  p.app.fileManager.processFrontMatter = async (f, fn) => {
    assert.equal(f.path, path);
    fn(entry);
  };
  weatherAction("记录到今日日记").click();
  await wait();
  assert.equal(entry.weather, "北京 多云 12°C");
  assert.equal(notices.pop(), "已记录天气");
  assert.equal(p.opts.autoWeather, true);
  entry.weather = null;
  const saveToday = () =>
    p.write("2026-12-19", 0, "自动天气测试", "daily", files.get(path));
  p.opts.autoWeather = false;
  await saveToday();
  await wait();
  assert.equal(entry.weather, null);
  p.opts.autoWeather = true;
  await saveToday();
  await wait();
  assert.equal(entry.weather, "北京 多云 12°C");
  entry.weather = "已记录";
  await saveToday();
  await wait();
  assert.equal(entry.weather, "已记录");
  const originalCurrent = p.weather.current;
  p.weather.current = async () => {
    throw Error("offline");
  };
  entry.weather = null;
  await saveToday();
  await wait();
  assert(files.get(path).includes("自动天气测试"));
  assert.equal(entry.weather, null);
  p.weather.current = originalCurrent;
  files.delete(path);
  await p.write("2026-12-19", 0, "今天新建", "daily", null);
  await wait();
  assert.equal(entry.weather, "北京 多云 12°C");
  entry.weather = null;
  const yesterday = files.get(previousDay);
  await p.write("2026-12-18", 0, "补写", "daily", yesterday);
  await wait();
  assert.equal(entry.weather, null);
  files.set(previousDay, yesterday);
  p.catalog.change(previousDay);
  files.set(path, beforeWeather);
  p.catalog.change(path);
  await wait();
  weatherButton().click();
  weatherAction("关闭实时天气").click();
  v.update();
  await wait();
  assert.equal(p.opts.city, null);
  assert.equal(weatherCalls.length, 2);
  c.querySelector('[data-date="2026-12-19"] [aria-label="添加封面"]').click();
  const choose = doc.querySelector('input[type="file"]');
  Object.defineProperty(choose, "files", { value: [png] });
  choose.onchange();
  await wait();
  v.update();
  await wait();
  assert.equal(bytes.size, 1, JSON.stringify(notices));
  assert(folders.has("file/daily-cover"));
  assert(
    files.get(path).includes('folio-cover: "[[file/daily-cover/2026-12-19-'),
  );
  p.opts.coverFolder = "file/封面/";
  assert(c.querySelector(".df-cover"));
  c.querySelector('[aria-label="更换或移除封面"]').click();
  assert(!paste(doc.querySelector(".df-search"), []));
  assert(paste(doc.querySelector(".df-search"), [png]));
  await wait();
  v.update();
  await wait();
  assert(files.get(path).includes('folio-cover: "[[file/封面/2026-12-19-'));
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
  assert(files.get(path).includes('folio-cover: "[[file/封面/2026-12-19-'));
  c.querySelector('.df-body[data-source="daily/2026-12-19.md"]').click();
  await wait();
  const editor = c.querySelector("textarea");
  const originalPath = p.app.fileManager.getAvailablePathForAttachment;
  p.app.fileManager.getAvailablePathForAttachment = async (name) => name;
  assert(paste(editor, [png]));
  await wait();
  assert(editor.value.includes("![[file/2026-12-19-"));
  p.app.fileManager.getAvailablePathForAttachment = originalPath;
  c.querySelector(".df-edit .active").click();
  await wait();
  assert(files.get(path).includes("![[file/2026-12-19-"));
  assert.equal(files.size, 121);
  assert.equal(bytes.size, 4);
  for (const year of [2024, 2025]) {
    const k = year + "-12-19";
    const pth = "daily/" + k + ".md";
    files.set(
      pth,
      "---\nweather: 晴 18°C\n---\nLong " +
        "text ".repeat(400) +
        " **end** [[Other]]",
    );
    p.catalog.paths.set(k, pth);
  }
  v.update();
  const history = c.querySelectorAll(".df-year");
  assert.equal(history.length, 2);
  await wait();
  const excerpt = c.querySelector(
    ".df-history-card .df-history-excerpt.markdown-rendered",
  );
  assert.match(excerpt.textContent, /^Long /);
  assert.match(excerpt.textContent, /\*\*end\*\* \[\[Other\]\]$/);
  assert.equal(excerpt.dataset.source, "daily/2025-12-19.md");
  assert.equal(
    c.querySelector(".df-history-card .df-weather-saved").textContent,
    "晴 18°C",
  );
  v.update();
  assert.equal(c.querySelector(".df-history-excerpt"), excerpt);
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

  p.configureSections();
  doc.querySelector('[aria-label="旧标题别名"]').value = "记录 = 旧阅读";
  doc.querySelector(".df-template-file + button").click();
  assert.deepEqual(p.opts.aliases, [["记录", "旧阅读"]]);
  const oldPath = "daily/2024-12-19.md";
  const longNote =
    "## 旧阅读\n" +
    "很久以前".repeat(120) +
    "\n\n读到了**独有线索**，还写了后文。";
  files.set(oldPath, longNote);
  files.set("daily/2025-12-19.md", "## 旧阅读\n另一年的独有线索。");
  const beforeSearch = new Map(files);
  v.go("2024-12-19");
  reader.scrollTop = 840;
  c.querySelector('.df-toolbar [aria-label="搜索"]').click();
  const search = doc.querySelector(".df-journal-search");
  const form = search.querySelector("form");
  const submit = () =>
    form.dispatchEvent(new window.Event("submit", { cancelable: true }));
  search.querySelector("select").value = "记录";
  Array.from(search.querySelectorAll("button"))
    .find((button) => button.textContent === "所选月份")
    .click();
  search.querySelector('[type="search"]').value = "独有线索";
  submit();
  await wait();
  assert.match(
    search.querySelector("[role=status]").textContent,
    /1 天 · 1 条/,
  );
  assert.equal(search.querySelector("mark").textContent, "独有线索");
  const hit = search.querySelector("details");
  hit.open = true;
  await wait();
  assert.equal(
    hit.querySelector(".df-search-body").textContent,
    "读到了**独有线索**，还写了后文。",
  );
  search.querySelector('[type="search"]').value = "";
  submit();
  await wait();
  assert(
    search.querySelector(".df-search-body").textContent.includes("很久以前"),
  );
  assert.deepEqual(files, beforeSearch);
  v.searchModal.close();
  assert.equal(v.selected, "2024-12-19");
  assert.equal(reader.scrollTop, 840);
  await t.test(
    "search navigation and read-only return across edits and paging",
    () => checkSearchNavigation(v.searchModal.constructor),
  );

  const coverAlreadyInVault =
    '---\nfolio-cover: "[[photos/test.jpg]]"\n---\n\n';
  const aroundPath = "daily/2025-12-18.md";
  files.set(
    aroundPath,
    coverAlreadyInVault +
      "> [!todo]\n> ## 模板看板\n> ```tasks\n> 查询不应出现\n> ```\n\n年末的这则记录" +
      "较长的日记内容".repeat(80) +
      "\n\n正文末尾也完整保留",
  );
  p.catalog.change(aroundPath);
  await wait();
  v.go("2026-12-20");
  c.querySelector('[aria-label="看看往年这一周"]').click();
  const memories = doc.querySelector(".df-history-list");
  await wait();
  assert(memories.textContent.includes("年末的这则记录"));
  assert(!memories.textContent.includes("模板看板"));
  assert(!memories.textContent.includes("查询不应出现"));
  assert(!memories.textContent.includes("正文末尾也完整保留"));
  assert(memories.querySelector('img[src="app://local/photos/test.jpg"]'));
  const memory = memories
    .querySelector('[aria-label="2025-12-18"]')
    .closest(".df-history-card");
  memory.querySelector('[aria-label="阅读全文"]').click();
  await wait();
  const fullHistory = doc.querySelector(".df-history-full");
  assert(fullHistory.textContent.includes("正文末尾也完整保留"));
  assert.equal(fullHistory.dataset.source, aroundPath);
  v.historyReader.close();
  assert(memories.isConnected);
  memory.querySelector('[aria-label="2025-12-18"]').click();
  assert.equal(v.selected, "2025-12-18");

  const templatePath = "templates/daily.md";
  officialSettings = {
    folder: "archive",
    format: "YYYY/MM/YYYY-MM-DD",
    template: templatePath,
  };
  files.set("archive/2024/12/2024-12-19.md", "## 随想\n旧档案");
  files.set("archive/2024/11/2024-12-19.md", "目录与日期不一致");
  files.set("archive/2025/12/2025-12-19.md", "另一年");
  files.set(templatePath, "<% unsupported %>");
  const beforePreview = new Map(files);
  const beforeFolders = new Map(folders);
  p.configureSource(true);
  await wait();
  const preview = doc.querySelector(".df-source-preview");
  assert.match(preview.textContent, /匹配 2 篇 · 2024-12-19 至 2025-12-19/);
  assert.match(preview.textContent, /模板不可直接使用/);
  assert.equal(preview.querySelector(".mod-cta").disabled, true);
  assert.deepEqual(files, beforePreview);
  assert.deepEqual(folders, beforeFolders);
  assert.equal(p.opts.folder, "daily");
  const sourceInput = preview.querySelectorAll("input")[2];
  files.set(
    templatePath,
    '---\nweather: <%tp.file.include("[[weather]]")%>\n---',
  );
  sourceInput.oninput();
  await wait();
  Array.from(preview.querySelectorAll("button"))
    .find((btn) => btn.textContent === "使用静态兼容模式")
    .click();
  await wait();
  assert.equal(preview.querySelector(".mod-cta").disabled, false);
  assert.equal(p.opts.staticTemplate, false);
  files.set(templatePath, "{{time}}");
  preview.querySelector(".mod-cta").click();
  await wait();
  assert.match(preview.textContent, /双花括号/);
  assert.equal(p.opts.template, "");
  files.set(templatePath, "可用 {{date}}");
  sourceInput.oninput();
  await wait();
  assert.match(preview.textContent, /可直接使用/);
  assert.equal(p.opts.template, "");
  files.set(templatePath, beforePreview.get(templatePath));
  preview.querySelector(".mod-cta").click();
  await wait();
  assert.match(preview.textContent, /受限标记/);
  assert.equal(p.opts.template, "");
  assert.equal(p.opts.folder, "daily");
  Array.from(preview.querySelectorAll("button"))
    .find((btn) => btn.textContent === "使用内置模板")
    .click();
  preview.querySelector(".mod-cta").click();
  assert.equal(p.opts.dateFormat, "YYYY/MM/YYYY-MM-DD");
  assert.equal(p.catalog.paths.size, 2);
  assert.deepEqual(files, beforePreview);
  assert.deepEqual(folders, beforeFolders);
  await p.write("2026-12-19", 1, "新建到按月归档的日记", "archive", null);
  assert(folders.has("archive/2026/12"));
  assert.match(
    files.get("archive/2026/12/2026-12-19.md"),
    /新建到按月归档的日记/,
  );
  assert.equal(files.get(path), beforePreview.get(path));
  await v.onClose();
  assert(!window.document.querySelector(".df-hover"));
  p.onunload();
});

async function checkSearchNavigation(Search) {
  const doc = window.document;
  const date = "2026-12-19",
    path = date + ".md";
  const file = new TFile(path);
  let current = file,
    opened = 0,
    reads = 0,
    returned = 0;
  const paragraphs = Array.from(
    { length: 25 },
    (_, i) => "第" + (i + 1) + "行 **needle**",
  );
  let disk = "## 旧阅读\n" + paragraphs.join("\n\n");
  let buffer,
    position,
    scroll,
    leaf,
    staleTab = false;
  const moves = [];
  let simulateFolds = false;
  const originalFolds = [
    { from: 0, to: 11 },
    { from: 12, to: 13 },
  ];
  let persisted, delayed;
  const unloadFile = async function () {
    // Obsidian snapshots synchronously on close, then drains pending work.
    persisted = this.currentMode.getFoldInfo().folds;
    await tick();
    delayed?.();
  };
  let cancelled = 0,
    completed = 0;
  const home = {};
  const vault = {
    getAbstractFileByPath: (k) => (k === path ? current : null),
    read: async () => {
      reads++;
      return disk;
    },
    cachedRead: async () => disk,
    create: assert.fail,
    process: assert.fail,
    modify: assert.fail,
  };
  const workspace = {
    on: () => ({}),
    offref() {},
    getLeavesOfType: () => (leaf ? [leaf] : []),
    async revealLeaf(l) {
      assert.equal(l, leaf);
    },
    setActiveLeaf(l) {
      if (l === leaf) return;
      assert.equal(l, home);
      returned++;
    },
    getLeaf(mode) {
      assert.equal(mode, "tab");
      return {
        async openFile(f, opts) {
          assert.equal(f, file);
          assert.equal(opts.state.mode, "source");
          opened++;
          position = scroll = undefined;
          const initial = staleTab ? disk : undefined;
          const view = new fake.MarkdownView();
          view.file = file;
          view.containerEl = doc.body.createDiv();
          view.contentEl = view.containerEl.createDiv();
          view.currentMode = {
            requestSaveFolds: {
              cancel: () => cancelled++,
              run: () => completed++,
            },
          };
          if (simulateFolds) {
            view.onUnloadFile = unloadFile;
            view.currentMode = {
              folds: originalFolds,
              getFoldInfo() {
                return { lines: 14, folds: this.folds };
              },
              applyFoldInfo(info) {
                this.folds = info.folds;
                delayed = () => {
                  persisted = info.folds;
                };
              },
              requestSaveFolds: {
                cancel() {
                  delayed = undefined;
                },
              },
            };
          }
          view.getMode = () => "source";
          view.editor = {
            getValue: () => initial ?? buffer ?? disk,
            getLine(n) {
              return this.getValue().split(/\r?\n/)[n];
            },
            exec: assert.fail,
            setValue: assert.fail,
            setCursor(pos) {
              if (simulateFolds)
                view.currentMode.folds = originalFolds.slice(1);
              moves.push(pos);
              position = pos;
            },
            scrollIntoView(range, center) {
              assert(center);
              scroll = range.from;
            },
            focus() {},
          };
          this.view = view;
          leaf = this;
        },
      };
    },
  };
  const modal = new Search(
    {
      app: { workspace, vault },
      opts: { sections: ["阅读"], aliases: [["阅读", "旧阅读"]] },
      catalog: { paths: new Map([[date, path]]), revision: () => 0 },
    },
    date,
    home,
  );
  modal.modalEl = modal.contentEl;
  modal.open();
  const panel = modal.contentEl;
  const get = (selector) => panel.querySelector(selector);
  const all = (selector) => [...panel.querySelectorAll(selector)];
  const locate = () => all(".df-search-locate");
  const input = () => get("input[type=search]");
  const tick = () => new Promise((resolve) => setImmediate(resolve));
  const submit = async (keyword) => {
    input().value = keyword;
    get("form").dispatchEvent(new window.Event("submit", { cancelable: true }));
    await tick();
  };
  const back = async () => {
    const before = returned;
    doc.querySelector(".df-search-return").click();
    await tick();
    assert.equal(returned, before + 1);
    assert(panel.isConnected);
  };
  const next = () =>
    all("button")
      .find((b) => b.textContent === "下一页")
      .click();
  get("select").value = "阅读";
  await submit("needle");
  assert.equal(locate().length, 12);
  assert.equal(all("article").length, 1);
  next();
  next();
  assert.equal(locate().length, 1);
  assert.equal(locate()[0].textContent, "定位此段");
  Object.defineProperty(panel, "scrollHeight", { value: 1500 });
  Object.defineProperty(panel, "clientHeight", { value: 500 });
  panel.style.overflowY = "auto";
  locate()[0].getBoundingClientRect = () => ({ top: 180 });
  const detail = get("details");
  detail.open = true;
  input().value = "未提交";
  get("select").value = "";
  get("input[type=date]").value = "2026-01-02";
  locate()[0].click();
  assert(detail.open);
  await tick();
  assert.deepEqual(position, { line: 49, ch: 7 });
  assert.deepEqual(scroll, position);
  assert(leaf.view.containerEl.classList.contains("df-search-flash"));
  const before = reads;
  panel.scrollTop = 400;
  await back();
  // The restored button starts at y=0 in jsdom and was at y=180.
  assert.equal(panel.scrollTop, 220);
  assert.equal(reads, before);
  assert.equal(input().value, "未提交");
  assert.equal(get("select").value, "");
  assert.equal(get("input[type=date]").value, "2026-01-02");
  assert.equal(doc.activeElement, locate()[0]);
  assert(get("details").open);
  locate()[0].click();
  await tick();
  buffer = "## 旧阅读\n" + paragraphs.slice(0, 24).join("\n\n");
  await back();
  assert.match(panel.textContent, /2 \/ 2/);
  assert.equal(doc.activeElement, locate()[11]);
  assert.match(get(".df-search-results").textContent, /第24行/);
  buffer = "## 旧阅读\nneedle new\n\n" + paragraphs.slice(0, 24).join("\n\n");
  locate()[11].click();
  await tick();
  assert.deepEqual(position, { line: 49, ch: 7 });
  await back();
  assert.match(panel.textContent, /3 \/ 3/);
  assert.equal(doc.activeElement, locate()[0]);
  buffer = "## 旧阅读\nneedle\n\nneedle";
  await submit("needle");
  buffer = "## 旧阅读\nneedle";
  locate()[0].click();
  await tick();
  assert.equal(position, undefined);
  assert.equal(notices.at(-1), "内容已变化，无法定位，已打开当天原文");
  buffer = "";
  await back();
  assert.match(panel.textContent, /暂无匹配记录/);
  assert.equal(doc.activeElement, input());
  await submit(date);
  assert.equal(locate().length, 0);
  get(".df-search-day-header button").click();
  await tick();
  assert.equal(position, undefined);
  await back();
  assert.equal(doc.activeElement, get(".df-search-day-header button"));
  buffer = "## 旧阅读\n   正文";
  await submit(date);
  assert.equal(locate()[0].textContent, "定位此块");
  locate()[0].click();
  await tick();
  assert.deepEqual(position, { line: 1, ch: 3 });
  assert(!leaf.view.containerEl.classList.contains("df-search-flash"));
  await back();
  const total = opened;
  for (const replacement of [null, new TFile(path), file]) {
    current = replacement;
    if (current === file) file.path = "renamed.md";
    locate()[0].click();
    await tick();
    assert.equal(opened, total);
    assert(panel.isConnected);
    assert.match(notices.at(-1), /重新搜索/);
  }
  file.path = path;
  buffer = undefined;
  leaf = undefined;
  disk = "## 旧阅读\nneedle\n\nneedle";
  await submit("needle");
  const collapsed = all("details")[1];
  locate()[1].click();
  assert.equal(collapsed.open, false);
  await tick();
  assert.deepEqual(position, { line: 3, ch: 0 });
  await back();
  disk = "## 旧阅读\nneedle";
  locate()[1].click();
  await tick();
  assert.equal(position, undefined);
  await back();
  assert.equal(locate().length, 1);
  // Inserting a result moves #12 to the start of the next page.
  // Its old offset is unreachable. A later reflow makes it reachable.
  leaf = undefined;
  disk = "## 旧阅读\n" + paragraphs.join("\n\n");
  await submit("needle");
  let panelTop = 60;
  panel.getBoundingClientRect = () => ({ top: panelTop });
  locate()[11].getBoundingClientRect = () => ({
    top: panelTop + 420,
    height: 30,
  });
  locate()[11].click();
  await tick();
  buffer = "## 旧阅读\nadded needle\n\n" + paragraphs.join("\n\n");
  panelTop = 120;
  panel.scrollTop = 80;
  const oldObserver = global.ResizeObserver;
  let resize;
  global.ResizeObserver = class extends oldObserver {
    constructor(callback) {
      super();
      resize = callback;
    }
  };
  await back();
  global.ResizeObserver = oldObserver;
  assert.equal(doc.activeElement, locate()[0]);
  assert.match(locate()[0].parentElement.textContent, /第12行/);
  assert.match(panel.textContent, /2 \/ 3/);
  let natural = 260;
  const button = locate()[0];
  button.getBoundingClientRect = () => ({
    top: panelTop + natural - panel.scrollTop,
    height: 30,
  });
  for (natural of [260, 700, 1600]) {
    resize();
    const expected = Math.max(natural - 1000, Math.min(420, natural));
    assert(
      Math.abs(button.getBoundingClientRect().top - panelTop - expected) <= 4,
    );
  }
  buffer = undefined;
  for (const newline of ["\n", "\r\n"]) {
    leaf = undefined;
    disk = [
      "## 旧阅读",
      ...Array(9).fill(""),
      "😀 **key** key",
      "",
      "",
      "  soft",
      "wrap",
    ].join(newline);
    await submit("key");
    moves.length = 0;
    locate()[0].click();
    await tick();
    assert.deepEqual(moves, [
      { line: 10, ch: 6 },
      { line: 10, ch: 5 },
    ]);
    assert.deepEqual(scroll, position);
    await back();

    await submit("soft wrap");
    const original = leaf;
    const previous = cancelled,
      priorFolds = completed;
    assert(previous > 0);
    const priorDisk = disk;
    const draft = (buffer = "前文" + newline.repeat(2) + disk);
    staleTab = true;
    locate()[0].click();
    await tick();
    assert.equal(leaf, original);
    assert.equal(cancelled, previous);
    assert.equal(completed, priorFolds + 1);
    assert.deepEqual(position, { line: 15, ch: 2 });
    assert.deepEqual(scroll, position);
    assert.equal(buffer, draft);
    assert.equal(disk, priorDisk);
    await back();
    staleTab = false;
    buffer = undefined;
  }
  simulateFolds = true;
  disk = [
    "## Alpha",
    "onlyword",
    ...Array(10).fill("more"),
    "## Beta",
    "end",
  ].join("\n");
  for (const action of ["return", "direct", "dispose", "user", "edit"]) {
    leaf = undefined;
    if (!panel.isConnected) modal.open();
    await submit("onlyword");
    persisted = originalFolds;
    locate()[0].click();
    await tick();
    const view = leaf.view;
    assert.deepEqual(view.currentMode.folds, originalFolds.slice(1));
    if (action === "user") view.currentMode.folds = [];
    if (action === "edit") buffer = disk + "!";
    if (action === "return") await back();
    else if (action !== "direct") modal.dispose();
    if (action !== "direct") assert.equal(view.onUnloadFile, unloadFile);
    await view.onUnloadFile(file);
    assert.equal(view.onUnloadFile, unloadFile);
    assert.deepEqual(
      persisted,
      action === "user"
        ? []
        : action === "edit"
          ? originalFolds.slice(1)
          : originalFolds,
    );
    // Restoration must not queue a stale write over a later user operation.
    persisted = [];
    delayed?.();
    assert.deepEqual(persisted, []);
    modal.dispose();
    buffer = undefined;
  }
  simulateFolds = false;
  modal.open();
  leaf = undefined;
  let release;
  vault.cachedRead = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  await submit("old");
  vault.cachedRead = async () => "new";
  await submit("new");
  input().focus();
  release("old");
  await tick();
  assert.equal(get("mark").textContent, "new");
  assert.equal(doc.activeElement, input());
  modal.dispose();
}

test("distributed bundle does not reference dependencies outside the project", () => {
  assert.doesNotMatch(
    bundle,
    /(?:\.\.\/)+(?:[^"\n]*\/)?node_modules\/|\/(?:Users|home|private\/tmp)\/[^/\n]+\/[^\n]*node_modules\//,
  );
});
