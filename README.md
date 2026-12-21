# Daily Folio

[English](README.md) · [简体中文](README.zh-CN.md)

Daily Folio gives your Obsidian daily notes a continuous reading view. Scroll through one day after another, skim a month at a glance, or see what you wrote on the same date in earlier years. Click a section to write where you’re reading.

Each day is still a Markdown file in your vault. You can open today, browse the calendar, and search your journal before writing a word. Daily Folio creates the note on the first save with content.

![Daily Folio overview. The journal, month view, collage, and year-over-year reflections use the same dated Markdown files.](docs/overview.svg)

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

Use **搜索** to search dates or journal text. You can combine a keyword with a section and a date range. Leave the keyword blank to read all matching sections, or expand a highlighted search result to read the matching paragraph in Markdown. Closing search returns you to the same reading position. The palette menu offers five built-in color palettes that adapt to Obsidian’s light or dark appearance, a fully native option, and a focus mode.

## Files and templates

Set the folder and date format in **日记来源**. Formats like `YYYY/YYYY-MM-DD` and `YYYY/MM/YYYY-MM-DD` find notes in year or month subfolders. The preview shows the number of matching notes, their date range, recent examples, and template compatibility. Applying a source changes where Daily Folio reads and writes. Existing files stay in place.

Set your sections under **Settings → Daily Folio → 日记模板 → 编辑模板**. Enter one level-two heading per line. Headings can include emoji and wikilinks. On first setup, Daily Folio looks for headings shared by the most recent notes and falls back to **记录** (Notes) and **随想** (Thoughts). Section settings apply to new notes and how existing notes are displayed.

Use **旧标题别名** in the same dialog to include old headings in search and section filters. Enter one mapping per line, for example `随想 = 每日碎碎念`. Editing and new notes use your current section headings.

The built-in template uses your configured section headings. You can also point **模板文件** at a static Markdown template in the vault. It accepts `{{date}}`. Unsupported placeholders, including Templater expressions, stop note creation.

When you write to an existing note, Daily Folio finds the section by heading and appends a missing section at the end. Use Obsidian’s editor for notes with duplicate headings or unclosed code fences. The file count includes empty notes. The streak uses a local text summary to estimate which days contain an entry.

## Storage and sync

Saved entries are ordinary vault files and sync through your existing setup. Daily Folio keeps a rebuildable summary cache in local IndexedDB and stores preferences and unfinished drafts on the current device. Drafts stay on that device. Daily Folio sends no telemetry.

The community release works on mobile and desktop and uses your existing sync service. It excludes the built-in Git integration. Only the separate desktop build from `npm run pack:plugin` includes optional Git sync.

Optional desktop Git sync requires system Git, a repository rooted at the vault, a same-named upstream branch, and working credentials. Use a private remote you control and a repository whose Git configuration and hooks you trust. Disable other automatic Git tools before enabling it.

About a minute after a save, Daily Folio checks the upstream, then attempts to commit and push the dated notes it wrote. Attachments and edits made directly in Obsidian sync through your usual tools. Staged changes, unrelated files, or a branch mismatch can pause the job. A failed run can leave staged files or an unpushed commit. Use your Git client to inspect the state, pull, or merge.

## Development

Run the following with Node.js 22 or later.

```sh
npm ci
npm test
npm run pack:plugin
```

The installable archive is written to `dist/daily-folio.zip`.

For the community release run `npm run pack:community`. Attach the three files from `dist/community/daily-folio/` to a release tagged with the exact manifest version, without a leading v.

## License

[MIT](LICENSE) © 2026 zhiqli
