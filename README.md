# Daily Folio

[English](README.md) · [简体中文](README.zh-CN.md)

Daily Folio gives your Obsidian daily notes a continuous reading view. Scroll through one day after another, skim a month at a glance, or see what you wrote on the same date in earlier years. Click a section to write where you’re reading.

Each day is still a Markdown file in your vault. You can open today, browse the calendar, and search your journal before writing a word. Daily Folio creates the note on the first save with content.

<a href="https://cdn.jsdelivr.net/gh/zhiqli/obsidian-daily-folio@main/docs/daily-folio-landing.mp4">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/daily-folio-cover.jpg">
    <img src="docs/daily-folio-preview.gif" alt="Daily Folio demo in Chinese. Write a daily note, revisit past entries, continue on iPhone and sync with GitHub." width="100%">
  </picture>
</a>

[Watch the demo with sound · 50 seconds · 1080p](https://cdn.jsdelivr.net/gh/zhiqli/obsidian-daily-folio@main/docs/daily-folio-landing.mp4) · [Download MP4](https://raw.githubusercontent.com/zhiqli/obsidian-daily-folio/main/docs/daily-folio-landing.mp4)

## Install

1. Download the [repository ZIP](https://github.com/zhiqli/obsidian-daily-folio/archive/refs/heads/main.zip) and extract `manifest.json`, `main.js`, and `styles.css` from its root.
2. Put the three files in `<vault>/.obsidian/plugins/daily-folio/`. The folder name must match the plugin ID, `daily-folio`.
3. Restart Obsidian and enable **Daily Folio** under **Community plugins**. Requires Obsidian 1.8.7 or later.
4. Click the heart-calendar icon or run **Daily Folio → 打开拾日** from the command palette. The plugin’s controls are currently in Chinese.

Daily Folio looks in `daily/` by default. On first open, **日记来源** previews the notes that match your Obsidian Daily Notes settings. You can reopen it from the palette menu or from **Settings → Daily Folio → 日记来源**.

Daily Notes, Daily Notes Editor, Dataview, and Templater are optional. To keep today’s file from being created on startup, disable automatic daily-note creation in other plugins on each device. If your daily-note shortcut also creates files, bind it to **Daily Folio → 写今天** instead.

## Read and write

| View                 | What you can do                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Journal · 日记流** | Read full entries in a continuous scroll with Obsidian’s Markdown rendering and link previews. Click a section or its text to edit it in place. Click the date to open the original note.                                |
| **Month · 月览**     | Skim up to three lines per day, with empty sections and template headings omitted. Select an entry to return to that day in the journal.                                                                                 |
| **Collage · 拼贴**   | Browse the month as cards with text and images. Scroll within a card to read a longer entry.                                                                                                                             |
| **Insights · 洞察**  | Jump to a day from the 20-week activity grid, check your streak, or open a random entry. **历史上的今天** shows entries from the same month and day in earlier years. On narrow screens, open Insights from the toolbar. |

The **历史上的今天** cards show an excerpt and the saved cover, when available. Select **阅读全文** to read the full entry. **往年这一周** looks three days before and after that date in each previous year.

Click a blank area in the journal view or the month heading to open the calendar. Click **今天** beside Search to return to today. Run **Daily Folio → 写今天** to open a draft for today, or click a section on the date you want to edit. Press <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>Enter</kbd> to save. <kbd>Esc</kbd> closes the editor and keeps the draft on this device. Reopen the same date and section to resume. If the source note changes while you’re editing, Daily Folio keeps the draft and asks you to check the note before saving.

Press **Enter** to continue lists, tasks and block quotes, or press it on an empty item to exit. **Shift + Enter** inserts a plain line break. **Tab / Shift + Tab** indent or outdent one or more lines. Narrow screens have indent controls below the editor. The view reads the vault’s tab and indentation preferences when opened.

For Live Preview and editor extensions, enable **Settings → Daily Folio → 使用原生编辑器**. Existing sections open in a native Obsidian tab with the cursor at the end of the section and Obsidian handles saving. New notes, missing sections and local drafts still open inline.

While editing, type `[[` to find vault notes, aliases, and attachments. Use the arrow keys to select a result, then press <kbd>Enter</kbd> or <kbd>Tab</kbd> to insert the wikilink. Type `[[Note#` for headings or `[[Note#^` for existing block IDs.

The badge on Insights counts overdue tasks. Daily Folio recognizes 📅 YYYY-MM-DD and [due:: YYYY-MM-DD] and lists the longest overdue first. Reminders appear inside the plugin starting the day after the deadline in local time. Narrow screens use a two-row toolbar, full-width entries, and single-column collage.

The **待办** (Tasks) panel shows unchecked or in-progress Markdown tasks from the last 30 days, including today. Use **+** to choose a section and set the status, priority, dates, recurrence, tags, task ID, dependencies and completion action. Fields can be saved in Tasks Emoji or Dataview format. When the Tasks plugin is enabled, **用 Tasks 新建** opens its own editor with its configured settings, and checking a task off uses Tasks to handle recurrence and completion actions.

Use the image button beside a date to choose a cover from your vault, import one, or paste it from the clipboard. The note stores the cover link in a Markdown property, such as `folio-cover: "[[photos/lake.jpg]]"`. For a date without a note, the selection stays on this device until the first save. You can also insert or paste images into the inline editor. Imported images are saved as vault attachments when inserted.

New cover imports and pastes default to `file/daily-cover/`. Change **题图保存目录** in Daily Folio settings on each device to choose a different vault folder. Existing images stay in place. Inline images use the Obsidian attachment location, falling back to `file/` if it points to the vault root.

Use **搜索** to search dates or journal text. You can combine a keyword with a section and a date range. Leave the keyword blank to read all matching sections, or expand a highlighted search result to read the matching paragraph in Markdown. Closing search returns you to the same reading position. The palette menu offers five built-in color palettes that adapt to Obsidian’s light or dark appearance, a fully native option, and a focus mode.

Use **定位此段** or **定位此块** to jump to the source, usually in a new tab. A uniquely matching unsaved editor can be reused. Choose **返回搜索结果** to return to the filtered results. Obsidian may normalize CRLF to LF when opening a note.

## Files and templates

Set the folder and date format in **日记来源**. Formats like `YYYY/YYYY-MM-DD` and `YYYY/MM/YYYY-MM-DD` find notes in year or month subfolders. The preview shows the number of matching notes, their date range, recent examples, and template compatibility. Applying a source changes where Daily Folio reads and writes. Existing files stay in place.

Set your sections under **Settings → Daily Folio → 日记模板 → 编辑模板**. Enter one level-two heading per line. Headings can include emoji and wikilinks. Sections are optional. Leave both sections and the template path blank to write plain Markdown without added headings or frontmatter. Section settings apply to new notes and how existing notes are displayed.

Use **旧标题别名** in the same dialog to include old headings in search and section filters. Enter one mapping per line, for example `随想 = 每日碎碎念`. Editing and new notes use your current section headings.

The built-in template uses your configured section headings. You can also point **模板文件** at a static Markdown template in the vault. It accepts `{{date}}`. Unsupported placeholders, including Templater expressions, stop note creation.

**Static compatibility mode (0.8.6)** is opt-in for either or both of these exact top-level YAML values. Choose **使用静态兼容模式** in the picker. This choice stays on this device and resets when you replace or clear the path.

```yaml
---
type: 日记
date: <% moment(tp.file.title,'YYYY-MM-DD').format("dddd, MMMM DD, YYYY") %>
weather: <%tp.file.include("[[weather]]")%>
---
```

Daily Folio rereads the template before creation and substitutes the journal date (YYYY-MM-DD) and a blank weather field in memory. It leaves the original and existing entries alone, runs no commands and never includes the weather note. Existing automatic weather settings may fill today’s field after saving, never a past date. Duplicate keys, other commands and unsupported variables block conversion. Select the diagnostic text or copy it with its vault-relative path, available line numbers and suggestions. Check the path before sharing.

Browse folders under **模板文件**, search the entire vault by name or path, or enter the path under **高级**. The picker starts in the saved template’s folder, then tries the core Templates folder and a unique top-level Template or Templates folder (case-insensitive). Canceling preserves the previous selection. Choose separately on each device. Restricted markers in examples and code blocks also block creation. Keep the original and edit a static copy using the reported line numbers.

Blank template compatibility applies only to new notes. Download the original template before first opening the vault after upgrading. Body-only creation with sections preserved requires working local storage and a previously configured template verified as empty or whitespace-only when the vault first becomes ready. New selections require content. Each time you successfully save a new note using a compatible blank template, you’ll see “日记已保存。旧模板为空，本次仅写入正文。” (“Note saved. The previous template is blank, so only the body was written.”)

Detected edits or replacements, successful reselection and clearing the path end compatibility. Changes while disabled and some same-name replacements may go undetected. Other blank templates block creation. Clearing the path restores configured sections and keeps the file.

If the check cannot be saved, restore local storage and verify the template or clear its path before restarting. If none of the migration check results were saved locally and you fully quit Obsidian, the next launch may mistake a template that became blank later for one that was already blank at upgrade. If the template changes between the final check and note creation, Daily Folio may use the content it checked.

When you write to an existing note, Daily Folio finds the section by heading and appends a missing section at the end. Use Obsidian’s editor for notes with duplicate headings or unclosed code fences. The file count includes empty notes. The streak uses a local text summary to estimate which days contain an entry.

## Weather and memories

The timeline and anniversary cards read the note’s `weather` property. Anniversary excerpts use Obsidian’s Markdown renderer. Select **阅读全文** for the complete entry.

Live weather is off by default. Choose a city from the weather icon next to today’s date or in settings. [Open-Meteo](https://open-meteo.com/) receives search terms and the selected city’s coordinates. The plugin does not request device location or share note content with the weather service. The city preference is local and readings refresh every half hour. Saving today’s entry in Daily Folio automatically fills an empty `weather` property with the city, conditions and temperature. This property syncs with the note. Existing weather and other dates are left alone. A failed weather request does not block saving. Turn off **自动记录天气** to record weather manually using **记录到今日日记**.

## Storage and sync

Saved entries are ordinary vault files and sync through your existing setup. Daily Folio keeps a rebuildable summary cache in local IndexedDB and stores preferences and unfinished drafts on the current device. Drafts stay on that device. Daily Folio sends no telemetry.

### Optional GitHub sync

Automatic sync coalesces focus, visibility and reconnect notifications. A check normally suppresses repeated notifications for 30 seconds. Invalid timer intervals reset to five minutes. Excluded files do not trigger sync. After writing a file, Daily Folio checks its contents and subsequent edits before clearing duplicate notifications. New edits stay queued. The count remains unverified until scanning completes.

The next automatic or manual sync rechecks older records. A trusted common version still takes precedence for one-sided sync and three-way merges. For differing Markdown versions with a missing or unverified baseline, Daily Folio compares the local modification time with the commit time for the remote file. The newer version wins even when shorter. Sync backs up the replaced version. Copying files, rewriting history or clock skew can affect this choice. Keep independent backups.

History is scoped to the file path at the scanned commit. Unrelated branch updates do not date the file. GitHub also checks the path and blob in the matching commit. Each scan checks up to ten candidate paths. Later edits may change either hash. A 0.8.13 interruption flag can be reconsidered for a completed text review with an empty queue and matching versions. Session failures, armed scans and unverified sync writes remain protected. If independent guards were lost, the old flag alone cannot distinguish a false alarm from a real interruption. Interrupted protection writes, ties within a second, invalid or missing times, excess candidates and unverifiable versions require review. Automatic sync retains its five-minute cooldown. Choose 立即同步 to check sooner.

Deleting the IndexedDB original index can hide late writes to retained files. Originals consume disk space indefinitely and are read before and after each run. If all protection writes fail, restarting can apply a stale baseline to a revert. Check both versions offline even when an overwrite backup exists.

Selecting a pending file during a background check queues a fresh review after the check finishes. Background sync notifies you once per unchanged set of pending versions in the current session. Open the cloud icon and choose a file under 需确认 N 项. Choose versions or merge eligible text in a single dialog, then confirm. Check the status panel for failure details.

On restart, Daily Folio rereads files and compares both sides with the saved common version. One-sided additions, edits and deletions sync automatically. Non-overlapping Markdown edits merge automatically. A fresh scan replaces obsolete queue and review entries. If a failed checkpoint left no recovery evidence, a revert can look like an edit on the other side. Keep independent backups. Interrupted scans or storage failures may still require review.

Manual sync can upload an open Markdown or Daily Folio note when only the local file changed and every editor matches the saved file. Sync reads the file again and checks all editors before publishing. Typing, IME composition, unsaved text, pending saves, drafts and unverifiable states defer the upload with a reason. Automatic sync still skips open notes. Save and close affected editors before reviewing incoming changes, deletions or overwrites.

After a token refresh, Daily Folio checks the remote branch, disk contents and editor state again. If a version changed, sync stops before publishing. Sync again to review the latest differences. Empty tabs and deferred views no longer block the vault. Open and opening editors protect their own notes, and recognized drafts remain protected. After a hot reload, older editors identify pending loads only by request number. Other notes edited in that session may also wait until loading finishes. If the target cannot be identified, sync pauses. Retry after loading finishes. Until a scan verifies the count, sync shows 数量待核实 (count pending verification) and keeps queued paths for comparison. Cancelling review after a complete scan counts each pending path once and preserves unresolved risks and new changes.

**Writing protection in 0.8.14** New connections start in manual mode. Previously confirmed connections retain their automatic setting. Open the journal cloud icon and select 暂停自动同步 to pause or 开启自动同步 to enable. Local saves continue. 立即同步 runs once without changing that preference. Pausing cannot undo writes already dispatched. If text appears to be missing, copy visible text outside the vault and pause each device. See [installation and recovery](docs/install-0.8.14.md) and [candidate notes](docs/release-0.8.14.md).

Upgrades keep your sync preferences. The next scan recounts changes and deferred files while preserving pending reviews. The host cannot list drafts under unknown former headings. Unrecognized drafts are missing from local backups and cannot protect their files automatically. Keys and text stay on this device. Avoid clearing local storage. Optionally use 同步状态 → 查找历史草稿 with the path and previous heading to find and index a draft for protection.

Automatic sync waits five minutes after the last file change in both directions. Manual sync (立即同步) ignores that cooldown and immediately syncs every safely processable local change and pending remote change, then clears the completed cooldown records. Active input, saves in progress, IME composition and recognized drafts remain protected and are skipped with the reason shown, even during manual runs. Save and close the editor or export drafts first. Check the device clock if a timestamp looks invalid.

Sync is off by default. Enable **Settings → Daily Folio → 启用 GitHub 同步** and select **开始配置** on each device. Confirm the repository, branch, exclusions and first comparison. The scope includes **all non-excluded vault files**, including attachments and changes saved outside Daily Folio. Use a private test repository you control. The previous journal-only permission does not enable this feature.

- Vaults without a Git working tree open the GitHub API sign-in flow directly. [Install Daily Folio](https://github.com/apps/daily-folio/installations/new) on the selected repository and sign in using its device code. Alternatively, skip installation and use a [fine-grained token](https://github.com/settings/personal-access-tokens/new?name=Daily+Folio&contents=write) with Contents read/write on just that repository. API credentials use Obsidian secret storage (1.11.4+), which other plugins may access. Only install trusted plugins.
- On desktop, Daily Folio detects a .git directory or file at the vault root and uses system Git to read the upstream automatically. The vault must be the repository root with working credentials, a configured commit identity and trusted Git configuration and hooks. Without an upstream, Daily Folio checks the same-named branch on the sole remote without editing Git configuration. For multiple remotes, set a same-named upstream first. Resolve staged changes, pending merges and unpushed local commits in Git first. Mobile devices cannot run system Git. Keep the existing .git metadata intact.
- Choose a repository and branch from the dropdowns. Review the automatic preview and click **确认同步**. Select the repository name to open sync status, then select the repository and branch to change branches. Choose **合并** to merge. Keeping local files can delete remote-only files. The initial download includes the current snapshot without history. Default exclusions include plugins, workspace and device settings. Additional local rules and .gitignore apply. Git ignore rules alone do not untrack files.
- Open the journal cloud icon or settings summary for progress. 收起 hides details while work continues. Canceling stops the run without undoing completed writes. Review the scope on first sync and after changing exclusions. Later background runs pause for more than 10 deletions or more than 100 differing paths. Select 待审查 to review and merge. Closing keeps the pause. Changes during review require fresh confirmation. One-time cellular approval applies only to the current task.
- When automatic sync is enabled, foreground checks default to five minutes. Edits are grouped for 30 seconds on Mac and three seconds on iPhone. Mobile defaults to Wi-Fi only. If network type is unknown, allow one sync or enable mobile data. On iPhone, keep Obsidian in the foreground during the initial download. If interrupted, sync again in the same vault to skip identical files. For GitHub API file transfers, the timeout is the larger of your configured value and a size-based allowance of 30–180 seconds. Up to four small files (512 KiB or less) can download together. A transient download failure retries up to four times with increasing delays before the sync stops. Two consecutive syncs ending in timeout pause automatic retries. Reconnect from the sync icon.
- For overlapping edits, delete/edit conflicts or unsafe replacements, choose 立即同步. One dialog offers safe choices for each file. Keep the local or remote version, or merge compatible text conflicts with the local block first. Background sync defers conflicts and continues with unrelated safe changes. Sync verifies backups before destructive changes. Existing Markdown uses native Vault.process. Local deletions and attachment replacements first move the old file to the excluded .daily-folio-sync directory for verification. Daily Folio records both paths and retains the original indefinitely because other processes may still write to it. Each sync checks retained files before and after processing. If a late write is detected, export it from 同步状态 → 本机备份 and review it before clicking 已核对并保留当前文件状态. Acknowledging retains the current file state without restoring the late draft. Preserve the directory and local storage. Disk usage and scan time can grow. Unsafe host operations remain blocked. Use 解决同步冲突 for older marker conflicts. Under 同步状态 → 本机备份, search by path, preview and download a copy outside the vault before manual recovery. Backups use local IndexedDB for this connection. Successful syncs prune resolved new records after 30 days. Unresolved and legacy records remain. Export before disconnecting or rebinding and keep independent backups. Turning sync off does not revoke access on GitHub. Sync skips symlinks tracked upstream and paths with leading or trailing whitespace in any component. Regular target files sync under their own paths. Git LFS and submodules are unsupported.

## Development

Run the following with Node.js 22 or later.

```sh
npm ci
npm run lint
npm test
npm run pack:plugin
```

The installable archive is written to `dist/daily-folio.zip`.

For the community release run `npm run pack:community`. Attach the three files from `dist/community/daily-folio/` to a release tagged with the exact manifest version, without a leading v.

## License

[MIT](LICENSE) © 2026 zhiqli
