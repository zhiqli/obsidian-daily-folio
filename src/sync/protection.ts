import { Paused, type Tree } from "./model";

export const cooldown = 5 * 60_000;
export type Risk = {
  path: string;
  local: string | null;
  remote: string | null;
  reason: string;
  manualOnly?: boolean;
  mergeable?: boolean;
  recovery?: boolean;
  interrupted?: boolean;
  // Distinguish actual protection failures from 0.8.13 hash drift.
  guarded?: boolean;
  original?: { staged: string; version: string };
};
export type Protection = {
  open: (path: string) => boolean;
  equalReason?: (path: string, text?: string) => string;
  uploads?: Map<string, string>;
  blocked: (path: string, stamp?: string, disk?: string) => string;
  check: (path: string, disk?: string) => void;
  pending?: (risks: Risk[]) => void;
  review: (risks: Risk[]) => Promise<Map<string, "local" | "remote" | "both">>;
  waiting: Map<string, string>;
};

// Wall time survives restart. A monotonic deadline prevents a clock jump
// from expiring an observed edit during this session.
export class Edits {
  private serial = 0;
  private generation = new Map<string, number>();
  private until = new Map<string, number>();
  private times: Map<string, number>;
  constructor(
    saved: [string, number][] = [],
    private persist: (entries: [string, number][]) => void = () => {},
  ) {
    this.times = new Map(saved);
  }
  changed(path: string, saved = true) {
    this.generation.set(path, ++this.serial);
    if (!saved) return;
    this.times.set(path, Date.now());
    this.until.set(path, performance.now() + cooldown);
    this.persist([...this.times]);
  }
  begin(
    open: (path: string) => boolean,
    review: Protection["review"],
    manual = false,
    uploadReason?: (path: string, disk: string) => string,
  ): Protection {
    const start = this.serial;
    const reason = (p: string, disk?: string) =>
      manual && uploadReason && disk !== undefined
        ? uploadReason(p, disk)
        : open(p)
          ? "文件已打开或有草稿"
          : "";
    const check = (p: string, disk?: string) => {
      const issue = reason(p, disk);
      if (issue && disk !== undefined) throw new Paused(issue + " · " + p);
      if ((this.generation.get(p) ?? 0) > start || issue)
        throw new Paused("编辑状态已变化，尚未同步 · " + p);
    };
    return {
      review,
      equalReason: (p, text) => {
        const issue =
          text !== undefined && uploadReason
            ? uploadReason(p, text)
            : open(p)
              ? "无法确认编辑状态"
              : "";
        return (
          issue ||
          ((this.generation.get(p) ?? 0) > start ? "编辑状态已变化" : "")
        );
      },
      open,
      check,
      waiting: new Map(),
      uploads: manual && uploadReason ? new Map() : undefined,
      blocked: (p, stamp, disk) => {
        const issue = reason(p, disk);
        if (issue) return issue;
        if ((this.generation.get(p) ?? 0) > start) return "编辑状态已变化";
        const now = Date.now(),
          modified = stamp === undefined ? 0 : Number(stamp.split(":")[0]);
        const last = Math.max(modified, this.times.get(p) ?? 0);
        if (
          !Number.isSafeInteger(now) ||
          now <= 0 ||
          !Number.isFinite(last) ||
          last > now ||
          modified < 0 ||
          (stamp !== undefined && !modified)
        )
          return "修改时间异常";
        // Manual runs immediately process safe local and remote changes. Keep
        // the hold for automatic/scheduled runs in both directions.
        if (!manual) {
          if (
            now - last < cooldown ||
            (this.until.get(p) ?? 0) > performance.now()
          )
            return "等待冷却";
          if (this.times.delete(p)) this.until.delete(p);
        }
        return "";
      },
    };
  }
  settle(paths: Iterable<string>) {
    let changed = false;
    for (const p of paths) {
      if (this.times.delete(p)) changed = true;
      this.until.delete(p);
    }
    if (changed) this.persist([...this.times]);
  }
  flush() {
    for (const [p, t] of this.times)
      if (
        Date.now() - t >= cooldown &&
        (this.until.get(p) ?? 0) <= performance.now()
      ) {
        this.times.delete(p);
        this.until.delete(p);
      }
    this.persist([...this.times]);
  }
}

export function riskPaths(
  paths: string[],
  here: Tree,
  upstream: Tree,
  base: Tree,
  choice: string,
  canUpdate?: (path: string) => boolean,
  uncertain?: ReadonlySet<string>,
  canStage = false,
) {
  const risks: Risk[] = [];
  for (const path of paths) {
    const local = here.get(path) ?? null,
      remote = upstream.get(path) ?? null,
      old = base.get(path) ?? null;
    const both = local !== old && remote !== old;
    if (local === remote) continue;
    const manualOnly =
      !!local && (!remote ? !canStage : !!canUpdate && !canUpdate(path));
    const incoming =
      choice === "remote" || (choice === "merge" && local === old);
    if (
      uncertain?.has(path) ||
      (manualOnly && incoming) ||
      both ||
      (old && !remote && !canStage) ||
      (choice !== "merge" && (!local || !remote))
    ) {
      risks.push({
        path,
        local,
        remote,
        manualOnly,
        recovery: uncertain?.has(path),
        reason: uncertain?.has(path)
          ? "共同基线未核实，请核对双方版本"
          : !local
            ? "本地已删除或不存在"
            : !remote
              ? "远端已删除或不存在"
              : old
                ? both
                  ? "双方均已修改"
                  : manualOnly
                    ? "远端更新无法安全覆盖"
                    : "双方均已修改"
                : "同名新建",
      });
    }
  }
  return risks;
}
