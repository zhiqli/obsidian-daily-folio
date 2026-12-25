import { mergeText, hasMarkers } from "./merge";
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
  remote: Remote;
  state: State;
  branch: string;
  device: string;
  quick?: boolean;
  rules: string;
  check: () => void;
  save: () => Promise<void>;
  daily: (path: string) => boolean;
  confirm: (
    report: Report,
    first: boolean,
    snapshot: Review,
    changed?: boolean,
  ) => Promise<Strategy>;
  reviewPending?: boolean;
  approved?: () => void;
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
    "state" | "remote" | "check" | "rules" | "quick" | "checking"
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
    here,
    report,
    first,
    initial,
    links,
    paths,
    upstream,
    taken,
    mark,
  };
}

export async function synchronize(run: Run) {
  const { local, remote, state, check, save } = run;
  let plan = await scan(run);
  if (!plan) {
    run.progress(0, 0, 0, 0);
    return { uploaded: 0, changed: 0, conflicts: 0 };
  }
  let choice: Strategy = "merge";
  if (
    run.reviewPending ||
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
      const next = await scan({ ...run, quick: false });
      check();
      if (!next) throw Error("无法重新核对同步范围");
      const same = matches(plan, next);
      plan = next;
      if (same) break;
      changed = true;
    }
    run.approved?.();
  }
  const { head, here, report, initial, links, paths, upstream, taken, mark } =
    plan;
  check();
  for (const [p, id] of initial) state.base.set(p, id);
  state.links = links;
  state.initialized = true;
  for (const p of report.equal) {
    const id = here.get(p);
    if (id) state.base.set(p, id);
    else state.base.delete(p);
  }
  for (const p of report.excluded) state.base.delete(p);
  // A partially applied remote tree must never serve as a complete cached snapshot.
  state.head = undefined;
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

  const at = async (p: string, expected: string | null) => {
    const content = await local.read(p);
    if ((content ? await blobId(content) : null) !== expected)
      throw Error("同步期间笔记有变化，将重新比较");
    return content;
  };
  const put = async (p: string, old: string | null, bytes: Bytes | null) => {
    check();
    if (old && (choice === "remote" || state.conflicts.has(p))) {
      const current = await at(p, old);
      if (current) await local.backup(p, current);
    }
    check();
    await local.replace(p, old, bytes);
    state.stamps.delete(p);
  };
  const download = async (id: string, p: string) => {
    check();
    const data = await remote.read(id, p);
    if ((await blobId(data)) !== id) throw Error("下载文件校验失败");
    return data;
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
  try {
    // Handle attachments first so dependent notes can wait for a conflict decision.
    paths.sort((a, b) => Number(/\.md$/i.test(a)) - Number(/\.md$/i.test(b)));
    const awaitingCopy = new Set(
      [...state.conflicts.values()].map((c) => c.copy),
    );
    let deferred = false;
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
      if (remote.size && !state.conflicts.size && choice === "merge") {
        for (const path of paths.slice(index, index + 4)) {
          const id = upstream.get(path);
          if (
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
      if (choice === "remote" || (choice === "merge" && l === base)) {
        await put(p, l, r ? await readRemote(r) : null);
        mark(p, r);
        continue;
      }
      if (choice === "local" || r === base) {
        if (choice === "local" && r) await local.backup(p, await readRemote(r));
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
      const result = mergeText(
        base ? decode(await get(base, p)) : undefined,
        decode(left),
        decode(right),
        run.branch,
        run.daily(p),
      );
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
        )
      : head;
    for (const [p, id] of outgoing) mark(p, id);
    check();
    if (remote.finish) await remote.finish(newHead);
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
    return {
      uploaded: count,
      changed: paths.length,
      conflicts: state.conflicts.size,
    };
  } finally {
    await save();
  }
}
