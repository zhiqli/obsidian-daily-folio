# 拾日 0.8.11 最终候选版安装与恢复

自动同步会合并短时间内的聚焦、显隐和联网通知，启动检查后 30 秒内的重复通知通常不会再触发检查。无效的定时间隔回到 5 分钟。排除规则命中的文件不会触发同步。同步写入后，拾日会核对磁盘内容和后续编辑事件，只清除已确认的重复通知。真正的新改动会保留，扫描完成前显示「数量待核实」。

手动「立即同步」可上传仍然打开的 Markdown 或拾日笔记，前提是只有本地发生变化，所有编辑器的已保存内容都与磁盘一致。提交前会重读文件并核对编辑状态。输入、组词、未保存、正在保存、有草稿或无法核实时会跳过并显示原因。自动同步仍跳过打开的文件。遇到远端修改、删除或覆盖，请先保存并关闭相关编辑器，再同步核对。

每次启用同步时，拾日会按当前绑定预先记录会话状态。若扫描保护记录和备用记录均无法写入，拾日会暂停同步。请保留双方独立副本，恢复存储后点「立即同步」逐项核对。异常退出也可能触发审查。会话启动或双重扫描保护写入失败时，拾日会分别尝试在本机设置和独立数据库事务中记录需要核对的绑定。任一恢复记录存在时，即使上次正常关闭的标记仍在，重启后也需手动核对差异。每次重新启动同步后，旧基线上的单侧差异可能来自离线修改，也可能来自另一侧撤回。即使上次正常关闭、首次升级或保护记录丢失，拾日也会先备份双方版本，等你点「立即同步」逐项选择。取消或重启会保留待审状态。已打开且已保存的本地改动可选保留本地，如需用远端覆盖请先关闭文件。本次会话已核实一致的文件再修改时沿用正常同步规则。启动检查和手动同步会重新读取范围内的文件内容，大库耗时可能增加。定时检查仍可复用缓存。存储异常时请先离线备份双方，勿清空本机数据。

令牌刷新后，拾日会重新核对远端分支、磁盘内容和编辑状态。若版本变化，本轮停止提交，请重新同步并核对差异。空白标签页和延迟加载的占位视图不再让全库等待，打开或正在加载的编辑器只保护对应笔记，已识别草稿仍受保护。热重载后，旧版拾日加载中的笔记只有数字请求编号。加载结束前，旧会话编辑记录中的其他笔记也可能暂缓同步。无法确认路径时，同步会暂停，请等加载结束后重试。扫描前显示「数量待核实」，旧队列中的路径会保留到重新核对。完整扫描后取消审查，待同步数量按路径去重，保留未决风险和扫描期间的新改动。

本轮通用候选包为 `daily-folio-0.8.11-<提交短号>.zip`，桌面和移动端通用。请使用本轮交付目录中对应的同名 `.sha256` 校验文件，命令中的 `<提交短号>` 替换成实际短号。

在 Obsidian 1.8.7 或更新版本的独立临时库测试。只用样例文件，不填真实凭据，不连接真实仓库。

1. 在所有设备复制尚未落盘的文字到库外。旧版如在同步，点云图标 →「取消本次同步」，再到「设置 → Daily Folio → 启用 GitHub 同步」关闭。先备份测试库和旧插件目录。
2. 校验 `daily-folio-0.8.11-<提交短号>.zip` 的 SHA-256：在压缩包同目录运行 `shasum -a 256 -c daily-folio-0.8.11-<提交短号>.zip.sha256`（macOS/Linux），或运行 `shasum -a 256 daily-folio-0.8.11-<提交短号>.zip`（macOS/Linux）或 `certutil -hashfile daily-folio-0.8.11-<提交短号>.zip SHA256`（Windows），再与随附 `.sha256` 中的值比对。校验通过后再解压，将单层 `daily-folio` 放到临时库的 `.obsidian/plugins/`。自定义配置目录按实际替换。目录内应只有 `main.js`、`styles.css`、`manifest.json`。
3. 重启临时库，确认「第三方插件」中版本为 0.8.11。新装自动同步关闭。已有连接请先确认云图标内显示的开关状态。点击「暂停自动同步」会保留本地写作和保存能力。各设备分别设置，正在执行的系统操作可能已经写入。
4. 自动同步会等待最近修改满 5 分钟；手动点「立即同步」会忽略冷却，立即同步所有可安全处理的本地改动和待应用远端变更，并清理已完成文件的冷却记录。仍在编辑、未保存、输入法组词或有已索引草稿的文件会跳过，并在同步状态和等待列表中显示原因，不会推进基线或显示为已同步。请先保存并关闭编辑器，或导出草稿后再试。
5. 若出现「尚未保存，请先复制或导出」，保持编辑器打开，复制正文或点下载图标「导出草稿」保存到库外。存储失败时内存副本可能随关闭应用丢失。原生 Markdown 编辑器的未保存文字需直接复制。
6. 「同步状态 → 本机备份」输入路径，展开时间和来源对应的记录，点「预览和导出」。将副本下载到库外，核对摘要、内容和换行后，先另存新文件再人工合并。删除记录只说明该侧不存在。部分手机 WebView 可能拦截下载，文本可选中复制。更换绑定、变更排除规则、断开或清理设备数据前先导出。未识别的历史草稿不会进入本机备份。
7. 如需找回历史草稿，点「同步状态 → 查找历史草稿」，输入库内相对路径和旧栏目名（留空查正文），点「查询并保留草稿」后把正文复制到库外。若远端已删或本地无法原子覆盖，请先从本机备份核对双方版本，手动处理后重新同步。
8. 回退时关闭同步和插件，退出应用，恢复旧插件目录及测试库快照。回退插件不会回滚已写入的文件。回退后请复查同步设置及备份可用性。

