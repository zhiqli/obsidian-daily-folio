import {
  ItemView,
  WorkspaceLeaf,
  setIcon,
  Menu,
  TFile,
  Modal,
  Notice,
} from "obsidian";
import type DailyFolio from "./main";
import { day, dateOf, shift, pad, valid, range } from "./core";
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
    button(t, "记一笔", () => this.p.compose(day(), 1), "plus", "active label");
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
    const prev = this.earlier(this.selected);
    const memory = button(
      a,
      "历史上的今天",
      () => this.history(this.selected),
      "",
      "df-memory",
    );
    const src = prev[0] && rows.get(prev[0])?.photo;
    if (src) {
      const file = this.app.metadataCache.getFirstLinkpathDest(
        src,
        paths.get(prev[0])!,
      );
      if (file) {
        memory.addClass("df-photo");
        memory.createEl("img", {
          attr: {
            src: this.app.vault.getResourcePath(file),
            loading: "lazy",
            alt: "",
          },
        });
      }
    }
    memory.createEl("strong", { text: prev[0] || "那年今日" });
    memory.createEl("span", {
      text: prev.length
        ? this.text(prev[0]) || "打开原文"
        : "这一天还没有往年记录",
    });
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
  history(d: string) {
    const m = new Modal(this.app);
    m.setTitle("历史上的今天 · " + d.slice(5));
    const matches = this.earlier(d);
    if (!matches.length)
      m.contentEl.createEl("p", { text: "这一天还没有往年记录" });
    for (const k of matches) {
      button(m.contentEl, k, () => {
        m.close();
        this.go(k);
      });
      m.contentEl.createEl("p", { text: this.text(k) });
    }
    m.open();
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
      this.mode === 1 ? 64 : this.mode === 2 ? 182 : this.compact ? 206 : 184;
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
    if (!this.ready || this.mode === 3) return;
    const top = this.scroll.scrollTop - this.cal.offsetHeight;
    const cols = this.mode === 2 ? 2 : 1;
    const [start, end] = range(
      top,
      this.scroll.clientHeight,
      this.size,
      Math.ceil(this.data.length / cols),
    );

    const slice = start + ":" + end;
    if (this.slice === slice) return;
    this.slice = slice;
    this.canvas.empty();
    if (!this.data.length) this.canvas.createEl("p", { text: "暂无匹配记录" });
    for (
      let j = start * cols;
      j < Math.min(end * cols, this.data.length);
      j++
    ) {
      const d = this.data[j],
        summary = this.p.catalog.rows.get(d),
        exists = this.p.catalog.paths.has(d);
      const row = this.canvas.createDiv({
        cls: "df-entry df-mode" + this.mode,
      });
      row.style.top = Math.floor(j / cols) * this.size + "px";
      row.style.height = this.size + "px";
      if (cols === 2) row.style.left = j % 2 ? "50%" : "0";
      const open = () => {
        if (this.mode) this.go(d);
        else if (exists) void this.original(d);
        else this.p.compose(d, 1);
      };
      const line = row.createDiv({ cls: "df-head" });
      button(line, d + (d === day() ? " · 今天" : ""), open, "", "df-date");
      line.createDiv({ cls: "df-spacer" });
      if (!this.mode) {
        button(line, "那年今日", () => this.history(d), "history");
        if (exists) button(line, "打开原文编辑", open, "pencil");
      }
      if (this.mode === 2 && summary?.photo) {
        const photo = this.app.metadataCache.getFirstLinkpathDest(
          summary.photo,
          this.p.catalog.paths.get(d)!,
        );
        if (photo)
          row.createEl("img", {
            attr: {
              src: this.app.vault.getResourcePath(photo),
              loading: "lazy",
              alt: "",
            },
          });
      }
      if (this.mode) {
        button(row, this.text(d) || "查看日记", open, "", "df-preview");
        continue;
      }
      if (!summary?.count) {
        const quick = row.createDiv({ cls: "df-quick" });
        for (let i = 0; i < 2; i++)
          button(
            quick,
            labels[i],
            () => this.p.compose(d, i),
            i ? "pencil-line" : "book-open",
            "label",
          );
        row.createEl("small", {
          text: exists ? "打开原文查看完整内容" : "尚未落笔 · 保存后创建文件",
        });
        continue;
      }
      for (let i = 0; i < 3; i++) {
        const text = summary?.parts[i];
        if ((this.filter >= 0 && i !== this.filter) || (i === 2 && !text))
          continue;
        const part = row.createDiv({ cls: "df-part" });
        if (i < 2)
          button(
            part,
            labels[i],
            () => this.p.compose(d, i),
            i ? "pencil-line" : "book-open",
            "label",
          );
        if (text) button(part, text, open, "", "df-preview");
        else if (i < 2) button(part, "＋", () => this.p.compose(d, i));
      }
    }
  }
}
