import {
  ItemView,
  Component,
  MarkdownRenderer,
  WorkspaceLeaf,
  setIcon,
  Menu,
  TFile,
  Modal,
  Notice,
} from "obsidian";
import {
  clipboardImage,
  copyImage,
  filePicker,
  pasteImages,
  saveImage,
} from "./images";
import { coverOf, imagePath } from "./covers";
import type DailyFolio from "./main";
import {
  readable,
  monthExcerpt,
  previewSections,
  editable,
  day,
  dateOf,
  weekStart,
  heatWindow,
  shift,
  pad,
  valid,
  rowAt,
  label,
} from "./core";
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const WEEKDAYS = "Mon Tue Wed Thu Fri Sat Sun".split(" ");
export const TYPE = "daily-folio";
export const themes: Record<string, string> = {
  mist: "雾蓝",
  vellum: "宣纸",
  grove: "松庭",
  ember: "夜灯",
  iris: "暮紫",
  native: "跟随 Obsidian",
};
function button(
  el: HTMLElement,
  text: string,
  fn: () => void,
  icon = "",
  cls = "",
) {
  const b = el.createEl("button", {
    cls: "df-btn " + cls,
    attr: { "aria-label": text, title: text },
  });
  if (icon) setIcon(b, icon);
  if (!icon || cls.includes("label")) b.createSpan({ text });
  b.onclick = fn;
  return b;
}
export class Folio extends ItemView {
  private selected = day();
  private mode = 0;
  private get config() {
    return JSON.stringify([this.p.opts.folder, this.p.opts.sections]);
  }
  private q = "";
  private side!: HTMLElement;
  private scroll!: HTMLElement;
  private canvas!: HTMLElement;
  private cal!: HTMLElement;
  private toolbar!: HTMLElement;
  private dates: string[] = [];
  private data: string[] = [];
  private written: string[] = [];
  private compact = false;
  private frame = 0;
  private size = 0;
  private ready = false;

  private target = "";

