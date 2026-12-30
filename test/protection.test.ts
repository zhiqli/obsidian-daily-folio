import test from "node:test";
import assert from "node:assert/strict";
import "fake-indexeddb/auto";
import {
  Edits,
  cooldown,
  riskPaths,
  type Risk,
} from "../src/sync/protection";
import { DeviceStore, localVault } from "../src/sync/local";
import {
  blobId,
  encode,
  decode,
  emptyState,
  Paused,
  Timeout,
} from "../src/sync/model";
import { synchronize, type Run } from "../src/sync/run";

const p = "2026-12-17.md",
  other = "2026-12-18.md";
async function example(atomic = true) {
  const disk = new Map([[p, "disk"]]),
    cloud = new Map([[p, "disk"]]),
    objects = new Map();
  const state = emptyState();
  state.initialized = true;
  const base = await blobId(encode("disk"));
  state.base.set(p, base);
  const h = {
    open: false,
    mtime: 1,
    head: "h",
    edits: new Edits(),
    writes: 0,
    reads: 0,
    lists: 0,
    backups: [] as string[],
    events: [] as string[],
    answer: "cancel",
    hook: (_at: string) => {},
  };
  const app: any = {
    workspace: { getLeavesOfType: () => [] },
    vault: {
      configDir: ".obsidian",
      adapter: {
        list: async () => {
          h.lists++;
          return { files: [...disk.keys()], folders: [] };
        },
        exists: async (x: string) => disk.has(x),
        stat: async (x: string) =>
          disk.has(x)
            ? {
                type: "file",
                mtime: x === p ? h.mtime : 1,
                size: disk.get(x)!.length,
              }
            : null,
        readBinary: async (x: string) => {
          h.reads++;
          return encode(disk.get(x)!).buffer;
        },
      },
      getFileByPath: (path: string) => (disk.has(path) ? { path } : null),
      createBinary: async (x: string, b: ArrayBuffer) => {
        assert(!disk.has(x));
        h.writes++;
        disk.set(x, decode(new Uint8Array(b)));
      },
      process: async (f: any, cb: any) => {
        h.hook("process");
        const next = cb(disk.get(f.path));
        disk.set(f.path, next);
        h.writes++;
      },
    },
    fileManager: {
      trashFile: async (f: any) => {
        disk.delete(f.path);
        h.writes++;
      },
    },
  };
  const store = {
    backup: async (_x: string, b: Uint8Array<ArrayBuffer>) => {
      h.hook("backup");
      h.backups.push(decode(b));
    },
  };
  async function sync() {
    const protection = h.edits.begin(
      (x) => h.open && x === p,
      async (rows: Risk[]) => {
        h.events.push("review");
        h.hook("review");
        if (h.answer === "cancel") throw new Paused("cancel");
        return new Map(
          rows.map((r) => [r.path, h.answer as "local" | "remote"]),
        );
      },
    );
    protection.pending = () => h.events.push("pending");
    const run: Run = {
      protection,
      state,
      local: localVault(
        app,
        store as any,
        () => {},
        async () => {},
        protection.check,
        atomic ? app.vault.process : undefined,
      ),
      remote: {
        snapshot: async () => {
          const files = new Map();
          for (const [x, s] of cloud) {
            const bytes = encode(s),
              id = await blobId(bytes);
            objects.set(id, bytes);
            files.set(x, id);
          }
          return { head: h.head, files };
        },
        verifyHead: async (head) => {
          h.hook("verify");
          if (h.head !== head) throw new Paused("changed head");
        },
        read: async (id) => {
          h.hook("download");
          return objects.get(id);
        },
        publish: async (head, changes, load, _message, validate) => {
          const next = new Map();
          for (const [x, id] of changes)
            next.set(x, id ? decode(await load(x)) : null);
          h.hook("commit");
          await validate!();
          assert.equal(head, h.head);
          for (const [x, s] of next)
            if (s === null) cloud.delete(x);
            else cloud.set(x, s);
          return (h.head += "!");
        },
      },
      rules: "",
      check: () => {},
      save: async () => {},
      daily: () => true,
      device: "mock",
      branch: "main",
      progress: () => {},
      confirm: async () => "merge",
    };
    const result = await synchronize(run);
    return { ...result, waiting: protection.waiting };
  }
  return { h, disk, cloud, sync, state, base };
}
test("4:59, restart, 5:00, active editor, rolling saves, future clock and safe retry", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000000000 });
  const { h, disk, cloud, sync, state, base } = await example();
  disk.set(p, "local");
  disk.set(other, "unrelated");
  h.mtime = Date.now();
  let saved: any = [];
  h.edits = new Edits([], (entries) => (saved = entries));
  h.edits.changed(p);
  t.mock.timers.tick(cooldown - 1000);
  h.edits = new Edits(saved);
  assert.equal((await sync()).waiting.get(p), "等待冷却");
  assert.equal(cloud.get(other), "unrelated");
  assert.equal(state.head, undefined);
  assert.equal(state.base.get(p), base);
  t.mock.timers.tick(1000);
  h.open = true;
  assert.match((await sync()).waiting.get(p)!, /打开/);
  h.open = false;
  for (let i = 0; i < 4; i++) {
    h.mtime = Date.now();
    t.mock.timers.tick(120000);
    assert.equal((await sync()).waiting.size, 1);
  }
  assert.equal(cloud.get(p), "disk");
  h.mtime = Date.now() + 60000;
  assert.match((await sync()).waiting.get(p)!, /异常/);
  t.mock.timers.tick(cooldown + 60000);
  assert.equal((await sync()).waiting.size, 0);
  assert.equal(cloud.get(p), "local");
  assert.equal(h.writes, 0);
});
test("unchanged scans reuse cached bytes without an extra enumeration", async () => {
  const { h, sync } = await example();
  await sync();
  await sync();
  assert.equal(h.reads, 1);
  assert.equal(h.lists, 2);
  assert.equal(h.writes, 0);
});
for (const kind of ["edit", "delete", "create", "both"]) {
  test("protect both directions and original base · " + kind, async () => {
    const { h, disk, cloud, sync, state, base } = await example();
    if (kind === "create") state.base.clear();
    if (kind === "both") disk.set(p, "offline");
    if (kind === "delete") cloud.delete(p);
    else cloud.set(p, "cloud");
    h.mtime = Date.now();
    assert.equal((await sync()).waiting.size, 1);
    assert.equal(h.writes, 0);
    assert.equal(state.base.get(p), kind === "create" ? undefined : base);
    h.mtime = 1;
    if (kind !== "edit") {
      await assert.rejects(sync, /cancel/);
      assert.deepEqual(h.events, ["pending", "review"]);
      assert.equal(h.writes, 0);
      assert.equal(h.backups.length, 2);
      assert.match(h.backups[1], kind === "delete" ? /不存在/ : /cloud/);
      h.answer = "remote";
    }
    if (kind === "delete") {
      await assert.rejects(sync, /已阻止本地删除/);
      assert.equal(disk.get(p), "disk");
      assert.equal(cloud.has(p), false);
      assert.equal(h.writes, 0);
      assert.equal(state.base.get(p), base);
      // Once both sides really are absent the next scan may acknowledge that.
      disk.delete(p);
      await sync();
      assert.equal(state.base.has(p), false);
      return;
    }
    await sync();
    assert.equal(disk.get(p), cloud.get(p));
    assert.equal(h.writes, 1);
    assert.equal(h.backups[0], kind === "both" ? "offline" : "disk");
  });
}
for (const step of [
  "download",
  "backup",
  "process",
  "verify",
  "commit",
  "review",
]) {
  test("discard plan when typing starts at " + step, async () => {
    const { h, disk, cloud, sync, state, base } = await example();
    if (step === "commit") disk.set(p, "off");
    else if (step === "review") cloud.delete(p);
    else cloud.set(p, "online");
    h.answer = "remote";
    h.hook = (at) => {
      if (at === step) h.edits.changed(p, false);
    };
    await assert.rejects(sync, /编辑状态/);
    assert.equal(h.writes, 0);
    assert.equal(state.base.get(p), base);
    assert.notEqual(cloud.get(p), "off");
  });
}
for (const fault of [
  "head",
  "saved",
  "timeout",
  "offline",
  "quota",
  "interrupt",
]) {
  test("no baseline advance on " + fault, async () => {
    const { h, disk, cloud, sync, state, base } = await example();
    cloud.set(p, "incoming");
    h.hook = (at) => {
      if (at === "download" && fault === "timeout") throw new Timeout();
      if (at === "download" && fault === "offline") throw Error("offline");
      if (at === "backup" && fault === "quota") throw Error("quota");
      if (at === "backup" && fault === "head") h.head = "moved";
      if (at === "process" && fault === "saved") disk.set(p, "new content");
      if (at === "process" && fault === "interrupt") throw new Paused();
    };
    await assert.rejects(sync);
    assert.equal(state.base.get(p), base);
    assert.equal(h.writes, 0);
    assert.equal(disk.get(p), fault === "saved" ? "new content" : "disk");
  });
}
test("verified backups survive reopening, fail closed on corruption and expire only after resolution", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000000000 });
  const binding = crypto.randomUUID();
  let store = new DeviceStore(binding);
  const bytes = encode("📖\r\n内容\0");
  await store.backup(p, bytes, "本地");
  await store.backup(other, bytes, "远端");
  await store.close();
  store = new DeviceStore(binding);
  const rows = await store.listBackups();
  assert.equal(rows.length, 2);
  const row = rows.find((x) => x.path === p)!;
  assert.equal(row.time, Date.now());
  assert.equal(row.source, "本地");
  assert.deepEqual(await store.restore(row.key), bytes);
  await store.settle(new Set([p]));
  t.mock.timers.tick(31 * 86400000);
  assert.equal(await store.settle(new Set()), 1);
  const [kept] = await store.listBackups();
  assert.equal(kept.path, other);
  await (store as any).put("backup", kept.key, encode("bad"));
  await assert.rejects(store.restore(kept.key), /校验/);
  await store.close();
});

