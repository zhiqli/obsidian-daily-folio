import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import { Edits, cooldown, type Risk } from "../src/sync/protection";
import { localVault } from "../src/sync/local";
import {
  blobId,
  decode,
  encode,
  emptyState,
  Paused,
  type Report,
} from "../src/sync/model";
import { synchronize, type Run } from "../src/sync/run";

type Decision = "local" | "remote" | "cancel";

async function example(
  initial: Record<string, string>,
  options: { atomic?: boolean } = {},
) {
  const disk = new Map(Object.entries(initial));
  const cloud = new Map(Object.entries(initial));
  const mtimes = new Map<string, number>();
  for (const path of disk.keys()) mtimes.set(path, 1);
  const objects = new Map<string, Uint8Array<ArrayBuffer>>();
  const state = emptyState();
  state.initialized = true;
  for (const [path, text] of cloud) {
    const id = await blobId(encode(text));
    state.base.set(path, id);
    objects.set(id, encode(text));
  }
  const h = {
    open: new Set<string>(),
    head: "h",
    edits: new Edits(),
    writes: [] as string[],
    backups: [] as { path: string; content: string; source: string }[],
    events: [] as string[],
    confirms: [] as Report[],
    answer: "local" as Decision,
    confirmAnswer: "merge" as "merge" | "cancel",
    hook: (_at: string) => {},
  };
  const setMtime = (path: string, value: number) => mtimes.set(path, value);
  const app: any = {
    workspace: { getLeavesOfType: () => [] },
    vault: {
      configDir: ".obsidian",
      adapter: {
        list: async () => ({
          files: [...disk.keys()],
          folders: [],
        }),
        exists: async (path: string) => disk.has(path),
        stat: async (path: string) =>
          disk.has(path)
            ? {
                type: "file",
                mtime: mtimes.get(path) ?? 1,
                size: encode(disk.get(path)!).length,
              }
            : null,
        readBinary: async (path: string) => encode(disk.get(path)!).buffer,
      },
      getFileByPath: (path: string) => (disk.has(path) ? { path } : null),
      createBinary: async (path: string, bytes: ArrayBuffer) => {
        assert(!disk.has(path));
        h.writes.push("create:" + path);
        disk.set(path, decode(new Uint8Array(bytes)));
      },
      process: async (
        file: { path: string },
        transform: (old: string) => string,
      ) => {
        h.hook("process");
        const next = transform(disk.get(file.path) ?? "");
        h.writes.push("process:" + file.path);
        disk.set(file.path, next);
        return next;
      },
    },
    fileManager: {
      trashFile: async () => {
        throw Error("sync must not trash local files");
      },
    },
  };
  const store = {
    backup: async (
      path: string,
      bytes: Uint8Array<ArrayBuffer>,
      source = "本地",
    ) => {
      h.hook("backup");
      h.backups.push({ path, content: decode(bytes), source });
    },
  };
  async function sync(manual = false) {
    const resolved = new Set<string>();
    const protection = h.edits.begin(
      (path) => h.open.has(path),
      async (rows: Risk[]) => {
        h.events.push("review");
        h.hook("review");
        if (h.answer === "cancel") throw new Paused("cancel");
        return new Map(
          rows.map((row) => [row.path, h.answer as "local" | "remote"]),
        );
      },
      manual,
    );
    protection.pending = () => h.events.push("pending");
    const run: Run = {
      protection,
      resolved,
      state,
      local: localVault(
        app,
        store as any,
        () => {},
        async () => {},
        protection.check,
        options.atomic === false ? undefined : app.vault.process,
      ),
      remote: {
        snapshot: async () => {
          const files = new Map<string, string>();
          for (const [path, text] of cloud) {
            const bytes = encode(text);
            const id = await blobId(bytes);
            objects.set(id, bytes);
            files.set(path, id);
          }
          return { head: h.head, files };
        },
        verifyHead: async (head: string) => {
          h.hook("verify");
          if (h.head !== head) throw new Paused("changed head");
        },
        read: async (id: string) => {
          h.hook("download");
          return objects.get(id)!;
        },
        publish: async (
          head: string,
          changes: Map<string, string | null>,
          load: (path: string) => Promise<Uint8Array<ArrayBuffer>>,
          _message: string,
          validate?: () => Promise<void>,
        ) => {
          const next = new Map<string, string | null>();
          for (const [path, id] of changes)
            next.set(path, id ? decode(await load(path)) : null);
          h.hook("commit");
          await validate?.();
          assert.equal(head, h.head);
          for (const [path, text] of next)
            if (text === null) cloud.delete(path);
            else cloud.set(path, text);
          h.head += "!";
          return h.head;
        },
      },
      rules: "",
      check: () => {},
      save: async () => {},
      daily: () => true,
      device: "mock",
      branch: "main",
      progress: () => {},
      confirm: async (report: Report) => {
        h.confirms.push(report);
        if (h.confirmAnswer === "cancel") throw Error("cancel");
        return "merge";
      },
    };
    const result = await synchronize(run);
    return { ...result, waiting: protection.waiting, resolved };
  }
  return { h, disk, cloud, sync, state, setMtime };
}

