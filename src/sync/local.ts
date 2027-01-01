import type { App, Vault } from "obsidian";
import {
  Paused,
  blobId,
  decode,
  emptyState,
  paddedPath,
  protectedPath,
  validPath,
  type Bytes,
  type Local,
  type State,
} from "./model";

export type Backup = {
  path: string;
  time: number;
  source: string;
  version: string;
  resolved?: number;
  key: string;
};
function describe(key: string): Backup {
  if (key.startsWith("087:"))
    return { ...(JSON.parse(key.slice(4)) as Backup), key };
  const end = key.lastIndexOf("@");
  return {
    path: key.slice(0, end),
    time: 0,
    source: "旧版",
    version: key.slice(end + 1),
    key,
  };
}
// Structured cloning keeps binary backups and the sync index out of the vault.
export class DeviceStore {
  private db: Promise<IDBDatabase>;
  constructor(id: string) {
    this.db = new Promise((resolve, reject) => {
      const request = indexedDB.open("daily-folio-sync-" + id, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("state");
        request.result.createObjectStore("backup");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? Error("本机同步存储不可用"));
    });
  }
  async load() {
    const db = await this.db;
    return new Promise<State>((resolve, reject) => {
      const r = db.transaction("state").objectStore("state").get("current");
      r.onsuccess = () =>
        resolve((r.result as State | undefined) ?? emptyState());
      r.onerror = () => reject(r.error ?? Error("读取同步记录失败"));
    });
  }
  // A separate transaction and key keep this journal independent of the
  // baseline checkpoint. The database itself is scoped to one binding.
  loadGuard() {
    return this.readJournal("scan-guard");
  }
  async recoveryRequired() {
    return (await this.readJournal("review-required")).length > 0;
  }
  async requireRecovery(value: boolean) {
    await this.put("state", "review-required", value ? ["*"] : []);
    if ((await this.recoveryRequired()) !== value)
      throw Error("无法核实恢复记录");
  }
  private async readJournal(key: string) {
    const db = await this.db;
    return new Promise<string[]>((resolve, reject) => {
      const request = db.transaction("state").objectStore("state").get(key);
      request.onsuccess = () =>
        resolve((request.result as string[] | undefined) ?? []);
      request.onerror = () =>
        reject(request.error ?? Error("无法读取同步保护记录"));
    });
  }
  // Write ahead of rename. Each original has its own key, independent of
  // baseline checkpoints and backup retention. Never unlink a moved inode:
  // another process may keep its original descriptor open indefinitely.
  async retain(staged: string, path: string, version: string) {
    const key = "original:" + staged;
    await this.put("state", key, [path, version, staged]);
    const saved = await this.readJournal(key);
    if (saved[0] !== path || saved[1] !== version || saved[2] !== staged)
      throw Error("无法记录原件路径，已停止移动");
  }
  async originals() {
    const db = await this.db;
    const rows = await new Promise<string[][]>((resolve, reject) => {
      const r = db
        .transaction("state")
        .objectStore("state")
        .getAll(IDBKeyRange.bound("original:", "original;"));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? Error("无法读取原件索引"));
    });
    return rows.map(([path, version, staged]) => {
      if (!/^\.daily-folio-sync\/[a-f0-9-]{36}$/.test(staged))
        throw Error("原件路径无效");
      validPath(path);
      return { staged, path, version };
    });
  }
  async writeGuard(paths: string[]) {
    await this.put("state", "scan-guard", paths);
    const stored = await this.loadGuard();
    if (stored.length !== paths.length || paths.some((p, i) => stored[i] !== p))
      throw Error("无法核实扫描保护记录");
  }
  private async put(
    store: string,
    key: string,
    value: State | Bytes | string[],
  ) {
    const db = await this.db;
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? Error("本机空间不足，已暂停"));
      tx.objectStore(store).put(value, key);
    });
  }
  save(state: State) {
    return this.put("state", "current", state);
  }
  async listBackups() {
    const db = await this.db;
    return new Promise<Backup[]>((resolve, reject) => {
      const req = db.transaction("backup").objectStore("backup").getAllKeys();
      req.onerror = () => reject(req.error ?? Error("备份读取失败"));
      req.onsuccess = () =>
        resolve(
          req.result
            .map((k) => describe(k as string))
            .sort((a, b) => b.time - a.time),
        );
    });
  }
  async restore(key: string) {
    const db = await this.db;
    const bytes = await new Promise<Bytes>((resolve, reject) => {
      const req = db.transaction("backup").objectStore("backup").get(key);
      req.onerror = () => reject(req.error ?? Error("备份读取失败"));
      req.onsuccess = () => resolve(req.result as Bytes);
    });
    if (!bytes || (await blobId(bytes)) !== describe(key).version)
      throw Error("备份校验失败，已停止");
    return bytes;
  }
  // A pending conflict can be seen on many timer ticks. Reuse only a
  // verified, unresolved copy in this binding and read it back every time.
  private pendingCopies = new Map<string, string>();
  async backup(path: string, bytes: Bytes, source = "本地") {
    const version = await blobId(bytes);
    const identity = JSON.stringify([path, source, version]);
    const previous = this.pendingCopies.get(identity);
    const key =
      previous ??
      "087:" +
        JSON.stringify({
          path,
          time: Date.now(),
          source,
          version,
          id: crypto.randomUUID(),
        });
    if (!previous) await this.put("backup", key, bytes);
    const saved = await this.restore(key);
    if (saved.length !== bytes.length || saved.some((x, i) => x !== bytes[i]))
      throw Error("备份读回不一致，已停止");
    this.pendingCopies.set(identity, key);
  }
  // Only acknowledge records for paths proven equal or completed this run.
  async settle(paths: Set<string>) {
    const now = Date.now(),
      db = await this.db;
    const rows = await this.listBackups();
    let removed = 0;
    for (const row of rows) {
      if (!row.time || now < row.time) continue;
      const expired = row.resolved && now - row.resolved > 30 * 86400000;
      if (!expired && (row.resolved || !paths.has(row.path))) continue;
      const bytes = expired ? null : await this.restore(row.key);
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("backup", "readwrite"),
          store = tx.objectStore("backup");
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? Error("备份更新失败"));
        if (bytes)
          store.put(
            bytes,
            "087:" +
              JSON.stringify({
                ...row,
                key: undefined,
                resolved: now,
                id: crypto.randomUUID(),
              }),
          );
        store.delete(row.key);
      });
      this.pendingCopies.delete(
        JSON.stringify([row.path, row.source, row.version]),
      );
      if (expired) removed++;
    }
    return removed;
  }
  async close() {
    (await this.db).close();
  }
}

