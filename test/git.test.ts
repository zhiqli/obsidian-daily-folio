import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGit } from "../src/git";
import { encode, decode, blobId } from "../src/sync/model";
const client = createGit({ isDesktop: true }),
  { git, identity } = client;
test("mobile refuses Git access", async () => {
  await assert.rejects(
    createGit({ isDesktop: false }).git(".", "status"),
    /仅支持桌面端/,
  );
});
test("temporary Git index, two clones, stale push, excluded files, staging and remote fast forward", async () => {
  const root = await mkdtemp(join(tmpdir(), "folio-08-")),
    one = join(root, "one"),
    two = join(root, "two"),
    remote = join(root, "remote");
  await git(root, "init", "--bare", "-b", "main", remote);
  await git(root, "clone", remote, one);
  const g = (...args: string[]) => git(one, ...args);
  for (const [k, v] of [
    ["user.name", "Test"],
    ["user.email", "test@example.invalid"],
    ["commit.gpgsign", "false"],
  ])
    await g("config", k, v);
  await symlink("daily/example.md", join(one, "alias.md"));
  await g("add", "alias.md");
  await g("commit", "-m", "init");
  await g("push", "-u", "origin", "main");
  const repo = await identity(one);
  const driver = client.repository(one, repo);
  const snap = (await driver.snapshot())!;
  assert(snap.links?.has("alias.md"));
  assert(!snap.files.has("alias.md"));
  const path = "daily/中文 空格.md";
  await mkdir(join(one, "daily"));
  const bytes = encode("内容\n\n");
  await writeFile(join(one, path), bytes);
  await writeFile(join(one, "private"), "excluded");
  const sha = await blobId(bytes);
  const next = await driver.publish(
    snap.head,
    new Map([[path, sha]]),
    async () => bytes,
    "sync",
  );
  await driver.verifyHead!(next);
  await driver.finish!(next);
  assert.equal(await g("rev-parse", "HEAD"), next);
  assert.equal(
    await git(remote, "ls-tree", "--name-only", "-r", "HEAD", "private"),
    "",
  );
  assert.equal(await g("status", "--porcelain"), "?? private");
  assert.equal(decode(await driver.read(sha)), "内容\n\n");
  await git(root, "clone", remote, two);
  assert.equal(await git(two, "show", "HEAD:alias.md"), "daily/example.md");
  await writeFile(join(two, "other.md"), "phone");
  await git(two, "add", "other.md");
  await git(
    two,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-m",
    "phone",
  );
  await git(two, "push");
  await assert.rejects(driver.verifyHead!(next), /远端已变化/);
  await assert.rejects(
    driver.publish(next, new Map([[path, null]]), async () => bytes, "stale"),
  );
  const fresh = (await driver.snapshot(next))!;
  assert.equal(fresh.files.get(path), sha);
  assert.equal(
    await fresh.fileTime!(path, sha),
    Number(await g("show", "-s", "--format=%ct", next)) * 1000,
  );
  assert.equal(await fresh.fileTime!(path, "stale"), undefined);
  const other = await driver.read(fresh.files.get("other.md")!);
  await writeFile(join(one, "other.md"), other);
  await driver.finish!(fresh.head);
  assert.equal(await g("status", "--porcelain"), "?? private");
  await g("add", "private");
  await assert.rejects(driver.snapshot(), /已暂存/);
  assert.equal(await g("diff", "--cached", "--name-only"), "private");
  assert.equal(await readFile(join(one, path), "utf8"), "内容\n\n");
});

import { readdir, symlink, unlink } from "node:fs/promises";
import { synchronize, type Run } from "../src/sync/run";
import { emptyState } from "../src/sync/model";

