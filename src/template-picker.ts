import { Modal, TFile, type App } from "obsidian";
import { day, template } from "./core";
import type DailyFolio from "./main";

const missing = "找不到模板，请重新选择。";

export async function readTemplate(
  plugin: DailyFolio,
  path: string,
  date = day(),
  allowLegacy = false,
) {
  const vault = plugin.app.vault;
  const legacy = plugin.legacy;
  await legacy.ready;
  const file = vault.getAbstractFileByPath(path);
  if (!(file instanceof TFile) || file.path !== path) {
    legacy.changed(path);
    if (
      vault
        .getMarkdownFiles()
        .some((f) => f.path.toLowerCase() === path.toLowerCase())
    )
      throw Error("路径大小写不符，请选择实际路径。");
    throw Error(missing);
  }
  if (file.extension.toLowerCase() !== "md")
    throw Error("请选择 Markdown 文件。");
  let raw: string;
  try {
    raw = await vault.read(file);
  } catch {
    throw Error("无法读取模板，请检查文件权限或重新选择。");
  }
  if (file.path !== path || vault.getAbstractFileByPath(path)?.path !== path) {
    legacy.changed(path);
    throw Error(missing);
  }
  if (raw.trim() || !legacy.allows(file)) legacy.changed(path);
  if (!raw.trim()) {
    if (allowLegacy && legacy.allows(file)) return null;
    throw Error("模板内容为空，请补充内容或更换模板");
  }
  return template(raw, date);
}

async function templateFolder(app: App) {
  const { adapter, configDir } = app.vault;
  try {
    const config = JSON.parse(
      await adapter.read(configDir + "/templates.json"),
    ) as { folder?: unknown };
    return typeof config.folder === "string"
      ? config.folder.replace(/^\/+|\/+$/g, "")
      : "";
  } catch {
    return "";
  }
}

function action(parent: HTMLElement, text: string, fn: () => void) {
  const button = parent.createEl("button", { text, type: "button" });
  button.onclick = fn;
  return button;
}

export function confirmClear(app: App, clear: () => void) {
  const m = new Modal(app);
  m.setTitle("清除模板路径？");
  m.contentEl.createEl("p", {
    text: "仅清除本机路径，保留文件、栏目和已有日记。",
  });
  const row = m.contentEl.createDiv({ cls: "df-template-actions" });
  action(row, "取消", () => m.close());
  action(row, "确认清除", () => {
    m.close();
    clear();
  });
  m.open();
}

