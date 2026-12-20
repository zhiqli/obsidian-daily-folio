import { Modal, TFile } from "obsidian";
import { day, template } from "./core";
import {
  JournalSource,
  defaultDateFormat,
  officialDailyNotes,
} from "./journal-source";
import type DailyFolio from "./main";

export function openSourcePreview(plugin: DailyFolio, detect: boolean) {
  const { app, opts } = plugin;
  const modal = new Modal(app);
  modal.setTitle("日记来源");
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-source-preview");
  panel.dataset.theme = opts.theme;
  const input = (name: string, value: string, placeholder: string) =>
    panel
      .createEl("label", { cls: "df-source-field", text: name })
      .createEl("input", { type: "text", value, attr: { placeholder } });
  const folder = input("日记目录", opts.folder, "留空表示库根目录");
  const format = input("日期格式", opts.dateFormat, "YYYY/YYYY-MM-DD");
  const templatePath = input("模板文件", opts.template, "留空使用内置模板");

  const actions = panel.createDiv({ cls: "df-source-actions" });
  const read = actions.createEl("button", {
    text: "读取官方 Daily Notes 设置",
  });
  const builtin = actions.createEl("button", { text: "使用内置模板" });
  const details = panel.createDiv({ cls: "df-source-details" });
  const summary = details.createEl("p", { attr: { role: "status" } });
  const detectionInfo = details.createEl("p");
  const samples = details.createEl("ul");
  const templateInfo = details.createEl("p");
  const apply = panel.createEl("button", { cls: "mod-cta", text: "应用来源" });
  let closed = false;
  let revision = 0;
  let selection: { source: JournalSource; templatePath: string } | undefined;
  modal.onClose = () => {
    closed = true;
  };

  const preview = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = undefined;
    samples.empty();
    templateInfo.textContent = "";
    try {
      const source = new JournalSource(
        folder.value.trim(),
        format.value.trim() || defaultDateFormat,
      );
      const matches = app.vault
        .getMarkdownFiles()
        .flatMap((file) => {
          const date = source.key(file.path);
          return date ? [{ date, path: file.path }] : [];
        })
        .sort((a, b) => a.date.localeCompare(b.date));
      summary.textContent = matches.length
        ? `匹配 ${matches.length.toLocaleString()} 篇 · ${matches[0].date} 至 ${matches[matches.length - 1].date}`
        : "此目录和日期格式暂未匹配到日记";
      for (const { path } of matches.slice(-3).reverse())
        samples.createEl("li", { text: path });
      if (!matches.length)
        samples.createEl("li", {
          text: "今天的文件路径 · " + source.path(day()),
        });
      let path = templatePath.value.trim();
      templateInfo.textContent = path
        ? "正在检查模板…"
        : "模板 · 使用拾日内置模板";
      let status = templateInfo.textContent;
      if (path) {
        const file =
          app.vault.getAbstractFileByPath(path) ||
          app.vault.getAbstractFileByPath(path + ".md");
        if (!(file instanceof TFile) || file.extension !== "md")
          throw Error("找不到模板文件。请检查路径或使用内置模板。");
        try {
          template(await app.vault.cachedRead(file), day());
        } catch {
          throw Error(
            "模板不可直接使用。拾日支持静态 Markdown 和 {{date}}，可改用内置模板。",
          );
        }
        path = file.path;
        status = "模板 · 可直接使用 · " + path;
      }
      if (closed || revision !== id) return;
      templateInfo.textContent = status;
      selection = { source, templatePath: path };
      if (
        plugin.managed &&
        (source.folder !== opts.folder || source.format !== opts.dateFormat)
      )
        templateInfo.createEl("small", {
          text: " · 切换日记来源后需重新启用拾日 Git 同步",
        });
      apply.disabled = false;
    } catch (error) {
      if (closed || revision !== id) return;
      const message = error instanceof Error ? error.message : String(error);
      if (!samples.childElementCount) summary.textContent = message;
      else templateInfo.textContent = message;
    }
  };
  const readSettings = async () => {
    const id = ++revision;
    apply.disabled = true;
    selection = undefined;
    summary.textContent = "正在读取官方 Daily Notes 设置…";
    detectionInfo.textContent = "";
    const options = await officialDailyNotes(app);
    if (closed || revision !== id) return;
    if (options) {
      folder.value = options.folder;
      format.value = options.format;
      templatePath.value = options.template;
    }
    await preview();
    if (!options && !closed && revision === id + 1)
      detectionInfo.textContent = "未读取到官方 Daily Notes 设置，可手动填写。";
  };
  folder.oninput = format.oninput = templatePath.oninput = () => void preview();
  read.onclick = () => void readSettings();
  builtin.onclick = () => {
    templatePath.value = "";
    void preview();
  };
  apply.onclick = () => {
    if (!selection) return;
    plugin.applySource(selection.source, selection.templatePath);
    modal.close();
  };
  modal.open();
  if (detect) void readSettings();
  else void preview();
  return modal;
}
