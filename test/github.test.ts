import test from "node:test";
import assert from "node:assert/strict";
import {
  GitHub,
  transferSeconds,
  repoName,
  branchName,
  type Credential,
} from "../src/sync/github";
import {
  blobId,
  encode,
  defaults,
  AuthError,
  RetryAfter,
  Timeout,
} from "../src/sync/model";
import { DeviceStore } from "../src/sync/local";
import "fake-indexeddb/auto";
globalThis.window = globalThis;
function response(value: unknown, status = 200, headers = {}) {
  return {
    status,
    headers,
    text: JSON.stringify(value),
    arrayBuffer: encode("hello").buffer,
  };
}
const config = {
  ...defaults(".obsidian"),
  repo: "owner/notes",
  branch: "dev/notes",
  client: "client",
};
test("device login, refresh rotation and approved repository list never need a client secret", async () => {
  let token: Credential | null = null,
    refreshes = 0;
  const driver = new GitHub(
    config,
    async (req) => {
      const url = new URL(req.url);
      if (url.hostname === "github.com") {
        assert(!req.headers?.Authorization);
        const body = JSON.parse(String(req.body));
        assert(!body.client_secret);
        if (url.pathname.endsWith("/device/code"))
          return response({
            user_code: "TEST-CODE",
            device_code: "device",
            interval: 0.001,
            expires_in: 90,
          });
        if (body.device_code)
          return response({
            access_token: "old",
            refresh_token: "first",
            expires_in: 1,
          });
        refreshes++;
        assert.equal(body.refresh_token, "first");
        return response({
          access_token: "new",
          refresh_token: "next",
          expires_in: 28800,
        });
      }
      assert.equal(req.headers?.Authorization, "Bearer new");
      if (url.pathname === "/user/installations")
        return response({ installations: [{ id: 7 }] });
      return response({ repositories: [{ full_name: "owner/notes" }] });
    },
    {
      read: () => token,
      write: (t) => {
        token = t;
      },
    },
    () => {},
  );
  await driver.authorize((code) => assert.equal(code, "TEST-CODE"));
  const [list] = await Promise.all([
    driver.repositories(),
    driver.repositories(),
  ]);
  assert.equal(list[0].full_name, "owner/notes");
  assert.equal(refreshes, 1);
  assert.equal(token?.refresh_token, "next");
});
test("truncated tree fallback, binary blob verification, executable mode and non-force GitHub update", async () => {
  const id = await blobId(encode("hello"));
  let pushed = false,
    changed = false;
  const driver = new GitHub(
    config,
    async (req) => {
      const url = new URL(req.url);
      assert.equal(url.host, "api.github.com");
      assert.equal(req.headers?.Authorization, "Bearer demo");
      const path = url.pathname.slice("/repos/owner/notes".length);
      const body = JSON.parse(String(req.body || "{}"));
      if (path === "/git/ref/heads/dev/notes")
        return response({ object: { sha: changed ? "new" : "h" } });
      if (path === "/git/commits/h") return response({ tree: { sha: "root" } });
      if (path === "/git/trees/root" && url.search)
        return response({ truncated: true, tree: [] });
      if (path === "/git/trees/root")
        return response({
          tree: [{ type: "tree", path: "folder", sha: "sub" }],
        });
      if (path === "/git/trees/sub")
        return response({
          tree: [
            { type: "blob", path: "alias", mode: "120000", sha: "link" },
            { type: "blob", path: "hello", mode: "100755", sha: id },
          ],
        });
      if (path === "/git/blobs/" + id) return response(null);
      if (path === "/git/blobs") {
        assert.equal(body.content, "aGVsbG8=");
        return response({ sha: id });
      }
      if (path === "/git/trees") {
        assert.equal(body.base_tree, "root");
        assert.equal(body.tree[0].mode, "100755");
        assert.equal(body.tree[1].sha, null);
        return response({ sha: "tree" });
      }
      if (path === "/git/commits") {
        assert.deepEqual(body.parents, ["h"]);
        return response({ sha: "next" });
      }
      assert.equal(path, "/git/refs/heads/dev/notes");
      assert.equal(req.method, "PATCH");
      assert.equal(body.force, false);
      pushed = true;
      return response({});
    },
    { read: () => ({ access_token: "demo" }), write: () => {} },
    () => {},
  );
  const snap = await driver.snapshot();
  assert(snap!.links?.has("folder/alias"));
  assert.equal(snap!.files.get("folder/hello"), id);
  assert.deepEqual(await driver.read(id), encode("hello"));
  await driver.publish(
    "h",
    new Map([
      ["folder/hello", id],
      ["remove", null],
    ]),
    async () => encode("hello"),
    "commit",
  );
  assert(pushed);
  changed = true;
  await assert.rejects(
    driver.publish("h", new Map(), async () => encode("x"), "stale"),
    /远端有更新/,
  );
});
test("empty repo, permissions, throttling, auth expiry, timeout, invalid inputs", async () => {
  let mode = 0;
  const driver = new GitHub(
    { ...config, timeout: 0.01 },
    async (req) => {
      if (mode === 1) return response({}, 401);
      if (mode === 2) return response({}, 429, { "retry-after": "60" });
      if (mode === 3) return new Promise(() => {});
      if (req.url.includes("/git/ref/")) return response({}, 409);
      if (req.url.includes("/branches")) return response([]);
      if (req.url.includes("/contents/"))
        return response({ commit: { sha: "init" } });
      return response({
        full_name: config.repo,
        default_branch: config.branch,
        permissions: { push: mode !== 4 },
      });
    },
    { read: () => ({ access_token: "demo" }), write: () => {} },
    () => {},
  );
  assert.equal((await driver.snapshot())!.head, "");
  assert.equal(
    await driver.publish(
      "",
      new Map([["a", "1"]]),
      async () => encode("hi"),
      "init",
    ),
    "init",
  );
  mode = 1;
  await assert.rejects(driver.verify(), AuthError);
  mode = 2;
  await assert.rejects(driver.verify(), RetryAfter);
  mode = 3;
  await assert.rejects(driver.verify(), Timeout);
  mode = 4;
  await assert.rejects(driver.verify(), /写入权限/);
  assert.throws(() => repoName("https://other.example/repo"));
  assert.throws(() => branchName("../master"));
});
test("restart recovers per-device baselines and unresolved conflict records from IndexedDB", async () => {
  const a = new DeviceStore("demo"),
    state = await a.load();
  state.base.set("file.md", "abc");
  state.conflicts.set("file.md", {
    remote: "id",
    local: "old",
    kind: "markers",
  });
  await a.backup("file.md", encode("backup"));
  await a.save(state);
  await a.close();
  const b = new DeviceStore("demo");
  assert.deepEqual(await b.load(), state);
  await b.close();
});
test("21 MiB binary upload roundtrips all base64 chunks without a size prompt", async () => {
  const bytes = new Uint8Array(21 * 1024 * 1024 + 1);
  for (let i = 0; i < bytes.length; i += 257) bytes[i] = i % 251;
  const sha = await blobId(bytes);
  let uploaded = false;
  const driver = new GitHub(
    config,
    async (req) => {
      if (req.url.endsWith("/git/blobs")) {
        const { content } = JSON.parse(String(req.body));
        assert(
          Buffer.from(content, "base64").equals(Buffer.from(bytes.buffer)),
        );
        uploaded = true;
        return response({ sha });
      }
      if (req.url.includes("/git/ref/"))
        return response({ object: { sha: "h" } });
      if (req.url.endsWith("/git/commits/h"))
        return response({ tree: { sha: "base" } });
      if (req.url.includes("/git/trees/")) return response({ tree: [] });
      return response({ sha: "next" });
    },
    { read: () => ({ access_token: "test" }), write: () => {} },
    () => {},
  );
  await driver.snapshot();
  await driver.publish(
    "h",
    new Map([["video.mp4", sha]]),
    async () => bytes,
    "media",
  );
  assert(uploaded);
});