export function readVault(
  app: App,
  check: () => void,
  safe: (path: string) => Promise<void>,
): Pick<Local, "list" | "read"> {
  const v = app.vault,
    adapter = v.adapter;
  const ensure = async (path: string) => {
    check();
    validPath(path);
    if (protectedPath(path)) throw Error("受保护路径");
    await safe(path);
  };
  const read = async (path: string) => {
    await ensure(path);
    if (!(await adapter.exists(path))) return null;
    return new Uint8Array(await adapter.readBinary(path));
  };
  return {
    async list(links) {
      const skip = (p: string) =>
        links.has(p) || paddedPath(p) || protectedPath(p);
      const result = new Map<string, string>();
      const folders = [""];
      const visited = new Set<string>();
      while (folders.length) {
        const dir = folders.pop()!;
        if (visited.has(dir)) continue;
        visited.add(dir);
        if (dir) await ensure(dir);
        const list = await adapter.list(dir);
        for (const d of list.folders) if (!skip(d)) folders.push(d);
        if (!dir && (await adapter.exists(v.configDir)))
          folders.push(v.configDir);
        const ignore = (dir ? dir + "/" : "") + ".gitignore";
        if (
          !skip(ignore) &&
          !list.files.includes(ignore) &&
          (await adapter.exists(ignore))
        )
          list.files.push(ignore);
        for (const path of list.files) {
          if (skip(path)) continue;
          await ensure(path);
          const stat = await adapter.stat(path);
          if (!stat || stat.type !== "file")
            throw Error("目录扫描期间文件变化，请重试");
          result.set(path, stat.mtime + ":" + stat.size);
        }
      }
      return result;
    },
    read,
  };
}

