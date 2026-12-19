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
import type DailyFolio from "./main";
import {
  readable,
  previewSections,
  editable,
  day,
  dateOf,
  shift,
  pad,
  valid,
  range,
} from "./core";
export const TYPE = "daily-folio";
export const themes: Record<string, string> = {
  mist: "雾蓝",
  vellum: "宣纸",
  grove: "松庭",
  ember: "夜灯",
  iris: "暮紫",
  native: "跟随 Obsidian",
};
const labels = ["读了听了看了", "碎碎念", "其他"];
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
  private filter = -1;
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
  private slice = "";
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
    return "日页 · Daily Folio";
  }
  getIcon() {
    return "book-open";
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
    this.scroll.onscroll = () => {
      if (!this.frame)
        this.frame = requestAnimationFrame(() => {
          this.frame = 0;
          this.paint();
        });
    };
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
    this.endEdit();
    this.closeHover();
    this.clearCards();
    cancelAnimationFrame(this.frame);
    this.contentEl.empty();
  }
  private go(d: string, mode = 0) {
    if (!valid(d)) return;
    this.selected = d;
    this.mode = mode;
    this.q = "";
    this.filter = -1;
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
          this.filter = -1;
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
      this.filter = -1;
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
      text: t.getMonth() + 1 + " 月 ",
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
    for (const s of "一二三四五六日") grid.createEl("small", { text: s });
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
    if (this.q || this.filter >= 0)
      button(el, (this.q || labels[this.filter]) + " ×", () => this.go(d));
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
    card.createEl("b", { text: "记录足迹" });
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
    const heat = card.createDiv({ cls: "df-heat" });
    const end = shift(today, (7 - dateOf(today).getDay()) % 7);
    for (let i = 139; i >= 0; i--) {
      const d = shift(end, -i),
        n = rows.get(d)?.count || 0;
      const b = button(
        heat,
        d,
        () => this.go(d),
        "",
        "h" + (n > 500 ? 5 : n > 200 ? 4 : n > 80 ? 3 : n ? 2 : 1),
      );
      b.empty();
      b.title = d + " · " + n + " 字符";
    }
    const memory = a.createDiv({ cls: "df-card df-years" });
    memory.createEl("b", { text: "历史上的今天 · " + this.selected.slice(5) });
    this.years(memory, this.selected);
    const counts = a.createDiv({ cls: "df-card" });
    counts.createEl("b", { text: m + " · 月度片段" });
    labels.forEach((s, i) => {
      const n = month.filter((k) => rows.get(k)?.parts[i]).length;
      const b = button(
        counts,
        s + "　" + n + " 天",
        () => {
          this.q = "";
          this.mode = 0;
          this.filter = i;
          this.target = "";
          this.update();
          this.scroll.scrollTop = 0;
          this.paint();
        },
        "",
        "df-metric",
      );
      const meter = b.createEl("progress");
      meter.max = month.length || 1;
      meter.value = n;
    });
    if (this.written.length)
      button(
        counts,
        "随机回顾",
        () =>
          this.go(
            this.written[Math.floor(Math.random() * this.written.length)],
          ),
        "shuffle",
        "label",
      );
    if (rows.size !== paths.size)
      a.createEl("small", { text: "已索引 " + rows.size + " / " + paths.size });
    if (this.p.status) a.createEl("small", { text: this.p.status });
  }
  private earlier(d: string) {
    return this.dates.filter((k) => k < d && k.slice(4) === d.slice(4));
  }
  private text(d: string) {
    return this.p.catalog.rows.get(d)?.parts.filter(Boolean).join("　") || "";
  }
  private expanded = "";
  private active?: { d: string; el: HTMLElement; area: HTMLTextAreaElement };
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
      card.owner.unload();
      card.el.remove();
    }
    this.cards.clear();
  }
  private closeHover() {
    window.clearTimeout(this.hoverTimer);
    this.popup?.remove();
    this.popup = undefined;
    this.hoverRender?.unload();
    this.hoverRender = undefined;
  }
  private laterClose() {
    window.clearTimeout(this.hoverTimer);
    this.hoverTimer = window.setTimeout(() => this.closeHover(), 260);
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
    } catch {
      host.textContent = "预览不可用，请打开原文";
    }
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
      const show = () => {
        this.closeHover();
        this.hoverTimer = window.setTimeout(async () => {
          if (!b.isConnected) return;
          const doc = b.ownerDocument;
          const pop = (this.popup = doc.body.createDiv({ cls: "df df-hover" }));
          pop.dataset.theme = this.p.opts.theme;
          pop.createEl("strong", { text: k });
          pop.onmouseenter = () => window.clearTimeout(this.hoverTimer);
          pop.onmouseleave = () => this.laterClose();
          const content = pop.createDiv();
          const r = b.getBoundingClientRect(),
            w = doc.documentElement.clientWidth,
            h = doc.documentElement.clientHeight;
          pop.style.left =
            Math.max(
              8,
              Math.min(
                w - pop.offsetWidth - 8,
                r.right + 6 + pop.offsetWidth < w
                  ? r.right + 6
                  : r.left - pop.offsetWidth - 6,
              ),
            ) + "px";
          pop.style.top =
            Math.max(8, Math.min(h - Math.min(550, h * 0.7) - 10, r.top - 36)) +
            "px";
          const path = this.p.catalog.paths.get(k)!,
            file = this.app.vault.getAbstractFileByPath(path);
          const owner = (this.hoverRender = new Component());
          owner.load();
          try {
            if (!(file instanceof TFile)) throw Error();
            const raw = await this.app.vault.cachedRead(file);
            if (pop !== this.popup) return;
            await this.markdown(
              content,
              readable(raw) || "暂无正文",
              path,
              owner,
            );
          } catch {
            content.textContent = "无法读取日记";
          }
        }, 160);
      };
      b.onmouseenter = show;
      b.onfocus = show;
      b.onmouseleave = () => this.laterClose();
      b.onblur = () => this.laterClose();
      b.onkeydown = (e) => {
        if (e.key === "Escape") this.closeHover();
      };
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
  writeToday() {
    this.go(day());
    void this.edit(day(), 1);
  }
  private endEdit() {
    ++this.pendingEdit;
    this.active?.el.remove();
    this.active = undefined;
    this.slice = "";
  }
  private async edit(d: string, i: number) {
    if (this.active?.d === d) {
      this.active.area.focus();
      return;
    }
    const token = ++this.pendingEdit;
    const folder = this.p.opts.folder,
      path = folder + "/" + d + ".md",
      draft = "daily-folio-inline:" + path + ":" + i;
    const file = this.app.vault.getAbstractFileByPath(path);
    try {
      const base =
        file instanceof TFile ? await this.app.vault.read(file) : null;
      if (
        !this.ready ||
        token !== this.pendingEdit ||
        this.mode ||
        !this.data.includes(d)
      )
        return;
      const initial = base === null ? "" : editable(base, i)?.value || "";
      const saved = this.app.loadLocalStorage(draft);
      this.endEdit();
      this.expanded = "";
      const el = this.canvas.createDiv({ cls: "df-entry df-edit" });
      const head = el.createDiv({ cls: "df-head" });
      head.createEl("b", { text: d + " · " + (i === 2 ? "正文" : labels[i]) });
      head.createDiv({ cls: "df-spacer" });
      const area = el.createEl("textarea", {
        cls: "df-inline",
        placeholder:
          i === 1 && this.p.opts.prompt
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
      this.active = { d, el, area };
      const finish = () => {
        if (this.active?.el === el) {
          this.endEdit();
          this.update();
        }
      };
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
      area.oninput = () =>
        this.app.saveLocalStorage(
          draft,
          area.value === initial ? null : { initial, text: area.value },
        );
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
  update() {
    if (!this.ready) return;
    const { catalog, opts } = this.p;
    if (this.selected === this.lastDay) this.selected = day();
    this.lastDay = day();
    const el = this.contentEl;
    el.dataset.theme = opts.theme;
    el.toggleClass("df-alone", this.compact || opts.focus);
    el.toggleClass("df-insight", this.mode === 3);
    this.dates = Array.from(catalog.paths.keys()).sort().reverse();
    this.written = this.dates.filter((d) => catalog.rows.get(d)?.count);
    const prefix = this.selected.slice(0, 7);
    const oldHeight = this.cal.offsetHeight;
    const oldTop = this.scroll.scrollTop - oldHeight;
    const oldIndex =
      Math.max(0, Math.floor(oldTop / this.size) || 0) *
      (this.mode === 2 ? 2 : 1);
    const oldKey = this.data[oldIndex];
    const fraction = oldTop % this.size;
    this.data = this.q
      ? this.dates.filter((d) =>
          (d + " " + this.text(d)).toLowerCase().includes(this.q.toLowerCase()),
        )
      : this.filter >= 0
        ? this.written.filter(
            (d) =>
              d.startsWith(prefix) && catalog.rows.get(d)?.parts[this.filter],
          )
        : this.mode
          ? this.dates.filter((d) => d.startsWith(prefix))
          : Array.from(new Set([this.selected, day(), ...this.dates]))
              .sort()
              .reverse();

    this.bar();
    this.calendar();
    this.stats();
    this.size =
      this.mode === 1 ? 64 : this.mode === 2 ? 182 : this.compact ? 264 : 246;
    const cols = this.mode === 2 ? 2 : 1;
    this.canvas.style.height =
      Math.max(1, Math.ceil(this.data.length / cols)) * this.size + "px";
    this.slice = "";
    if (this.target) {
      const i = this.data.indexOf(this.target);
      this.scroll.scrollTop =
        i > 0 ? this.cal.offsetHeight + Math.floor(i / cols) * this.size : 0;
      this.target = "";
    } else if (oldKey && oldTop > 0) {
      const i = this.data.indexOf(oldKey);
      if (i >= 0)
        this.scroll.scrollTop =
          this.cal.offsetHeight + Math.floor(i / cols) * this.size + fraction;
    }
    this.paint();
  }
  private paint() {
    if (!this.ready) return;
    if (this.mode || !this.data.includes(this.expanded)) this.expanded = "";
    const index = this.data.indexOf(this.active?.d || this.expanded);
    if (this.active && (this.mode !== 0 || index < 0)) this.endEdit();
    if (this.mode === 3) {
      this.clearCards();
      this.slice = "";
      return;
    }
    const cols = this.mode === 2 ? 2 : 1;
    const extra = this.active ? 156 : this.expanded ? 320 : 0;
    if (this.active) {
      this.active.el.style.top = index * this.size + "px";
      this.active.el.style.height = this.size + extra + "px";
    }
    const n = Math.ceil(this.data.length / cols);
    this.canvas.style.height = Math.max(1, n) * this.size + extra + "px";
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const [start, end] = range(
      top > index * this.size ? top - extra : top,
      this.scroll.clientHeight + extra,
      this.size,
      n,
    );
    const slice = start + ":" + end;
    if (this.slice === slice) return;
    this.slice = slice;
    this.canvas.querySelector(".df-empty")?.remove();
    if (!this.data.length)
      this.canvas.createEl("p", { cls: "df-empty", text: "暂无匹配记录" });
    const keep = new Set<string>();
    for (
      let j = start * cols;
      j < Math.min(end * cols, this.data.length);
      j++
    ) {
      const d = this.data[j];
      if (d === this.active?.d) continue;
      keep.add(d);
      const summary = this.p.catalog.rows.get(d);
      const signature = [
        this.mode,
        this.filter,
        this.p.opts.folder,
        summary?.stamp,
        this.expanded === d,
        this.p.catalog.paths.has(d),
        this.lastDay,
      ].join("/");
      let card = this.cards.get(d);
      if (!card || card.signature !== signature) {
        card?.owner.unload();
        card?.el.remove();
        const el = this.canvas.createDiv({
          cls: "df-entry df-mode" + this.mode,
        });
        const owner = new Component();
        owner.load();
        card = { el, owner, signature };
        this.cards.set(d, card);
        void this.renderDay(d, el, owner).catch(() => {
          el.createEl("small", { text: "预览不可用，请打开原文" });
        });
      }
      card.el.style.top =
        Math.floor(j / cols) * this.size + (j > index ? extra : 0) + "px";
      card.el.toggleClass("df-expanded", this.expanded === d);
      card.el.style.height =
        this.size + (this.expanded === d ? extra : 0) + "px";
      if (cols === 2) card.el.style.left = j % 2 ? "50%" : "0";
    }
    for (const [d, card] of this.cards)
      if (!keep.has(d)) {
        card.el.remove();
        card.owner.unload();
        this.cards.delete(d);
      }
  }
  private async renderDay(d: string, row: HTMLElement, owner: Component) {
    const path = this.p.catalog.paths.get(d);
    const mode = this.mode;
    const open = () =>
      mode ? this.go(d) : path ? void this.original(d) : void this.edit(d, 1);
    const line = row.createDiv({ cls: "df-head" });
    button(line, d + (d === day() ? " · 今天" : ""), open, "", "df-date");
    line.createDiv({ cls: "df-spacer" });
    if (!mode) {
      if (path)
        button(
          line,
          this.expanded === d ? "收起" : "展开全文",
          () => {
            this.expanded = this.expanded === d ? "" : d;
            this.endEdit();
            this.paint();
          },
          this.expanded === d ? "chevrons-up" : "chevrons-down",
        );
      button(line, "那年今日", () => this.history(d), "history");
      if (path) button(line, "在新标签页打开原文", open, "file-text");
    }
    const file = path && this.app.vault.getAbstractFileByPath(path);
    const raw =
      file instanceof TFile ? await this.app.vault.cachedRead(file) : "";
    if (row.parentElement !== this.canvas) return;
    const parts = previewSections(raw);
    if (mode) {
      const md = parts.filter(Boolean).join("\n\n");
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
    if (!path) row.createEl("small", { text: "尚未落笔 · 保存后创建文件" });
    for (let i = 0; i < 3; i++) {
      const text = parts[i];
      if ((this.filter >= 0 && i !== this.filter) || (i === 2 && !text))
        continue;
      const part = row.createDiv({ cls: "df-part" });
      const edit = () => void this.edit(d, i);
      if (i < 2)
        button(part, labels[i], edit, i ? "pencil-line" : "book-open", "label");
      const body = part.createDiv({ cls: "df-body" });
      body.tabIndex = 0;
      body.setAttribute("aria-label", "编辑" + labels[i]);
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
      if (text) void this.markdown(body, text, path || "", owner);
      else body.createEl("small", { text: "点击写入…" });
    }
  }
}