  private lastDay = day();
  constructor(
    leaf: WorkspaceLeaf,
    private p: DailyFolio,
  ) {
    super(leaf);
  }
  getViewType() {
    return TYPE;
  }
  getDisplayText() {
    return "拾日 · Daily Folio";
  }
  getIcon() {
    return "calendar-heart";
  }
  async onOpen() {
    const c = this.contentEl;
    c.empty();
    c.addClass("df");
    this.toolbar = c.createDiv({ cls: "df-toolbar" });
    const layout = c.createDiv({ cls: "df-layout" });
    this.side = layout.createDiv({ cls: "df-side" });
    this.scroll = layout.createDiv({ cls: "df-reader" });
    this.cal = this.scroll.createDiv({ cls: "df-cal" });
    this.canvas = this.scroll.createDiv({ cls: "df-canvas" });
    this.scroll.onscroll = () => this.queuePaint();
    this.measure = new ResizeObserver((entries) => this.measured(entries));
    this.register(() => this.measure?.disconnect());
    const ro = new ResizeObserver(() => {
      this.compact = c.clientWidth < 830;
      this.update();
    });
    ro.observe(c);
    this.register(() => ro.disconnect());
    this.ready = true;
    this.update();
  }
  async onClose() {
    this.ready = false;
    this.measure?.disconnect();
    this.frame && cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.endEdit();
    this.closeHover();
    this.clearCards();
    this.contentEl.empty();
  }
  private go(d: string, mode = 0) {
    if (!valid(d)) return;
    this.closeHover();
    this.selected = d;
    this.mode = mode;
    this.q = "";

    this.target = d;
    this.p.catalog.focus(d.slice(0, 7));
    this.update();
  }
  private bar() {
    const t = this.toolbar;
    t.empty();
    ["日记流", "月览", "拼贴", "洞察"].forEach((s, i) => {
      button(
        t,
        s,
        () => {
          this.target = "";
          this.q = "";

          this.mode = i;
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        this.mode === i ? "active" : "",
      );
    });
    t.createDiv({ cls: "df-spacer" });
    button(
      t,
      "回到月历",
      () => {
        this.scroll.scrollTop = 0;
        this.paint();
      },
      "calendar-days",
    );
    if (this.compact || this.p.opts.focus) {
      button(t, "随机回顾", () => this.randomDay(), "shuffle");
      button(t, "历史上的今天", () => this.go(day()), "history");
    }
    button(t, "搜索", () => this.search(), "search");
    button(
      t,
      "主题与布局",
      () => {
        const menu = new Menu();
        for (const [k, v] of Object.entries(themes))
          menu.addItem((it) =>
            it
              .setTitle(v)
              .setChecked(k === this.p.opts.theme)
              .onClick(() => {
                this.p.opts.theme = k;
                this.p.save();
              }),
          );
        menu.addItem((it) =>
          it
            .setTitle("编辑日记栏目")
            .setIcon("list")
            .onClick(() => this.p.configureSections()),
        );
        menu.addSeparator();
        menu.addItem((it) =>
          it
            .setTitle("专注模式")
            .setChecked(this.p.opts.focus)
            .onClick(() => {
              this.p.opts.focus = !this.p.opts.focus;
              this.p.save();
            }),
        );
        menu.showAtPosition(this.position());
      },
      "palette",
    );
  }
  private position() {
    const r = this.toolbar.getBoundingClientRect();
    return { x: r.right - 150, y: r.bottom };
  }
  private search() {
    const m = new Modal(this.app);
    m.setTitle("搜索日期与摘要");
    const input = m.contentEl.createEl("input", {
      type: "search",
      placeholder: "关键词或 YYYY-MM-DD",
      cls: "df-search",
    });
    input.value = this.q;
    const run = () => {
      this.mode = 0;

      this.target = "";
      this.q = input.value.trim();
      m.close();
      this.update();
      this.scroll.scrollTop = 0;
      this.paint();
    };
    input.onkeydown = (e) => {
      if (e.key === "Enter") run();
    };
    button(m.contentEl, "搜索", run);
    m.open();
    input.focus();
  }
  private calendar() {
    const el = this.cal;
    el.empty();
    const d = this.selected,
      t = dateOf(d),
      m = d.slice(0, 7);
    const head = el.createDiv({ cls: "df-head" });
    const monthTitle = head.createEl("label", {
      cls: "df-month-title",
      text: MONTHS[t.getMonth()] + " ",
    });
    monthTitle.createEl("em", { text: String(t.getFullYear()) });
    const jump = monthTitle.createEl("input", {
      type: "month",
      attr: { "aria-label": "跳到年月" },
    });
    jump.value = m;
    jump.onclick = () => {
      try {
        jump.showPicker();
      } catch {
        /* Use the native input. */
      }
    };
    jump.onchange = () => this.go(jump.value + "-01", this.mode);
    const month = (n: number) =>
      this.go(
        day(new Date(t.getFullYear(), t.getMonth() + n, 1, 12)),
        this.mode,
      );
    head.createDiv({ cls: "df-spacer" });
    button(head, "上月", () => month(-1), "chevron-left");
    button(head, "下月", () => month(1), "chevron-right");
    button(head, "今天", () => this.go(day()));
    const grid = el.createDiv({ cls: "df-month" });
    for (const s of WEEKDAYS) grid.createEl("small", { text: s });
    const start = (dateOf(m + "-01").getDay() + 6) % 7;
    for (let n = 0; n < start; n++) grid.createSpan();
    for (let n = 1; n <= 31; n++) {
      const k = m + "-" + pad(n);
      if (!valid(k)) break;
      const b = button(
        grid,
        String(n),
        () => this.go(k),
        "",
        k === d ? "active" : "",
      );
      b.title = k;
      if (this.p.catalog.rows.get(k)?.count) b.addClass("marked");
    }
    if (this.q) button(el, this.q + " ×", () => this.go(d));
  }
  private stats() {
    const a = this.side;
    a.empty();
    if (this.mode !== 3 && (this.compact || this.p.opts.focus)) return;
    const { rows, paths } = this.p.catalog;
    const m = this.selected.slice(0, 7),
      today = day();
    const month = this.written.filter((k) => k.startsWith(m));
    let chain = 0;
    for (
      let d = rows.get(today)?.count ? today : shift(today, -1);
      rows.get(d)?.count;
      d = shift(d, -1)
    )
      chain++;
    const card = a.createDiv({ cls: "df-card" });
    const stats = card.createDiv({ cls: "df-numbers" });
    [
      [paths.size, "日期文件"],
      [month.length, "本月写过"],
      [chain, "连续天数"],
    ].forEach(([n, l]) => {
      const e = stats.createDiv();
      e.createEl("strong", { text: Number(n).toLocaleString() });
      e.createEl("small", { text: String(l) });
    });
    this.heatmap(card, today);
    const memory = a.createDiv({ cls: "df-card df-years" });
    button(
      memory,
      "历史上的今天",
      () => this.go(day()),
      "history",
      "label df-today",
    );
    memory.createEl("small", { text: this.selected.slice(5) });
    if (this.written.length)
      button(
        memory,
        "随机回顾",
        () => {
          this.randomDay();
        },
        "shuffle",
        "label df-random",
      );
    this.years(memory, this.selected);
    this.todos(a, today);
    if (rows.size !== paths.size)
      a.createEl("small", { text: "已索引 " + rows.size + " / " + paths.size });
    if (this.p.status) a.createEl("small", { text: this.p.status });
  }
  private heatmap(card: HTMLElement, today: string) {
    const days = heatWindow(today, this.selected);
    const heat = card.createDiv({ cls: "df-heat" });
    const monday = weekStart(this.selected);
    const month = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1];
    const weekday = (i: number) => WEEKDAYS[i % 7];
    const place = (el: HTMLElement, col: number, row: number) => {
      el.style.gridColumn = String(col + 2);
      el.style.gridRow = String(row + 2);
    };
    for (const i of [0, 2, 4, 6]) {
      const w = heat.createSpan({ text: weekday(i) });
      place(w, -1, i);
    }
    let lastMonth = -4;
    days.forEach((d, i) => {
      const col = Math.floor(i / 7);
      if (
        (d <= today || this.selected > today) &&
        ((!i && Number(d.slice(-2)) <= 10) || d.endsWith("-01"))
      ) {
        if (col - lastMonth >= 3) {
          const name = heat.createSpan({
            text: month(d),
            cls: "df-heat-month",
          });
          place(name, col, -1);
          if (col >= 18) name.addClass("df-heat-right");
          if (d.slice(0, 7) === today.slice(0, 7)) name.addClass("df-current");
          lastMonth = col;
        }
      }
      const n = this.p.catalog.rows.get(d)?.count || 0;
      const label = [d, weekday(i), d === today ? "今天" : "", n + " 字符"]
        .filter(Boolean)
        .join(" · ");
      const cell = button(
        heat,
        label,
        () => this.go(d),
        "",
        "h" + (n > 500 ? 5 : n > 200 ? 4 : n > 80 ? 3 : n ? 2 : 1),
      );
      cell.empty();
      place(cell, col, i % 7);
      if (d === today) cell.setAttribute("aria-current", "date");
      if (d === this.selected) cell.addClass("df-selected");
      if (d > today && !n) cell.addClass("df-future");
    });
    const key = card.createDiv({ cls: "df-heat-key" });
    const short = (d: string) => d.slice(5).replace("-", ".");
    key.createSpan({
      text: short(monday) + " – " + short(shift(monday, 6)),
    });
    key.createDiv({ cls: "df-spacer" });
    key.createSpan({ text: "少" });
    for (let i = 1; i <= 5; i++)
      key.createSpan().style.backgroundColor = "var(--heat" + i + ")";
    key.createSpan({ text: "多" });
  }

