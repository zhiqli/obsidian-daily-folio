import { riskPaths, type Protection, type Risk } from "./protection";
import { mergeText, hasMarkers, lineContainment } from "./merge";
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
  interruptedSession?: boolean;
  resumeReview?: boolean;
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
    if (l && r && !base && snap?.checkout) {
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
    return { uploaded: 0, changed: 0, conflicts: 0, localPriority: 0 };
  }
  let choice: Strategy = "merge";
  // A confirmed binding can lose its IndexedDB checkpoint independently of
  // localStorage. Resume only previously known, two-sided Markdown paths.
  // Unrelated differences, deletions and genuine first connections still
  // require the normal scope review, including the bulk limits.
  const known = run.previousRisks,
    scanned = plan;
  const resume =
    plan.first &&
    run.resumeReview &&
    known &&
    known.size > 0 &&
    [...known.values()].every(
      (r) =>
        r.recovery &&
        !r.original &&
        !r.manualOnly &&
        r.mergeable &&
        /\.md$/i.test(r.path) &&
        r.local &&
        r.remote &&
        scanned.here.has(r.path) &&
        scanned.upstream.has(r.path),
    ) &&
    plan.paths.every((path) => known.has(path));
  const needsApproval =
    (plan.first && !resume) ||
    plan.report.removed.length > 10 ||
    plan.paths.length > 100;
  if (needsApproval) {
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
  const { head, here, report, initial, links, paths, upstream, mark } = plan;
  check();
  const protection = run.protection;
  const waiting = protection?.waiting ?? new Map<string, string>();
  const directions = new Map<string, "local" | "remote">();
  const backedUp = new Set<string>();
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
  const invalidTimes = new Set<string>();
  if (protection) {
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
      // Invalid clocks cannot resolve ambiguous versions. Keep editor and
      // unilateral holds intact; simultaneous changes can use backed-up local priority.
      if (
        reason === "修改时间异常" &&
        choice === "merge" &&
        id &&
        upstream.has(p) &&
        !state.conflicts.has(p) &&
        (run.uncertain?.has(p) ||
          (id !== bases.get(p) && upstream.get(p) !== bases.get(p)))
      )
        invalidTimes.add(p);
      else if (reason) waiting.set(p, reason);
    }
    if (waiting.size && choice !== "merge")
      throw new Paused("覆盖范围内有编辑或冷却中的文件，请稍后重新确认");
  }
  {
    const candidates = riskPaths(
      paths.filter((p) => !waiting.has(p) && !state.conflicts.has(p)),
      here,
      upstream,
      bases,
      choice,
      local.canUpdate,
      run.uncertain,
      protection ? local.canStage : true,
    );

    let historyBudget = 10;
    for (const risk of candidates) {
      const { path, local: left, remote: right } = risk;
      if (choice !== "merge") {
        if (choice === "remote" && risk.manualOnly)
          throw new Paused("无法安全写入或删除 · " + path);
        continue;
      }
      // Recovery invalidates even a stored blob matching one of today's sides.
      // A pair of hashes identifies versions, not which side deleted lines.
      const ancestor = risk.recovery ? undefined : bases.get(path);
      const unsafeIncoming = risk.manualOnly && ancestor && left === ancestor;
      const prior = run.previousRisks?.get(path);
      // Older versions copied scan and pair-drift flags into review rows.
      // Only live latches or evidence of a previous sync write invalidate
      // direction inferred from the fresh snapshots.
      const unsafeTime =
        run.interruptedSession ||
        run.pendingWrites?.get(path) === left ||
        (risk.recovery &&
          (!prior?.recovery ||
            (prior.remote === left && prior.local !== left)));
      let incoming: Bytes | undefined;
      if (
        !unsafeIncoming &&
        left &&
        right &&
        /\.(?:md|txt|markdown|csv|css|js|ts|json|ya?ml|html|xml)$/i.test(path)
      ) {
        const bytes = await at(path, left);
        if (!bytes) throw new Paused("本地文件已变化");
        incoming = await download(right, path);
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
          const contained = !ancestor && lineContainment(a, b);
          if (
            contained &&
            // A failed session guard can leave a fresh mtime from a partial
            // sync. A per-file legacy review alone does not imply that failure.
            !unsafeTime &&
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
                // Preserve both snapshots during migration of a flagged row.
                if (prior?.guarded || prior?.interrupted) {
                  await local.backup(path, bytes, "恢复前本地");
                  await local.backup(path, incoming, "恢复前远端");
                  await at(path, left);
                  backedUp.add(path);
                }
                if (modified < committed && risk.manualOnly)
                  waiting.set(path, "宿主不支持安全替换");
                else
                  directions.set(
                    path,
                    modified > committed ? "local" : "remote",
                  );
                continue;
              }
            }
          }
          // A verified checkout can supply a missing ancestor. For two
          // independently populated journal sections the template also
          // identifies disjoint blocks; never apply this to a subset.
          if (
            base !== undefined ||
            (!contained &&
              run.daily(path) &&
              !unsafeTime &&
              !hasMarkers(a) &&
              !hasMarkers(b))
          ) {
            const result = mergeText(base, a, b, run.branch, run.daily(path));
            if (
              !result.conflict &&
              (base !== undefined || (result.text !== a && result.text !== b))
            ) {
              if (risk.manualOnly && result.text !== a)
                waiting.set(path, "宿主不支持安全替换");
              else merges.set(path, result);
              continue;
            }
          }
        }
      }
      // Missing direction or true conflict. Persist both snapshots before
      // publishing the local bytes (including a local deletion).
      const current = await at(path, left);
      await local.backup(
        path,
        current ?? encode("本地不存在 · " + path),
        current ? "冲突前本地" : "本地删除记录",
      );
      await local.backup(
        path,
        right
          ? (incoming ?? (await download(right, path)))
          : encode("远端不存在 · " + path),
        right
          ? unsafeIncoming
            ? "暂缓替换前远端"
            : "本地优先前远端"
          : "远端删除记录",
      );
      await at(path, left);
      if (unsafeIncoming) {
        waiting.set(path, "宿主不支持安全替换或删除");
        continue;
      }
      backedUp.add(path);
      directions.set(path, "local");
    }
    if (backedUp.size) await verify();
  }
  if (needsApproval) run.approved?.();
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
      !backedUp.has(p) &&
      (protection || choice === "remote" || state.conflicts.has(p))
    ) {
      const current = await at(p, old);
      if (current) await local.backup(p, current);
    }
    check();
    await verify();
    const target =
      bytes && (directions.has(p) || merges.has(p) || run.uncertain?.has(p))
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
      const direction = directions.get(p) ?? choice;
      if (
        direction === "remote" ||
        (direction === "merge" && !merges.has(p) && l === base)
      ) {
        await put(p, l, r ? await readRemote(r) : null);
        mark(p, r);
        continue;
      }
      if (
        direction === "local" ||
        (direction === "merge" && !merges.has(p) && r === base)
      ) {
        if (
          (direction === "local" ||
            (protection && (!l || run.inherited?.has(p)))) &&
          r &&
          !backedUp.has(p)
        )
          await local.backup(p, await readRemote(r), "远端");
        outgoing.set(p, l);
        continue;
      }
      const result = merges.get(p);
      if (!l || !r || !result || result.conflict)
        throw new Paused("无法核实合并计划 · " + p);
      const right = await readRemote(r);
      const bytes = encode(result.text);
      const merged = await blobId(bytes);
      state.writing = {
        path: p,
        after: merged,
        remote: r,
        markers: false,
      };
      if (merged !== r) await local.backup(p, right, "合并前远端");
      if (merged !== l) {
        await save();
        await put(p, l, bytes);
      }
      mark(p, r);
      if (merged !== r) outgoing.set(p, merged);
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
      let text;
      try {
        text = decode(b);
      } catch {
        continue;
      }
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
      localPriority: [...backedUp].filter((p) => outgoing.has(p)).length,
      changed: paths.length,
      conflicts: state.conflicts.size,
    };
  } finally {
    if (!saveFailed) await save();
    // A draft or disk write can arrive during Git finalization or IndexedDB commit.
    if (completedHead !== undefined) await verifyEqual(completedHead);
  }
}
