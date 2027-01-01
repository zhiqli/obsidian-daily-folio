# 拾日 0.8.14 候选版安装与恢复

本轮通用候选包为 `daily-folio-0.8.14-<提交短号>.zip`，桌面和移动端通用。请使用本轮交付目录中对应的同名 `.sha256` 校验文件，命令中的 `<提交短号>` 替换成实际短号。

在 Obsidian 1.8.7 或更新版本的独立临时库测试。只用样例文件，不填真实凭据，不连接真实仓库。

1. 在所有设备复制尚未落盘的文字到库外。旧版如在同步，点云图标 →「取消本次同步」，再到「设置 → Daily Folio → 启用 GitHub 同步」关闭。先备份测试库和旧插件目录。
2. 校验 `daily-folio-0.8.14-<提交短号>.zip` 的 SHA-256：在压缩包同目录运行 `shasum -a 256 -c daily-folio-0.8.14-<提交短号>.zip.sha256`（macOS/Linux），或运行 `shasum -a 256 daily-folio-0.8.14-<提交短号>.zip`（macOS/Linux）或 `certutil -hashfile daily-folio-0.8.14-<提交短号>.zip SHA256`（Windows），再与随附 `.sha256` 中的值比对。校验通过后再解压，将单层 `daily-folio` 放到临时库的 `.obsidian/plugins/`。自定义配置目录按实际替换。目录内应只有 `main.js`、`styles.css`、`manifest.json`。
3. 重启临时库，确认「第三方插件」中版本为 0.8.14。新装自动同步关闭。已有连接请先确认云图标内显示的开关状态。点击「暂停自动同步」会保留本地写作和保存能力。各设备分别设置，正在执行的系统操作可能已经写入。
4. 自动同步会等待最近修改满 5 分钟；手动点「立即同步」会忽略冷却，立即同步所有可安全处理的本地改动和待应用远端变更，并清理已完成文件的冷却记录。仍在编辑、未保存、输入法组词或有已索引草稿的文件会跳过，并在同步状态和等待列表中显示原因，不会推进基线或显示为已同步。请先保存并关闭编辑器，或导出草稿后再试。
5. 若出现「尚未保存，请先复制或导出」，保持编辑器打开，复制正文或点下载图标「导出草稿」保存到库外。存储失败时内存副本可能随关闭应用丢失。原生 Markdown 编辑器的未保存文字需直接复制。
6. 「同步状态 → 本机备份」输入路径，展开时间和来源对应的记录，点「预览和导出」。将副本下载到库外，核对摘要、内容和换行后，先另存新文件再人工合并。删除记录只说明该侧不存在。部分手机 WebView 可能拦截下载，文本可选中复制。更换绑定、变更排除规则、断开或清理设备数据前先导出。未识别的历史草稿不会进入本机备份。
7. 如需找回历史草稿，点「同步状态 → 查找历史草稿」，输入库内相对路径和旧栏目名（留空查正文），点「查询并保留草稿」后把正文复制到库外。若远端已删或本地无法原子覆盖，请先从本机备份核对双方版本，手动处理后重新同步。
8. 回退时关闭同步和插件，退出应用，恢复旧插件目录及测试库快照。回退插件不会回滚已写入的文件。回退后请复查同步设置及备份可用性。

升级后的下一次自动或手动同步会重新核对旧记录。可信共同版本仍优先用于单侧同步和三方合并。若两端 Markdown 不同且共同版本缺失或未核实，拾日会比较本地文件修改时间和远端对应文件的提交时间，采用较新的版本，即使它更短。覆盖前备份旧版。复制文件、改写历史或设备时钟偏差都可能影响判断，请保留独立备份。

拾日只查询本轮快照中对应路径的历史，不直接套用分支最近一次提交时间。GitHub 还会核对提交中的路径和文件哈希，每轮最多查 10 个候选路径。旧记录中的哈希变化可能来自后续编辑。若 0.8.13 误标中断，拾日会在队列为空、已完成核对且两端版本仍匹配时重新比较时间。真实会话中断、未完成扫描或尚未核实的同步写入仍受保护。旧版未记录中断来源，若独立保护记录也已丢失，无法完全区分误标与真实中断。检测到保护写入中断、同秒、时间缺失或异常、超出查询范围、无法核实版本时保留两版并提示选择。自动同步仍有五分钟冷却，若想马上核对，请点「立即同步」。

