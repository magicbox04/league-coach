import type { Clock } from "@/lib/riot/rate-limiter";

/** sleep을 부르면 실제로 기다리지 않고 시간만 앞당기는 가짜 시계. */
export class FakeClock implements Clock {
  time = 0;
  readonly sleeps: number[] = [];

  now(): number {
    return this.time;
  }

  async sleep(ms: number): Promise<void> {
    this.sleeps.push(ms);
    this.time += ms;
  }
}
