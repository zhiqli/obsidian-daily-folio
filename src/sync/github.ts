import {
  AuthError,
  Paused,
  Timeout,
  RetryAfter,
  type Bytes,
  type Config,
  type Remote,
  type Tree,
} from "./model";
import type { RequestUrlParam, RequestUrlResponse } from "obsidian";

type Request = (
  options: RequestUrlParam,
) => Promise<
  Pick<RequestUrlResponse, "status" | "text" | "headers" | "arrayBuffer">
>;
export type Credential = {
  access_token: string;
  refresh_token?: string;
  expires?: number;
};
export type Secrets = {
  read: () => Credential | null;
  write: (token: Credential) => void;
};
type Permission = {
  full_name: string;
  default_branch: string;
  private: boolean;
  permissions?: { push?: boolean };
};
type Token = Credential & { expires_in?: number; error?: string };
const api = "https://api.github.com";
const oauth = "https://github.com/login/";
const segment = encodeURIComponent;
export function repoName(value: string) {
  const name = value
    .trim()
    .replace(/^https:\/\/github\.com\//, "")
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
  if (!/^[a-z\d-]+\/[a-z\d_.-]+$/i.test(name) || /\/\.{1,2}$/.test(name))
    throw Error("请输入 owner/repo 或 GitHub 仓库地址");
  return name;
}
export function branchName(branch: string) {
  if (
    !branch ||
    branch.startsWith("-") ||
    branch.endsWith(".") ||
    branch.includes("..") ||
    branch.includes("@{") ||
    /[\s~^:?*[\\]/.test(branch) ||
    branch
      .split("/")
      .some((s) => !s || s.startsWith(".") || s.endsWith(".lock"))
  )
    throw Error("请检查分支名称");
  return branch.split("/").map(segment).join("/");
}
function base64(bytes: Bytes) {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 24576)
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
  return chunks.join("");
}
export function transferSeconds(base: number, size = 0) {
  return Math.max(base, Math.min(180, 30 + Math.ceil(size / 131072)));
}
export class GitHub implements Remote {
  private sizes = new Map<string, number>();
  size(id: string) {
    return this.sizes.get(id);
  }
  private tree = "";
  private head = "";
  private modes = new Map<string, string>();
  private refreshing?: Promise<string>;
  constructor(
    private c: Config,
    private send: Request,
    private secrets: Secrets,
    private check: () => void,
    private retry?: (message: string) => void,
  ) {}
  private async request<T>(
    url: string,
    method: string,
    body?: unknown,
    token?: string,
    raw = false,
    seconds = this.c.timeout,
  ): Promise<T> {
    this.check();
    const headers: Record<string, string> = {
      Accept: raw ? "application/vnd.github.raw+json" : "application/json",
    };
    if (token) headers.Authorization = "Bearer " + token;
    let timer: number | undefined;
    try {
      const response = await Promise.race([
        this.send({
          url,
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          contentType: "application/json",
          throw: false,
        }),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(
            () => reject(new Timeout()),
            seconds * 1000,
          );
        }),
      ]);
      this.check();
      const { status } = response;
      const h = Object.fromEntries(
        Object.entries(response.headers).map(([key, value]) => [
          key.toLowerCase(),
          value,
        ]),
      );
      if (status === 401) throw new AuthError("GitHub 授权已失效，请重新连接");
      if (
        status === 429 ||
        (status === 403 &&
          (h["retry-after"] || h["x-ratelimit-remaining"] === "0"))
      )
        throw new RetryAfter(
          h["retry-after"]
            ? Date.now() + Number(h["retry-after"]) * 1000
            : Number(h["x-ratelimit-reset"]) * 1000 || Date.now() + 60000,
        );
      if (status < 200 || status >= 300) throw new HttpError(status);
      return (
        raw ? new Uint8Array(response.arrayBuffer) : JSON.parse(response.text)
      ) as T;
    } finally {
      window.clearTimeout(timer);
    }
  }
  private async exchange(fields: Record<string, string>) {
    const data = await this.request<Token>(
      oauth + "oauth/access_token",
      "POST",
      { client_id: this.c.client, ...fields },
    );
    if (data.access_token)
      this.secrets.write({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires: data.expires_in
          ? Date.now() + data.expires_in * 1000
          : undefined,
      });
    return data;
  }
  async authorize(show: (code: string) => void) {
    const code = await this.request<{
      user_code: string;
      device_code: string;
      expires_in: number;
      interval: number;
    }>(oauth + "device/code", "POST", { client_id: this.c.client });
    if (!code.device_code) throw Error("请确认 GitHub App 已启用设备授权");
    show(code.user_code);
    const end = Date.now() + code.expires_in * 1000;
    let interval = code.interval || 5;
    while (Date.now() < end) {
      await new Promise((r) => window.setTimeout(r, interval * 1000));
      const result = await this.exchange({
        device_code: code.device_code,
        grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      });
      if (result.access_token) return;
      if (result.error === "slow_down") interval += 5;
      else if (result.error !== "authorization_pending")
        throw new AuthError("授权已取消或过期，请重试");
    }
    throw new AuthError("设备码已过期，请重试");
  }
  private async token() {
    const t = this.secrets.read();
    if (!t?.access_token) throw new AuthError("请连接 GitHub");
    if (!t.expires || t.expires > Date.now() + 60000) return t.access_token;
    if (!t.refresh_token) throw new AuthError("请更新令牌");
    this.refreshing ??= this.exchange({
      grant_type: "refresh_token",
      refresh_token: t.refresh_token,
    })
      .then((v) => {
        if (!v.access_token) throw new AuthError("请重新授权 GitHub");
        return v.access_token;
      })
      .finally(() => {
        this.refreshing = undefined;
      });
    return this.refreshing;
  }
  private async get<T>(
    path: string,
    method = "GET",
    body?: unknown,
    raw = false,
    seconds = this.c.timeout,
  ) {
    const token = await this.token();
    return this.request<T>(this.url(path), method, body, token, raw, seconds);
  }
  private url(path: string) {
    return (
      api +
      (path.startsWith("/user") ? "" : "/repos/" + repoName(this.c.repo)) +
      path
    );
  }
  private async publishRequest<T>(
    head: string,
    path: string,
    method: "PUT" | "PATCH",
    body: unknown,
    validate?: () => Promise<void>,
  ) {
    // A HEAD read or disk scan can cross the refresh threshold. A refreshed
    // credential requires a fresh HEAD (which pins the tree) and local scan.
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = await this.token();
      await this.verifyHead(head);
      await validate?.();
      const current = this.secrets.read();
      if (
        current?.access_token !== token ||
        (current.expires && current.expires <= Date.now() + 60000)
      )
        continue;
      // No await or lazy authentication between the checks and send.
      return this.request<T>(this.url(path), method, body, token);
    }
    throw new Paused("授权状态持续变化，请重新同步");
  }
  async repositories() {
    const repos: Permission[] = [];
    if (this.c.client) {
      const { installations } = await this.get<{
        installations: { id: number }[];
      }>("/user/installations?per_page=100");
      for (const { id } of installations) {
        for (let page = 1; ; page++) {
          const data = await this.get<{ repositories: Permission[] }>(
            "/user/installations/" +
              id +
              "/repositories?per_page=100&page=" +
              page,
          );
          repos.push(...data.repositories);
          if (data.repositories.length < 100) break;
        }
      }
    } else {
      for (let page = 1; ; page++) {
        const batch = await this.get<Permission[]>(
          "/user/repos?per_page=100&page=" + page,
        );
        repos.push(...batch);
        if (batch.length < 100) break;
      }
    }
    return repos;
  }
  async branches() {
    const names: string[] = [];
    for (let page = 1; ; page++) {
      const batch = await this.get<{ name: string }[]>(
        "/branches?per_page=100&page=" + page,
      );
      for (const branch of batch) names.push(branch.name);
      if (batch.length < 100) return names;
    }
  }
  async verify() {
    const info = await this.get<Permission>("");
    if (
      info.full_name.toLowerCase() !== this.c.repo.toLowerCase() ||
      info.permissions?.push === false
    )
      throw Error("请确认仓库地址及写入权限");
    this.c.branch ||= info.default_branch;
    branchName(this.c.branch);
    return info;
  }
  private ref() {
    return "heads/" + branchName(this.c.branch);
  }
  private async latest() {
    try {
      return (
        await this.get<{ object: { sha: string } }>("/git/ref/" + this.ref())
      ).object.sha;
    } catch (e) {
      if (!(e instanceof HttpError) || ![404, 409].includes(e.status)) throw e;
      const info = await this.verify();
      if (
        this.c.branch !== info.default_branch ||
        (await this.get<unknown[]>("/branches?per_page=1")).length
      )
        throw Error("分支不存在，请重新选择");
      return "";
    }
  }
  async verifyHead(head: string) {
    if ((await this.latest()) !== head)
      throw new Paused("远端已变化，请重新同步");
  }
  async snapshot(previous?: string) {
    const head = (this.head = await this.latest());
    if (previous === head) return;
    const files: Tree = new Map();
    const links = new Set<string>();
    if (!head) return { head, files };
    this.tree = (
      await this.get<{ tree: { sha: string } }>("/git/commits/" + head)
    ).tree.sha;
    const visit = async (sha: string, prefix: string, recursive: boolean) => {
      const data = await this.get<{
        truncated: boolean;
        tree: {
          path: string;
          sha: string;
          type: string;
          mode: string;
          size?: number;
        }[];
      }>("/git/trees/" + sha + (recursive ? "?recursive=1" : ""));
      if (data.truncated) {
        if (!recursive) throw Error("无法取得完整目录，已停止同步");
        return visit(sha, prefix, false);
      }
      for (const item of data.tree) {
        const path = prefix + item.path;
        if (item.type === "tree") {
          if (!recursive) await visit(item.sha, path + "/", false);
          continue;
        }
        if (item.mode === "120000") {
          links.add(path);
          continue;
        }
        if (!["100644", "100755"].includes(item.mode))
          throw Error("不支持的文件类型或子模块：" + path);
        files.set(path, item.sha);
        if (item.size !== undefined) this.sizes.set(item.sha, item.size);
        this.modes.set(path, item.mode);
      }
    };
    await visit(this.tree, "", true);
    // Query only ambiguous paths. Pin history to the scanned commit instead
    // of using the date of an unrelated update at the branch tip.
    type Change = {
      sha: string;
      files?: { filename: string; sha: string; status: string }[];
    };
    const changes = new Map<string, Change>();
    const fileTime = async (path: string, blob: string) => {
      if (files.get(path) !== blob || head !== this.head) return;
      type Dates = {
        committer?: { date?: string };
        author?: { date?: string };
      };
      const [last] = await this.get<{ sha: string; commit: Dates }[]>(
        "/commits?sha=" +
          segment(head) +
          "&path=" +
          segment(path) +
          "&per_page=1",
      );
      if (!last || !/^[0-9a-f]{7,64}$/.test(last.sha)) return;
      let detail = changes.get(last.sha);
      if (!detail) {
        detail = await this.get<Change>("/commits/" + last.sha);
        changes.set(last.sha, detail);
      }
      if (
        detail.sha !== last.sha ||
        !detail.files?.some(
          (file) =>
            file.filename === path &&
            file.sha === blob &&
            file.status !== "removed",
        )
      )
        return;
      const date = last.commit.committer?.date ?? last.commit.author?.date;
      if (!date || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(date)) return;
      const time = Date.parse(date);
      if (
        Number.isFinite(time) &&
        new Date(time).toISOString() === date.slice(0, -1) + ".000Z"
      )
        return time;
    };
    return { head, files, links, fileTime };
  }
  async read(id: string, path = "文件") {
    const size = this.size(id);
    const seconds = transferSeconds(this.c.timeout, size);
    const delays = [1000, 3000, 12000, 30000];
    for (let attempt = 0; ; attempt++) {
      this.check();
      try {
        return await this.get<Bytes>(
          "/git/blobs/" + segment(id),
          "GET",
          undefined,
          true,
          seconds,
        );
      } catch (error) {
        this.check();
        const reason =
          error instanceof Timeout
            ? "超时"
            : error instanceof HttpError
              ? error.status === 408 || error.status >= 500
                ? "HTTP " + error.status
                : undefined
              : error instanceof Error
                ? error.message.match(
                    /net::ERR_(?:CONNECTION_RESET|CONNECTION_CLOSED|TIMED_OUT|NETWORK_CHANGED|CONNECTION_TIMED_OUT|INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|HTTP2_PROTOCOL_ERROR|PROXY_CONNECTION_FAILED|TUNNEL_CONNECTION_FAILED)|ECONNRESET|ETIMEDOUT/,
                  )?.[0]
                : undefined;
        if (!reason) throw error;
        const detail =
          " · " +
          reason +
          " · " +
          path +
          (size === undefined ? "" : " · " + Math.ceil(size / 1024) + " KB") +
          " · " +
          seconds +
          " 秒";
        if (attempt === delays.length) {
          if (error instanceof Timeout) throw new Timeout(detail);
          throw Error("下载失败，已重试四次" + detail);
        }
        this.retry?.(
          "下载重试 " + (attempt + 1) + "/" + delays.length + detail,
        );
        await new Promise((resolve) =>
          window.setTimeout(
            resolve,
            delays[attempt] + Math.floor(Math.random() * 1000),
          ),
        );
      }
    }
  }
  async publish(
    head: string,
    changes: Map<string, string | null>,
    load: (p: string) => Promise<Bytes>,
    message: string,
    validate?: () => Promise<void>,
  ) {
    if (head && !this.tree) await this.snapshot();
    if (this.head !== head || (await this.latest()) !== head)
      throw Error("远端有更新，请重新同步");
    if (!head) {
      // GitHub cannot create a reference on an empty repository.
      const first = [...changes].find(([, id]) => id);
      if (!first) throw Error("空仓库没有可提交内容");
      const path = first[0];
      const content = base64(await load(path));
      const init = await this.publishRequest<{ commit: { sha: string } }>(
        head,
        "/contents/" + path.split("/").map(segment).join("/"),
        "PUT",
        { message, content },
        validate,
      );
      head = init.commit.sha;
      if (changes.size === 1) return head;
      this.tree = (
        await this.get<{ tree: { sha: string } }>("/git/commits/" + head)
      ).tree.sha;
    }
    const tree = [];
    for (const [path, id] of changes) {
      if (id) {
        const bytes = await load(path);
        const blob = await this.get<{ sha: string }>(
          "/git/blobs",
          "POST",
          {
            encoding: "base64",
            content: base64(bytes),
          },
          false,
          transferSeconds(this.c.timeout, bytes.length),
        );
        if (blob.sha !== id) throw Error("上传内容校验失败");
      }
      tree.push({
        path,
        mode: this.modes.get(path) ?? "100644",
        type: "blob",
        sha: id,
      });
    }
    const next = await this.get<{ sha: string }>("/git/trees", "POST", {
      base_tree: this.tree,
      tree,
    });
    const commit = await this.get<{ sha: string }>("/git/commits", "POST", {
      message,
      tree: next.sha,
      parents: [head],
    });
    await this.publishRequest(
      head,
      "/git/refs/" + this.ref(),
      "PATCH",
      {
        sha: commit.sha,
        force: false,
      },
      validate,
    );
    return commit.sha;
  }
}
class HttpError extends Error {
  constructor(public status: number) {
    super("GitHub 请求失败（" + status + "），请检查网络、分支和仓库权限");
  }
}
