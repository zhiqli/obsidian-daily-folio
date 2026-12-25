import { coverOf, metadata } from "./covers";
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
export function weekStart(d: string) {
  return shift(d, -((dateOf(d).getDay() + 6) % 7));
}

export function historyDates(date: string, dates: string[], around = false) {
  if (!around)
    return dates.filter((d) => d < date && d.slice(4) === date.slice(4));
  const available = new Set(dates);
  const year = Number(date.slice(0, 4));
  const anchors = new Set(
    dates.flatMap((d) => {
      const y = Number(d.slice(0, 4));
      return [y - 1, y, y + 1];
    }),
  );
  const found = new Set<string>();
  for (const y of anchors) {
    if (y >= year) continue;
    const anniversary = y + date.slice(4);
    const center = valid(anniversary) ? anniversary : y + "-02-28";
    for (let offset = -3; offset <= 3; offset++) {
      const d = shift(center, offset);
      if (d < date && available.has(d)) found.add(d);
    }
  }
  return [...found].sort().reverse();
}

// Keep the chart still while navigating within its twenty visible weeks.
export function heatWindow(today: string, selected: string) {
  const end = shift(weekStart(today), 6);
  const start = shift(end, -139);
  const first =
    selected < start || selected > end
      ? shift(weekStart(selected), -133)
      : start;
  return Array.from({ length: 140 }, (_, i) => shift(first, i));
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
          !/[\\:*?"<>|]/.test(x) &&
          !Array.from(x).some((c) => c.charCodeAt(0) < 32),
      )
  );
}
const defaults: string[] = [];
export function label(s: string) {
  return s
    .trim()
    .replace(/^##\s+/, "")
    .replace(/^(?:\p{Extended_Pictographic}\uFE0F?\s*)+/u, "")
    .replace(/^\[\[([^|\]]+)(?:\|[^\]]+)?\]\]$/, "$1")
    .trim();
}
export function sectionsOf(input: string) {
  const list = input
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/^##\s+/, ""))
    .filter(Boolean);
  const names = list.map(label);
  if (
    names.some((s) => !s || /^#|^历史上的今天$|<%|\{\{/.test(s)) ||
    new Set(names).size !== list.length
  )
    throw Error("请填写不重复的二级标题，每行一个，不含脚本或历史上的今天");
  return list;
}
export type SectionAlias = [section: string, alias: string];

export function aliasesOf(input: string, names: string[]): SectionAlias[] {
  const current = new Set(names.map(label));
  const used = new Set(current);
  const aliases: SectionAlias[] = [];
  for (const line of input.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const split = Array.from(line.matchAll(/=/g)).find(({ index }) =>
      current.has(label(line.slice(0, index))),
    )?.index;
    if (split === undefined)
      throw Error("请按「当前栏目 = 旧标题」填写，每行一条");
    const section = label(line.slice(0, split));
    const alias = line.slice(split + 1).trim();
    const old = label(alias);
    if (!old) throw Error("请按「当前栏目 = 旧标题」填写，每行一条");
    if (used.has(old) || old === "历史上的今天")
      throw Error("旧标题重复或已用作栏目：" + old);
    used.add(old);
    aliases.push([section, alias]);
  }
  return aliases;
}
export function builtinFor(names: string[]) {
  if (!names.length) return "";
  return [
    "---",
    "type: 日记",
    "date: {{date}}",
    "weather:",
    "---",
    "",
    ...names.map((s) => "## " + s + "\n"),
    "",
  ].join("\n");
}
export function template(raw: string, d: string) {
  if (!valid(d)) throw Error("日期无效");
  const issues = new Map<string, number[]>();
  // Classify complete expressions by their opening line. Never evaluate them.
  const source = raw.replace(/\r\n?/g, "\n");
  const macros = new Set<number>();
  for (const match of source.matchAll(/<%((?:(?!<%|%>)[\s\S])*)%>/g)) {
    if (/^[-_+]?\s*(?:tp\.\w|\*\s*\S|await\s+\S)/.test(match[1]))
      macros.add(match.index);
  }
  let offset = 0;
  let fence = "";
  for (const [i, line] of source.split("\n").entries()) {
    const delimiter = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    const example =
      fence ||
      delimiter ||
      /`|示例|例子|例如|样例|(?:^|\s)examples?\s*[:：]/i.test(line);
    if (delimiter) {
      if (!fence) fence = delimiter;
      else if (delimiter.startsWith(fence) && line.trim() === delimiter)
        fence = "";
    }
    const add = (message: string) => {
      const lines = issues.get(message) ?? [];
      if (lines[lines.length - 1] !== i + 1) lines.push(i + 1);
      issues.set(message, lines);
    };
    const ambiguous =
      "发现受限标记，示例也会触发。请在副本中转义或改写后重试。";
    const suffix =
      "，拾日无法套用。请保留原件，另存静态副本。仅日记日期可改用 {{date}}。原设置已保留。";
    for (const marker of line.matchAll(/<%/g)) {
      add(
        !example && macros.has(offset + marker.index)
          ? "含 Templater 标记" + suffix
          : ambiguous,
      );
    }
    offset += line.length + 1;
    if (/<\/?script\b/i.test(line))
      add(example ? ambiguous : "含 script 脚本标记" + suffix);
    const rest = line.replaceAll("{{date}}", "");
    if (/\{\{|\}\}/.test(rest))
      add(
        !example && /\{\{[^{}]+\}\}/.test(rest)
          ? "含不支持的双花括号变量" + suffix
          : ambiguous,
      );
  }
  if (issues.size)
    throw Error(
      Array.from(
        issues,
        ([message, lines]) => "第 " + lines.join("、") + " 行" + message,
      ).join("\n"),
    );
  return raw.replaceAll("{{date}}", d);
}
type Line = {
  text: string;
  index: number;
  end: number;
  section: number;
  heading: boolean;
};
function scan(raw: string, names = defaults) {
  const lines: Line[] = [];
  const normalized = names.map(label);
  let yaml = false,
    fence = "",
    section = -1;
  for (const m of raw.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const text = m[0].trim(),
      index = m.index;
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
      section = text.startsWith("## ") ? normalized.indexOf(label(text)) : -1;
    lines.push({ text, index, end: index + m[0].length, section, heading });
  }
  return { lines, unsafe: !!(yaml || fence) };
}
export function append(
  raw: string,
  section: number,
  input: string,
  names = defaults,
) {
  const headings = names.map((s) => "## " + s);
  const body = !names.length && section === 0;
  if (!input.trim() || (!body && !headings[section])) throw Error("请输入内容");
  const { lines, unsafe } = scan(raw, names);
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
    (!body && !targets.length ? nl + headings[section] + nl : "") +
    (before ? nl : "") +
    input.replace(/^\n+|\n+$/g, "").replace(/\r?\n/g, nl) +
    (body ? nl : nl + nl) +
    raw.slice(stop ?? raw.length)
  );
}
export type Todo = { offset: number; text: string; inProgress?: true };

// Only change the checkbox when the same task is still present in Markdown.
export function completeTodo(
  raw: string,
  todo: Todo,
  toggle?: (line: string) => string,
) {
  const current = summarize(raw).todos.find((t) => t.offset === todo.offset);
  if (
    !current ||
    current.text !== todo.text ||
    current.inProgress !== todo.inProgress
  )
    throw Error("待办已变化，请刷新后重试");
  if (!toggle)
    return raw.slice(0, todo.offset) + "x" + raw.slice(todo.offset + 1);
  const start = raw.lastIndexOf("\n", todo.offset) + 1;
  const newline = raw.indexOf("\n", todo.offset);
  const end =
    newline < 0 ? raw.length : newline - Number(raw[newline - 1] === "\r");
  const updated = toggle(raw.slice(start, end));
  if (!updated)
    return raw.slice(0, start) + raw.slice(newline < 0 ? end : newline + 1);
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  return raw.slice(0, start) + updated.replace(/\r?\n/g, eol) + raw.slice(end);
}

export function summarize(raw: string, names = defaults) {
  const parts: string[] = Array<string>(names.length + 1).fill("");
  let count = 0;
  const todos: Todo[] = [];
  let comment = "";
  for (const { text, heading, section, index, end } of scan(raw, names).lines) {
    if (
      !text ||
      text === "---" ||
      (heading && (section >= 0 || text.includes("历史上的今天"))) ||
      /^>\s*\[!warning\].*情绪稳定/.test(text) ||
      /^今天是.*dateformat.*那年今日/.test(text)
    )
      continue;
    if (comment) {
      if (text.includes(comment)) comment = "";
    } else if (text.startsWith("%%") && !text.includes("%%", 2)) comment = "%%";
    else if (text.startsWith("<!--") && !text.includes("-->")) comment = "-->";
    else {
      const task = text.match(/^(?:[-*+]|\d+[.)])[ \t]+\[([ /])\][ \t]+(.+)$/);
      if (task)
        todos.push({
          offset: index + raw.slice(index, end).indexOf("[") + 1,
          text: task[2],
          ...(task[1] === "/" ? { inProgress: true as const } : {}),
        });
    }
    const s = text
      .replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2")
      .replace(/^#+\s*/, "");
    const i = section < 0 ? names.length : section;
    if (parts[i].length < 240)
      parts[i] = (parts[i] + " " + s).trim().slice(0, 240);
    count += s.replace(/\s/g, "").length;
  }
  return { parts, count, todos, cover: coverOf(raw) };
}
export type Summary = ReturnType<typeof summarize>;
export function range(top: number, height: number, size: number, n: number) {
  return [
    Math.max(0, Math.floor(top / size) - 3),
    Math.min(n, Math.ceil((Math.max(0, top) + height) / size) + 3),
  ];
}

// Only the selected slice is replaced. Preserve the template and surrounding bytes.
export function editable(raw: string, i: number, names = defaults) {
  const { lines, unsafe } = scan(raw, names);
  if (unsafe) throw Error("模板或代码块未闭合，请打开原文编辑");
  const headers = lines.filter((l) => l.heading);
  const hits = headers.filter((l) => l.section === i);
  if (i < names.length && hits.length > 1)
    throw Error("存在重复栏目，请打开原文编辑");
  if (i < names.length && !hits.length) return null;
  let start = i === names.length ? metadataEnd(raw) : hits[0].end;
  const limit =
    i === names.length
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
export function replacePart(
  raw: string,
  i: number,
  text: string,
  names = defaults,
) {
  const slot = editable(raw, i, names);
  if (!slot) return append(raw, i, text, names);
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
  return metadata(raw)?.length ?? 0;
}
export function readable(raw: string) {
  return readableBody(raw.slice(metadataEnd(raw)));
}
const hiddenBody = [
  /^---[ \t]*\r?\n/,
  /^[ \t]*(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\s*\1[ \t]*\r?$/gim,
  /^([ \t]*(?:>[ \t]*)+)(`{3,}|~{3,})(?:dataview(?:js)?|tasks)\b[^\n]*\n[\s\S]*?^\1\2[ \t]*\r?$/gim,
  /^今天是.*dateformat.*那年今日.*$/gm,
  /^##\s*(?:📸\s*)?历史上的今天\s*$/gm,
  /^>\s*\[!warning\].*情绪稳定.*$/gm,
];

// Store only the cuts in each filtering pass. A long note with few hidden
// lines needs no per-character offset table. Undo passes in reverse order.
type Cut = { at: number; removed: number };
function readableBody(raw: string, passes?: Cut[][]) {
  for (const pattern of hiddenBody) {
    if (!passes) {
      raw = raw.replace(pattern, "");
      continue;
    }
    const cuts: Cut[] = [];
    let removed = 0;
    raw = raw.replace(pattern, (text: string, ...args: unknown[]) => {
      const at = Number(args[args.length - 2]) - removed;
      removed += text.length;
      cuts.push({ at, removed });
      return "";
    });
    if (cuts.length) passes.push(cuts);
  }
  const leading = raw.length - raw.trimStart().length;
  if (leading) passes?.push([{ at: 0, removed: leading }]);
  return raw.trim();
}

function sourceOffset(passes: Cut[][], offset: number) {
  for (let i = passes.length - 1; i >= 0; i--) {
    const cuts = passes[i];
    let lo = 0,
      hi = cuts.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cuts[mid].at <= offset) lo = mid + 1;
      else hi = mid;
    }
    if (lo) offset += cuts[lo - 1].removed;
  }
  return offset;
}

