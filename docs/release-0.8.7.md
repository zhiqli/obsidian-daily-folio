# Daily Folio 0.8.7 · 最终本地候选版

[安装与恢复 / Installation and recovery](install-0.8.7.md)

最终候选包：`daily-folio-0.8.7.zip`（manifest 版本 0.8.7，`isDesktopOnly: false`，桌面和移动端通用），随附校验文件 `daily-folio-0.8.7.zip.sha256`。请在 `dist/` 顶层取包并用 `shasum -a 256 -c daily-folio-0.8.7.zip.sha256`（或计算 SHA-256 与随附文件比对）验证；`dist/not-for-delivery/` 下为旧阻断候选或仅桌面构建，不交付、不用于验收。

- 五分钟双向冷却复用已有扫描时间戳。保存或持续输入延后同步。到期后由下一次允许的检查重算，不保证第五分钟立即运行。自动同步关闭时需手动发起。
- 正在编辑、保存和可识别的草稿优先。待同步文件保留原基线，其他可安全处理的文件继续。无法确定编辑目标、覆盖范围仍有保护项或操作中版本变化时，可能暂停整轮。批量差异超过 100 或涉及删除超过 10 时仍先审查。
- 删除、同名新建、双方修改要逐项确认。旧版已有标记冲突可继续处理。单侧远端更新在通过保护检查和本机备份校验后可自动应用。只在当前设备、当前绑定内提供备份预览与导出。成功同步时清理已解决超过 30 天的新版记录，未决和旧记录保留。
- 同步不删除本地文件：本地删除不再自动移入系统回收站，而是阻止并转待审；删除期间的新稿逐字保留在磁盘、保持待审且不推进基线、不误报已同步。现有 Markdown 仅允许经过核验的原生 `Vault.process` 修改；非原子宿主、现有附件的远端单侧更新或无法保证安全的覆盖会以实际原因（如「远端更新无法安全覆盖」）转待审，只提供当前可用操作，确认按钮不再显示不存在的删除动作。先导出双方版本手动核对。
- 旧版未知栏目草稿：升级后默认暂停 Markdown 并要求核对旧草稿。未查询的旧草稿不会进入本机备份；确认核对后，未查询的旧草稿不再自动保护对应文件；旧键和草稿仍保留在本地存储，日后知道旧栏目名仍可按旧栏目名找回，请勿删除旧键或旧草稿；清空插件本地存储无法恢复。旧名不确定时保持 Markdown 暂停。仅在核对弹窗中显式勾选确认后才解除全量保护。
- 状态保存成功后才更新内存基线；保存失败保留待同步并可在恢复后重试。使用模拟宿主、网络、IndexedDB 和临时本地 Git 仓库验证；未运行真实 Obsidian 宿主、系统输入法、原生撤销、移动文件选择器、系统回收站、跨进程多窗口、真实 GitHub 仓库或在线同步。实现依赖原生 `Vault.prototype.process` 原子性契约，宿主违反该契约时无法检测回调返回后、提交前的插入写入。完整恢复仍依赖库外独立备份。

## English

Final candidate package: `daily-folio-0.8.7.zip` (manifest version 0.8.7, `isDesktopOnly: false`, desktop and mobile), with sidecar `daily-folio-0.8.7.zip.sha256`. Take the package from the top level of `dist/` and verify it with `shasum -a 256 -c daily-folio-0.8.7.zip.sha256` (or compare a computed SHA-256 hash with the sidecar). Everything under `dist/not-for-delivery/` is an old blocked candidate or desktop-only build and is not delivered or valid for acceptance.

- The existing scan supplies timestamps for a five-minute hold in both directions. The next eligible run rechecks each file. Manual mode requires another manual run.
- Editing, saving and recognized drafts take priority. Deferred files keep their baseline. Unrelated work can continue unless targeting or review is unsafe. The existing review thresholds remain more than 100 changed paths or more than 10 deletions.
- Deletion, concurrent edits and same-name creation require explicit decisions. Existing marker conflicts remain supported. A remote-only edit may apply automatically after checks and verified backup. New resolved records expire after 30 days on successful sync. Legacy and unresolved records remain local to this binding.
- Sync never deletes local files: local deletions are no longer sent to the system trash; they are blocked and become pending review. New text saved while a deletion review is open stays verbatim on disk, remains pending, does not advance the baseline and is never reported as synced. Existing notes can be updated only through the verified native `Vault.process` contract. Non-atomic hosts, one-sided remote updates for existing attachments and other replacements that cannot be proven safe become pending review with the actual reason (for example 远端更新无法安全覆盖), offer only available actions, and the confirmation button no longer mentions unavailable deletions. Export both sides and reconcile manually.
- Legacy drafts under unknown headings: after upgrade Markdown stays paused until the legacy draft review is done. Unqueried old drafts are not included in local backups; after the review is confirmed they no longer automatically protect their files. Old keys and drafts remain in local storage and can later be found via 核对旧草稿 if the old heading becomes known; do not delete old keys or drafts; clearing plugin local storage makes them unrecoverable. Keep Markdown sync paused if old names are uncertain. The full hold is lifted only after the explicit acknowledgement checkbox is ticked in the review dialog.
- In-memory baselines advance only after durable checkpoints. Save failures remain pending and can be retried after storage recovers. Validation used simulated hosts, mock network, an IndexedDB shim and temporary Git repositories; live Obsidian hosts, native input methods, native undo, mobile file pickers, system trash, cross-process multi-window use, live GitHub repositories and live sync remain untested. The implementation relies on the native `Vault.prototype.process` atomicity contract; if a host violates it, writes inserted between the transform and commit cannot be detected. Keep independent backups outside the vault.