test("automatic sync waits at 4:59 and proceeds at 5:00 for local and remote changes", async (t) => {
  const t0 = 1_000_000_000;
  t.mock.timers.enable({ apis: ["Date"], now: t0 });
  const { h, disk, cloud, sync, state, setMtime } = await example({
    "a.md": "a0",
    "b.md": "b0",
  });
  const baseA = state.base.get("a.md")!;
  const baseB = state.base.get("b.md")!;
  disk.set("a.md", "a1");
  cloud.set("b.md", "b1");
  setMtime("a.md", t0);
  setMtime("b.md", t0);
  let saved: [string, number][] = [];
  h.edits = new Edits([], (entries) => {
    saved = entries;
  });
  h.edits.changed("a.md");
  h.edits.changed("b.md");
  t.mock.timers.tick(cooldown - 1000);
  h.edits = new Edits(saved);
  const wait = await sync(false);
  assert.equal(wait.waiting.get("a.md"), "等待冷却");
  assert.equal(wait.waiting.get("b.md"), "等待冷却");
  assert.equal(cloud.get("a.md"), "a0");
  assert.equal(disk.get("b.md"), "b0");
  assert.equal(state.base.get("a.md"), baseA);
  assert.equal(state.base.get("b.md"), baseB);
  t.mock.timers.tick(1000);
  h.edits = new Edits(saved);
  const done = await sync(false);
  assert.equal(done.waiting.size, 0);
  assert.equal(cloud.get("a.md"), "a1");
  assert.equal(disk.get("b.md"), "b1");
  assert.notEqual(state.base.get("a.md"), baseA);
  assert.notEqual(state.base.get("b.md"), baseB);
});

test("manual sync at 0 seconds uploads all safe local edits and applies remote updates", async (t) => {
  const t0 = 1_000_000_000;
  t.mock.timers.enable({ apis: ["Date"], now: t0 });
  const { h, disk, cloud, sync, state, setMtime } = await example({
    "a.md": "old",
    "b.md": "old",
    "c.md": "old",
  });
  const baseA = state.base.get("a.md")!;
  const baseC = state.base.get("c.md")!;
  disk.set("a.md", "a-local");
  disk.set("b.md", "b-local");
  cloud.set("c.md", "c-remote");
  for (const path of ["a.md", "b.md", "c.md"]) {
    setMtime(path, t0);
    h.edits.changed(path);
  }
  const held = await sync(false);
  for (const path of ["a.md", "b.md", "c.md"])
    assert.equal(held.waiting.get(path), "等待冷却");
  assert.equal(cloud.get("a.md"), "old");
  assert.equal(disk.get("c.md"), "old");
  const done = await sync(true);
  assert.equal(done.waiting.size, 0);
  assert.equal(cloud.get("a.md"), "a-local");
  assert.equal(cloud.get("b.md"), "b-local");
  assert.equal(disk.get("c.md"), "c-remote");
  assert.equal(done.uploaded, 2);
  assert.notEqual(state.base.get("a.md"), baseA);
  assert.notEqual(state.base.get("c.md"), baseC);
  assert.deepEqual([...done.resolved].sort(), ["a.md", "b.md", "c.md"]);
});

test("manual sync skips open, editing or draft-protected files with reasons and keeps their baseline", async (t) => {
  const t0 = 1_000_000_000;
  t.mock.timers.enable({ apis: ["Date"], now: t0 });
  const initial = {
    "open.md": "old",
    "edit.md": "old",
    "draft.md": "old",
    "safe.md": "old",
  };
  const { h, disk, cloud, sync, state, setMtime } = await example(initial);
  const bases = new Map(state.base);
  for (const path of Object.keys(initial)) {
    disk.set(path, path + "-local");
    setMtime(path, t0);
    h.edits.changed(path);
  }
  for (const path of ["open.md", "edit.md", "draft.md"]) h.open.add(path);
  const skipped = await sync(true);
  for (const path of ["open.md", "edit.md", "draft.md"]) {
    assert.equal(skipped.waiting.get(path), "文件已打开或有草稿");
    assert.equal(cloud.get(path), "old");
    assert.equal(disk.get(path), path + "-local");
    assert.equal(state.base.get(path), bases.get(path));
    assert(!skipped.resolved.has(path));
  }
  assert.equal(skipped.waiting.has("safe.md"), false);
  assert.equal(cloud.get("safe.md"), "safe.md-local");
  assert(skipped.resolved.has("safe.md"));
  h.open.clear();
  const resumed = await sync(true);
  assert.equal(resumed.waiting.size, 0);
  for (const path of ["open.md", "edit.md", "draft.md"])
    assert.equal(cloud.get(path), path + "-local");
  assert.equal(resumed.uploaded, 3);
});

