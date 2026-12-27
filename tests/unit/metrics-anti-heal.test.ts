import { describe, expect, it } from "vitest";
import { antiHealReport } from "@/lib/metrics/anti-heal";
import { findParticipant } from "@/lib/metrics/basic";
import { parseItemCatalog, toCatalog } from "@/lib/riot/items";
import type { TimelineEvent } from "@/lib/riot/types";
import ddragonItems from "../fixtures/ddragon/item.json";
import { makeMatch } from "../fixtures/make-match";

const catalog = toCatalog(parseItemCatalog(ddragonItems));

// 우리(블루): 1 Garen, 2 Vi, 3 Ahri(나), 4 Jinx, 5 Lulu / 상대: 6 Darius ... 10 Thresh
const { match, timeline } = makeMatch("KR_7000000001");
const me = findParticipant(match, "test-puuid-me");

const at = (sec: number, type: string, participantId: number, extra: Partial<TimelineEvent>): TimelineEvent => ({
  type,
  timestamp: sec * 1000,
  participantId,
  ...extra,
});

const tl = structuredClone(timeline);
const events = [
  // Jinx: 처형인의 대검 9분 → 필멸자의 운명 15분
  at(540, "ITEM_PURCHASED", 4, { itemId: 3123 }),
  at(900, "ITEM_DESTROYED", 4, { itemId: 3123 }),
  at(900, "ITEM_PURCHASED", 4, { itemId: 3033 }),
  // Garen: 처형인의 대검을 샀다가 되돌림
  at(600, "ITEM_PURCHASED", 1, { itemId: 3123 }),
  at(605, "ITEM_UNDO", 1, { beforeId: 3123, afterId: 0 }),
  // Darius: 가시 갑옷 12분
  at(720, "ITEM_PURCHASED", 6, { itemId: 3075 }),
  // 치감 아닌 아이템
  at(700, "ITEM_PURCHASED", 2, { itemId: 3031 }),
];
for (const e of events) tl.info.frames.find((f) => f.timestamp >= e.timestamp)!.events.push(e);

describe("antiHealReport", () => {
  const report = antiHealReport(match, tl, me, catalog)!;

  it("팀마다 처음 산 치감 아이템과 시각, 되돌린 구매는 빼고", () => {
    expect(report.ally.antiHeal).toEqual([{ champion: "Jinx", item: "처형인의 대검", minute: 9 }]);
    expect(report.enemy.antiHeal).toEqual([{ champion: "Darius", item: "가시 갑옷", minute: 12 }]);
  });

  it("회복량 많은 순, 아군 회복·보호막 따로", () => {
    expect(report.ally.healing[0]).toEqual({
      champion: "Garen",
      jungler: false,
      heal: 9000,
      healOnTeammates: 0,
      shieldOnTeammates: 0,
    });
    expect(report.ally.healing.find((h) => h.champion === "Lulu")).toEqual({
      champion: "Lulu",
      jungler: false,
      heal: 9000,
      healOnTeammates: 7000,
      shieldOnTeammates: 9000,
    });
    expect(report.enemy.healing.map((h) => h.champion)[0]).toBe("Darius");
  });

  it("회복량에 정글링이 섞인 정글러를 표시한다", () => {
    const junglers = [...report.ally.healing, ...report.enemy.healing].filter((h) => h.jungler);
    expect(junglers.map((h) => h.champion)).toEqual(["Vi", "LeeSin"]);
  });

  it("아무도 안 샀으면 빈 배열, 아이템 정보가 없으면 null", () => {
    expect(antiHealReport(match, timeline, me, catalog)!.ally.antiHeal).toEqual([]);
    expect(antiHealReport(match, tl, me)).toBeNull();
  });
});
