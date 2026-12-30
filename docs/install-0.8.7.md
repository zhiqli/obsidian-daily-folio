# 拾日 0.8.7 最终候选版安装与恢复

最终候选包文件名：`daily-folio-0.8.7.zip`（manifest 版本 0.8.7，`isDesktopOnly: false`，包含桌面与移动端）。同目录随附 `daily-folio-0.8.7.zip.sha256`。交付目录 `dist/` 顶层仅保留此最终候选包与其校验文件；`dist/not-for-delivery/` 下是旧阻断候选或仅桌面构建，不用于本次验收，请勿取用。

在 Obsidian 1.8.7 或更新版本的独立临时库测试。只用样例文件，不填真实凭据，不连接真实仓库。

1. 在所有设备复制尚未落盘的文字到库外。旧版如在同步，点云图标 →「取消本次同步」，再到「设置 → Daily Folio → 启用 GitHub 同步」关闭。先备份测试库和旧插件目录。
2. 校验 `daily-folio-0.8.7.zip` 的 SHA-256：在压缩包同目录运行 `shasum -a 256 -c daily-folio-0.8.7.zip.sha256`（macOS/Linux），或运行 `shasum -a 256 daily-folio-0.8.7.zip`（macOS/Linux）或 `certutil -hashfile daily-folio-0.8.7.zip SHA256`（Windows），再与随附 `.sha256` 中的值比对。校验通过后再解压，将单层 `daily-folio` 放到临时库的 `.obsidian/plugins/`。自定义配置目录按实际替换。目录内应只有 `main.js`、`styles.css`、`manifest.json`。
3. 重启临时库，确认「第三方插件」中版本为 0.8.7。新装自动同步关闭。已有连接请先确认云图标内显示的开关状态。点击「暂停自动同步」会保留本地写作和保存能力。各设备分别设置，正在执行的系统操作可能已经写入。
4. 若出现「尚未保存，请先复制或导出」，保持编辑器打开，复制正文或点下载图标「导出草稿」保存到库外。存储失败时内存副本可能随关闭应用丢失。原生 Markdown 编辑器的未保存文字需直接复制。
5. 「同步状态 → 本机备份」输入路径，展开时间和来源对应的记录，点「预览和导出」。将副本下载到库外，核对摘要、内容和换行后，先另存新文件再人工合并。删除记录只说明该侧不存在。部分手机 WebView 可能拦截下载，文本可选中复制。更换绑定、变更排除规则、断开或清理设备数据前先导出。未查询的旧版旧栏目草稿不会进入本机备份。
6. 升级设备提示核对时，点「同步状态 → 核对旧草稿」，输入库内相对路径和改名前的旧栏目名（留空查正文），点「查询并保留草稿」后把正文复制到库外。确认核对前必须勾选已知晓提示。查到并写入索引的草稿仍受保护；旧名不确定时保持暂停。若远端已删或本地无法原子覆盖，请先从本机备份核对双方版本，手动处理后重新同步。
7. 回退时关闭同步和插件，退出应用，恢复旧插件目录及测试库快照。回退插件不会回滚已写入的文件，旧版也不识别新的暂停设置和备份格式。

## 已知限制

- 旧版未知栏目草稿：插件无法枚举本地存储的全部历史键。未查询的旧草稿不会进入本机备份；确认核对后，未查询的旧草稿不再自动保护对应文件。旧键和草稿仍保留在本地存储，日后知道旧栏目名仍可打开「核对旧草稿」找回；请勿删除旧键或旧草稿。清空插件本地存储将无法恢复；旧名不确定时请保持 Markdown 同步暂停。
- 非原子宿主或现有附件：非原子宿主（无法确认原生 `Vault.process` 契约）或现有附件的单侧远端更新、其他无法保证安全覆盖的情况都会转待审，审查原因显示「远端更新无法安全覆盖」等实际原因，且只允许保留本地或导出备份后手动合并，不会在本地覆盖或删除。
- 本地删除：同步不再调用系统回收站删除本地文件。本地删除或需要删除本地文件的远端选择会被阻止并转待审；删除期间的新稿会保留在磁盘并保持待审，不推进基线，也不误报已同步。回收站可恢复性不再适用于同步删除。
- 未验证范围：真实 Obsidian 桌面/移动宿主、系统输入法、原生撤销栈、移动文件选择器与 WebView 下载、系统回收站、跨进程多窗口、真实 GitHub 仓库与网络、真实 30 天清理定时精度均未在真机验证。实现依赖原生 `Vault.prototype.process` 的原子性契约；若宿主违反该契约，插件无法检测回调返回后、提交前的插入写入。完整恢复仍依赖库外独立备份。

