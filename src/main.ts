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
  inferSections,
  key,
  checkFolder,
  day,
  template,
  replacePart,
  valid,
} from "./core";
import { Folio, TYPE, themes } from "./view";
import { git, identity, Repo, sync } from "./git";
const defaults = {
  sections: basic,
  folder: "daily",
  theme: "mist",
  startup: false,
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
  async onload() {
    const saved = this.app.loadLocalStorage("daily-folio-settings");
    this.opts = {
      ...defaults,
      ...saved,
    };
    if (!checkFolder(this.opts.folder)) this.opts.folder = "daily";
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
      this.opts.folder,
      () => this.refresh(),
      this.opts.sections,
    );
    const vault = this.app.vault;
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      if (!saved?.sections) {
        const recent = vault
          .getMarkdownFiles()
          .filter((f) => key(f.path, this.opts.folder))
          .sort((a, b) => b.path.localeCompare(a.path))
          .slice(0, 3);
        const samples = recent.map(
          (f) =>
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
    if (Platform.isDesktopApp)
      this.repo = this.app.loadLocalStorage("daily-folio-repo") || undefined;
    if (this.repo) this.status = "Git 已启用";
  }
  reset() {
    this.catalog?.close();
    this.catalog = new Catalog(
      this.app,
      this.opts.folder,
      () => this.refresh(),
      this.opts.sections,
    );
    void this.catalog.start();
  }
  configureSections() {
    const m = new Modal(this.app);
    m.setTitle("日记栏目");
    m.contentEl.createEl("p", {
      text: "每行一个二级标题，支持普通文字、表情和 [[双链]]。可增删或调整顺序。仅影响识别和新日记，不批量改写旧文件。",
    });
    const input = m.contentEl.createEl("textarea", { cls: "df-config" });
    input.value = this.opts.sections.join("\n");
    const save = m.contentEl.createEl("button", {
      text: "应用栏目",
      cls: "mod-cta",
    });
    save.onclick = () => {
      try {
        const list = sectionsOf(input.value);
        this.opts.sections = list;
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
        return completeTodo(raw, todo);
      });
      this.saved(path, written);
    } finally {
      this.writing.delete(path);
    }
  }
  draftCover(d: string): string {
    return (
      this.app.loadLocalStorage(
        "daily-folio-cover:" + this.opts.folder + "/" + d + ".md",
      ) || ""
    );
  }
  async setCover(
    d: string,
    folder: string,
    base: string | null,
    image: string,
  ) {
    const v = this.app.vault;
    if (!valid(d) || folder !== this.opts.folder || !checkFolder(folder))
      throw Error("日记目录或日期已变化");
    if (
      image &&
      (!imagePath(image) || !(v.getAbstractFileByPath(image) instanceof TFile))
    )
      throw Error("找不到库内图片");
    const path = folder + "/" + d + ".md";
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
        if (raw !== base) throw Error("日记已变化，请重新选择封面");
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
  ) {
    if (
      !valid(d) ||
      !text.trim() ||
      folder !== this.opts.folder ||
      !checkFolder(folder)
    )
      throw Error("请检查日期、目录和内容");
    const path = folder + "/" + d + ".md";
    if (this.writing.has(path)) throw Error("正在保存");
    this.writing.add(path);
    try {
      const v = this.app.vault;
      const f = v.getAbstractFileByPath(path);
      let written = "";
      if (f instanceof TFile) {
        await v.process(f, (raw) => {
          if (raw !== base)
            throw Error("原文已变化。草稿已保留，请先核对原文再重新打开草稿。");
          return (written = replace
            ? replacePart(raw, i, text, this.opts.sections)
            : append(raw, i, text, this.opts.sections));
        });
      } else {
        if (f || base !== null) throw Error("文件状态已改变，请重新打开草稿");
        let raw = builtinFor(this.opts.sections);
        if (this.opts.template) {
          const t = v.getAbstractFileByPath(this.opts.template);
          if (!(t instanceof TFile) || t.extension !== "md")
            throw Error("未找到模板");
          raw = await v.read(t);
        }
        written = append(template(raw, d), i, text, this.opts.sections);
        const cover = this.draftCover(d);
        if (cover) written = withCover(written, cover);
        if (!v.getAbstractFileByPath(folder)) await v.createFolder(folder);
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
    if (this.busy || !this.repo || this.stopped) return;
    this.busy = true;
    const r = this.repo,
      files = new Map(this.pending);
    try {
      this.status = "检查 Git…";
      this.refresh();
      await sync(this.root, r, files, () => this.repo === r && !this.stopped);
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
  display() {
    const { containerEl: c, p } = this;
    c.empty();
    new Setting(c).setName("拾日 · Daily Folio").setHeading();
    new Setting(c)
      .setName("启动时打开拾日")
      .setDesc("只打开视图，不创建文件")
      .addToggle((t) =>
        t.setValue(p.opts.startup).onChange((v) => {
          p.opts.startup = v;
          p.save();
        }),
      );
    new Setting(c).setName("主题").addDropdown((t) =>
      t
        .addOptions(themes)
        .setValue(p.opts.theme)
        .onChange((v) => {
          p.opts.theme = v;
          p.save();
        }),
    );
    new Setting(c)
      .setName("日记栏目")
      .setDesc("管理标题、顺序与新日记模板")
      .addButton((b) =>
        b.setButtonText("编辑栏目").onClick(() => p.configureSections()),
      );
    let folder = p.opts.folder;
    new Setting(c)
      .setName("日记目录")
      .setDesc("只识别此目录下 YYYY-MM-DD.md，切换目录会关闭 Git")
      .addText((t) =>
        t.setValue(folder).onChange((v) => {
          folder = v.trim();
        }),
      )
      .addButton((b) =>
        b.setButtonText("应用").onClick(() => {
          if (!checkFolder(folder)) {
            new Notice("无效目录");
            return;
          }
          p.setRepo();
          p.opts.folder = folder;
          p.save();
          p.reset();
          this.display();
        }),
      );
    new Setting(c)
      .setName("模板文件")
      .setDesc(
        "留空使用内置模板。支持静态 Markdown 和 {{date}}，不执行 Templater 脚本。",
      )
      .addText((t) =>
        t
          .setPlaceholder("templates/journal.md")
          .setValue(p.opts.template)
          .onChange((v) => {
            p.opts.template = v.trim();
            p.save();
          }),
      );
    new Setting(c)
      .setName("写作提示")
      .setDesc("仅在写作时显示")
      .addText((t) =>
        t.setValue(p.opts.prompt).onChange((v) => {
          p.opts.prompt = v;
          p.save();
        }),
      );
    if (!Platform.isDesktopApp || !p.root) return;
    new Setting(c).setName("Git · 当前设备").setHeading();
    new Setting(c)
      .setName("检查本地状态")
      .setDesc("不联网，不修改仓库")
      .addButton((b) =>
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
    new Setting(c)
      .setName("自动提交和推送")
      .setDesc(
        "仅用于已配置上游的私有日记库。确认远端访问权限，并关闭其他自动同步工具。保存 60 秒后尝试推送，退出应用会取消待执行任务。",
      )
      .addButton((b) =>
        b.setButtonText(p.managed ? "关闭" : "检查上游").onClick(async () => {
          if (p.managed) {
            p.setRepo();
            this.display();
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
            m.contentEl.createEl("p", { text: repo.url + " · " + repo.branch });
            m.contentEl.createEl("p", {
              text: "仅推送拾日写入的日期文件，包含完整正文。不会自动拉取或合并。",
            });
            m.contentEl.createEl("button", { text: "允许自动推送" }).onclick =
              () => {
                p.setRepo(repo);
                m.close();
                this.display();
              };
            m.open();
          } catch (e) {
            new Notice(String(e));
          }
        }),
      );
    if (p.managed)
      new Setting(c)
        .setName(p.status)
        .addButton((b) =>
          b.setButtonText("立即检查并重试").onClick(() => p.flush()),
        );
  }
}
