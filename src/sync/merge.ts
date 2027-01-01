import { diff3Merge } from "node-diff3";

// Only treat complete new lines as appends. Two edits to the same last line conflict.
function appended(base: string, a: string, b: string) {
  if (a === b) return a;
  if (a === base) return b;
  if (b === base) return a;
  const stem = base.replace(/\n+$/, "");
  if (!a.startsWith(stem + "\n") || !b.startsWith(stem + "\n")) return;
  if (!a.slice(stem.length).trim() || !b.slice(stem.length).trim()) return;
  return a.replace(/\n+$/, "") + b.slice(stem.length);
}

function sections(text: string) {
  if (/^[ \t]*(?:`{3}|~{3})/m.test(text)) return;
  const parts = text.split(/^(## .+)$\n?/m);
  const heads = parts.filter((_, i) => i % 2);
  if (!heads.length || heads.length !== new Set(heads).size) return;
  return { parts, heads };
}
function journal(base: string | undefined, a: string, b: string) {
  const x = sections(a),
    y = sections(b),
    z = base === undefined ? undefined : sections(base);
  if (
    !x ||
    !y ||
    (base !== undefined && !z) ||
    x.parts[0] !== y.parts[0] ||
    JSON.stringify(x.heads) !== JSON.stringify(y.heads) ||
    (z && JSON.stringify(x.heads) !== JSON.stringify(z.heads))
  )
    return;
  let result = x.parts[0];
  for (let i = 1; i < x.parts.length; i += 2) {
    const left = x.parts[i + 1],
      right = y.parts[i + 1];
    const body = z
      ? appended(z.parts[i + 1], left, right)
      : left === right
        ? left
        : !left.trim()
          ? right
          : !right.trim()
            ? left
            : undefined;
    if (body === undefined) return;
    result += x.parts[i] + "\n" + body;
  }
  return result;
}
export function mergeText(
  original: string | undefined,
  local: string,
  remote: string,
  branch: string,
  daily: boolean,
) {
  const nl = local.includes("\r\n") ? "\r\n" : "\n";
  const normalize = (s: string) => s.replace(/\r\n/g, "\n");
  const a = normalize(local),
    b = normalize(remote),
    base = original === undefined ? undefined : normalize(original);
  const fast =
    (daily ? journal(base, a, b) : undefined) ??
    (base === undefined ? undefined : appended(base, a, b));
  if (fast !== undefined)
    return { text: fast.replaceAll("\n", nl), conflict: false };
  let conflict = false;
  const lines: string[] = [];
  for (const part of diff3Merge(
    a.split("\n"),
    base?.split("\n") ?? [],
    b.split("\n"),
  )) {
    if (part.ok) lines.push(...part.ok);
    if (part.conflict) {
      conflict = true;
      lines.push(
        "<<<<<<< HEAD",
        ...part.conflict.a,
        "=======",
        ...part.conflict.b,
        ">>>>>>> origin/" + branch,
      );
    }
  }
  return { text: lines.join(nl), conflict };
}
export const hasMarkers = (s: string) =>
  /^(?:<<<<<<< HEAD|=======|>>>>>>> origin\/.*)\r?$/m.test(s);

// Keep line arrays so an empty side (deletion) differs from one blank line.
export type Choice = "local" | "remote" | "both";
export function splitConflict(text: string) {
  const lines = text.split(/\r?\n/);
  const blocks: {
    start: number;
    end: number;
    local: string[];
    remote: string[];
  }[] = [];
  let start = -1,
    divider = -1;
  for (const [i, line] of lines.entries()) {
    if (line === "<<<<<<< HEAD") {
      if (start !== -1) return;
      start = i;
    } else if (line === "=======" && start !== -1) {
      if (divider !== -1) return;
      divider = i;
    } else if (line.startsWith(">>>>>>> origin/")) {
      if (divider === -1) return;
      blocks.push({
        start,
        end: i,
        local: lines.slice(start + 1, divider),
        remote: lines.slice(divider + 1, i),
      });
      start = divider = -1;
    }
  }
  if (start !== -1 || !blocks.length) return;
  return {
    blocks,
    compose(choices: Choice[]) {
      let offset = 0;
      const out: string[] = [];
      for (const [i, b] of blocks.entries()) {
        const choice = choices[i];
        if (!choice) throw Error("还有未选择的冲突段落");
        out.push(...lines.slice(offset, b.start));
        if (choice !== "remote") out.push(...b.local);
        if (choice !== "local") out.push(...b.remote);
        offset = b.end + 1;
      }
      return out.concat(lines.slice(offset)).join("\n");
    },
  };
}

// Compare a contiguous block of whole lines. Preserve the winning bytes verbatim.
export function extension(local: string, remote: string, base?: string) {
  const normalize = (s: string) =>
    s.replaceAll("\r\n", "\n").replace(/\n$/, "");
  const a = normalize(local),
    b = normalize(remote);
  const contains = (long: string, short: string) =>
    !!short.trim() && ("\n" + long + "\n").includes("\n" + short + "\n");
  if ([a, b].some((s) => s.includes("\0") || s.includes("\r") || hasMarkers(s)))
    return;
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  if (!contains(long, short) || long.trim() === short.trim()) return;
  // A known longer ancestor is evidence of a possible truncation.
  if (base !== undefined && !contains(short, normalize(base))) return;
  return long === a ? "local" : "remote";
}