## English

Final candidate package: `daily-folio-0.8.7.zip` (manifest version 0.8.7, `isDesktopOnly: false`, for desktop and mobile). Its sidecar checksum is `daily-folio-0.8.7.zip.sha256`. Only this package and its checksum are delivered at the top level of `dist/`; `dist/not-for-delivery/` contains old blocked candidates or desktop-only builds and must not be used for this acceptance.

Use a disposable vault with Obsidian 1.8.7 or later, sample notes and no live credentials or remote.

1. Copy pending text outside the vault, cancel any current run and disable GitHub sync on every device before replacing the old plugin. Back up the vault and plugin directory.
2. Verify the SHA-256 of `daily-folio-0.8.7.zip`: run `shasum -a 256 -c daily-folio-0.8.7.zip.sha256` (macOS/Linux), or compute `shasum -a 256 daily-folio-0.8.7.zip` / `certutil -hashfile daily-folio-0.8.7.zip SHA256` (Windows) and compare it with the sidecar `.sha256` file. Only after verification, extract one `daily-folio` directory containing only `main.js`, `styles.css` and `manifest.json` into the test vault’s `.obsidian/plugins/` or equivalent configuration directory. Restart and check version 0.8.7. Review the automatic setting on each device.
3. If draft storage fails, keep the editor open. Copy the text or use the download icon to export the draft outside the vault. In-memory text may disappear on exit. Copy unsaved native Markdown text directly.
4. Open 同步状态 → 本机备份, filter by path, expand an entry and choose 预览和导出. Download outside the vault and compare the copy before merging manually. A deletion record documents absence. If mobile downloads are unavailable, copy the preview text. Export before changing exclusions or connections. Unqueried legacy heading drafts are not included in local backups.
5. When prompted after upgrade, open 同步状态 → 核对旧草稿 and enter the vault-relative path plus the previous heading (leave the heading empty for the body), then copy the preview outside the vault. Tick the acknowledgement box before confirming the review. Found drafts remain protected by the added index; keep Markdown paused if any old names are uncertain. For remote deletions or unsupported replacements, export both sides, reconcile manually and run sync again.
6. To roll back, disable sync and the plugin, quit and restore both backups. Replacing the plugin cannot undo writes. Older versions do not recognize the new pause setting or backup format.

## Known limitations

- Legacy drafts under unknown headings: the plugin cannot enumerate every historical local-storage key. Unqueried old drafts are not included in local backups, and after the review is confirmed they no longer automatically protect their files. Old keys and drafts remain in local storage and can be found later via 核对旧草稿 if the old heading becomes known; do not delete old keys or drafts. Clearing plugin local storage makes them unrecoverable. Keep Markdown sync paused if old names are uncertain.
- Non-atomic hosts or existing attachments: a one-sided remote update on a non-atomic host (where the native `Vault.process` contract cannot be verified), an existing attachment, or any replacement that cannot be proven safe becomes pending review. The reason reports the actual cause, such as 远端更新无法安全覆盖, and only keeping the local version or exporting both sides for manual reconciliation is offered; local files are not overwritten or deleted.
- Local deletions: sync no longer calls the system trash to delete local files. Local deletion and remote choices that would delete a local file are blocked and become pending review. New text saved while a review is open stays on disk and pending, without advancing the baseline or reporting a false sync. Trash recoverability no longer applies to sync deletions.
- Untested scope: live Obsidian desktop/mobile hosts, system input methods, native undo stacks, mobile file pickers and WebView downloads, system trash, cross-process multi-window use, live GitHub repositories and network, and real 30-day timer precision remain unverified. The implementation relies on the native `Vault.prototype.process` atomicity contract; if a host violates it, the plugin cannot detect writes inserted after the transform returns and before commit. Keep independent backups outside the vault.