test("two actual working trees sync independent edits and back up overlaps before local priority", async () => {
  const root = await mkdtemp(join(tmpdir(), "folio-two-")),
    a = join(root, "one"),
    b = join(root, "two"),
    remote = join(root, "remote");
  await git(root, "init", "--bare", "-b", "main", remote);
  await git(root, "clone", remote, a);
  const setup = async (dir: string) => {
    await git(dir, "config", "user.name", "Test");
    await git(dir, "config", "user.email", "test@example.invalid");
    await git(dir, "config", "commit.gpgsign", "false");
  };
  await setup(a);
  await writeFile(join(a, "daily.md"), "## 日记\n初始\n");
  await git(a, "add", "daily.md");
  await git(a, "commit", "-m", "initial");
  await git(a, "push", "-u", "origin", "main");
  await git(root, "clone", remote, b);
  await setup(b);
  const backups: string[] = [];
  const machine = async (dir: string) => {
    const repo = await identity(dir);
    const state = emptyState();
    const local: Run["local"] = {
      async list() {
        return new Map(
          (await readdir(dir)).filter((n) => n !== ".git").map((n) => [n, ""]),
        );
      },
      async read(p) {
        return readFile(join(dir, p)).then(
          (b) => new Uint8Array(b),
          () => null,
        );
      },
      async replace(p, old, value) {
        if (value) await writeFile(join(dir, p), value);
        else await unlink(join(dir, p));
      },
      async backup(p, bytes, source) {
        if (p === "daily.md" && source?.includes("远端"))
          backups.push(new TextDecoder().decode(bytes));
      },
    };
    return () =>
      synchronize({
        local,
        remote: client.repository(dir, repo),
        state,
        branch: "main",
        device: "Mac",
        rules: "private.md",
        save: async () => {},
        daily: () => true,
        confirm: async () => "merge",
        check: () => {},
        progress: () => {},
      });
  };
  const left = await machine(a),
    right = await machine(b);
  await left();
  await writeFile(join(a, "daily.md"), "## 日记\n更新\n");
  await left();
  assert.equal((await right()).conflicts, 0);
  assert.equal(await readFile(join(b, "daily.md"), "utf8"), "## 日记\n更新\n");
  await writeFile(join(a, "daily.md"), "## 日记\n初始\n");
  await left();
  await right();
  await writeFile(join(a, "daily.md"), "## 日记\n初始\n甲\n");
  await writeFile(join(b, "daily.md"), "## 日记\n初始\n乙\n");
  await left();
  await right();
  await left();
  const merged = await readFile(join(a, "daily.md"), "utf8");
  assert.equal(merged, "## 日记\n初始\n乙\n甲\n");
  await writeFile(join(a, "daily.md"), "## 日记\nfirst\n");
  await writeFile(join(b, "daily.md"), "## 日记\nsecond\n");
  await left();
  await writeFile(join(b, "other.md"), "keep");
  await writeFile(join(b, "private.md"), "private");
  assert.equal((await right()).conflicts, 0);
  assert.equal(
    await readFile(join(b, "daily.md"), "utf8"),
    "## 日记\nsecond\n",
  );
  assert.equal(await git(remote, "show", "main:daily.md"), "## 日记\nsecond");
  assert(backups.includes("## 日记\nfirst\n"));
  assert.equal(await git(remote, "show", "main:other.md"), "keep");
  assert.equal(
    await git(remote, "ls-tree", "--name-only", "HEAD", "private.md"),
    "",
  );
  await writeFile(join(b, "daily.md"), "## 日记\nfixed\n");
  assert.equal((await right()).conflicts, 0);
  await left();
  assert.equal(await readFile(join(a, "daily.md"), "utf8"), "## 日记\nfixed\n");
  await unlink(join(a, "other.md"));
  await left();
  await right();
  assert(!(await readdir(b)).includes("other.md"));
  await symlink(a, join(b, "linked"));
  await assert.rejects(client.safePath(b, "linked/future.md"), /符号链接/);
});

test("untracked branch uses its only same-name remote without changing Git config", async () => {
  const root = await mkdtemp(join(tmpdir(), "folio-upstream-"));
  const remote = join(root, "remote"),
    local = join(root, "vault");
  await git(root, "init", "--bare", "-b", "main", remote);
  await git(root, "init", "-b", "main", local);
  const g = (...args: string[]) => git(local, ...args);
  await g("config", "user.name", "Test");
  await g("config", "user.email", "test@example.invalid");
  await g("config", "commit.gpgsign", "false");
  await g("commit", "--allow-empty", "-m", "initial");
  await g("remote", "add", "origin", remote);
  await g("-c", "push.autoSetupRemote=false", "push", "origin", "main");
  const config = await readFile(join(local, ".git/config"), "utf8");
  const repo = await identity(local);
  assert.equal(repo.remote, "origin");
  const driver = client.repository(local, repo);
  const snap = (await driver.snapshot())!;
  assert.equal(snap.head, await g("rev-parse", "HEAD"));
  const bytes = encode("ok");
  const next = await driver.publish(
    snap.head,
    new Map([["note.md", await blobId(bytes)]]),
    async () => bytes,
    "test",
  );
  await writeFile(join(local, "note.md"), bytes);
  await driver.finish!(next);
  assert.equal(await git(remote, "show", "main:note.md"), "ok");
  assert.equal(await readFile(join(local, ".git/config"), "utf8"), config);
  await git(remote, "update-ref", "-d", "refs/heads/main");
  await assert.rejects(driver.snapshot(), /远端没有同名分支/);
  await g("remote", "add", "backup", remote);
  await assert.rejects(identity(local), /多个远端/);
  await g("branch", "--set-upstream-to=origin/main");
  assert.equal((await identity(local)).remote, "origin");
  await g("config", "branch.main.merge", "refs/heads/different");
  await assert.rejects(identity(local), /同名/);
  await g("checkout", "--detach");
  await assert.rejects(identity(local), /分支/);
});
