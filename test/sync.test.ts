import test from "node:test";
import assert from "node:assert/strict";
import {
  blobId,
  decode,
  encode,
  emptyState,
  exclusions,
  validPath,
  type Bytes,
  type Local,
  type Remote,
} from "../src/sync/model";
import { synchronize, type Run } from "../src/sync/run";
import { mergeText, splitConflict } from "../src/sync/merge";
import { Policy, wifiAllowed } from "../src/sync/policy";

function fixture() {
  const disk = new Map<string, string>(),
    cloud = new Map<string, string>(),
    objects = new Map<string, Bytes>();
  let calls = 0;
  const history: string[] = [];
  const local: Local = {
    async list() {
      return new Map([...disk].map(([p, s]) => [p, s]));
    },
    async read(p) {
      return disk.has(p) ? encode(disk.get(p)!) : null;
    },
    async replace(p, expected, b) {
      assert.equal(
        disk.has(p) ? await blobId(encode(disk.get(p)!)) : null,
        expected,
      );
      if (b) disk.set(p, decode(b));
      else disk.delete(p);
    },
    async backup(p) {
      history.push(p);
    },
  };
  async function object(s: string) {
    const bytes = encode(s),
      id = await blobId(bytes);
    objects.set(id, bytes);
    return id;
  }
  const remote: Remote = {
    async snapshot() {
      const files = new Map<string, string>();
      for (const [p, s] of cloud) files.set(p, await object(s));
      return { head: "r" + calls, files };
    },
    async read(id) {
      return objects.get(id)!;
    },
    async publish(head, changes, load) {
      calls++;
      for (const [p, sha] of changes) {
        if (!sha) cloud.delete(p);
        else {
          const bytes = await load(p);
          assert.equal(await blobId(bytes), sha);
          cloud.set(p, decode(bytes));
          objects.set(sha, bytes);
        }
      }
      return "r" + calls;
    },
  };
  const run: Run = {
    state: emptyState(),
    local,
    remote,
    check: () => {},
    save: async () => {},
    daily: (p) => p.startsWith("daily/"),
    confirm: async () => "merge",
    branch: "main",
    device: "MacBook",
    rules: "private/",
    progress: () => {},
  };
  return {
    run,
    disk,
    cloud,
    history,
    sync: () => synchronize(run),
    commits: () => calls,
  };
}
test("preview is read only, first pull, upload, rename, unchanged, both directions of delete", async () => {
  const { run, disk, cloud, sync, commits } = fixture();
  disk.set("one", "local");
  cloud.set("two", "remote");
  cloud.set("private/a", "hidden");
  run.confirm = async (r) => {
    assert.deepEqual(r.local, ["one"]);
    assert.deepEqual(r.remote, ["two"]);
    assert.deepEqual(r.excluded, ["private/a"]);
    assert.equal(commits(), 0);
    return "merge";
  };
  await sync();
  assert.equal(disk.get("two"), "remote");
  assert.equal(cloud.get("one"), "local");
  assert.equal(commits(), 1);
  await sync();
  assert.equal(commits(), 1);
  disk.delete("one");
  disk.set("renamed", "local");
  cloud.delete("two");
  await sync();
  assert.deepEqual([...disk.keys()], ["renamed"]);
  assert.equal(cloud.get("renamed"), "local");
  assert(!cloud.has("one"));
  assert.equal(cloud.get("private/a"), "hidden");
});
test("same-day template, append, true three-way merge and markers", () => {
  const a = "## 记录\n早饭\n## 阅读\n",
    b = "## 记录\n\n## 阅读\n书\n";
  assert.equal(
    mergeText(undefined, a, b, "main", true).text,
    "## 记录\n早饭\n## 阅读\n书\n",
  );
  assert.equal(
    mergeText("a\n", "a\nb\n", "a\nc\n", "main", false).text,
    "a\nb\nc\n",
  );
  assert.equal(
    mergeText("a\nb\nc", "A\nb\nc", "a\nb\nC", "main", false).text,
    "A\nb\nC",
  );
  assert.equal(
    mergeText("a", "A", "B", "dev", false).text,
    "<<<<<<< HEAD\nA\n=======\nB\n>>>>>>> origin/dev",
  );
});
test("local priority avoids markers across retries, unrelated changes commit, resolution propagates", async () => {
  const { disk, cloud, run, sync } = fixture();
  cloud.set("one.md", "first");
  await sync();
  cloud.set("one.md", "phone");
  disk.set("one.md", "mac");
  disk.set("two.md", "ok");
  await sync();
  const conflict = disk.get("one.md")!;
  assert.equal(conflict, "mac");
  assert.equal(cloud.get("two.md"), "ok");
  await sync();
  assert.equal(disk.get("one.md"), conflict);
  assert.equal(cloud.get("one.md"), "mac");
  disk.set("one.md", "resolved");
  await sync();
  assert.equal(run.state.conflicts.size, 0);
  assert.equal(cloud.get("one.md"), "resolved");
});
test("delete vs modify, binary collision and name disambiguation", async () => {
  const { disk, cloud, run, sync } = fixture();
  cloud.set("one.md", "base");
  cloud.set("a.jpg", "1");
  await sync();
  disk.delete("one.md");
  cloud.set("one.md", "mobile");
  disk.set("a.jpg", "left");
  disk.set("a (remote).jpg", "exists");
  cloud.set("a.jpg", "right");
  await sync();
  assert(!disk.has("one.md") && !cloud.has("one.md"));
  assert(!disk.has("a (remote 2).jpg"));
  assert.equal(disk.get("a (remote).jpg"), "exists");
  assert.equal(run.state.conflicts.size, 0);
  assert.equal(cloud.get("a.jpg"), "left");
});
test("ack lost after upload never duplicates an appended paragraph", async () => {
  const { disk, cloud, run, sync, commits } = fixture();
  cloud.set("a.md", "base");
  await sync();
  disk.set("a.md", "base\nmac");
  cloud.set("a.md", "base\nphone");
  const send = run.remote.publish;
  run.remote.publish = async (...args) => {
    await send(...args);
    throw Error("timeout");
  };
  await assert.rejects(sync(), /timeout/);
  await sync();
  assert.equal(cloud.get("a.md"), "base\nmac\nphone");
  assert.equal(commits(), 1);
});
test("reject unsafe paths and collisions, ignore untracked secrets and preserve tracked ignored files", async () => {
  for (const name of ["../x", "a//x", "a\\b", "/root", "./secret"])
    assert.throws(() => validPath(name));
  const skip = exclusions(
    "private/",
    new Map([
      ["", "*.env\n!ok.env"],
      ["docs/", "*.txt"],
    ]),
  );
  assert(skip("foo.env", false));
  assert(!skip("foo.env", true));
  assert(!skip("ok.env", false));
  assert(skip("private/test", true));
  assert(skip("docs/a.txt", false));
  assert(skip(".git/index", true));
  const { disk, cloud, sync } = fixture();
  disk.set("Case.md", "1");
  cloud.set("case.md", "2");
  await assert.rejects(sync(), /冲突/);
});
test("batch gate and cancel prevent all writes, local-first backs up remote before overwrite", async () => {
  const { run, cloud, disk, sync, history } = fixture();
  await sync();
  for (let i = 0; i < 101; i++) disk.set("file" + i, "x");
  run.confirm = async () => {
    throw Error("cancel");
  };
  await assert.rejects(sync(), /cancel/);
  assert.equal(cloud.size, 0);
  const second = fixture();
  second.disk.set("one", "local");
  second.cloud.set("one", "remote");
  second.run.confirm = async () => "local";
  await second.sync();
  assert.deepEqual(second.history, ["one"]);
  assert.equal(second.cloud.get("one"), "local");
  assert(!history.length);
});
test("two timeouts pause focus and timers, manual offline survives connectivity events, Wi-Fi defaults closed", () => {
  const p = new Policy();
  p.timeout();
  assert(p.allow("timer"));
  p.timeout();
  assert(!p.allow("focus"));
  assert(!p.allow("change"));
  assert(p.allow("online"));
  assert(p.allow("manual"));
  p.success();
  assert(p.allow("focus"));
  p.manual = true;
  assert(!p.allow("online"));
  assert(!p.allow("start"));
  assert(!wifiAllowed(true, false));
  assert(!wifiAllowed(true, false, "cellular"));
  assert(wifiAllowed(true, true));
  assert(wifiAllowed(true, false, "wifi"));
});
test("accepted upload followed by more edits before reconnect uses the acknowledged blob as base", async () => {
  const { disk, cloud, run, sync } = fixture();
  cloud.set("a.md", "base");
  await sync();
  disk.set("a.md", "base\nmac");
  const send = run.remote.publish;
  run.remote.publish = async (...args) => {
    await send(...args);
    throw Error("lost ack");
  };
  await assert.rejects(sync(), /lost ack/);
  disk.set("a.md", "base\nmac\nnext");
  run.remote.publish = send;
  await sync();
  assert.equal(cloud.get("a.md"), "base\nmac\nnext");
});
test("resolve two-way attachment dependencies but still sync an unrelated file", async () => {
  const { disk, cloud, sync } = fixture();
  cloud.set("picture.jpg", "old");
  await sync();
  cloud.set("picture.jpg", "remote");
  disk.set("picture.jpg", "local");
  cloud.set("download.md", "![[picture.jpg]]");
  disk.set("upload.md", "![[picture.jpg]]");
  disk.set("independent.md", "test");
  await sync();
  await sync();
  assert.equal(cloud.get("independent.md"), "test");
  assert(cloud.has("upload.md"));
  assert(disk.has("download.md"));
  assert.equal(cloud.get("picture.jpg"), "local");
  assert(!cloud.has("picture (remote).jpg"));
});
test("resume partially applied remote snapshot without mistaking missing files for deletions", async () => {
  const { disk, cloud, run, sync } = fixture();
  cloud.set("a", "a");
  cloud.set("b", "b");
  const read = run.remote.read;
  let n = 0;
  run.remote.read = async (id) => {
    if (++n === 2) throw Error("interrupted");
    return read(id);
  };
  await assert.rejects(sync(), /interrupted/);
  assert.equal(disk.size, 1);
  await sync();
  assert.deepEqual(disk, cloud);
  run.local.list = async () => new Map();
  await assert.rejects(sync(), /停止删除/);
  assert.equal(cloud.size, 2);
});
test("new remote ignore rules protect local files on the first merge", async () => {
  const { disk, cloud, sync } = fixture();
  disk.set("notes/private.md", "sensitive");
  cloud.set(".gitignore", "notes/private.md");
  await sync();
  assert(!cloud.has("notes/private.md"));
  assert.equal(disk.get(".gitignore"), "notes/private.md");
});
test("concurrent local writes and corrupted downloads do not get overwritten", async () => {
  const { disk, cloud, run, sync } = fixture();
  cloud.set("x.md", "a");
  await sync();
  cloud.set("x.md", "b");
  const read = run.remote.read;
  run.remote.read = async (id) => {
    disk.set("x.md", "changed");
    return read(id);
  };
  await assert.rejects(sync());
  assert.equal(disk.get("x.md"), "changed");
  run.remote.read = async () => encode("wrong");
  await assert.rejects(sync(), /校验/);
});
test("full download, incremental cache, and 11-delete gate with 3,338 files", async () => {
  const { disk, cloud, run, sync } = fixture();
  for (let i = 0; i < 3338; i++) cloud.set("notes/" + i + ".md", "entry " + i);
  let reads = 0,
    downloads = 0;
  const read = run.local.read,
    download = run.remote.read;
  run.local.read = async (p) => {
    reads++;
    return read(p);
  };
  run.remote.read = async (sha) => {
    downloads++;
    return download(sha);
  };
  await sync();
  assert.equal(disk.size, 3338);
  await sync();
  reads = 0;
  downloads = 0;
  disk.set("notes/1.md", "updated");
  await sync();
  assert(reads <= 4);
  assert.equal(downloads, 0);
  assert.equal(cloud.get("notes/1.md"), "updated");
  for (let i = 0; i < 11; i++) disk.delete("notes/" + i + ".md");
  run.confirm = async (r) => {
    assert.equal(r.removed.length, 11);
    throw Error("pause bulk delete");
  };
  await assert.rejects(sync(), /pause bulk/);
  assert.equal(cloud.size, 3338);
});

