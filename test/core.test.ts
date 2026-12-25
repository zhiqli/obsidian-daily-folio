import test from "node:test";
import assert from "node:assert/strict";
import {
  append,
  builtinFor,
  day,
  key,
  range,
  shift,
  summarize,
  template,
  checkFolder,
  aliasesOf,
  journalMatcher,
  locateMatch,
  historyDates,
} from "../src/core";
test("historical weeks are centered on earlier anniversaries across year and leap boundaries", () => {
  const dates = [
    "2026-01-02",
    "2025-01-02",
    "2025-01-01",
    "2024-12-30",
    "2024-12-28",
  ];
  assert.deepEqual(historyDates("2026-01-01", dates), ["2025-01-01"]);
  assert.deepEqual(historyDates("2026-01-01", dates, true), [
    "2025-01-02",
    "2025-01-01",
    "2024-12-30",
  ]);
  const leap = ["2023-03-01", "2023-02-28", "2020-02-29"];
  assert.deepEqual(historyDates("2024-02-29", leap), ["2020-02-29"]);
  assert.deepEqual(historyDates("2024-02-29", leap, true), leap);
});
test("journal search finds full paragraphs under old headings without changing write targets", () => {
  const names = ["📖 [[记录]]", "随想"];
  const aliases = aliasesOf("记录 = 📚 [[旧阅读|阅读]]\n随想 = 日日记", names);
  const raw = [
    "---\nhidden: Needle\n---",
    "## 📚 [[旧阅读]]",
    "开头".repeat(200),
    "我记了 **needle (A+)** 和后半段。\n这是同一段。",
    "另一段也有 NEEDLE (A+)",
    "```dataview\nTABLE Needle\n```",
    "## 随想",
    "这里也有 Needle (A+)",
    "## 📖 [[记录]]",
    "现行标题下的内容",
  ].join("\r\n\r\n");
  const date = "2025-04-03";
  const hits = journalMatcher(names, aliases, "Needle (A+)", "记录")(raw, date);
  assert.equal(hits.length, 2);
  assert.deepEqual(
    hits.map((hit) => hit.excerpt?.match),
    ["needle (A+)", "NEEDLE (A+)"],
  );
  assert(hits[0].markdown.includes("这是同一段"));
  assert.equal(
    journalMatcher(names, aliases, "TABLE Needle", "")(raw, date).length,
    0,
  );
  assert.equal(
    journalMatcher(names, aliases, "hidden:", "")(raw, date).length,
    0,
  );
  const scoped = journalMatcher(names, aliases, "", "记录")(raw, date);
  assert.equal(scoped.length, 2);
  assert(scoped[0].markdown.startsWith("开头"));
  assert.equal(scoped[1].markdown, "现行标题下的内容");
  assert.equal(
    journalMatcher(names, aliases, date, "")("## 随想\n", date).length,
    1,
  );
  const written = append("## [[旧阅读]]\n原文\n", 0, "新记录", names);
  assert(written.startsWith("## [[旧阅读]]\n原文\n"));
  assert(written.includes("## 📖 [[记录]]\n\n新记录"));
  assert.throws(() => aliasesOf("随想 = 记录", names), /旧标题重复/);
  assert.throws(() => aliasesOf("未知 = 旧标题", names), /当前栏目/);
});
test("strict dates and paths", () => {
  assert.equal(key("daily/2024-02-29.md", "daily"), "2024-02-29");
  for (const file of ["2025-02-29", "other", "foo/2024-01-01", "2024-1-01"])
    assert.equal(key("daily/" + file + ".md", "daily"), "");
  for (const path of ["../daily", ".git", "/daily", "a//b", "a/../b"])
    assert(!checkFolder(path));
  assert.equal(shift("2024-03-01", -1), "2024-02-29");
});
const configured = ["记录", "随想"];
const builtin = builtinFor(configured);
test("blank settings write only the body and preserve existing headings", () => {
  assert.deepEqual(sectionsOf(""), []);
  assert.equal(
    append(template(builtinFor([]), day()), 0, "我的日记"),
    "我的日记\n",
  );
  const raw = "## 自定义\n原文\n";
  assert.deepEqual(previewSections(raw), [raw.trim()]);
  assert.equal(append(raw, 0, "- [ ] 事项"), raw + "\n- [ ] 事项\n");
  assert.equal(replacePart(raw, 0, "## 自定义\n补写"), "## 自定义\n补写\n");
});
test("empty template, user text and Dataview", () => {
  const base =
    template(builtin, "2026-01-01") +
    '\n## 📸 历史上的今天\n```dataview\nFROM "daily"\n```\n';
  assert.equal(summarize(base, configured).count, 0);
  const raw = append(
    append(base, 1, "Hello", configured),
    0,
    "[[Book]]",
    configured,
  );
  assert.deepEqual(summarize(raw, configured).parts, ["Book", "Hello", ""]);
  assert(raw.endsWith(base.slice(base.indexOf("## 📸"))));
  assert.throws(() => template("<% include %>", day()));
  assert.throws(() => append(base, 0, "   ", configured));
  assert.throws(() => append(base + builtin, 0, "x", configured));
  assert.throws(() => append(base + "\n~~~js", 1, "test", configured));
});
test("legacy content and CRLF survive", () => {
  const orig = "## old\r\n![[x.jpg]]\r\n";
  const r = append(orig, 1, "first\nsecond", configured);
  assert(r.startsWith(orig));
  assert(!/(?<!\r)\n/.test(r));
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
  assert.equal(editable(raw, 1, configured)?.value, "- **old**\n- [[Book]]");
  assert.equal(
    replacePart(raw, 1, "- updated\n- [[Book]]", configured),
    raw.replace("**old**", "updated"),
  );
  assert.equal(
    replacePart(raw, 0, "new", configured),
    raw.replace("## 📝", "new\r\n\r\n## 📝"),
  );
  assert.deepEqual(previewSections(raw, configured), [
    "",
    "- **old**\r\n- [[Book]]",
    "",
  ]);
  assert(!readable(raw).includes("FROM"));
  assert.throws(() => replacePart(raw + "\n## 随想", 1, "test", configured));
});
import { sectionsOf, rowAt } from "../src/core";
test("personal headings are fully configurable", () => {
  const names = sectionsOf("## 📚 [[Books]]\nWork\nNotes");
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
    configured,
  );
  assert.deepEqual(monthExcerpt(raw), [
    "**正文**",
    "[[双链]]",
    "[文章](https://example.com)",
  ]);
  assert.deepEqual(
    monthExcerpt(append(raw, 0, "- 阅读内容", configured), configured),
    ["阅读内容", "**正文**"],
  );
  assert.deepEqual(
    monthExcerpt(
      '## 📖 [[阅读]]\n## 📝 [[想法]]\n- 真的正文\n## 历史上的今天\n```dataview\nFROM "daily"\n```',
    ),
    ["真的正文"],
  );
  assert.deepEqual(monthExcerpt("## 图片\n![[x.jpg]]"), ["含附件"]);
});

