import { riskPaths, type Protection, type Risk } from "./protection";
import { mergeText, hasMarkers, splitConflict } from "./merge";
import {
  blobId,
  decode,
  encode,
  exclusions,
  paddedPath,
  protectedPath,
  validPath,
  Paused,
  type Bytes,
  type Local,
  type Remote,
  type State,
  type Report,
  type Strategy,
  type Tree,
} from "./model";

export type Run = {
  local: Local;
  protection?: Protection;
  background?: boolean;
  interruptedSession?: boolean;
  completedReview?: boolean;
  pendingWrites?: ReadonlyMap<string, string>;
  previousRisks?: ReadonlyMap<string, Risk>;
  inherited?: ReadonlySet<string>;
  writing?: (path?: string, target?: string) => void;
  uncertain?: Set<string>;
  written?: (path: string, id: string) => void;
  scanGuard?: (scanning: boolean) => Promise<void>;
  persistUncertain?: () => void;
  resolved?: Set<string>;
  settled?: Set<string>;
  remote: Remote;
  state: State;
  branch: string;
  device: string;
  quick?: boolean;
  rules: string;
  check: () => void;
  save: (checkpoint: State) => Promise<void>;
  daily: (path: string) => boolean;
  confirm: (
    report: Report,
    first: boolean,
    snapshot: Review,
    changed?: boolean,
  ) => Promise<Strategy>;
  approved?: () => void;
  scanned?: (
    paths: string[],
    stamps: Map<string, string>,
    excluded: ReturnType<typeof exclusions>,
  ) => void;
  checking?: (checked: number, total: number) => void;
  progress: (
    done: number,
    total: number,
    up: number,
    down: number,
    path?: string,
    skipped?: number,
  ) => void;
};
function checkNames(paths: string[]) {
  const names = new Map<string, string>();
  for (const p of paths) {
    validPath(p);
    const key = p.normalize("NFC").toLowerCase();
    if (names.has(key)) throw Error("文件名大小写或编码冲突：" + p);
    names.set(key, p);
  }
  for (const key of names.keys()) {
    let i = key.indexOf("/");
    while (i > 0) {
      if (names.has(key.slice(0, i))) throw Error("文件与目录同名：" + key);
      i = key.indexOf("/", i + 1);
    }
  }
}
function sibling(path: string, taken: Set<string>) {
  const dot = path.lastIndexOf(".");
  const i = dot > path.lastIndexOf("/") + 1 ? dot : path.length;
  for (let n = 1; ; n++) {
    const name =
      path.slice(0, i) +
      " (remote" +
      (n === 1 ? "" : " " + n) +
      ")" +
      path.slice(i);
    if (!taken.has(name.normalize("NFC").toLowerCase())) return name;
  }
}
export type Review = { head: string; here: Tree; report: Report };
export function matches(a: Review, b: Review) {
  if (a.head !== b.head || a.here.size !== b.here.size) return false;
  for (const [p, id] of a.here) if (b.here.get(p) !== id) return false;
  // Vault enumeration order is unstable. Preserve the UI order in both reports.
  return (Object.keys(a.report) as (keyof Report)[]).every((category) => {
    const left = [...a.report[category]].sort();
    const right = [...b.report[category]].sort();
    return (
      left.length === right.length && left.every((path, i) => path === right[i])
    );
  });
}

