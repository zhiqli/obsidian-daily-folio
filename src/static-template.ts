import { isMap, isNode, isScalar, LineCounter, parseDocument } from "yaml";
import { template } from "./core";

const dateValue = `<% moment(tp.file.title,'YYYY-MM-DD').format("dddd, MMMM DD, YYYY") %>`;
const weatherValue = '<%tp.file.include("[[weather]]")%>';

export class StaticOffer extends Error {}
export class TemplateFailure extends Error {
  constructor(
    public path: string,
    cause: unknown,
  ) {
    super(cause instanceof Error ? cause.message : "无法检查模板");
  }
}

// The YAML tree only confirms positions and uniqueness. Never resolve includes,
// expand aliases, run commands or serialize the document back into the vault.
export function renderTemplate(raw: string, date: string, enabled: boolean) {
  if (!enabled && !raw.includes("<%")) return template(raw, date);
  const lines = raw.split(/(\r\n|\n|\r)/);
  const end = lines.findIndex((s, i) => i > 0 && /^---[ \t]*$/.test(s));
  if (!/^\uFEFF?---[ \t]*$/.test(lines[0]) || end < 0)
    return template(raw, date);
  const hits: number[] = [];
  let hasDate = false,
    hasWeather = false;
  for (let i = 2; i < end; i += 2) {
    const match = /^(date|weather):[ \t]+(.+)$/.exec(lines[i]);
    if (!match) continue;
    const isDate = match[1] === "date";
    if (match[2] !== (isDate ? dateValue : weatherValue)) continue;
    hits.push(i / 2 + 1);
    hasDate ||= isDate;
    hasWeather ||= !isDate;
    lines[i] = isDate ? "date: {{date}}" : "weather:";
  }
  if (!hits.length && !enabled) return template(raw, date);
  const location = "第 " + hits.join("、") + " 行";
  const counter = new LineCounter();
  const header = raw
    .split(/(\r\n|\n|\r)/, end)
    .join("")
    .replace(/\r\n?/g, "\n");
  let doc;
  try {
    doc = parseDocument(header, {
      schema: "failsafe",
      lineCounter: counter,
      prettyErrors: false,
    });
  } catch {
    throw Error("无法检查 YAML，请核对模板前置属性。");
  }
  const root = doc.contents;
  const positions = new Set<number>();
  const bad = new Set<number>();
  for (const error of [...doc.errors, ...doc.warnings])
    bad.add(counter.linePos(error.pos[0]).line);
  if (isMap(root)) {
    const seen = new Map<string, number>();
    for (const { key, value } of root.items) {
      if (!isScalar(key) || !key.range) {
        const range = isNode(key)
          ? key.range
          : isNode(value)
            ? value.range
            : null;
        if (range) bad.add(counter.linePos(range[0]).line);
        else throw Error("无法识别 YAML 键，请核对模板前置属性。");
        continue;
      }
      const line = counter.linePos(key.range[0]).line;
      const name = String(key.value);
      const previous = seen.get(name);
      if (previous) {
        bad.add(previous);
        bad.add(line);
      }
      seen.set(name, line);
      if (name === "<<") bad.add(line);
      if (
        isScalar(value) &&
        value.value === (name === "date" ? dateValue : weatherValue)
      )
        positions.add(line);
    }
  }
  const problems: string[] = [];
  if (bad.size || hits.some((line) => !positions.has(line))) {
    for (const line of hits) bad.add(line);
    problems.push(
      "第 " +
        [...bad].sort((a, b) => a - b).join("、") +
        " 行涉及不支持的 YAML。请检查顶层属性、重复键和模板标记。",
    );
  }
  let result = "";
  try {
    result = template(lines.join(""), date);
  } catch (error) {
    if (!problems.length && hits.length)
      problems.push(location + "虽可静态转换，但模板仍含受限标记。");
    problems.push(error instanceof Error ? error.message : "请检查模板内容。");
  }
  if (problems.length) throw Error(problems.join("\n"));
  if (!enabled)
    throw new StaticOffer(
      location +
        "使用了 Templater。兼容模式会将" +
        [
          hasDate ? "日期写为日记日期（YYYY-MM-DD）" : "",
          hasWeather ? "天气留空，不引用 weather 笔记" : "",
        ]
          .filter(Boolean)
          .join("，") +
        "。原模板保持不变。",
    );
  return result;
}