test("manual sync still rejects abnormal modification timestamps", async (t) => {
  const t0 = 1_000_000_000;
  t.mock.timers.enable({ apis: ["Date"], now: t0 });
  const { h, disk, cloud, sync, state, setMtime } = await example({
    "p.md": "old",
  });
  const base = state.base.get("p.md")!;
  disk.set("p.md", "new");
  setMtime("p.md", t0 + 60000);
  const result = await sync(true);
  assert.equal(result.waiting.get("p.md"), "修改时间异常");
  assert.equal(cloud.get("p.md"), "old");
  assert.equal(state.base.get("p.md"), base);
});

test("manual sync still requires review, backups and explicit choice for conflicts", async (t) => {
  const t0 = 1_000_000_000;
  t.mock.timers.enable({ apis: ["Date"], now: t0 });
  const { h, disk, cloud, sync, state, setMtime } = await example({
    "p.md": "base",
  });
  const base = state.base.get("p.md")!;
  disk.set("p.md", "local");
  cloud.set("p.md", "remote");
  setMtime("p.md", t0);
  h.edits.changed("p.md");
  h.answer = "cancel";
  await assert.rejects(sync(true), /cancel/);
  assert.deepEqual(h.events, ["pending", "review"]);
  assert.equal(h.backups.length, 2);
  assert.deepEqual(
    h.backups.map((row) => row.content),
    ["local", "remote"],
  );
  assert.equal(h.writes.length, 0);
  assert.equal(disk.get("p.md"), "local");
  assert.equal(cloud.get("p.md"), "remote");
  assert.equal(state.base.get("p.md"), base);
  h.answer = "remote";
  const done = await sync(true);
  assert.equal(done.waiting.size, 0);
  assert.equal(disk.get("p.md"), "remote");
  assert.equal(state.base.get("p.md"), await blobId(encode("remote")));
  assert(done.resolved.has("p.md"));
});

test("manual sync still blocks deleting local content for a remote deletion", async (t) => {
  const { h, disk, cloud, sync, state } = await example({ "p.md": "disk" });
  const base = state.base.get("p.md")!;
  cloud.delete("p.md");
  h.answer = "remote";
  await assert.rejects(sync(true), /已阻止本地删除或非原子覆盖/);
  assert.equal(disk.get("p.md"), "disk");
  assert.equal(state.base.get("p.md"), base);
  assert.equal(cloud.has("p.md"), false);
  assert.equal(h.writes.length, 0);
  assert.deepEqual(
    h.backups.map((row) => row.content),
    ["disk", "远端不存在 · p.md"],
  );
});

test("manual sync still blocks non-atomic overwrites and presents the actual reason", async (t) => {
  const { h, disk, cloud, sync, state } = await example(
    { "p.md": "disk" },
    { atomic: false },
  );
  const base = state.base.get("p.md")!;
  cloud.set("p.md", "remote");
  h.answer = "remote";
  await assert.rejects(sync(true), /已阻止本地删除或非原子覆盖/);
  assert.equal(disk.get("p.md"), "disk");
  assert.equal(cloud.get("p.md"), "remote");
  assert.equal(state.base.get("p.md"), base);
  assert.equal(h.writes.length, 0);
  assert.deepEqual(
    h.backups.map((row) => row.content),
    ["disk", "remote"],
  );
});

test("manual sync keeps the 10/11 deletion and 100/101 changed-path review gates", async () => {
  for (const [removed, total, asks] of [
    [10, 100, 0],
    [11, 11, 1],
    [0, 101, 1],
  ] as const) {
    const initial: Record<string, string> = {};
    for (let i = 0; i < removed; i++) initial["r" + i] = "old";
    const { disk, cloud, sync, h } = await example(initial);
    disk.clear();
    for (let i = removed; i < total; i++) disk.set("a" + i, "new");
    const result = await sync(true);
    assert.equal(h.confirms.length, asks, removed + "/" + total);
    if (asks) assert.equal(h.confirms[0].removed.length, removed);
    assert.equal(cloud.size, total - removed);
    assert.equal(result.conflicts, 0);
  }
});

test("settling completed manual paths clears wall time and monotonic cooldown records", (t) => {
  t.mock.method(performance, "now", () => 1000);
  const persisted: [string, number][][] = [];
  const edits = new Edits([], (entries) => persisted.push(entries));
  edits.changed("p.md");
  const before = edits.begin(
    () => false,
    async () => new Map(),
  );
  assert.equal(before.blocked("p.md", "1:5"), "等待冷却");
  edits.settle(["p.md"]);
  assert.deepEqual(persisted.at(-1), []);
  const after = edits.begin(
    () => false,
    async () => new Map(),
  );
  assert.equal(after.blocked("p.md", "1:5"), "");
});
