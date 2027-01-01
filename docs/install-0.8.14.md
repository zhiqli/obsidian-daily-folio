# 拾日 0.8.14 候选版安装与恢复

本轮通用候选包为 `daily-folio-0.8.14-<提交短号>.zip`，桌面和移动端通用。请使用本轮交付目录中对应的同名 `.sha256` 校验文件，命令中的 `<提交短号>` 替换成实际短号。

在 Obsidian 1.8.7 或更新版本的独立临时库测试。只用样例文件，不填真实凭据，不连接真实仓库。

1. 在所有设备复制尚未落盘的文字到库外。旧版如在同步，点云图标 →「取消本次同步」，再到「设置 → Daily Folio → 启用 GitHub 同步」关闭。先备份测试库和旧插件目录。
2. 校验 `daily-folio-0.8.14-<提交短号>.zip` 的 SHA-256：在压缩包同目录运行 `shasum -a 256 -c daily-folio-0.8.14-<提交短号>.zip.sha256`（macOS/Linux），或运行 `shasum -a 256 daily-folio-0.8.14-<提交短号>.zip`（macOS/Linux）或 `certutil -hashfile daily-folio-0.8.14-<提交短号>.zip SHA256`（Windows），再与随附 `.sha256` 中的值比对。校验通过后再解压，将单层 `daily-folio` 放到临时库的 `.obsidian/plugins/`。自定义配置目录按实际替换。目录内应只有 `main.js`、`styles.css`、`manifest.json`。
3. 重启临时库，确认「第三方插件」中版本为 0.8.14。新装自动同步关闭。已有连接请先确认云图标内显示的开关状态。点击「暂停自动同步」会保留本地写作和保存能力。各设备分别设置，正在执行的系统操作可能已经写入。
4. 自动同步会等待最近修改满 5 分钟；手动点「立即同步」会忽略冷却，立即同步所有可安全处理的本地改动和待应用远端变更，并清理已完成文件的冷却记录。仍在编辑、未保存、输入法组词或有已索引草稿的文件会跳过，并在同步状态和等待列表中显示原因，不会推进基线或显示为已同步。请先保存并关闭编辑器，或导出草稿后再试。
5. 若出现「尚未保存，请先复制或导出」，保持编辑器打开，复制正文或点下载图标「导出草稿」保存到库外。存储失败时内存副本可能随关闭应用丢失。原生 Markdown 编辑器的未保存文字需直接复制。
6. 「同步状态 → 本机备份」输入路径，展开时间和来源对应的记录，点「预览和导出」。将副本下载到库外，核对摘要、内容和换行后，先另存新文件再人工合并。删除记录只说明该侧不存在。部分手机 WebView 可能拦截下载，文本可选中复制。更换绑定、变更排除规则、断开或清理设备数据前先导出。未识别的历史草稿不会进入本机备份。
7. 如需找回历史草稿，点「同步状态 → 查找历史草稿」，输入库内相对路径和旧栏目名（留空查正文），点「查询并保留草稿」后把正文复制到库外。若宿主不支持安全写入或删除，请先从本机备份核对双方版本，手动处理后重新同步。
8. 回退时关闭同步和插件，退出应用，恢复旧插件目录及测试库快照。回退插件不会回滚已写入的文件。回退后请复查同步设置及备份可用性。

**自动合并与本地优先**　有可信共同版本时，单侧修改和删除按变更方向同步。文本用逐行三方合并（diff3）处理不同位置的改动，独立追加的完整段落按本地、远端顺序合并。重叠修改、删除与修改冲突、二进制双改或方向不明时，先把双方版本或删除记录存到本机并读回校验，再采用本地状态。**本地删除也可能删除远端文件**。备份失败就停止覆盖。不会写入新冲突标记或要求逐项选择版本。

没有可信共同版本时，拾日逐行比较。若一版完整包含另一版，且能核实本地修改时间和当前快照下该路径的提交时间，则采用较新的版本，即使它更短。每轮最多查询 10 条路径。若同秒、缺失、时间异常、历史不可用或可能是同步自己写入的时间，则备份后保留本地。标题相同且不重复的日记若双方分别填写不同的空栏目，可合并互补内容。没有共同祖先和方向证据时，追加与删行可以产生完全相同的两个快照，无法保证同时还原双方的删除意图。互补空栏目也可能源于清空，复制文件、时钟偏差和历史改写都可能影响判断。

已知限制：手动清除 IndexedDB 原件索引可能让隐藏目录中的晚写无法被发现。原件长期占用空间，每轮开始和结束都要读取。若所有保护记录都写入失败，重启后可能按旧基线处理撤回，即使有覆盖备份也请先离线核对。

