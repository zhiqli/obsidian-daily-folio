# Daily Folio 0.8.7 · 本地候选版

[安装与恢复 / Installation and recovery](install-0.8.7.md)

- 五分钟双向冷却复用已有扫描时间戳。保存或持续输入延后同步。到期后由下一次允许的检查重算，不保证第五分钟立即运行。自动同步关闭时需手动发起。
- 正在编辑、保存和可识别的草稿优先。待同步文件保留原基线，其他可安全处理的文件继续。无法确定编辑目标、覆盖范围仍有保护项或操作中版本变化时，可能暂停整轮。批量差异超过 100 或涉及删除超过 10 时仍先审查。
- 删除、同名新建、双方修改要逐项确认。旧版已有标记冲突可继续处理。单侧远端更新在通过保护检查和本机备份校验后可自动应用。只在当前设备、当前绑定内提供备份预览与导出。成功同步时清理已解决超过 30 天的新版记录，未决和旧记录保留。
- 使用模拟宿主、网络、IndexedDB 和临时本地 Git 仓库验证。未运行真实 Obsidian、系统输入法、移动文件选择器或在线同步。同步不再删除本地文件，现有文件仅允许经过核验的原生 Vault.process 修改 Markdown。其他覆盖保持待审，先导出再手动处理。网络请求发出后无法撤销。旧草稿无法枚举，升级设备需先核对旧栏目。状态保存成功后才更新内存基线。完整恢复仍依赖独立备份。

## English

- The existing scan supplies timestamps for a five-minute hold in both directions. The next eligible run rechecks each file. Manual mode requires another manual run.
- Editing, saving and recognized drafts take priority. Deferred files keep their baseline. Unrelated work can continue unless targeting or review is unsafe. The existing review thresholds remain more than 100 changed paths or more than 10 deletions.
- Deletion, concurrent edits and same-name creation require explicit decisions. Existing marker conflicts remain supported. A remote-only edit may apply automatically after checks and verified backup. New resolved records expire after 30 days on successful sync. Legacy and unresolved records remain local to this binding.
- Validation used a simulated host, mock network, IndexedDB shim and temporary Git repositories. Live Obsidian, native input methods, mobile downloads and live remote services remain untested. Sync never deletes local files. Existing notes can be updated only through the native [Vault.process contract](https://docs.obsidian.md/Plugins/Vault). Unsupported replacements remain pending. Export and reconcile manually. Requests already dispatched cannot be revoked. Upgraded profiles must check legacy headings because old keys cannot be enumerated. In-memory baselines advance only after durable checkpoints. Keep independent backups.
