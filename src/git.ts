export type Repo = { remote: string; branch: string; url: string };
export function createGit(Platform: { isDesktop: boolean }) {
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
  // No Node imports run on mobile. Only existing upstreams are supported.
  async function git(cwd: string, ...args: string[]): Promise<string> {
    const { execFile } = await tools();
    return new Promise((resolve, reject) =>
      execFile(
        "git",
        ["--literal-pathspecs", ...args],
        {
          cwd,
          timeout: 25000,
          env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
        },
        (err, out) =>
          err
            ? reject(
                Error("Git " + args[0] + " 失败，请检查网络、权限和仓库状态"),
              )
            : resolve(out.trimEnd()),
      ),
    );
  }
  async function identity(root: string) {
    const g = (...a: string[]) => git(root, ...a);
    if (await g("rev-parse", "--show-prefix"))
      throw Error("仅支持库根目录仓库");
    const branch = await g("symbolic-ref", "--short", "HEAD");
    const remote = await g("config", "--get", "branch." + branch + ".remote");
    if (remote.startsWith("-") || remote === ".") throw Error("请配置远端");
    const upstream = await g("rev-parse", "--abbrev-ref", "@{u}");
    if (upstream !== remote + "/" + branch) throw Error("需要同名上游分支");
    const url = await g("remote", "get-url", "--push", "--all", remote);
    if (url.includes("\n") || url !== (await g("remote", "get-url", remote)))
      throw Error("需要唯一且一致的同步地址");
    return { remote, branch, url };
  }

  async function sync(
    root: string,
    repo: Repo,
    files: Map<string, string>,
    allowed: () => boolean,
  ) {
    const g = (...a: string[]) => git(root, ...a);
    const guard = async () => {
      if (
        !allowed() ||
        JSON.stringify(await identity(root)) !== JSON.stringify(repo)
      )
        throw Error("同步配置变更，已暂停");
    };
    await guard();
    await g("fetch", "--no-tags", repo.remote);
    const head = await g("rev-parse", "HEAD");
    if (head !== (await g("rev-parse", "@{u}")))
      throw Error("本地与远端提交不同，请用 Git 同步后重试");
    const changes = (
      await g("status", "--porcelain=v1", "-z", "--untracked-files=all")
    )
      .split("\0")
      .filter(Boolean);
    if (!changes.length) return;
    const { fs, path } = await tools();
    for (const state of [
      "MERGE_HEAD",
      "CHERRY_PICK_HEAD",
      "REVERT_HEAD",
      "rebase-apply",
      "rebase-merge",
    ]) {
      const p = await g("rev-parse", "--git-path", state);
      if (
        await fs.stat(path.resolve(root, p)).then(
          () => true,
          (e: unknown) => {
            if (e instanceof Error && "code" in e && e.code === "ENOENT")
              return false;
            throw e;
          },
        )
      )
        throw Error("请先完成当前 Git 操作");
    }
    for (const change of changes) {
      const file = change.slice(3);
      if (
        ![" M ", "?? "].includes(change.slice(0, 3)) ||
        !files.has(file) ||
        (await fs.readFile(path.join(root, file), "utf8")) !== files.get(file)
      )
        throw Error("有其他改动或暂存内容，请手动同步");
    }
    await guard();
    const paths = changes.map((c) => c.slice(3));
    await g("add", "--", ...paths);
    for (const file of paths)
      if (
        (await g("rev-parse", ":" + file)) !==
          (await g("hash-object", "--", file)) ||
        (await fs.readFile(path.join(root, file), "utf8")) !== files.get(file)
      )
        throw Error("暂存期间文件变化，请检查暂存区");
    if (head !== (await g("rev-parse", "HEAD"))) throw Error("分支已更新");
    await guard();
    await g("commit", "--only", "-m", "Update daily notes", "--", ...paths);
    const commit = await g("rev-parse", "HEAD");
    if (
      head !== (await g("rev-parse", "HEAD^")) ||
      (await g("diff", "--name-only", "-z", head, commit))
        .split("\0")
        .some((f) => f && !files.has(f))
    )
      throw Error("提交已变化，请手动检查");
    for (const f of paths)
      if (
        (await g("rev-parse", commit + ":" + f)) !==
          (await g("hash-object", "--", f)) ||
        (await fs.readFile(path.join(root, f), "utf8")) !== files.get(f)
      )
        throw Error("提交内容有变化，请手动检查");
    await guard();
    await g("push", repo.remote, commit + ":refs/heads/" + repo.branch);
  }
  return { git, identity, sync };
}