test("branch picker paginates and keeps slash names intact", async () => {
  const pages: string[] = [];
  const driver = new GitHub(
    config,
    async (req) => {
      const url = new URL(req.url);
      assert.equal(url.pathname, "/repos/owner/notes/branches");
      pages.push(url.searchParams.get("page")!);
      return response(
        pages.length === 1
          ? Array.from({ length: 100 }, (_, i) => ({ name: "topic/" + i }))
          : [{ name: "dev/notes" }],
      );
    },
    { read: () => ({ access_token: "demo" }), write: () => {} },
    () => {},
  );
  const names = await driver.branches();
  assert.deepEqual(pages, ["1", "2"]);
  assert.equal(names.length, 101);
  assert.equal(names[100], "dev/notes");
});

test("blob timeouts scale with size and retries respect authorization failures", async () => {
  assert.equal(transferSeconds(10, 0), 30);
  assert.equal(transferSeconds(10, 8 * 1024 * 1024), 94);
  assert.equal(transferSeconds(10, 27 * 1024 * 1024), 180);
  assert.equal(transferSeconds(240, 10), 240);
  let calls = 0;
  const log: string[] = [];
  const driver = new GitHub(
    config,
    async () => {
      calls++;
      if (calls === 1) throw new Timeout();
      return response({}, calls === 2 ? 503 : calls === 3 ? 200 : 401);
    },
    { read: () => ({ access_token: "demo" }), write: () => {} },
    () => {},
    (m) => log.push(m),
  );
  assert.deepEqual(await driver.read("a", "test.jpg"), encode("hello"));
  assert.equal(log.length, 2);
  assert.match(log[0], /test.jpg/);
  await assert.rejects(driver.read("a"), AuthError);
  assert.equal(calls, 4);
});