test("tracked links and padded names stay excluded across cached scans", async () => {
  const { run, disk, cloud, sync } = fixture();
  cloud.set("folder/ padded.md", "untouched");
  cloud.set("template/task.md", "target");
  disk.set("alias.md", "local");
  const snapshot = run.remote.snapshot;
  run.remote.snapshot = async (previous) =>
    previous
      ? undefined
      : {
          ...(await snapshot())!,
          links: new Set(["alias.md"]),
        };
  run.confirm = async (report) => {
    assert.deepEqual([...report.excluded].sort(), [
      "alias.md",
      "folder/ padded.md",
    ]);
    return "merge";
  };
  await sync();
  assert.equal(disk.get("template/task.md"), "target");
  assert(!disk.has("folder/ padded.md"));
  disk.set("alias.md", "changed");
  disk.set("other.md", "normal");
  await sync();
  assert(!cloud.has("alias.md"));
  assert.equal(cloud.get("folder/ padded.md"), "untouched");
  assert.equal(cloud.get("other.md"), "normal");
});

test("conflict choices preserve common lines, empty sides and trailing newlines", () => {
  const draft = splitConflict(
    "top\r\n<<<<<<< HEAD\r\nA\r\n=======\r\nB\r\n>>>>>>> origin/master\r\ncommon\r\n<<<<<<< HEAD\r\n=======\r\nC\r\n>>>>>>> origin/master\r\n",
  )!;
  assert.equal(draft.blocks.length, 2);
  assert.equal(draft.compose(["both", "local"]), "top\nA\nB\ncommon\n");
  assert.equal(draft.compose(["remote", "remote"]), "top\nB\ncommon\nC\n");
  assert.throws(() => draft.compose(["local"]));
  assert.equal(splitConflict("<<<<<<< HEAD\nunfinished"), undefined);
  assert.equal(
    splitConflict("<<<<<<< HEAD\n<<<<<<< HEAD\n=======\n>>>>>>> origin/main"),
    undefined,
  );
});

