import { describe, expect, it } from "vitest";
import { minutesToClock, percent, positionName, queueName, shortDateTime, signed } from "@/lib/format";

describe("format", () => {
  it("큐 이름", () => {
    expect(queueName(420)).toBe("솔로 랭크");
    expect(queueName(9999)).toBe("큐 9999");
  });

  it("포지션 이름", () => {
    expect(positionName("MIDDLE")).toBe("미드");
    expect(positionName("")).toBe("-");
  });

  it("부호 붙이기", () => {
    expect(signed(500)).toBe("+500");
    expect(signed(-12.34, 1)).toBe("-12.3");
    expect(signed(0)).toBe("0");
  });

  it("퍼센트", () => {
    expect(percent(2 / 3)).toBe("67%");
    expect(percent(0)).toBe("0%");
  });

  it("분 → m:ss", () => {
    expect(minutesToClock(8.5)).toBe("8:30");
    expect(minutesToClock(25)).toBe("25:00");
  });

  it("날짜는 한국 시간으로", () => {
    // 2025-12-06T05:46:40Z = 한국 14:46
    expect(shortDateTime(1765000000000)).toMatch(/12\. 6\. 14:46/);
  });
});
