import { App, moment as obsidianMoment } from "obsidian";
import type momentFactory from "moment";
import { checkFolder, day, valid } from "./core";

// Use the callable Moment type even when namespace imports are not callable.
const moment = obsidianMoment as unknown as typeof momentFactory;
export const defaultDateFormat = "YYYY-MM-DD";

export class JournalSource {
  constructor(
    readonly folder: string,
    readonly format: string,
  ) {
    if (folder && !checkFolder(folder)) throw Error("请输入有效的库内相对目录");
    if (!format || format.length > 150) throw Error("请输入有效的日期格式");
    for (const date of ["2024-02-29", "2025-01-03", "2026-12-31"]) {
      if (this.key(this.path(date)) !== date)
        throw Error("日期格式必须能唯一识别年、月、日，例如 YYYY/YYYY-MM-DD");
    }
  }

  path(date: string) {
    if (!valid(date)) throw Error("日记日期无效");
    const name =
      this.format === defaultDateFormat
        ? date
        : moment(date, defaultDateFormat, "en", true)
            .locale(moment.locale())
            .format(this.format);
    if (!checkFolder(name) || name.toLowerCase().endsWith(".md"))
      throw Error("日期格式生成了无效路径，请省略 .md 后缀");
    return (this.folder ? this.folder + "/" : "") + name + ".md";
  }

  key(path: string) {
    const prefix = this.folder ? this.folder + "/" : "";
    if (!path.startsWith(prefix) || !path.endsWith(".md")) return "";
    const name = path.slice(prefix.length, -3);
    if (this.format === defaultDateFormat) return valid(name) ? name : "";
    const parsed = moment(name, this.format, true);
    if (!parsed.isValid() || parsed.format(this.format) !== name) return "";
    const date = day(parsed.toDate());
    return valid(date) ? date : "";
  }
}

export async function officialDailyNotes(app: App) {
  const { adapter, configDir } = app.vault;
  try {
    const raw = await adapter.read(configDir + "/daily-notes.json");
    const options = JSON.parse(raw) as Record<string, unknown> | null;
    if (!options || typeof options !== "object" || Array.isArray(options))
      return null;
    const path = (value: unknown) =>
      typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
    return {
      folder: path(options.folder),
      format:
        typeof options.format === "string"
          ? options.format.trim() || defaultDateFormat
          : defaultDateFormat,
      template: path(options.template),
    };
  } catch {
    try {
      const enabled: unknown = JSON.parse(
        await adapter.read(configDir + "/core-plugins.json"),
      );
      if (
        Array.isArray(enabled)
          ? enabled.includes("daily-notes")
          : enabled &&
            typeof enabled === "object" &&
            "daily-notes" in enabled &&
            enabled["daily-notes"] === true
      )
        return { folder: "", format: defaultDateFormat, template: "" };
    } catch {
      // A vault without a Daily Notes configuration can be set up manually.
    }
    return null;
  }
}
