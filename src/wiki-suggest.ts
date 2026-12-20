import { App, TFile, parseFrontMatterAliases } from "obsidian";

type Candidate = { title: string; detail?: string; link: () => string };
type VaultEntry = { file: TFile; name: string; aliases: string[] };
let nextId = 0;

function atCursor(value: string, caret: number) {
  const open = /\[\[([^\[\]\r\n|]*)$/.exec(value.slice(0, caret));
  if (!open) return;
  const escapes = /\\+$/.exec(value.slice(0, open.index));
  if (escapes && escapes[0].length % 2) return;
  const after = value.slice(caret);
  const closed = /^[^\[\]\r\n|]*(\|[^\[\]\r\n]*)?\]\]/.exec(after);
  return {
    start: open.index,
    end: caret + (closed?.[0].length ?? Number(after.startsWith("]"))),
    query: open[1],
    alias: closed?.[1],
  };
}

const normalize = (value: string) => value.normalize("NFKC").toLowerCase();
function rank(text: string, query: string) {
  if (text === query) return 0;
  if (text.startsWith(query)) return 1;
  return text.includes(query) ? 2 : Infinity;
}

export function wikiSuggest(
  app: App,
  area: HTMLTextAreaElement,
  source: string,
  remember: () => void,
) {
  const list = area.parentElement!.createDiv({
    cls: "df-wiki-suggest",
    attr: { role: "listbox", "aria-label": "库内链接" },
  });
  list.id = "df-wiki-" + ++nextId;
  list.hidden = true;
  area.setAttribute("aria-autocomplete", "list");
  area.setAttribute("aria-controls", list.id);
  let context: ReturnType<typeof atCursor>;
  let entries: VaultEntry[] | undefined;
  let choices: Candidate[] = [];
  let active = 0;

  const close = () => {
    list.hidden = true;
    list.empty();
    area.removeAttribute("aria-activedescendant");
    context = entries = undefined;
    choices = [];
  };
  const fileLink = (file: TFile) =>
    app.metadataCache.fileToLinktext(file, source, true);
  const notes = (query: string): Candidate[] => {
    entries ??= app.vault.getFiles().map((file) => ({
      file,
      name: file.extension === "md" ? file.basename : file.name,
      aliases:
        parseFrontMatterAliases(
          app.metadataCache.getFileCache(file)?.frontmatter ?? null,
        ) ?? [],
    }));
    return entries
      .flatMap(({ file, name, aliases }) => {
        const nameRank = rank(normalize(name), query);
        const pathRank = rank(normalize(file.path), query) + 2;
        const alias = aliases.find((alias) =>
          Number.isFinite(rank(normalize(alias), query)),
        );
        const aliasRank = alias
          ? rank(normalize(alias), query) + 0.5
          : Infinity;
        const score = Math.min(nameRank, pathRank, aliasRank);
        if (!Number.isFinite(score)) return [];
        const display = aliasRank === score ? alias : undefined;
        return [
          {
            title: display || name,
            detail: file.path,
            score: score + (file.extension === "md" ? 0 : 0.25),
            link: () =>
              fileLink(file) +
              (display && !context?.alias ? "|" + display : ""),
          },
        ];
      })
      .sort(
        (a, b) =>
          a.score - b.score ||
          a.title.localeCompare(b.title) ||
          a.detail.localeCompare(b.detail),
      );
  };

  const sections = (target: string, query: string): Candidate[] => {
    const file = target
      ? app.metadataCache.getFirstLinkpathDest(target, source)
      : app.vault.getAbstractFileByPath(source);
    if (!(file instanceof TFile)) return [];
    const cache = app.metadataCache.getFileCache(file);
    const keys = query.startsWith("^")
      ? Object.keys(cache?.blocks || {}).map((id) => "^" + id)
      : (cache?.headings || []).map(({ heading }) => heading);
    return [...new Set(keys)]
      .filter((name) => normalize(name).includes(query))
      .map((name) => ({
        title: name,
        detail: file.path,
        link: () => (target ? fileLink(file) : "") + "#" + name,
      }));
  };

  const select = (index: number) => {
    const option = choices[index];
    if (!context || !option || area.disabled || area.readOnly) return;
    const { start, end, alias } = context;
    area.setRangeText(
      "[[" + option.link() + (alias || "") + "]]",
      start,
      end,
      "end",
    );
    close();
    remember();
    area.focus({ preventScroll: true });
  };
  const highlight = (scrolled = false) => {
    for (const [index, option] of Array.from(list.children).entries())
      option.setAttribute("aria-selected", String(index === active));
    const option = list.children[active];
    if (option) {
      area.setAttribute("aria-activedescendant", option.id);
      if (scrolled) option.scrollIntoView({ block: "nearest" });
    } else area.removeAttribute("aria-activedescendant");
  };
  const update = () => {
    context =
      !area.readOnly &&
      !area.disabled &&
      area.selectionStart === area.selectionEnd
        ? atCursor(area.value, area.selectionStart)
        : undefined;
    if (!context) return close();
    const split = context.query.indexOf("#");
    choices = (
      split < 0
        ? notes(normalize(context.query.trim()))
        : sections(
            context.query.slice(0, split).trim(),
            normalize(context.query.slice(split + 1).trim()),
          )
    ).slice(0, 8);
    active = 0;
    list.empty();
    list.hidden = !choices.length;
    for (const [index, item] of choices.entries()) {
      const option = list.createEl("button", {
        type: "button",
        attr: { role: "option", id: list.id + "-" + index },
      });
      option.tabIndex = -1;
      option.createSpan({ text: item.title });
      if (item.detail) option.createEl("small", { text: item.detail });
      option.onpointerdown = (event) => event.preventDefault();
      option.onclick = () => select(index);
    }
    highlight();
  };
  const keydown = (event: KeyboardEvent) => {
    if (list.hidden || event.ctrlKey || event.metaKey || event.altKey)
      return false;
    if (event.key === "Escape") close();
    else if (event.key === "Enter" || event.key === "Tab") {
      if (event.shiftKey) return false;
      select(active);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      active =
        (active + (event.key === "ArrowDown" ? 1 : -1) + choices.length) %
        choices.length;
      highlight(true);
    } else return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };
  return { update, close, keydown };
}
