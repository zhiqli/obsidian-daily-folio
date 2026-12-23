import { metadata } from "./covers";

export const weatherSlot = () => Math.floor(Date.now() / 1800000);
export type City = {
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
export type Conditions = { label: string; icon: string; temperature: number };
type Get = (url: string) => Promise<unknown>;

export function weatherSummary(city: City, now: Conditions) {
  return [city.name, now.label, now.temperature + "°C"]
    .filter(Boolean)
    .join(" ");
}

export function savedWeather(raw: string) {
  const value = (metadata(raw) || "")
    .match(/^weather:[ \t]*([^\r\n]*)/m)?.[1]
    .trim();
  if (!value || /^(?:#|[|>]|null$|~$)/i.test(value)) return "";
  return value.replace(/^(['"])(.*)\1$/, "$2").trim();
}

export function conditions(code: number, night: boolean) {
  if (code === 0) return { label: "晴", icon: night ? "moon" : "sun" };
  if (code === 1 || code === 2)
    return {
      label: code === 1 ? "晴间多云" : "多云",
      icon: night ? "cloud-moon" : "cloud-sun",
    };
  if (code === 3) return { label: "阴", icon: "cloud" };
  if ([45, 48].includes(code)) return { label: "雾", icon: "cloud-fog" };
  if ([51, 53, 55].includes(code))
    return { label: "毛毛雨", icon: "cloud-drizzle" };
  if ([56, 57, 66, 67].includes(code))
    return { label: "冻雨", icon: "cloud-hail" };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { label: "雪", icon: "cloud-snow" };
  if ([95, 96, 99].includes(code))
    return { label: "雷暴", icon: "cloud-lightning" };
  if ([61, 63, 65, 80, 81, 82].includes(code))
    return {
      label:
        code >= 80
          ? "阵雨"
          : code === 61
            ? "小雨"
            : code === 63
              ? "中雨"
              : "大雨",
      icon: "cloud-rain",
    };
  return { label: "", icon: "thermometer" };
}

export async function cities(query: string, get: Get): Promise<City[]> {
  const data = (await get(
    "https://geocoding-api.open-meteo.com/v1/search?language=zh&count=6&name=" +
      encodeURIComponent(query.trim()),
  )) as {
    results?: {
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }[];
  };
  return (data.results ?? [])
    .filter(
      (c) =>
        c.name && Number.isFinite(c.latitude) && Number.isFinite(c.longitude),
    )
    .map((c) => ({
      name: c.name,
      region: [c.admin1, c.country].filter(Boolean).join(" · "),
      latitude: c.latitude,
      longitude: c.longitude,
    }));
}

export class Weather {
  private cache?: { key: string; until: number; value: Promise<Conditions> };
  constructor(private get: Get) {}
  current(city: City) {
    const key = city.latitude + "," + city.longitude;
    if (this.cache?.key === key && Date.now() < this.cache.until)
      return this.cache.value;
    const value = this.load(city);
    const entry = (this.cache = {
      key,
      until: (weatherSlot() + 1) * 1800000,
      value,
    });
    void value.catch(() => {
      entry.until = Date.now() + 60000;
    });
    return value;
  }
  clear() {
    this.cache = undefined;
  }
  private async load(city: City) {
    const data = (await this.get(
      "https://api.open-meteo.com/v1/forecast?latitude=" +
        city.latitude +
        "&longitude=" +
        city.longitude +
        "&current=temperature_2m,weather_code,is_day",
    )) as {
      current?: {
        temperature_2m: number;
        weather_code: number;
        is_day: number;
      };
    };
    const now = data.current;
    if (
      !now ||
      !Number.isFinite(now.temperature_2m) ||
      !Number.isFinite(now.weather_code)
    )
      throw Error("暂无天气数据");
    return {
      ...conditions(now.weather_code, !now.is_day),
      temperature: Math.round(now.temperature_2m),
    };
  }
}
