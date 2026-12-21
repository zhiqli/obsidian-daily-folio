import type { Vault } from "obsidian";

export async function indentation(vault: Vault) {
  try {
    const raw: unknown = JSON.parse(
      await vault.adapter.read(vault.configDir + "/app.json"),
    );
    if (raw && typeof raw === "object") {
      const width =
        "tabSize" in raw &&
        typeof raw.tabSize === "number" &&
        Number.isInteger(raw.tabSize) &&
        raw.tabSize >= 1 &&
        raw.tabSize <= 16
          ? raw.tabSize
          : 4;
      return {
        width,
        unit:
          "useTab" in raw && raw.useTab === false ? " ".repeat(width) : "\t",
      };
    }
  } catch {
    // New vaults may not have an app.json yet.
  }
  return { width: 4, unit: "\t" };
}

type Change = {
  from: number;
  to: number;
  text: string;
  start: number;
  end: number;
};
function replace(
  from: number,
  to: number,
  text: string,
  start = from + text.length,
  end = start,
): Change {
  return { from, to, text, start, end };
}

function inFence(text: string) {
  let fence = "";
  for (const match of text.matchAll(
    /^[ \t]*(?:>[ \t]*)*(`{3,}|~{3,})(.*)$/gm,
  )) {
    if (!fence) fence = match[1];
    else if (match[1].startsWith(fence) && !match[2].trim()) fence = "";
  }
  return !!fence;
}

const marker =
  /^([ \t]*(?:>[ \t]*)*)([-+*]|(\d{1,9})[.)])([ \t]+)(?:\[([^\]\n])\]([ \t]+))?/;
function lineStart(value: string, at: number) {
  return at === 0 ? 0 : value.lastIndexOf("\n", at - 1) + 1;
}
function lineEnd(value: string, at: number) {
  const end = value.indexOf("\n", at);
  return end < 0 ? value.length : end;
}

export function newline(value: string, start: number, end: number) {
  const from = lineStart(value, start);
  const left = value.slice(from, start);
  const spaces = /^[ \t]*/.exec(left)?.[0] ?? "";
  const prefix = /^[ \t]*(?:>[ \t]*)*/.exec(left)?.[0] ?? "";
  const item = marker.exec(left);
  const quoted = prefix.includes(">");
  if (!item && !quoted && !spaces) return;
  const code = inFence(value.slice(0, from));
  if (code) return replace(start, end, "\n" + (quoted ? prefix : spaces));
  const last = lineEnd(value, end);
  const empty = (length: number) =>
    !left.slice(length).trim() && !value.slice(end, last).trim();
  if (item) {
    const [, indent, bullet, number, gap, task, taskGap] = item;
    if (empty(item[0].length)) return replace(from, last, quoted ? indent : "");
    const next = number
      ? String(Number(number) + 1).padStart(number.length, "0") +
        bullet.slice(-1)
      : bullet;
    return replace(
      start,
      end,
      "\n" + indent + next + gap + (task === undefined ? "" : "[ ]" + taskGap),
    );
  }
  if (quoted && empty(prefix.length))
    return replace(from, last, prefix.slice(0, prefix.lastIndexOf(">")));
  return replace(start, end, "\n" + prefix);
}

export function indent(
  value: string,
  start: number,
  end: number,
  back: boolean,
  unit: string,
  width: number,
) {
  const from = lineStart(value, start);
  const to = lineEnd(
    value,
    end > start && value[end - 1] === "\n" ? end - 1 : end,
  );
  const block = value.slice(from, to);
  if (
    !back &&
    start === end &&
    !marker.test(block) &&
    value.slice(from, start).trim()
  )
    return replace(start, end, unit);
  let offset = from,
    a = start,
    b = end;
  const text = block
    .split("\n")
    .map((line) => {
      const quote = /^(?:[ \t]*>[ \t]?)+/.exec(line)?.[0] ?? "";
      const body = line.slice(quote.length);
      const at = offset + quote.length;
      offset += line.length + 1;
      const remove = back
        ? body.startsWith("\t")
          ? 1
          : Math.min(width, /^ */.exec(body)?.[0].length ?? 0)
        : 0;
      const add = back ? "" : unit;
      const delta = (pos: number) =>
        pos < at ? 0 : add.length - Math.min(remove, pos - at);
      a += delta(start);
      b += delta(end);
      return quote + add + body.slice(remove);
    })
    .join("\n");
  return replace(from, to, text, a, b);
}

// Programmatic textarea changes do not enter the browser's undo stack.
// Keep a bounded history for this editor only, including links and images.
export function editHistory(area: HTMLTextAreaElement, save: () => void) {
  const snapshot = () => ({
    value: area.value,
    start: area.selectionStart,
    end: area.selectionEnd,
  });
  let current = snapshot();
  type Snapshot = typeof current;
  const undo: Snapshot[] = [],
    redo: Snapshot[] = [];
  let lastTime = 0,
    lastType = "";
  const before = () => {
    if (current.value === area.value) current = snapshot();
  };
  const record = (type = "") => {
    if (current.value !== area.value) {
      const now = Date.now();
      const combine =
        type === lastType &&
        [
          "insertText",
          "deleteContentBackward",
          "deleteContentForward",
        ].includes(type) &&
        now - lastTime < 650 &&
        current.start === current.end &&
        current.start === previousEnd;
      if (!combine) undo.push(current);
      current = snapshot();
      previousEnd = current.end;
      lastTime = now;
      lastType = type;
      redo.length = 0;
      const max = Math.min(
        100,
        Math.max(2, Math.floor(2000000 / Math.max(1, current.value.length))),
      );
      if (undo.length > max) undo.splice(0, undo.length - max);
    }
    save();
  };
  let previousEnd = current.end;
  const restore = (forward: boolean) => {
    const target = (forward ? redo : undo).pop();
    if (!target) return;
    (forward ? undo : redo).push(snapshot());
    current = target;
    lastType = "";
    area.value = current.value;
    area.setSelectionRange(current.start, current.end);
    save();
  };
  return { before, record, restore };
}

export function markdownInput(
  area: HTMLTextAreaElement,
  options: { unit: string; width: number },
  history: ReturnType<typeof editHistory>,
  close: () => void,
) {
  const run = (event: Event | null, change?: Change) => {
    if (
      !change ||
      (event && !event.cancelable) ||
      area.disabled ||
      area.readOnly
    )
      return;
    event?.preventDefault();
    event?.stopPropagation();
    const { from, to, text, start, end } = change;
    if (area.value.slice(from, to) === text) return;
    history.before();
    const direction = area.selectionDirection;
    area.setRangeText(text, from, to, "end");
    area.setSelectionRange(start, end, direction);
    history.record();
    close();
  };
  const restore = (event: Event, forward: boolean) => {
    if (!event.cancelable || area.disabled || area.readOnly) return;
    event.preventDefault();
    event.stopPropagation();
    history.restore(forward);
    close();
  };
  const shiftIndent = (back: boolean, event: Event | null = null) =>
    run(
      event,
      indent(
        area.value,
        area.selectionStart,
        area.selectionEnd,
        back,
        options.unit,
        options.width,
      ),
    );
  return {
    shiftIndent,
    beforeinput(event: InputEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if (
        event.inputType === "historyUndo" ||
        event.inputType === "historyRedo"
      )
        return restore(event, event.inputType === "historyRedo");
      history.before();
      if (
        event.inputType === "insertLineBreak" ||
        event.inputType === "insertParagraph"
      )
        run(event, newline(area.value, area.selectionStart, area.selectionEnd));
    },
    keydown(event: KeyboardEvent) {
      if (event.altKey || event.isComposing || event.defaultPrevented) return;
      const { value, selectionStart: a, selectionEnd: b } = area;
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        if (key === "z" || (event.ctrlKey && key === "y"))
          return restore(event, event.shiftKey || key === "y");
        if (event.shiftKey || (key !== "b" && key !== "i")) return;
        const mark = key === "b" ? "**" : "*";
        const n = mark.length;
        const selected = value.slice(a, b);
        if (
          a >= n &&
          value.slice(a - n, a) === mark &&
          value.slice(b, b + n) === mark
        )
          run(event, replace(a - n, b + n, selected, a - n, b - n));
        else run(event, replace(a, b, mark + selected + mark, a + n, b + n));
      } else if (event.key === "Tab") shiftIndent(event.shiftKey, event);
      else if (event.key === "Enter") {
        if (event.shiftKey) run(event, replace(a, b, "\n"));
        else run(event, newline(value, a, b));
      }
    },
  };
}
