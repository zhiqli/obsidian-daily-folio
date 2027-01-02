# 拾日 0.8.15 本地候选版

手动和自动同步都只比较磁盘文件与远端版本。打开笔记、输入法组词、未保存文字和本机草稿不会阻塞同步。**已打开的文件也可能被覆盖或删除。** Obsidian 负责刷新编辑器。未落盘的文字不参与合并或同步备份，可能丢失，稍后保存也可能覆盖同步结果。重要文字请先复制到库外。

自动同步在本地磁盘修改后等待五分钟，手动「立即同步」跳过冷却。升级时不沿用旧版混有输入事件的计时记录，改用磁盘修改时间及新版文件变更记录。

已确认连接会在启动时重放旧恢复记录。同步成功后清除对应队列和风险，云图标显示「已同步」。首次同步和超出批量限额仍需确认范围。保留 diff3 三方合并、冲突时先备份双方再采用本地版本、写入及远端版本复核和原件晚写检查。网络或写入失败请查看同步状态，排除故障后重试。

[安装、复验和回退](install-0.8.15.md) · 待本机 Obsidian 实测，尚未发布。

## Daily Folio 0.8.15 local candidate

Manual and automatic sync compare files on disk with the remote snapshot. Open tabs, unsaved text, IME composition and device drafts do not delay sync. **Open files may be overwritten or deleted.** Obsidian handles editor refresh. Unsaved text is outside the merge and sync backups. It may be lost or overwrite the synced version on a later save. Copy important text outside the vault first.

Automatic sync waits five minutes after local disk changes. Manual sync bypasses this delay. Upgrades use disk modification times and new vault events because older timing records included unsaved input.

Startup recovery for confirmed connections clears resolved entries. First-run and bulk scope checks, diff3 merges, verified backups before local priority, branch checks and late-write detection remain in place. Check sync status for network or write errors and retry after recovery.

[Installation, verification and rollback](install-0.8.15.md#english) · Pending local Obsidian validation. Unreleased.
