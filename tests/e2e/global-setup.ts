import { openDatabase } from "../../src/lib/db/database";
import { saveAccount, saveCoaching, saveMatch } from "../../src/lib/db/repository";
import { sampleCoaching } from "../fixtures/coaching";
import { makeMatch } from "../fixtures/make-match";
import account from "../fixtures/riot/account.json" with { type: "json" };

export const E2E_DB_PATH = ".e2e/lolcoach.db";

const HOUR = 3_600_000;

/**
 * E2E 서버가 읽을 DB에 픽스처 경기 3판을 넣는다 (최신순: 승, 패, 승).
 * 첫 판에는 저장된 AI 코칭도 넣는다.
 * 웹 서버가 globalSetup보다 먼저 떠서 DB를 열고 있으므로, 파일을 지우지 않고 비운 뒤 채운다.
 */
export default function globalSetup() {
  const db = openDatabase(E2E_DB_PATH);
  db.exec("DELETE FROM coachings; DELETE FROM matches; DELETE FROM accounts;");
  saveAccount(db, account);

  const base = 1765000000000;
  const win1 = makeMatch("KR_7000000001", base);
  const loss = makeMatch("KR_7000000002", base - HOUR);
  for (const p of loss.match.info.participants) p.win = p.teamId === 200;
  Object.assign(loss.match.info.participants[2], { kills: 1, deaths: 6, assists: 2 });
  const win2 = makeMatch("KR_7000000003", base - 2 * HOUR);

  for (const { match, timeline } of [win1, loss, win2]) saveMatch(db, match, timeline);
  saveCoaching(db, "KR_7000000001", sampleCoaching, "claude-opus-5-5");
  db.close();
}
