import { Modal } from "obsidian";
import {
  diagnostic,
  storageFailure,
  confirmClear,
  pickTemplate,
  readTemplate,
} from "./template-picker";
import { day } from "./core";
import {
  JournalSource,
  defaultDateFormat,
  officialDailyNotes,
} from "./journal-source";
import type DailyFolio from "./main";

export function openSourcePreview(
  plugin: DailyFolio,
  detect: boolean,
  onApply?: () => void,
) {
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
  const templatePath = input(
    "模板文件",
    opts.template,
    "留空仅使用已配置的栏目",
  );

  let enabled = opts.staticTemplate;
  const actions = panel.createDiv({ cls: "df-source-actions" });
  actions.createEl("button", { text: "选择模板" }).onclick = () =>
    pickTemplate(plugin, (path, mode) => {
      enabled = mode;
      templatePath.value = path;
      void preview();
    });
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
  let selection:
    | { source: JournalSource; templatePath: string; enabled: boolean }
    | undefined;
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
        : opts.sections.length
          ? "模板 · 使用已配置的栏目"
          : "模板 · 仅正文";
      let status = templateInfo.textContent;
      if (path) {
        if (!/\.md$/i.test(path) && !app.vault.getAbstractFileByPath(path))
          path += ".md";
        try {
          await readTemplate(plugin, path, day(), false, enabled);
        } catch (error) {
          if (closed || revision !== id) return;
          const e = error instanceof Error ? error : Error("检查失败");
          e.message = "模板不可直接使用。" + e.message;
          diagnostic(templateInfo, path, e, () => {
            enabled = true;
            void preview();
          });
          return;
        }
        status =
          "模板 · " + (enabled ? "静态兼容模式" : "可直接使用") + " · " + path;
      }
      if (closed || revision !== id) return;
      templateInfo.textContent = status;
      selection = { source, templatePath: path, enabled };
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
      enabled = false;
      templatePath.value = options.template;
    }
    await preview();
    if (!options && !closed && revision === id + 1)
      detectionInfo.textContent = "未读取到官方 Daily Notes 设置，可手动填写。";
  };
  folder.oninput = format.oninput = () => void preview();
  templatePath.oninput = () => {
    enabled = false;
    void preview();
  };
  read.onclick = () => void readSettings();
  builtin.onclick = () => {
    enabled = false;
    templatePath.value = "";
    void preview();
  };
  apply.onclick = () => {
    if (!selection) return;
    const current = selection;
    const commit = () => {
      if (closed || current !== selection) return;
      if (
        !plugin.saveTemplate(
          current.templatePath,
          current.enabled,
          current.source,
        )
      ) {
        diagnostic(templateInfo, current.templatePath, Error(storageFailure));
        apply.disabled = false;
        return;
      }
      onApply?.();
      modal.close();
    };
    if (!current.templatePath && opts.template) confirmClear(app, commit);
    else if (current.templatePath) {
      apply.disabled = true;
      void readTemplate(
        plugin,
        current.templatePath,
        day(),
        false,
        current.enabled,
      ).then(commit, (error: Error) => {
        if (current === selection) {
          diagnostic(templateInfo, current.templatePath, error, () => {
            enabled = true;
            void preview();
          });
          selection = undefined;
        }
      });
    } else commit();
  };
  modal.open();
  if (detect) void readSettings();
  else void preview();
  return modal;
}