  private imageFile(path: string, source: string) {
    if (!imagePath(path)) return null;
    const file =
      this.app.vault.getAbstractFileByPath(path) ||
      this.app.metadataCache?.getFirstLinkpathDest(path, source);
    return file instanceof TFile && imagePath(file.path) ? file : null;
  }
  private photo(host: HTMLElement, file: TFile, cls: string) {
    host.createEl("img", {
      cls,
      attr: {
        loading: "lazy",
        decoding: "async",
        alt: file.name,
        src: this.app.vault.getResourcePath(file),
      },
    });
  }
  private todoPage = 0;
  private todos(side: HTMLElement, today: string) {
    const card = side.createDiv({ cls: "df-card df-todos" });
    const head = card.createDiv({ cls: "df-head" });
    head.createEl("b", { text: "待办" });
    const count = head.createEl("small");
    head.createDiv({ cls: "df-spacer" });
    button(head, "添加今天的待办", () => this.addTodo(), "plus");
    const limit = 5;
    let total = 0;
    const list = card.createDiv({ cls: "df-todo-list" });
    for (const d of this.dates) {
      const tasks = this.p.catalog.rows.get(d)?.todos;
      if (!tasks?.length) continue;
      const start = this.todoPage * limit - total;
      total += tasks.length;
      if (start >= tasks.length || start + limit <= 0) continue;
      for (const task of tasks.slice(Math.max(0, start), start + limit)) {
        const row = list.createDiv({ cls: "df-todo" });
        const check = row.createEl("input", {
          type: "checkbox",
          attr: { "aria-label": "完成 " + task.text },
        });
        check.onchange = async () => {
          check.disabled = true;
          try {
            if (this.active?.d === d) throw Error("请先保存或收起当天的编辑");
            await this.p.finishTodo(d, task);
          } catch (e) {
            check.checked = false;
            check.disabled = false;
            new Notice(String(e));
          }
        };
        const title = task.text
          .replace(/\[\[(?:[^|\]]+\|)?([^\]]+)\]\]/g, "$1")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/(\*\*|__|~~|\x60)(.+?)\1/g, "$2");
        const link = button(row, title, () => this.go(d), "", "df-todo-link");
        link.title = d + " · " + task.text;
        link.createEl("small", {
          text:
            d === today
              ? "今天"
              : d.slice(0, 4) === today.slice(0, 4)
                ? d.slice(5).replace("-", ".")
                : d.slice(2).replaceAll("-", "."),
        });
      }
    }
    count.textContent = String(total);
    const pages = Math.ceil(total / limit);
    if (this.todoPage && this.todoPage >= pages) {
      this.todoPage = Math.max(0, pages - 1);
      card.remove();
      this.todos(side, today);
      return;
    }
    if (!total) card.createEl("small", { text: "没有待办事项" });
    if (pages > 1) {
      const nav = card.createDiv({ cls: "df-todo-nav" });
      const turn = (n: number) => {
        this.todoPage += n;
        this.stats();
      };
      button(nav, "上一页待办", () => turn(-1), "chevron-left").disabled =
        !this.todoPage;
      nav.createEl("small", { text: this.todoPage + 1 + " / " + pages });
      button(nav, "下一页待办", () => turn(1), "chevron-right").disabled =
        this.todoPage === pages - 1;
    }
  }
  private addTodo() {
    const d = day();
    const { folder, sections } = this.p.opts;
    const i = sections.length - 1;
    const modal = new Modal(this.app);
    modal.setTitle("添加待办");
    const panel = modal.contentEl;
    panel.createEl("small", { text: d + " · " + label(sections[i]) });
    const input = panel.createEl("input", {
      type: "text",
      cls: "df-search",
      placeholder: "要做什么？",
    });
    const save = button(
      panel,
      "添加到今天",
      async () => {
        const text = input.value.trim();
        if (!text || save.disabled) return;
        save.disabled = input.disabled = true;
        try {
          if (this.active?.d === d) throw Error("请先保存或收起今天的编辑");
          if (sections !== this.p.opts.sections || day() !== d)
            throw Error("日期或栏目已变化，请重新打开");
          const file = this.app.vault.getAbstractFileByPath(
            folder + "/" + d + ".md",
          );
          const base =
            file instanceof TFile ? await this.app.vault.read(file) : null;
          await this.p.write(d, i, "- [ ] " + text, folder, base);
          this.todoPage = 0;
          modal.close();
        } catch (e) {
          new Notice(String(e));
          save.disabled = input.disabled = false;
        }
      },
      "",
      "mod-cta",
    );
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        save.click();
      }
    };
    modal.open();
    input.focus();
  }
  private randomDay() {
    const candidates = this.written.filter((k) => k !== this.selected);
    const d =
      candidates[Math.floor(Math.random() * candidates.length)] ||
      this.written[0];
    if (d) this.go(d);
  }
  private earlier(d: string) {
    return this.dates.filter((k) => k < d && k.slice(4) === d.slice(4));
  }
  private text(d: string) {
    return this.p.catalog.rows.get(d)?.parts.filter(Boolean).join("　") || "";
  }

  private active?: {
    config: string;
    d: string;
    el: HTMLElement;
    area: HTMLTextAreaElement;
  };
  private pendingEdit = 0;
  private popup?: HTMLElement;
  private hoverTimer?: number;
  private hoverRender?: Component;
  private cards = new Map<
    string,
    { el: HTMLElement; owner: Component; signature: string }
  >();
  private clearCards() {
    for (const card of this.cards.values()) {
      this.dispose(card);
    }
    this.cards.clear();
  }
  private source?: HTMLElement;
  private removePopupEvents?: () => void;
  private closeHover() {
    window.clearTimeout(this.hoverTimer);
    this.removePopupEvents?.();
    this.removePopupEvents = undefined;
    this.popup?.remove();
    this.popup = undefined;
    this.source = undefined;
    this.hoverRender?.unload();
    this.hoverRender = undefined;
  }
  private async markdown(
    host: HTMLElement,
    md: string,
    path: string,
    owner: Component,
  ) {
    host.addClass("df-md");
    host.addClass("markdown-rendered");
    try {
      await MarkdownRenderer.render(this.app, md, host, path, owner);
      if (!host.isConnected || host.closest(".df-hover")) return;
      for (const link of host.querySelectorAll<HTMLElement>(
        "a.internal-link",
      )) {
        const dest = link.dataset.href || link.getAttribute("href");
        if (!dest) continue;
        this.attachPreview(link, () =>
          this.app.metadataCache.getFirstLinkpathDest(
            dest.split("#")[0] || path,
            path,
          ),
        );
      }
    } catch {
      host.textContent = "预览不可用，请打开原文";
    }
  }
  private attachPreview(anchor: HTMLElement, resolve: () => TFile | null) {
    const show = () => {
      if (this.source === anchor && this.popup) return;
      const file = resolve();
      if (!(file instanceof TFile)) return;
      this.closeHover();
      this.source = anchor;
      this.hoverTimer = window.setTimeout(async () => {
        if (!anchor.isConnected || this.source !== anchor) return;
        const doc = anchor.ownerDocument;
        const pop = (this.popup = doc.body.createDiv({ cls: "df df-hover" }));
        pop.dataset.theme = this.p.opts.theme;
        pop.setAttribute("role", "dialog");
        const head = pop.createDiv({ cls: "df-head" });
        head.createEl("strong", {
          text:
            file.basename || file.path.split("/").pop()?.replace(/\.md$/, ""),
        });
        head.createDiv({ cls: "df-spacer" });
        button(head, "关闭预览", () => this.closeHover(), "x");
        const content = pop.createDiv({ cls: "df-hover-body" });
        const r = anchor.getBoundingClientRect(),
          w = doc.documentElement.clientWidth,
          h = doc.documentElement.clientHeight;
        const x =
          r.right + pop.offsetWidth + 8 < w
            ? r.right - 1
            : r.left - pop.offsetWidth + 1;
        pop.style.left =
          Math.max(8, Math.min(w - pop.offsetWidth - 8, x)) + "px";
        pop.style.top =
          Math.max(8, Math.min(h - Math.min(550, h * 0.7) - 10, r.top - 28)) +
          "px";
        const outside = (e: Event) => {
          if (
            !pop.contains(e.target as Node) &&
            !anchor.contains(e.target as Node)
          )
            this.closeHover();
        };
        const escape = (e: KeyboardEvent) => {
          if (e.key === "Escape") this.closeHover();
        };
        doc.addEventListener("pointerdown", outside, true);
        doc.addEventListener("keydown", escape, true);
        this.removePopupEvents = () => {
          doc.removeEventListener("pointerdown", outside, true);
          doc.removeEventListener("keydown", escape, true);
        };
        const owner = (this.hoverRender = new Component());
        owner.load();
        try {
          if (file.extension && file.extension !== "md") {
            if (/^(png|webp|gif|jpeg|jpg|avif)$/i.test(file.extension))
              content.createEl("img", {
                attr: {
                  src: this.app.vault.getResourcePath(file),
                  alt: file.basename,
                },
              });
            else content.createEl("small", { text: "点击链接打开附件" });
            return;
          }
          const raw = await this.app.vault.cachedRead(file);
          if (this.popup === pop)
            await this.markdown(
              content,
              readable(raw) || "暂无正文",
              file.path,
              owner,
            );
        } catch {
          content.textContent = "无法读取笔记";
        }
      }, 160);
    };
    anchor.onmouseenter = show;
    anchor.onfocus = show;
    anchor.onmouseleave = () => {
      if (this.source === anchor && !this.popup) this.closeHover();
    };
  }
  private years(host: HTMLElement, d: string, exit?: () => void) {
    const dates = this.earlier(d);
    if (!dates.length) host.createEl("p", { text: "这一天还没有往年记录" });
    for (const k of dates) {
      const b = button(
        host,
        k,
        () => {
          this.closeHover();
          exit?.();
          this.go(k);
        },
        "calendar-days",
        "label df-year",
      );
      b.removeAttribute("title");
      this.attachPreview(
        b,
        () =>
          this.app.vault.getAbstractFileByPath(
            this.p.catalog.paths.get(k)!,
          ) as TFile | null,
      );
    }
  }
  history(d: string) {
    const m = new Modal(this.app);
    m.setTitle("历史上的今天 · " + d.slice(5));
    m.contentEl.addClass("df");
    m.contentEl.dataset.theme = this.p.opts.theme;
    this.years(m.contentEl, d, () => m.close());
    m.onClose = () => this.closeHover();
    m.open();
  }
  openMonth() {
    this.go(day(), 1);
  }
  writeToday() {
    this.go(day());
    void this.edit(day(), this.p.opts.sections.length - 1);
  }
  private endEdit() {
    ++this.pendingEdit;
    this.active?.el.remove();
    this.active = undefined;
    this.buffered = true;
  }
  private async edit(d: string, i: number) {
    if (this.active?.d === d) {
      this.active.area.focus();
      return;
    }
    const names = this.p.opts.sections,
      config = this.config;
    const token = ++this.pendingEdit;
    const folder = this.p.opts.folder,
      path = folder + "/" + d + ".md",
      draft =
        "daily-folio-section:" +
        path +
        ":" +
        (names[i] === undefined ? "body" : "heading:" + label(names[i]));
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base =
        file instanceof TFile ? await this.app.vault.read(file) : null;
      if (
        !this.ready ||
        config !== this.config ||
        token !== this.pendingEdit ||
        this.mode ||
        !this.data.includes(d)
      )
        return;
      const initial =
        base === null ? "" : editable(base, i, names)?.value || "";
      const legacy = "daily-folio-inline:" + path + ":" + i;
      const previous = this.app.loadLocalStorage(legacy);
      if (
        previous &&
        previous.initial === initial &&
        !this.app.loadLocalStorage(draft)
      ) {
        this.app.saveLocalStorage(draft, previous);
        this.app.saveLocalStorage(legacy, null);
      }
      const saved = this.app.loadLocalStorage(draft);
      this.endEdit();

      const el = this.canvas.createDiv({ cls: "df-entry df-edit" });
      const head = el.createDiv({ cls: "df-head" });
      head.createEl("b", {
        text: d + " · " + (i === names.length ? "正文" : label(names[i])),
      });
      head.createDiv({ cls: "df-spacer" });
      const area = el.createEl("textarea", {
        cls: "df-inline",
        placeholder: this.p.opts.prompt
          ? this.p.opts.prompt
          : "在这里写下 Markdown…",
      });
      const hint = el.createEl("small", {
        text: "⌘ / Ctrl + Enter 保存 · Esc 收起并保留草稿",
      });
      const conflict = saved && saved.initial !== initial;
      area.value = saved?.text ?? initial;
      if (conflict)
        hint.textContent = "原文已变化，旧草稿仅供复制。丢弃草稿后重新编辑。";
      else if (saved) hint.textContent = "已恢复本机草稿";
      this.active = { config, d, el, area };
      const finish = () => {
        if (this.active?.el === el) {
          this.endEdit();
          this.update();
        }
      };
      const insert = async (image: File) => {
        if (save.disabled || area.readOnly || this.active?.el !== el) return;
        const start = area.selectionStart,
          end = area.selectionEnd;
        area.readOnly =
          save.disabled =
          discard.disabled =
          upload.disabled =
            true;
        try {
          const attachment = await saveImage(this.app, path, image);
          if (this.active?.el !== el || config !== this.config)
            throw Error("编辑已关闭，图片已保存在 " + attachment.path);
          const link = this.app.fileManager.generateMarkdownLink(
            attachment,
            path,
          );
          area.setRangeText(
            link.startsWith("!") ? link : "!" + link,
            start,
            end,
            "end",
          );
          remember();
          area.focus({ preventScroll: true });
        } catch (e) {
          new Notice(String(e));
        } finally {
          area.readOnly =
            save.disabled =
            discard.disabled =
            upload.disabled =
              false;
        }
      };
      const upload = button(
        head,
        "插入图片",
        filePicker(el, insert),
        "image-plus",
      );
      upload.disabled = !!conflict;
      pasteImages(area, insert);
      const discard = button(head, "取消", () => {
        this.app.saveLocalStorage(draft, null);
        finish();
      });
      discard.title = "取消编辑并丢弃此草稿";
      const save = button(
        head,
        "保存",
        async () => {
          if (save.disabled) return;
          if (area.value === initial) {
            finish();
            return;
          }
          save.disabled = discard.disabled = area.disabled = true;
          try {
            if (config !== this.config)
              throw Error("栏目设置已修改，请重新打开草稿");
            await this.p.write(d, i, area.value, folder, base, true);
            if (this.app.loadLocalStorage(draft)?.text === area.value)
              this.app.saveLocalStorage(draft, null);
            finish();
          } catch (err) {
            new Notice(String(err), 8000);
          } finally {
            save.disabled = discard.disabled = area.disabled = false;
          }
        },
        "",
        "active",
      );
      save.disabled = !!conflict;
      area.readOnly = !!conflict;
      const remember = () =>
        this.app.saveLocalStorage(
          draft,
          area.value === initial ? null : { initial, text: area.value },
        );
      area.oninput = remember;
      area.onkeydown = (e) => {
        if (e.isComposing) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          finish();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          save.click();
        }
      };
      this.paint();
      area.focus({ preventScroll: true });
      area.setSelectionRange(area.value.length, area.value.length);
      el.scrollIntoView({ block: "nearest" });
    } catch (e) {
      new Notice(String(e));
    }
  }
  private async original(d: string) {
    const f = this.app.vault.getAbstractFileByPath(
      this.p.catalog.paths.get(d) || "",
    );
    if (f instanceof TFile) await this.app.workspace.getLeaf("tab").openFile(f);
    else new Notice("找不到原文");
  }
  private offsets: number[] = [0];
  private columns = 1;
  private cells = new Map<string, number>();
  private measure?: ResizeObserver;
  private buffered = false;
  private queuePaint() {
    if (this.frame || !this.ready) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.paint();
    });
  }
  private rebuild() {
    this.columns = this.mode === 2 ? 2 : 1;
    const offsets = [0];
    for (let i = 0; i < this.data.length; i += this.columns) {
      const d = this.data[i];
      const height = this.mode
        ? this.size
        : this.active?.d === d
          ? 400
          : this.cells.get(d) || this.size;
      offsets.push(offsets[offsets.length - 1] + height);
    }
    this.offsets = offsets;
    this.canvas.style.height =
      Math.max(this.size, offsets[offsets.length - 1]) + "px";
  }
  private capture() {
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const row = rowAt(this.offsets, top);
    return {
      key: this.data[row * this.columns],
      delta: top - this.offsets[row],
      top,
    };
  }
  private restore(a: ReturnType<Folio["capture"]>) {
    if (!a.key || a.top <= 0) return;
    const j = this.data.indexOf(a.key);
    if (j < 0) return;
    const row = Math.floor(j / this.columns);
    this.scroll.scrollTop =
      this.cal.offsetHeight +
      this.offsets[row] +
      Math.min(a.delta, this.offsets[row + 1] - this.offsets[row] - 1);
  }
  private measured(entries: ResizeObserverEntry[]) {
    if (!this.ready || this.mode) return;
    let changed = false;
    for (const entry of entries) {
      const el = entry.target as HTMLElement,
        d = el.dataset.date;
      if (!d || this.cards.get(d)?.el !== el || !el.isConnected) continue;
      const h = Math.ceil(
        entry.borderBoxSize?.[0]?.blockSize || el.offsetHeight,
      );
      if (h > 0 && h !== this.cells.get(d)) {
        this.cells.set(d, h);
        changed = true;
      }
    }
    if (changed) {
      this.buffered = true;
      this.queuePaint();
    }
  }
  update() {
    if (!this.ready) return;
    const { catalog, opts } = this.p;
    const anchor = this.capture();
    if (this.selected === this.lastDay) this.selected = day();
    this.lastDay = day();
    const el = this.contentEl;
    el.dataset.theme = opts.theme;
    el.toggleClass("df-alone", this.compact || opts.focus);
    el.toggleClass("df-insight", this.mode === 3);
    this.dates = Array.from(catalog.paths.keys()).sort().reverse();
    this.written = this.dates.filter((d) => catalog.rows.get(d)?.count);
    const prefix = this.selected.slice(0, 7);
    const dates = new Set(this.dates);
    dates.add(this.lastDay);
    if (!this.mode) {
      dates.add(this.selected);
      if (this.active) dates.add(this.active.d);
    }
    this.data = this.q
      ? this.dates.filter((d) =>
          (d + " " + this.text(d)).toLowerCase().includes(this.q.toLowerCase()),
        )
      : Array.from(dates)
          .filter((d) => !this.mode || d.startsWith(prefix))
          .sort()
          .reverse();
    if (
      this.active &&
      (this.mode ||
        !this.data.includes(this.active.d) ||
        this.active.config !== this.config)
    )
      this.endEdit();
    this.bar();
    this.calendar();
    this.stats();
    this.size =
      this.mode === 1 ? 106 : this.mode === 2 ? 210 : this.compact ? 270 : 240;
    this.rebuild();
    if (this.target) {
      const j = this.data.indexOf(this.target);
      this.scroll.scrollTop =
        j > 0
          ? this.cal.offsetHeight + this.offsets[Math.floor(j / this.columns)]
          : 0;
      this.target = "";
    } else this.restore(anchor);
    this.paint();
  }
  private dispose(card: { el: HTMLElement; owner: Component }) {
    this.measure?.unobserve?.(card.el);
    card.el.remove();
    try {
      card.owner.unload();
    } catch (e) {
      console.warn("Daily Folio renderer cleanup", e);
    }
  }
  private paint() {
    if (!this.ready) return;
    if (this.mode === 3) {
      this.clearCards();
      return;
    }
    if (this.buffered) {
      const anchor = this.capture();
      this.buffered = false;
      this.rebuild();
      this.restore(anchor);
    }
    if (this.active) {
      const j = this.data.indexOf(this.active.d);
      this.active.el.style.top = this.offsets[j] + "px";
      this.active.el.style.height = "400px";
    }
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const first = Math.max(0, rowAt(this.offsets, top) - 3) * this.columns;
    const end = Math.min(
      this.data.length,
      (rowAt(this.offsets, top + this.scroll.clientHeight) + 4) * this.columns,
    );
    this.canvas.querySelector(".df-empty")?.remove();
    if (!this.data.length)
      this.canvas.createEl("p", { cls: "df-empty", text: "暂无匹配记录" });
    const keep = new Set(this.data.slice(first, end));
    if (this.active) keep.delete(this.active.d);
    for (const [d, card] of this.cards)
      if (!keep.has(d)) {
        this.cards.delete(d);
        this.dispose(card);
      }
    for (let j = first; j < end; j++) {
      const d = this.data[j];
      if (!keep.has(d)) continue;
      const summary = this.p.catalog.rows.get(d);
      const signature = [
        this.mode,
        this.config,
        summary?.stamp,
        summary?.todos.length,
        this.p.catalog.paths.has(d),
        summary?.cover ??
          (!this.p.catalog.paths.has(d) ? this.p.draftCover(d) : ""),
        this.lastDay,
      ].join("/");
      let card = this.cards.get(d);
      if (!card || card.signature !== signature) {
        if (card) this.dispose(card);
        const el = this.canvas.createDiv({
          cls: "df-entry df-mode" + this.mode,
        });
        el.dataset.date = d;
        const owner = new Component();
        owner.load();
        card = { el, owner, signature };
        this.cards.set(d, card);
        if (!this.mode) {
          el.style.minHeight = (this.cells.get(d) || this.size) + "px";
          this.measure?.observe(el);
        }
        void this.renderDay(d, el, owner)
          .catch(() => {
            el.createEl("small", { text: "预览不可用，请打开原文" });
          })
          .finally(() => {
            if (!this.mode && this.cards.get(d)?.el === el) {
              el.style.minHeight = "";
            }
          });
      }
      card.el.style.top = this.offsets[Math.floor(j / this.columns)] + "px";
      if (this.mode) card.el.style.height = this.size + "px";
      if (this.columns === 2) card.el.style.left = j % 2 ? "50%" : "0";
    }
  }
  private chooseCover(d: string, base: string | null, cover: string) {
    const folder = this.p.opts.folder;
    const modal = new Modal(this.app);
    modal.setTitle(d + " · " + (cover ? "更换封面" : "选择封面"));
    const panel = modal.contentEl;
    const source = folder + "/" + d + ".md";
    const doc = panel.ownerDocument;
    let closed = false,
      busy = false;
    modal.onClose = () => {
      closed = true;
    };
    const apply = async (value: string | Blob | Promise<Blob>) => {
      if (busy || closed) return;
      busy = true;
      panel.setAttribute("aria-busy", "true");
      let attachment = "";
      try {
        let path: string;
        if (typeof value === "string") path = value;
        else {
          const blob = await value;
          if (closed || folder !== this.p.opts.folder) return;
          attachment = (await saveImage(this.app, source, blob)).path;
          if (closed) throw Error("已关闭封面选择");
          path = attachment;
        }
        await this.p.setCover(d, folder, base, path);
        modal.close();
      } catch (e) {
        new Notice(
          String(e) + (attachment ? "，图片保存在 " + attachment : ""),
        );
      } finally {
        busy = false;
        panel.removeAttribute("aria-busy");
      }
    };
    const actions = panel.createDiv({ cls: "df-image-actions" });
    const upload = (file: File) => void apply(file);
    button(actions, "上传图片", filePicker(panel, upload), "upload", "label");
    button(
      actions,
      "粘贴图片",
      () => {
        if (!busy) void apply(clipboardImage(doc));
      },
      "clipboard-paste",
      "label",
    ).title = "粘贴图片 · ⌘ / Ctrl + V";
    pasteImages(panel, upload);
    const current = this.imageFile(cover, source);
    if (current)
      button(
        actions,
        "复制图片",
        async () => {
          try {
            await copyImage(this.app, doc, current);
            new Notice("封面已复制");
          } catch (e) {
            new Notice(String(e));
          }
        },
        "copy",
        "label",
      );
    const input = panel.createEl("input", {
      type: "search",
      cls: "df-search",
      placeholder: "搜索库内图片名称或路径",
    });
    const grid = panel.createDiv({ cls: "df-picker" });
    const controls = panel.createDiv({ cls: "df-picker-controls" });
    if (cover) button(controls, "移除封面", () => void apply(""));
    controls.createDiv({ cls: "df-spacer" });
    const files = this.app.vault
      .getFiles()
      .filter((f) => imagePath(f.path))
      .sort((a, b) => b.stat.mtime - a.stat.mtime);
    const limit = 18;
    let offset = 0,
      matches = files;
    const prev = button(
      controls,
      "上一页",
      () => {
        offset -= limit;
        render();
      },
      "chevron-left",
    );
    const page = controls.createEl("small");
    const next = button(
      controls,
      "下一页",
      () => {
        offset += limit;
        render();
      },
      "chevron-right",
    );
    const render = () => {
      grid.empty();
      if (!matches.length)
        grid.createEl("p", {
          text: files.length
            ? "没有匹配的图片"
            : "上传图片或按 ⌘ / Ctrl + V 粘贴。",
        });
      for (const f of matches.slice(offset, offset + limit)) {
        const tile = button(grid, f.path, () => void apply(f.path));
        tile.empty();
        this.photo(tile, f, "df-thumb");
        tile.createSpan({ text: f.name });
      }
      grid.scrollTop = 0;
      prev.disabled = offset === 0;
      next.disabled = offset + limit >= matches.length;
      page.textContent = matches.length
        ? 1 + offset / limit + " / " + Math.ceil(matches.length / limit)
        : "";
    };
    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      matches = files.filter((f) => f.path.toLowerCase().includes(q));
      offset = 0;
      render();
    };
    render();
    modal.open();
    input.focus();
  }
  private async renderDay(d: string, row: HTMLElement, owner: Component) {
    const path = this.p.catalog.paths.get(d);
    const mode = this.mode;
    const open = () =>
      mode
        ? this.go(d)
        : path
          ? void this.original(d)
          : void this.edit(d, this.p.opts.sections.length - 1);
    const line = row.createDiv({ cls: "df-head" });
    if (mode === 1) {
      const date = button(line, d, open, "", "df-date");
      date.empty();
      date.createEl("strong", { text: d.slice(-2) });
      date.createEl("small", {
        text: d === day() ? "今天" : WEEKDAYS[(dateOf(d).getDay() + 6) % 7],
      });
    } else
      button(line, d + (d === day() ? " · 今天" : ""), open, "", "df-date");
    line.createDiv({ cls: "df-spacer" });
    const file = path && this.app.vault.getAbstractFileByPath(path);
    const raw =
      file instanceof TFile ? await this.app.vault.cachedRead(file) : "";
    if (row.parentElement !== this.canvas) return;
    const names = this.p.opts.sections;
    const cover = path ? coverOf(raw) : this.p.draftCover(d);
    const image = this.imageFile(cover, path || "");
    if (!mode) {
      if (d === day() && !path)
        button(
          line,
          "写今天",
          () => this.writeToday(),
          "pen-line",
          "label df-write",
        );
      button(
        line,
        cover ? "更换或移除封面" : "添加封面",
        () => this.chooseCover(d, path ? raw : null, cover),
        cover ? "image" : "image-plus",
      );
      if (image) this.photo(row, image, "df-cover");
      else if (cover)
        row.createEl("small", { text: "找不到封面图片，可重新选择" });
    }
    if (mode && image) this.photo(row, image, "df-cover");
    if (mode && !path) {
      button(
        row,
        "写今天",
        () => this.writeToday(),
        "pen-line",
        "label df-write",
      );
      return;
    }
    if (mode) {
      const md =
        mode === 1 ? monthExcerpt(raw, names).join("  \n") : readable(raw);
      const preview = row.createDiv({ cls: "df-excerpt" });
      preview.tabIndex = 0;
      preview.onclick = (e) => {
        if (!(e.target as HTMLElement).closest("a")) open();
      };
      preview.onkeydown = (e) => {
        if (e.key === "Enter") open();
      };
      await this.markdown(preview, md || "查看日记", path || "", owner);
      return;
    }
    if (!path)
      row.createEl("small", {
        text: cover
          ? "封面已暂存，保存正文后一起写入日记"
          : "保存正文后才会创建日记",
      });
    const parts = previewSections(raw, names);
    const renders: Promise<void>[] = [];
    for (let i = 0; i < parts.length; i++) {
      const text = parts[i];
      if (i === names.length && !text) continue;
      const part = row.createDiv({ cls: "df-part" });
      const edit = () => {
        this.closeHover();
        void this.edit(d, i);
      };
      const name = i === names.length ? "正文" : label(names[i]);
      if (i < names.length) {
        const title = button(part, name, edit, "", "label");
        const link = names[i].match(/\[\[([^|\]]+)/)?.[1];
        if (link)
          this.attachPreview(title, () =>
            this.app.metadataCache.getFirstLinkpathDest(link, path || ""),
          );
      }
      const body = part.createDiv({ cls: "df-body" });
      body.tabIndex = 0;
      body.setAttribute("aria-label", "编辑" + name);
      body.onclick = (e) => {
        if (
          (e.target as HTMLElement).closest("a,button,input,video,audio") ||
          body.ownerDocument.getSelection()?.isCollapsed === false
        )
          return;
        edit();
      };
      body.onkeydown = (e) => {
        if (e.key === "Enter" && e.target === body) edit();
      };
      if (text) renders.push(this.markdown(body, text, path || "", owner));
      else body.createEl("small", { text: "点击写入…" });
    }
    await Promise.all(renders);
  }
}
