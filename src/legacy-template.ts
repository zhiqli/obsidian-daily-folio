import { Notice, TFile, type Vault } from "obsidian";
import type DailyFolio from "./main";

function stamp(file: TFile) {
  const { ctime, mtime, size } = file.stat;
  return JSON.stringify([file.path, ctime, mtime, size]);
}

// Both keys use Obsidian's device-local, vault-scoped storage. A failed
// first write to the settings must never look like a fresh upgrade.
const guardKey = "daily-folio-blank-migration-v1";
const settingsKey = "daily-folio-settings";
const blocked = "blocked";
// Survive re-evaluation of the plugin bundle while the same window and
// Vault object live. This cannot replace durable storage across processes.
const failureKey = Symbol.for("daily-folio.blank-migration.failed-vaults");
const session = window as typeof window & {
  [failureKey]?: WeakSet<Vault>;
};
const failedVaults = (session[failureKey] ??= new WeakSet<Vault>());

export class LegacyTemplate {
  private file?: TFile;
  private pending = false;
  private closed = false;
  private begin?: () => void;
  ready: Promise<void> = Promise.resolve();
  constructor(private plugin: DailyFolio) {}

  prepare(previous: string | null | undefined) {
    const { opts } = this.plugin;
    const path = opts.template;
    if (!path || previous === null) return;
    const { app } = this.plugin;
    let guard: unknown;
    try {
      guard = app.loadLocalStorage(guardKey);
    } catch {
      this.deny();
      return;
    }
    if (
      failedVaults.has(app.vault) ||
      (previous === undefined ? guard != null : guard !== previous)
    ) {
      this.deny();
      return;
    }
    // Claim before layout. An interruption between any two writes leaves
    // either a terminal null or a guard that cannot authorize the stamp.
    if (previous === undefined) {
      const claimed = this.guard(blocked);
      const recorded = this.persist(null);
      if (!claimed || !recorded) {
        this.warn(claimed || recorded);
        return;
      }
    }
    this.pending = true;
    this.ready = new Promise<void>((resolve) => {
      this.begin = () =>
        resolve(
          this.pending && !this.closed
            ? this.inspect(path, previous)
            : undefined,
        );
    });
  }

  start() {
    this.begin?.();
    this.begin = undefined;
  }

  private guard(value: string) {
    const { app } = this.plugin;
    try {
      app.saveLocalStorage(guardKey, value);
      return app.loadLocalStorage(guardKey) === value;
    } catch {
      return false;
    }
  }

  private warn(durable: boolean) {
    if (!durable) failedVaults.add(this.plugin.app.vault);
    new Notice(
      durable
        ? "无法确认旧空模板，已停用兼容。请检查本机存储并重新选择有内容的模板，或清除模板路径。"
        : "本机无法保存模板检查结果，本次禁用空模板兼容。重启后可能丢失此状态，请先恢复存储并确认模板内容或清除路径。",
      0,
    );
  }

  private deny() {
    const claimed = this.guard(blocked);
    const recorded = this.persist(null);
    if (!claimed || !recorded) this.warn(claimed || recorded);
    else failedVaults.delete(this.plugin.app.vault);
  }

  private persist(value: string | null) {
    const { opts, app } = this.plugin;
    opts.legacyBlank = value;
    try {
      app.saveLocalStorage(settingsKey, opts);
      const saved = app.loadLocalStorage(settingsKey) as {
        template?: string;
        legacyBlank?: string | null;
      } | null;
      if (saved?.template === opts.template && saved?.legacyBlank === value)
        return true;
      opts.legacyBlank = null;
      return false;
    } catch {
      opts.legacyBlank = null;
      return false;
    }
  }

  private async inspect(path: string, previous?: string) {
    const { vault } = this.plugin.app;
    try {
      const file = vault.getAbstractFileByPath(path);
      if (
        !(file instanceof TFile) ||
        file.path !== path ||
        file.extension !== "md"
      )
        return this.revoke();
      const id = stamp(file);
      if (previous !== undefined && id !== previous) return this.revoke();
      const raw = await vault.read(file);
      if (this.closed || !this.pending) return;
      if (
        raw.trim() ||
        vault.getAbstractFileByPath(path) !== file ||
        stamp(file) !== id
      )
        return this.revoke();
      this.pending = false;
      if (previous === undefined && (!this.persist(id) || !this.guard(id))) {
        this.deny();
        return;
      }
      this.file = file;
    } catch {
      this.revoke();
    }
  }

  changed(path: string, folder = false) {
    const target = this.plugin.opts.template;
    if (target === path || (folder && target.startsWith(path + "/")))
      this.revoke();
  }

  allows(file: TFile) {
    return (
      !!this.file &&
      this.file === file &&
      stamp(file) === this.plugin.opts.legacyBlank
    );
  }

  revoke() {
    if (this.closed) return;
    this.pending = false;
    this.file = undefined;
    if (this.plugin.opts.legacyBlank !== null) this.deny();
  }

  close() {
    this.closed = true;
    this.start();
    this.file = undefined;
  }
}