已确认的连接开启自动同步后，拾日会在工作区布局就绪、读完本机同步记录后启动检查，无需点击或等待定时器。即使设备丢失了 IndexedDB 基线，只要全部差异都属于原绑定的可合并 Markdown 恢复记录、两侧文件仍在且未超出批量限额，就会重新读取文件并自动处理。旧队列数量不一致、历史中断或哈希变化不会单独触发选择框。新增范围、首次连接和批量变更仍需核对。当前会话中断、扫描保护和未确认的同步写入仍限制时间判断。

升级后重新扫描旧队列和中断记录。已成功同步的路径会清理旧记录。暂停或失败请查看云图标里的原因。点「同步状态 → 本机备份」，按路径、时间、来源和 Git 文件哈希找到「恢复前远端」或「本地优先前远端」，下载到库外再核对恢复。删除记录仅说明文件当时不存在。已解决的备份超过 30 天后可能被清理，重要内容请另行保存。

旧版已经写入文件的冲突标记仍可通过「解决同步冲突」处理。保留原件有晚写时须先导出核对。若本机所有保护记录都丢失，无法可靠识别上次未完成的写入或撤回。

自动同步保留五分钟冷却和聚焦、显隐、联网通知节流。手动同步跳过冷却，可上传已打开且所有编辑器均与磁盘一致的单侧本地修改。打开的文件不会被远端覆盖。输入、未保存、组词、保存中和已索引草稿会按文件延后，后续自动检查重试。首次连接、超过 100 个差异路径或超过 10 项删除仍需确认范围。

覆盖和删除前会核验备份。现有 Markdown 使用原生 Vault.process。删除本地文件或替换附件时，旧文件先移到库内受排除保护的 .daily-folio-sync 目录并复核内容，再完成操作。拾日记录原路径和移动位置，长期保留原件，以便其他进程继续写入。每次同步前后会核对原件。若原件有新写入，请按「同步状态」提示从「本机备份」导出新稿，核对后再点「已核对并保留当前文件状态」。该操作不会把新稿写回原路径。请保留目录和本机数据，留意磁盘占用与检查耗时。宿主不支持安全操作时会停止相应写入。

仅在模拟宿主、模拟网络、临时 IndexedDB 和本地样例 Git 仓库中验证。另用独立 Node 子进程在临时文件系统中验证了原文件描述符晚写。未验证真实 Obsidian、移动设备、系统输入法和在线 GitHub。

## 独立测试库复验

1. 在备份好的测试库中保留旧绑定和队列，使用可丢弃的本地 Git 上游。确认插件为 0.8.14，关闭测试笔记，确认最近编辑已满五分钟、自动同步已开启且未离线。完整退出后重启，保持原绑定和本机记录。恢复检查的日志应出现「启动复核」或「启动复核暂停」。如仍只有旧日志，请核对实际加载的 main.js 与候选包的 SHA-256、当前库配置目录、网络和自动同步设置。不要清空本机存储。另做一轮手动「立即同步」。
2. 用合成日记测试旧记录。远端 287 字节、文件提交时间 18:20:13，本地追加至 999 字节、修改时间 20:52:20（同日 UTC+8）。检查远端变成 999 字节。重新启动后云图标、设置摘要与状态栏均应显示「已同步」，状态面板显示待同步 0 项，无转圈或逐项弹窗。
3. 从已同步状态在远端删除尾段，核对短版同步到本地。分别改动不同段落再同步，核对两处都保留。再制造同一行改动和附件双改，确认本地版本生效且能从「本机备份」导出与原远端完全相同的副本。
4. 保持测试文件有未保存输入时检查暂停原因，核对其他安全文件仍能完成。仅在模拟环境注入备份及上传故障，验证失败时未覆盖远端、旧记录可重试，恢复后同步归零。

## English

Use the desktop and mobile candidate `daily-folio-0.8.14-<commit>.zip` and its matching `.sha256` file from the same delivery directory. Substitute the short commit ID for `<commit>` in the commands.

Use a disposable vault with Obsidian 1.8.7 or later, sample notes and no live credentials or remote.

