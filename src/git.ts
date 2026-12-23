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
        (error, out) => {
          if (error)
            reject(
              error.killed
                ? new Timeout()
                : Error("Git " + args[0] + " 失败，请检查仓库、权限和网络"),
            );
          else resolve(new Uint8Array(out));
        },
      );
      child.stdin?.on("error", () => {}).end(input);
    });
  }
  async function git(cwd: string, ...args: string[]) {
    return decode(await run(cwd, args)).trimEnd();
  }
  async function identity(root: string): Promise<Repo> {
    const g = (...args: string[]) => git(root, ...args);
    if (await g("rev-parse", "--show-prefix"))
      throw Error("仅支持库根目录仓库");
    const branch = await g("symbolic-ref", "--short", "HEAD");
    const remote = await g("config", "--get", "branch." + branch + ".remote");
    if (!remote || remote.startsWith("-") || remote === ".")
      throw Error("请配置远端");
    if (
      (await g("rev-parse", "--abbrev-ref", "@{u}")) !==
      remote + "/" + branch
    )
      throw Error("需要同名上游分支");
    const url = await g("remote", "get-url", "--push", "--all", remote);
    if (url.includes("\n") || url !== (await g("remote", "get-url", remote)))
      throw Error("需要唯一且一致的同步地址");
    if (/:\/\/[^/]*@/.test(url) && !url.startsWith("ssh://git@"))
      throw Error("请从远端地址移除内嵌凭据");
    return { branch, remote, url };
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
        await g("fetch", "--no-tags", repo.remote);
        const head = await g("rev-parse", "@{u}");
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
        return { head, files, links, checkout };
      },
      read: (id) => run(root, ["cat-file", "blob", id]),
      async publish(head, changes, load, message) {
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
          await g("push", repo.remote, commit + ":refs/heads/" + repo.branch);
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
              (await g("symbolic-ref", "--short", "HEAD")) !== repo.branch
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
