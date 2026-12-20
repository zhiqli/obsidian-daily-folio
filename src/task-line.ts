import { valid } from "./core";

export const priorities = {
  highest: "🔺",
  high: "⏫",
  medium: "🔼",
  low: "🔽",
  lowest: "⏬",
};

export const taskDates = [
  ["due", "截止日期", "📅"],
  ["start", "开始日期", "🛫"],
  ["scheduled", "计划日期", "⏳"],
  ["created", "创建日期", "➕"],
  ["completion", "完成日期", "✅"],
  ["cancelled", "取消日期", "❌"],
] as const;

export function taskLine(fields: Record<string, string>) {
  const title = fields.title?.trim();
  if (!title || /[\r\n]/.test(title)) throw Error("请填写一行待办内容");
  const status =
    fields.status === "custom" ? fields.marker : fields.status || " ";
  if (!status || status.length !== 1 || /[\r\n\[\]]/.test(status))
    throw Error("请填写一个有效的自定义状态字符");
  const tags = fields.tags?.split(/[\s,，]+/).filter(Boolean) ?? [];
  const parts = [
    "- [" + status + "] " + title,
    ...new Set(tags.map((tag) => (tag.startsWith("#") ? tag : "#" + tag))),
  ];
  const field = (key: string, emoji: string, value?: string) => {
    if (value?.trim())
      parts.push(
        fields.format === "dataview"
          ? `[${key}:: ${value.trim()}]`
          : `${emoji} ${value.trim()}`,
      );
  };
  const priority = fields.priority as keyof typeof priorities;
  if (Object.prototype.hasOwnProperty.call(priorities, priority))
    parts.push(
      fields.format === "dataview"
        ? `[priority:: ${priority}]`
        : priorities[priority],
    );
  for (const [key, label, emoji] of taskDates) {
    const date = fields[key];
    if (date && !valid(date)) throw Error("请检查" + label);
    field(key, emoji, date);
  }
  field("repeat", "🔁", fields.repeat);
  field("onCompletion", "🏁", fields.onCompletion);
  const id = fields.id?.trim();
  const depends = fields.depends?.split(/[\s,，]+/).filter(Boolean) ?? [];
  if ([id, ...depends].some((value) => value && /[\s,[\]()]/.test(value)))
    throw Error("任务 ID 不能含空格、逗号或括号");
  if (id && depends.includes(id)) throw Error("待办不能依赖自己");
  field("id", "🆔", id);
  field("dependsOn", "⛔", [...new Set(depends)].join(","));
  return parts.join(" ");
}