import { weekStart, heatWindow } from "../src/core";
import { coverOf, withCover } from "../src/covers";
test("heatmap runs Monday to Sunday, including year and leap boundaries", () => {
  assert.equal(weekStart("2027-01-03"), "2026-12-28");
  const days = heatWindow("2024-02-29", "2024-02-29");
  assert.equal(days.length, 140);
  assert.equal(days.at(-1), "2024-03-03");
  assert.equal(days.at(-7), "2024-02-26");
  assert.deepEqual(heatWindow("2024-02-29", days[1]), days);
  assert.equal(heatWindow("2024-02-29", "2023-01-01").at(-1), "2023-01-01");
});
test("covers preserve unrelated metadata, line endings, body and counts", () => {
  const base =
    "---\r\ntitle: Hi\r\ntags:\r\n  - journal\r\n---\r\n## 随想\r\n![[a.jpg]]";
  const path = "photos/晚 霞.jpg";
  const covered = withCover(base, path);
  assert.equal(coverOf(covered), path);
  assert.equal(summarize(covered).cover, path);
  assert.equal(summarize(covered).count, summarize(base).count);
  assert.equal(withCover(withCover(covered, "B.png"), ""), base);
  assert.equal(coverOf(withCover("Body", path)), path);
  assert.equal(coverOf("Body\n---\nfolio-cover: [[b.jpg]]\n---"), "");
  for (const unsafe of [
    "https://a/b.png",
    "../img.png",
    "a\n.jpg",
    "bad]]name.jpeg",
    "a.md",
  ])
    assert.throws(() => withCover(base, unsafe));
  for (const unsafe of [
    "---\na: b\n",
    "---\nfolio-cover: |\n  x\n---",
    "---\nfolio-cover: [[a.png]]\nfolio-cover: [[b.png]]\n---",
  ])
    assert.throws(() => withCover(unsafe, path));
});

