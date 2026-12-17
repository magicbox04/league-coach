import type { MatchParticipant, TimelineDto } from "@/lib/riot/types";
import type { ItemCatalog, ItemInfo } from "@/lib/riot/items";

/** 완성 코어 아이템 하나. at/removedAt은 경기 시작부터 ms */
export interface CoreItem {
  itemId: number;
  name: string;
  at: number;
  /** 팔았거나 다른 아이템으로 바뀐 시각. 끝까지 가지고 있었으면 null */
  removedAt: number | null;
}

/**
 * 타임라인의 구매·판매·되돌리기 이벤트로 한 선수의 코어 아이템 완성 기록을 만든다.
 * 아이템 정보가 없으면 빈 배열.
 */
export function coreItemHistory(timeline: TimelineDto, participantId: number, catalog?: ItemCatalog): CoreItem[] {
  return itemHistory(timeline, participantId, catalog, (i) => i.legendary);
}

/** pick에 맞는 아이템만 골라 가지고 있던 기록을 만든다. 아이템 정보가 없으면 빈 배열 */
export function itemHistory(
  timeline: TimelineDto,
  participantId: number,
  catalog: ItemCatalog | undefined,
  pick: (info: ItemInfo) => boolean,
): CoreItem[] {
  if (!catalog) return [];
  const isCore = (id: number | undefined) => {
    const info = id === undefined ? undefined : catalog.get(id);
    return info !== undefined && pick(info);
  };
  const history: CoreItem[] = [];
  const latest = (id: number, pred: (i: CoreItem) => boolean) => history.findLast((i) => i.itemId === id && pred(i));

  for (const e of timeline.info.frames.flatMap((f) => f.events)) {
    if (e.participantId !== participantId) continue;
    if (e.type === "ITEM_PURCHASED" && isCore(e.itemId)) {
      history.push({ itemId: e.itemId!, name: catalog.get(e.itemId!)!.name, at: e.timestamp, removedAt: null });
    } else if ((e.type === "ITEM_SOLD" || e.type === "ITEM_DESTROYED") && isCore(e.itemId)) {
      const owned = latest(e.itemId!, (i) => i.removedAt === null);
      if (owned) owned.removedAt = e.timestamp;
    } else if (e.type === "ITEM_UNDO") {
      if (isCore(e.beforeId)) {
        // 구매를 되돌림: 그 구매는 없던 일
        const bought = latest(e.beforeId!, (i) => i.removedAt === null);
        if (bought) history.splice(history.indexOf(bought), 1);
      }
      if (isCore(e.afterId)) {
        // 판매를 되돌림: 다시 가지고 있다
        const sold = latest(e.afterId!, (i) => i.removedAt !== null);
        if (sold) sold.removedAt = null;
      }
    }
  }
  return history;
}

/** t 시점에 가지고 있던 코어 아이템 이름 (완성 순서대로) */
export function coreItemsAt(history: CoreItem[], t: number): string[] {
  return history.filter((i) => i.at <= t && (i.removedAt === null || i.removedAt > t)).map((i) => i.name);
}

/** 타임라인 기록이 없을 때 쓰는 경기 끝 아이템 칸의 코어 아이템 */
export function finalCoreItems(p: MatchParticipant, catalog?: ItemCatalog): string[] {
  if (!catalog) return [];
  return [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5]
    .filter((id) => catalog.get(id)?.legendary)
    .map((id) => catalog.get(id)!.name);
}
