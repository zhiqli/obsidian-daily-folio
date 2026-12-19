// Store a vault-relative image link, leaving every unrelated line untouched.
export function imagePath(path: string) {
  return (
    /\.(?:png|jpe?g|webp|avif|gif)$/i.test(path) &&
    !/[\\:|\[\]#"\x00-\x1f]/.test(path) &&
    !path.split("/").some((s) => !s || s === "." || s === "..")
  );
}

export function metadata(raw: string) {
  if (!/^---[ \t]*(?:\r?\n|$)/.test(raw)) return "";
  return (
    raw.match(
      /^---[ \t]*\r?\n[\s\S]*?^(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/m,
    )?.[0] ?? null
  );
}
function fields(meta: string) {
  return Array.from(
    meta.matchAll(
      /^[ \t]*(?:folio-cover|'folio-cover'|"folio-cover")[ \t]*:[^\n]*\n/gm,
    ),
  );
}
function link(line: string) {
  const value = line.slice(line.indexOf(":") + 1).trim();
  const path = value.match(/^(["']?)\[\[([^\]]+)\]\]\1$/)?.[2];
  return path && imagePath(path) ? path : "";
}
export function coverOf(raw: string) {
  const first = fields(metadata(raw) || "")[0];
  return first && !/^\s/.test(first[0]) ? link(first[0]) : "";
}
export function withCover(raw: string, path: string) {
  if (path && !imagePath(path))
    throw Error("请选择库内图片，文件名不能包含双链特殊符号");
  const meta = metadata(raw);
  if (meta === null || raw.startsWith("\uFEFF"))
    throw Error("请先检查日记开头的属性区");
  const nl = raw.includes("\r\n") ? "\r\n" : "\n";
  const line = path
    ? "folio-cover: " + JSON.stringify("[[" + path + "]]") + nl
    : "";
  if (!meta) return line ? "---" + nl + line + "---" + nl + raw : raw;
  const matches = fields(meta);
  const field = matches[0];
  if (
    matches.length > 1 ||
    (field && (/^\s/.test(field[0]) || !link(field[0])))
  )
    throw Error("无法安全修改 folio-cover，请在原文检查该属性");
  const start = field?.index ?? meta.indexOf("\n") + 1;
  const end = start + (field?.[0].length || 0);
  return raw.slice(0, start) + line + raw.slice(end);
}

export function embeddedPhoto(text: string) {
  for (const m of text.matchAll(
    /!\[\[([^|\]]+)(?:\|[^\]]*)?\]\]|!\[[^\]]*\]\(<?([^)>]+)>?\)/g,
  )) {
    try {
      const path = m[1] ?? decodeURIComponent(m[2]).replace(/^\.\//, "");
      if (imagePath(path)) return path;
    } catch {
      // Ignore invalid URL escapes and continue to the next embed.
    }
  }
  return "";
}
