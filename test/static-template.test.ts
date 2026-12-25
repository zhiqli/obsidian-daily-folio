import { test } from "node:test";
import assert from "node:assert/strict";
import { renderTemplate, StaticOffer } from "../src/static-template";

const d = "2024-02-29";
const date = `date: <% moment(tp.file.title,'YYYY-MM-DD').format("dddd, MMMM DD, YYYY") %>`;
const weather = 'weather: <%tp.file.include("[[weather]]")%>';
const header = (s: string) => "---\ntype: 日记\n" + s + "\n---\n";
test("only exact top-level static fields are offered, preserving Markdown and line numbers", () => {
  for (const [fields, result, location] of [
    [date, "date: " + d, "第 3 行"],
    [weather, "weather:", "第 3 行"],
    [date + "\n" + weather, "date: " + d + "\nweather:", "第 3、4 行"],
  ]) {
    const body = "\n## 日志\n\n```dataview\nTABLE date, weather\n```\n";
    const raw = (header(fields) + body).replaceAll("\n", "\r\n");
    assert.throws(
      () => renderTemplate(raw, d, false),
      (e: unknown) =>
        e instanceof StaticOffer && e.message.startsWith(location),
    );
    assert.equal(
      renderTemplate(raw, d, true),
      (header(result) + body).replaceAll("\n", "\r\n"),
    );
  }
});
test("static mode rejects duplicates, variants, unsafe extras and misplaced values", () => {
  assert.throws(
    () => renderTemplate(header("date: today\ndate: yesterday"), d, true),
    /第 3、4 行/,
  );
  for (const raw of [
    header(date + "\ndate: today"),
    header('"weather": x\n' + weather),
    header(weather + "\n" + weather),
    header("a: 1\na: 2\n" + date),
    header("nested:\n  " + weather),
    header(date + "\n  continued"),
    date,
    header("type2: example") + weather,
    header(weather.replace("weather]]", "note]]")),
    header(date.replace("dddd", "ddd")),
    header(date + " # comment"),
    header(date).slice(0, -4),
    ...[
      "<% tp.file.title %>",
      "{{time}}",
      "{{unknown}}",
      "</script>",
      "<script>",
      "<%* %>",
      weather,
    ].map((extra) => header(date) + extra),
  ]) {
    for (const enabled of [false, true])
      assert.throws(
        () => renderTemplate(raw, d, enabled),
        (e: unknown) => e instanceof Error && !(e instanceof StaticOffer),
      );
  }
});
