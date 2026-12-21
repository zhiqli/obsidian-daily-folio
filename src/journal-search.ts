import { Component, MarkdownRenderer, Modal, Notice, TFile } from "obsidian";
import {
  day,
  dateOf,
  journalMatcher,
  label,
  valid,
  type JournalMatch,
} from "./core";
import type DailyFolio from "./main";

type Result = JournalMatch & { date: string; path: string };
const pageSize = 12;

export class JournalSearch extends Modal {
  private query?: HTMLInputElement;
  private owner?: Component;
  private run = 0;

  constructor(
    private plugin: DailyFolio,
    private selected: string,
  ) {
    super(plugin.app);
  }

  focusKeyword() {
    this.query?.focus();
  }

  onClose() {
    this.run++;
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
      this.owner?.unload();
      this.owner = undefined;
      results.empty();
      pages.empty();
    };

    form.onsubmit = (event) => {
      event.preventDefault();
      const run = ++this.run;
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
      resetPage();
      status.textContent = "正在搜索日记…";
      void search(run, keyword, section, start, end).catch(() => {
        if (run === this.run) status.textContent = "搜索失败，请重试。";
      });
    };

    const search = async (
      run: number,
      keyword: string,
      section: string,
      start: string,
      end: string,
    ) => {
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
      let unavailable = 0;
      for (let i = 0; i < dates.length && run === this.run; i += 16) {
        const batch = await Promise.all(
          dates.slice(i, i + 16).map(async (date) => {
            const path = catalog.paths.get(date);
            if (!path) return [];
            const file = this.app.vault.getAbstractFileByPath(path);
            if (!(file instanceof TFile)) return [];
            try {
              const raw = await this.app.vault.cachedRead(file);
              return run === this.run && catalog.paths.get(date) === path
                ? match(raw, date).map((hit) => ({ ...hit, date, path }))
                : [];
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
      const count = new Set(found.map(({ date }) => date)).size;
      status.textContent =
        (count ? `${count} 天 · ${found.length} 条结果` : "暂无匹配记录") +
        (unavailable ? `（${unavailable} 篇暂时无法读取）` : "");
      if (found.length) renderPage(found, 0);
    };

    const renderPage = (found: Result[], page: number) => {
      resetPage();
      const owner = (this.owner = new Component());
      owner.load();
      let date = "";
      let article: HTMLElement = results;
      for (const hit of found.slice(page * pageSize, (page + 1) * pageSize)) {
        if (hit.date !== date) {
          date = hit.date;
          article = results.createEl("article", { cls: "df-search-day" });
          const header = article.createDiv({ cls: "df-search-day-header" });
          header.createEl("h3", { text: date });
          header.createEl("button", {
            type: "button",
            text: "打开原文",
          }).onclick = () => {
            const file = this.app.vault.getAbstractFileByPath(hit.path);
            if (!(file instanceof TFile)) {
              new Notice("找不到原文，请重新搜索");
              return;
            }
            this.close();
            void this.app.workspace.getLeaf("tab").openFile(file);
          };
        }
        const entry = article.createDiv({ cls: "df-search-hit" });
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
      if (total < 2) return;
      const move = (target: number) => {
        renderPage(found, target);
        results.tabIndex = -1;
        results.focus();
        results.scrollIntoView({ block: "start" });
      };
      const back = pages.createEl("button", { type: "button", text: "上一页" });
      back.disabled = page === 0;
      back.onclick = () => move(page - 1);
      pages.createSpan({ text: `${page + 1} / ${total}` });
      const next = pages.createEl("button", { type: "button", text: "下一页" });
      next.disabled = page + 1 === total;
      next.onclick = () => move(page + 1);
    };
  }
}
