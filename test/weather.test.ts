import test from "node:test";
import assert from "node:assert/strict";
import { cities, Weather, savedWeather, conditions } from "../src/weather";
import { monthExcerpt } from "../src/core";

test("weather is read only from journal properties", () => {
  assert.equal(
    savedWeather('---\r\nweather: "🌤️ 深圳 晴 19°C"\r\n---\r\n正文'),
    "🌤️ 深圳 晴 19°C",
  );
  assert.equal(
    savedWeather("---\nweather: \ndate: today\n---\nweather: rain"),
    "",
  );
  assert.equal(savedWeather("weather: rain"), "");
  assert.equal(savedWeather("---\nweather: # note\n---"), "");
});
test("history preserves inline Markdown, quotes, lists and strips embedded attachments", () => {
  assert.deepEqual(
    monthExcerpt(
      "---\nweather: cloudy\n---\n## 日记\n> **hello** [[link|name]]\n- [ ] list ![[photo.png]]\n- `code`",
      [],
      true,
    ),
    ["> **hello** [[link|name]]", "- [ ] list", "- `code`"],
  );
});
test("weather uses a city choice, caches concurrent lookups and handles retries", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const [city] = await cities(" 北京 ", async (url) => {
    assert.equal(new URL(url).searchParams.get("name"), "北京");
    return {
      results: [
        { name: "北京", latitude: 39.9, longitude: 116.4, country: "中国" },
      ],
    };
  });
  let calls = 0;
  const weather = new Weather(async (url) => {
    calls++;
    assert.equal(new URL(url).searchParams.get("latitude"), "39.9");
    if (calls === 2) throw Error("offline");
    return { current: { temperature_2m: -2.4, is_day: 0, weather_code: 0 } };
  });
  const [a, b] = await Promise.all([
    weather.current(city),
    weather.current(city),
  ]);
  assert.equal(calls, 1);
  assert.deepEqual(a, { temperature: -2, label: "晴", icon: "moon" });
  assert.deepEqual(a, b);
  t.mock.timers.tick(1800001);
  await assert.rejects(weather.current(city), /offline/);
  await assert.rejects(weather.current(city), /offline/);
  assert.equal(calls, 2);
  t.mock.timers.tick(60001);
  await weather.current(city);
  assert.equal(calls, 3);
  assert.equal(conditions(95, false).label, "雷暴");
});