test("confirmed overwrite cannot invoke an unverified process implementation", async () => {
  const { h, sync, cloud, state, base, disk } = await example(false);
  cloud.set(p, "remote");
  h.answer = "remote";
  h.hook = (stage) => assert.notEqual(stage, "process");
  await assert.rejects(sync, /已阻止本地删除或非原子覆盖/);
  assert.equal(state.base.get(p), base);
  assert.equal(h.writes, 0);
  assert.deepEqual(h.backups, ["disk", "remote"]);
  assert.equal(disk.get(p), "disk");
  assert.equal(cloud.get(p), "remote");
});

test("manual-only remote updates report the actual risk reason", () => {
  const old = "a";
  const base = new Map([[p, old]]);
  const local = new Map([[p, old]]);
  const remote = new Map([[p, "b"]]);
  const risk = riskPaths([p], local, remote, base, "merge", () => false);
  assert.equal(risk.length, 1);
  assert.equal(risk[0].manualOnly, true);
  assert.equal(risk[0].reason, "远端更新无法安全覆盖");
  assert.equal(
    riskPaths([p], local, remote, base, "merge", () => true).length,
    0,
  );
  const both = riskPaths(
    [p],
    new Map([[p, "local"]]),
    remote,
    base,
    "merge",
    () => false,
  );
  assert.equal(both[0].reason, "双方均已修改");
  const deleted = riskPaths(
    [p],
    local,
    new Map(),
    base,
    "merge",
    () => false,
  );
  assert.equal(deleted[0].reason, "远端已删除或不存在");
});
