import test from "node:test";
import assert from "node:assert/strict";
import { SyncScreen } from "../src/sync/screen";

const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

function fixture(request?: () => Promise<EventTarget>) {
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    defaultView: { navigator: { wakeLock: request ? { request } : undefined } },
  });
  const screen = new SyncScreen();
  const start = () => screen.start(doc as unknown as Document);
  const hide = (hidden: boolean) => {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event("visibilitychange"));
  };
  return { start, hide, screen };
}

test("pending screen requests cannot outlive cancellation or a new session", async () => {
  const pending: Array<(lock: EventTarget) => void> = [];
  const { start, hide, screen } = fixture(
    () => new Promise((resolve) => pending.push(resolve)),
  );
  start();
  for (let i = 0; i < 25; i++) {
    hide(true);
    hide(false);
  }
  screen.stop();
  start();
  const released = new Set<number>();
  const lock = (id: number) =>
    Object.assign(new EventTarget(), {
      release: async () => {
        released.add(id);
      },
    });
  pending[26](lock(26));
  for (let i = 25; i >= 0; i--) pending[i](lock(i));
  await tick();
  assert.equal(released.size, 26);
  assert(!released.has(26));
  screen.stop();
  hide(true);
  hide(false);
  await tick();
  assert.equal(pending.length, 27);
  assert.equal(released.size, 27);
});
test("unavailable or rejected wake locks never interrupt transfers", async () => {
  for (const request of [
    undefined,
    async () => {
      throw Error("denied");
    },
    () => {
      throw Error("unsupported");
    },
  ]) {
    const { start, screen } = fixture(request);
    start();
    await tick();
    screen.stop();
  }
});
