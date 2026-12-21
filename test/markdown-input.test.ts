import test from "node:test";
import assert from "node:assert/strict";
import { indent, newline, indentation } from "../src/markdown-input";
import { append, editable } from "../src/core";

test("continue only Markdown containers, including nested tasks and quotes", () => {
  for (const [text, expected] of [
    ["- 一", "\n- "],
    ["* 一", "\n* "],
    ["+ 一", "\n+ "],
    ["\t- [x] 一", "\n\t- [ ] "],
    ["09. 一", "\n10. "],
    ["12) 测试", "\n13) "],
    ["> 1. [/] 一", "\n> 2. [ ] "],
    ["> 摘录", "\n> "],
    ["- ", ""],
    ["> - [ ] ", "> "],
    ["> ", ""],
    ["    code", "\n    "],
    ["~~~md\n- code", "\n"],
    ["~~~md\n- code\n~~~\n- 一", "\n- "],
  ])
    assert.equal(newline(text, text.length, text.length)?.text, expected, text);
  assert.equal(newline("普通段落", 4, 4), undefined);
  assert.equal(newline("- 甲乙", 3, 3)?.text, "\n- ");
});
test("indent a selection and preserve its boundary and the first saved indent", () => {
  const block = "- a\n- b\n- c";
  const result = indent(block, 0, 8, false, "  ", 2);
  assert.equal(result.text, "  - a\n  - b");
  const next = result.text + block.slice(result.to);
  assert.equal(next.slice(result.end), "- c");
  const back = indent(next, result.start, result.end, true, "  ", 2);
  assert.equal(back.text + next.slice(back.to), block);
  assert.equal(
    editable(append("## A\n", 0, next, ["A"]), 0, ["A"])?.value,
    next,
  );
  assert.equal(indent("> - item", 5, 5, false, "\t", 4).text, "> \t- item");
});
test("honor space indentation and custom width from the active vault", async () => {
  const options = await indentation({
    configDir: "config",
    adapter: {
      read: async (path) => {
        assert.equal(path, "config/app.json");
        return '{"useTab":false,"tabSize":2}';
      },
    },
  });
  assert.deepEqual(options, { unit: "  ", width: 2 });
});
