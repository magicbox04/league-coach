import type { DatabaseSync } from "node:sqlite";
import { getItemCatalog, getMatch, saveItemCatalog } from "./db/repository";
import { fetchItemCatalog, isCurrentCatalog, patchOf } from "./riot/items";

/** 같은 패치를 동시에 여러 번 받지 않게 묶는다 */
const pending = new Map<string, Promise<void>>();

/**
 * 패치의 아이템 정보가 DB에 없거나 예전 형식이면 Data Dragon에서 받아 저장한다.
 * 받지 못해도 화면은 아이템 없이 그대로 보여야 하므로 오류는 삼키고 false를 돌려준다.
 */
export async function ensureItemCatalog(
  db: DatabaseSync,
  patch: string,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const stored = getItemCatalog(db, patch);
  if (stored && isCurrentCatalog(stored)) return true;
  let request = pending.get(patch);
  if (!request) {
    request = fetchItemCatalog(patch, fetchFn)
      .then((items) => saveItemCatalog(db, patch, items))
      .finally(() => pending.delete(patch));
    pending.set(patch, request);
  }
  try {
    await request;
    return true;
  } catch {
    return false;
  }
}

/** 저장된 경기의 패치 아이템 정보를 준비한다. 경기가 없으면 아무것도 하지 않는다. */
export async function ensureMatchItemCatalog(db: DatabaseSync, matchId: string, fetchFn: typeof fetch = fetch) {
  const version = getMatch(db, matchId)?.match.info.gameVersion;
  if (version) await ensureItemCatalog(db, patchOf(version), fetchFn);
}
