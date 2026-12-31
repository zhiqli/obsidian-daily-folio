# Daily Folio 0.8.11 · 最终本地候选版

自动同步会合并短时间内的聚焦、显隐和联网通知，启动检查后 30 秒内的重复通知通常不会再触发检查。无效的定时间隔回到 5 分钟。排除规则命中的文件不会触发同步。同步写入后，拾日会核对磁盘内容和后续编辑事件，只清除已确认的重复通知。真正的新改动会保留，扫描完成前显示「数量待核实」。

手动「立即同步」可上传仍然打开的 Markdown 或拾日笔记，前提是只有本地发生变化，所有编辑器的已保存内容都与磁盘一致。提交前会重读文件并核对编辑状态。输入、组词、未保存、正在保存、有草稿或无法核实时会跳过并显示原因。自动同步仍跳过打开的文件。遇到远端修改、删除或覆盖，请先保存并关闭相关编辑器，再同步核对。

打开的笔记与磁盘、远端一致时，同步会核验并保存共同版本，后续单端撤回会按主动修改处理。磁盘一致但仍有未保存编辑时，状态会说明编辑内容尚未同步。若核验、审查或保存中断，后续差异可能需要逐项核对。请保留本机存储和备份。

每次启用同步时，拾日会按当前绑定预先记录会话状态。若扫描保护记录和备用记录均无法写入，拾日会暂停同步。请保留双方独立副本，恢复存储后点「立即同步」逐项核对。异常退出也可能触发审查。会话启动或双重扫描保护写入失败时，拾日会分别尝试在本机设置和独立数据库事务中记录需要核对的绑定。任一恢复记录存在时，即使上次正常关闭的标记仍在，重启后也需手动核对差异。正常关闭和首次升级不会因此要求逐项确认。已启用保护的绑定若丢失会话标记，重启后也会要求核对。旧版从未记录过的会话、所有记录被清空或存储故障前未能留下任何证据的操作，无法从两份文件推断撤回方向。此时请先离线核对，勿清除本机数据。

令牌刷新后，拾日会重新核对远端分支、磁盘内容和编辑状态。若版本变化，本轮停止提交，请重新同步并核对差异。空白标签页和延迟加载的占位视图不再让全库等待，打开或正在加载的编辑器只保护对应笔记，已识别草稿仍受保护。热重载后，旧版拾日加载中的笔记只有数字请求编号。加载结束前，旧会话编辑记录中的其他笔记也可能暂缓同步。无法确认路径时，同步会暂停，请等加载结束后重试。扫描前显示「数量待核实」，旧队列中的路径会保留到重新核对。完整扫描后取消审查，待同步数量按路径去重，保留未决风险和扫描期间的新改动。

[安装与恢复 / Installation and recovery](install-0.8.11.md)

本轮通用候选包为 `daily-folio-0.8.11-<提交短号>.zip`，桌面和移动端通用。请使用本轮交付目录中对应的同名 `.sha256` 校验文件，命令中的 `<提交短号>` 替换成实际短号。

- 自动同步在最近修改后双向等待五分钟，定时、聚焦、恢复联网和启动触发的自动检查保持该冷却。手动同步（「立即同步」、同步状态里的手动入口、命令面板和重新连接）忽略五分钟冷却，立即同步所有可安全处理的本地改动和待应用远端变更；成功后清理已完成文件的冷却记录，避免残留计时误判。正在输入、未保存、输入法组词和已索引草稿仍受保护，手动同步遇到时跳过并在状态和等待列表中显示原因，不推进其基线，不误报已同步。无法安全隔离的文件不会为了“全同步”被覆盖。
- 正在编辑、保存和可识别的草稿优先。待同步文件保留原基线，其他可安全处理的文件继续。无法确定编辑目标、覆盖范围仍有保护项或操作中版本变化时，可能暂停整轮。批量差异超过 100 或涉及删除超过 10 时仍先审查。
- 删除、同名新建、双方修改要逐项确认。旧版已有标记冲突可继续处理。单侧远端更新在通过保护检查和本机备份校验后可自动应用。只在当前设备、当前绑定内提供备份预览与导出。成功同步时清理已解决超过 30 天的新版记录，未决和旧记录保留。
- 同步不删除本地文件：本地删除不再自动移入系统回收站，而是阻止并转待审；删除期间的新稿逐字保留在磁盘、保持待审且不推进基线、不误报已同步。现有 Markdown 仅允许经过核验的原生 `Vault.process` 修改；非原子宿主、现有附件的远端单侧更新或无法保证安全的覆盖会以实际原因（如「远端更新无法安全覆盖」）转待审，只提供当前可用操作，确认按钮不再显示不存在的删除动作。先导出双方版本手动核对。
- 升级后沿用本机同步设置。下次扫描按实际差异和等待原因重算数量，仍需审查的操作会保留。插件无法枚举未知旧栏目名下的草稿。未识别的草稿不会进入本机备份，也无法自动保护对应文件。旧键和正文保留在本机，请勿清空本地存储。可在「同步状态 → 查找历史草稿」按路径和旧栏目名查询，查到后会加入保护索引。
- 状态保存成功后才更新内存基线；保存失败保留待同步并可在恢复后重试。使用模拟宿主、网络、IndexedDB 和临时本地 Git 仓库验证；未运行真实 Obsidian 宿主、系统输入法、原生撤销、移动文件选择器、系统回收站、跨进程多窗口、真实 GitHub 仓库或在线同步。实现依赖原生 `Vault.prototype.process` 原子性契约，宿主违反该契约时无法检测回调返回后、提交前的插入写入。完整恢复仍依赖库外独立备份。

