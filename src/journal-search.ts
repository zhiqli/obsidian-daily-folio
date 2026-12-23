import {
  Component,
  MarkdownRenderer,
  MarkdownView,
  Modal,
  Notice,
  TFile,
  type WorkspaceLeaf,
} from "obsidian";
import {
  day,
  dateOf,
  journalMatcher,
  locateMatch,
  label,
  valid,
  type JournalMatch,
} from "./core";
import type DailyFolio from "./main";

type Result = JournalMatch & {
  date: string;
  path: string;
  file: TFile;
  raw: string;
};
type Filters = { keyword: string; section: string; start: string; end: string };
type Snapshot = {
  file: TFile;
  path: string;
  stamp: string;
  buffer?: string;
  matchedText?: string;
};
type Resume = {
  snapshots: Map<string, Snapshot>;
  draft: Filters;
  submitted: Filters;
  found: Result[];
  index: number;
  locate: boolean;
  top: number;
  expanded: Result[];
};
function follow(old: Result, found: Result[]) {
  const same = found.filter(
    (hit) =>
      hit.file === old.file && hit.path === old.path && hit.date === old.date,
  );
  return locateMatch(old, same, same[0]?.raw === old.raw);
}
function countLabel(found: Result[]) {
  const count = new Set(found.map(({ date }) => date)).size;
  return count ? `${count} 天 · ${found.length} 条结果` : "暂无匹配记录";
}
function normalizeSearchText(raw: string) {
  return raw.replace(/\r\n/g, "\n");
}
type FoldInfo = { lines: number; folds: { from: number; to: number }[] };
type SourceMode = {
  requestSaveFolds?: { cancel?: () => void; run?: () => void };
  getFoldInfo?: () => FoldInfo;
  applyFoldInfo?: (info: FoldInfo) => void;
};

// onUnloadFile saves folds synchronously, before layout-change. Restore the
// temporary reveal on return/disposal or just before a direct tab close.
function trackReveal(
  view: MarkdownView,
  mode: SourceMode,
  before: FoldInfo,
  raw: string,
) {
  const revealed = mode.getFoldInfo?.();
  if (
    !revealed ||
    !mode.applyFoldInfo ||
    revealed.folds.length >= before.folds.length
  )
    return;
  const file = view.file;
  const unload = view.onUnloadFile.bind(view);
  const own = Object.getOwnPropertyDescriptor(view, "onUnloadFile");
  let active = true;
  const restore = () => {
    if (!active) return;
    active = false;
    try {
      if (view.onUnloadFile === close) {
        if (own) Object.defineProperty(view, "onUnloadFile", own);
        else Reflect.deleteProperty(view, "onUnloadFile");
      }
      // Never replay stale line ranges over an edit or a user's new folds.
      if (
        view.file !== file ||
        view.currentMode !== mode ||
        JSON.stringify(mode.getFoldInfo?.()) !== JSON.stringify(revealed) ||
        normalizeSearchText(view.editor.getValue()) !== raw
      )
        return;
      mode.applyFoldInfo?.(before);
      mode.requestSaveFolds?.cancel?.();
    } catch (error) {
      // Optional host APIs must never prevent closing or saving the note.
      console.warn("Could not restore search folds", error);
    }
  };
  const close = (file: TFile) => {
    restore();
    return unload(file);
  };
  view.onUnloadFile = close;
  return restore;
}

const pageSize = 12;

export class JournalSearch extends Modal {
  private query?: HTMLInputElement;
  private owner?: Component;
  private run = 0;

  private resume?: Resume;
  private clearReturn?: () => void;
  private stopTracking?: () => void;
  private opening = false;
  private snapshots = new Map<string, Snapshot>();

  constructor(
    private plugin: DailyFolio,
    private selected: string,
    private home: WorkspaceLeaf,
  ) {
    super(plugin.app);
  }

  focusKeyword() {
    this.query?.focus();
  }

  dispose() {
    this.clearReturn?.();
    this.resume = undefined;
    this.close();
  }

  private current(hit: Result) {
    return (
      hit.file.path === hit.path &&
      this.plugin.catalog.paths.get(hit.date) === hit.path &&
      this.app.vault.getAbstractFileByPath(hit.path) === hit.file
    );
  }

  private sources(file: TFile) {
    return this.app.workspace.getLeavesOfType("markdown").flatMap((leaf) => {
      const { view } = leaf;
      return view instanceof MarkdownView &&
        view.file === file &&
        view.getMode() === "source"
        ? [{ leaf, raw: normalizeSearchText(view.editor.getValue()) }]
        : [];
    });
  }

