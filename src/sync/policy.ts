export type Trigger =
  "start" | "manual" | "timer" | "change" | "online" | "focus" | "hide";
export function wifiAllowed(mobile: boolean, cellular: boolean, type?: string) {
  return !mobile || cellular || type === "wifi" || type === "ethernet";
}
export class Policy {
  manual = false;
  failures = 0;
  retryAt = 0;
  auth = false;
  get offline() {
    return this.manual || this.failures >= 2;
  }
  allow(trigger: Trigger, now = Date.now()) {
    if (this.auth || now < this.retryAt) return false;
    if (trigger === "manual") return true;
    if (this.manual) return false;
    return this.failures < 2 || trigger === "online" || trigger === "start";
  }
  success() {
    this.failures = 0;
    this.retryAt = 0;
  }
  timeout() {
    this.failures++;
  }
}