export function previewSections(raw: string, names = defaults) {
  const heads = scan(raw, names).lines.filter((l) => l.heading);
  const parts: string[] = Array<string>(names.length + 1).fill("");
  let offset = 0,
    i = names.length;
  for (const h of heads) {
    parts[i] += raw.slice(offset, h.index);
    i = h.section < 0 ? names.length : h.section;
    offset = i === names.length ? h.index : h.end;
  }
  parts[i] += raw.slice(offset);
  return parts.map(readable);
}

// One-based source coordinates. Obsidian uses zero-based UTF-16 positions.
type SourcePoint = { line: number; column: number };
export type JournalMatch = {
  target?: {
    heading: string;
    start: SourcePoint;
    first: SourcePoint;
    original: string;
    unique: boolean;
  };
  section: string;
  markdown: string;
  excerpt?: { before: string; match: string; after: string };
};

export function journalMatcher(
  names: string[],
  aliases: SectionAlias[],
  keyword: string,
  section: string,
) {
  const titles = new Map(names.map((name) => [label(name), label(name)]));
  for (const [name, alias] of aliases)
    if (titles.has(name)) titles.set(label(alias), name);
  const query = keyword.trim().replace(/\s+/g, " ");
  const pattern =
    query && new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "iu");
  return (raw: string, date: string): JournalMatch[] => {
    const matchDate =
      /^\d{4}(?:-\d\d){0,2}$/.test(query) && date.startsWith(query);
    const headings = scan(raw).lines.filter((line) => line.heading);
    const matches: JournalMatch[] = [];
    const lines = [0];
    for (const m of raw.matchAll(/\n/g)) lines.push(m.index + 1);
    function point(offset: number) {
      let lo = 0,
        hi = lines.length;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (lines[mid] <= offset) lo = mid;
        else hi = mid;
      }
      return { line: lo + 1, column: offset - lines[lo] + 1 };
    }
    let headingText = "";
    let start = metadataEnd(raw);
    let title = "";
    let current: string | undefined;
    function collect(end: number) {
      if (section && current !== section) return;
      const passes: Cut[][] = [];
      const body = readableBody(raw.slice(start, end), passes);
      const source = (at: number) => start + sourceOffset(passes, at);
      function target(at: number, markdown: string, first = 0) {
        return {
          heading: headingText,
          start: point(source(at)),
          first: point(source(at + first)),
          original: raw.slice(source(at), source(at + markdown.length - 1) + 1),
          unique: true,
        };
      }
      if (!body) return;
      const name = current || title || "正文";
      if (!pattern || matchDate) {
        matches.push({
          section: name,
          markdown: body,
          target: target(0, body),
        });
        return;
      }
      const breaks = scan(body).lines.filter((line) => !line.text);
      let offset = 0;
      for (const stop of [...breaks.map((line) => line.end), body.length]) {
        const part = body.slice(offset, stop);
        const markdown = part.trim();
        const at = offset + part.length - part.trimStart().length;
        offset = stop;
        const text = markdown.replace(/\s+/g, " ");
        const hit = pattern.exec(text);
        if (!hit) continue;
        const left = Math.max(0, hit.index - 36);
        const right = hit.index + hit[0].length;
        const end = Math.min(text.length, right + 64);
        // Undo whitespace collapsing only up to the first matched character.
        let first = hit.index;
        for (const gap of markdown.matchAll(/\s+/g)) {
          if (gap.index >= first) break;
          first += gap[0].length - 1;
        }
        matches.push({
          target: target(at, markdown, first),
          section: name,
          markdown,
          excerpt: {
            before: (left ? "…" : "") + text.slice(left, hit.index),
            match: hit[0],
            after: text.slice(right, end) + (end < text.length ? "…" : ""),
          },
        });
      }
    }
    for (const heading of headings) {
      collect(heading.index);
      headingText = heading.text;
      title = label(heading.text.replace(/^#{1,2}\s+/, ""));
      current = /^##\s/.test(heading.text) ? titles.get(title) : undefined;
      start = heading.end;
    }
    collect(raw.length);
    if (matchDate && !section && !matches.length)
      matches.push({ section: "正文", markdown: "" });
    const seen = new Map<string, NonNullable<JournalMatch["target"]>>();
    for (const { target } of matches) {
      if (!target) continue;
      const key = JSON.stringify([target.heading, target.original]);
      const previous = seen.get(key);
      if (previous) previous.unique = target.unique = false;
      seen.set(key, target);
    }
    return matches;
  };
}

