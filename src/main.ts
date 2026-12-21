import {
  App,
  FileSystemAdapter,
  Modal,
  Notice,
  Platform,
  Plugin,
  PluginSettingTab,
  Setting,
  TFile,
  TFolder,
} from "obsidian";
import { imagePath, withCover } from "./covers";
import { Catalog } from "./catalog";
import {
  append,
  completeTodo,
  type Todo,
  builtinFor,
  defaults as basic,
  sectionsOf,
  aliasesOf,
  type SectionAlias,
  inferSections,
  day,
  template,
  replacePart,
  valid,
} from "./core";
import { Folio, TYPE, themes } from "./view";
import { tasksApi } from "./todo";
import { defaultDateFormat, JournalSource } from "./journal-source";
import { openSourcePreview } from "./source-preview";
import type { Repo } from "./git";

// The community bundle excludes the desktop Git implementation entirely.
declare const COMMUNITY_BUILD: boolean;
let desktopGit: ReturnType<typeof import("./git").createGit> | undefined;
const defaults = {
  sections: basic,
  aliases: [] as SectionAlias[],
  folder: "daily",
  dateFormat: defaultDateFormat,
  sourceReviewed: false,
  theme: "mist",
  startup: false,
  nativeEditor: false,
  template: "",
  prompt: "",
  focus: false,
};
export default class DailyFolio extends Plugin {
  opts = { ...defaults };
  catalog!: Catalog;
  status = "";
  private redraw?: number;
  private schedule?: number;
  private repo?: Repo;
  private pending = new Map<string, string>();
  private busy = false;
  private stopped = false;
  private writing = new Set<string>();
  private sourceModal?: Modal;
  async onload() {
    if (
      (typeof COMMUNITY_BUILD === "undefined" || !COMMUNITY_BUILD) &&
      Platform.isDesktopApp
    )
      desktopGit = (await import("./git")).createGit(Platform);
    const saved = this.app.loadLocalStorage("daily-folio-settings") as Partial<
      typeof defaults
    > | null;
    this.opts = {
      ...defaults,
      ...saved,
      sourceReviewed: saved?.sourceReviewed ?? !!saved,
    };
    let source: JournalSource;
    try {
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    } catch {
      this.opts.folder = defaults.folder;
      this.opts.dateFormat = defaults.dateFormat;
      source = new JournalSource(this.opts.folder, this.opts.dateFormat);
    }
    this.registerView(TYPE, (l) => new Folio(l, this));
    this.addRibbonIcon("calendar-heart", "打开拾日", () => void this.open());
    this.addCommand({
      id: "open",
      name: "打开拾日",
      callback: () => void this.open(),
    });
    this.addCommand({
      id: "month",
      name: "打开拾日月览",
      callback: () => void this.open().then((v) => v?.openMonth()),
    });
    this.addCommand({
      id: "today",
      name: "写今天",
      callback: () => void this.open().then((v) => v?.writeToday()),
    });
    this.addCommand({
      id: "history",
      name: "那年今日",
      callback: () => void this.open().then((v) => v?.history(day())),
    });
    this.addSettingTab(new Settings(this.app, this));
    this.catalog = new Catalog(
      this.app,
      source,
      () => this.refresh(),
      this.opts.sections,
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      if (!saved?.sections) {
        const recent = vault
          .getMarkdownFiles()
          .map((f) => ({ f, date: source.key(f.path) }))
          .filter(({ date }) => date)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 3);
        const samples = recent.map(
          ({ f }) =>
            this.app.metadataCache
              ?.getFileCache?.(f)
              ?.headings?.filter((h) => h.level === 2)
              .map((h) => h.heading) || [],
        );
        this.opts.sections = inferSections(samples);
        this.save();
        this.reset();
      } else void this.catalog.start();
      for (const event of ["create", "modify", "delete"] as const) {
        const callback = (f: { path: string }) =>
          this.catalog.change(f.path, event === "delete");
        this.registerEvent(vault.on(event as "create", callback));
      }
      this.registerEvent(
        vault.on("rename", (f, old) => {
          if (f instanceof TFolder) {
            this.reset();
            return;
          }
          this.catalog.change(old, true);
          this.catalog.change(f.path);
        }),
      );
      if (this.opts.startup) void this.open();
    });
    let today = day();
    this.registerInterval(
      window.setInterval(() => {
        if (today !== day()) {
          today = day();
          this.refresh();
        }
      }, 60000),
    );
    if (desktopGit && Platform.isDesktopApp)
      this.repo =
        (this.app.loadLocalStorage("daily-folio-repo") as Repo | null) ??
        undefined;
    if (this.repo) this.status = "Git 已启用";
  }
  reset() {
    this.catalog?.close();
    this.catalog = new Catalog(
      this.app,
      new JournalSource(this.opts.folder, this.opts.dateFormat),
      () => this.refresh(),
      this.opts.sections,
    );
    void this.catalog.start();
  }
  path(d: string) {
    return this.catalog.source.path(d);
  }
  configureSource(detect = false) {
    this.sourceModal?.close();
    this.sourceModal = openSourcePreview(this, detect);
  }
  previewSourceOnce() {
    if (this.opts.sourceReviewed) return;
    this.opts.sourceReviewed = true;
    this.save();
    this.configureSource(true);
  }
  applySource(source: JournalSource, templatePath: string) {
    const changed =
      source.folder !== this.opts.folder ||
      source.format !== this.opts.dateFormat;
    if (changed && this.repo) this.setRepo();
    this.opts.folder = source.folder;
    this.opts.dateFormat = source.format;
    this.opts.template = templatePath;
    this.opts.sourceReviewed = true;
    this.save();
    if (changed) this.reset();
  }
  configureSections() {
    const m = new Modal(this.app);
    m.setTitle("日记模板");
    m.contentEl.createEl("p", {
      text: "每行一个二级标题，支持普通文字、表情和 [[双链]]。可增删或调整顺序。仅影响识别和新日记，不批量改写旧文件。",
    });
    const input = m.contentEl.createEl("textarea", { cls: "df-config" });
    input.setAttribute("aria-label", "日记栏目");
    input.value = this.opts.sections.join("\n");
    m.contentEl.createEl("p", {
      text: "旧标题每行一条，例如「随想 = 每日碎碎念」。用于搜索和筛选。",
    });
    const aliases = m.contentEl.createEl("textarea", {
      cls: "df-config df-aliases",
      attr: { "aria-label": "旧标题别名" },
    });
    aliases.value = this.opts.aliases
      .map(([name, alias]) => name + " = " + alias)
      .join("\n");
    const templateFile = m.contentEl
      .createEl("label", {
        cls: "df-template-file",
        text: "模板文件（选填）",
      })
      .createEl("input", {
        type: "text",
        value: this.opts.template,
        attr: { placeholder: "留空使用内置模板", "aria-label": "模板文件" },
      });
    const save = m.contentEl.createEl("button", {
      text: "保存模板",
      cls: "mod-cta",
    });
    save.onclick = () => {
      try {
        const list = sectionsOf(input.value);
        const mapping = aliasesOf(aliases.value, list);
        this.opts.sections = list;
        this.opts.aliases = mapping;
        this.opts.template = templateFile.value.trim();
        this.save();
        this.reset();
        m.close();
      } catch (e) {
        new Notice(String(e));
      }
    };
    m.open();
  }
  save() {
    this.app.saveLocalStorage("daily-folio-settings", this.opts);
    this.refresh();
  }
  refresh() {
    if (this.stopped || this.redraw !== undefined) return;
    this.redraw = window.setTimeout(() => {
      this.redraw = undefined;
      for (const leaf of this.app.workspace.getLeavesOfType(TYPE))
        if (leaf.view instanceof Folio) leaf.view.update();
    }, 110);
  }
  async open() {
    const w = this.app.workspace;
    const leaf = w.getLeavesOfType(TYPE)[0] || w.getLeaf("tab");
    if (leaf.getViewState().type !== TYPE)
      await leaf.setViewState({ type: TYPE, active: true });
    await w.revealLeaf(leaf);
    if (leaf.view instanceof Folio) return leaf.view;
  }
  private saved(path: string, written: string) {
    this.catalog.change(path);
    if (this.repo) {
      this.pending.set(path, written);
      this.status = "本地已存 · 待同步";
      this.defer();
    }
  }
  async finishTodo(d: string, todo: Todo) {
    const path = this.catalog.paths.get(d);
    const row = this.catalog.rows.get(d);
    const vault = this.app.vault;
    const file = path && vault.getAbstractFileByPath(path);
    if (!path || !(file instanceof TFile) || !row?.todos.includes(todo))
      throw Error("待办已变化，请刷新后重试");
    if (this.writing.has(path)) throw Error("正在保存");
    this.writing.add(path);
    try {
      const written = await vault.process(file, (raw) => {
        if (row !== this.catalog.rows.get(d) || file.path !== path)
          throw Error("日记已变化，请刷新后重试");
        const api = tasksApi(this.app);
        if (api?.executeToggleTaskDoneCommand)
          return completeTodo(raw, todo, (line) =>
            api.executeToggleTaskDoneCommand!(line, path),
          );
        if (
          /🔁|🏁\s*delete|(?:\[|\()(?:repeat|onCompletion)::/i.test(todo.text)
        )
          throw Error("请启用 Tasks 插件来处理重复规则或完成后操作");
        return completeTodo(raw, todo);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  draftCover(d: string): string {
    const path: unknown = this.app.loadLocalStorage(
      "daily-folio-cover:" + this.path(d),
    );
    return typeof path === "string" ? path : "";
  }
  async setCover(
    d: string,
    folder: string,
    base: string | null,
    image: string,
    expectedPath?: string,
  ) {
    const v = this.app.vault;
    if (!valid(d) || folder !== this.opts.folder)
      throw Error("日记目录或日期已变化");
    if (
      image &&
      (!imagePath(image) || !(v.getAbstractFileByPath(image) instanceof TFile))
    )
      throw Error("找不到库内图片");
    const path = this.path(d);
    if (expectedPath !== undefined && expectedPath !== path)
      throw Error("日记来源已变化，请重新选择封面");
    if (this.writing.has(path)) throw Error("正在保存");
    this.writing.add(path);
    try {
      const file = v.getAbstractFileByPath(path);
      if (!file && base === null) {
        this.app.saveLocalStorage("daily-folio-cover:" + path, image || null);
        this.refresh();
        return;
      }
      if (!(file instanceof TFile) || base === null)
        throw Error("文件状态已变化，请重新选择");
      const written = await v.process(file, (raw) => {
        if (this.path(d) !== path || raw !== base)
          throw Error("日记已变化，请重新选择封面");
        return withCover(raw, image);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  async write(
    d: string,
    i: number,
    text: string,
    folder: string,
    base: string | null,
    replace = false,
    expectedPath?: string,
  ) {
    if (!valid(d) || !text.trim() || folder !== this.opts.folder)
      throw Error("请检查日期、目录和内容");
    const path = this.path(d);
    const { sections, template: templatePath } = this.opts;
    const check = () => {
      if (
        this.stopped ||
        this.path(d) !== path ||
        (expectedPath !== undefined && expectedPath !== path) ||
        sections !== this.opts.sections ||
        templatePath !== this.opts.template
      )
        throw Error("日记来源或模板已变化，请重新打开草稿");
    };
    check();
    if (this.writing.has(path)) throw Error("正在保存");
    this.writing.add(path);
    try {
      const v = this.app.vault;
      const f = v.getAbstractFileByPath(path);
      let written = "";
      if (f instanceof TFile) {
        await v.process(f, (raw) => {
          check();
          if (raw !== base)
            throw Error("原文已变化。草稿已保留，请先核对原文再重新打开草稿。");
          return (written = replace
            ? replacePart(raw, i, text, sections)
            : append(raw, i, text, sections));
        });
      } else {
        if (f || base !== null) throw Error("文件状态已改变，请重新打开草稿");
        let raw = builtinFor(sections);
        if (templatePath) {
          const t = v.getAbstractFileByPath(templatePath);
          if (!(t instanceof TFile) || t.extension !== "md")
            throw Error("未找到模板");
          raw = await v.read(t);
        }
        check();
        written = append(template(raw, d), i, text, sections);
        const cover = this.draftCover(d);
        if (cover) written = withCover(written, cover);
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (v.getAbstractFileByPath(parent)) continue;
          try {
            await v.createFolder(parent);
          } catch (error) {
            if (!(v.getAbstractFileByPath(parent) instanceof TFolder))
              throw error;
          }
          check();
        }
        await v.create(path, written);
        if (cover) this.app.saveLocalStorage("daily-folio-cover:" + path, null);
      }
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  get root() {
    const a = this.app.vault.adapter;
    return a instanceof FileSystemAdapter ? a.getBasePath() : "";
  }
  get managed() {
    return !!this.repo;
  }
  setRepo(r?: Repo) {
    this.repo = r;
    this.pending.clear();
    window.clearTimeout(this.schedule);
    this.app.saveLocalStorage("daily-folio-repo", r || null);
    this.status = r ? "Git 已启用" : "";
    this.refresh();
  }
  private defer() {
    window.clearTimeout(this.schedule);
    this.schedule = window.setTimeout(() => void this.flush(), 60000);
  }
  async flush() {
    if (!desktopGit || this.busy || !this.repo || this.stopped) return;
    this.busy = true;
    const r = this.repo,
      files = new Map(this.pending);
    try {
      this.status = "检查 Git…";
      this.refresh();
      await desktopGit.sync(
        this.root,
        r,
        files,
        () => this.repo === r && !this.stopped,
      );
      if (r !== this.repo) return;
      for (const [path, raw] of files)
        if (this.pending.get(path) === raw) this.pending.delete(path);
      this.status = this.pending.size ? "待同步" : "Git 已检查";
      if (this.pending.size) this.defer();
    } catch (e) {
      this.status = "同步暂停";
      new Notice(String(e), 9000);
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
  onunload() {
    this.stopped = true;
    this.sourceModal?.close();
    this.catalog.close();
    window.clearTimeout(this.redraw);
    window.clearTimeout(this.schedule);
  }
}
class Settings extends PluginSettingTab {
  constructor(
    app: App,
    private p: DailyFolio,
  ) {
    super(app, p);
  }
  // Obsidian before 1.13 renders the same definitions manually.
  display() {
    const c = this.containerEl;
    c.empty();
    for (const group of this.getSettingDefinitions()) {
      new Setting(c).setName(group.heading).setHeading();
      for (const row of group.items) {
        const setting = new Setting(c).setName(row.name);
        if (row.desc) setting.setDesc(row.desc);
        row.render(setting);
      }
    }
  }
  getSettingDefinitions() {
    const p = this.p;
    type Row = {
      name: string;
      desc?: string;
      render: (setting: Setting) => void;
    };
    const journal: Row[] = [];
    const groups = [
      { type: "group" as const, heading: "日记与外观", items: journal },
    ];
    journal.push({
      name: "启动时打开拾日",
      desc: "只打开视图，不创建文件",
      render: (setting) => {
        setting.addToggle((t) =>
          t.setValue(p.opts.startup).onChange((v) => {
            p.opts.startup = v;
            p.save();
          }),
        );
      },
    });
    journal.push({
      name: "使用原生编辑器",
      desc: "点已有日记的栏目时，在 Obsidian 编辑器中打开原文。未创建的日记、缺少的栏目和本机草稿仍在拾日内编辑。",
      render: (setting) => {
        setting.addToggle((t) =>
          t.setValue(p.opts.nativeEditor).onChange((v) => {
            p.opts.nativeEditor = v;
            p.save();
          }),
        );
      },
    });
    journal.push({
      name: "主题",
      desc: "",
      render: (setting) => {
        setting.addDropdown((t) =>
          t
            .addOptions(themes)
            .setValue(p.opts.theme)
            .onChange((v) => {
              p.opts.theme = v;
              p.save();
            }),
        );
      },
    });
    journal.push({
      name: "日记模板",
      desc: "管理标题、顺序与新日记模板",
      render: (setting) => {
        setting.addButton((b) =>
          b.setButtonText("编辑模板").onClick(() => p.configureSections()),
        );
      },
    });
    journal.push({
      name: "日记来源",
      desc: "预览匹配的日记，设置目录和日期格式",
      render: (setting) => {
        setting.addButton((b) =>
          b.setButtonText("预览与设置").onClick(() => p.configureSource()),
        );
      },
    });
    journal.push({
      name: "模板文件",
      desc: "留空使用内置模板。支持静态 Markdown 和 {{date}}，不执行 Templater 脚本。",
      render: (setting) => {
        setting.addText((t) =>
          t
            .setPlaceholder("templates/journal.md")
            .setValue(p.opts.template)
            .onChange((v) => {
              p.opts.template = v.trim();
              p.save();
            }),
        );
      },
    });
    journal.push({
      name: "写作提示",
      desc: "仅在写作时显示",
      render: (setting) => {
        setting.addText((t) =>
          t.setValue(p.opts.prompt).onChange((v) => {
            p.opts.prompt = v;
            p.save();
          }),
        );
      },
    });
    if (!desktopGit || !Platform.isDesktopApp || !p.root) return groups;
    const { git, identity } = desktopGit;
    const repo: Row[] = [];
    groups.push({ type: "group", heading: "Git · 当前设备", items: repo });
    repo.push({
      name: "检查本地状态",
      desc: "不联网，不修改仓库",
      render: (setting) => {
        setting.addButton((b) =>
          b.setButtonText("检查").onClick(async () => {
            try {
              new Notice(
                (await git(p.root, "status", "--short", "--branch")).slice(
                  0,
                  400,
                ),
                8000,
              );
            } catch (e) {
              new Notice(String(e));
            }
          }),
        );
      },
    });
    repo.push({
      name: "自动提交和推送",
      desc: "仅用于已配置上游的私有日记库。确认远端访问权限，并关闭其他自动同步工具。保存 60 秒后尝试推送，退出应用会取消待执行任务。",
      render: (setting) => {
        const status = setting.descEl.createDiv();
        const retry = setting.controlEl.createEl("button", {
          text: "立即检查并重试",
        });
        setting.addButton((b) => {
          const refresh = () => {
            b.setButtonText(p.managed ? "关闭" : "检查上游");
            status.setText(p.managed ? p.status : "");
            retry.hidden = !p.managed;
          };
          refresh();
          retry.onclick = () => {
            void p.flush().finally(refresh);
          };
          b.onClick(async () => {
            if (p.managed) {
              p.setRepo();
              refresh();
              return;
            }
            try {
              const repo = await identity(p.root);
              if (
                repo.url.includes("://") &&
                repo.url.split("://")[1].split("/")[0].includes("@")
              )
                throw Error("请使用不含凭据的仓库地址");
              const m = new Modal(this.app);
              m.setTitle("允许将日记推送至此远端？");
              m.contentEl.createEl("p", {
                text: repo.url + " · " + repo.branch,
              });
              m.contentEl.createEl("p", {
                text: "仅推送拾日写入的日期文件，包含完整正文。不会自动拉取或合并。",
              });
              m.contentEl.createEl("button", { text: "允许自动推送" }).onclick =
                () => {
                  p.setRepo(repo);
                  m.close();
                  refresh();
                };
              m.open();
            } catch (e) {
              new Notice(String(e));
            }
          });
        });
      },
    });
    return groups;
  }
}
