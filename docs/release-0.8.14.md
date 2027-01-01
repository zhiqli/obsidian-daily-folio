# Daily Folio 0.8.14 · 本地候选版

[安装与恢复 / Installation and recovery](install-0.8.14.md)

## 拾日 0.8.14

升级后的下一次自动或手动同步会重新核对旧记录。可信共同版本仍优先用于单侧同步和三方合并。若两端 Markdown 不同且共同版本缺失或未核实，拾日会比较本地文件修改时间和远端对应文件的提交时间，采用较新的版本，即使它更短。覆盖前备份旧版。复制文件、改写历史或设备时钟偏差都可能影响判断，请保留独立备份。

拾日只查询本轮快照中对应路径的历史，不直接套用分支最近一次提交时间。GitHub 还会核对提交中的路径和文件哈希，每轮最多查 10 个候选路径。旧记录中的哈希变化可能来自后续编辑。若 0.8.13 误标中断，拾日会在队列为空、已完成核对且两端版本仍匹配时重新比较时间。真实会话中断、未完成扫描或尚未核实的同步写入仍受保护。旧版未记录中断来源，若独立保护记录也已丢失，无法完全区分误标与真实中断。检测到保护写入中断、同秒、时间缺失或异常、超出查询范围、无法核实版本时保留两版并提示选择。自动同步仍有五分钟冷却，若想马上核对，请点「立即同步」。

已知限制：手动清除 IndexedDB 原件索引可能让隐藏目录中的晚写无法被发现。原件长期占用空间，每轮开始和结束都要读取。若所有保护记录都写入失败，重启后可能按旧基线处理撤回，即使有覆盖备份也请先离线核对。

后台复查期间仍可点选待确认文件，复查结束后会重新扫描并打开选择窗口。后台发现需处理的版本时，同一组差异在本次会话中提醒一次。点云图标 →「需确认 N 项」下对应文件的「选择版本」或「选择版本或合并」，在同一窗口逐项选择并核对。若操作失败，请查看同步状态中的具体原因。

重启后，拾日重新读取文件，按上次保存的共同版本判断变化。单侧新增、修改和删除自动同步，Markdown 不同段落的修改自动合并。旧队列和待审记录按本轮扫描重算。若上次保存失败且所有恢复记录都丢失，单侧撤回可能被识别为另一侧修改。请先保留独立备份。检测到扫描中断或存储故障时，可能仍需人工核对。

同一处修改、删除与修改冲突或无法安全替换时，点「立即同步」，在一个窗口中选择保留本地或远端。可合并的文本冲突还能选择「合并」，冲突段按本地、远端顺序保留。只提供当前可安全执行的选项。后台同步会暂缓冲突文件，继续处理其他安全变更。

自动同步保留五分钟冷却和聚焦、显隐、联网通知节流。手动同步跳过冷却，可上传已打开且所有编辑器均与磁盘一致的单侧本地修改。打开的文件不会被远端覆盖。输入、未保存、组词、保存中和已索引草稿会按文件延后，后续自动检查重试。首次连接、超过 100 个差异路径或超过 10 项删除仍需确认范围。

覆盖和删除前会核验备份。现有 Markdown 使用原生 Vault.process。删除本地文件或替换附件时，旧文件先移到库内受排除保护的 .daily-folio-sync 目录并复核内容，再完成操作。拾日记录原路径和移动位置，长期保留原件，以便其他进程继续写入。每次同步前后会核对原件。若原件有新写入，请按「同步状态」提示从「本机备份」导出新稿，核对后再点「已核对并保留当前文件状态」。该操作不会把新稿写回原路径。请保留目录和本机数据，留意磁盘占用与检查耗时。宿主不支持安全操作时会停止相应写入。

仅在模拟宿主、模拟网络、临时 IndexedDB 和本地样例 Git 仓库中验证。另用独立 Node 子进程在临时文件系统中验证了原文件描述符晚写。未验证真实 Obsidian、移动设备、系统输入法和在线 GitHub。

## Daily Folio 0.8.14

The next automatic or manual sync rechecks older records. A trusted common version still takes precedence for one-sided sync and three-way merges. For differing Markdown versions with a missing or unverified baseline, Daily Folio compares the local modification time with the commit time for the remote file. The newer version wins even when shorter. Sync backs up the replaced version. Copying files, rewriting history or clock skew can affect this choice. Keep independent backups.

History is scoped to the file path at the scanned commit. Unrelated branch updates do not date the file. GitHub also checks the path and blob in the matching commit. Each scan checks up to ten candidate paths. Later edits may change either hash. A 0.8.13 interruption flag can be reconsidered for a completed text review with an empty queue and matching versions. Session failures, armed scans and unverified sync writes remain protected. If independent guards were lost, the old flag alone cannot distinguish a false alarm from a real interruption. Interrupted protection writes, ties within a second, invalid or missing times, excess candidates and unverifiable versions require review. Automatic sync retains its five-minute cooldown. Choose 立即同步 to check sooner.

Deleting the IndexedDB original index can hide late writes to retained files. Originals consume disk space indefinitely and are read before and after each run. If all protection writes fail, restarting can apply a stale baseline to a revert. Check both versions offline even when an overwrite backup exists.

Selecting a pending file during a background check queues a fresh review after the check finishes. Background sync notifies you once per unchanged set of pending versions in the current session. Open the cloud icon and choose a file under 需确认 N 项. Choose versions or merge eligible text in a single dialog, then confirm. Check the status panel for failure details.

On restart, Daily Folio rereads files and compares both sides with the saved common version. One-sided additions, edits and deletions sync automatically. Non-overlapping Markdown edits merge automatically. A fresh scan replaces obsolete queue and review entries. If a failed checkpoint left no recovery evidence, a revert can look like an edit on the other side. Keep independent backups. Interrupted scans or storage failures may still require review.

For overlapping edits, delete/edit conflicts or unsafe replacements, choose 立即同步. One dialog offers safe choices for each file. Keep the local or remote version, or merge compatible text conflicts with the local block first. Background sync defers conflicts and continues with unrelated safe changes.

Automatic sync keeps the five-minute cooldown and groups repeated lifecycle events. Manual sync bypasses the cooldown and can upload a local-only change in an open note if every editor matches disk. Incoming writes wait for open files. Typing, unsaved edits, IME composition, pending saves and indexed drafts defer affected paths until another check. First sync, more than 100 changed paths or more than 10 deletions require scope confirmation.

Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked.

Validation used simulated hosts, mock networking, temporary IndexedDB and local sample Git repositories. A separate Node process exercised late writes through an open descriptor in a temporary directory. Live Obsidian, mobile devices, system IMEs and online GitHub remain unverified.
