import {
  Vault,
  FileSystemAdapter,
  Notice,
  Platform,
  requestUrl,
  setIcon,
  type Setting,
} from "obsidian";
import type DailyFolio from "../main";
import { GitHub, type Credential, type Secrets } from "./github";
import { DeviceStore, localVault, readVault } from "./local";
import {
  blobId,
  decode,
  encode,
  AuthError,
  Paused,
  RetryAfter,
  Timeout,
  defaults,
  emptyState,
  protectedPath,
  exclusions,
  type Config,
  type State,
  type Remote,
  type Strategy,
} from "./model";
import { Edits, type Risk } from "./protection";
import { Policy, wifiAllowed, type Trigger } from "./policy";
import { matches, scan, synchronize, type Review } from "./run";
import { hasMarkers } from "./merge";
import { SyncScreen } from "./screen";
import { SyncUI } from "./ui";

const configKey = "daily-folio-sync";
type Keychain = {
  getSecret(id: string): string | null;
  setSecret(id: string, value: string): void;
};
export class SyncController {
  c: Config;
  state: State = emptyState();
  policy = new Policy();
  busy = false;
  private pollingReview = false;
  private reviewRequested = false;
  get showingProgress() {
    return (
      this.busy &&
      !(this.pollingReview && this.awaitingUser && this.risks.length)
    );
  }
  requestReview() {
    if (this.busy && this.pollingReview) this.reviewRequested = true;
    else this.trigger("manual");
  }
  status = "待同步";
  last = "";
  log: string[] = [];
  counts = "";
  readonly screen = new SyncScreen();
  progress = "";
  private session = 0;
  private stopped = false;
  private cleanup: (() => void)[] = [];
  private timer?: number;
  private changed = new Set<string>();
  private notifiedReview = "";
  lastError = "";
  private store?: DeviceStore;
  edits: Edits;
  failedDrafts = new Map<
    string,
    { text: string; initial: string; path: string }
  >();
  waiting = new Map<string, string>();
  risks: Risk[] = [];
  private storageFailed = false;
  // A queue invalidates cached paths. Only a completed comparison can
  // establish a count, including when the user cancels the subsequent review.
  private countVerified = false;
  private queueMarked = false;
  private get needsCount() {
    return !this.countVerified || this.changed.has("*");
  }
  get displayLabel() {
    const name =
      this.label === "待审查" && this.risks.length
        ? "需确认 " + this.risks.length + " 项"
        : this.label;
    if (this.lastError && !this.busy && name === "待同步")
      return "同步失败 · " + this.lastError;
    if (!this.needsCount || this.busy) return name;
    const reason =
      name !== this.status &&
      this.status !== "已同步" &&
      this.status !== "待同步"
        ? " · " + this.status
        : "";
    return (name === "已同步" ? "待同步" : name) + reason + " · 数量待核实";
  }
  get pendingSummary() {
    const prefix =
      (this.c.automatic && !this.policy.manual
        ? "自动同步已开启"
        : "自动同步已暂停") + " · 本地保存继续 · 待同步 ";
    if (this.needsCount || this.busy) return prefix + "数量待核实";
    const paths = new Set([
      ...this.waiting.keys(),
      ...this.state.conflicts.keys(),
      ...this.changed,
    ]);
    for (const risk of this.risks) paths.add(risk.path);
    return (
      prefix +
      (paths.size
        ? paths.size + " 项"
        : this.label === "已同步"
          ? "0 项"
          : "数量待核实")
    );
  }
  backups() {
    if (!this.store) throw Error("本机记录尚未就绪");
    return this.store;
  }
  toggleAutomatic() {
    const enable = !this.c.automatic || this.policy.manual;
    this.c.automatic = enable;
    if (!enable) {
      this.currentUI?.cancel();
      window.clearTimeout(this.timer);
    } else {
      this.policy.manual = false;
      this.app.saveLocalStorage("daily-folio-offline-" + this.c.binding, false);
      this.trigger("start");
    }
    this.persist();
    this.paint();
  }
  private bar?: HTMLElement;
  private running?: Promise<void>;
  private currentUI?: SyncUI;
  private seenNetworkLoss = false;
  private lastStart = -Infinity;
  private inherited = new Set<string>();
  private writingPath?: string;
  private blockedBindings = new Set<string>();
  private watchedBinding?: string;
  private excluded?: ReturnType<typeof exclusions>;
  private echo?: (path: string, serial: number) => Promise<void>;
  private eventSerial = 0;
  private pendingEvent = new Map<string, number>();
  private beforeLoss?: string;
  // A previous clean token survives silent write failures. Keep a separate
  // latch in each backend, outside the scan journal and baseline transaction.
  private async blockSession(binding: string, store: DeviceStore) {
    this.blockedBindings.add(binding);
    const key = "daily-folio-recovery-" + binding;
    let saved = false;
    try {
      this.app.saveLocalStorage(key, true);
      saved = this.app.loadLocalStorage(key) === true;
    } catch {
      /* Try the independent database transaction even on quota errors. */
    }
    try {
      await store.requireRecovery(true);
      return true;
    } catch {
      return saved;
    }
  }
  // Leave a durable signal even if both guard stores become unwritable
  // later in this session. An unclean exit requires conservative review.
  private armSession() {
    const binding = this.c.binding,
      key = "daily-folio-session-" + binding;
    const previous: unknown = this.app.loadLocalStorage(key);
    // A missing token is not evidence of a failed write. The separate
    // recovery latches and armed scan journal still survive token loss.
    if (previous && previous !== "clean") this.blockedBindings.add(binding);
    this.watchedBinding = binding;
    try {
      this.app.saveLocalStorage(key, "active");
      if (this.app.loadLocalStorage(key) !== "active")
        throw Error("无法启用会话保护");
    } catch {
      void this.blockSession(binding, this.store!);
    }
    this.cleanup.push(() => {
      this.watchedBinding = undefined;
      if (!this.blockedBindings.has(binding)) {
        try {
          this.app.saveLocalStorage(key, "clean");
        } catch {
          /* Leave the session armed. */
        }
      }
    });
  }
  constructor(readonly plugin: DailyFolio) {
    const key = "daily-folio-edits";
    this.edits = new Edits(
      (this.app.loadLocalStorage(key) ?? []) as [string, number][],
      (entries) => {
        try {
          this.app.saveLocalStorage(key, entries);
          this.storageFailed = false;
        } catch {
          this.storageFailed = true;
        }
      },
    );
    const previous = this.app.loadLocalStorage(configKey) as Config | null;
    this.c = {
      ...defaults(this.app.vault.configDir),
      ...previous,
      automatic: previous?.automatic ?? !!previous?.confirmed,
    };
  }
  get app() {
    return this.plugin.app;
  }
  get ui() {
    return (this.currentUI ??= new SyncUI(this));
  }
  get active() {
    return this.c.enabled && !!this.c.binding && !!this.c.confirmed;
  }
  get canGit() {
    return Platform.isDesktopApp;
  }
  get mobile() {
    return !!Platform.isMobile;
  }
  get label() {
    return this.showingProgress
      ? "同步中 · " + this.progress
      : this.seenNetworkLoss || (this.policy.offline && !this.policy.manual)
        ? "离线使用"
        : this.awaitingUser
          ? "待审查"
          : this.policy.offline
            ? "离线使用"
            : this.state.conflicts.size
              ? "存在冲突 · " + this.state.conflicts.size
              : this.status;
  }
  get network() {
    const nav = window.navigator as Navigator & {
      connection?: { type?: string };
    };
    return wifiAllowed(this.mobile, this.c.mobileData, nav.connection?.type);
  }
  credentials(c: Config): Secrets {
    const app = this.app as unknown as { secretStorage?: Keychain };
    const storage = app.secretStorage;
    if (!storage)
      throw Error("GitHub 登录需要支持密钥存储的 Obsidian 版本，请升级");
    return {
      read: () => {
        const value = storage.getSecret(c.secret);
        return value ? (JSON.parse(value) as Credential) : null;
      },
      write: (t) => storage.setSecret(c.secret, JSON.stringify(t)),
    };
  }
  github(c: Config, check: () => void) {
    return new GitHub(c, requestUrl, this.credentials(c), check, (message) => {
      if (c === this.c) this.record(message);
    });
  }
  async desktop(c: Config, check: () => void) {
    const adapter = this.app.vault.adapter;
    if (this.canGit && adapter instanceof FileSystemAdapter) {
      const git = (await import("../git")).createGit(
        Platform,
        c.timeout,
        check,
      );
      return { git, root: adapter.getBasePath() };
    }
    throw Error("请在 Obsidian 桌面端打开本地 Git 工作区");
  }
  renderSetting(setting: Setting) {
    const container = setting.settingEl.createDiv({ cls: "df-sync-controls" });
    const render = () => {
      container.empty();
      if (!this.c.enabled) return;
      this.ui.controls(container, render);
    };
    setting.settingEl.addClass("df-sync-setting");
    setting.addToggle((toggle) =>
      toggle.setValue(this.c.enabled).onChange((value) => {
        this.configure({ ...this.c, enabled: value });
        render();
      }),
    );
    render();
  }
  persist() {
    this.app.saveLocalStorage(configKey, this.c);
  }
  private async connection(c: Config, check: () => void) {
    let remote: Remote;
    let safe: (path: string) => Promise<void> = async () => {};
    const isGit = await this.app.vault.adapter.exists(".git");
    if (c.engine === "git") {
      const { git, root } = await this.desktop(c, check);
      remote = git.repository(root, {
        branch: c.branch,
        remote: c.remote!,
        url: c.url!,
      });
      safe = (path) => git.safePath(root, path);
    } else {
      if (isGit)
        throw Error("检测到 Git 工作区，请在桌面端重新配置同步以使用系统 Git");
      remote = this.github(c, check);
    }
    return { remote, safe };
  }
  async preview(c: Config, check: () => void): Promise<Review> {
    const { remote, safe } = await this.connection(c, check);
    const plan = await scan({
      state: emptyState(),
      remote,
      local: readVault(this.app, check, safe),
      rules: c.rules,
      check,
    });
    if (!plan) throw Error("无法获取同步预览");
    const { head, here, report } = plan;
    return { head, here, report };
  }
  private approval?: { review: Review; strategy: Strategy };
  configure(
    next: Config,
    preview = false,
    once = false,
    approval?: { review: Review; strategy: Strategy },
  ) {
    this.approval = approval;
    if (next.binding !== this.c.binding) next.confirmed = false;
    this.stop();
    this.c = next;
    this.persist();
    this.policy = new Policy();
    this.state = emptyState();
    this.counts = "";
    this.notifiedReview = "";
    this.lastError = "";
    this.failuresShown.clear();
    this.status = "待同步";
    this.countVerified = false;
    this.queueMarked = false;
    this.changed.clear();
    this.waiting.clear();
    this.risks = [];
    this.last = "";
    this.progress = "";
    if (this.active || preview) this.start(preview, once);
    this.plugin.refresh();
  }
  start(preview = false, once = false) {
    if ((!this.active && !preview) || this.stopped || this.store) return;
    const id = this.session;
    const sessionKey = "daily-folio-queue-" + this.c.binding;
    const review = this.app.loadLocalStorage(
      "daily-folio-review-" + this.c.binding,
    ) as boolean | { queue: string[] } | null;
    this.awaitingUser = !!review;
    this.risks = (this.app.loadLocalStorage(
      "daily-folio-risks-" + this.c.binding,
    ) ?? []) as Risk[];
    if (this.risks.length) this.awaitingUser = true;
    this.changed = new Set(
      this.app.loadLocalStorage(sessionKey) as string[] | null,
    );
    // Legacy review flags and queues carry no evidence of a completed scan.
    this.countVerified =
      !!review &&
      typeof review === "object" &&
      Array.isArray(review.queue) &&
      review.queue.length === this.changed.size &&
      review.queue.every((p) => this.changed.has(p));
    this.policy.manual = !!this.app.loadLocalStorage(
      "daily-folio-offline-" + this.c.binding,
    );
    this.log =
      (this.app.loadLocalStorage("daily-folio-log-" + this.c.binding) as
        string[] | null) ?? [];
    const store = (this.store = new DeviceStore(this.c.binding));
    void (async () => {
      await this.running;
      if (id !== this.session) return;
      this.state = await store.load();
      if (id !== this.session) return;
      this.inherited = new Set(this.state.base.keys());
      this.state.stamps.clear();
      this.ready = true;
      if (this.active) this.watch();
      if (this.policy.manual && !preview) this.paint();
      else this.trigger(preview ? "manual" : "start", once);
    })().catch(() => {
      if (id === this.session) this.warn("无法读取本机同步记录");
    });
  }
  private watch() {
    this.armSession();
    const configured = exclusions(this.c.rules, new Map());
    this.excluded = configured;
    const sessionKey = "daily-folio-queue-" + this.c.binding;
    const vault = this.app.vault;
    const change = (path: string) => {
      if (protectedPath(path)) return;
      if (/(^|\/)\.gitignore$/.test(path)) this.excluded = configured;
      else {
        try {
          if (this.excluded?.(path, this.state.base.has(path))) return;
        } catch {
          /* Scan invalid paths to report them. */
        }
      }
      const echo = !this.busy ? this.echo : undefined;
      this.pendingEvent.set(path, ++this.eventSerial);
      // An inline Vault event is checked by content after replace. Editor
      // events always advance the generation, even inside that operation.
      if (this.writingPath !== path) this.edits.changed(path);
      this.countVerified = false;
      this.changed.add(path);
      // A restored queue may already contain thousands of paths. Keep those
      // entries and force a rescan on restart even if we exit before finally.
      if (!this.queueMarked) {
        try {
          const saved = this.app.loadLocalStorage(sessionKey) as
            string[] | null;
          this.app.saveLocalStorage(sessionKey, [
            ...new Set([...(saved ?? []), path, "*"]),
          ]);
          this.queueMarked = true;
        } catch {
          // Keep the in-memory queue and require review if the process exits.
          this.blockedBindings.add(this.c.binding);
        }
      }
      this.state.stamps.delete(path);
      this.status = "待同步";
      if (!this.busy) {
        this.paint();
        this.schedule();
        if (echo)
          void echo(path, this.eventSerial).catch(() => {
            /* Keep the event queued when verification fails. */
          });
      }
    };
    for (const event of ["create", "modify", "delete"] as const) {
      const ref = vault.on(event as "create", (f) => change(f.path));
      this.cleanup.push(() => vault.offref(ref));
    }
    const rename = vault.on("rename", (f, old) => {
      change(old);
      change(f.path);
    });
    this.cleanup.push(() => vault.offref(rename));
    const listen = (target: EventTarget, event: string, fn: () => void) => {
      target.addEventListener(event, fn);
      this.cleanup.push(() => target.removeEventListener(event, fn));
    };
    const w = this.app.workspace;
    if (w.on) {
      const edit = w.on("editor-change", (_, info) => {
        if (info.file) this.edits.changed(info.file.path);
      });
      const open = w.on("file-open", (f) => {
        if (f) this.edits.changed(f.path, false);
      });
      this.cleanup.push(
        () => w.offref(edit),
        () => w.offref(open),
      );
    }
    const doc = this.app.workspace.containerEl.ownerDocument;
    // Catch input before editor-change, including IME sessions that leave
    // the buffer unchanged by the time publication resumes.
    const input = (event: Event) => {
      for (const { view } of w.getLeavesOfType("markdown")) {
        const file = (view as { file?: { path: string } }).file;
        if (file && view.containerEl?.contains(event.target as Node))
          this.edits.changed(file.path, false);
      }
    };
    for (const event of ["compositionstart", "beforeinput"]) {
      doc.addEventListener(event, input, true);
      this.cleanup.push(() => doc.removeEventListener(event, input, true));
    }
    listen(doc, "visibilitychange", () =>
      this.trigger(doc.hidden ? "hide" : "focus"),
    );
    listen(window, "focus", () => this.trigger("focus"));
    listen(window, "offline", () => {
      if (!this.seenNetworkLoss) this.beforeLoss = this.status;
      this.seenNetworkLoss = true;
      this.status = "离线使用";
      this.paint();
    });
    listen(window, "online", () => {
      if (this.seenNetworkLoss) {
        this.seenNetworkLoss = false;
        if (this.status === "离线使用")
          this.status = this.beforeLoss ?? "待同步";
        this.beforeLoss = undefined;
        this.trigger("online");
        this.paint();
      }
    });
    if (
      !Number.isInteger(this.c.minutes) ||
      this.c.minutes < 1 ||
      this.c.minutes > 1440
    )
      this.c.minutes = 5;
    const interval = window.setInterval(() => {
      if (!doc.hidden) this.trigger("timer");
    }, this.c.minutes * 60000);
    this.cleanup.push(() => window.clearInterval(interval));
    if (!this.mobile) {
      this.bar = this.plugin.addStatusBarItem();
      this.bar.addClass("df-sync-icon");
      this.bar.onclick = () => this.ui.panel();
    }
    const commands: [string, string, () => void][] = [
      ["sync", "立即同步", () => this.trigger("manual")],
      ["sync-status", "查看同步状态", () => this.ui.panel()],
      ["sync-offline", "切换离线模式", () => this.toggleOffline()],
      [
        "sync-resolve",
        "解决同步冲突",
        () => {
          const [path] = this.state.conflicts.keys();
          if (
            path &&
            this.state.conflicts.size === 1 &&
            this.state.conflicts.get(path)?.kind === "markers"
          )
            void this.ui
              .resolveText(path)
              .catch(
                (e: unknown) =>
                  new Notice(e instanceof Error ? e.message : "无法读取冲突"),
              );
          else this.ui.panel();
        },
      ],
    ];
    for (const [key, name, callback] of commands) {
      this.plugin.addCommand({ id: key, name, callback });
      this.cleanup.push(() => this.plugin.removeCommand(key));
    }
    this.paint();
  }
  private schedule() {
    window.clearTimeout(this.timer);
    if (this.c.automatic && !this.policy.offline)
      this.timer = window.setTimeout(
        () => this.trigger("change"),
        this.mobile ? 3000 : 30000,
      );
  }
  private ready = false;
  private scopePaused = false;
  awaitingUser = false;
  private pending(value: boolean) {
    if (!value) this.scopePaused = false;
    this.awaitingUser = value;
    this.app.saveLocalStorage("daily-folio-review-" + this.c.binding, value);
  }
  stop() {
    this.screen.stop();
    if (this.busy && this.watchedBinding)
      this.blockedBindings.add(this.watchedBinding);
    this.pollingReview = this.reviewRequested = false;
    this.session++;
    this.echo = undefined;
    this.pendingEvent.clear();
    this.lastStart = -Infinity;
    this.beforeLoss = undefined;
    this.seenNetworkLoss = false;
    this.ready = false;
    this.scopePaused = false;
    this.awaitingUser = false;
    this.busy = false;
    this.currentUI?.stop();
    for (const release of this.cleanup.splice(0)) release();
    window.clearTimeout(this.timer);
    this.bar?.remove();
    this.bar = undefined;
    const old = this.store;
    this.store = undefined;
    if (old)
      void (this.running ?? Promise.resolve())
        .finally(() => old.close())
        .catch(() => {});
  }
  unload() {
    this.stopped = true;
    this.stop();
  }
  // The Vault contract serializes the synchronous transform with its commit.
  // Do not infer that guarantee from an adapter or a look-alike process method.
  private atomicUpdate() {
    const vault = this.app.vault;
    if (
      typeof Vault === "function" &&
      vault instanceof Vault &&
      typeof vault.process === "function" &&
      vault.process === Vault.prototype.process
    )
      return vault.process.bind(vault);
    return undefined;
  }
  private async conflictFile(path: string) {
    if (!this.store || this.busy) throw Error("请等待同步结束");
    const item = this.state.conflicts.get(path);
    if (!item) throw Error("冲突已处理，请刷新");
    const id = this.session;
    const check = () => {
      if (id !== this.session || this.state.conflicts.get(path) !== item)
        throw Error("冲突已变化，请重新打开");
      if (this.busy) throw Error("请等待同步结束");
      if (this.plugin.protectedEditor(path))
        throw new Error("文件已打开或有草稿，请稍后再试");
    };
    const guard = this.edits.begin(
      (p) => this.plugin.protectedEditor(p),
      async () => new Map(),
    );
    const store = this.store;
    const desktop =
      this.c.engine === "git" ? await this.desktop(this.c, check) : null;
    const local = localVault(
      this.app,
      store,
      check,
      desktop
        ? (path) => desktop.git.safePath(desktop.root, path)
        : async () => {},
      guard.check,
      this.atomicUpdate(),
    );
    const current = await local.read(path);
    if (!current) throw Error("请先恢复待确认的文件");
    const ready = async () => {
      check();
      const reason = guard.blocked(path, await local.stamp?.(path));
      if (reason) throw Error(reason + " · " + path);
      guard.check(path);
    };
    return { current, item, store, local, check, ready };
  }
  async textConflict(path: string) {
    const { current, item, store, local, check, ready } =
      await this.conflictFile(path);
    if (item.kind !== "markers") throw Error("请重新打开同步状态");
    const text = decode(current);
    const expected = await blobId(current);
    return {
      text,
      save: async (result: string) => {
        if (hasMarkers(result)) throw Error("请清除剩余的冲突标记");
        check();
        await store.backup(path, current);
        if (!local.canUpdate?.(path))
          throw Error("无法安全覆盖，合并结果请复制到库外，原文件保留待审");
        const next = text.includes("\r\n")
          ? result.replaceAll("\n", "\r\n")
          : result;
        await ready();
        await local.replace(path, expected, encode(next));
        check();
        this.state.stamps.delete(path);
        await this.finishConflict(path);
      },
    };
  }
  async resolve(path: string, remove: boolean) {
    const { item, local, check } = await this.conflictFile(path);
    if (item.kind === "markers") return;
    if (item.copy && !(await local.read(item.copy)))
      throw Error("请先恢复远端副本，再确认保留两份");
    if (remove) throw Error("不支持安全删除，请先导出本机备份并手动核对");
    check();
    await this.finishConflict(path);
  }
  private async finishConflict(path: string) {
    const item = this.state.conflicts.get(path);
    if (!item || !this.store) return;
    const next = structuredClone(this.state);
    if (item.remote) next.base.set(path, item.remote);
    else next.base.delete(path);
    next.head = undefined;
    next.conflicts.delete(path);
    const session = this.session;
    this.busy = true;
    try {
      await this.store.save(next);
    } catch (error) {
      if (session === this.session) {
        this.status = "待同步";
        this.changed.add(path);
      }
      throw error;
    } finally {
      if (session === this.session) this.busy = false;
    }
    if (session !== this.session) return;
    this.state = next;
    this.status = "待同步";
    this.paint();
    window.clearTimeout(this.timer);
    if (
      !this.state.conflicts.size &&
      !this.policy.offline &&
      !this.awaitingUser &&
      window.navigator.onLine !== false
    )
      this.trigger("change");
  }
  toggleOffline() {
    this.policy.manual = !this.policy.offline;
    this.app.saveLocalStorage(
      "daily-folio-offline-" + this.c.binding,
      this.policy.manual,
    );
    if (this.policy.manual) this.currentUI?.cancel();
    else this.trigger("manual");
    this.paint();
  }
  icon(el: HTMLElement) {
    const name = this.label;
    const icon =
      (this.awaitingUser || !!this.lastError) &&
      !this.showingProgress &&
      name !== "离线使用"
        ? "cloud-alert"
        : this.showingProgress
          ? "refresh-cw"
          : name === "离线使用"
            ? "cloud-off"
            : this.state.conflicts.size
              ? "cloud-alert"
              : name === "已同步" && !this.needsCount
                ? "cloud-check"
                : "cloud-upload";
    el.empty();
    setIcon(el, icon);
    const display = this.displayLabel;
    el.setAttribute("aria-label", display);
    el.title = [display, this.last, this.lastError].filter(Boolean).join(" · ");
    el.toggleClass("is-syncing", this.showingProgress);
    el.toggleClass(
      "has-conflicts",
      !this.showingProgress &&
        (this.awaitingUser || !!this.state.conflicts.size),
    );
  }
  paint() {
    if (this.bar) this.icon(this.bar);
    for (const leaf of this.app.workspace.getLeavesOfType("daily-folio")) {
      const el =
        leaf.view.containerEl.querySelector<HTMLElement>(".df-sync-icon");
      if (el) this.icon(el);
    }
    this.currentUI?.refresh();
  }
  private record(message: string) {
    this.log.unshift(new Date().toLocaleString() + " · " + message);
    this.log.length = Math.min(this.log.length, 30);
    this.app.saveLocalStorage("daily-folio-log-" + this.c.binding, this.log);
  }
  private failuresShown = new Set<string>();
  private warn(message: string, key = message) {
    this.status = "待同步";
    if (!this.failuresShown.has(key)) {
      this.failuresShown.add(key);
      new Notice(message, 7000);
      try {
        this.record(message);
      } catch {
        /* Surface the original error even if log storage is full. */
      }
    }
    this.lastError = message;
    this.paint();
  }
  trigger(why: Trigger, once = false) {
    if (why === "manual" && !this.store && this.c.enabled && this.c.binding) {
      this.start(true);
      return;
    }
    if (!this.ready || !this.c.enabled || this.stopped || this.busy) return;
    if (
      why !== "manual" &&
      (!this.c.automatic || !this.active || this.scopePaused)
    )
      return;
    if (!this.policy.allow(why)) {
      if (why === "manual")
        new Notice(
          this.policy.auth ? "请重新连接 GitHub" : "GitHub 限流中，稍后重试",
        );
      return;
    }
    // Lifecycle events often arrive in bursts. Preserve the edit debounce,
    // explicit manual action and periodic checks independently.
    const elapsed = Date.now() - this.lastStart;
    if (
      ["focus", "hide", "online"].includes(why) &&
      elapsed >= 0 &&
      elapsed < 30000 &&
      !this.policy.offline
    )
      return;
    if (!this.network && !once) {
      this.status = "等待 Wi-Fi";
      this.paint();
      if (why === "manual") this.ui.allowNetwork();
      return;
    }

    if (window.navigator.onLine === false) {
      this.seenNetworkLoss = true;
      this.status = "离线使用";
      this.paint();
      return;
    }
    const id = this.session;
    window.clearTimeout(this.timer);
    this.lastStart = Date.now();
    this.echo = undefined;
    this.ui.cancelled = false;
    this.busy = true;
    this.pollingReview =
      why !== "manual" && this.awaitingUser && !!this.risks.length;
    this.progress = "检查远端更新";
    this.paint();
    const previous = this.running;
    this.running = (async () => {
      await previous;
      if (this.session === id) await this.run(id, why, once);
    })();
  }
  async acknowledgeOriginal(risk: Risk) {
    const store = this.store;
    if (this.busy || !store || !risk.original || !this.risks.includes(risk))
      throw Error("请刷新同步状态");
    // Acknowledge only the exact exported revision. A subsequent write to
    // the same descriptor is independently detected at the next audit.
    const { staged, version } = risk.original;
    await store.retain(staged, risk.path, version);
    if (store === this.store) this.trigger("manual");
  }
  private async run(id: number, why: Trigger, once: boolean) {
    const { c, state, policy, approval } = this;
    this.approval = undefined;
    const store = this.store!;
    const ui = this.ui;
    const check = () => {
      if (this.storageFailed) throw new Paused("无法记录编辑时间，尚未同步");
      if (
        id !== this.session ||
        (policy.manual && why !== "manual") ||
        ui.cancelled
      )
        throw new Paused("已暂停");
      if (!once && !this.network) throw new Paused("等待 Wi-Fi");
    };

    const keepAwake = () => {
      if (this.mobile)
        this.screen.start(this.app.workspace.containerEl.ownerDocument);
    };

    const before = state.conflicts.size;
    // Only a complete scan can replace the recovery queue.
    let recover: (() => void) | undefined;
    const completedReview =
      this.countVerified && !this.changed.size && this.awaitingUser;
    const quick = why === "focus" && this.countVerified && !this.waiting.size;
    this.countVerified = false;
    let audit: (() => Promise<void>) | undefined;
    const dirty = this.changed;
    this.changed = new Set();
    if (why === "manual" || dirty.has("*")) state.stamps.clear();
    else for (const p of dirty) state.stamps.delete(p);
    try {
      this.plugin.checkLegacyEditors?.();
      keepAwake();
      if (this.storageFailed) this.edits.flush();
      const protection = this.edits.begin(
        (p) => this.plugin.protectedEditor(p),
        async (risks) => {
          check();
          if (why !== "manual") throw new Paused("等待确认");
          this.screen.stop();
          const answers = await ui.reviewRisks(risks);
          check();
          keepAwake();
          return answers;
        },
        why === "manual",
        (p, disk) => this.plugin.uploadReason(p, disk),
      );
      protection.pending = (risks) => {
        check();
        this.risks = [
          ...risks,
          ...this.risks.filter((r) => protection.waiting.has(r.path)),
        ];
        this.pending(true);
        if (why !== "manual") this.pollingReview = true;
        this.app.saveLocalStorage("daily-folio-risks-" + c.binding, this.risks);
      };
      const resolved = new Set<string>();
      const settled = new Set<string>();
      const { remote, safe } = await this.connection(c, check);
      audit = async () => {
        const found: Risk[] = [];
        for (const { staged, path, version } of await store.originals()) {
          check();
          await safe(staged);
          const adapter = this.app.vault.adapter;
          // A failed rename may leave only a write-ahead record.
          if (!(await adapter.exists(staged))) continue;
          const bytes = new Uint8Array(await adapter.readBinary(staged));
          const current = await blobId(bytes);
          if (current === version) continue;
          await store.backup(path, bytes, "原件晚写 · " + staged);
          found.push({
            path,
            local: current,
            remote: null,
            original: { staged, version: current },
            reason: "原件有新写入，请从本机备份导出核对 · " + staged,
          });
        }
        check();
        this.risks = [...this.risks.filter((r) => !r.original), ...found];
        if (found.length) {
          this.pending(true);
          for (const r of found) protection.waiting.set(r.path, "原件有新写入");
          this.app.saveLocalStorage(
            "daily-folio-risks-" + c.binding,
            this.risks,
          );
        }
      };
      await audit();
      const local = localVault(
        this.app,
        store,
        check,
        safe,
        protection.check,
        this.atomicUpdate(),
      );
      const sessionKey = "daily-folio-session-" + c.binding;
      const recoveryKey = "daily-folio-recovery-" + c.binding;
      const dbRecovery = await store.recoveryRequired();
      const localRecovery = !!this.app.loadLocalStorage(recoveryKey);
      const recovering =
        dbRecovery ||
        localRecovery ||
        this.blockedBindings.has(c.binding) ||
        this.app.loadLocalStorage(sessionKey) === "blocked";
      if (recovering) this.blockedBindings.add(c.binding);
      const key = "daily-folio-unverified-base-" + c.binding;
      const fallback = "daily-folio-scan-guard-" + c.binding;
      const readPaths = (name: string) =>
        (this.app.loadLocalStorage(name) ?? []) as string[];
      const writePaths = (name: string, paths: string[]) => {
        this.app.saveLocalStorage(name, paths.length ? paths : null);
        if (JSON.stringify(readPaths(name)) !== JSON.stringify(paths))
          throw Error("同步保护记录未保存");
      };
      const previous = await store.loadGuard();
      const backup = readPaths(fallback);
      const uncertain = new Set([...readPaths(key), ...previous, ...backup]);
      // 0.8.11 journalled inherited differences as if a checkpoint failed.
      // Reclassify legacy review rows from fresh bytes, retaining real recovery latches.
      let migrated = false;
      for (const risk of this.risks)
        if (
          !risk.mergeable &&
          (risk.manualOnly || risk.reason?.startsWith("共同基线未核实")) &&
          !risk.recovery
        )
          migrated = uncertain.delete(risk.path) || migrated;
      for (const risk of this.risks)
        if (risk.recovery) uncertain.add(risk.path);
      // A crash between scan start and the exact journal commit leaves '*'.
      // Only previously tracked paths have a possibly misleading ancestor.
      const armedScan = uncertain.delete("*");
      if (armedScan) {
        for (const p of state.base.keys()) uncertain.add(p);
        // Preserve the guard even for rows skipped by the editor hold.
        for (const row of this.risks) if (row.recovery) row.guarded = true;
        if (this.risks.length)
          this.app.saveLocalStorage(
            "daily-folio-risks-" + c.binding,
            this.risks,
          );
      }
      const persistUncertain = () => writePaths(key, [...uncertain]);
      if (migrated) {
        state.head = undefined;
        state.stamps.clear();
        persistUncertain();
      }
      let localGuard = backup.length > 0;
      const scanGuard = async (scanning: boolean) => {
        const paths = [...uncertain];
        if (scanning) {
          check();
          paths.push("*");
        }
        try {
          await store.writeGuard(paths);
        } catch {
          try {
            writePaths(fallback, paths);
            localGuard = true;
            return;
          } catch {
            const saved = await this.blockSession(c.binding, store);
            try {
              this.app.saveLocalStorage(sessionKey, "blocked");
            } catch {
              /* The pre-armed session still requires review. */
            }
            try {
              writePaths(key, ["*", ...uncertain]);
            } catch {
              /* Keep the session barrier. */
            }
            throw new Paused(
              saved
                ? "无法保存同步保护记录，已暂停。请保留双方版本，恢复存储后先核对差异"
                : "本机无法保存恢复标记，已暂停。重启可能无法识别撤回，请先离线备份双方版本并核对差异",
            );
          }
        }
        if (localGuard) {
          writePaths(fallback, []);
          localGuard = false;
        }
      };
      if (recovering) {
        for (const p of state.base.keys()) uncertain.add(p);
        state.stamps.clear();
      }
      if (recovering || uncertain.size) {
        state.head = undefined;
        for (const p of uncertain) state.stamps.delete(p);
      }
      const ownWrites = new Map<string, string>();
      const writeKey = "daily-folio-pending-writes-" + c.binding;
      const pendingWrites = new Map<string, string>(
        (this.app.loadLocalStorage(writeKey) ?? []) as [string, string][],
      );
      const saveWrites = () => {
        const rows = [...pendingWrites];
        this.app.saveLocalStorage(writeKey, rows.length ? rows : null);
        if (
          JSON.stringify(this.app.loadLocalStorage(writeKey) ?? []) !==
          JSON.stringify(rows)
        )
          throw new Paused("无法保存落盘保护记录");
      };
      const result = await synchronize({
        completedReview,
        pendingWrites,
        scanGuard,
        interruptedSession: recovering || armedScan,
        previousRisks: new Map(this.risks.map((r) => [r.path, r])),
        background: why !== "manual",
        inherited: this.inherited,
        writing: (path, target) => {
          if (path && target) {
            pendingWrites.set(path, target);
            saveWrites();
          }
          this.writingPath = path;
        },
        uncertain,
        persistUncertain,
        state,
        protection,
        resolved,
        settled,
        written: (path, hash) => ownWrites.set(path, hash),
        scanned: (paths, stamps, excluded) => {
          this.excluded = excluded;
          if (recovering) {
            for (const p of paths) if (state.base.has(p)) uncertain.add(p);
            if (state.conflicts.size)
              throw new Paused("同步保护中断，已暂停。请手动核对双方版本");
          }
          recover = () => {
            const waiting = new Map<string, string>();
            const differences = new Set(paths);
            for (const p of paths) {
              const reason = protection.blocked(
                p,
                stamps.get(p),
                protection.uploads?.get(p),
              );
              if (reason) waiting.set(p, reason);
            }
            for (const p of differences) this.changed.add(p);
            this.waiting = waiting;
            this.risks = this.risks.filter((r) => differences.has(r.path));
            this.app.saveLocalStorage(
              "daily-folio-risks-" + c.binding,
              this.risks,
            );
          };
        },

        quick: !recovering && quick && !dirty.size,
        local,
        remote,
        check,
        device: Platform.isIosApp
          ? "iPhone"
          : Platform.isMacOS
            ? "MacBook"
            : this.mobile
              ? "Mobile"
              : "Desktop",
        rules: c.rules,
        branch: c.branch,
        daily: (path) => !!this.plugin.catalog.source.key(path),
        save: async (checkpoint) => {
          try {
            await store.save(checkpoint);
          } catch (error) {
            if (id === this.session) this.changed.add("*");
            throw error;
          }
        },
        confirm: async (report, first, current, changed) => {
          check();
          this.scopePaused = true;
          if (!this.awaitingUser) this.pending(true);
          if (why !== "manual") throw new Paused("等待确认");
          let strategy: Strategy;
          if (
            first &&
            !changed &&
            approval &&
            matches(approval.review, current)
          ) {
            strategy = approval.strategy;
          } else {
            this.screen.stop();
            strategy = await ui.confirm(report, first, changed || !!approval);
            check();
            keepAwake();
          }
          check();
          return strategy;
        },
        approved: () => {
          this.scopePaused = false;
          check();
          if (!c.confirmed) {
            c.confirmed = true;
            this.persist();
            this.watch();
            ui.connected();
            this.plugin.refresh();
          }
        },
        checking: (checked, total) => {
          this.progress = "核对本地文件 " + checked + " / " + total;
          this.paint();
        },
        progress: (done, total, up, down, path, skipped = 0) => {
          this.progress =
            (skipped ? "已跳过 " + skipped + " 个相同文件 · " : "") +
            "剩余 " +
            (total - done) +
            " 个文件" +
            (path ? " · " + path : "");
          this.counts = "↑ " + up + "   ↓ " + down;
          if (done % 10 === 0 || done === total) this.paint();
        },
      });
      check();
      for (const p of resolved) this.inherited.delete(p);
      if (uncertain.size) {
        for (const p of resolved) uncertain.delete(p);
        persistUncertain();
        await scanGuard(false);
        check();
      }
      if (
        recovering &&
        (why === "manual" || !uncertain.size) &&
        !protection.waiting.size &&
        !state.conflicts.size
      ) {
        const value = this.watchedBinding === c.binding ? "active" : null;
        this.app.saveLocalStorage(sessionKey, value);
        if ((this.app.loadLocalStorage(sessionKey) ?? null) !== value)
          throw new Paused("无法确认恢复状态，已暂停");
        if (localRecovery) {
          this.app.saveLocalStorage(recoveryKey, null);
          if (this.app.loadLocalStorage(recoveryKey))
            throw new Paused("无法清除恢复记录，已暂停");
        }
        if (dbRecovery) await store.requireRecovery(false);
        check();
        this.blockedBindings.delete(c.binding);
      }
      if (pendingWrites.size) {
        for (const path of resolved) pendingWrites.delete(path);
        saveWrites();
      }
      this.waiting = protection.waiting;
      if (why === "manual") this.edits.settle(settled);
      this.edits.flush();
      this.risks = this.risks.filter(
        (r) =>
          !!r.original ||
          (r.recovery && this.waiting.has(r.path)) ||
          this.waiting.get(r.path) === "等待确认",
      );
      this.app.saveLocalStorage("daily-folio-risks-" + c.binding, this.risks);
      if (this.awaitingUser && !this.risks.length) this.pending(false);
      const removed = await store.settle(resolved);
      check();
      if (removed) this.record("清理已解决超过 30 天的备份 " + removed + " 项");
      policy.success();
      this.last = new Date().toLocaleString();
      // Acknowledge a host echo only after the exact written bytes and event
      // generation still match. All unrelated or concurrent edits stay queued.
      const matchesWrite = async (p: string, serial: number) => {
        const hash = ownWrites.get(p);
        if (
          hash === undefined ||
          (state.base.get(p) ?? "") !== hash ||
          this.waiting.has(p)
        )
          return false;
        const bytes = await local.read(p);
        return (
          (bytes ? await blobId(bytes) : "") === hash &&
          serial === this.pendingEvent.get(p) &&
          !protection.open(p)
        );
      };
      for (const p of ownWrites.keys()) {
        const serial = this.pendingEvent.get(p);
        if (
          serial !== undefined &&
          this.changed.has(p) &&
          (await matchesWrite(p, serial))
        ) {
          check();
          if (this.pendingEvent.get(p) === serial) this.changed.delete(p);
        }
      }
      check();
      if (
        ownWrites.size &&
        !this.changed.size &&
        !this.waiting.size &&
        !this.awaitingUser &&
        !state.conflicts.size
      ) {
        const expires = performance.now() + 30000;
        const echo = async (p: string, serial: number) => {
          if (performance.now() > expires || !(await matchesWrite(p, serial)))
            return;
          check();
          if (
            this.echo !== echo ||
            this.busy ||
            !this.changed.has(p) ||
            this.pendingEvent.get(p) !== serial ||
            protection.open(p)
          )
            return;
          if (this.changed.size === 1)
            this.app.saveLocalStorage("daily-folio-queue-" + c.binding, []);
          this.changed.delete(p);
          this.pendingEvent.delete(p);
          if (this.changed.size) return;
          this.queueMarked = false;
          this.countVerified = true;
          window.clearTimeout(this.timer);
          this.status = "已同步";
          this.paint();
        };
        this.echo = echo;
      }
      this.status = this.waiting.size
        ? "尚未同步 · " +
          this.waiting.size +
          " 项 · " +
          [...new Set(this.waiting.values())].join("、")
        : this.changed.size
          ? "待同步"
          : "已同步";
      if ([...this.changed].some((p) => !this.waiting.has(p))) this.schedule();
      const reviewKey = this.risks
        .map((r) => JSON.stringify([r.path, r.local, r.remote]))
        .sort()
        .join("|");
      if (
        why === "manual" ||
        (result.changed &&
          (!reviewKey ||
            reviewKey !== this.notifiedReview ||
            result.changed !== this.risks.length))
      )
        this.record(
          "检查 " +
            result.changed +
            " 项，上传 " +
            result.uploaded +
            (this.risks.length ? " 项，需确认 " : " 项，冲突 ") +
            (this.risks.length || result.conflicts) +
            " 项",
        );
      this.countVerified = true;
      this.lastError = "";
      this.failuresShown.clear();
      if (why !== "manual" && reviewKey && reviewKey !== this.notifiedReview)
        new Notice(
          "需确认 " + this.risks.length + " 项，请点云图标选择版本或合并",
          7000,
        );
      this.notifiedReview = reviewKey;
      if (state.conflicts.size > before)
        new Notice(state.conflicts.size + " 个文件需要处理，请查看同步状态");
    } catch (failure) {
      let error = failure;
      if (id !== this.session) return;
      try {
        if (recover) {
          recover();
          this.countVerified = true;
        } else for (const p of dirty) this.changed.add(p);
      } catch (recoveryError) {
        for (const p of dirty) this.changed.add(p);
        error = recoveryError;
      }
      if (error instanceof Paused) {
        this.status = error.message;
        return;
      }
      if (error instanceof Timeout) policy.timeout();
      else if (!policy.offline) policy.failures = 0;
      if (error instanceof AuthError) policy.auth = true;
      if (error instanceof RetryAfter) policy.retryAt = error.until;
      const reason = error instanceof Error ? error.message : "同步失败";
      this.warn(
        (state.conflicts.size > before
          ? state.conflicts.size + " 个文件需要处理 · "
          : "") +
          (policy.offline
            ? "连续两次超时，已离线使用" +
              (error instanceof Timeout ? " · " + error.message : "")
            : reason),
        reason,
      );
    } finally {
      if (audit && id === this.session && !ui.cancelled) {
        try {
          await audit();
          if (id === this.session)
            for (const r of this.risks)
              if (r.original) {
                this.changed.add(r.path);
                this.waiting.set(r.path, "原件有新写入");
                this.status = "原件有新写入，请核对备份";
                this.echo = undefined;
              }
        } catch (error) {
          if (id === this.session) {
            this.countVerified = false;
            this.echo = undefined;
            this.warn(error instanceof Error ? error.message : "无法核对原件");
          }
        }
      }
      this.screen.stop();

      if (id === this.session) {
        if (!this.countVerified) this.echo = undefined;
        this.pendingEvent.clear();
        try {
          const queue = [...this.changed];
          this.app.saveLocalStorage("daily-folio-queue-" + c.binding, queue);
          this.queueMarked = false;
          if (this.awaitingUser)
            this.app.saveLocalStorage(
              "daily-folio-review-" + c.binding,
              this.needsCount ? true : { queue },
            );
        } catch {
          this.blockedBindings.add(c.binding);
          this.echo = undefined;
          this.countVerified = false;
          this.status =
            "本机存储异常，已暂停。重启可能无法识别撤回，请先离线备份双方版本并核对差异";
        }
        this.busy = false;
        this.progress = "";
        this.pollingReview = false;
        const review = this.reviewRequested;
        this.reviewRequested = false;
        this.paint();
        if (review && this.risks.length) this.trigger("manual");
      }
    }
  }
}
