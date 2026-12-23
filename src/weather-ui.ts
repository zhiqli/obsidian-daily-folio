import { Modal, Notice, requestUrl, TFile } from "obsidian";
import type DailyFolio from "./main";
import { day } from "./core";
import { cities, savedWeather, type City } from "./weather";

export async function weatherRequest(url: string): Promise<unknown> {
  let timeout: number | undefined;
  try {
    const response = await Promise.race([
      requestUrl({ url }),
      new Promise<never>((_, reject) => {
        timeout = window.setTimeout(() => reject(Error("天气请求超时")), 10000);
      }),
    ]);
    return JSON.parse(response.text) as unknown;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function weatherSettings(p: DailyFolio, changed?: () => void) {
  const m = new Modal(p.app);
  m.setTitle("天气");
  const el = m.contentEl;
  el.addClass("df-weather-settings");
  const city = p.opts.city;
  const choose = (next: City | null) => {
    p.opts.city = next;
    p.weather.clear();
    p.save();
    changed?.();
    m.close();
  };
  if (city) {
    const current = el.createDiv();
    const info = current.createEl("strong", {
      text: city.name + " · 正在获取天气…",
    });
    void p.weather
      .current(city)
      .then(async (now) => {
        if (!info.isConnected) return;
        const summary = [city.name, now.label, now.temperature + "°C"]
          .filter(Boolean)
          .join(" ");
        info.setText(summary);
        const date = day(),
          file = p.app.vault.getAbstractFileByPath(p.path(date));
        if (!(file instanceof TFile)) return;
        const saved = savedWeather(await p.app.vault.cachedRead(file));
        if (saved) {
          current.createEl("small", { text: "今日日记已记录 · " + saved });
          return;
        }
        const save = current.createEl("button", { text: "记录到今日日记" });
        save.onclick = () => {
          save.disabled = true;
          if (day() !== date || p.path(date) !== file.path) {
            new Notice("日期或日记来源已变化，请重新打开");
            return;
          }
          if (p.sync.state.conflicts.has(file.path)) {
            new Notice("请先解决今日日记的同步冲突");
            save.disabled = false;
            return;
          }
          void p.app.fileManager
            .processFrontMatter(file, (data: Record<string, unknown>) => {
              if (data.weather != null && data.weather !== "")
                throw Error("已有天气");
              data.weather = summary;
            })
            .then(() => {
              new Notice("已记录天气");
              m.close();
            })
            .catch(() => {
              new Notice("未写入，请检查日记属性");
              save.disabled = false;
            });
        };
      })
      .catch(() => info.setText(city.name + " · 天气暂不可用"));
  }
  el.createEl("small", {
    text: "手动选城市，不读取设备位置。搜索会发送城市名，显示实时天气会发送城市坐标。仅手动记录时写入日记。",
  });
  const row = el.createDiv({ cls: "df-weather-search" });
  const input = row.createEl("input", {
    type: "search",
    placeholder: "输入城市名",
    attr: { "aria-label": "城市名" },
  });
  const search = row.createEl("button", { text: "搜索城市", cls: "mod-cta" });
  const results = el.createDiv();
  const find = async () => {
    if (search.disabled || !input.value.trim()) return;
    search.disabled = true;
    results.setText("搜索中…");
    try {
      const matches = await cities(input.value, weatherRequest);
      results.empty();
      if (!matches.length) results.setText("未找到城市，请尝试完整名称或拼音");
      for (const c of matches)
        results.createEl("button", {
          text: [c.name, c.region].filter(Boolean).join(" · "),
        }).onclick = () => choose(c);
    } catch {
      results.setText("无法搜索城市，请检查网络后重试");
    } finally {
      search.disabled = false;
    }
  };
  search.onclick = () => void find();
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      void find();
    }
  };
  if (city)
    el.createEl("button", { text: "关闭实时天气" }).onclick = () =>
      choose(null);
  el.createEl("a", {
    text: "天气数据来自 Open-Meteo ↗",
    href: "https://open-meteo.com/",
    attr: { target: "_blank", rel: "noopener noreferrer" },
  });
  m.open();
  input.focus();
  return m;
}