## 已知限制

- 自动同步在最近修改后双向等待五分钟，每次保存重新计时；手动同步忽略该冷却，但正在输入、未保存、输入法组词和已识别草稿仍会跳过并提示原因。修改时间异常、编辑状态变化、非原子宿主或无法安全覆盖的现有附件仍会阻止写入并转待审。首次同步、超过 10 项删除或超过 100 条差异路径、双方修改和同名新建仍需确认或审查；单次移动流量授权只适用于当前任务。
- 升级后沿用本机同步设置。下次扫描按实际差异和等待原因重算数量，仍需审查的操作会保留。插件无法枚举未知旧栏目名下的草稿。未识别的草稿不会进入本机备份，也无法自动保护对应文件。旧键和正文保留在本机，请勿清空本地存储。可在「同步状态 → 查找历史草稿」按路径和旧栏目名查询，查到后会加入保护索引。
- 非原子宿主或现有附件：非原子宿主（无法确认原生 `Vault.process` 契约）或现有附件的单侧远端更新、其他无法保证安全覆盖的情况都会转待审，审查原因显示「远端更新无法安全覆盖」等实际原因，且只允许保留本地或导出备份后手动合并，不会在本地覆盖或删除。
- 本地删除：同步不再调用系统回收站删除本地文件。本地删除或需要删除本地文件的远端选择会被阻止并转待审；删除期间的新稿会保留在磁盘并保持待审，不推进基线，也不误报已同步。回收站可恢复性不再适用于同步删除。
- 未验证范围：真实 Obsidian 桌面/移动宿主、系统输入法、原生撤销栈、移动文件选择器与 WebView 下载、系统回收站、跨进程多窗口、真实 GitHub 仓库与网络、真实 30 天清理定时精度均未在真机验证。实现依赖原生 `Vault.prototype.process` 的原子性契约；若宿主违反该契约，插件无法检测回调返回后、提交前的插入写入。完整恢复仍依赖库外独立备份。

## English

Automatic sync coalesces focus, visibility and reconnect notifications. A check normally suppresses repeated notifications for 30 seconds. Invalid timer intervals reset to five minutes. Excluded files do not trigger sync. After writing a file, Daily Folio checks its contents and subsequent edits before clearing duplicate notifications. New edits stay queued. The count remains unverified until scanning completes.

Manual sync can upload an open Markdown or Daily Folio note when only the local file changed and every editor matches the saved file. Sync reads the file again and checks all editors before publishing. Typing, IME composition, unsaved text, pending saves, drafts and unverifiable states defer the upload with a reason. Automatic sync still skips open notes. Save and close affected editors before reviewing incoming changes, deletions or overwrites.

Daily Folio records the session for each connection before scanning. If both scan guards fail, sync pauses. Keep independent copies of both versions, restore storage and use 立即同步 to review differences. An unclean shutdown may also require review. If session activation or both scan guards fail, Daily Folio tries to record the affected connection in local settings and a separate database transaction. Either recovery record requires manual review of differences on restart, even if an earlier clean shutdown is still recorded. After each restart, a one-sided difference against an inherited baseline could be an offline edit or a revert on the other side. Even after a clean shutdown, an upgrade or loss of recovery records, Daily Folio backs up both versions and waits for you to choose in 立即同步. Cancelling or restarting keeps unresolved differences under review. You can keep a saved local edit while its file is open. Close it before choosing the remote version. Files verified equal in this session resume normal sync when edited. Startup and manual checks reread included files, which may take longer in large vaults. Periodic checks can reuse cached results. If storage fails, back up both sides offline and keep local data intact.