import { completeTodo } from "../src/core";
import { taskLine } from "../src/task-line";
test("task composer writes structured Tasks attributes with either notation", () => {
  const fields = {
    title: "整理 [[笔记]]",
    status: "/",
    priority: "high",
    due: "2026-12-23",
    start: "2026-12-20",
    scheduled: "2026-12-21",
    created: "2026-12-19",
    completion: "2026-12-23",
    cancelled: "2026-12-24",
    repeat: "every week when done",
    tags: "#任务 阅读，#任务",
    onCompletion: "delete",
    id: "read01",
    depends: "first, second",
  };
  assert.equal(
    taskLine(fields),
    "- [/] 整理 [[笔记]] #任务 #阅读 ⏫ 📅 2026-12-23 🛫 2026-12-20 ⏳ 2026-12-21 ➕ 2026-12-19 ✅ 2026-12-23 ❌ 2026-12-24 🔁 every week when done 🏁 delete 🆔 read01 ⛔ first,second",
  );
  const dv = taskLine({
    ...fields,
    format: "dataview",
    status: "custom",
    marker: ">",
  });
  assert(
    dv.startsWith(
      "- [>] 整理 [[笔记]] #任务 #阅读 [priority:: high] [due:: 2026-12-23]",
    ),
  );
  assert(
    dv.endsWith(
      "[repeat:: every week when done] [onCompletion:: delete] [id:: read01] [dependsOn:: first,second]",
    ),
  );
  assert.throws(() => taskLine({ ...fields, due: "2026-02-29" }));
  assert.throws(() => taskLine({ ...fields, depends: fields.id }));
});

test("Tasks completion can expand or remove precisely one source line", () => {
  const raw = "before\r\n  - [/] 回顾 🔁 every day\r\nafter\r\n";
  const [task] = summarize(raw).todos;
  assert.equal(task.inProgress, true);
  assert.throws(() => completeTodo(raw.replace("[/]", "[ ]"), task));
  assert.equal(
    completeTodo(raw, task, (line) => {
      assert.equal(line, "  - [/] 回顾 🔁 every day");
      return "  - [ ] 回顾 🔁 every day\n  - [x] 回顾 🔁 every day";
    }),
    "before\r\n  - [ ] 回顾 🔁 every day\r\n  - [x] 回顾 🔁 every day\r\nafter\r\n",
  );
  assert.equal(
    completeTodo(raw, task, () => ""),
    "before\r\nafter\r\n",
  );
});

test("pending tasks exclude metadata, comments, code, empty and completed items", () => {
  const raw = [
    "---",
    "tags:",
    "- [ ] yaml",
    "---",
    "~~~",
    "- [ ] fenced",
    "~~~",
    "%%",
    "- [ ] hidden",
    "%%",
    "<!--",
    "- [ ] comment",
    "-->",
    "- [ ] ",
    "- [x] done",
    "- [-] cancelled",
    "## 记录",
    "- [ ] one",
    "  * [ ] two",
    "2. [ ] one",
    "plain [ ]",
  ].join("\r\n");
  const tasks = summarize(raw).todos;
  assert.deepEqual(
    tasks.map((t) => t.text),
    ["one", "two", "one"],
  );
  assert.equal(completeTodo(raw, tasks[2]), raw.replace("2. [ ]", "2. [x]"));
  assert.throws(() => completeTodo(raw.replace("two", "new"), tasks[1]));
  assert.throws(() => completeTodo(completeTodo(raw, tasks[1]), tasks[1]));
});

