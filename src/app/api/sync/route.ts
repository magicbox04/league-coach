import { ConfigError, loadRiotConfig } from "@/lib/config";
import { RiotApiError } from "@/lib/riot/client";
import { getDb, getRiotClient } from "@/lib/server";
import { syncMatches } from "@/lib/sync";

export const dynamic = "force-dynamic";

/** 새 경기를 Riot에서 받아 DB에 저장한다. */
export async function POST() {
  try {
    const config = loadRiotConfig();
    const { newMatches } = await syncMatches(getDb(), getRiotClient(config), config);
    return Response.json({ newMatches });
  } catch (error) {
    if (error instanceof ConfigError) {
      return Response.json({ error: error.message }, { status: 500 });
    }
    if (error instanceof RiotApiError) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    console.error("동기화 실패:", error);
    return Response.json({ error: "동기화 중 알 수 없는 오류가 났습니다." }, { status: 500 });
  }
}