export function pickTemplate(
  plugin: DailyFolio,
  accept: (path: string) => void,
) {
  const { app } = plugin;
  const m = new Modal(app);
  m.setTitle("选择模板");
  const panel = m.contentEl;
  panel.addClass("df-template-picker");
  let revision = 0;
  let closed = false;
  m.onClose = () => {
    closed = true;
    revision++;
  };
  const bar = panel.createDiv({ cls: "df-template-actions" });
  const cancel = action(bar, "取消", () => m.close());
  const query = bar.createEl("input", {
    type: "search",
    attr: {
      placeholder: "全库搜索文件名或路径",
      "aria-label": "搜索文件名或路径",
    },
  });
  action(bar, "清空", () => {
    query.value = "";
    render();
  });
  const status = panel.createDiv({ attr: { role: "status" } });
  const list = panel.createDiv({ cls: "df-template-list" });
  let files: string[] = [];
  const folders = new Set<string>();
  const parent = (path: string) => path.substring(0, path.lastIndexOf("/"));
  const children = new Map<string, string[]>();
  let current = "";
  const nav = panel.createDiv({ cls: "df-template-actions" });
  const go = (path: string) => {
    current = path;
    query.value = "";
    render();
  };
  action(nav, "库根", () => go(""));
  const up = action(nav, "上级", () => go(parent(current)));
  const location = nav.createEl("strong");
  panel.append(status, list);
  function select(path: string) {
    const id = ++revision;
    status.textContent = "正在检查模板…";
    void readTemplate(plugin, path).then(
      () => {
        if (id !== revision) return;
        m.close();
        accept(path);
      },
      (error: Error) => {
        if (id === revision) {
          status.textContent = error.message;
          action(status, "重试", () => select(path));
          action(status, "更换", () => go(parent(path)));
        }
      },
    );
  }
  function render() {
    revision++;
    status.textContent = "";
    list.empty();
    const key = query.value.toLowerCase();
    location.textContent = key ? "全库搜索" : "/" + current;
    up.disabled = !current;
    const matches = key
      ? files.filter((path) => path.toLowerCase().includes(key))
      : (children.get(current) ?? []);
    if (!matches.length) {
      status.textContent = files.length
        ? key
          ? "没有搜索结果，请清空搜索。"
          : "当前目录没有可选文件。"
        : "请先在库内创建 Markdown 文件";
      return;
    }
    let offset = 0;
    function more() {
      const end = Math.min(matches.length, offset + 80);
      for (; offset < end; offset++) {
        const path = matches[offset];
        if (folders.has(path)) {
          action(list, "📁 " + path.slice(path.lastIndexOf("/") + 1), () =>
            go(path),
          );
          continue;
        }
        const row = action(list, "", () => select(path));
        row.createEl("strong", { text: path.slice(path.lastIndexOf("/") + 1) });
        row.createEl("small", { text: path });
      }
      if (offset < matches.length) {
        const next = action(list, "显示更多", () => {
          next.remove();
          more();
        });
      }
    }
    more();
    list.scrollTop = 0;
  }
  query.oninput = render;
  m.open();
  cancel.focus();
  void templateFolder(app).then((folder) => {
    if (closed) return;
    files = app.vault
      .getMarkdownFiles()
      .map((f) => f.path)
      .sort();
    for (const f of app.vault.getAllFolders?.() ?? [])
      if (f.path !== "/") folders.add(f.path);
    for (const file of files) {
      for (let dir = parent(file); dir && !folders.has(dir); dir = parent(dir))
        folders.add(dir);
    }
    const candidates = Array.from(folders).filter((path) =>
      /^templates?$/i.test(path),
    );
    const priority = (path: string) => (candidates.includes(path) ? 0 : 1);
    const dirs = Array.from(folders).sort(
      (a, b) => priority(a) - priority(b) || a.localeCompare(b),
    );
    for (const path of [...dirs, ...files]) {
      const dir = parent(path);
      const rows = children.get(dir) ?? [];
      rows.push(path);
      children.set(dir, rows);
    }
    current = files.includes(plugin.opts.template)
      ? parent(plugin.opts.template)
      : folders.has(folder)
        ? folder
        : candidates.length === 1
          ? candidates[0]
          : "";
    render();
  });
}

export function templateControls(
  host: HTMLElement,
  p: DailyFolio,
  onChange?: () => void,
) {
  host.addClass("df-template-file");
  let revision = 0;
  function save(path: string) {
    p.legacy.revoke();
    p.opts.template = path;
    p.save();
    onChange?.();
    draw();
  }
  function draw() {
    host.empty();
    const path = p.opts.template;
    revision++;
    host.createDiv({
      text: "仅本机生效，手机和电脑需分别选择。外部模板优先于栏目",
    });
    host.createDiv({
      text: "下次新建生效。新日记会复制所选文件内容，支持静态 Markdown 和 {{date}}。",
    });
    if (path) {
      host.createEl("strong", { text: path.slice(path.lastIndexOf("/") + 1) });
      host.createEl("small", { text: path });
      const warning = host.createDiv({ attr: { role: "alert" } });
      void readTemplate(p, path, day(), true)
        .then((raw) => {
          if (raw === null)
            warning.textContent = "旧模板为空，新建日记时仅写入正文。";
        })
        .catch((e: Error) => {
          warning.textContent = e.message;
        });
    }
    const row = host.createDiv({ cls: "df-template-actions" });
    action(row, path ? "更换" : "选择模板", () => {
      revision++;
      pickTemplate(p, save);
    });
    if (path)
      action(row, "清除", () => {
        revision++;
        confirmClear(p.app, () => save(""));
      });
    const advanced = host.createEl("details");
    advanced.createEl("summary", { text: "高级 · 手动输入路径" });
    const form = advanced.createDiv({ cls: "df-template-actions" });
    const input = form.createEl("input", {
      type: "text",
      value: path,
      attr: { "aria-label": "模板路径", placeholder: "templates/journal.md" },
    });
    const error = advanced.createDiv({ attr: { role: "alert" } });
    input.oninput = () => {
      revision++;
      error.textContent = "";
    };
    action(form, "应用", () => {
      const candidate = input.value.trim();
      const request = ++revision;
      void readTemplate(p, candidate).then(
        () => {
          if (request === revision && input.isConnected) save(candidate);
        },
        (e: Error) => {
          if (request === revision) error.textContent = e.message;
        },
      );
    });
  }
  draw();
}