export async function scan(
  run: Pick<
    Run,
    "state" | "remote" | "check" | "rules" | "quick" | "checking" | "uncertain"
  > & {
    local: Pick<Local, "read" | "list">;
  },
) {
  const { local, remote, state, check } = run;
  const first = !state.initialized;
  check();
  const snap = await remote.snapshot(
    state.conflicts.size ? undefined : state.head,
  );
  if (
    !snap &&
    run.quick &&
    !first &&
    !state.conflicts.size &&
    state.head !== undefined
  ) {
    return;
  }
  const head = snap?.head ?? state.head ?? "";
  const upstream = snap?.files ?? new Map(state.base);
  const links = (snap ? snap.links : state.links) ?? new Set<string>();
  const skipped = (p: string) => links.has(p) || paddedPath(p);
  const stamps = await local.list(links);
  const mark = (p: string, id: string | null) => {
    if (id) state.base.set(p, id);
    else state.base.delete(p);
  };
  if (state.sent) {
    for (const [p, id] of state.sent)
      if ((upstream.get(p) ?? null) === id) mark(p, id);
    state.sent = undefined;
  }
  if (state.writing && !skipped(state.writing.path)) {
    const { path, after, remote: source, markers } = state.writing;
    const bytes = await local.read(path);
    if (bytes && (await blobId(bytes)) === after) {
      if (!markers) mark(path, source);
    } else if (
      markers &&
      bytes &&
      !hasMarkers(decode(bytes)) &&
      (await blobId(bytes)) === state.conflicts.get(path)?.local
    ) {
      state.conflicts.delete(path);
    }
    state.stamps.delete(path);
    state.writing = undefined;
  }
  // A missing listing entry alone must never turn into a remote deletion.
  for (const p of state.base.keys())
    if (!stamps.has(p) && !skipped(p) && !protectedPath(p)) {
      if (await local.read(p))
        throw Error("目录未列出已存在的文件，已停止删除：" + p);
    }
  const all = [
    ...new Set([
      ...links,
      ...stamps.keys(),
      ...upstream.keys(),
      ...state.base.keys(),
      ...state.conflicts.keys(),
    ]),
  ];
  checkNames(all.filter((p) => !paddedPath(p)));
  const taken = new Set(all.map((p) => p.normalize("NFC").toLowerCase()));
  const rules = new Map<string, string>();
  for (const p of stamps.keys())
    if (/(^|\/)\.gitignore$/.test(p) && !skipped(p) && !protectedPath(p)) {
      const bytes = await local.read(p);
      if (bytes) rules.set(p.slice(0, -10), decode(bytes));
    }
  for (const [p, id] of upstream) {
    if (
      !/(^|\/)\.gitignore$/.test(p) ||
      skipped(p) ||
      protectedPath(p) ||
      stamps.has(p) ||
      state.base.has(p)
    )
      continue;
    const data = await remote.read(id, p);
    if ((await blobId(data)) !== id) throw Error("忽略规则校验失败");
    rules.set(p.slice(0, -10), decode(data));
  }
  const excluded = exclusions(run.rules, rules);
  const report: Report = {
    equal: [],
    local: [],
    remote: [],
    both: [],
    excluded: [],
    removed: [],
  };
  const here: Tree = new Map();
  const paths: string[] = [];
  // A checked-out Git ancestor distinguishes incoming edits from add/add conflicts.
  // Keep first-sync merge semantics for files present on only one side.
  const initial = new Map<string, string>();
  for (const [index, p] of all.entries()) {
    if (index % 100 === 0) run.checking?.(index, all.length);
    check();
    const r = upstream.get(p);
    let base = state.base.get(p);
    if (skipped(p) || excluded(p, !!r || !!base)) {
      report.excluded.push(p);
      continue;
    }
    const stamp = stamps.get(p);
    let l: string | undefined;
    if (stamp !== undefined) {
      const cached = state.stamps.get(p);
      if (stamp && cached?.[0] === stamp) l = cached[1];
      else {
        const data = await local.read(p);
        if (!data) throw Error("扫描期间文件变化，请重试");
        l = await blobId(data);
        state.stamps.set(p, [stamp, l]);
      }
      here.set(p, l);
    } else state.stamps.delete(p);
    if (l === r && !state.conflicts.has(p)) {
      // Keep observations made before a later read fails or is cancelled.
      if (l !== base) run.uncertain?.add(p);
      report.equal.push(p);
      continue;
    }
    if (first && l && r && !base && snap?.checkout) {
      base = snap.checkout.get(p);
      if (base) initial.set(p, base);
    }
    paths.push(p);
    if (l === base) report.remote.push(p);
    else if (r === base) report.local.push(p);
    else report.both.push(p);
    if (base && (!l || !r)) report.removed.push(p);
  }
  check();
  return {
    head,
    fileTime: snap?.fileTime,
    here,
    report,
    first,
    initial,
    links,
    paths,
    upstream,
    taken,
    excluded,
    stamps,
    mark,
  };
}

