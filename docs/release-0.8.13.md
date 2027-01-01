# Daily Folio 0.8.13 · 本地候选版

[安装与恢复 / Installation and recovery](install-0.8.13.md)

## 拾日 0.8.13

升级后的下一次自动或手动同步会重新检查旧版「共同基线未核实」记录。若一端完整包含另一端的连续 Markdown 行，新增整行会随较长版本上传或拉取。已知基线表明可能截断时会保留复核。没有可靠基线时，完整行追加与另一端恰好删去同样的行无法区分，较短版本中的删除意图可能被撤销。同步前请保留独立备份。

后台发现需处理的版本时，同一组差异在本次会话中提醒一次。点云图标 →「需确认 N 项」下对应文件的「选择版本」或「选择版本或合并」，在同一窗口逐项选择并核对。若操作失败，请查看同步状态中的具体原因。

重启后，拾日重新读取文件，按上次保存的共同版本判断变化。单侧新增、修改和删除自动同步，Markdown 不同段落的修改自动合并。旧队列和待审记录按本轮扫描重算。若上次保存失败且所有恢复记录都丢失，单侧撤回可能被识别为另一侧修改。请先保留独立备份。检测到扫描中断或存储故障时，可能仍需人工核对。

同一处修改、删除与修改冲突或无法安全替换时，点「立即同步」，在一个窗口中选择保留本地或远端。可合并的文本冲突还能选择「合并」，冲突段按本地、远端顺序保留。只提供当前可安全执行的选项。后台同步会暂缓冲突文件，继续处理其他安全变更。

自动同步保留五分钟冷却和聚焦、显隐、联网通知节流。手动同步跳过冷却，可上传已打开且所有编辑器均与磁盘一致的单侧本地修改。打开的文件不会被远端覆盖。输入、未保存、组词、保存中和已索引草稿会按文件延后，后续自动检查重试。首次连接、超过 100 个差异路径或超过 10 项删除仍需确认范围。

覆盖和删除前会核验备份。现有 Markdown 使用原生 Vault.process。删除本地文件或替换附件时，旧文件先移到库内受排除保护的 .daily-folio-sync 目录并复核内容，再完成操作。拾日记录原路径和移动位置，长期保留原件，以便其他进程继续写入。每次同步前后会核对原件。若原件有新写入，请按「同步状态」提示从「本机备份」导出新稿，核对后再点「已核对并保留当前文件状态」。该操作不会把新稿写回原路径。请保留目录和本机数据，留意磁盘占用与检查耗时。宿主不支持安全操作时会停止相应写入。

仅在模拟宿主、模拟网络、临时 IndexedDB 和本地样例 Git 仓库中验证。另用独立 Node 子进程在临时文件系统中验证了原文件描述符晚写。未验证真实 Obsidian、移动设备、系统输入法和在线 GitHub。

## Daily Folio 0.8.13

The next automatic or manual sync rechecks older recovery entries. If one Markdown version contains the other as a contiguous block of complete lines, sync uploads or downloads the longer version. Evidence of truncation in the saved baseline keeps recovery under review. Without reliable history, appending lines and deleting the same lines on the other side look identical. This can restore intentionally removed lines. Keep independent backups.

Background sync notifies you once per unchanged set of pending versions in the current session. Open the cloud icon and choose a file under 需确认 N 项. Choose versions or merge eligible text in a single dialog, then confirm. Check the status panel for failure details.

On restart, Daily Folio rereads files and compares both sides with the saved common version. One-sided additions, edits and deletions sync automatically. Non-overlapping Markdown edits merge automatically. A fresh scan replaces obsolete queue and review entries. If a failed checkpoint left no recovery evidence, a revert can look like an edit on the other side. Keep independent backups. Interrupted scans or storage failures may still require review.

For overlapping edits, delete/edit conflicts or unsafe replacements, choose 立即同步. One dialog offers safe choices for each file. Keep the local or remote version, or merge compatible text conflicts with the local block first. Background sync defers conflicts and continues with unrelated safe changes.

Automatic sync keeps the five-minute cooldown and groups repeated lifecycle events. Manual sync bypasses the cooldown and can upload a local-only change in an open note if every editor matches disk. Incoming writes wait for open files. Typing, unsaved edits, IME composition, pending saves and indexed drafts defer affected paths until another check. First sync, more than 100 changed paths or more than 10 deletions require scope confirmation.

Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked.

Validation used simulated hosts, mock networking, temporary IndexedDB and local sample Git repositories. A separate Node process exercised late writes through an open descriptor in a temporary directory. Live Obsidian, mobile devices, system IMEs and online GitHub remain unverified.
