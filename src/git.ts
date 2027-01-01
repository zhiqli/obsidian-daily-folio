import {
  Timeout,
  type Bytes,
  type Remote,
  type Tree,
  decode,
  encode,
} from "./sync/model";
export type Repo = { remote: string; branch: string; url: string };

export function createGit(
  Platform: { isDesktop: boolean },
  timeout = 10,
  check = () => {},
) {
  async function tools() {
    if (Platform.isDesktop) {
      const [{ execFile }, fs, path] = await Promise.all([
        import("node:child_process"),
        import("node:fs/promises"),
        import("node:path"),
      ]);
      return { execFile, fs, path };
    }
    throw Error("Git 仅支持桌面端");
  }
  async function run(
    cwd: string,
    args: string[],
    input?: Bytes,
    index?: string,
  ): Promise<Bytes> {
    const { execFile } = await tools();
    check();
    return new Promise((resolve, reject) => {
      const env = {
        ...process.env,
        GIT_TERMINAL_PROMPT: "0",
        LC_MESSAGES: "C",
        ...(index ? { GIT_INDEX_FILE: index } : {}),
      };
      const child = execFile(
        "git",
        ["--literal-pathspecs", ...args],
        {
          cwd,
          env,
          encoding: "buffer",
          timeout: timeout * 1000,
          maxBuffer: 110 * 1024 * 1024,
        },
        (error, out, stderr) => {
          // Git returns 1 without a diagnostic for an absent config key.
          if (
            error?.code === 1 &&
            args[0] === "config" &&
            args[1] === "--get-all" &&
            !stderr.length
          ) {
            resolve(new Uint8Array());
            return;
          }
          if (error) {
            const diagnostic = decode(new Uint8Array(stderr));
            let message =
              "Git " + args[0] + " 失败（" + String(error.code) + "）";
            if (error.code === "ENOENT")
              message =
                "未找到系统 Git 或笔记库路径，请检查 Git 安装和 Obsidian 的 PATH";
            else if (/dubious ownership/i.test(diagnostic))
              message = "Git 拒绝访问，请核对笔记库目录的所有者";
            else if (
              /bad config|invalid config/i.test(diagnostic) ||
              args[0] === "config"
            )
              message = "无法读取 Git 配置，请检查配置文件格式和访问权限";
            else if (args[0] === "symbolic-ref" && error.code === 1)
              message = "当前处于分离 HEAD，请先切换到要同步的分支";
            else if (/couldn't find remote ref/i.test(diagnostic))
              message = "远端没有同名分支，请先用 Git 推送或切换分支";
            else if (
              /permission denied|authentication failed|could not read username/i.test(
                diagnostic,
              )
            )
              message += "，请检查本机 Git 凭据或 SSH 密钥";
            else if (
              /connection closed|connection reset|could not resolve|timed out|failed to connect/i.test(
                diagnostic,
              )
            )
              message += "，请检查网络和代理连接";

            reject(error.killed ? new Timeout() : Error(message));
          } else resolve(new Uint8Array(out));
        },
      );
      child.stdin?.on("error", () => {}).end(input);
    });
  }
  async function git(cwd: string, ...args: string[]) {
    return decode(await run(cwd, args)).trimEnd();
  }
  async function identity(root: string): Promise<Repo & { inferred: boolean }> {
    const g = (...args: string[]) => git(root, ...args);
    if (await g("rev-parse", "--show-prefix"))
      throw Error("仅支持库根目录仓库");
    const ref = await g("symbolic-ref", "--quiet", "HEAD");
    if (!ref.startsWith("refs/heads/")) throw Error("请切换到本地分支");
    const branch = ref.slice("refs/heads/".length);
    const remotes = (await g("remote")).split(/\r?\n/).filter(Boolean);
    if (!remotes.length)
      throw Error("当前仓库尚未添加远端，请先用 Git 添加 GitHub 远端");
    if (
      !(await g("for-each-ref", "--format=%(refname)", ref))
        .split("\n")
        .includes(ref)
    )
      throw Error("当前分支还没有提交，请先完成首次提交");
    const key = "branch." + branch;
    const configured = await g("config", "--get-all", key + ".remote");
    const merge = await g("config", "--get-all", key + ".merge");
    if (!configured && remotes.length !== 1)
      throw Error("仓库有多个远端，请先为当前分支设置同名上游");
    const remote = configured || remotes[0];
    if (!remotes.includes(remote) || remote.startsWith("-") || remote === ".")
      throw Error("当前分支的远端无效，请重新设置上游");
    if (merge && merge !== ref) throw Error("需要同名上游分支");
    const url = await g("remote", "get-url", "--push", "--all", remote);
    if (url.includes("\n") || url !== (await g("remote", "get-url", remote)))
      throw Error("需要唯一且一致的同步地址");
    if (/:\/\/[^/]*@/.test(url) && !url.startsWith("ssh://git@"))
      throw Error("请从远端地址移除内嵌凭据");
    return { branch, remote, url, inferred: !configured || !merge };
  }
  function repository(root: string, repo: Repo): Remote {
    const g = (...args: string[]) => git(root, ...args);
    const modes = new Map<string, string>();
    let localHead = "",
      gitDir = "";
    async function guard() {
      const current = await identity(root);
      if (
        current.branch !== repo.branch ||
        current.remote !== repo.remote ||
        current.url !== repo.url ||
        (await g("rev-parse", "HEAD")) !== localHead
      )
        throw Error("仓库或分支已变更，请重新检查");
      const { fs, path } = await tools();
      for (const name of [
        "MERGE_HEAD",
        "CHERRY_PICK_HEAD",
        "REVERT_HEAD",
        "rebase-merge",
        "rebase-apply",
        "index.lock",
      ]) {
        if (
          await fs.stat(path.join(gitDir, name)).then(
            () => true,
            (e: NodeJS.ErrnoException) => {
              if (e.code !== "ENOENT") throw e;
              return false;
            },
          )
        )
          throw Error("请先完成当前 Git 操作");
      }
      if (await g("diff", "--cached", "--name-only", "-z"))
        throw Error("有已暂存修改，保留现场，完成提交后再同步");
    }
    async function temporary<T>(work: (index: string) => Promise<T>) {
      const { fs, path } = await tools();
      const dir = await fs.mkdtemp(path.join(gitDir, "folio-"));
      try {
        return await work(path.join(dir, "index"));
      } finally {
        await fs.rm(dir, { force: true, recursive: true });
      }
    }
    return {
      async snapshot(previous) {
        gitDir = await g("rev-parse", "--absolute-git-dir");
        localHead = await g("rev-parse", "HEAD");
        await guard();
        // Fetch the exact branch even without @{u}. A deleted branch must not
        // silently fall back to an old remote-tracking ref.
        const tracking = "refs/remotes/" + repo.remote + "/" + repo.branch;
        await g(
          "fetch",
          "--no-tags",
          "--refmap=",
          repo.remote,
          "refs/heads/" + repo.branch + ":" + tracking,
        );
        const head = await g("rev-parse", "--verify", tracking);
        if (
          localHead !== head &&
          (await g("merge-base", localHead, head)) !== localHead
        )
          throw Error("存在本机未推送提交或分叉，请先用 Git 同步");
        const readTree = async (revision: string) => {
          const files: Tree = new Map();
          const links = new Set<string>();
          for (const row of (await g("ls-tree", "-rz", revision)).split("\0")) {
            if (!row) continue;
            const split = row.indexOf("\t"),
              file = row.slice(split + 1);
            const [mode, , id] = row.slice(0, split).split(" ");
            if (mode === "120000") {
              links.add(file);
              continue;
            }
            if (!["100644", "100755"].includes(mode))
              throw Error("不支持的文件类型或子模块：" + file);
            if (revision === head) modes.set(file, mode);
            files.set(file, id);
          }
          return { files, links };
        };
        const { files, links } = await readTree(head);
        const checkout =
          previous || head === localHead
            ? undefined
            : (await readTree(localHead)).files;
        const fileTime = async (path: string, blob: string) => {
          if (files.get(path) !== blob) return;
          const entry = await g(
            "--literal-pathspecs",
            "log",
            "-1",
            "--format=%ct %P",
            head,
            "--",
            path,
          );
          // A shallow boundary can masquerade as the last change.
          if (
            !entry.includes(" ") &&
            (await g("rev-parse", "--is-shallow-repository")) === "true"
          )
            return;
          return Number(entry.split(" ")[0]) * 1000;
        };
        return { head, files, links, checkout, fileTime };
      },
      read: (id) => run(root, ["cat-file", "blob", id]),
      async verifyHead(head) {
        const row = await g(
          "ls-remote",
          "--refs",
          repo.remote,
          "refs/heads/" + repo.branch,
        );
        if (row.split("\t")[0] !== head) throw Error("远端已变化，请重新同步");
      },
      async publish(head, changes, load, message, validate) {
        await guard();
        return temporary(async (index) => {
          await run(root, ["read-tree", head], undefined, index);
          let rows = "";
          for (const [p, id] of changes) {
            if (
              id &&
              decode(
                await run(
                  root,
                  ["hash-object", "-w", "--stdin"],
                  await load(p),
                ),
              ).trim() !== id
            )
              throw Error("文件已变化");
            rows +=
              (id
                ? (modes.get(p) ?? "100644") + " " + id
                : "0 " + "0".repeat(40)) +
              "\t" +
              p +
              "\0";
          }
          await run(
            root,
            ["update-index", "-z", "--index-info"],
            encode(rows),
            index,
          );
          const tree = decode(
            await run(root, ["write-tree"], undefined, index),
          ).trim();
          const commit = await g(
            "commit-tree",
            tree,
            "-p",
            head,
            "-m",
            message,
          );
          await guard();
          await validate?.();
          await g(
            "push",
            "--force-with-lease=refs/heads/" + repo.branch + ":" + head,
            repo.remote,
            commit + ":refs/heads/" + repo.branch,
          );
          return commit;
        });
      },
      async finish(head) {
        if (head === localHead) return;
        await guard();
        const { fs, path } = await tools();
        await temporary(async (index) => {
          await run(root, ["read-tree", head], undefined, index);
          const target = path.join(gitDir, "index"),
            lock = target + ".lock";
          await fs.copyFile(index, lock, fs.constants.COPYFILE_EXCL);
          try {
            if (
              (await g("diff", "--cached", "--name-only", "-z")) ||
              (await g("symbolic-ref", "HEAD")) !== "refs/heads/" + repo.branch
            )
              throw Error("暂存或分支已变更");
            await g("update-ref", "refs/heads/" + repo.branch, head, localHead);
            await fs.rename(lock, target);
          } finally {
            await fs.rm(lock, { force: true });
          }
        });
      },
    };
  }
  async function safePath(root: string, file: string) {
    const { fs, path } = await tools();
    root = path.resolve(root);
    let full = path.join(root, file);
    while (full !== root) {
      const stat = await fs.lstat(full).catch((e: NodeJS.ErrnoException) => {
        if (e.code !== "ENOENT") throw e;
        return null;
      });
      if (stat?.isSymbolicLink()) throw Error("请移除符号链接：" + file);
      const parent = path.dirname(full);
      if (parent === full) throw Error("路径超出笔记库");
      full = parent;
    }
  }
  return { git, identity, repository, safePath };
}