export async function synchronize(run: Run) {
  // A failed transaction must not publish tentative baselines or mutate
  // nested maps in an earlier checkpoint. The bytes on disk are never rolled back.
  const published = run.state;
  const state = structuredClone(published);
  const { local, remote, check } = run;
  let saveFailed = false;
  const save = async () => {
    const checkpoint = structuredClone(state);
    try {
      await run.save(checkpoint);
    } catch (error) {
      saveFailed = true;
      throw error;
    }
    Object.assign(published, structuredClone(checkpoint));
  };
  run = { ...run, state };
  async function guardedScan(quick?: boolean) {
    // Arm before reading either side. A crash leaves the conservative guard
    // in place until the next full comparison can identify affected paths.
    await run.scanGuard?.(true);
    const pending = run.uncertain;
    const size = pending?.size;
    let snapshot;
    try {
      snapshot = await scan({ ...run, quick });
    } finally {
      await run.scanGuard?.(false);
    }
    if (snapshot)
      run.scanned?.(snapshot.paths, snapshot.stamps, snapshot.excluded);
    if (pending?.size !== size) run.persistUncertain?.();
    return snapshot;
  }
  let plan = await guardedScan(run.quick);
  if (!plan) {
    run.progress(0, 0, 0, 0);
    return { uploaded: 0, changed: 0, conflicts: 0 };
  }
  let choice: Strategy = "merge";
  if (
    plan.first ||
    plan.report.removed.length > 10 ||
    plan.paths.length > 100
  ) {
    let changed = false;
    for (;;) {
      const strategy = await run.confirm(
        plan.report,
        plan.first,
        plan,
        changed,
      );
      choice = plan.first ? strategy : "merge";
      check();
      // A review can stay open across edits or remote commits.
      state.stamps.clear();
      const next = await guardedScan(false);
      check();
      if (!next) throw Error("无法重新核对同步范围");
      const same = matches(plan, next);
      plan = next;
      if (same) break;
      changed = true;
    }
  }
  const { head, here, report, initial, links, paths, upstream, taken, mark } =
    plan;
  check();
  const protection = run.protection;
  const waiting = protection?.waiting ?? new Map<string, string>();
  const decisions = new Map<string, "local" | "remote" | "both">();
  // Keep inferred choices separate. Manual decisions have already been
  // backed up, while timed decisions must use the normal backup path.
  const timed = new Map<string, "local" | "remote">();
  const merges = new Map<string, ReturnType<typeof mergeText>>();
  const download = async (id: string, p: string) => {
    check();
    const data = await remote.read(id, p);
    if (!data || (await blobId(data)) !== id) throw Error("下载文件校验失败");
    return data;
  };
  const verify = async () => {
    check();
    if (protection) {
      if (!remote.verifyHead) throw new Paused("无法核验远端版本，已暂停");
      await remote.verifyHead(head);
    }
    check();
  };
  const recheck = async (p: string) => {
    if (!protection) return;
    if (local.stamp && (await local.stamp(p)) !== plan.stamps.get(p))
      throw new Paused("文件时间或存在状态已变化 · " + p);
    protection.check(p, protection.uploads?.get(p));
    check();
  };
  const at = async (p: string, expected: string | null) => {
    const content = await local.read(p);
    if ((content ? await blobId(content) : null) !== expected)
      throw new Paused("同步期间笔记有变化，将重新比较");
    await recheck(p);
    return content;
  };
  const bases = initial.size ? new Map(state.base) : state.base;
  for (const [p, id] of initial) bases.set(p, id);
  if (protection) {
    const invalidTimes = new Set<string>();
    for (const p of paths) {
      // Only unilateral local Markdown edits can use the saved-editor exception.
      const id = here.get(p);
      if (
        !run.uncertain?.has(p) &&
        protection.uploads &&
        choice === "merge" &&
        id &&
        /\.md$/i.test(p) &&
        !state.conflicts.has(p) &&
        upstream.get(p) === bases.get(p) &&
        id !== upstream.get(p) &&
        protection.open(p)
      ) {
        const bytes = await local.read(p);
        if (!bytes || (await blobId(bytes)) !== id)
          throw new Paused("同步期间笔记有变化，将重新比较");
        protection.uploads.set(p, decode(bytes));
      }
      const reason = protection.blocked(
        p,
        plan.stamps.get(p),
        protection.uploads?.get(p),
      );
      // For two present ambiguous versions an invalid clock must lead to
      // review. Keep all normal holds for editors and unilateral changes.
      if (
        reason === "修改时间异常" &&
        choice === "merge" &&
        id &&
        upstream.has(p) &&
        /\.md$/i.test(p) &&
        !state.conflicts.has(p) &&
        (!bases.has(p) || run.uncertain?.has(p))
      )
        invalidTimes.add(p);
      else if (reason) waiting.set(p, reason);
    }
    if (waiting.size && choice !== "merge")
      throw new Paused("覆盖范围内有编辑或冷却中的文件，请稍后重新确认");
    const candidates = riskPaths(
      paths.filter((p) => !waiting.has(p) && !state.conflicts.has(p)),
      here,
      upstream,
      bases,
      choice,
      local.canUpdate,
      run.uncertain,
      local.canStage,
    );
    const risks = [];
    let historyBudget = 10;
    for (const risk of candidates) {
      const { path, local: left, remote: right } = risk;
      // Recovery invalidates even a stored blob matching one of today's sides.
      // A pair of hashes identifies versions, not which side deleted lines.
      const ancestor = risk.recovery ? undefined : bases.get(path);
      const prior = run.previousRisks?.get(path);
      // 0.8.13 also set interrupted on ordinary edits. Only migrate its
      // completed two-text review, never a live latch or an armed write.
      const legacyReview =
        run.completedReview &&
        prior?.mergeable &&
        prior.manualOnly === false &&
        prior.local === left &&
        prior.remote === right;
      if (
        risk.recovery &&
        (run.interruptedSession ||
          !prior?.recovery ||
          prior.guarded ||
          // Before the write journal, a copied remote blob could have a
          // fresh local timestamp even after a clean shutdown.
          (left && prior.remote === left && prior.local !== left) ||
          (prior.interrupted && !legacyReview))
      ) {
        risk.interrupted = true;
        risk.guarded = true;
      }
      if (!ancestor && left && right && /\.md$/i.test(path))
        risk.reason = "共同基线未核实，无法区分新增和删除，请选择版本";
      if (
        choice === "merge" &&
        left &&
        right &&
        !risk.manualOnly &&
        /\.md$/i.test(path)
      ) {
        const bytes = await at(path, left);
        if (!bytes) throw new Paused("本地文件已变化");
        const incoming = await download(right, path);
        const original = ancestor ? await download(ancestor, path) : undefined;
        const text = (data: Bytes) => {
          try {
            return data.includes(0) ? undefined : decode(data);
          } catch {
            return undefined;
          }
        };
        const a = text(bytes),
          b = text(incoming),
          base = original && text(original);
        if (
          a !== undefined &&
          b !== undefined &&
          (!original || base !== undefined)
        ) {
          if (
            !ancestor &&
            // A failed session guard can leave a fresh mtime from a partial
            // sync. A per-file legacy review alone does not imply that failure.
            !run.interruptedSession &&
            !risk.interrupted &&
            run.pendingWrites?.get(path) !== left &&
            !invalidTimes.has(path) &&
            plan.fileTime &&
            local.stamp &&
            historyBudget > 0 &&
            !hasMarkers(a) &&
            !hasMarkers(b)
          ) {
            const stamp = plan.stamps.get(path);
            const modified = Number(stamp?.split(":")[0]);
            // Git timestamps have whole-second precision. Do not break ties
            // using subsecond filesystem noise or accept future/sentinel dates.
            const plausible = (ms: number) =>
              Number.isFinite(ms) &&
              ms >= Date.UTC(1970, 0, 2) &&
              ms <= Date.now();
            if (
              plausible(modified) &&
              stamp === modified + ":" + bytes.length
            ) {
              historyBudget--;
              let committed: number | undefined;
              try {
                committed = await plan.fileTime(path, right);
              } catch {
                check();
                historyBudget = 0;
              }
              check();
              if (
                committed !== undefined &&
                plausible(committed) &&
                Math.floor(modified / 1000) !== Math.floor(committed / 1000)
              ) {
                await at(path, left);
                timed.set(path, modified > committed ? "local" : "remote");
                continue;
              }
              risk.reason = "共同基线未核实，文件时间相同或不可信，请选择版本";
            }
          }
          const result = mergeText(
            base,
            a,
            b,
            run.branch,
            !!ancestor && run.daily(path),
          );
          if (ancestor && !result.conflict) {
            merges.set(path, result);
            continue;
          }
          if (result.conflict && splitConflict(result.text)) {
            merges.set(path, result);
            risk.mergeable = true;
          }
        }
      }
      risks.push(risk);
    }
    if (risks.length) {
      // A saved editor can supply an upload after review, but an incoming
      // choice must never use the editor exception to overwrite that file.
      for (const risk of risks)
        if (protection.uploads?.has(risk.path)) {
          risk.manualOnly = true;
          risk.reason += " · 文件已打开，如需保留远端请先关闭文件";
        }
      protection.pending?.(risks);
      for (const r of risks) {
        const bytes = await at(r.path, r.local);
        if (bytes) await local.backup(r.path, bytes, "本地 · " + r.reason);
        else
          await local.backup(
            r.path,
            encode("本地不存在 · " + r.path),
            "本地删除记录",
          );
        if (r.remote) {
          const other = await remote.read(r.remote, r.path);
          if ((await blobId(other)) !== r.remote)
            throw Error("远端备份校验失败");
          await local.backup(r.path, other, "远端 · " + r.reason);
        } else
          await local.backup(
            r.path,
            encode("远端不存在 · " + r.path),
            "远端删除记录",
          );
      }
      await verify();
      if (run.background) {
        for (const r of risks) waiting.set(r.path, "等待确认");
      } else {
        const answers = await protection.review(risks);
        await verify();
        for (const r of risks) {
          await at(r.path, r.local);
          const answer = answers.get(r.path);
          if (!answer) throw new Paused("尚未选择 · " + r.path);
          if (answer === "remote" && r.manualOnly)
            throw new Paused(
              "已阻止本地删除或非原子覆盖，请在同步状态 → 本机备份中核对 · " +
                r.path,
            );
          if (answer === "both" && !r.mergeable) throw new Paused("无法合并");
          decisions.set(r.path, answer);
        }
      }
    }
  }
  if (plan.first || report.removed.length > 10 || paths.length > 100)
    run.approved?.();
  for (const [p, id] of initial) if (!waiting.has(p)) state.base.set(p, id);
  state.links = links;
  state.initialized = true;
  // Equality is a common ancestor, even for open notes. Verify it before
  // advancing the index so a later intentional revert has the right direction.
  const candidates = report.equal.filter(
    (p) =>
      run.uncertain?.has(p) ||
      state.base.get(p) !== here.get(p) ||
      protection?.open(p),
  );
  const verifyEqual = async (expectedHead: string, initialCheck = false) => {
    if (!protection || !candidates.length) return;
    check();
    if (!remote.verifyHead) throw new Paused("无法核验远端版本，已暂停");
    await remote.verifyHead(expectedHead);
    const opened = new Map<string, string>();
    for (const p of candidates) {
      if (waiting.has(p)) continue;
      const bytes = await local.read(p);
      if (
        (bytes ? await blobId(bytes) : undefined) !== here.get(p) ||
        (local.stamp && (await local.stamp(p)) !== plan.stamps.get(p))
      ) {
        state.stamps.delete(p);
        throw new Paused("共同版本已变化，请重新同步 · " + p);
      }
      if (bytes && protection.open(p) && /\.md$/i.test(p))
        opened.set(p, decode(bytes));
    }
    check();
    for (const p of candidates) {
      if (waiting.has(p)) continue;
      const reason =
        protection.equalReason?.(p, opened.get(p)) ??
        (protection.open(p) ? "无法确认编辑状态" : "");
      if (reason) {
        const message = "编辑内容尚未同步 · " + reason;
        if (!initialCheck) throw new Paused(message + " · " + p);
        waiting.set(p, message);
      }
    }
  };
  await verifyEqual(head, true);
  let checkpoint = false;
  for (const p of report.equal) {
    if (waiting.has(p)) continue;
    const id = here.get(p);
    if (state.base.get(p) !== id) checkpoint = true;
    mark(p, id ?? null);
    run.resolved?.add(p);
  }
  for (const p of report.excluded) state.base.delete(p);
  // A partially applied remote tree must never serve as a complete cached snapshot.
  state.head = undefined;
  if (checkpoint && protection) {
    await save();
    await verifyEqual(head);
  }
  const outgoing = new Map<string, string | null>();
  function dependsOnConflict(bytes: Bytes) {
    if (!state.conflicts.size) return false;
    const text = decode(bytes);
    for (const [path, c] of state.conflicts) {
      if (c.kind !== "both") continue;
      const name = path.split("/").pop()!;
      if (text.includes(name) || text.includes(encodeURIComponent(name)))
        return true;
    }
    return false;
  }

  const applied = new Map<string, string | null>();
  const put = async (p: string, old: string | null, bytes: Bytes | null) => {
    check();
    if (
      old &&
      !decisions.has(p) &&
      (protection || choice === "remote" || state.conflicts.has(p))
    ) {
      const current = await at(p, old);
      if (current) await local.backup(p, current);
    }
    check();
    await verify();
    const target =
      bytes && (timed.has(p) || run.uncertain?.has(p))
        ? await blobId(bytes)
        : undefined;
    await recheck(p);
    run.writing?.(p, target);
    try {
      await local.replace(p, old, bytes, verify);
    } finally {
      run.writing?.();
    }
    state.stamps.delete(p);
    if (protection) {
      check();
      const written = await local.read(p);
      if (
        (written ? await blobId(written) : null) !==
          (bytes ? await blobId(bytes) : null) ||
        protection.open(p)
      )
        throw new Paused("落盘期间文件或编辑状态变化，待复核 · " + p);
      if (local.stamp) {
        const stamp = await local.stamp(p);
        if (stamp !== undefined) plan.stamps.set(p, stamp);
        else plan.stamps.delete(p);
      }
      const id = bytes ? await blobId(bytes) : null;
      applied.set(p, id);
      run.written?.(p, id ?? "");
    }
  };
  let done = 0;
  const progress = (count: number, path?: string) =>
    run.progress(
      count,
      paths.length,
      report.local.length,
      report.remote.length,
      path,
      report.equal.length,
    );
  progress(0);
  let completedHead: string | undefined;
  try {
    // Handle attachments first so dependent notes can wait for a conflict decision.
    paths.sort((a, b) => Number(/\.md$/i.test(a)) - Number(/\.md$/i.test(b)));
    const awaitingCopy = new Set(
      [...state.conflicts.values()].map((c) => c.copy),
    );
    let deferred = !!waiting.size;
    // Only prefetch small, unambiguous downloads. Apply and checkpoint in order.
    const pending = new Map<
      string,
      Promise<{ data: Bytes } | { error: unknown }>
    >();
    const get = async (id: string, path: string) => {
      const task = pending.get(path);
      if (!task || upstream.get(path) !== id) return download(id, path);
      pending.delete(path);
      const result = await task;
      if ("error" in result) throw result.error;
      return result.data;
    };
    for (const [index, p] of paths.entries()) {
      check();
      if (waiting.has(p)) continue;
      protection?.check(p, protection.uploads?.get(p));
      if (remote.size && !state.conflicts.size && choice === "merge") {
        for (const path of paths.slice(index, index + 4)) {
          const id = upstream.get(path);
          if (
            waiting.has(path) ||
            !id ||
            here.get(path) !== state.base.get(path) ||
            (remote.size(id) ?? Infinity) > 512 * 1024
          )
            break;
          if (!pending.has(path))
            pending.set(
              path,
              download(id, path).then(
                (data) => ({ data }),
                (error: unknown) => ({ error }),
              ),
            );
        }
      }
      const r = upstream.get(p) ?? null,
        l = here.get(p) ?? null;
      let base = state.base.get(p) ?? null;
      if (awaitingCopy.has(p)) continue;
      const conflict = state.conflicts.get(p);
      progress(done++, p);
      if (done % 25 === 0) await save();
      if (conflict) {
        if (conflict.kind !== "markers" || !l) continue;
        const text = await at(p, l);
        if (!text || hasMarkers(decode(text))) continue;
        base = conflict.remote;
        mark(p, base);
        state.conflicts.delete(p);
      }
      if (l === r) {
        mark(p, r);
        continue;
      }
      let incoming: Promise<Bytes> | undefined;
      const readRemote = (id: string) => (incoming ??= get(id, p));
      if (/\.md$/i.test(p) && state.conflicts.size && r && r !== base) {
        if (dependsOnConflict(await readRemote(r))) {
          deferred = true;
          continue;
        }
      }
      const direction = decisions.get(p) ?? timed.get(p) ?? choice;
      if (direction === "remote" || (direction === "merge" && l === base)) {
        await put(p, l, r ? await readRemote(r) : null);
        mark(p, r);
        continue;
      }
      if (direction === "local" || (direction === "merge" && r === base)) {
        if (
          (direction === "local" ||
            (protection && (!l || run.inherited?.has(p)))) &&
          r &&
          !decisions.has(p)
        )
          await local.backup(p, await readRemote(r), "远端");
        outgoing.set(p, l);
        continue;
      }
      if (!l || !r) {
        if (!l && r) await put(p, null, await readRemote(r));
        state.conflicts.set(p, { kind: "delete", remote: r, local: l ?? r });
        await save();
        continue;
      }
      const right = await readRemote(r);
      if (!/\.md$/i.test(p)) {
        const copy = sibling(p, taken);
        await put(copy, null, right);
        state.conflicts.set(p, { kind: "both", remote: r, local: l, copy });
        await save();
        continue;
      }
      const left = await at(p, l);
      if (!left) throw Error("文件已移动");
      let result =
        merges.get(p) ??
        mergeText(
          base ? decode(await get(base, p)) : undefined,
          decode(left),
          decode(right),
          run.branch,
          run.daily(p),
        );
      if (direction === "both") {
        const parts = splitConflict(result.text);
        if (!parts) throw new Paused("无法合并");
        const text = parts.compose(parts.blocks.map(() => "both"));
        result = {
          text: result.text.includes("\r\n")
            ? text.replaceAll("\n", "\r\n")
            : text,
          conflict: false,
        };
      }
      const bytes = encode(result.text);
      const merged = await blobId(bytes);
      state.writing = {
        path: p,
        after: merged,
        remote: r,
        markers: result.conflict,
      };
      if (result.conflict) {
        await local.backup(p, right);
        state.conflicts.set(p, { kind: "markers", local: l, remote: r });
        await save();
        try {
          await put(p, l, bytes);
        } catch (e) {
          state.conflicts.delete(p);
          throw e;
        }
      } else {
        if (protection && merged !== r && !decisions.has(p))
          await local.backup(p, right, "合并前远端");
        if (merged !== l) {
          await save();
          await put(p, l, bytes);
        }
        mark(p, r);
        if (merged !== r) outgoing.set(p, merged);
      }
      state.writing = undefined;
      await save();
    }
    // Never publish a note which still depends on an unresolved attachment.
    for (const [p, id] of outgoing) {
      check();
      if (!id) {
        await at(p, null);
        continue;
      }
      if (!/\.md$/i.test(p)) continue;
      const b = await at(p, id);
      if (!b) continue;
      const text = decode(b);
      if (/^<<<<<<< HEAD\r?$/m.test(text) && /^>>>>>>> origin\//m.test(text)) {
        state.conflicts.set(p, {
          kind: "markers",
          local: id,
          remote: upstream.get(p) ?? null,
        });
        outgoing.delete(p);
      } else if (dependsOnConflict(b)) outgoing.delete(p);
    }
    check();
    const count = outgoing.size;
    if (count) {
      state.sent = outgoing;
      await save();
      check();
    }
    const validate = protection
      ? async () => {
          check();
          for (const [p, id] of outgoing) await at(p, id);
          for (const p of outgoing.keys())
            protection.check(p, protection.uploads?.get(p));
          check();
        }
      : undefined;
    if (validate && count) {
      await verify();
      await validate();
    }
    const newHead = count
      ? await remote.publish(
          head,
          outgoing,
          async (p) => {
            check();
            const data = await at(p, outgoing.get(p) ?? null);
            if (!data) throw new Paused("文件已移动");
            return data;
          },
          "Sync " +
            count +
            " file" +
            (count === 1 ? "" : "s") +
            " from " +
            run.device,
          validate,
        )
      : head;
    check();
    if (protection && paths.some((p) => !waiting.has(p)))
      await remote.verifyHead?.(newHead);
    if (count) await validate?.();
    for (const [p, id] of outgoing) mark(p, id);
    check();
    await verifyEqual(newHead);
    if (remote.finish && !waiting.size) {
      if (protection && applied.size) {
        await remote.verifyHead?.(newHead);
        for (const [p, id] of applied) await at(p, id);
        for (const p of applied.keys()) protection.check(p);
      }
      await remote.finish(newHead);
    }
    if (run.resolved || run.settled) {
      for (const p of paths)
        if (
          !waiting.has(p) &&
          !state.conflicts.has(p) &&
          state.base.get(p) ===
            (outgoing.has(p) ? (outgoing.get(p) ?? undefined) : upstream.get(p))
        ) {
          run.resolved?.add(p);
          run.settled?.add(p);
        }
    }
    state.sent = undefined;
    state.head = deferred ? undefined : newHead;
    run.progress(
      paths.length,
      paths.length,
      0,
      0,
      undefined,
      report.equal.length,
    );
    completedHead = newHead;
    return {
      uploaded: count,
      changed: paths.length,
      conflicts: state.conflicts.size,
    };
  } finally {
    if (!saveFailed) await save();
    // A draft or disk write can arrive during Git finalization or IndexedDB commit.
    if (completedHead !== undefined) await verifyEqual(completedHead);
  }
}
