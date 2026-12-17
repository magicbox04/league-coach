import Anthropic from "@anthropic-ai/sdk";
import { CoachingError } from "@/lib/coach/coach";
import { getOrCreateCoaching } from "@/lib/coach/service";
import { ConfigError, loadRiotId } from "@/lib/config";
import { ensureMatchItemCatalog } from "@/lib/item-catalog";
import { loadMyAverage, loadMyMatch } from "@/lib/matches";
import { getCoachClient, getDb } from "@/lib/server";

export const dynamic = "force-dynamic";

/** 한 판의 AI 코칭. 저장된 결과가 있으면 그대로, 없으면 Claude에 요청한다. */
export async function POST(_request: Request, { params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  try {
    const db = getDb();
    const riotId = loadRiotId();
    await ensureMatchItemCatalog(db, matchId);
    const metrics = loadMyMatch(db, riotId, matchId);
    if (!metrics) {
      return Response.json({ error: "경기를 찾을 수 없습니다." }, { status: 404 });
    }
    const average = loadMyAverage(db, riotId);
    const result = await getOrCreateCoaching(db, getCoachClient(), metrics, { average });
    return Response.json(result);
  } catch (error) {
    if (error instanceof ConfigError) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    if (error instanceof CoachingError) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    if (error instanceof Anthropic.APIError) {
      return Response.json({ error: `Claude API 요청 실패 (${error.status ?? "연결 오류"})` }, { status: 502 });
    }
    console.error("코칭 실패:", error);
    return Response.json({ error: "코칭 중 알 수 없는 오류가 났습니다." }, { status: 500 });
  }
}
