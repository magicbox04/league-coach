import { openDatabase } from "../../src/lib/db/database";
import {
  saveAccount,
  saveCoaching,
  saveItemCatalog,
  saveMatch,
  saveWeeklyReport,
} from "../../src/lib/db/repository";
import { COACHING_PROMPT_VERSION } from "../../src/lib/coach/coach";
import { WEEKLY_PROMPT_VERSION } from "../../src/lib/coach/weekly-report";
import { parseItemCatalog } from "../../src/lib/riot/items";
import { parseWeekKey } from "../../src/lib/weekly";
import { sampleCoaching, sampleWeeklyReport } from "../fixtures/coaching";
import { makeMatch } from "../fixtures/make-match";
import ddragonItems from "../fixtures/ddragon/item.json" with { type: "json" };
import account from "../fixtures/riot/account.json" with { type: "json" };

export const E2E_DB_PATH = ".e2e/lolcoach.db";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * E2E 서버가 읽을 DB에 픽스처 경기 4판을 넣는다.
 * - KR_7000000001: 2025-12-06(토) Ahri vs Syndra 승, 저장된 AI 코칭 있음, 8:30 내 데스 20초 뒤 상대가 바람 용
 * - KR_7000000002: 같은 날 Ahri vs Syndra 패
 * - KR_7000000004: 같은 날 Ahri vs Syndra 승 (주간 리포트는 3판부터)
 * - KR_7000000003: 한 주 전 Orianna vs Zed 승, 예전 프롬프트 버전으로 만든 코칭 있음
 * 2025-12-01 주에는 예전 프롬프트 버전으로 만든 AI 주간 리포트가 있고, 2025-11-24 주는 1판뿐이라 받을 수 없다.
 * 픽스처 패치(16.24)의 아이템 정보를 미리 넣어 서버가 Data Dragon을 부르지 않게 한다.
 * 웹 서버가 globalSetup보다 먼저 떠서 DB를 열고 있으므로, 파일을 지우지 않고 비운 뒤 채운다.
 */
export default function globalSetup() {
  const db = openDatabase(E2E_DB_PATH);
  db.exec("DELETE FROM item_catalogs; DELETE FROM weekly_reports; DELETE FROM coachings; DELETE FROM matches; DELETE FROM accounts;");
  saveAccount(db, account);

  const base = 1765000000000;
  const win1 = makeMatch("KR_7000000001", base);
  win1.timeline.info.frames[9].events.push({
    type: "ELITE_MONSTER_KILL",
    timestamp: 530_000,
    killerTeamId: 200,
    monsterType: "DRAGON",
    monsterSubType: "AIR_DRAGON",
  });
  const loss = makeMatch("KR_7000000002", base - HOUR);
  for (const p of loss.match.info.participants) p.win = p.teamId === 200;
  Object.assign(loss.match.info.participants[2], { kills: 1, deaths: 6, assists: 2 });
  const win3 = makeMatch("KR_7000000004", base - 2 * HOUR);
  const win2 = makeMatch("KR_7000000003", base - 7 * DAY);
  win2.match.info.participants[2].championName = "Orianna";
  win2.match.info.participants[7].championName = "Zed";

  for (const { match, timeline } of [win1, loss, win3, win2]) saveMatch(db, match, timeline);
  const coaching = { coaching: sampleCoaching, model: "claude-sonnet-5-5", createdAt: base };
  saveCoaching(db, "KR_7000000001", { ...coaching, promptVersion: COACHING_PROMPT_VERSION });
  // 예전 프롬프트로 만든 코칭: 다시 분석 버튼이 보여야 한다
  saveCoaching(db, "KR_7000000003", { ...coaching, promptVersion: COACHING_PROMPT_VERSION - 1 });
  saveItemCatalog(db, "16.24", parseItemCatalog(ddragonItems));
  saveWeeklyReport(db, parseWeekKey("2025-12-01")!, {
    report: sampleWeeklyReport,
    model: "claude-sonnet-5-5",
    createdAt: base,
    matchIds: ["KR_7000000001", "KR_7000000002", "KR_7000000004"],
    promptVersion: WEEKLY_PROMPT_VERSION - 1,
  });
  db.close();
}