test("small downloads overlap within a bounded window and large files transfer alone", async () => {
  const { cloud, run, sync, disk } = fixture();
  for (let i = 0; i < 12; i++) cloud.set(String(i), String(i));
  const read = run.remote.read;
  let active = 0,
    peak = 0,
    large = false;
  const big = await blobId(encode("5"));
  run.remote.size = (id) => (id === big ? 9000000 : 10);
  run.remote.read = async (id) => {
    assert.equal(large, false);
    large = id === big;
    if (large) assert.equal(active, 0);
    peak = Math.max(peak, ++active);
    await new Promise((r) => setTimeout(r, 2));
    active--;
    large = false;
    return read(id);
  };
  await sync();
  assert.equal(peak, 4);
  assert.deepEqual([...disk], [...cloud]);
});

test("after force quit, skip completed files even without the latest checkpoint", async () => {
  const { disk, cloud, run, sync, commits } = fixture();
  for (let i = 0; i < 150; i++) cloud.set("photo-" + i + ".jpg", "bytes-" + i);
  let checkpoint = emptyState();
  const original = run.remote.read;
  const requests: string[] = [];
  run.remote.read = async (id, path) => {
    if (disk.size === 37) throw Error("lock");
    return original(id, path);
  };
  // Simulate process termination before the final save.
  run.save = async () => {
    if (disk.size < 37) checkpoint = structuredClone(run.state);
  };
  await assert.rejects(sync(), /lock/);
  assert.equal(disk.size, 37);
  run.state = checkpoint;
  run.remote.read = async (id, path) => {
    requests.push(path!);
    return original(id, path);
  };
  run.remote.size = () => 32;
  const completed = new Set(disk.keys());
  const progress: number[][] = [];
  run.progress = (done, total, _up, _down, _path, skipped) =>
    progress.push([done, total, skipped!]);
  await sync();
  assert.deepEqual(progress[0], [0, 113, 37]);
  assert.equal(requests.length, 113);
  assert(!requests.some((p) => completed.has(p)));
  assert.deepEqual(disk, cloud);
  assert.equal(commits(), 0);
});