已知限制：手动清除 IndexedDB 原件索引可能让隐藏目录中的晚写无法被发现。原件长期占用空间，每轮开始和结束都要读取。若所有保护记录都写入失败，重启后可能按旧基线处理撤回，即使有覆盖备份也请先离线核对。

后台复查期间仍可点选待确认文件，复查结束后会重新扫描并打开选择窗口。后台发现需处理的版本时，同一组差异在本次会话中提醒一次。点云图标 →「需确认 N 项」下对应文件的「选择版本」或「选择版本或合并」，在同一窗口逐项选择并核对。若操作失败，请查看同步状态中的具体原因。

重启后，拾日重新读取文件，按上次保存的共同版本判断变化。单侧新增、修改和删除自动同步，Markdown 不同段落的修改自动合并。旧队列和待审记录按本轮扫描重算。若上次保存失败且所有恢复记录都丢失，单侧撤回可能被识别为另一侧修改。请先保留独立备份。检测到扫描中断或存储故障时，可能仍需人工核对。

同一处修改、删除与修改冲突或无法安全替换时，点「立即同步」，在一个窗口中选择保留本地或远端。可合并的文本冲突还能选择「合并」，冲突段按本地、远端顺序保留。只提供当前可安全执行的选项。后台同步会暂缓冲突文件，继续处理其他安全变更。

自动同步保留五分钟冷却和聚焦、显隐、联网通知节流。手动同步跳过冷却，可上传已打开且所有编辑器均与磁盘一致的单侧本地修改。打开的文件不会被远端覆盖。输入、未保存、组词、保存中和已索引草稿会按文件延后，后续自动检查重试。首次连接、超过 100 个差异路径或超过 10 项删除仍需确认范围。

覆盖和删除前会核验备份。现有 Markdown 使用原生 Vault.process。删除本地文件或替换附件时，旧文件先移到库内受排除保护的 .daily-folio-sync 目录并复核内容，再完成操作。拾日记录原路径和移动位置，长期保留原件，以便其他进程继续写入。每次同步前后会核对原件。若原件有新写入，请按「同步状态」提示从「本机备份」导出新稿，核对后再点「已核对并保留当前文件状态」。该操作不会把新稿写回原路径。请保留目录和本机数据，留意磁盘占用与检查耗时。宿主不支持安全操作时会停止相应写入。

仅在模拟宿主、模拟网络、临时 IndexedDB 和本地样例 Git 仓库中验证。另用独立 Node 子进程在临时文件系统中验证了原文件描述符晚写。未验证真实 Obsidian、移动设备、系统输入法和在线 GitHub。

## English

Use the desktop and mobile candidate `daily-folio-0.8.14-<commit>.zip` and its matching `.sha256` file from the same delivery directory. Substitute the short commit ID for `<commit>` in the commands.

Use a disposable vault with Obsidian 1.8.7 or later, sample notes and no live credentials or remote.

