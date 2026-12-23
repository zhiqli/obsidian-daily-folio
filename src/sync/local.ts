import type { App } from "obsidian";
import {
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
  private async put(store: string, key: string, value: State | Bytes) {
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
  async backup(path: string, bytes: Bytes) {
    await this.put("backup", path + "@" + (await blobId(bytes)), bytes);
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
): Local {
  const v = app.vault,
    adapter = v.adapter;
  const { read, list } = readVault(app, check, safe);
  return {
    read,
    list,
    backup: (p, b) => store.backup(p, b),
    async replace(path, expected, next) {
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
      const file = v.getFileByPath(path);
      if (!next) {
        if (file) await app.fileManager.trashFile(file);
        else if (old) await adapter.remove(path);
        return;
      }
      if (!old) {
        let parent = "";
        for (const part of path.split("/").slice(0, -1)) {
          parent = parent ? parent + "/" + part : part;
          if (!(await adapter.exists(parent))) await adapter.mkdir(parent);
        }
        check();
        await v.createBinary(path, next.buffer);
      } else if (file && path.toLowerCase().endsWith(".md")) {
        const before = decode(old);
        await v.process(file, (text) => {
          check();
          if (text !== before) throw Error("本地原文已变化");
          return decode(next);
        });
      } else if (file) await v.modifyBinary(file, next.buffer);
      else await adapter.writeBinary(path, next.buffer);
    },
  };
}
