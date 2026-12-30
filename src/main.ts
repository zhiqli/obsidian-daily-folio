import { TemplateFailure } from "./static-template";
import {
  App,
  Modal,
  Notice,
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
  label,
  completeTodo,
  type Todo,
  builtinFor,
  sectionsOf,
  aliasesOf,
  type SectionAlias,
  day,
  template,
  replacePart,
  valid,
} from "./core";
import { Folio, TYPE, themes } from "./view";
import { tasksApi } from "./todo";
import { defaultDateFormat, JournalSource } from "./journal-source";
import { LegacyTemplate } from "./legacy-template";
import { readTemplate, templateControls } from "./template-picker";
import { openSourcePreview } from "./source-preview";
import { Paused } from "./sync/model";
import { SyncController } from "./sync/controller";
import {
  Weather,
  weatherSlot,
  savedWeather,
  weatherSummary,
  type City,
} from "./weather";
import { weatherRequest, weatherSettings } from "./weather-ui";
// A retained view belongs to the previous plugin instance after hot reload.
type RetainedView = {
  protects?: (path: string) => boolean;
  active?: { d: string };
  opening?: Set<number>;
  p?: {
    path?: (day: string) => string;
    writing?: Set<string>;
    sync?: {
      failedDrafts?: Map<string, { path: string }>;
      edits?: { generation?: Map<string, number> };
    };
  };
};

function legacyTargets(view: RetainedView) {
  if (
    view.active &&
    !view.p?.path &&
    (view.opening?.size || typeof view.protects !== "function")
  )
    throw new Paused("无法确认旧版拾日的编辑路径，请先保存并关闭旧编辑器");
  if (view.opening instanceof Set && view.opening.size) {
    // 0.8.9 stores only request numbers in opening. Before awaiting read()
    // it registers each target in generation, which never drops paths.
    // Other edits can interleave, so the latest entry alone is unsafe.
    const candidates = view.p?.sync?.edits?.generation;
    if (!candidates?.size)
      throw new Paused(
        "旧版拾日正在加载，无法确认笔记路径，请等加载结束后重新同步",
      );
    return candidates;
  }
}

function retainedProtection(view: RetainedView, path: string) {
  const owner = view.p;
  if (owner?.writing?.has(path)) return true;
  for (const draft of owner?.sync?.failedDrafts?.values() ?? [])
    if (draft.path === path) return true;
  if (view.active && owner?.path?.(view.active.d) === path) return true;
  const targets = legacyTargets(view);
  if (targets) return targets.has(path);
  return typeof view.protects === "function" && view.protects(path);
}

