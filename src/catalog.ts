import { App, TFile } from "obsidian";
import { summarize, Summary } from "./core";
import { JournalSource } from "./journal-source";
type Row = Summary & { stamp: string };
export class Catalog {
  rows = new Map<string, Row>();
  paths = new Map<string, string>();
  private db?: IDBDatabase;
  private closed = false;
  private generation = new Map<string, number>();
  private queue: string[] = [];
  private running = false;
  constructor(
    private app: App,
    readonly source: JournalSource,
    private notify: () => void,
    private names: string[],
  ) {}
  async start() {
    const files = this.app.vault.getMarkdownFiles();
    for (const f of files) {
      const d = this.source.key(f.path);
      if (d) this.paths.set(d, f.path);
    }
    this.notify();
    try {
      const stored: unknown = this.app.loadLocalStorage("daily-folio-cache");
      let id = typeof stored === "string" ? stored : "";
      if (!id) {
        id = crypto.randomUUID();
        this.app.saveLocalStorage("daily-folio-cache", id);
      }
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open(
          "daily-folio-2-" +
            id +
            "-" +
            JSON.stringify([this.source.folder, this.source.format]),
          1,
        );
        req.onupgradeneeded = () => req.result.createObjectStore("summaries");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? Error("无法打开日记缓存"));
      });
      if (this.closed) {
        db.close();
        return;
      }
      this.db = db;
    } catch {
      /* Browsing also works when browser storage is unavailable. */
    }
    this.queue = [...this.paths.keys()].sort();
    void this.pump();
  }
  private async pump() {
    if (this.running || this.closed) return;
    this.running = true;
    while (this.queue.length && !this.closed) {
      const batch = this.queue.splice(-16);
      await Promise.all(batch.map((d) => this.read(d, false)));
      if (!this.closed) this.notify();
      await new Promise((r) => window.setTimeout(r, 12));
    }
    this.running = false;
  }
  focus(prefix: string) {
    if (!this.queue.length) return;
    const priority = this.queue.filter((d) => d.startsWith(prefix));
    if (priority.length)
      this.queue = this.queue
        .filter((d) => !d.startsWith(prefix))
        .concat(priority);
  }
  private store() {
    return this.db
      ?.transaction("summaries", "readwrite")
      .objectStore("summaries");
  }
  private async read(d: string, fresh: boolean) {
    const path = this.paths.get(d);
    if (!path || this.closed) return;
    const f = this.app.vault.getAbstractFileByPath(path);
    if (!(f instanceof TFile)) return;
    const stamp =
      "4:" +
      JSON.stringify(this.names) +
      ":" +
      f.stat.mtime +
      ":" +
      f.stat.size +
      ":" +
      f.stat.ctime;
    const rev = this.generation.get(d);
    const current = () => !this.closed && rev === this.generation.get(d);
    try {
      let row: Row | undefined;
      if (!fresh && this.db)
        row = await new Promise<Row | undefined>((resolve) => {
          const req = this.db!.transaction("summaries")
            .objectStore("summaries")
            .get(d);
          req.onsuccess = () => resolve(req.result as Row | undefined);
          req.onerror = () => resolve(undefined);
        });
      if (!current()) return;
      if (!row || row.stamp !== stamp) {
        const raw = await this.app.vault.cachedRead(f);
        if (!current()) return;
        row = { ...summarize(raw, this.names), stamp };
        this.rows.set(d, row);
        this.store()?.put(row, d);
      } else this.rows.set(d, row);
    } catch {
      /* Unreadable files stay accessible via the native editor. */
    }
  }
  revision(date: string) {
    return this.generation.get(date) ?? 0;
  }
  change(path: string, removed = false) {
    const d = this.source.key(path);
    if (!d || this.closed) return;
    this.generation.set(d, (this.generation.get(d) || 0) + 1);
    if (removed) {
      this.paths.delete(d);
      this.rows.delete(d);
      this.store()?.delete(d);
      this.notify();
      return;
    }
    this.paths.set(d, path);
    void this.read(d, true).then(() => {
      if (!this.closed) this.notify();
    });
  }
  close() {
    this.closed = true;
    this.db?.close();
  }
}