1. Copy pending text outside the vault, cancel any current run and disable GitHub sync on every device before replacing the old plugin. Back up the vault and plugin directory.
2. Verify the SHA-256 of `daily-folio-0.8.14-<commit>.zip`: run `shasum -a 256 -c daily-folio-0.8.14-<commit>.zip.sha256` (macOS/Linux), or compute `shasum -a 256 daily-folio-0.8.14-<commit>.zip` / `certutil -hashfile daily-folio-0.8.14-<commit>.zip SHA256` (Windows) and compare it with the sidecar `.sha256` file. Only after verification, extract one `daily-folio` directory containing only `main.js`, `styles.css` and `manifest.json` into the test vault’s `.obsidian/plugins/` or equivalent configuration directory. Restart and check version 0.8.14. Review the automatic setting on each device.
3. Automatic sync waits five minutes after the last local change in both directions. Manual 立即同步 ignores that cooldown and immediately syncs all safely processable local changes and pending remote changes, then clears completed cooldown records. Files with ongoing edits, unsaved, composing with an IME or backed by an indexed draft are skipped with the reason shown in sync status and the waiting list; their baseline does not advance and they are never reported as synced. Save and close the editor or export drafts first.
4. If draft storage fails, keep the editor open. Copy the text or use the download icon to export the draft outside the vault. In-memory text may disappear on exit. Copy unsaved native Markdown text directly.
5. Open 同步状态 → 本机备份, filter by path, expand an entry and choose 预览和导出. Download outside the vault and compare the copy before merging manually. A deletion record documents absence. If mobile downloads are unavailable, copy the preview text. Export before changing exclusions or connections. Unrecognized legacy drafts are not included in local backups.
6. To recover a draft, open 同步状态 → 查找历史草稿 and enter the vault-relative path and previous heading (blank for body). Copy the preview outside the vault. For remote deletions or unsupported replacements, export both sides, reconcile manually and run sync again.
7. To roll back, disable sync and the plugin, quit and restore both backups. Replacing the plugin cannot undo writes. Recheck sync preferences and backup availability after rollback.

The next automatic or manual sync rechecks older records. A trusted common version still takes precedence for one-sided sync and three-way merges. For differing Markdown versions with a missing or unverified baseline, Daily Folio compares the local modification time with the commit time for the remote file. The newer version wins even when shorter. Sync backs up the replaced version. Copying files, rewriting history or clock skew can affect this choice. Keep independent backups.

History is scoped to the file path at the scanned commit. Unrelated branch updates do not date the file. GitHub also checks the path and blob in the matching commit. Each scan checks up to ten candidate paths. Later edits may change either hash. A 0.8.13 interruption flag can be reconsidered for a completed text review with an empty queue and matching versions. Session failures, armed scans and unverified sync writes remain protected. If independent guards were lost, the old flag alone cannot distinguish a false alarm from a real interruption. Interrupted protection writes, ties within a second, invalid or missing times, excess candidates and unverifiable versions require review. Automatic sync retains its five-minute cooldown. Choose 立即同步 to check sooner.

Deleting the IndexedDB original index can hide late writes to retained files. Originals consume disk space indefinitely and are read before and after each run. If all protection writes fail, restarting can apply a stale baseline to a revert. Check both versions offline even when an overwrite backup exists.

Selecting a pending file during a background check queues a fresh review after the check finishes. Background sync notifies you once per unchanged set of pending versions in the current session. Open the cloud icon and choose a file under 需确认 N 项. Choose versions or merge eligible text in a single dialog, then confirm. Check the status panel for failure details.

On restart, Daily Folio rereads files and compares both sides with the saved common version. One-sided additions, edits and deletions sync automatically. Non-overlapping Markdown edits merge automatically. A fresh scan replaces obsolete queue and review entries. If a failed checkpoint left no recovery evidence, a revert can look like an edit on the other side. Keep independent backups. Interrupted scans or storage failures may still require review.

For overlapping edits, delete/edit conflicts or unsafe replacements, choose 立即同步. One dialog offers safe choices for each file. Keep the local or remote version, or merge compatible text conflicts with the local block first. Background sync defers conflicts and continues with unrelated safe changes.

Automatic sync keeps the five-minute cooldown and groups repeated lifecycle events. Manual sync bypasses the cooldown and can upload a local-only change in an open note if every editor matches disk. Incoming writes wait for open files. Typing, unsaved edits, IME composition, pending saves and indexed drafts defer affected paths until another check. First sync, more than 100 changed paths or more than 10 deletions require scope confirmation.

Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked.

Validation used simulated hosts, mock networking, temporary IndexedDB and local sample Git repositories. A separate Node process exercised late writes through an open descriptor in a temporary directory. Live Obsidian, mobile devices, system IMEs and online GitHub remain unverified.