## English

Automatic sync coalesces focus, visibility and reconnect notifications. A check normally suppresses repeated notifications for 30 seconds. Invalid timer intervals reset to five minutes. Excluded files do not trigger sync. After writing a file, Daily Folio checks its contents and subsequent edits before clearing duplicate notifications. New edits stay queued. The count remains unverified until scanning completes.

Manual sync can upload an open Markdown or Daily Folio note when only the local file changed and every editor matches the saved file. Sync reads the file again and checks all editors before publishing. Typing, IME composition, unsaved text, pending saves, drafts and unverifiable states defer the upload with a reason. Automatic sync still skips open notes. Save and close affected editors before reviewing incoming changes, deletions or overwrites.

When an open note matches both disk and remote, sync verifies and records that common version so a later one-sided revert counts as a change. Unsaved edits are reported even when disk and remote match. Interrupted checks, reviews or saves may require individual review on the next sync. Keep local storage and backups intact.

Daily Folio records the session for each connection before scanning. If both scan guards fail, sync pauses. Keep independent copies of both versions, restore storage and use 立即同步 to review differences. An unclean shutdown may also require review. If session activation or both scan guards fail, Daily Folio tries to record the affected connection in local settings and a separate database transaction. Either recovery record requires manual review of differences on restart, even if an earlier clean shutdown is still recorded. Normal restarts and first upgrades keep their usual sync behavior. A missing session marker after migration also requires review. For legacy sessions, erased records or failures that left no durable evidence, the files alone cannot show which side reverted. Compare them offline and keep local storage intact.

After a token refresh, Daily Folio checks the remote branch, disk contents and editor state again. If a version changed, sync stops before publishing. Sync again to review the latest differences. Empty tabs and deferred views no longer block the vault. Open and opening editors protect their own notes, and recognized drafts remain protected. After a hot reload, older editors identify pending loads only by request number. Other notes edited in that session may also wait until loading finishes. If the target cannot be identified, sync pauses. Retry after loading finishes. Until a scan verifies the count, sync shows 数量待核实 (count pending verification) and keeps queued paths for comparison. Cancelling review after a complete scan counts each pending path once and preserves unresolved risks and new changes.

Use the desktop and mobile candidate `daily-folio-0.8.11-<commit>.zip` and its matching `.sha256` file from the same delivery directory. Substitute the short commit ID for `<commit>` in the commands.

- Automatic sync waits five minutes after the last local change in both directions; timer, focus, reconnect and startup checks keep that hold. Manual sync (立即同步, the sync status manual action, the command palette and reconnect) ignores the five-minute cooldown and immediately syncs every safely processable local change and pending remote change. Completed cooldown records are cleared after a successful manual run so stale timers do not misclassify files. Active input, unsaved text, IME composition and indexed drafts remain protected; manual runs skip them with the reason shown in status and the waiting list, keep their baseline and never report a false sync. Files that cannot be safely isolated are not overwritten for the sake of syncing everything.
- Editing, saving and recognized drafts take priority. Deferred files keep their baseline. Unrelated work can continue unless targeting or review is unsafe. The existing review thresholds remain more than 100 changed paths or more than 10 deletions.
- Deletion, concurrent edits and same-name creation require explicit decisions. Existing marker conflicts remain supported. A remote-only edit may apply automatically after checks and verified backup. New resolved records expire after 30 days on successful sync. Legacy and unresolved records remain local to this binding.
- Sync never deletes local files: local deletions are no longer sent to the system trash; they are blocked and become pending review. New text saved while a deletion review is open stays verbatim on disk, remains pending, does not advance the baseline and is never reported as synced. Existing notes can be updated only through the verified native `Vault.process` contract. Non-atomic hosts, one-sided remote updates for existing attachments and other replacements that cannot be proven safe become pending review with the actual reason (for example 远端更新无法安全覆盖), offer only available actions, and the confirmation button no longer mentions unavailable deletions. Export both sides and reconcile manually.
- Upgrades keep your sync preferences. The next scan recounts changes and deferred files while preserving pending reviews. The host cannot list drafts under unknown former headings. Unrecognized drafts are missing from local backups and cannot protect their files automatically. Keys and text stay on this device. Avoid clearing local storage. Optionally use 同步状态 → 查找历史草稿 with the path and previous heading to find and index a draft for protection.
- In-memory baselines advance only after durable checkpoints. Save failures remain pending and can be retried after storage recovers. Validation used simulated hosts, mock network, an IndexedDB shim and temporary Git repositories; live Obsidian hosts, native input methods, native undo, mobile file pickers, system trash, cross-process multi-window use, live GitHub repositories and live sync remain untested. The implementation relies on the native `Vault.prototype.process` atomicity contract; if a host violates it, writes inserted between the transform and commit cannot be detected. Keep independent backups outside the vault.