After a token refresh, Daily Folio checks the remote branch, disk contents and editor state again. If a version changed, sync stops before publishing. Sync again to review the latest differences. Empty tabs and deferred views no longer block the vault. Open and opening editors protect their own notes, and recognized drafts remain protected. After a hot reload, older editors identify pending loads only by request number. Other notes edited in that session may also wait until loading finishes. If the target cannot be identified, sync pauses. Retry after loading finishes. Until a scan verifies the count, sync shows 数量待核实 (count pending verification) and keeps queued paths for comparison. Cancelling review after a complete scan counts each pending path once and preserves unresolved risks and new changes.

Use the desktop and mobile candidate `daily-folio-0.8.11-<commit>.zip` and its matching `.sha256` file from the same delivery directory. Substitute the short commit ID for `<commit>` in the commands.

Use a disposable vault with Obsidian 1.8.7 or later, sample notes and no live credentials or remote.

1. Copy pending text outside the vault, cancel any current run and disable GitHub sync on every device before replacing the old plugin. Back up the vault and plugin directory.
2. Verify the SHA-256 of `daily-folio-0.8.11-<commit>.zip`: run `shasum -a 256 -c daily-folio-0.8.11-<commit>.zip.sha256` (macOS/Linux), or compute `shasum -a 256 daily-folio-0.8.11-<commit>.zip` / `certutil -hashfile daily-folio-0.8.11-<commit>.zip SHA256` (Windows) and compare it with the sidecar `.sha256` file. Only after verification, extract one `daily-folio` directory containing only `main.js`, `styles.css` and `manifest.json` into the test vault’s `.obsidian/plugins/` or equivalent configuration directory. Restart and check version 0.8.11. Review the automatic setting on each device.
3. Automatic sync waits five minutes after the last local change in both directions. Manual 立即同步 ignores that cooldown and immediately syncs all safely processable local changes and pending remote changes, then clears completed cooldown records. Files with ongoing edits, unsaved, composing with an IME or backed by an indexed draft are skipped with the reason shown in sync status and the waiting list; their baseline does not advance and they are never reported as synced. Save and close the editor or export drafts first.
4. If draft storage fails, keep the editor open. Copy the text or use the download icon to export the draft outside the vault. In-memory text may disappear on exit. Copy unsaved native Markdown text directly.
5. Open 同步状态 → 本机备份, filter by path, expand an entry and choose 预览和导出. Download outside the vault and compare the copy before merging manually. A deletion record documents absence. If mobile downloads are unavailable, copy the preview text. Export before changing exclusions or connections. Unrecognized legacy drafts are not included in local backups.
6. To recover a draft, open 同步状态 → 查找历史草稿 and enter the vault-relative path and previous heading (blank for body). Copy the preview outside the vault. For remote deletions or unsupported replacements, export both sides, reconcile manually and run sync again.
7. To roll back, disable sync and the plugin, quit and restore both backups. Replacing the plugin cannot undo writes. Recheck sync preferences and backup availability after rollback.

## Known limitations

- Automatic sync waits five minutes after the last local change in both directions, resetting on each save. Manual sync ignores that cooldown, but active input, unsaved text, IME composition and recognized drafts are still skipped with a reason. Abnormal timestamps, changed edit state, non-atomic hosts or existing attachments that cannot be safely replaced still block writes and become pending review. First sync, more than 10 deletions, more than 100 changed paths, concurrent edits and same-name creations still require confirmation or review. One-time cellular approval applies only to the current task.
- Upgrades keep your sync preferences. The next scan recounts changes and deferred files while preserving pending reviews. The host cannot list drafts under unknown former headings. Unrecognized drafts are missing from local backups and cannot protect their files automatically. Keys and text stay on this device. Avoid clearing local storage. Optionally use 同步状态 → 查找历史草稿 with the path and previous heading to find and index a draft for protection.
- Non-atomic hosts or existing attachments: a one-sided remote update on a non-atomic host (where the native `Vault.process` contract cannot be verified), an existing attachment, or any replacement that cannot be proven safe becomes pending review. The reason reports the actual cause, such as 远端更新无法安全覆盖, and only keeping the local version or exporting both sides for manual reconciliation is offered; local files are not overwritten or deleted.
- Local deletions: sync no longer calls the system trash to delete local files. Local deletion and remote choices that would delete a local file are blocked and become pending review. New text saved while a review is open stays on disk and pending, without advancing the baseline or reporting a false sync. Trash recoverability no longer applies to sync deletions.
- Untested scope: live Obsidian desktop/mobile hosts, system input methods, native undo stacks, mobile file pickers and WebView downloads, system trash, cross-process multi-window use, live GitHub repositories and network, and real 30-day timer precision remain unverified. The implementation relies on the native `Vault.prototype.process` atomicity contract; if a host violates it, the plugin cannot detect writes inserted after the transform returns and before commit. Keep independent backups outside the vault.