export function localVault(
  app: App,
  store: DeviceStore,
  check: () => void,
  safe: (path: string) => Promise<void>,
  guard?: (path: string) => void,
  atomic?: Vault["process"],
): Local {
  const v = app.vault,
    adapter = v.adapter;
  const { read, list } = readVault(app, check, safe);
  return {
    read,
    list,
    canStage:
      typeof adapter.rename === "function" &&
      typeof adapter.mkdir === "function",
    canUpdate: (path) =>
      /\.md$/i.test(path)
        ? !!atomic && !!v.getFileByPath(path)
        : typeof adapter.rename === "function" &&
          typeof adapter.mkdir === "function",
    async stamp(path) {
      const stat = await adapter.stat(path);
      if (!stat) return;
      if (stat.type !== "file") throw Error("路径已变化 · " + path);
      return stat.mtime + ":" + stat.size;
    },
    backup: (p, b, source) => store.backup(p, b, source),
    async replace(path, expected, next, verify) {
      const old = await read(path);
      if ((old ? await blobId(old) : null) !== expected)
        throw Error("本地文件已变化，保留本机版本");
      for (const leaf of app.workspace.getLeavesOfType("markdown")) {
        const view = leaf.view;
        if (
          "file" in view &&
          (view.file as { path?: string } | null)?.path === path &&
          "editor" in view &&
          old
        ) {
          const editor = view.editor as { getValue(): string };
          if (editor.getValue() !== decode(old).replaceAll("\r\n", "\n"))
            throw Error("原文仍在编辑，稍后重试");
        }
      }
      check();
      guard?.(path);
      const file = v.getFileByPath(path);
      // Move to an excluded, unique path before deleting or replacing binary
      // data. Never unlink an unknown revision or write over a recreated file.
      if (old && (!next || !/\.md$/i.test(path))) {
        const dir = ".daily-folio-sync";
        const staged = dir + "/" + crypto.randomUUID();
        await safe(staged);
        if (!(await adapter.exists(dir))) await adapter.mkdir(dir);
        if (await adapter.exists(staged)) throw Error("原件路径已占用");
        await store.retain(staged, path, expected!);
        await verify?.();
        const current = await read(path);
        if (!current || (await blobId(current)) !== expected)
          throw new Paused("本地文件已变化");
        check();
        guard?.(path);
        await adapter.rename(path, staged);
        let moved: Bytes | undefined;
        try {
          moved = new Uint8Array(await adapter.readBinary(staged));
          if ((await blobId(moved)) !== expected)
            throw new Paused("移动时文件已变化");
          check();
          guard?.(path);
          if (next) await verify?.();
          if (await adapter.exists(path)) throw new Paused("文件已重新创建");
          check();
          guard?.(path);
          if (next) await v.createBinary(path, next.buffer);
        } catch (error) {
          if (!moved)
            throw Error("无法核验移动的文件，请从 " + staged + " 恢复 " + path);
          if (!(await adapter.exists(path)))
            await v.createBinary(path, moved.buffer);
          else await store.backup(path, moved, "移动期间变化");
          throw error;
        }
        // This check catches writes during replacement. The controller also
        // audits retained originals after checkpointing and on subsequent runs.
        const last = new Uint8Array(await adapter.readBinary(staged));
        if ((await blobId(last)) !== expected)
          throw new Paused("移动后原件有变化 · " + path);
        return;
      }
      if (!next) throw new Paused("文件已移动");
      if (!old) {
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (!(await adapter.exists(parent))) await adapter.mkdir(parent);
        }
        await verify?.();
        check();
        guard?.(path);
        await v.createBinary(path, next.buffer);
      } else if (atomic && file && path.toLowerCase().endsWith(".md")) {
        const before = decode(old);
        const update = (text: string) => {
          check();
          guard?.(path);
          if (text !== before) throw Error("本地原文已变化");
          return decode(next);
        };
        await atomic(file, update);
      } else throw new Paused("无法原子覆盖，请在本机备份中核对 · " + path);
    },
  };
}
