import { Modal, Notice, Setting } from "obsidian";
import type { Risk } from "./protection";
import type { Review } from "./run";
import type { SyncController } from "./controller";
import { splitConflict, type Choice } from "./merge";
import { repoName } from "./github";
import { Paused, type Config, type Report, type Strategy } from "./model";

// Supply the public GitHub App client ID when packaging. No client secret.
declare const GITHUB_CLIENT_ID: string;
declare const GITHUB_APP_SLUG: string;
const slug = typeof GITHUB_APP_SLUG === "undefined" ? "" : GITHUB_APP_SLUG;
const clientId =
  typeof GITHUB_CLIENT_ID === "undefined" ? "" : GITHUB_CLIENT_ID;
const syncHint =
  "自动同步保护打开的文件，最近修改后等待 5 分钟。手动同步可立即上传已保存且与磁盘一致的打开笔记。输入、组词、保存中、有草稿或无法核实的文件会跳过并提示原因。远端改动仍需关闭编辑器后核对。";
function button(
  el: HTMLElement,
  label: string,
  action: () => void | Promise<void>,
  primary = false,
) {
  const b = el.createEl("button", {
    text: label,
    cls: primary ? "mod-cta" : "",
  });
  b.onclick = () => {
    if (b.disabled) return;
    b.disabled = true;
    void Promise.resolve()
      .then(action)
      .catch((e: unknown) => {
        if (!(e instanceof Paused))
          new Notice(e instanceof Error ? e.message : "同步失败");
      })
      .finally(() => {
        b.disabled = false;
      });
  };
  return b;
}
function field(el: HTMLElement, name: string, value: string, placeholder = "") {
  const row = el.createEl("label", { text: name });
  return row.createEl("input", {
    type: "text",
    value,
    placeholder,
    attr: { spellcheck: "false", autocomplete: "off" },
  });
}
function link(el: HTMLElement, title: string, href: string) {
  el.createEl("a", {
    text: title,
    href,
    attr: { target: "_blank", rel: "noopener noreferrer" },
  });
}
export class SyncUI {
  private dialog?: Modal;
  private selectedRisk?: string;
  private draw?: () => void;
  private setting?: HTMLElement;
  private manual?: HTMLButtonElement;
  private render?: () => void;
  cancelled = false;
  constructor(private s: SyncController) {}
  private modal(title: string) {
    this.dialog?.close();
    const m = (this.dialog = new Modal(this.s.app));
    m.setTitle(title);
    m.modalEl.addClass("df-sync-modal");
    m.contentEl.addClass("df-sync-sheet");
    m.onClose = () => {
      this.draw = undefined;
      this.dialog = undefined;
    };
    m.open();
    return m;
  }
  stop() {
    this.cancel();
    this.dialog?.close();
  }
  cancel() {
    this.cancelled = true;
    this.s.screen.stop();
  }

