import Anthropic from "@anthropic-ai/sdk";
import { CoachingError } from "@/lib/coach/coach";
import { getOrCreateWeeklyReport } from "@/lib/coach/weekly-report";
import { ConfigError, loadAnthropicKey, loadRiotId } from "@/lib/config";
import { getAnthropic, getDb } from "@/lib/server";
import { loadWeeklyData } from "@/lib/weekly-data";

export const dynamic = "force-dynamic";

/** 한 주의 AI 리포트. 경기 목록이 그대로면 저장된 리포트를, 아니면 새로 만든다. */
export async function POST(_request: Request, { params }: { params: Promise<{ week: string }> }) {
  const { week: key } = await params;
  try {
    const db = getDb();
    const data = loadWeeklyData(db, loadRiotId(), key);
    if (!data) {
      return Response.json({ error: "주를 찾을 수 없습니다." }, { status: 404 });
    }
    const result = await getOrCreateWeeklyReport(db, getAnthropic(loadAnthropicKey()), data.week);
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
    console.error("주간 리포트 실패:", error);
    return Response.json({ error: "주간 리포트 중 알 수 없는 오류가 났습니다." }, { status: 500 });
  }
}
