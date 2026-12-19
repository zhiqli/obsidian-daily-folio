import test from "node:test";
import assert from "node:assert/strict";
import {
  append,
  builtin,
  day,
  key,
  range,
  shift,
  summarize,
  template,
  checkFolder,
} from "../src/core";
test("strict dates and paths", () => {
  assert.equal(key("daily/2024-02-29.md", "daily"), "2024-02-29");
  for (const file of ["2025-02-29", "other", "foo/2024-01-01", "2024-1-01"])
    assert.equal(key("daily/" + file + ".md", "daily"), "");
  for (const path of ["../daily", ".git", "/daily", "a//b", "a/../b"])
    assert(!checkFolder(path));
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
});
test("empty template, user text and Dataview", () => {
  const base =
    template(builtin, "2026-01-01") +
    '\n## 📸 历史上的今天\n```dataview\nFROM "daily"\n```\n';
  assert.equal(summarize(base).count, 0);
  const raw = append(append(base, 1, "Hello"), 0, "[[Book]]");
  assert.deepEqual(summarize(raw).parts, ["Book", "Hello", ""]);
  assert(raw.endsWith(base.slice(base.indexOf("## 📸"))));
  assert.throws(() => template("<% include %>", day()));
  assert.throws(() => append(base, 0, "   "));
  assert.throws(() => append(base + builtin, 0, "x"));
  assert.throws(() => append(base + "\n~~~js", 1, "test"));
});
test("legacy content and CRLF survive", () => {
  const orig = "## old\r\n![[x.jpg]]\r\n";
  const r = append(orig, 1, "first\nsecond");
  assert(r.startsWith(orig));
  assert(!/(?<!\r)\n/.test(r));
  assert.equal(summarize(r).photo, "x.jpg");
});
test("ten thousand notes use a bounded DOM window", () => {
  for (let i = 0; i < 10000; i++) {
    const [a, b] = range(i * 200, 800, 200, 10000);
    assert(a <= i && b > i && b - a <= 10);
  }
});
import { editable, replacePart, previewSections, readable } from "../src/core";
test("edit only selected body and preserve original whitespace, reminder and query", () => {
  const raw = [
    "---",
    "type: journal",
    "---",
    "---",
    "## 📖 [[记录]]",
    "",
    "## 📝 [[随想]]",
    "> [!warning] 情绪稳定",
    "",
    "- **old**",
    "- [[Book]]",
    "",
    "## 📸 历史上的今天",
    "```dataview",
    'FROM "daily"',
    "```",
  ].join("\r\n");
  assert.equal(editable(raw, 1)?.value, "- **old**\n- [[Book]]");
  assert.equal(
    replacePart(raw, 1, "- updated\n- [[Book]]"),
    raw.replace("**old**", "updated"),
  );
  assert.equal(
    replacePart(raw, 0, "new"),
    raw.replace("## 📝", "new\r\n\r\n## 📝"),
  );
  assert.deepEqual(previewSections(raw), ["", "- **old**\r\n- [[Book]]", ""]);
  assert(!readable(raw).includes("FROM"));
  assert.throws(() => replacePart(raw + "\n## 随想", 1, "test"));
});
import { sectionsOf, inferSections, builtinFor, rowAt } from "../src/core";
test("personal headings are inferred from repeated local headings and fully configurable", () => {
  const names = sectionsOf("## 📚 [[Books]]\nWork\nNotes");
  assert.deepEqual(
    inferSections([[...names, "📸 历史上的今天"], names, names]),
    names,
  );
  const raw = append(
    template(builtinFor(names), "2026-12-19"),
    2,
    "new",
    names,
  );
  assert.deepEqual(previewSections(raw, names), ["", "", "new", ""]);
  assert.deepEqual(summarize(raw, names).parts, ["", "", "new", ""]);
  const edited = replacePart(raw, 0, "Book", names);
  assert.equal(editable(edited, 0, names)?.value, "Book");
  assert.equal(editable(edited, 2, names)?.value, "new");
  assert(!edited.includes("碎碎念"));
  assert.throws(() => sectionsOf("Books\n📚 [[Books]]"));
});
test("variable heights and rapid scrollbar jumps clamp to real rows", () => {
  const offsets = [0];
  for (let i = 0; i < 10000; i++)
    offsets.push(offsets.at(-1)! + (i % 17 ? 170 : 4000));
  for (let i = 0; i < 10000; i++) {
    const j = (i * 7127) % 10000;
    assert.equal(rowAt(offsets, offsets[j]), j);
    assert.equal(rowAt(offsets, offsets[j + 1] - 0.1), j);
  }
  assert.equal(rowAt(offsets, Infinity), 9999);
  assert.equal(rowAt(offsets, -5), 0);
});
import { monthExcerpt } from "../src/core";
test("month view skips headings, properties and empty sections; preserves inline formatting", () => {
  const templateText = template(builtin, "2026-12-19");
  assert.deepEqual(monthExcerpt(templateText), ["暂无正文"]);
  const raw = append(
    templateText,
    1,
    "- **正文**\n- [[双链]]\n- [文章](https://example.com)",
  );
  assert.deepEqual(monthExcerpt(raw), [
    "**正文**",
    "[[双链]]",
    "[文章](https://example.com)",
  ]);
  assert.deepEqual(monthExcerpt(append(raw, 0, "- 阅读内容")), [
    "阅读内容",
    "**正文**",
  ]);
  assert.deepEqual(
    monthExcerpt(
      '## 📖 [[阅读]]\n## 📝 [[想法]]\n- 真的正文\n## 历史上的今天\n```dataview\nFROM "daily"\n```',
    ),
    ["真的正文"],
  );
  assert.deepEqual(monthExcerpt("## 图片\n![[x.jpg]]"), ["含附件"]);
});
