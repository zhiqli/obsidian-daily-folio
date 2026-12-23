// Keeping the screen awake is best-effort and must never affect synchronization.
export class SyncScreen {
  private current?: Promise<WakeLockSentinel>;
  private detach?: () => void;

  start(doc: Document) {
    this.stop();
    const acquire = () => {
      this.release();
      if (doc.hidden) return;
      try {
        this.current = doc.defaultView?.navigator.wakeLock?.request("screen");
        void this.current?.catch(() => {});
      } catch {
        // Some mobile webviews expose the API but deny the request.
      }
    };
    doc.addEventListener("visibilitychange", acquire);
    this.detach = () => doc.removeEventListener("visibilitychange", acquire);
    acquire();
  }

  private release() {
    // Even a request that resolves after cancellation must be released.
    const request = this.current;
    this.current = undefined;
    if (request) void request.then((lock) => lock.release()).catch(() => {});
  }

  stop() {
    this.detach?.();
    this.detach = undefined;
    this.release();
  }
}
