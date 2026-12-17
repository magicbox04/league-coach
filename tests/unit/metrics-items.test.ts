import { describe, expect, it } from "vitest";
import { computeMatchMetrics } from "@/lib/metrics";
import { coreItemHistory, coreItemsAt, finalCoreItems } from "@/lib/metrics/items";
import { parseItemCatalog, toCatalog } from "@/lib/riot/items";
import type { TimelineDto, TimelineEvent } from "@/lib/riot/types";
import ddragonItems from "../fixtures/ddragon/item.json";
import { makeMatch } from "../fixtures/make-match";

const catalog = toCatalog(parseItemCatalog(ddragonItems));
const { match, timeline } = makeMatch("KR_7000000001");

function withItemEvents(events: Partial<TimelineEvent>[]): TimelineDto {
  const tl = structuredClone(timeline);
  for (const e of events) tl.info.frames[Math.ceil(e.timestamp! / 60_000)].events.push(e as TimelineEvent);
  return tl;
}
const ev = (type: string, sec: number, rest: Partial<TimelineEvent>) => ({ type, timestamp: sec * 1000, participantId: 4, ...rest });

describe("코어 아이템 기록", () => {
  it("코어 아이템 구매만 남기고 하위 아이템·신발은 뺀다", () => {
    const tl = withItemEvents([
      ev("ITEM_PURCHASED", 30, { itemId: 1055 }),
      ev("ITEM_PURCHASED", 400, { itemId: 3006 }),
      ev("ITEM_PURCHASED", 700, { itemId: 6672 }),
      ev("ITEM_PURCHASED", 1200, { itemId: 3031 }),
      ev("ITEM_PURCHASED", 800, { itemId: 3031, participantId: 9 }),
    ]);
    const history = coreItemHistory(tl, 4, catalog);
    expect(history.map((i) => [i.name, i.at])).toEqual([
      ["크라켄 학살자", 700_000],
      ["무한의 대검", 1_200_000],
    ]);
    expect(coreItemsAt(history, 699_000)).toEqual([]);
    expect(coreItemsAt(history, 900_000)).toEqual(["크라켄 학살자"]);
  });

  it("판 아이템은 그 뒤로 없고, 구매 취소는 없던 일, 판매 취소는 되살린다", () => {
    const tl = withItemEvents([
      ev("ITEM_PURCHASED", 700, { itemId: 6672 }),
      ev("ITEM_PURCHASED", 710, { itemId: 3031 }),
      ev("ITEM_UNDO", 715, { beforeId: 3031, afterId: 0 }),
      ev("ITEM_SOLD", 1400, { itemId: 6672 }),
      ev("ITEM_SOLD", 1450, { itemId: 6672 }), // 이미 판 아이템은 다시 팔 수 없으니 무시
    ]);
    const history = coreItemHistory(tl, 4, catalog);
    expect(history).toEqual([{ itemId: 6672, name: "크라켄 학살자", at: 700_000, removedAt: 1_400_000 }]);
    expect(coreItemsAt(history, 1_399_000)).toEqual(["크라켄 학살자"]);
    expect(coreItemsAt(history, 1_400_000)).toEqual([]);

    const undoSale = withItemEvents([
      ev("ITEM_PURCHASED", 700, { itemId: 6672 }),
      ev("ITEM_SOLD", 1000, { itemId: 6672 }),
      ev("ITEM_UNDO", 1005, { beforeId: 0, afterId: 6672 }),
    ]);
    expect(coreItemHistory(undoSale, 4, catalog)[0].removedAt).toBeNull();
  });

  it("아이템 정보가 없으면 빈 기록", () => {
    expect(coreItemHistory(withItemEvents([ev("ITEM_PURCHASED", 700, { itemId: 6672 })]), 4, undefined)).toEqual([]);
    expect(finalCoreItems(match.info.participants[3], undefined)).toEqual([]);
  });

  it("경기 끝 아이템 칸에서 코어만 고른다", () => {
    expect(finalCoreItems(match.info.participants[3], catalog)).toEqual(["크라켄 학살자", "무한의 대검"]);
  });

  it("포지션 비교에는 끝까지 가진 코어와 완성 분, 타임라인 기록이 없으면 아이템 칸에서", () => {
    const tl = withItemEvents([ev("ITEM_PURCHASED", 700, { itemId: 6672 }), ev("ITEM_PURCHASED", 1190, { itemId: 3031 })]);
    const bot = computeMatchMetrics(match, tl, "test-puuid-me", catalog).roles[3];
    expect(bot.ally.coreItems).toEqual([
      { name: "크라켄 학살자", minute: 12 },
      { name: "무한의 대검", minute: 20 },
    ]);
    expect(bot.enemy.coreItems).toEqual([
      { name: "크라켄 학살자", minute: null },
      { name: "무한의 대검", minute: null },
    ]);
  });
});
