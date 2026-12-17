/** Data Dragon의 아이템 정보 중 이 앱이 쓰는 것 */
export interface ItemInfo {
  name: string;
  /** 완성 코어(전설) 아이템인지: 더 올라가는 아이템이 없고 2200골드 이상, 소환사의 협곡에서 파는 신발 외 아이템 */
  legendary: boolean;
  /** 고통스러운 상처(치유 감소)를 거는 아이템인지. 하위 아이템(처형인의 대검 등) 포함 */
  antiHeal: boolean;
}

/** 아이템 ID → 정보 */
export type ItemCatalog = Map<number, ItemInfo>;

const DDRAGON = "https://ddragon.leagueoflegends.com";

/** "16.24.846.9498" → "16.24" */
export function patchOf(gameVersion: string): string {
  return gameVersion.split(".").slice(0, 2).join(".");
}

interface DdragonItem {
  name: string;
  into?: string[];
  gold: { total: number; purchasable: boolean };
  maps?: Record<string, boolean>;
  tags?: string[];
  requiredAlly?: string;
  description?: string;
}

/**
 * 설명에 고통스러운 상처가 있는지. 가시 갑옷·덤불 조끼·화공 펑크 사슬검은 "<keyword>40%의 상처</keyword>"로만 쓴다.
 * 아이템 목록을 하드코딩하지 않아 패치로 바뀌어도 따라간다.
 */
const ANTI_HEAL = /고통스러운 상처|<keyword>[^<]*상처<\/keyword>/;

/** Data Dragon item.json에서 이름과 코어 여부만 남긴다. */
export function parseItemCatalog(json: { data: Record<string, DdragonItem> }): Record<string, ItemInfo> {
  return Object.fromEntries(
    Object.entries(json.data).map(([id, item]) => [
      id,
      {
        name: item.name,
        legendary:
          !item.into?.length &&
          item.gold.purchasable &&
          item.gold.total >= 2200 &&
          item.maps?.["11"] === true &&
          !item.requiredAlly &&
          !item.tags?.includes("Boots"),
        antiHeal: ANTI_HEAL.test(item.description ?? ""),
      },
    ]),
  );
}

/** 이 앱이 지금 쓰는 정보가 다 있는 카탈로그인지. 치감 정보 전에 저장된 카탈로그는 다시 받는다 */
export function isCurrentCatalog(catalog: ItemCatalog): boolean {
  const first = catalog.values().next().value;
  return first !== undefined && typeof first.antiHeal === "boolean";
}

export function toCatalog(items: Record<string, ItemInfo>): ItemCatalog {
  return new Map(Object.entries(items).map(([id, info]) => [Number(id), info]));
}

/** 패치에 맞는 Data Dragon 버전의 한국어 아이템 정보를 받는다. 그 패치 버전이 없으면 최신 버전. */
export async function fetchItemCatalog(patch: string, fetchFn: typeof fetch = fetch): Promise<Record<string, ItemInfo>> {
  const get = async (url: string) => {
    const res = await fetchFn(url);
    if (!res.ok) throw new Error(`Data Dragon 요청 실패 (${res.status})`);
    return res.json();
  };
  const versions = (await get(`${DDRAGON}/api/versions.json`)) as string[];
  const version = versions.find((v) => v.startsWith(`${patch}.`)) ?? versions[0];
  return parseItemCatalog(await get(`${DDRAGON}/cdn/${version}/data/ko_KR/item.json`));
}
