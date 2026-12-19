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

Daily Folio looks in `daily/` by default. To use another folder, open **Settings → Daily Folio → 日记目录**, enter a vault-relative path, and click **应用** (Apply). Your files stay where they are.

Daily Notes, Daily Notes Editor, Dataview, and Templater are optional. To keep today’s file from being created on startup, disable automatic daily-note creation in other plugins on each device. If your daily-note shortcut also creates files, bind it to **Daily Folio → 写今天** instead.

## Read and write

| View                 | What you can do                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Journal · 日记流** | Read full entries in a continuous scroll with Obsidian’s Markdown rendering and link previews. Click a section or its text to edit it in place. Click the date to open the original note.                                |
| **Month · 月览**     | Skim up to three lines per day, with empty sections and template headings omitted. Select an entry to return to that day in the journal.                                                                                 |
| **Collage · 拼贴**   | Browse the month as cards with text and images. Scroll within a card to read a longer entry.                                                                                                                             |
| **Insights · 洞察**  | Jump to a day from the 20-week activity grid, check your streak, or open a random entry. **历史上的今天** shows entries from the same month and day in earlier years. On narrow screens, open Insights from the toolbar. |

Click **今天** beside Search to return to today. Run **Daily Folio → 写今天** to open a draft for today, or click a section on the date you want to edit. Press <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>Enter</kbd> to save. <kbd>Esc</kbd> closes the editor and keeps the draft on this device. Reopen the same date and section to resume. If the source note changes while you’re editing, Daily Folio keeps the draft and asks you to check the note before saving.

The **待办** (Tasks) panel shows open Markdown tasks from the last 30 days, including today. Older tasks stay in their notes. Check one off to update its source note, or use **+** to add a task to today.

Use the image button beside a date to choose a cover from your vault, import one, or paste it from the clipboard. The note stores the cover link in a Markdown property, such as `folio-cover: "[[photos/lake.jpg]]"`. For a date without a note, the selection stays on this device until the first save. You can also insert or paste images into the inline editor. Imported images are saved as vault attachments when inserted.

Journal search matches dates and the first 240 characters of each section. Use Obsidian search for full-text queries. The palette menu offers five built-in themes, an option to follow Obsidian’s theme, and a focus mode.

## Files and templates

Daily Folio reads files named `YYYY-MM-DD.md` directly inside the selected folder. Point it at your existing journals to start reading.

Set your sections under **Settings → Daily Folio → 日记栏目 → 编辑栏目**. Enter one level-two heading per line. Headings can include emoji and wikilinks. On first setup, Daily Folio looks for headings shared by the most recent notes and falls back to **记录** (Notes) and **随想** (Thoughts). Section settings apply to new notes and how existing notes are displayed.

The built-in template uses your configured section headings. You can also point **模板文件** at a static Markdown template in the vault. It accepts `{{date}}`. Unsupported placeholders, including Templater expressions, stop note creation.

When you write to an existing note, Daily Folio finds the section by heading and appends a missing section at the end. Use Obsidian’s editor for notes with duplicate headings or unclosed code fences. The file count includes empty notes. The streak uses a local text summary to estimate which days contain an entry.

## Storage and sync

Saved entries are ordinary vault files and sync through your existing setup. Daily Folio keeps a rebuildable summary cache in local IndexedDB and stores preferences and unfinished drafts on the current device. Drafts stay on that device. Daily Folio sends no telemetry.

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