test("search retains one-based Markdown positions across hidden lines and soft wraps", () => {
  const raw = [
    "---",
    "name: hidden",
    "---",
    "## 旧阅读",
    "今天是 dateformat 那年今日",
    "```dataview",
    "TABLE needle",
    "```",
    "> ```tasks",
    "> needle",
    "> ```",
    "   起始   🪴",
    "  **needle",
    "  two** needle two",
    "",
    "2024 是字面日期",
  ].join("\r\n");
  const date = "2026-01-03";
  const find = (word: string) =>
    journalMatcher(["阅读"], [["阅读", "旧阅读"]], word, "阅读")(raw, date);
  const hits = find("needle two");
  assert.equal(hits.length, 1);
  assert.deepEqual(hits[0].target?.start, { line: 12, column: 4 });
  assert.deepEqual(hits[0].target?.first, { line: 13, column: 5 });
  assert.equal(find("2024")[0].target?.first.line, 16);
  for (const word of ["", "2026", "2026-01", date]) {
    const [block] = find(word);
    assert.equal(block.excerpt, undefined);
    assert.deepEqual(block.target?.first, { line: 12, column: 4 });
  }
  assert.equal(journalMatcher([], [], date, "")("", date)[0].target, undefined);
});

test("rematching never infers which duplicate survived or follows text into another section", () => {
  for (const word of ["needle", ""]) {
    const find = (raw: string) =>
      journalMatcher(["记录", "其他"], [], word, "")(raw, "2026-01-03");
    const one = "## 记录\nneedle one";
    const repeated = find(one + "\n\n" + one);
    const only = find(one);
    assert.equal(
      locateMatch(repeated[1], repeated, true)?.target?.first.line,
      5,
    );
    assert.equal(locateMatch(repeated[0], only, false), undefined);
    assert.equal(locateMatch(only[0], repeated, false), undefined);
    assert.equal(
      locateMatch(only[0], find(one + " changed"), false),
      undefined,
    );
    assert.equal(
      locateMatch(only[0], find("## 其他\nneedle one"), false),
      undefined,
    );
    assert.equal(
      locateMatch(only[0], find("\n\n" + one), false)?.target?.first.line,
      4,
    );
  }
});

test("template diagnostics distinguish examples from macros without executing either", () => {
  assert.throws(
    () =>
      template("a\r\nb\r\n<% tp.date.now() %>\r\n<%* await foo() %>", day()),
    /第 3、4 行含 Templater 标记，拾日无法套用。请保留原件，另存静态副本。仅日记日期可改用 {{date}}。原设置已保留。/,
  );
  for (const raw of [
    "<%",
    "示例 <% tp.date.now() %>",
    "~~~js\n<% tp.date.now() %>\n~~~",
    "`<script>`",
  ])
    assert.throws(() => template(raw, day()), /发现受限标记，示例也会触发/);
  for (const raw of ["<ScRiPt src='x'>", "</SCRIPT>"])
    assert.throws(() => template(raw, day()), /script 脚本/);
  for (const raw of ["{{time}}", "{{ date }}"])
    assert.throws(() => template(raw, day()), /双花括号/);
});

test("macro diagnostics retain opening lines across multiline bodies and distinguish literal examples", () => {
  const real =
    "日记\r\n<%*\r\nconst a = 2\r\n%>\r\n<%\r\ntp.date.now()\r\n%> #example\r\n#example <% tp.date.now() %>";
  assert.throws(() => template(real, day()), /第 2、5、8 行含 Templater 标记/);
  for (const text of [
    "Example: <% tp.date.now() %>",
    "示例 <%*\nconst a = 2\n%>",
    "<%*",
    "<% tp.date.now()",
    "<% foo %>",
  ]) {
    assert.throws(
      () => template(text, day()),
      /第 1 行发现受限标记，示例也会触发/,
    );
  }
  assert.throws(
    () => template("<%\n<% tp.date.now() %>", day()),
    /第 1 行发现受限标记[\s\S]*第 2 行含 Templater/,
  );
});
