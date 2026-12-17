import { describe, expect, it } from "vitest";
import { mapZone } from "@/lib/metrics/zone";

describe("mapZone", () => {
  it.each([
    [{ x: 7000, y: 7000 }, 100, "미드 라인"],
    [{ x: 3000, y: 11000 }, 100, "강"],
    [{ x: 1200, y: 9000 }, 100, "탑 라인"],
    [{ x: 10000, y: 1200 }, 100, "봇 라인"],
    [{ x: 800, y: 800 }, 100, "우리 본진"],
    [{ x: 14000, y: 14000 }, 100, "상대 본진"],
    [{ x: 4000, y: 7500 }, 100, "우리 정글"],
    [{ x: 10500, y: 7500 }, 100, "상대 정글"],
    [{ x: 10500, y: 7500 }, 200, "우리 정글"],
  ])("%o (팀 %i) → %s", (position, teamId, zone) => {
    expect(mapZone(position, teamId)).toBe(zone);
  });
});
