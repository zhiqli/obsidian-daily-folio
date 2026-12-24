import { TFile } from "obsidian";
import type DailyFolio from "./main";

function stamp(file: TFile) {
  const { ctime, mtime, size } = file.stat;
  return JSON.stringify([file.path, ctime, mtime, size]);
}

// Missing marker = pre-picker settings. Null is terminal. A stamp alone
// never authorizes a write: verify the live TFile and contents on each boot.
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
    // Claim the migration before waiting for layout or doing asynchronous I/O.
    if (previous === undefined && !this.persist(null)) return;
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

  private persist(value: string | null) {
    const { opts, app } = this.plugin;
    opts.legacyBlank = value;
    try {
      app.saveLocalStorage("daily-folio-settings", opts);
      return true;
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
      if (previous !== undefined || this.persist(id)) this.file = file;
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
    if (this.plugin.opts.legacyBlank !== null) this.persist(null);
  }

  close() {
    this.closed = true;
    this.start();
    this.file = undefined;
  }
}
