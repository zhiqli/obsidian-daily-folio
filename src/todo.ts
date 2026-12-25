import { TemplateFailure } from "./static-template";
import { diagnostic } from "./template-picker";
import { App, Modal, setIcon } from "obsidian";
import { label } from "./core";
import { taskDates, taskLine } from "./task-line";

type TasksApi = {
  createTaskLineModal?(): Promise<string>;
  executeToggleTaskDoneCommand?(line: string, path: string): string;
};

export function tasksApi(app: App) {
  const host = app as App & {
    plugins?: { plugins?: Record<string, { apiV1?: TasksApi }> };
  };
  return host.plugins?.plugins?.["obsidian-tasks-plugin"]?.apiV1;
}

type Composer = {
  date: string;
  theme: string;
  sections: string[];
  write: (section: number, line: string) => Promise<void>;
};

export function openTodoComposer(
  app: App,
  { date, theme, sections, write }: Composer,
) {
  const modal = new Modal(app);
  modal.setTitle("添加待办");
  let closed = false,
    saving = false,
    nativeRun = 0;
  modal.onClose = () => {
    closed = true;
  };
  const panel = modal.contentEl;
  panel.addClass("df");
  panel.addClass("df-composer");
  panel.dataset.theme = theme;
  const form = panel.createEl("form");
  const fields: Record<string, HTMLInputElement | HTMLSelectElement> = {};
  const field = (parent: HTMLElement, title: string) =>
    parent.createEl("label", { cls: "df-compose-field", text: title });
  const input = (
    parent: HTMLElement,
    key: string,
    title: string,
    type = "text",
    placeholder = "",
  ) => {
    const label = field(parent, title);
    if (type === "date") label.addClass("df-compose-date");
    const element = label.createEl("input", { type, attr: { placeholder } });
    fields[key] = element;
    return element;
  };
  const choose = (
    parent: HTMLElement,
    key: string,
    title: string,
    options: [string, string][],
  ) => {
    const select = field(parent, title).createEl("select");
    for (const [value, text] of options)
      select.createEl("option", { text }).value = value;
    fields[key] = select;
    return select;
  };
  const hero = form.createDiv({ cls: "df-compose-hero" });
  const destination = hero.createDiv({ cls: "df-compose-destination" });
  setIcon(destination.createSpan(), "calendar-check");
  destination.createSpan({ text: date });
  const title = input(hero, "title", "待办内容", "text", "要做什么？");
  title.addClass("df-search");
  const basics = form.createDiv({ cls: "df-compose-grid" });
  const section = choose(
    basics,
    "section",
    "写入栏目",
    sections.length
      ? sections.map((name, index) => [String(index), label(name)])
      : [["0", "正文"]],
  );
  section.value = String(Math.max(0, sections.length - 1));
  const status = choose(basics, "status", "状态", [
    [" ", "待办"],
    ["/", "进行中"],
    ["x", "已完成"],
    ["-", "已取消"],
    ["custom", "自定义"],
  ]);
  choose(basics, "priority", "优先级", [
    ["", "普通"],
    ["highest", "🔺 最高"],
    ["high", "⏫ 高"],
    ["medium", "🔼 中"],
    ["low", "🔽 低"],
    ["lowest", "⏬ 最低"],
  ]);
  const [due, dueLabel] = taskDates[0];
  input(basics, due, dueLabel, "date");
  const marker = input(basics, "marker", "状态字符", "text", "例如 >");
  marker.setAttribute("maxlength", "1");
  marker.parentElement!.hidden = true;

  const more = form.createEl("details", { cls: "df-compose-more" });
  more.createEl("summary", { text: "更多设置" });
  const optional = more.createDiv({ cls: "df-compose-grid" });
  for (const [key, label] of taskDates.slice(1))
    input(optional, key, label, "date");
  input(optional, "repeat", "重复规则", "text", "every week on Monday");
  input(optional, "tags", "标签", "text", "#工作 #阅读");
  input(optional, "id", "任务 ID", "text", "例如 plan01");
  input(optional, "depends", "依赖任务 ID", "text", "多个 ID 用逗号分隔");
  choose(optional, "onCompletion", "完成后", [
    ["", "默认"],
    ["keep", "保留"],
    ["delete", "删除已完成项"],
  ]);
  choose(optional, "format", "属性格式", [
    ["emoji", "Tasks Emoji"],
    ["dataview", "Dataview"],
  ]);

  const footer = form.createDiv({ cls: "df-compose-footer" });
  const message = footer.createEl("p", {
    cls: "df-compose-error",
    attr: { role: "status" },
  });
  const buttons = footer.createDiv({ cls: "df-compose-actions" });
  const native = tasksApi(app);
  const advanced =
    native?.createTaskLineModal &&
    buttons.createEl("button", { type: "button", text: "用 Tasks 新建" });
  const save = buttons.createEl("button", {
    type: "submit",
    cls: "mod-cta",
    text: "添加到今天",
    attr: { "aria-label": "添加到今天" },
  });
  const store = async (line: string) => {
    if (saving || closed) return;
    saving = save.disabled = true;
    if (advanced) advanced.disabled = true;
    message.textContent = "";
    try {
      await write(Number(section.value), line);
      modal.close();
    } catch (error) {
      if (error instanceof TemplateFailure)
        diagnostic(message, error.path, error);
      else
        message.textContent =
          error instanceof Error ? error.message : String(error);
    } finally {
      saving = save.disabled = false;
      if (advanced) advanced.disabled = false;
    }
  };
  if (advanced)
    advanced.onclick = async () => {
      const run = ++nativeRun;
      try {
        const line = await native.createTaskLineModal!();
        if (!closed && run === nativeRun && line.trim()) await store(line);
      } catch (error) {
        if (!closed) message.textContent = String(error);
      }
    };
  status.onchange = () => {
    marker.parentElement!.hidden = status.value !== "custom";
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      void store(
        taskLine(
          Object.fromEntries(
            Object.entries(fields).map(([key, control]) => [
              key,
              control.value,
            ]),
          ),
        ),
      );
    } catch (error) {
      message.textContent =
        error instanceof Error ? error.message : String(error);
      if (!title.value.trim()) title.focus();
    }
  };
  modal.open();
  title.focus();
  return modal;
}
