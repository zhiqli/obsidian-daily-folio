import { valid, type Todo } from "./core";

export function deadline(text: string, today: string) {
  const match =
    /(?:📅\uFE0F?\s*(\d{4}-\d\d-\d\d)(?!\d)|\[\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\]|\(\s*due\s*::\s*(\d{4}-\d\d-\d\d)\s*\))/i.exec(
      text,
    );
  const due = match && (match[1] || match[2] || match[3]);
  if (!due || !valid(due)) return { title: text, due: "", late: 0 };
  return {
    title: text.replace(match[0], "").trim() || "待办",
    due,
    late: Math.max(0, (Date.parse(today) - Date.parse(due)) / 86400000),
  };
}

export function pendingTasks(
  dates: string[],
  rows: Map<string, { todos: Todo[] }>,
  today: string,
  firstDay: string,
) {
  const list = [];
  for (const d of dates) {
    if (d > today) continue;
    if (d < firstDay) break;
    for (const task of rows.get(d)?.todos || [])
      list.push({ d, task, ...deadline(task.text, today) });
  }
  return list.sort((a, b) => b.late - a.late);
}
