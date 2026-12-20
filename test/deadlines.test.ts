import test from "node:test";
import assert from "node:assert/strict";
import { deadline, pendingTasks } from "../src/deadlines";
import { summarize } from "../src/core";
test("deadlines count local calendar days and ignore unrelated dates", () => {
  const now = "2024-03-01";
  for (const s of ["📅 2024-02-28", "[due:: 2024-02-28]", "(due::2024-02-28)"])
    assert.deepEqual(deadline("call " + s, now), {
      title: "call",
      due: "2024-02-28",
      late: 2,
    });
  for (const s of [
    "⏳ 2024-02-01",
    "2024-01-01",
    "[created:: 2024-01-01]",
    "📅 2024-02-30",
    "📅 2024-03-01",
    "📅 2024-03-02",
  ])
    assert.equal(deadline(s, now).late, 0);
});
test("oldest overdue tasks lead within the 30 day window only", () => {
  const rows = new Map([
    [
      "2026-12-19",
      summarize(
        "- [x] done 📅 2026-12-03\n- [ ] next\n- [/] started 📅 2026-12-18",
      ),
    ],
    ["2026-11-20", summarize("- [ ] first [due:: 2026-12-12]")],
    ["2026-11-19", summarize("- [ ] old 📅 2026-11-30")],
  ]);
  assert.deepEqual(
    pendingTasks([...rows.keys()], rows, "2026-12-19", "2026-11-20").map(
      (t) => t.title,
    ),
    ["first", "started", "next"],
  );
});
