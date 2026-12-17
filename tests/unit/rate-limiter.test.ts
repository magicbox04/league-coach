import { describe, expect, it } from "vitest";
import { PERSONAL_KEY_LIMITS, RateLimiter } from "@/lib/riot/rate-limiter";
import { FakeClock } from "./fake-clock";

async function acquireTimes(limiter: RateLimiter, clock: FakeClock, n: number) {
  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    await limiter.acquire();
    times.push(clock.now());
  }
  return times;
}

describe("RateLimiter", () => {
  it("한도 안에서는 기다리지 않는다", async () => {
    const clock = new FakeClock();
    const limiter = new RateLimiter(PERSONAL_KEY_LIMITS, clock);
    await acquireTimes(limiter, clock, 20);
    expect(clock.sleeps).toEqual([]);
  });

  it("1초에 20회를 넘으면 다음 초까지 기다린다", async () => {
    const clock = new FakeClock();
    const limiter = new RateLimiter(PERSONAL_KEY_LIMITS, clock);
    const times = await acquireTimes(limiter, clock, 21);
    expect(times[20]).toBe(1_000);
  });

  it("2분에 100회를 넘으면 2분 창이 빌 때까지 기다린다", async () => {
    const clock = new FakeClock();
    const limiter = new RateLimiter(PERSONAL_KEY_LIMITS, clock);
    const times = await acquireTimes(limiter, clock, 101);
    // 1초마다 20회씩 5번 = 100회는 4초 안에 끝나고, 101번째는 첫 요청 후 120초.
    expect(times[99]).toBe(4_000);
    expect(times[100]).toBe(120_000);
  });

  it("어느 시점의 1초 창에도 20회를 넘지 않는다", async () => {
    const clock = new FakeClock();
    const limiter = new RateLimiter(PERSONAL_KEY_LIMITS, clock);
    const times = await acquireTimes(limiter, clock, 150);
    for (const t of times) {
      expect(times.filter((x) => x >= t && x < t + 1_000).length).toBeLessThanOrEqual(20);
      expect(times.filter((x) => x >= t && x < t + 120_000).length).toBeLessThanOrEqual(100);
    }
  });

  it("동시에 불러도 한도를 지킨다", async () => {
    const clock = new FakeClock();
    const limiter = new RateLimiter([{ limit: 2, windowMs: 1_000 }], clock);
    const times: number[] = [];
    await Promise.all(
      Array.from({ length: 5 }, () => limiter.acquire().then(() => times.push(clock.now()))),
    );
    expect(times).toEqual([0, 0, 1_000, 1_000, 2_000]);
  });
});
