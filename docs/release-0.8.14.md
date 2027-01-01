# Daily Folio 0.8.14 · 本地候选版

[安装与恢复 / Installation and recovery](install-0.8.14.md)

## 拾日 0.8.14

**自动合并与本地优先**　有可信共同版本时，单侧修改和删除按变更方向同步。文本用逐行三方合并（diff3）处理不同位置的改动，独立追加的完整段落按本地、远端顺序合并。重叠修改、删除与修改冲突、二进制双改或方向不明时，先把双方版本或删除记录存到本机并读回校验，再采用本地状态。**本地删除也可能删除远端文件**。备份失败就停止覆盖。不会写入新冲突标记或要求逐项选择版本。

没有可信共同版本时，拾日逐行比较。若一版完整包含另一版，且能核实本地修改时间和当前快照下该路径的提交时间，则采用较新的版本，即使它更短。每轮最多查询 10 条路径。若同秒、缺失、时间异常、历史不可用或可能是同步自己写入的时间，则备份后保留本地。标题相同且不重复的日记若双方分别填写不同的空栏目，可合并互补内容。没有共同祖先和方向证据时，追加与删行可以产生完全相同的两个快照，无法保证同时还原双方的删除意图。互补空栏目也可能源于清空，复制文件、时钟偏差和历史改写都可能影响判断。

已知限制：手动清除 IndexedDB 原件索引可能让隐藏目录中的晚写无法被发现。原件长期占用空间，每轮开始和结束都要读取。若所有保护记录都写入失败，重启后可能按旧基线处理撤回，即使有覆盖备份也请先离线核对。

已确认的连接开启自动同步后，拾日会在工作区布局就绪、读完本机同步记录后启动检查，无需点击或等待定时器。即使设备丢失了 IndexedDB 基线，只要全部差异都属于原绑定的可合并 Markdown 恢复记录、两侧文件仍在且未超出批量限额，就会重新读取文件并自动处理。旧队列数量不一致、历史中断或哈希变化不会单独触发选择框。新增范围、首次连接和批量变更仍需核对。当前会话中断、扫描保护和未确认的同步写入仍限制时间判断。

升级后重新扫描旧队列和中断记录。已成功同步的路径会清理旧记录。暂停或失败请查看云图标里的原因。点「同步状态 → 本机备份」，按路径、时间、来源和 Git 文件哈希找到「恢复前远端」或「本地优先前远端」，下载到库外再核对恢复。删除记录仅说明文件当时不存在。已解决的备份超过 30 天后可能被清理，重要内容请另行保存。

旧版已经写入文件的冲突标记仍可通过「解决同步冲突」处理。保留原件有晚写时须先导出核对。若本机所有保护记录都丢失，无法可靠识别上次未完成的写入或撤回。

自动同步保留五分钟冷却和聚焦、显隐、联网通知节流。手动同步跳过冷却，可上传已打开且所有编辑器均与磁盘一致的单侧本地修改。打开的文件不会被远端覆盖。输入、未保存、组词、保存中和已索引草稿会按文件延后，后续自动检查重试。首次连接、超过 100 个差异路径或超过 10 项删除仍需确认范围。

覆盖和删除前会核验备份。现有 Markdown 使用原生 Vault.process。删除本地文件或替换附件时，旧文件先移到库内受排除保护的 .daily-folio-sync 目录并复核内容，再完成操作。拾日记录原路径和移动位置，长期保留原件，以便其他进程继续写入。每次同步前后会核对原件。若原件有新写入，请按「同步状态」提示从「本机备份」导出新稿，核对后再点「已核对并保留当前文件状态」。该操作不会把新稿写回原路径。请保留目录和本机数据，留意磁盘占用与检查耗时。宿主不支持安全操作时会停止相应写入。

仅在模拟宿主、模拟网络、临时 IndexedDB 和本地样例 Git 仓库中验证。另用独立 Node 子进程在临时文件系统中验证了原文件描述符晚写。未验证真实 Obsidian、移动设备、系统输入法和在线 GitHub。

## Daily Folio 0.8.14

**Automatic merges and local priority.** With a trusted ancestor, one-sided edits and deletions follow the changed side. Text uses line-based diff3 for disjoint changes and combines independent whole-paragraph appends in local then remote order. For overlapping edits, delete/edit collisions, competing binary changes or unknown direction, sync saves and verifies both snapshots or deletion records before applying the local state. **A local deletion can delete the remote file.** Failed backups prevent overwrites. Sync creates no new conflict markers or per-file choice dialogs.

Without a trusted ancestor, sync compares full lines. If one version contains the other, a verified local modification time and the file commit time at the scanned revision can identify the newer version, including a shorter one. Each scan checks up to ten paths. Equal seconds, missing or invalid times, unavailable history and suspected sync-generated timestamps fall back to backed-up local priority. Journals with identical unique headings can combine complementary entries in separate empty sections. Without a base or direction evidence, an append and a deletion can yield identical snapshots. Both deletion intentions cannot be guaranteed. Cleared sections, copied files, clock skew and rewritten history may affect the result.

Deleting the IndexedDB original index can hide late writes to retained files. Originals consume disk space indefinitely and are read before and after each run. If all protection writes fail, restarting can apply a stale baseline to a revert. Check both versions offline even when an overwrite backup exists.

A confirmed automatic connection checks after layout readiness and local state loading. If IndexedDB lost its baseline, automatic recovery requires all differences to be within the binding’s existing mergeable Markdown recovery records, with files present on both sides and within bulk limits. Stale flags and queue counts alone do not prevent this scan. An expanded scope or new connection still requires confirmation. Active interruption guards and pending writes limit time-based decisions.

The next scan rechecks legacy queues and interruption records. Successful paths retire old entries. Check the cloud panel for holds or errors. In 同步状态 → 本机备份, locate 恢复前远端 or 本地优先前远端 by path, date, source and Git blob ID, then export outside the vault before recovery. Deletion records describe an absent file. Resolved backups may be pruned after 30 days. Keep independent copies.

Use 解决同步冲突 for existing legacy markers. Export late writes to retained originals for inspection. Loss of all device protection records can hide incomplete writes or reverts.

Automatic sync keeps the five-minute cooldown and groups repeated lifecycle events. Manual sync bypasses the cooldown and can upload a local-only change in an open note if every editor matches disk. Incoming writes wait for open files. Typing, unsaved edits, IME composition, pending saves and indexed drafts defer affected paths until another check. First sync, more than 100 changed paths or more than 10 deletions require scope confirmation.

Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked.

Validation used simulated hosts, mock networking, temporary IndexedDB and local sample Git repositories. A separate Node process exercised late writes through an open descriptor in a temporary directory. Live Obsidian, mobile devices, system IMEs and online GitHub remain unverified.
