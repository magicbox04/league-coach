import { describe, expect, it } from "vitest";
import { openDatabase } from "@/lib/db/database";
import { getItemCatalog, saveItemCatalog, saveMatch } from "@/lib/db/repository";
import { ensureItemCatalog, ensureMatchItemCatalog } from "@/lib/item-catalog";
import { fetchItemCatalog, parseItemCatalog, patchOf, type ItemInfo } from "@/lib/riot/items";
import ddragonItems from "../fixtures/ddragon/item.json";
import { makeMatch } from "../fixtures/make-match";

/** Data Dragon 대신 응답하는 가짜 fetch. 받은 주소를 기록한다. */
function fakeDdragon(versions = ["16.25.1", "16.24.1", "16.23.1"]) {
  const urls: string[] = [];
  const fetchFn = (async (url: string) => {
    urls.push(url);
    const body = url.endsWith("versions.json") ? versions : ddragonItems;
    return new Response(JSON.stringify(body));
  }) as typeof fetch;
  return { fetchFn, urls };
}

describe("아이템 정보", () => {
  it("게임 버전에서 패치를 뽑는다", () => {
    expect(patchOf("16.24.846.9498")).toBe("16.24");
  });

  it("완성 코어 아이템만 legendary", () => {
    const items = parseItemCatalog(ddragonItems);
    const legendary = Object.entries(items)
      .filter(([, i]) => i.legendary)
      .map(([id]) => id);
    // 도란·단검(하위 템)·신발·오른 강화·칼바람 전용은 아니다
    expect(legendary.sort()).toEqual(["3031", "3033", "3075", "3190", "6672"]);
    expect(items["6672"]).toEqual({ name: "크라켄 학살자", legendary: true, antiHeal: false });
  });

  it("설명에 고통스러운 상처나 상처 키워드가 있으면 치감 아이템 (하위 아이템 포함)", () => {
    const items = parseItemCatalog(ddragonItems);
    const antiHeal = Object.entries(items)
      .filter(([, i]) => i.antiHeal)
      .map(([id]) => id);
    // 필멸자의 운명·처형인의 대검은 "고통스러운 상처", 가시 갑옷은 "<keyword>상처</keyword>"로만 쓴다
    expect(antiHeal.sort()).toEqual(["3033", "3075", "3123"]);
  });

  it("패치에 맞는 Data Dragon 버전을 고르고, 없으면 최신", async () => {
    const a = fakeDdragon();
    await fetchItemCatalog("16.24", a.fetchFn);
    expect(a.urls[1]).toBe("https://ddragon.leagueoflegends.com/cdn/16.24.1/data/ko_KR/item.json");
    const b = fakeDdragon();
    await fetchItemCatalog("17.1", b.fetchFn);
    expect(b.urls[1]).toContain("/cdn/16.25.1/");
  });

  it("DB에 없을 때만 한 번 받아 저장한다", async () => {
    const db = openDatabase(":memory:");
    const { fetchFn, urls } = fakeDdragon();
    expect(await ensureItemCatalog(db, "16.24", fetchFn)).toBe(true);
    expect(await ensureItemCatalog(db, "16.24", fetchFn)).toBe(true);
    expect(urls).toHaveLength(2); // versions.json + item.json, 두 번째는 DB에서
    expect(getItemCatalog(db, "16.24")?.get(6672)).toEqual({ name: "크라켄 학살자", legendary: true, antiHeal: false });
    expect(getItemCatalog(db, "16.23")).toBeUndefined();
  });

  it("치감 정보 전에 저장된 카탈로그는 다시 받는다", async () => {
    const db = openDatabase(":memory:");
    // 예전 형식: antiHeal이 없다
    saveItemCatalog(db, "16.24", { "3031": { name: "무한의 대검", legendary: true } as ItemInfo });
    const { fetchFn, urls } = fakeDdragon();
    expect(await ensureItemCatalog(db, "16.24", fetchFn)).toBe(true);
    expect(urls).toHaveLength(2);
    expect(getItemCatalog(db, "16.24")?.get(3033)?.antiHeal).toBe(true);
  });

  it("받지 못하면 false (화면은 아이템 없이 보여 준다)", async () => {
    const db = openDatabase(":memory:");
    const failing = (async () => new Response("", { status: 503 })) as unknown as typeof fetch;
    expect(await ensureItemCatalog(db, "16.24", failing)).toBe(false);
    expect(getItemCatalog(db, "16.24")).toBeUndefined();
  });

  it("저장한 정보를 그대로 읽는다", () => {
    const db = openDatabase(":memory:");
    const info = { name: "무한의 대검", legendary: true, antiHeal: false };
    saveItemCatalog(db, "16.24", { "3031": info });
    expect([...getItemCatalog(db, "16.24")!]).toEqual([[3031, info]]);
  });
});

describe("ensureMatchItemCatalog", () => {
  it("경기 패치의 아이템 정보를 준비하고, 버전이 없거나 경기가 없으면 아무것도 받지 않는다", async () => {
    const db = openDatabase(":memory:");
    const { match, timeline } = makeMatch("KR_1");
    saveMatch(db, match, timeline);
    const old = makeMatch("KR_OLD");
    delete old.match.info.gameVersion;
    saveMatch(db, old.match, old.timeline);

    const { fetchFn, urls } = fakeDdragon();
    await ensureMatchItemCatalog(db, "KR_OLD", fetchFn);
    await ensureMatchItemCatalog(db, "KR_404", fetchFn);
    expect(urls).toEqual([]);
    await ensureMatchItemCatalog(db, "KR_1", fetchFn);
    expect(getItemCatalog(db, "16.24")).toBeDefined();
  });
});