test("an unrelated unresolved binary conflict must not download each new note twice", async () => {
  const { run, cloud, disk, sync } = fixture();
  disk.set("photo.png", "local");
  cloud.set("photo.png", "remote");
  cloud.set("daily/a.md", "unrelated");
  const read = run.remote.read;
  const requests: string[] = [];
  run.remote.read = async (id, p) => {
    requests.push(p!);
    return read(id, p);
  };
  await sync();
  assert.equal(disk.get("daily/a.md"), "unrelated");
  assert.equal(requests.filter((p) => p === "daily/a.md").length, 1);
});

test("resume across repeated interruptions preserves offline edits, remote changes and conflicts", async () => {
  const { run, cloud, disk, sync } = fixture();
  for (let i = 0; i < 260; i++)
    cloud.set("daily/" + i + ".md", "original-" + i);
  let saved = emptyState();
  run.save = async () => {
    saved = structuredClone(run.state);
  };
  const read = run.remote.read;
  run.remote.size = () => 100;
  for (const limit of [1, 24, 25, 26, 101, 195]) {
    const done = new Set(disk.keys());
    run.remote.read = async (id, p) => {
      assert(!done.has(p!));
      return read(id, p);
    };
    run.check = () => {
      if (disk.size === limit) throw Error("paused");
    };
    await assert.rejects(sync(), /paused/);
    assert.equal(disk.size, limit);
    run.state = structuredClone(saved);
  }
  run.check = () => {};
  run.remote.read = read;
  disk.set("daily/1.md", "offline phone edit");
  cloud.set("daily/2.md", "updated on mac");
  disk.set("daily/3.md", "iphone");
  cloud.set("daily/3.md", "macbook");
  await sync();
  assert.equal(cloud.get("daily/1.md"), "offline phone edit");
  assert.equal(disk.get("daily/2.md"), "updated on mac");
  assert.equal(disk.get("daily/3.md"), "iphone");
  assert.equal(cloud.get("daily/3.md"), "iphone");
  assert.equal(disk.size, 260);
  assert.equal(run.state.conflicts.size, 0);
});