  private buffers(file: TFile) {
    return new Set(this.sources(file).map((source) => source.raw));
  }

  private async visit(
    hit: Result,
    state: Resume,
    match: ReturnType<typeof journalMatcher>,
    run: number,
  ) {
    const { workspace, vault } = this.app;
    const missing = "无法确认原文，请重新搜索";
    if (!this.current(hit)) throw new Error(missing);

    const disk = normalizeSearchText(await vault.read(hit.file));
    if (run !== this.run) return;
    if (!this.current(hit)) throw new Error(missing);
    const editors = this.sources(hit.file);
    const sources = new Set(editors.map((source) => source.raw));
    if (disk !== hit.raw || sources.size > 1) state.snapshots.delete(hit.date);
    // Opening another tab can load stale disk text before autosave. Only
    // navigate a sole dirty source when its paragraph still matches uniquely.
    const [draft] = sources;
    const reuse =
      state.locate &&
      editors.length === 1 &&
      draft !== undefined &&
      draft !== disk &&
      (draft === hit.raw || !!locateMatch(hit, match(draft, hit.date), false));
    const leaf = reuse ? editors[0].leaf : workspace.getLeaf("tab");
    if (reuse) {
      await workspace.revealLeaf(leaf);
      if (run !== this.run) return;
      workspace.setActiveLeaf(leaf, { focus: true });
    } else
      await leaf.openFile(hit.file, {
        active: true,
        state: { mode: "source" },
      });
    if (run !== this.run) return;
    const view = leaf.view;
    if (
      !this.current(hit) ||
      !(view instanceof MarkdownView) ||
      view.file !== hit.file ||
      view.getMode() !== "source"
    )
      throw new Error(missing);

    const editor = view.editor;
    const raw = normalizeSearchText(editor.getValue());
    const confirmed =
      state.locate &&
      sources.size <= 1 &&
      (sources.size ? sources.has(raw) : disk === raw) &&
      this.buffers(hit.file).size <= 1;
    let target = confirmed ? hit.target : undefined;
    if (target && raw !== hit.raw)
      target = locateMatch(hit, match(raw, hit.date), false)?.target;
    this.shouldRestoreSelection = false;
    this.resume = state;
    this.close();
    const back = view.containerEl.createEl("button", {
      cls: "df-search-return",
      text: "返回搜索结果",
    });
    view.contentEl.before(back);
    const watch = workspace.on("layout-change", () => {
      if (
        leaf.view !== view ||
        view.file !== hit.file ||
        !workspace.getLeavesOfType("markdown").includes(leaf)
      ) {
        this.clearReturn?.();
        this.resume = undefined;
      }
    });
    let restoreFolds: (() => void) | undefined;
    this.clearReturn = () => {
      restoreFolds?.();
      workspace.offref(watch);
      back.remove();
      view.containerEl.removeClass("df-search-flash");
      this.clearReturn = undefined;
    };
    back.onclick = () => {
      this.clearReturn?.();
      workspace.setActiveLeaf(this.home, { focus: true });
      this.shouldRestoreSelection = true;
      this.open();
    };
    if (target) {
      const pos = { line: target.first.line - 1, ch: target.first.column - 1 };
      // Selection reveals only enclosing folds. A queued fold callback
      // would later snapshot that temporary reveal. Discard the one from
      // tab initialization, or let an existing user fold operation finish
      // against its original folds first. This is separate from note saves.
      const mode = view.currentMode as SourceMode;
      const folds = mode?.getFoldInfo?.();
      if (reuse) mode?.requestSaveFolds?.run?.();
      else mode?.requestSaveFolds?.cancel?.();
      editor.focus();
      // Live Preview remaps a cursor at a hidden opening delimiter back
      // to its start asynchronously. Reveal the inline span from inside
      // first, without leaving a selection or splitting a surrogate pair.
      if (hit.excerpt) {
        const line = editor.getLine(pos.line);
        const next =
          pos.ch + ((line.codePointAt(pos.ch) ?? 0) > 0xffff ? 2 : 1);
        if (
          pos.ch > 0 &&
          "*_~=`[".includes(line[pos.ch - 1]) &&
          next < line.length
        )
          editor.setCursor({ line: pos.line, ch: next });
      }
      editor.setCursor(pos);
      editor.scrollIntoView({ from: pos, to: pos }, true);
      if (folds) restoreFolds = trackReveal(view, mode, folds, raw);
      if (hit.excerpt) {
        view.containerEl.addClass("df-search-flash");
        window.setTimeout(
          () => view.containerEl.removeClass("df-search-flash"),
          1600,
        );
      }
    } else {
      if (state.locate) new Notice("内容已变化，无法定位，已打开当天原文");
      editor.focus();
    }
  }