1. Copy pending text outside the vault, cancel any current run and disable GitHub sync on every device before replacing the old plugin. Back up the vault and plugin directory.
2. Verify the SHA-256 of `daily-folio-0.8.14-<commit>.zip`: run `shasum -a 256 -c daily-folio-0.8.14-<commit>.zip.sha256` (macOS/Linux), or compute `shasum -a 256 daily-folio-0.8.14-<commit>.zip` / `certutil -hashfile daily-folio-0.8.14-<commit>.zip SHA256` (Windows) and compare it with the sidecar `.sha256` file. Only after verification, extract one `daily-folio` directory containing only `main.js`, `styles.css` and `manifest.json` into the test vault’s `.obsidian/plugins/` or equivalent configuration directory. Restart and check version 0.8.14. Review the automatic setting on each device.
3. Automatic sync waits five minutes after the last local change in both directions. Manual 立即同步 ignores that cooldown and immediately syncs all safely processable local changes and pending remote changes, then clears completed cooldown records. Files with ongoing edits, unsaved, composing with an IME or backed by an indexed draft are skipped with the reason shown in sync status and the waiting list; their baseline does not advance and they are never reported as synced. Save and close the editor or export drafts first.
4. If draft storage fails, keep the editor open. Copy the text or use the download icon to export the draft outside the vault. In-memory text may disappear on exit. Copy unsaved native Markdown text directly.
5. Open 同步状态 → 本机备份, filter by path, expand an entry and choose 预览和导出. Download outside the vault and compare the copy before merging manually. A deletion record documents absence. If mobile downloads are unavailable, copy the preview text. Export before changing exclusions or connections. Unrecognized legacy drafts are not included in local backups.
6. To recover a draft, open 同步状态 → 查找历史草稿 and enter the vault-relative path and previous heading (blank for body). Copy the preview outside the vault. For unsupported local operations, export both sides, reconcile manually and run sync again.
7. To roll back, disable sync and the plugin, quit and restore both backups. Replacing the plugin cannot undo writes. Recheck sync preferences and backup availability after rollback.

**Automatic merges and local priority.** With a trusted ancestor, one-sided edits and deletions follow the changed side. Text uses line-based diff3 for disjoint changes and combines independent whole-paragraph appends in local then remote order. For overlapping edits, delete/edit collisions, competing binary changes or unknown direction, sync saves and verifies both snapshots or deletion records before applying the local state. **A local deletion can delete the remote file.** Failed backups prevent overwrites. Sync creates no new conflict markers or per-file choice dialogs.

Without a trusted ancestor, sync compares full lines. If one version contains the other, a verified local modification time and the file commit time at the scanned revision can identify the newer version, including a shorter one. Each scan checks up to ten paths. Equal seconds, missing or invalid times, unavailable history and suspected sync-generated timestamps fall back to backed-up local priority. Journals with identical unique headings can combine complementary entries in separate empty sections. Without a base or direction evidence, an append and a deletion can yield identical snapshots. Both deletion intentions cannot be guaranteed. Cleared sections, copied files, clock skew and rewritten history may affect the result.

Deleting the IndexedDB original index can hide late writes to retained files. Originals consume disk space indefinitely and are read before and after each run. If all protection writes fail, restarting can apply a stale baseline to a revert. Check both versions offline even when an overwrite backup exists.

A confirmed automatic connection checks after layout readiness and local state loading. If IndexedDB lost its baseline, automatic recovery requires all differences to be within the binding’s existing mergeable Markdown recovery records, with files present on both sides and within bulk limits. Stale flags and queue counts alone do not prevent this scan. An expanded scope or new connection still requires confirmation. Active interruption guards and pending writes limit time-based decisions.

The next scan rechecks legacy queues and interruption records. Successful paths retire old entries. Check the cloud panel for holds or errors. In 同步状态 → 本机备份, locate 恢复前远端 or 本地优先前远端 by path, date, source and Git blob ID, then export outside the vault before recovery. Deletion records describe an absent file. Resolved backups may be pruned after 30 days. Keep independent copies.

Use 解决同步冲突 for existing legacy markers. Export late writes to retained originals for inspection. Loss of all device protection records can hide incomplete writes or reverts.

Automatic sync keeps the five-minute cooldown and groups repeated lifecycle events. Manual sync bypasses the cooldown and can upload a local-only change in an open note if every editor matches disk. Incoming writes wait for open files. Typing, unsaved edits, IME composition, pending saves and indexed drafts defer affected paths until another check. First sync, more than 100 changed paths or more than 10 deletions require scope confirmation.

Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked.

Validation used simulated hosts, mock networking, temporary IndexedDB and local sample Git repositories. A separate Node process exercised late writes through an open descriptor in a temporary directory. Live Obsidian, mobile devices, system IMEs and online GitHub remain unverified.

### Verification in a disposable vault

Preserve the old binding and queue in a backed-up test vault with a disposable local Git upstream. Verify version 0.8.14. Close the note and wait five minutes for automatic sync, then repeat manually. A 999-byte local append at 20:52:20 should replace the 287-byte revision committed at 18:20:13 on the same day (UTC+8). Restart and check the cloud, settings and status bar for idle sync and zero pending items. Test a remote truncation and disjoint edits. For overlapping edits and binary collisions, verify the local result and export the exact remote bytes. Confirm unsaved drafts hold only affected files. Use the simulator to inject backup and upload failures and verify safe retries.
