# 拾日 0.8.7 候选版安装与恢复

在 Obsidian 1.8.7 或更新版本的独立临时库测试。只用样例文件，不填真实凭据，不连接真实仓库。此候选包包括桌面和移动端。

1. 在所有设备复制尚未落盘的文字到库外。旧版如在同步，点云图标 →「取消本次同步」，再到「设置 → Daily Folio → 启用 GitHub 同步」关闭。先备份测试库和旧插件目录。
2. 校验 ZIP 的 SHA-256 后解压，将单层 `daily-folio` 放到临时库的 `.obsidian/plugins/`。自定义配置目录按实际替换。目录内应只有 `main.js`、`styles.css`、`manifest.json`。
3. 重启临时库，确认「第三方插件」中版本为 0.8.7。新装自动同步关闭。已有连接请先确认云图标内显示的开关状态。点击「暂停自动同步」会保留本地写作和保存能力。各设备分别设置，正在执行的系统操作可能已经写入。
4. 若出现「尚未保存，请先复制或导出」，保持编辑器打开，复制正文或点下载图标「导出草稿」保存到库外。存储失败时内存副本可能随关闭应用丢失。原生 Markdown 编辑器的未保存文字需直接复制。
5. 「同步状态 → 本机备份」输入路径，展开时间和来源对应的记录，点「预览和导出」。将副本下载到库外，核对摘要、内容和换行后，先另存新文件再人工合并。删除记录只说明该侧不存在。部分手机 WebView 可能拦截下载，文本可选中复制。更换绑定、变更排除规则、断开或清理设备数据前先导出。
6. 升级设备提示核对时，点「同步状态 → 核对旧草稿」，输入库内相对路径和旧栏目名，复制到库外。旧名不确定时保持暂停。确认全部旧稿后，查到的草稿仍会保护对应文件。若远端已删或本地无法原子覆盖，请先从本机备份核对双方版本，手动处理后重新同步。
7. 回退时关闭同步和插件，退出应用，恢复旧插件目录及测试库快照。回退插件不会回滚已写入的文件，旧版也不识别新的暂停设置和备份格式。

## English

Use a disposable vault with Obsidian 1.8.7 or later, sample notes and no live credentials or remote. Copy pending text outside the vault, cancel any current run and disable GitHub sync on every device before replacing the old plugin. Back up the vault and plugin directory.

Verify the ZIP checksum. Extract one `daily-folio` directory containing only `main.js`, `styles.css` and `manifest.json` into the test vault’s `.obsidian/plugins/` or equivalent configuration directory. Restart and check version 0.8.7. Review the automatic setting on each device.

If draft storage fails, keep the editor open. Copy the text or use the download icon to export the draft outside the vault. In-memory text may disappear on exit. Copy unsaved native Markdown text directly. Open 同步状态 → 本机备份, filter by path, expand an entry and choose 预览和导出. Download outside the vault and compare the copy before merging manually. A deletion record documents absence. If mobile downloads are unavailable, copy the preview text. Export before changing exclusions or connections.

Use 核对旧草稿 to check old headings by vault-relative path. Keep Markdown paused if any remain uncertain. Recognized drafts still protect their files after confirmation. For remote deletions or unsupported replacements, export both sides, reconcile manually and run sync again.

To roll back, disable sync and the plugin, quit and restore both backups. Replacing the plugin cannot undo writes. Older versions do not recognize the new pause setting or backup format.