  onClose() {
    this.run++;
    this.snapshots = new Map();
    this.stopTracking?.();
    this.owner?.unload();
    this.owner = undefined;
    this.query = undefined;
    this.contentEl.empty();
  }

  onOpen() {
    this.setTitle("搜索日记");
    const panel = this.contentEl;
    panel.addClass("df");
    panel.addClass("df-journal-search");
    panel.dataset.theme = this.plugin.opts.theme;
    const form = panel.createEl("form");
    const query = (this.query = form.createEl("input", {
      type: "search",
      cls: "df-search",
      attr: {
        "aria-label": "关键词或日期",
        placeholder: "关键词或 YYYY-MM-DD",
      },
    }));
    const filters = form.createDiv({ cls: "df-search-filters" });
    const column = filters
      .createEl("label", { text: "栏目" })
      .createEl("select");
    column.createEl("option", { text: "全部栏目" }).value = "";
    for (const name of this.plugin.opts.sections.map(label))
      column.createEl("option", { text: name, value: name });
    const from = filters
      .createEl("label", { text: "开始日期" })
      .createEl("input", { type: "date" });
    const to = filters
      .createEl("label", { text: "结束日期" })
      .createEl("input", { type: "date" });
    const actions = form.createDiv({ cls: "df-search-actions" });
    const month = actions.createEl("button", {
      type: "button",
      text: "所选月份",
    });
    month.title = this.selected.slice(0, 7);
    month.onclick = () => {
      const date = dateOf(this.selected);
      from.value = this.selected.slice(0, 7) + "-01";
      to.value = day(new Date(date.getFullYear(), date.getMonth() + 1, 0, 12));
    };
    actions.createEl("button", {
      type: "submit",
      text: "搜索",
      cls: "mod-cta",
    });

    const status = panel.createEl("p", {
      cls: "df-search-status",
      attr: { role: "status" },
    });
    const results = panel.createDiv({ cls: "df-search-results" });
    const pages = panel.createDiv({ cls: "df-search-actions" });
    const resetPage = () => {
      this.stopTracking?.();
      this.owner?.unload();
      this.owner = undefined;
      results.empty();
      pages.empty();
    };

    const readFilters = (): Filters => ({
      keyword: query.value,
      section: column.value,
      start: from.value,
      end: to.value,
    });
    const launch = (submitted: Filters, resume?: Resume) => {
      const run = this.run;
      this.snapshots.clear();
      status.textContent = "正在搜索日记…";
      void search(run, submitted, resume).catch(() => {
        if (run === this.run) status.textContent = "搜索失败，请重试。";
      });
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      this.run++;
      resetPage();
      const start = from.value,
        end = to.value;
      if (
        (start && !valid(start)) ||
        (end && !valid(end)) ||
        (start && end && start > end)
      ) {
        status.textContent = "请选择有效日期，结束日期不能早于开始日期。";
        return;
      }
      const keyword = query.value.trim(),
        section = column.value;
      if (!keyword && !section && !start && !end) {
        status.textContent = "输入关键词，或选择栏目和日期范围。";
        return;
      }
      launch({ ...readFilters(), keyword });
    };

    const search = async (run: number, submitted: Filters, resume?: Resume) => {
      const { keyword, section, start, end } = submitted;
      const { catalog, opts } = this.plugin;
      const match = journalMatcher(
        opts.sections,
        opts.aliases,
        keyword,
        section,
      );
      const dates = Array.from(catalog.paths.keys())
        .sort()
        .reverse()
        .filter((date) => (!start || date >= start) && (!end || date <= end));
      const found: Result[] = [];
      const snapshots = new Map<string, Snapshot>();
      const rules = JSON.stringify([opts.sections, opts.aliases]);
      const stamp = (date: string, file: TFile) =>
        [
          catalog.revision(date),
          file.stat.mtime,
          file.stat.ctime,
          file.stat.size,
          rules,
        ].join(":");
      const current = (date: string) => {
        const prior = resume?.snapshots.get(date);
        if (
          !prior ||
          catalog.paths.get(date) !== prior.path ||
          this.app.vault.getAbstractFileByPath(prior.path) !== prior.file ||
          stamp(date, prior.file) !== prior.stamp
        )
          return false;
        const buffers = this.buffers(prior.file);
        // A newly opened tab with the original text is not a change.
        if (!buffers.size) return prior.buffer === undefined;
        return (
          buffers.size === 1 &&
          buffers.has(prior.buffer ?? prior.matchedText ?? "")
        );
      };
      if (
        resume &&
        resume.snapshots.size === dates.length &&
        dates.every(current)
      ) {
        this.snapshots = resume.snapshots;
        const { found, index } = resume;
        status.textContent = countLabel(found);
        renderPage(
          found,
          Math.floor(index / pageSize),
          submitted,
          match,
          run,
          resume,
          index,
          true,
        );
        return;
      }
      let unavailable = 0;
      for (let i = 0; i < dates.length && run === this.run; i += 16) {
        const batch = await Promise.all(
          dates.slice(i, i + 16).map(async (date) => {
            const path = catalog.paths.get(date);
            if (!path) return [];
            const file = this.app.vault.getAbstractFileByPath(path);
            if (!(file instanceof TFile)) return [];
            try {
              const version = stamp(date, file);
              const disk = resume
                ? await this.app.vault.read(file)
                : await this.app.vault.cachedRead(file);
              const buffers = this.buffers(file);
              const raw =
                buffers.size === 1
                  ? [...buffers][0]
                  : normalizeSearchText(disk);
              if (run !== this.run || catalog.paths.get(date) !== path)
                return [];
              const hits = match(raw, date).map((hit) => ({
                ...hit,
                date,
                path,
                file,
                raw,
              }));
              if (buffers.size <= 1)
                snapshots.set(date, {
                  file,
                  path,
                  stamp: version,
                  buffer: buffers.size ? raw : undefined,
                  matchedText: hits[0]?.raw,
                });
              return hits;
            } catch {
              unavailable++;
              return [];
            }
          }),
        );
        for (const hits of batch) for (const hit of hits) found.push(hit);
        if (i + 16 < dates.length)
          await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
      if (run !== this.run) return;
      this.snapshots = snapshots;
      status.textContent =
        countLabel(found) +
        (unavailable ? `（${unavailable} 篇暂时无法读取）` : "");
      if (!found.length) {
        if (resume) query.focus();
        return;
      }
      const original = resume && follow(resume.found[resume.index], found);
      const index = original
        ? found.indexOf(original)
        : Math.min(resume?.index ?? 0, found.length - 1);
      const page = Math.floor(index / pageSize);
      renderPage(found, page, submitted, match, run, resume, index, !!original);
    };

    const renderPage = (
      found: Result[],
      page: number,
      submitted: Filters,
      match: ReturnType<typeof journalMatcher>,
      run: number,
      resume?: Resume,
      index = 0,
      retained = false,
    ) => {
      resetPage();
      const owner = (this.owner = new Component());
      owner.load();
      const expanded = new Set(
        resume?.expanded.map((hit) => follow(hit, found)),
      );
      const details = new Map<Result, HTMLDetailsElement>();
      let focus: HTMLButtonElement | undefined;
      const bind = (
        button: HTMLButtonElement,
        hit: Result,
        locate: boolean,
      ) => {
        if (
          resume &&
          (found[index] === hit ||
            (!locate && !resume.locate && found[index].date === hit.date)) &&
          (locate === resume.locate || !hit.target || !retained)
        )
          focus = button;
        button.onclick = () => {
          if (this.opening) return;
          this.opening = true;
          const state = {
            snapshots: this.snapshots,
            draft: readFilters(),
            submitted,
            found,
            index: found.indexOf(hit),
            locate,
            top:
              button.getBoundingClientRect().top -
              this.viewport(results).getBoundingClientRect().top,
            expanded: [...details]
              .filter(([, detail]) => detail.open)
              .map(([item]) => item),
          };
          void this.visit(hit, state, match, run)
            .catch(() => {
              if (run === this.run) new Notice("无法确认原文，请重新搜索");
            })
            .finally(() => {
              this.opening = false;
            });
        };
      };
      let date = "";
      let article: HTMLElement = results;
      for (const hit of found.slice(page * pageSize, (page + 1) * pageSize)) {
        if (hit.date !== date) {
          date = hit.date;
          article = results.createEl("article", { cls: "df-search-day" });
          const header = article.createDiv({ cls: "df-search-day-header" });
          header.createEl("h3", { text: date });
          bind(
            header.createEl("button", { type: "button", text: "打开原文" }),
            hit,
            false,
          );
        }
        const entry = article.createDiv({ cls: "df-search-hit" });
        if (hit.target)
          bind(
            entry.createEl("button", {
              type: "button",
              cls: "df-search-locate",
              text: hit.excerpt ? "定位此段" : "定位此块",
            }),
            hit,
            true,
          );
        const preview = (host: HTMLElement) => {
          const body = host.createDiv({
            cls: "df-search-body markdown-rendered",
          });
          if (!hit.markdown) body.textContent = "暂无正文";
          else
            void MarkdownRenderer.render(
              this.app,
              hit.markdown,
              body,
              hit.path,
              owner,
            ).catch(() => {
              body.textContent = hit.markdown;
            });
        };
        if (hit.excerpt) {
          const detail = entry.createEl("details");
          const summary = detail.createEl("summary");
          summary.createEl("strong", { text: hit.section });
          const snippet = summary.createSpan({ cls: "df-search-snippet" });
          snippet.createSpan({ text: hit.excerpt.before });
          snippet.createEl("mark", { text: hit.excerpt.match });
          snippet.createSpan({ text: hit.excerpt.after });
          details.set(hit, detail);
          if (expanded.has(hit)) {
            detail.open = true;
            preview(detail);
          }
          detail.ontoggle = () => {
            if (detail.open && !detail.querySelector(".df-search-body"))
              preview(detail);
          };
        } else {
          entry.createEl("strong", { text: hit.section });
          preview(entry);
        }
      }
      const total = Math.ceil(found.length / pageSize);
      if (total >= 2) {
        const move = (target: number) => {
          renderPage(found, target, submitted, match, run);
          results.tabIndex = -1;
          results.focus();
          results.scrollIntoView({ block: "start" });
        };
        const back = pages.createEl("button", {
          type: "button",
          text: "上一页",
        });
        back.disabled = page === 0;
        back.onclick = () => move(page - 1);
        pages.createSpan({ text: `${page + 1} / ${total}` });
        const next = pages.createEl("button", {
          type: "button",
          text: "下一页",
        });
        next.disabled = page + 1 === total;
        next.onclick = () => move(page + 1);
      }
      if (resume) {
        const button = focus ?? results.querySelector("button");
        if (button)
          this.restore(button, results, retained ? resume.top : undefined);
      }
    };

    const resume = this.resume;
    this.resume = undefined;
    if (resume) {
      query.value = resume.draft.keyword;
      column.value = resume.draft.section;
      from.value = resume.draft.start;
      to.value = resume.draft.end;
      this.run++;
      launch(resume.submitted, resume);
    }
  }

  private viewport(results: HTMLElement) {
    let node = results;
    while (node !== this.modalEl && node.parentElement) {
      if (
        node.scrollHeight > node.clientHeight &&
        /auto|scroll/.test(window.getComputedStyle(node).overflowY)
      )
        return node;
      node = node.parentElement;
    }
    return this.modalEl;
  }

  private restore(
    button: HTMLButtonElement,
    results: HTMLElement,
    top?: number,
  ) {
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: "nearest" });
    const panel = this.contentEl;
    const adjust = () => {
      if (!button.isConnected || !button.matches(":focus") || top === undefined)
        return;
      const scroll = this.viewport(results);
      const rect = button.getBoundingClientRect();
      const offset = rect.top - scroll.getBoundingClientRect().top;
      const desired = Math.max(
        0,
        Math.min(top, scroll.clientHeight - rect.height),
      );
      scroll.scrollTop = Math.max(
        0,
        Math.min(
          scroll.scrollHeight - scroll.clientHeight,
          scroll.scrollTop + offset - desired,
        ),
      );
    };
    const observer = new ResizeObserver(adjust);
    observer.observe(results);
    observer.observe(panel);
    observer.observe(this.modalEl);
    for (const entry of Array.from(results.querySelectorAll(".df-search-hit")))
      observer.observe(entry);
    adjust();
    // The host can focus its first field after onOpen. Reassert the anchor
    // once layout settles, unless a new search or user input took over.
    const frame = window.requestAnimationFrame(() => {
      if (this.stopTracking !== stop || !button.isConnected) return;
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "nearest" });
      adjust();
    });
    const stop = () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      for (const event of ["wheel", "touchstart", "keydown", "pointerdown"])
        panel.removeEventListener(event, stop);
      this.stopTracking = undefined;
    };
    this.stopTracking = stop;
    for (const event of ["wheel", "touchstart", "keydown", "pointerdown"])
      panel.addEventListener(event, stop);
  }
}