// An unchanged snapshot disambiguates identical paragraphs. Once edited,
// neither the old nor the new side may have multiple possible identities.
export function locateMatch<T extends JournalMatch>(
  old: JournalMatch,
  candidates: T[],
  unchanged: boolean,
) {
  const before = old.target;
  if (!before) return candidates.find((hit) => !hit.target);
  return candidates.find(
    ({ target, section }) =>
      target &&
      old.section === section &&
      target.heading === before.heading &&
      target.original === before.original &&
      (unchanged
        ? target.start.line === before.start.line &&
          target.start.column === before.start.column
        : before.unique && target.unique),
  );
}

// Prefix sums include the trailing edge. Clamp elastic overscroll at both ends.
export function rowAt(offsets: number[], pixel: number) {
  let lo = 0,
    hi = offsets.length - 1;
  while (lo + 1 < hi) {
    const m = (lo + hi) >>> 1;
    if (offsets[m] <= pixel) lo = m;
    else hi = m;
  }
  return lo;
}

// Month rows show the first meaningful line of each populated section.
// Keep inline Markdown intact and never render a template heading as the excerpt.
export function monthExcerpt(
  raw: string,
  names = defaults,
  markdown = false,
): string[] {
  const found = new Map<number, string[]>();
  let attachment = false;
  let code = false;
  const source = readable(raw);
  for (const { text, section } of scan(source, names).lines) {
    if (!text || /^#{1,6}(?:\s|$)|^(?:-{3,}|_{3,}|\*{3,})$/.test(text))
      continue;
    const content = text
      .replace(/!\[\[[^\]]+\]\]|!\[[^\]]*\]\([^)]+\)/g, () => {
        attachment = true;
        return "";
      })
      .trim();
    const value = content
      .replace(/^(?:>\s*)+/, "")
      .replace(/^\[![^\]]+\][+-]?\s*/, "")
      .replace(/^(?:[-+*]|\d+[.)])(?:\s+\[[ xX-]\])?(?:\s+|$)/, "")
      .trim();
    if (
      !value ||
      /^#{1,6}(?:\s|$)|^(?:[-+*]|\|?[-:| ]+\|?|%%|\^\w+)$/.test(value)
    )
      continue;
    const lines = found.get(section) || [];
    if (lines.length < 3) lines.push(markdown ? content : value);
    found.set(section, lines);
  }
  if (!found.size) {
    if (attachment) return ["含附件"];
    code = /^(?:`{3,}|~{3,})/m.test(source);
    return [code ? "含代码片段" : "暂无正文"];
  }
  const groups = Array.from(found.values());
  const choices = groups.map((lines) => lines[0]);
  if (choices.length === 1) choices.push(...groups[0].slice(1));
  return choices.slice(0, 3);
}