test("file time pins path history to the scanned head and checks the commit blob", async () => {
  const path = "daily/日 & #.md",
    head = "abcdef0",
    version = "a0b1c15";
  let requests = 0;
  const driver = new GitHub(
    config,
    async (req) => {
      const u = new URL(req.url);
      if (u.pathname.endsWith("/git/ref/heads/dev/notes"))
        return response({ object: { sha: head } });
      if (u.pathname.endsWith("/git/commits/" + head))
        return response({
          tree: { sha: "tree" },
          committer: { date: "2027-01-01T11:00:00Z" },
        });
      if (u.pathname.endsWith("/git/trees/tree"))
        return response({
          tree: [path, "stale.md", "unrelated.md"].map((path) => ({
            path,
            mode: "100644",
            type: "blob",
            sha: "blob",
          })),
        });
      if (u.pathname.endsWith("/commits/" + version)) {
        requests++;
        return response({
          sha: version,
          files: [
            { filename: path, sha: "blob", status: "modified" },
            { filename: "stale.md", sha: "different", status: "modified" },
          ],
        });
      }
      assert.equal(u.pathname, "/repos/owner/notes/commits");
      assert.equal(u.searchParams.get("sha"), head);
      assert.equal(u.searchParams.get("per_page"), "1");
      assert(
        [path, "stale.md", "unrelated.md"].includes(
          u.searchParams.get("path")!,
        ),
      );
      return response([
        {
          sha: version,
          commit: {
            committer: { date: "2027-01-01T10:20:13Z" },
            author: { date: "2026-01-01T10:20:13Z" },
          },
        },
      ]);
    },
    { read: () => ({ access_token: "demo" }), write: () => {} },
    () => {},
  );
  const snap = (await driver.snapshot())!;
  assert.equal(
    await snap.fileTime!(path, "blob"),
    Date.parse("2027-01-01T18:20:13+08:00"),
  );
  assert.equal(await snap.fileTime!(path, "wrong"), undefined);
  assert.equal(await snap.fileTime!("stale.md", "blob"), undefined);
  assert.equal(await snap.fileTime!("unrelated.md", "blob"), undefined);
  assert.equal(requests, 1);
});
