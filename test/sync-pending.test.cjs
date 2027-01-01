const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { JSDOM } = require("jsdom");
require("fake-indexeddb/auto");
const bundle = fs.readFileSync(process.env.FOLIO_BUNDLE || "main.js", "utf8");
const path = "2026-12-29.md",
  old = "昨日🌙\n",
  draft = "新稿，甲乙\n",
  incoming = "云端\n";
const noop = () => {};
for (const mobile of [false, true])
  for (const journal of [false, true])
    for (const close of [false, true])
      for (const action of [
        "delete",
        "overwrite",
        ...(close ? ["state", "ack", "draft"] : []),
      ]) {
        test(
          [
            mobile ? "mobile" : "desktop",
            journal ? "journal" : "markdown",
            close ? "closed" : "open",
            action,
            "pending across restart",
          ].join(" "),
          async (t) => {
            const { window } = new JSDOM("<main/>", {
              pretendToBeVisual: true,
            });
            global.window = window;
            const doc = window.document;
            const stub = class {};
            class Vault {
              async process(file, update) {
                const next = update(disk);
                writes.push("atomic");
                disk = next;
                return next;
              }
            }
            const fake = {
              Vault,
              Plugin: stub,
              Modal: stub,
              Notice: stub,
              ItemView: stub,
              PluginSettingTab: stub,
              Platform: { isMobile: mobile },
              setIcon: noop,
            };
            const {
              DailyFolio,
              Folio,
              DeviceStore,
              SyncController,
              encode,
              blobId,
            } = new Function(
              "module",
              "require",
              bundle +
                "\nreturn {DailyFolio,Folio,DeviceStore,SyncController,encode,blobId}",
            )({}, (name) => (name === "obsidian" ? fake : require(name)));
            const kv = new Map(),
              events = {},
              views = [],
              writes = [];
            const pl = new DailyFolio(),
              binding = crypto.randomUUID();
            let disk = old;
            const unsafe = (method) => async () => {
              writes.push(method);
              throw Error("unsafe " + method);
            };
            const file = { path };
            const vault = Object.assign(new Vault(), {
              configDir: ".obsidian",
              on: (key, fn) => (events[key] = fn),
              offref: noop,
              getFileByPath: () => file,
              process: unsafe("non-atomic process"),
              modifyBinary: unsafe("binary"),
              createBinary: unsafe("create"),
              adapter: {
                exists: async (p) => p === path,
                list: async () => ({ files: [path], folders: [] }),
                stat: async () => ({
                  type: "file",
                  mtime: 1,
                  size: encode(disk).length,
                }),
                readBinary: async () => encode(disk).buffer,
                remove: unsafe("remove"),
                process: unsafe("adapter process"),
                writeBinary: unsafe("write"),
              },
            });
            pl.app = {
              vault,
              fileManager: { trashFile: unsafe("trash") },
              loadLocalStorage: (k) => structuredClone(kv.get(k)),
              saveLocalStorage: (k, v) => kv.set(k, structuredClone(v)),
              workspace: {
                containerEl: doc.body,
                getLeavesOfType: (type) =>
                  type === (journal ? "daily-folio" : "markdown") ? views : [],
                on: vault.on,
                offref: noop,
              },
            };
            pl.opts = { sections: ["日记"] };
            pl.catalog = { source: { key: () => true } };
            pl.addCommand = pl.removeCommand = noop;
            pl.addStatusBarItem = () =>
              Object.assign(doc.createElement("i"), {
                addClass: noop,
                empty: noop,
                toggleClass: noop,
              });
            const sync = (pl.sync = new SyncController(pl));
            const id = await blobId(encode(old)),
              other = await blobId(encode(incoming));
            const remote = new Map(action === "delete" ? [] : [[path, other]]);
            sync.state.initialized = true;
            sync.state.base.set(path, id);
            const store = (sync.store = new DeviceStore(binding));
            await store.save(sync.state);
            Object.assign(sync.c, {
              enabled: true,
              automatic: true,
              confirmed: true,
              mobileData: true,
              binding,
            });
            sync.persist();
            sync.ready = true;
            sync.watch();
            t.after(() => {
              pl.sync.unload();
              window.close();
            });
            sync.connection = async () => ({
              safe: async () => {},
              remote: {
                snapshot: async () => ({ head: "head", files: remote }),
                read: async () => encode(incoming),
                verifyHead: async () => {},
                publish: unsafe("publish"),
              },
            });
            if (action === "draft") {
              const key = "daily-folio-section:" + path + ":heading:旧栏目";
              kv.set(key, { initial: old, text: draft });
              pl.draftTitles.add("旧栏目");
              pl.opts = {
                sections: ["新栏目"],
                aliases: [],
                nativeEditor: !journal,
              };
              sync.trigger("manual");
              await sync.running;
              assert(sync.waiting.has(path));
              assert.equal(sync.waiting.get(path), "文件已打开或有草稿");
              assert.equal(disk, old);
              assert.equal(sync.state.base.get(path), id);
              pl.opts.aliases = [["新栏目", "旧栏目"]];
              pl.draftTitles.clear();
              assert(pl.protectedEditor(path));
              assert.equal(pl.findLegacyDraft(path, "旧栏目"), draft);
              pl.opts.aliases = [];
              assert(pl.protectedEditor(path));
              sync.trigger("manual");
              await sync.running;
              assert(sync.waiting.has(path));
              assert.equal(kv.get(key).text, draft);
              assert.deepEqual(writes, []);
              assert.equal(disk, old);
              assert.equal(remote.get(path), other);
              return;
            }
            if (action === "state" || action === "ack") {
              delete vault.process;
              const connection = await sync.connection();
              sync.connection = async () => connection;
              let uploads = 0;
              if (action === "state") {
                const good = store.save.bind(store);
                store.save = async (checkpoint) => {
                  assert.equal(checkpoint.base.get(path), other);
                  assert.notEqual(checkpoint.base, sync.state.base);
                  assert.equal(sync.state.base.get(path), id);
                  events.modify({ path: "other.md" });
                  throw Error("状态保存失败");
                };
                for (let attempt = 0; attempt < 2; attempt++) {
                  sync.trigger("manual");
                  await sync.running;
                  assert.equal(sync.status, "待同步");
                  assert.equal(disk, incoming);
                  assert.equal(sync.state.base.get(path), id);
                  assert.equal((await store.load()).base.get(path), id);
                  assert(sync.changed.has("other.md"));
                  assert(sync.changed.has("*"));
                }
                assert.deepEqual(writes, ["atomic"]);
                store.save = good;
                // Recovery in the same session must not repeat the download.
                sync.trigger("manual");
                await sync.running;
                assert.equal(sync.status, "已同步");
                assert.equal(sync.label, "已同步");
                assert.equal(sync.state.base.get(path), other);
                assert.equal((await store.load()).base.get(path), other);
                assert.deepEqual(writes, ["atomic"]);
              } else {
                disk = draft;
                remote.set(path, id);
                connection.remote.publish = async (
                  head,
                  changes,
                  load,
                  _,
                  validate,
                ) => {
                  assert.equal(
                    new TextDecoder().decode(await load(path)),
                    draft,
                  );
                  await validate();
                  remote.set(path, changes.get(path));
                  uploads++;
                  throw Error("回包前断网");
                };
                sync.trigger("manual");
                await sync.running;
                assert.equal(sync.status, "待同步");
                assert.equal(sync.state.base.get(path), id);
                assert.equal((await store.load()).base.get(path), id);
                assert.equal(uploads, 1);
              }
              sync.unload();
              await store.close();
              const next = (pl.sync = new SyncController(pl));
              next.connection = sync.connection;
              next.start();
              for (let n = 0; n < 100 && !next.ready; n++)
                await new Promise((r) => setTimeout(r, 2));
              await next.running;
              assert(next.ready);
              assert.equal(next.label, "已同步");
              const expected = await blobId(encode(disk));
              assert.equal(remote.get(path), expected);
              assert.equal(next.state.base.get(path), expected);
              assert.equal((await next.store.load()).base.get(path), expected);
              assert.equal(uploads, action === "ack" ? 1 : 0);
              assert.equal(writes.length, action === "state" ? 1 : 0);
              return;
            }
            let reviews = 0;
            sync.ui.reviewRisks = async (rows) => {
              assert.equal(rows[0].manualOnly, true);
              reviews++;
              // Insert immediately before admitting a stale remote choice. No write hook
              // may have to fire to make the new text observable.
              const view = journal
                ? Object.assign(Object.create(Folio.prototype), {
                    opening: new Set(),
                    active: { d: path },
                    p: { path: (x) => x },
                  })
                : { file, editor: { getValue: () => draft } };
              view.containerEl = doc.body;
              views.push({ view });
              disk = draft;
              events["file-open"](file);
              events["editor-change"](null, { file });
              events.modify(file);
              if (close) views.length = 0;
              return new Map([[path, "remote"]]);
            };
            sync.trigger("manual");
            await sync.running;
            assert.equal(reviews, 1);
            assert.equal(disk, draft);
            assert.deepEqual(writes, []);
            assert.equal(
              remote.get(path),
              action === "delete" ? undefined : other,
            );
            assert.equal(sync.label, "待审查");
            assert.notEqual(sync.status, "已同步");
            assert.equal((await store.load()).base.get(path), id);
            assert(sync.changed.has(path));
            const copies = await store.listBackups();
            assert.equal(copies.length, 2);
            assert(copies.every((x) => !x.resolved));
            sync.unload();
            await store.close();
            const next = (pl.sync = new SyncController(pl));
            next.connection = sync.connection;
            next.start();
            for (let n = 0; n < 100 && !next.ready; n++)
              await new Promise((r) => setTimeout(r, 2));
            assert(next.ready);
            await next.running;
            assert.notEqual(next.label, "已同步");
            assert.equal(next.state.base.get(path), id);
            assert(next.waiting.has(path));
            next.trigger("timer");
            await next.running;
            assert(next.waiting.has(path));
            assert.equal(next.state.base.get(path), id);
            assert(!next.busy);
            assert.equal(disk, draft);
            assert.deepEqual(writes, []);
          },
        );
      }
