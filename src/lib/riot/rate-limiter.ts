export interface RateWindow {
  limit: number;
  windowMs: number;
}

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

/** 개인 키 한도: 1초 20회, 2분 100회. */
export const PERSONAL_KEY_LIMITS: RateWindow[] = [
  { limit: 20, windowMs: 1_000 },
  { limit: 100, windowMs: 120_000 },
];

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * 슬라이딩 윈도 레이트 리미터. 모든 윈도에 자리가 날 때까지 기다린다.
 * acquire는 호출 순서대로 처리한다.
 */
export class RateLimiter {
  private readonly sent: number[] = [];
  private readonly maxWindowMs: number;
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly windows: RateWindow[] = PERSONAL_KEY_LIMITS,
    private readonly clock: Clock = systemClock,
  ) {
    this.maxWindowMs = Math.max(...windows.map((w) => w.windowMs));
  }

  acquire(): Promise<void> {
    const slot = this.queue.then(() => this.waitForSlot());
    this.queue = slot;
    return slot;
  }

  private async waitForSlot(): Promise<void> {
    for (;;) {
      const now = this.clock.now();
      while (this.sent.length > 0 && this.sent[0] <= now - this.maxWindowMs) {
        this.sent.shift();
      }

      let waitMs = 0;
      for (const { limit, windowMs } of this.windows) {
        const inWindow = this.sent.filter((t) => t > now - windowMs);
        if (inWindow.length >= limit) {
          waitMs = Math.max(waitMs, inWindow[inWindow.length - limit] + windowMs - now);
        }
      }

      if (waitMs === 0) {
        this.sent.push(now);
        return;
      }
      await this.clock.sleep(waitMs);
    }
  }
}
