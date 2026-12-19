export const pad = (n: number) => String(n).padStart(2, "0");
export function day(t = new Date()) {
  return [t.getFullYear(), pad(t.getMonth() + 1), pad(t.getDate())].join("-");
}
export const dateOf = (d: string) => new Date(d + "T12:00:00");
export const valid = (d: string) =>
  /^\d{4}-\d\d-\d\d$/.test(d) && day(dateOf(d)) === d;
export function shift(d: string, by: number) {
  const t = dateOf(d);
  t.setDate(t.getDate() + by);
  return day(t);
}
export function key(path: string, folder: string) {
  const d = path.slice(folder.length + 1, -3);
  return path === folder + "/" + d + ".md" && valid(d) ? d : "";
}
export function checkFolder(f: string) {
  return (
    f.length > 0 &&
    f
      .split("/")
      .every(
        (x) =>
          x.trim() === x &&
          !!x &&
          !x.startsWith(".") &&
          !/[\\:*?"<>|\x00-\x1f]/.test(x),
      )
  );
}
export const titles = ["每日读了听了看了", "每日碎碎念"];
export const headings = ["## 📖 [[每日读了听了看了]]", "## 📝 [[每日碎碎念]]"];
export const builtin = [
  "---",
  "type: 日记",
  "date: {{date}}",
  "weather:",
  "---",
  "",
  headings[0],
  "",
  "",
  headings[1],
  "",
].join("\n");
export function template(raw: string, d: string) {
  if (
    !valid(d) ||
    !raw.trim() ||
    raw.includes("<%") ||
    raw.replaceAll("{{date}}", "").includes("{{")
  )
    throw Error("仅支持静态 Markdown 和 {{date}}。请使用内置模板或移除脚本。");
  return raw.replaceAll("{{date}}", d);
}
type Line = {
  text: string;
  index: number;
  end: number;
  section: number;
  heading: boolean;
};
function scan(raw: string) {
  const lines: Line[] = [];
  let yaml = false,
    fence = "",
    section = -1;
  for (const m of raw.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const text = m[0].trim(),
      index = m.index!;
    if (!index && text === "---") {
      yaml = true;
      continue;
    }
    if (yaml) {
      if (text === "---" || text === "...") yaml = false;
      continue;
    }
    if (fence) {
      if (
        text.length >= fence.length &&
        text.split("").every((c) => c === fence[0])
      )
        fence = "";
      continue;
    }
    const block = text.match(/^(`{3,}|~{3,})/);
    if (block) {
      fence = block[1];
      continue;
    }
    const heading = /^#{1,2}\s/.test(m[0]);
    if (heading)
      section = titles.findIndex(
        (t) =>
          text
            .replace(/^##\s+(?:📖|📝)?\s*/, "")
            .replace(/^\[\[(.*)\]\]$/, "$1") === t,
      );
    lines.push({ text, index, end: index + m[0].length, section, heading });
  }
  return { lines, unsafe: !!(yaml || fence) };
}
export function append(raw: string, section: number, input: string) {
  if (!input.trim() || !headings[section]) throw Error("请输入内容");
  const { lines, unsafe } = scan(raw);
  const targets = lines.filter((l) => l.heading && l.section === section);
  if (unsafe || targets.length > 1)
    throw Error("标题重复或代码块未闭合，请打开原文编辑");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const stop = targets.length
    ? lines.find((l) => l.heading && l.index > targets[0].index)?.index
    : undefined;
  const before = raw.slice(0, stop ?? raw.length);
  return (
    before +
    (before && !before.endsWith("\n") ? nl : "") +
    (!targets.length ? nl + headings[section] + nl : "") +
    nl +
    input.trim().replace(/\r?\n/g, nl) +
    nl +
    nl +
    raw.slice(stop ?? raw.length)
  );
}
export function summarize(raw: string) {
  const parts = ["", "", ""];
  let count = 0,
    photo = "";
  for (const { text, heading, section } of scan(raw).lines) {
    if (
      !text ||
      text === "---" ||
      (heading && (section >= 0 || text.includes("历史上的今天"))) ||
      /^>\s*\[!warning\].*情绪稳定/.test(text) ||
      /^今天是.*dateformat.*那年今日/.test(text)
    )
      continue;
    photo ||=
      text.match(
        /!\[\[([^|\]]+\.(?:png|jpe?g|webp|gif))(?:\|[^\]]*)?\]\]/i,
      )?.[1] || "";
    const s = text
      .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2")
      .replace(/^#+\s*/, "");
    const i = section < 0 ? 2 : section;
    if (parts[i].length < 240)
      parts[i] = (parts[i] + " " + s).trim().slice(0, 240);
    count += s.replace(/\s/g, "").length;
  }
  return { parts, count, photo };
}
export type Summary = ReturnType<typeof summarize>;
export function range(top: number, height: number, size: number, n: number) {
  return [
    Math.max(0, Math.floor(top / size) - 3),
    Math.min(n, Math.ceil((Math.max(0, top) + height) / size) + 3),
  ];
}

// Only the selected slice is replaced. Preserve the template and surrounding bytes.
export function editable(raw: string, i: number) {
  const { lines, unsafe } = scan(raw);
  if (unsafe) throw Error("模板或代码块未闭合，请打开原文编辑");
  const headers = lines.filter((l) => l.heading);
  const hits = headers.filter((l) => l.section === i);
  if (i < 2 && hits.length > 1) throw Error("存在重复栏目，请打开原文编辑");
  if (i < 2 && !hits.length) return null;
  let start = i === 2 ? metadataEnd(raw) : hits[0].end;
  const limit =
    i === 2
      ? raw.length
      : (headers.find((h) => h.index >= start)?.index ?? raw.length);
  const part = raw.slice(start, limit);
  const leading =
    part.match(
      /^(?:[ \t]*\r?\n)*(?:>\s*\[!warning\][^\n]*情绪稳定[^\n]*\n)?(?:[ \t]*\r?\n)*/,
    )?.[0] || "";
  start += leading.length;
  const value = raw.slice(start, limit).replace(/(?:\r?\n)+$/, "");
  return {
    start,
    end: start + value.length,
    value: value.replace(/\r\n/g, "\n"),
  };
}
export function replacePart(raw: string, i: number, text: string) {
  const slot = editable(raw, i);
  if (!slot) return append(raw, i, text);
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const before = raw.slice(0, slot.start),
    after = raw.slice(slot.end);
  return (
    before +
    (before && !before.endsWith("\n") ? nl : "") +
    text.replace(/\r?\n/g, nl) +
    (after && !after.startsWith(nl) ? nl + nl : "") +
    after
  );
}
function metadataEnd(raw: string) {
  const meta = raw.match(
    /^---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m,
  );
  return meta?.index === 0 ? meta[0].length : 0;
}
export function readable(raw: string) {
  return raw
    .slice(metadataEnd(raw))
    .replace(/^---[ \t]*\r?\n/, "")
    .replace(
      /^[ \t]*(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\s*\1[ \t]*\r?$/gim,
      "",
    )
    .replace(/^今天是.*dateformat.*那年今日.*$/gm, "")
    .replace(/^##\s*(?:📸\s*)?历史上的今天\s*$/gm, "")
    .replace(/^>\s*\[!warning\].*情绪稳定.*$/gm, "")
    .trim();
}
export function previewSections(raw: string) {
  const heads = scan(raw).lines.filter((l) => l.heading);
  const parts = ["", "", ""];
  let offset = 0,
    i = 2;
  for (const h of heads) {
    parts[i] += raw.slice(offset, h.index);
    i = h.section < 0 ? 2 : h.section;
    offset = i === 2 ? h.index : h.end;
  }
  parts[i] += raw.slice(offset);
  return parts.map(readable);
}
