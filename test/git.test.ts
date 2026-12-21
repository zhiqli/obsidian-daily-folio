import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createGit } from "../src/git";
const { git, identity, sync } = createGit({ isDesktop: true });
test("mobile refuses Git access", async () => {
  await assert.rejects(
    createGit({ isDesktop: false }).git(".", "status"),
    /仅支持桌面端/,
  );
});
test("local bare remote accepts only the expected note and stops on unrelated changes", async () => {
  const root = await mkdtemp(join(tmpdir(), "folio-test-")),
    dir = join(root, "local"),
    remote = join(root, "remote");
  await git(root, "init", "--bare", remote);
  await git(root, "init", "-b", "main", dir);
  const g = (...args: string[]) => git(dir, ...args);
  await g("config", "user.name", "Test");
  await g("config", "user.email", "test@example.invalid");
  await g("config", "commit.gpgsign", "false");
  await g("commit", "--allow-empty", "-m", "initial");
  await g("remote", "add", "origin", remote);
  await g("push", "-u", "origin", "main");
  const repo = await identity(dir);
  await mkdir(join(dir, "daily"));
  const file = "daily/2026-01-02.md";
  await writeFile(join(dir, file), "example");
  const files = new Map([[file, "example"]]);
  await assert.rejects(sync(dir, repo, new Map(), () => true));
  await sync(dir, repo, files, () => true);
  assert.equal(await git(remote, "show", "main:" + file), "example");
  await writeFile(join(dir, file), "new");
  await writeFile(join(dir, "other.md"), "private");
  files.set(file, "new");
  await assert.rejects(sync(dir, repo, files, () => true));
  assert.equal(await git(remote, "show", "main:" + file), "example");
  assert.equal(await g("diff", "--cached", "--name-only"), "");
});