const defaults = {
  city: null as City | null,
  autoWeather: true,
  coverFolder: "file/daily-cover",
  sections: [] as string[],
  aliases: [] as SectionAlias[],
  folder: "daily",
  dateFormat: defaultDateFormat,
  sourceReviewed: false,
  theme: "mist",
  startup: false,
  nativeEditor: false,
  template: "",
  staticTemplate: false,
  legacyBlank: null as string | null,
  prompt: "",
  focus: false,
};
export default class DailyFolio extends Plugin {
  opts = { ...defaults };
  legacy = new LegacyTemplate(this);
  weather = new Weather(weatherRequest);
  catalog!: Catalog;
  sync!: SyncController;
  private redraw?: number;
  private stopped = false;
  private writing = new Set<string>();
  private draftTitles = new Set<string>();
  private rememberTitles() {
    const count = this.draftTitles.size;
    for (const name of this.opts.sections) this.draftTitles.add(label(name));
    for (const pair of this.opts.aliases ?? [])
      for (const title of pair) this.draftTitles.add(label(title));
    if (this.draftTitles.size !== count) {
      try {
        this.app.saveLocalStorage("daily-folio-known-headings", [
          ...this.draftTitles,
        ]);
      } catch {
        // Keep known titles in memory for per-file protection this session.
      }
    }
  }
  findLegacyDraft(path: string, heading: string) {
    if (!path.endsWith(".md") || path.includes(":") || path.includes(".."))
      throw Error("请输入库内 Markdown 文件路径");
    const title = label(heading);
    const key =
      "daily-folio-section:" +
      path +
      ":" +
      (title ? "heading:" + title : "body");
    const value = this.app.loadLocalStorage(key) as { text?: unknown } | null;
    if (typeof value?.text !== "string") return;
    const index = "daily-folio-draft-keys:" + path;
    const known = (this.app.loadLocalStorage(index) ?? []) as string[];
    if (!known.includes(key)) {
      this.app.saveLocalStorage(index, [...known, key]);
      const verified = this.app.loadLocalStorage(index) as string[] | null;
      if (!verified?.includes(key))
        throw Error("无法保存草稿索引，请恢复本机存储后重试");
    }
    return value.text;
  }
  checkLegacyEditors() {
    for (const { view } of this.app.workspace.getLeavesOfType(TYPE))
      if (!(view instanceof Folio)) legacyTargets(view as RetainedView);
  }
  protectedEditor(path: string) {
    return !!this.editorReason(path);
  }
  uploadReason(path: string, disk: string) {
    try {
      return this.editorReason(path, disk);
    } catch (error) {
      if (error instanceof Paused) throw error;
      return "无法确认编辑状态";
    }
  }
  private editorReason(path: string, disk?: string): string {
    if (this.writing.has(path)) return "正在保存";
    for (const draft of this.sync.failedDrafts.values())
      if (draft.path === path) return "有未保存草稿";
    if (!/\.md$/i.test(path)) return "";
    const w = this.app.workspace;
    for (const leaf of w.getLeavesOfType("markdown")) {
      const file = (leaf.view as { file?: TFile }).file;
      if (file?.path !== path) continue;
      if (disk === undefined) return "文件已打开";
      const view = leaf.view as {
        editor?: {
          getValue?: () => string;
          cm?: { composing?: boolean; compositionStarted?: boolean };
          composing?: boolean;
          inputting?: boolean;
          saving?: boolean;
        };
        saving?: boolean;
        dirty?: boolean;
      };
      const e = view.editor;
      if (view.saving || e?.saving) return "正在保存";
      if (e?.composing || e?.cm?.composing || e?.cm?.compositionStarted)
        return "输入法组词中";
      if (e?.inputting) return "正在输入";
      if (!e?.getValue) return "无法确认 Markdown 编辑状态";
      if (view.dirty || e.getValue() !== disk) return "Markdown 有未保存内容";
      if (e.cm?.composing !== false && e.composing !== false)
        return "无法确认 Markdown 输入状态";
    }
    for (const leaf of w.getLeavesOfType(TYPE)) {
      const view = leaf.view;
      if (view instanceof Folio) {
        if (disk === undefined) {
          if (view.protects(path)) return "拾日已打开";
        } else {
          const reason = view.uploadReason(path, disk);
          if (reason) return reason;
        }
      } else if (retainedProtection(view as RetainedView, path))
        return "旧版拾日仍在编辑或有草稿";
    }
    const load = (key: string) => this.app.loadLocalStorage(key) as unknown;
    const keys = new Set(
      (load("daily-folio-draft-keys:" + path) ?? []) as string[],
    );
    keys.add("daily-folio-section:" + path + ":body");
    for (const title of this.draftTitles)
      keys.add("daily-folio-section:" + path + ":heading:" + title);
    for (const pair of this.opts.aliases ?? [])
      for (const title of pair)
        keys.add("daily-folio-section:" + path + ":heading:" + label(title));
    for (const [i, name] of this.opts.sections.entries()) {
      keys.add("daily-folio-section:" + path + ":heading:" + label(name));
      keys.add("daily-folio-inline:" + path + ":" + i);
    }
    for (
      let i = this.opts.sections.length;
      i <= Math.max(this.opts.sections.length, this.draftTitles.size);
      i++
    )
      keys.add("daily-folio-inline:" + path + ":" + i);
    for (const key of keys) if (load(key)) return "有本机草稿";
    return "";
  }
  private sourceModal?: Modal;
  async onload() {
    this.sync = new SyncController(this);
    const saved = this.app.loadLocalStorage("daily-folio-settings") as Partial<
      typeof defaults
    > | null;
    this.opts = {
      ...defaults,
      ...saved,
      staticTemplate: saved?.staticTemplate === true && !!saved.template,
      sourceReviewed: saved?.sourceReviewed ?? !!saved,
    };
    // App exposes keyed access only. Never inspect storage of another vault.
    this.draftTitles = new Set(
      (this.app.loadLocalStorage("daily-folio-known-headings") ??
        []) as string[],
    );
    this.rememberTitles();
    this.legacy.prepare(saved?.legacyBlank);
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
      this.legacy.start();
      void this.catalog.start();
      for (const event of ["create", "modify", "delete"] as const) {
        const callback = (f: { path: string }) => {
          this.legacy.changed(f.path, f instanceof TFolder);
          this.catalog.change(f.path, event === "delete");
        };
        this.registerEvent(vault.on(event as "create", callback));
      }
      this.registerEvent(
        vault.on("rename", (f, old) => {
          this.legacy.changed(old, f instanceof TFolder);
          this.legacy.changed(f.path, f instanceof TFolder);
          if (f instanceof TFolder) {
            this.reset();
            return;
          }
          this.catalog.change(old, true);
          this.catalog.change(f.path);
        }),
      );
      this.sync.start();
      if (this.opts.startup) void this.open();
    });
    let today = day(),
      lastWeatherSlot = weatherSlot();
    this.registerInterval(
      window.setInterval(() => {
        const slot = weatherSlot();
        if (today !== day() || (this.opts.city && slot !== lastWeatherSlot)) {
          lastWeatherSlot = slot;
          today = day();
          this.refresh();
        }
      }, 60000),
    );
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
  configureSource(detect = false, onApply?: () => void) {
    this.sourceModal?.close();
    this.sourceModal = openSourcePreview(this, detect, onApply);
  }
  previewSourceOnce() {
    if (this.opts.sourceReviewed) return;
    this.opts.sourceReviewed = true;
    this.save();
    this.configureSource(true);
  }
  saveTemplate(path: string, enabled: boolean, source?: JournalSource) {
    const next = {
      ...this.opts,
      template: path,
      staticTemplate: !!path && enabled,
      legacyBlank: null,
      ...(source
        ? {
            folder: source.folder,
            dateFormat: source.format,
            sourceReviewed: true,
          }
        : {}),
    };
    // Preserve the previous choice and blank-template eligibility until the
    // complete new settings have been written and read back.
    try {
      this.app.saveLocalStorage("daily-folio-settings", next);
      const saved = this.app.loadLocalStorage("daily-folio-settings") as
        typeof next | null;
      if (
        !saved ||
        saved.template !== path ||
        saved.staticTemplate !== next.staticTemplate ||
        saved.legacyBlank !== null ||
        saved.folder !== next.folder ||
        saved.dateFormat !== next.dateFormat
      )
        return false;
    } catch {
      return false;
    }
    const changed =
      next.folder !== this.opts.folder ||
      next.dateFormat !== this.opts.dateFormat;
    Object.assign(this.opts, next);
    this.legacy.revoke();
    this.refresh();
    if (changed) this.reset();
    return true;
  }
  configureSections(onTemplateChange?: () => void) {
    const m = new Modal(this.app);
    m.setTitle("日记模板");
    m.contentEl.createEl("p", {
      text: "留空直接编辑正文。每行一个二级标题，支持普通文字、表情和 [[双链]]。可增删或调整顺序。仅影响识别和新日记，不批量改写旧文件。",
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
    m.contentEl.createEl("h4", { text: "模板文件（选择后立即保存）" });
    templateControls(m.contentEl.createDiv(), this, onTemplateChange);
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
    this.rememberTitles();
    this.app.saveLocalStorage("daily-folio-settings", this.opts);
    this.refresh();
  }
  refresh() {
    if (this.stopped || this.redraw !== undefined) return;
    this.redraw = window.setTimeout(() => {
      this.redraw = undefined;
      for (const leaf of this.app.workspace.getLeavesOfType(TYPE))
        if (leaf.view instanceof Folio) leaf.view.refreshWhenIdle();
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
  async finishTodo(d: string, todo: Todo) {
    const path = this.catalog.paths.get(d);
    const row = this.catalog.rows.get(d);
    const vault = this.app.vault;
    const file = path && vault.getAbstractFileByPath(path);
    if (!path || !(file instanceof TFile) || !row?.todos.includes(todo))
      throw Error("待办已变化，请刷新后重试");
    if (this.writing.has(path)) throw Error("正在保存");
    this.sync.edits.changed(path, false);
    this.writing.add(path);
    try {
      await vault.process(file, (raw) => {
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
      this.catalog.change(path);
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
    this.sync.edits.changed(path, false);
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
      await v.process(file, (raw) => {
        if (this.path(d) !== path || raw !== base)
          throw Error("日记已变化，请重新选择封面");
        return withCover(raw, image);
      });
      this.catalog.change(path);
    } finally {
      this.writing.delete(path);
    }
  }
  private async recordWeather(d: string, path: string, raw: string) {
    const city = this.opts.city;
    const allowed = () =>
      !this.stopped &&
      this.opts.autoWeather &&
      this.opts.city === city &&
      day() === d &&
      this.path(d) === path &&
      !this.sync.state.conflicts.has(path);
    if (!city || !allowed() || savedWeather(raw)) return;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) return;
    const now = await this.weather.current(city);
    if (!allowed() || file.path !== path || this.writing.has(path)) return;
    await this.app.fileManager.processFrontMatter(
      file,
      (data: Record<string, unknown>) => {
        if (
          !allowed() ||
          file.path !== path ||
          (data.weather != null && data.weather !== "")
        )
          throw Error("跳过天气记录");
        data.weather = weatherSummary(city, now);
      },
    );
    this.catalog.change(path);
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
    const { sections, template: templatePath, staticTemplate } = this.opts;
    const check = () => {
      if (
        this.stopped ||
        this.path(d) !== path ||
        (expectedPath !== undefined && expectedPath !== path) ||
        sections !== this.opts.sections ||
        staticTemplate !== this.opts.staticTemplate ||
        templatePath !== this.opts.template
      )
        throw Error("日记来源或模板已变化，请重新打开草稿");
    };
    check();
    if (this.writing.has(path)) throw Error("正在保存");
    this.sync.edits.changed(path, false);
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
        const raw = templatePath
          ? await readTemplate(
              this,
              templatePath,
              d,
              true,
              staticTemplate,
            ).catch((e: unknown) => {
              throw new TemplateFailure(templatePath, e);
            })
          : template(builtinFor(sections), d);
        check();
        written =
          raw === null
            ? append("", 0, text, [])
            : append(raw, i, text, sections);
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
        if (raw === null) {
          const current = v.getAbstractFileByPath(templatePath);
          if (!(current instanceof TFile) || !this.legacy.allows(current))
            throw Error("模板已变化，请重新保存");
        }
        await v.create(path, written);
        if (raw === null)
          new Notice("日记已保存。旧模板为空，本次仅写入正文。");
        if (cover) this.app.saveLocalStorage("daily-folio-cover:" + path, null);
      }
      this.catalog.change(path);
      // Weather must never delay or invalidate a successful journal save.
      void this.recordWeather(d, path, written).catch(() => {});
    } finally {
      this.writing.delete(path);
    }
  }
  onunload() {
    this.stopped = true;
    this.legacy.close();
    this.sourceModal?.close();
    this.catalog.close();
    window.clearTimeout(this.redraw);
    this.sync.unload();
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
    const mobile = p.sync.mobile;
    let templateHost: HTMLElement | undefined;
    const updateTemplate = () => {
      if (templateHost) templateControls(templateHost, p);
    };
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
      desc: mobile ? "" : "只打开视图，不创建文件",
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
      desc: mobile
        ? "在 Obsidian 中编辑已有日记"
        : "点已有日记的栏目时，在 Obsidian 编辑器中打开原文。未创建的日记、缺少的栏目和本机草稿仍在拾日内编辑。",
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
      desc: mobile ? "" : "管理标题、顺序与新日记模板",
      render: (setting) => {
        setting.addButton((b) =>
          b
            .setButtonText(mobile ? "编辑" : "编辑模板")
            .onClick(() => p.configureSections(updateTemplate)),
        );
      },
    });
    journal.push({
      name: "日记来源",
      desc: mobile ? "" : "预览匹配的日记，设置目录和日期格式",
      render: (setting) => {
        setting.addButton((b) =>
          b
            .setButtonText(mobile ? "设置" : "预览与设置")
            .onClick(() => p.configureSource(false, updateTemplate)),
        );
      },
    });
    journal.push({
      name: "模板文件",
      render: (setting) => {
        setting.settingEl.addClass("df-template-setting");
        templateHost = setting.controlEl.createDiv();
        updateTemplate();
      },
    });
    journal.push({
      name: "写作提示",
      desc: mobile ? "" : "仅在写作时显示",
      render: (setting) => {
        setting.settingEl.addClass("df-prompt-setting");
        setting.addText((t) =>
          t.setValue(p.opts.prompt).onChange((v) => {
            p.opts.prompt = v;
            p.save();
          }),
        );
      },
    });
    journal.push({
      name: "天气",
      desc: mobile
        ? ""
        : "日记中已有的 weather 会直接显示。选择城市后可查看实时天气。",
      render: (setting) => {
        setting.addButton((b) => {
          const update = () => b.setButtonText(p.opts.city?.name || "选择城市");
          update();
          b.onClick(() => {
            weatherSettings(p, update);
          });
        });
      },
    });
    journal.push(
      {
        name: "自动记录天气",
        desc: "选择城市后，在拾日保存今日日记时自动填写空白的 weather 属性。城市和天气会随日记同步。",
        render: (setting) => {
          setting.addToggle((t) =>
            t.setValue(p.opts.autoWeather).onChange((value) => {
              p.opts.autoWeather = value;
              p.save();
            }),
          );
        },
      },
      {
        name: "题图保存目录",
        desc: "新上传或粘贴的封面保存在此库内目录。留空恢复默认，已有图片保持原位。",
        render: (setting) => {
          setting.addText((t) =>
            t
              .setPlaceholder(defaults.coverFolder)
              .setValue(p.opts.coverFolder)
              .onChange((value) => {
                p.opts.coverFolder = value.trim() || defaults.coverFolder;
                p.save();
              }),
          );
        },
      },
    );
    groups.push({
      type: "group",
      heading: "GitHub 同步",
      items: [
        {
          name: "启用 GitHub 同步",
          desc: mobile
            ? "确认配置后同步整个笔记库"
            : "使用自己的仓库同步整个笔记库，完成配置并确认后生效",
          render: (setting) => p.sync.renderSetting(setting),
        },
      ],
    });
    return groups;
  }
}