test("bulk review boundaries, merged thresholds and changed snapshot", async () => {
  for (const [removed, total] of [
    [10, 100],
    [11, 11],
    [0, 101],
    [11, 101],
  ]) {
    const { run, disk, cloud, sync } = fixture();
    for (let i = 0; i < removed; i++) cloud.set("r" + i, "old");
    await sync();
    disk.clear();
    for (let i = removed; i < total; i++) disk.set("a" + i, "new");
    let asks = 0;
    run.confirm = async (_, first) => {
      assert(!first);
      asks++;
      return "remote";
    };
    await sync();
    assert.equal(asks, Number(total > 100 || removed > 10));
    assert.equal(cloud.size, total - removed);
  }
  const { run, disk, sync } = fixture();
  let asks = 0;
  run.confirm = async (_, first, plan, changed) => {
    assert.equal(changed, asks > 0);
    if (++asks === 1) disk.set("late", "edit");
    return "merge";
  };
  await sync();
  assert.equal(asks, 2);
});

test("review compares each category without mutating display order", async () => {
  const { matches } = await import("../src/sync/run");
  const a = {
    head: "same",
    here: new Map([["one", "id"]]),
    report: {
      local: ["z", "a"],
      remote: ["y", "b"],
      both: ["2", "1"],
      equal: ["4", "3"],
      removed: ["z", "y"],
      excluded: ["9", "8"],
    },
  };
  const b = structuredClone(a);
  for (const paths of Object.values(b.report)) paths.reverse();
  const before = structuredClone([a, b]);
  assert(matches(a, b));
  assert.deepEqual([a, b], before);
  for (const paths of Object.values(b.report)) {
    const old = paths[0];
    paths[0] = "other";
    assert(!matches(a, b));
    paths[0] = old;
  }
});

test("content, head, path set and exclusion changes each require a fresh decision before publishing", async () => {
  for (const change of ["content", "head", "paths", "scope"]) {
    const { run, disk, sync, commits } = fixture();
    disk.set("one", "v1");
    disk.set("private/a", "secret");
    let asks = 0;
    run.confirm = async (_report, _first, _plan, changed) => {
      assert.equal(commits(), 0);
      assert.equal(changed, asks > 0);
      if (++asks === 1) {
        if (change === "content") disk.set("one", "v2");
        if (change === "paths") disk.set("two", "v1");
        if (change === "scope") disk.set("private/b", "hidden");
        if (change === "head") {
          const snapshot = run.remote.snapshot;
          run.remote.snapshot = async () => ({
            ...(await snapshot())!,
            head: "new",
          });
        }
      }
      return "merge";
    };
    await sync();
    assert.equal(asks, 2, change);
    assert.equal(commits(), 1);
  }
});