  refresh() {
    if (this.setting?.isConnected) this.setting.setText(this.s.displayLabel);
    if (this.manual?.isConnected) this.updateManual(this.manual);
    this.draw?.();
  }
  connected() {
    this.render?.();
  }
  controls(el: HTMLElement, render: () => void) {
    const s = this.s,
      c = s.c;
    this.render = render;
    if (!c.binding) {
      if (s.app.loadLocalStorage("daily-folio-repo"))
        el.createEl("small", {
          text: "旧版仅同步日记。确认全库范围后才会启动新版同步。",
        });
      button(el, "开始配置", () => this.setup(), true);
      return;
    }
    const status = button(el, "", () => this.panel());
    status.addClass("df-sync-summary-link");
    status.setAttribute(
      "aria-label",
      "同步状态 · " + c.repo + " · " + c.branch,
    );
    status.createSpan({ text: c.repo });
    this.setting = status.createEl("small", {
      text: s.displayLabel,
    });
    this.manual = this.manualButton(el);
  }
  private manualButton(el: HTMLElement, close?: () => void) {
    const action = el.createEl("button", { cls: "df-sync-manual" });
    action.title =
      "立即同步所有可安全处理的本地和远端改动；正在编辑或仍有草稿的文件会跳过并提示原因";
    action.onclick = () => {
      if (this.s.busy) return;
      close?.();
      this.s.trigger("manual");
    };
    this.updateManual(action);
    return action;
  }
  private updateManual(action: HTMLButtonElement) {
    const s = this.s;
    action.disabled = s.busy;
    action.toggleClass("mod-cta", !s.busy);
    action.setText(
      s.busy
        ? "同步中…"
        : !s.c.confirmed
          ? "继续同步设置"
          : s.policy.offline && !s.policy.manual
            ? "重新连接"
            : "立即同步",
    );
  }
  async setup(reuse = false) {
    const s = this.s;
    const c: Config = {
      ...s.c,
      binding: crypto.randomUUID(),
      secret: "daily-folio-" + crypto.randomUUID(),
    };

    if (!s.c.enabled) return;
    const m = this.modal("连接 GitHub");
    const detectVault = async () => {
      let hasGit: boolean;
      try {
        hasGit = await s.app.vault.adapter.exists(".git");
      } catch {
        m.contentEl.empty();
        m.contentEl.createEl("p", { text: "无法检查库目录，请检查读取权限。" });
        button(m.contentEl, "重新检测", detectVault);
        return;
      }
      if (this.dialog !== m || !s.c.enabled) return;
      m.contentEl.empty();
      await this.configureDialog(m, c, hasGit, reuse);
    };
    await detectVault();
  }
  private async configureDialog(
    m: Modal,
    c: Config,
    hasGit: boolean,
    reuse: boolean,
  ) {
    const s = this.s;
    const el = m.contentEl;
    let once = false;
    let live = true,
      keep = false,
      stored = false;
    const check = () => {
      if (!live || !s.c.enabled) throw new Paused("已取消");
      if (!once && !s.network) throw Error("等待 Wi-Fi，未发送请求");
    };
    m.onClose = () => {
      live = false;
      this.dialog = undefined;
      if (!keep && stored && c.secret !== s.c.secret)
        s.credentials(c).write({ access_token: "" });
    };
    const retryNetwork = (target: HTMLElement, task: () => Promise<void>) => {
      once = false;
      if (s.network) {
        button(target, "重试", task);
        return;
      }
      button(target, "仅允许本次重试和首次同步", () => {
        once = true;
        return task();
      });
      button(target, "允许移动网络同步并继续", () => {
        s.c.mobileData = c.mobileData = true;
        s.persist();
        return task();
      });
    };
    const bind = (approval?: { review: Review; strategy: Strategy }) => {
      check();
      const same =
        s.c.engine === c.engine &&
        s.c.repo === c.repo &&
        s.c.branch === c.branch;
      if (same && s.c.binding) c.binding = s.c.binding;
      else c.automatic = false;
      const previous = s.c;
      keep = true;
      m.close();
      s.configure(c, true, once, approval);
      if (previous.secret && previous.secret !== c.secret)
        s.credentials(previous).write({ access_token: "" });
      this.render?.();
    };
    el.createEl("p", {
      text: "确认后同步整个笔记库。新连接默认只同步本次，可在同步状态中开启自动同步。",
    });
    let revision = 0;
    const review = async (target: HTMLElement, guard: () => void) => {
      target.empty();
      if (
        s.active &&
        s.c.engine === c.engine &&
        s.c.repo === c.repo &&
        s.c.branch === c.branch
      ) {
        target.createEl("small", {
          text: "已连接此分支，将保留本机同步记录。",
        });
        button(
          target,
          "确认同步",
          () => {
            guard();
            bind();
          },
          true,
        );
        return;
      }
      target.createEl("small", { text: "正在核对本地和远端文件…" });
      const snapshot = await s.preview({ ...c }, guard);
      guard();
      target.empty();
      this.reviewControls(target, snapshot.report, true, (strategy) => {
        guard();
        bind({ review: snapshot, strategy });
      });
    };
    const body = el.createDiv({ cls: "df-connect" });
    c.engine = hasGit ? "git" : "api";
    if (hasGit) {
      m.setTitle("系统 Git · 确认仓库");
      if (!s.canGit) {
        body.createEl("p", {
          text: "此笔记库已有 Git 工作区。移动端无法调用系统 Git，请在电脑上打开此库进行同步。请保留 .git 目录。",
        });
        return;
      }
      const detect = async () => {
        body.empty();
        body.createEl("small", { text: "正在读取本机上游分支…" });
        try {
          const { git, root } = await s.desktop(c, check);
          const info = await git.identity(root);
          check();
          const match =
            /^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+\/[^/]+)$/.exec(
              info.url,
            );
          if (!match) throw Error("仅支持 GitHub 上游，请检查远端地址");
          const { inferred, ...repo } = info;
          Object.assign(c, repo, { repo: repoName(match[1]), secret: "" });
          body.empty();
          body.createEl("strong", { text: c.repo });
          body.createEl("small", {
            text:
              (inferred ? "同名远端分支 · " : "上游分支 · ") +
              info.remote +
              "/" +
              c.branch,
          });
          body.createEl("p", {
            text: inferred
              ? "当前分支未完整配置上游。请核对同名远端分支，拾日不会修改 Git 配置。"
              : "已识别当前工作区，使用本机 Git 凭据。请确认仓库的可见范围。",
          });
          await review(body.createDiv(), check);
        } catch (error) {
          if (!live) return;
          body.empty();
          body.createEl("p", {
            text: error instanceof Error ? error.message : "读取上游失败",
          });
          button(body, "重新检测", detect);
        }
      };
      await detect();
      return;
    }
    m.setTitle("GitHub API · 连接仓库");
    const show = () => {
      body.empty();
      if (!once && !s.network) {
        body.createEl("p", { text: "未确认 Wi-Fi，默认不使用移动网络。" });
        button(body, "仅允许本次配置和首次同步", () => {
          once = true;
          show();
        });
        button(body, "允许移动网络同步并继续", () => {
          s.c.mobileData = c.mobileData = true;
          s.persist();
          show();
        });
        return;
      }
      const choose = async () => {
        stored = true;
        body.empty();
        const dropdown = (title: string) =>
          body
            .createEl("label", { text: title })
            .createEl("select", { attr: { "aria-label": title } });
        const repo = dropdown("仓库");
        const branch = dropdown("分支");
        const visibility = body.createEl("small");
        const preview = body.createDiv();
        const help = body.createEl("details");
        help.createEl("summary", { text: "找不到仓库？" });
        link(
          help,
          "管理仓库授权 ↗",
          c.client && slug
            ? "https://github.com/apps/" +
                encodeURIComponent(slug) +
                "/installations/new"
            : c.client
              ? "https://github.com/settings/installations"
              : "https://github.com/settings/personal-access-tokens",
        );
        link(help, "新建私有仓库 ↗", "https://github.com/new");
        help.createEl("p", {
          text: "创建仓库后，请先授权拾日访问，再刷新列表。",
        });
        const load = async (task: (guard: () => void) => Promise<void>) => {
          const id = ++revision;
          const guard = () => {
            check();
            if (id !== revision) throw new Paused("选择已变更");
          };
          preview.empty();
          try {
            await task(guard);
          } catch (error) {
            if (!live || revision !== id) return;
            preview.empty();
            preview.createEl("small", {
              text: error instanceof Error ? error.message : "加载失败",
            });
            retryNetwork(preview, () => load(task));
          }
        };
        const inspect = async (guard: () => void) => {
          c.repo = repoName(repo.value);
          c.branch = branch.value;
          await review(preview, guard);
        };
        const selectRepo = async (guard: () => void) => {
          branch.empty();
          branch.disabled = true;
          visibility.setText("");
          if (!repo.value) return;
          preview.createEl("small", { text: "正在验证仓库并读取分支…" });
          const selection = { ...c, repo: repoName(repo.value), branch: "" };
          const gh = s.github(selection, guard);
          const info = await gh.verify();
          const names = await gh.branches();
          guard();
          visibility.setText(
            info.private ? "私有仓库" : "公开仓库 · 同步的笔记将对所有人可见",
          );
          if (!names.length) names.push(info.default_branch);
          for (const name of names)
            branch.createEl("option", {
              text: name + (name === info.default_branch ? "（默认）" : ""),
              value: name,
            });
          branch.value =
            s.c.repo === repo.value && names.includes(s.c.branch)
              ? s.c.branch
              : names.includes(info.default_branch)
                ? info.default_branch
                : names[0];
          branch.disabled = false;
          await load(inspect);
        };
        const list = async (guard: () => void) => {
          help.open = false;
          repo.disabled = branch.disabled = true;
          repo.empty();
          branch.empty();
          visibility.setText("");
          preview.createEl("small", { text: "正在读取已授权仓库…" });
          const entries = await s.github(c, guard).repositories();
          guard();
          preview.empty();
          if (!entries.length) {
            preview.createEl("small", {
              text: "没有可用仓库，请先授权后刷新。",
            });
            help.open = true;
            return;
          }
          repo.createEl("option", {
            text: "选择已授权仓库",
            value: "",
          }).disabled = true;
          for (const entry of entries)
            repo.createEl("option", {
              text: entry.full_name,
              value: entry.full_name,
            });
          repo.disabled = false;
          repo.value =
            entries.length === 1
              ? entries[0].full_name
              : entries.some((r) => r.full_name === s.c.repo)
                ? s.c.repo
                : "";
          if (repo.value) await load(selectRepo);
        };
        repo.onchange = () => void load(selectRepo);
        branch.onchange = () => void load(inspect);
        if (c.secret === s.c.secret)
          button(help, "重新登录 GitHub", () => {
            revision++;
            reuse = false;
            c.secret = "daily-folio-" + crypto.randomUUID();
            once = false;
            show();
          });
        button(help, "刷新仓库列表", () => load(list));
        await load(list);
      };
      if (reuse && s.c.engine === "api" && s.c.secret && s.c.binding) {
        c.secret = s.c.secret;
        void choose();
        return;
      }
      const client = field(
        body,
        "GitHub App Client ID",
        clientId || c.client,
        "联调时填写公开 Client ID",
      );
      if (clientId) client.parentElement!.hidden = true;
      const code = body.createDiv();
      button(
        body,
        "使用 GitHub 登录",
        async () => {
          if (!once && !s.network) {
            show();
            return;
          }
          c.client = client.value.trim();
          if (!c.client)
            throw Error("尚未配置 GitHub App Client ID，可使用下方个人令牌");
          const gh = s.github(c, check);
          useToken.disabled = true;
          try {
            await gh.authorize((value) => {
              code.empty();
              code.createEl("strong", { text: value });
              link(
                code,
                "在 GitHub 输入设备码 ↗",
                "https://github.com/login/device",
              );
              button(code, "复制设备码", () =>
                window.navigator.clipboard.writeText(value),
              );
            });
            await choose();
          } catch (error) {
            if (!live) return;
            code.empty();
            code.createEl("small", {
              text: error instanceof Error ? error.message : "登录失败",
            });
            once = false;
            if (!s.network) button(code, "重试", show);
          } finally {
            if (!stored) {
              useToken.disabled = false;
            }
          }
        },
        true,
      );
      link(
        body,
        "为所选仓库安装或配置 GitHub App ↗",
        slug
          ? "https://github.com/apps/" +
              encodeURIComponent(slug) +
              "/installations/new"
          : "https://github.com/settings/installations",
      );
      const token = field(
        body,
        "或使用细粒度个人令牌",
        "",
        "仅保存在 Obsidian 密钥存储",
      );
      token.type = "password";
      link(
        body,
        "创建令牌 ↗",
        "https://github.com/settings/personal-access-tokens/new?name=Daily+Folio&contents=write",
      );
      body.createEl("small", {
        text: "选择 Only select repositories，指定笔记仓库并授予 Contents 读写权限。密钥存储可由其他插件访问，请仅使用可信插件。",
      });
      const useToken = button(body, "使用令牌", async () => {
        if (!once && !s.network) {
          show();
          return;
        }
        if (!token.value.trim()) throw Error("请输入令牌");
        c.client = "";
        s.credentials(c).write({ access_token: token.value.trim() });
        token.value = "";
        await choose();
      });
    };
    show();
  }
  private advanced() {
    const s = this.s,
      c = s.c;
    const m = this.modal("同步设置"),
      el = m.contentEl;
    if (s.mobile)
      new Setting(el).setName("允许移动网络同步").addToggle((t) =>
        t.setValue(c.mobileData).onChange((value) => {
          c.mobileData = value;
          s.persist();
          if (value) s.trigger("focus");
        }),
      );
    button(
      el,
      "重新连接 · " + (c.engine === "git" ? "系统 Git" : "GitHub API"),
      () => this.setup(),
    );
    const minutes = field(el, "自动拉取间隔（分钟）", String(c.minutes));
    const timeout = field(el, "网络超时（秒）", String(c.timeout));
    el.createEl("small", {
      text: syncHint,
    });
    const exclusions = el.createEl("details", { cls: "df-sync-exclusions" });
    exclusions.createEl("summary", { text: "排除规则" });
    const label = exclusions.createEl("label", {
      text: "每行一条，仅在本机生效",
    });
    const rules = label.createEl("textarea");
    rules.value = c.rules;
    exclusions.createEl("small", {
      text: "保留已有 .gitignore。删除默认排除项可能同步插件和设备配置。",
    });
    const logs = el.createEl("details");
    logs.createEl("summary", { text: "本机同步日志" });
    logs.createEl("pre", { text: s.log.join("\n") || "暂无记录" });
    button(
      el,
      "保存",
      () => {
        const n = Number(minutes.value),
          t = Number(timeout.value);
        if (![n, t].every((v) => Number.isInteger(v) && v > 0 && v <= 1440))
          throw Error("请输入 1 到 1440 之间的整数");
        m.close();
        s.configure(
          {
            ...c,
            minutes: n,
            timeout: t,
            rules: rules.value,
            binding: rules.value === c.rules ? c.binding : crypto.randomUUID(),
          },
          rules.value !== c.rules,
        );
        this.render?.();
      },
      true,
    );
    button(el, "断开连接", () => {
      const m = this.modal("断开此设备的连接？");
      m.contentEl.createEl("p", {
        text: "保留本地笔记和远端文件。重新绑定时需要再次确认差异。",
      });
      button(
        m.contentEl,
        "断开连接",
        () => {
          m.close();
          s.configure({
            ...c,
            binding: "",
            secret: "",
            url: undefined,
            remote: undefined,
          });
          this.render?.();
          if (c.secret) s.credentials(c).write({ access_token: "" });
        },
        true,
      );
    });
  }
  allowNetwork() {
    const m = this.modal("未确认 Wi-Fi");
    button(m.contentEl, "始终允许移动网络同步", () => {
      this.s.c.mobileData = true;
      this.s.persist();
      m.close();
      this.s.trigger("manual");
    });
    m.contentEl.createEl("p", {
      text: "本次同步可能使用移动流量，之后仍仅在 Wi-Fi 下自动同步。",
    });
    button(
      m.contentEl,
      "仅本次允许",
      () => {
        m.close();
        this.s.trigger("manual", true);
      },
      true,
    );
  }
  async resolveText(path: string) {
    const draft = await this.s.textConflict(path);
    const parsed = splitConflict(draft.text);
    const m = this.modal("解决冲突");
    m.modalEl.addClass("df-merge-modal");
    const el = m.contentEl;
    el.createEl("small", { text: path });
    const choices: Choice[] = [];
    const compare = el.createDiv({ cls: "df-merge-compare" });
    const result = el.createDiv({ cls: "df-merge-result" });
    const label = result.createEl("label", { text: "合并结果 · 可直接编辑" });
    const editor = label.createEl("textarea", {
      attr: { "aria-label": "合并结果", spellcheck: "false" },
    });
    const actions = result.createDiv({ cls: "df-merge-actions" });
    const showEditor = (text: string) => {
      compare.hidden = true;
      result.hidden = false;
      editor.value = text;
      editor.focus();
    };
    if (parsed) {
      result.hidden = true;
      const { blocks } = parsed;
      const info = compare.createEl("small");
      for (const [i, block] of blocks.entries()) {
        const section = compare.createEl("section");
        if (blocks.length > 1)
          section.createEl("strong", {
            text: "冲突 " + (i + 1) + " / " + blocks.length,
          });
        const grid = section.createDiv({ cls: "df-merge-grid" });
        const select = (choice: Choice) => {
          choices[i] = choice;
          for (const [key, b] of options)
            b.setAttribute("aria-pressed", String(choice === key));
          refresh();
        };
        const options = new Map<Choice, HTMLButtonElement>();
        for (const side of ["local", "remote"] as const) {
          const col = grid.createDiv();
          const name = side === "local" ? "本地" : "远端";
          col.createEl("strong", { text: name });
          col.createEl("pre", {
            text: block[side].length
              ? block[side].join("\n")
              : "（这段已删除）",
          });
          options.set(
            side,
            button(col, "保留" + name, () => select(side)),
          );
        }
        options.set(
          "both",
          button(section, "保留两边（本地在前）", () => select("both")),
        );
      }
      const footer = compare.createDiv({ cls: "df-merge-actions" });
      button(footer, "取消", () => m.close());
      const edit = button(
        footer,
        "编辑合并结果",
        () => showEditor(parsed.compose(choices)),
        true,
      );
      const refresh = () => {
        const left = blocks.length - choices.filter(Boolean).length;
        info.setText(
          left
            ? "还有 " + left + " 处需要选择。下一步可编辑全文。"
            : "已选完，请核对合并结果。",
        );
        edit.disabled = left > 0;
      };
      refresh();
      button(actions, "重新选择", () => {
        if (discard.hidden && editor.value !== parsed.compose(choices)) {
          discard.hidden = false;
          return;
        }
        discard.hidden = true;
        result.hidden = true;
        compare.hidden = false;
      });
      const discard = result.createEl("small", {
        text: "重新选择会放弃手动编辑。再次点击「重新选择」确认。",
      });
      discard.hidden = true;
      editor.oninput = () => {
        discard.hidden = true;
      };
    } else {
      showEditor(draft.text);
      label.createEl("small", { text: "请核对全文，清除所有冲突标记后保存。" });
    }
    button(actions, "取消", () => m.close());
    button(
      actions,
      this.s.policy.offline ||
        this.s.awaitingUser ||
        !this.s.network ||
        window.navigator.onLine === false ||
        this.s.state.conflicts.size > 1
        ? "保存到本地"
        : "保存并同步",
      async () => {
        await draft.save(editor.value);
        m.close();
      },
      true,
    );
  }
  panel() {
    const s = this.s;
    if (
      s.awaitingUser &&
      !s.risks.length &&
      !s.busy &&
      !s.policy.auth &&
      Date.now() >= s.policy.retryAt &&
      window.navigator.onLine !== false
    ) {
      s.trigger("manual");
      return;
    }
    if (this.draw && this.dialog) return;
    const m = this.modal("同步状态");
    const el = m.contentEl;
    const label = el.createEl("strong");
    button(el, s.c.repo + " · " + s.c.branch, () => this.setup(true));
    const message = el.createEl("small");
    el.createEl("small", {
      text: syncHint,
    });
    const paths = el.createDiv();
    const manual = this.manualButton(el, () => m.close());
    button(el, "同步设置", () => this.advanced());
    button(el, "收起", () => m.close());
    const automatic = button(el, "", () => s.toggleAutomatic());
    const pending = el.createEl("small");
    button(el, "本机备份", () => this.backupList());
    button(el, "查找历史草稿", () => this.lookupDraft());
    const cancel = button(el, "取消本次同步", () => this.cancel());
    this.draw = () => {
      automatic.setText(
        s.c.automatic && !s.policy.manual ? "暂停自动同步" : "开启自动同步",
      );
      pending.setText(s.pendingSummary);
      cancel.hidden = !s.busy;
      label.setText(s.showingProgress ? "同步进度" : s.displayLabel);
      const count = s.state.conflicts.size;
      message.setText(
        s.showingProgress
          ? s.progress
          : s.lastError ||
              (count
                ? count + " 个文件需要处理"
                : s.last
                  ? "上次同步 " + s.last
                  : ""),
      );
      this.updateManual(manual);
      paths.empty();
      const reviewPaths = new Set(s.risks.map((r) => r.path));
      for (const [p, reason] of s.waiting)
        if (!reviewPaths.has(p))
          paths.createEl("small", { text: p + " · " + reason });
      for (const r of s.risks) {
        paths.createEl("small", {
          text:
            r.path +
            " · " +
            r.reason +
            (s.waiting.has(r.path) ? " · " + s.waiting.get(r.path) : "") +
            " · 待审查" +
            (r.manualOnly
              ? "。已阻止本地写删，请从本机备份导出核对，手动处理后重新同步。"
              : ""),
        });
        if (r.original)
          button(paths, "已核对并保留当前文件状态", () =>
            s.acknowledgeOriginal(r),
          );
        else {
          const action = button(
            paths,
            (r.mergeable ? "选择版本或合并 · " : "选择版本 · ") + r.path,
            () => {
              if (s.showingProgress) return;
              this.selectedRisk = r.path;
              m.close();
              s.requestReview();
            },
          );
          action.disabled = s.showingProgress;
        }
      }
      for (const [p, item] of s.state.conflicts) {
        const row = paths.createDiv({ cls: "df-conflict-row" });
        if (item.kind === "markers")
          button(row, "解决冲突", () => this.resolveText(p), true);
        button(row, p, async () => {
          const file = s.app.vault.getFileByPath(p);
          if (file) {
            m.close();
            await s.app.workspace.getLeaf("tab").openFile(file);
          } else new Notice("请在文件管理器中检查 " + p);
        });
        if (item.kind !== "markers") {
          paths.createEl("small", {
            text: item.copy ? "远端副本 · " + item.copy : "另一端已删除此文件",
          });
          button(paths, item.copy ? "确认保留两份" : "保留修改", () =>
            s.resolve(p, false),
          );
          if (!item.copy)
            paths.createEl("small", {
              text: "本地删除已阻止。请备份后手动核对，保留修改可能重新上传。",
            });
        }
      }
    };
    this.draw();
  }
  private lookupDraft() {
    const m = this.modal("查找历史草稿"),
      el = m.contentEl,
      plugin = this.s.plugin;
    el.createEl("p", {
      text: "旧版未记录所有栏目名。按路径和改名前的栏目查询本库草稿，留空查正文。未找到不能证明没有其他草稿。",
    });
    el.createEl("p", {
      text: "重要：无法枚举未知栏目名下的历史草稿。未识别的草稿不会进入本机备份，也无法自动保护对应文件。旧键仍保留在本地存储，日后知道旧栏目名仍可在此找回；请勿删除旧键或旧草稿。若清空插件本地存储将无法恢复。",
    });
    const path = field(el, "库内路径", "", "daily/2026-12-29.md"),
      heading = field(el, "旧栏目名", "", "");
    const preview = el.createEl("textarea", {
      attr: { "aria-label": "旧草稿预览" },
    });
    preview.readOnly = true;
    button(el, "查询并保留草稿", () => {
      preview.value = "";
      preview.value =
        plugin.findLegacyDraft(path.value.trim(), heading.value) ??
        "未找到该键，请核对路径及旧栏目名";
    });
    el.createEl("p", {
      text: "请复制到库外。找到的草稿仍受保护，可恢复原栏目名后重开该栏目处理。",
    });
  }
  private async backupList() {
    const store = this.s.backups(),
      m = this.modal("本机备份");
    const el = m.contentEl;
    el.createEl("p", {
      text: "预览后下载到库外，原文件不变。未决备份保留，已解决备份在 30 天后清理。",
    });
    const filter = field(el, "按路径查找", "", "文件名");
    const items = el.createDiv();
    const rows = await store.listBackups();
    const show = () => {
      items.empty();
      for (const row of rows) {
        if (!row.path.includes(filter.value)) continue;
        const group = items.createEl("details");
        group.createEl("summary", {
          text: [
            row.path,
            row.time ? new Date(row.time).toLocaleString() : "日期未知",
            row.source,
            row.resolved ? "已解决" : "保留",
          ].join(" · "),
        });
        group.createEl("small", { text: row.version });
        button(group, "预览和导出", async () => {
          const bytes = await store.restore(row.key);
          const view = group.createEl("textarea", {
            attr: { "aria-label": "备份内容" },
          });
          view.readOnly = true;
          try {
            view.value = new TextDecoder("utf-8", { fatal: true }).decode(
              bytes,
            );
          } catch {
            view.value = "二进制备份，请下载核对";
          }
          const link = group.createEl("a", { text: "下载副本，请保存到库外" });
          const url = URL.createObjectURL(
            new Blob([bytes], { type: "application/octet-stream" }),
          );
          link.href = url;
          link.download =
            "backup-" + row.time + "-" + row.path.split("/").pop();
          const close = m.onClose.bind(m);
          m.onClose = () => {
            URL.revokeObjectURL(url);
            close();
          };
        });
      }
      if (!items.childElementCount)
        items.createEl("small", { text: "没有匹配的备份" });
    };
    filter.oninput = show;
    show();
  }
  reviewRisks(rows: Risk[]) {
    const m = this.modal("选择要保留的版本"),
      el = m.contentEl;
    el.createEl("p", {
      text: "已备份双方版本。关闭后保留待审，稍后可在同步状态中导出备份。",
    });
    const options = new Map<string, HTMLSelectElement>();
    for (const r of rows) {
      const row = el.createEl("label", { text: r.path + " · " + r.reason });
      const select = row.createEl("select", { attr: { "aria-label": r.path } });
      select.createEl("option", { text: "请选择", value: "" });
      select.createEl("option", {
        text: r.local
          ? (r.remote ? "保留本地并覆盖远端 " : "保留本地并重新上传 ") +
            r.local.slice(0, 8)
          : "删除远端文件",
        value: "local",
      });
      if (r.manualOnly)
        row.createEl("small", {
          text: "本地删除或非原子覆盖已阻止，仅可保留本地；关闭可保留待审。",
        });
      else
        select.createEl("option", {
          text: r.remote ? "保留远端 " + r.remote.slice(0, 8) : "保留远端删除",
          value: "remote",
        });
      if (r.mergeable)
        select.createEl("option", {
          text: "合并（冲突段先本地后远端）",
          value: "both",
        });
      options.set(r.path, select);
    }
    if (this.selectedRisk) options.get(this.selectedRisk)?.focus();
    this.selectedRisk = undefined;
    const onlyLocal = rows.length > 0 && rows.every((r) => r.manualOnly);
    return new Promise<Map<string, "local" | "remote" | "both">>(
      (resolve, reject) => {
        const close = m.onClose.bind(m);
        m.onClose = () => {
          close();
          reject(new Paused("等待确认"));
        };
        let armed = false;
        const confirm = button(el, "核对选择", () => {
          const answers = new Map<string, "local" | "remote" | "both">();
          for (const [p, select] of options) {
            if (
              select.value !== "local" &&
              select.value !== "remote" &&
              select.value !== "both"
            )
              throw Error("请选择版本 · " + p);
            answers.set(p, select.value);
          }
          if (!armed) {
            armed = true;
            for (const select of options.values()) select.disabled = true;
            confirm.setText(
              onlyLocal ? "确认保留本地版本" : "确认执行所选覆盖与删除",
            );
            return;
          }
          resolve(answers);
          m.close();
        });
      },
    );
  }
  private reviewControls(
    el: HTMLElement,
    report: Report,
    first: boolean,
    submit: (strategy: Strategy) => void,
  ) {
    const summary = el.createEl("details", { cls: "df-sync-summary" });
    summary.createEl("summary", {
      text: [
        ...(report.equal.length
          ? ["已跳过相同文件 " + report.equal.length]
          : []),
        "本地变更 " + report.local.length,
        "远端变更 " + report.remote.length,
        "双方不同 " + report.both.length,
        ...(report.removed.length ? ["涉及删除 " + report.removed.length] : []),
      ].join(" · "),
    });
    for (const [key, label] of [
      ["equal", "相同"],
      ["local", "本地变更"],
      ["remote", "远端变更"],
      ["both", "双方不同"],
      ["removed", "涉及删除"],
      ["excluded", "已排除"],
    ] as const) {
      if (!report[key].length) continue;
      const list = summary.createEl("details");
      list.createEl("summary", { text: label + " · " + report[key].length });
      list.ontoggle = () => {
        if (list.open && !list.querySelector("pre"))
          list.createEl("pre", { text: report[key].join("\n") });
      };
    }
    const select = el
      .createEl("label", { text: "同步方式" })
      .createEl("select", {
        attr: { "aria-label": "同步策略" },
      });
    select.createEl("option", { value: "merge", text: "合并，保留双方修改" });
    if (first) {
      select.createEl("option", {
        value: "local",
        text: "以本地为准，删除远端独有文件",
      });
      select.createEl("option", {
        value: "remote",
        text: "以远端为准，本地独有文件需手动核对",
      });
    }
    const confirm = button(
      el,
      "确认同步",
      () => {
        if (select.value !== "merge" && !select.disabled) {
          select.disabled = true;
          confirm.setText("已核对覆盖与删除范围，继续");
          return;
        }
        submit(select.value as Strategy);
      },
      true,
    );
  }
  confirm(report: Report, first: boolean, changed = false) {
    const m = this.modal(first ? "首次同步确认" : "确认批量变更"),
      el = m.contentEl;
    el.createEl("p", { text: this.s.c.repo + " · " + this.s.c.branch });
    if (changed)
      el.createEl("small", { text: "文件在预览后发生变化，请重新核对。" });
    return new Promise<Strategy>((resolve, reject) => {
      const close = m.onClose.bind(m);
      m.onClose = () => {
        close.call(m);
        reject(new Paused("等待确认"));
      };
      this.reviewControls(el, report, first, (strategy) => {
        resolve(strategy);
        m.close();
      });
    });
  }
}
