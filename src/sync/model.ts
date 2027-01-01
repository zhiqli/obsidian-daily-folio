import ignore from "ignore";
export type Bytes = Uint8Array<ArrayBuffer>;
export const encode = (s: string) => new TextEncoder().encode(s);
export const decode = (b: Bytes) =>
  new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(b);
export async function blobId(data: Bytes) {
  const prefix = encode("blob " + data.length + "\0");
  const bytes = new Uint8Array(prefix.length + data.length);
  bytes.set(prefix);
  bytes.set(data, prefix.length);
  const hash = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export type Config = {
  enabled: boolean;
  automatic?: boolean;
  confirmed?: boolean;
  engine: "api" | "git";
  repo: string;
  branch: string;
  secret: string;
  mobileData: boolean;
  minutes: number;
  timeout: number;
  rules: string;
  remote?: string;
  url?: string;
  binding: string;
  client: string;
};
export function defaults(configDir: string): Config {
  return {
    enabled: false,
    automatic: false,
    engine: "api",
    repo: "",
    branch: "main",
    secret: "",
    mobileData: false,
    minutes: 5,
    timeout: 10,
    binding: "",
    client: "",
    rules: [
      ".trash/",
      ".DS_Store",
      configDir + "/workspace*.json",
      configDir + "/plugins/",
      configDir + "/community-plugins.json",
      configDir + "/core-plugins*.json",
      configDir + "/app.json",
      configDir + "/appearance.json",
      ".env",
      ".env.*",
    ].join("\n"),
  };
}
export type Tree = Map<string, string>;
export type Snapshot = {
  head: string;
  files: Tree;
  links?: Set<string>;
  checkout?: Tree;
  // Last change to this exact path on this immutable snapshot, in epoch ms.
  fileTime?: (path: string, blob: string) => Promise<number | undefined>;
};
export interface Remote {
  snapshot(previous?: string): Promise<Snapshot | undefined>;
  verifyHead?(head: string): Promise<void>;
  size?(sha: string): number | undefined;
  read(sha: string, path?: string): Promise<Bytes>;
  publish(
    head: string,
    changes: Map<string, string | null>,
    load: (path: string) => Promise<Bytes>,
    message: string,
    validate?: () => Promise<void>,
  ): Promise<string>;
  finish?(head: string): Promise<void>;
}
export interface Local {
  list(links: Set<string>): Promise<Map<string, string>>;
  read(path: string): Promise<Bytes | null>;
  canStage?: boolean;
  canUpdate?: (path: string) => boolean;
  stamp?(path: string): Promise<string | undefined>;
  replace(
    path: string,
    expected: string | null,
    next: Bytes | null,
    verify?: () => Promise<void>,
  ): Promise<void>;
  backup(path: string, bytes: Bytes, source?: string): Promise<void>;
}
export type Conflict = {
  kind: "markers" | "delete" | "both";
  remote: string | null;
  local: string | null;
  copy?: string;
};
export type State = {
  links?: Set<string>;
  head?: string;
  initialized?: boolean;
  // Interrupted upload or merge. Only acknowledge the exact bytes seen on retry.
  sent?: Map<string, string | null>;
  writing?: { path: string; after: string; remote: string; markers: boolean };
  base: Tree;
  conflicts: Map<string, Conflict>;
  stamps: Map<string, [string, string]>;
};
export const emptyState = (): State => ({
  base: new Map(),
  conflicts: new Map(),
  stamps: new Map(),
});
export type Strategy = "merge" | "local" | "remote";
export type Report = {
  equal: string[];
  local: string[];
  remote: string[];
  both: string[];
  excluded: string[];
  removed: string[];
};
export class Timeout extends Error {
  constructor(detail = "") {
    super("连接超时，本地修改已保留" + detail);
  }
}
export class AuthError extends Error {}
export class Paused extends Error {}
export class RetryAfter extends Error {
  constructor(public until: number) {
    super("GitHub 请求受限，稍后自动重试");
  }
}
// Obsidian can normalize these names to a different file.
export function paddedPath(path: string) {
  return path.split("/").some((part) => part.trim() !== part);
}
export function validPath(path: string) {
  if (
    !path ||
    /[\\:\r\n]/.test(path) ||
    path.includes("\0") ||
    path
      .split("/")
      .some(
        (p) =>
          !p || p === "." || p === ".." || p.endsWith(".") || p !== p.trim(),
      )
  )
    throw Error("不支持的文件路径：" + path);
}
export function protectedPath(path: string) {
  return (
    /(^|\/)(?:\.git|\.daily-folio-sync|\.obsidian-git|\.ssh)(?:\/|$)/i.test(
      path,
    ) || /(^|\/)(?:plugins\/daily-folio\/data|secrets)\.json$/i.test(path)
  );
}
export function exclusions(rules: string, files: Map<string, string>) {
  const extra = ignore().add(rules);
  const nested = [...files].map(([dir, content]) => ({
    dir,
    matcher: ignore().add(content),
  }));
  return (path: string, tracked: boolean) => {
    if (protectedPath(path)) return true;
    validPath(path);
    if (extra.ignores(path)) return true;
    if (tracked) return false;
    return nested.some(
      ({ dir, matcher }) =>
        path.startsWith(dir) && matcher.ignores(path.slice(dir.length)),
    );
  };
}
