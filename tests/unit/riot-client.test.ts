import { describe, expect, it } from "vitest";
import { RiotApiError, RiotClient } from "@/lib/riot/client";
import { RateLimiter } from "@/lib/riot/rate-limiter";
import account from "../fixtures/riot/account.json";
import matchIds from "../fixtures/riot/match-ids.json";
import match from "../fixtures/riot/match.json";
import timeline from "../fixtures/riot/timeline.json";
import { FakeClock } from "./fake-clock";

const API_KEY = "RGAPI-test-key-not-real";

interface Call {
  url: string;
  token: string | null;
}

/** 미리 정한 응답을 순서대로 돌려주는 가짜 fetch. */
function mockFetch(responses: Response[]) {
  const calls: Call[] = [];
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), token: new Headers(init?.headers).get("X-Riot-Token") });
    const res = responses.shift();
    if (!res) throw new Error("준비된 응답이 없음");
    return res;
  }) as typeof fetch;
  return { fetchFn, calls };
}

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
const status = (code: number, headers?: Record<string, string>) =>
  new Response(null, { status: code, headers });

function makeClient(responses: Response[], platform = "kr", maxRetries?: number) {
  const clock = new FakeClock();
  const { fetchFn, calls } = mockFetch(responses);
  const client = new RiotClient({
    apiKey: API_KEY,
    platform,
    fetch: fetchFn,
    clock,
    limiter: new RateLimiter(undefined, clock),
    maxRetries,
  });
  return { client, calls, clock };
}

describe("RiotClient", () => {
  it("Riot ID로 계정을 찾는다 (account는 지역 호스트, 이름은 URL 인코딩)", async () => {
    const { client, calls } = makeClient([json(account)]);
    await expect(client.getAccountByRiotId("테스트 소환사", "KR1")).resolves.toEqual(account);
    expect(calls[0].url).toBe(
      "https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/%ED%85%8C%EC%8A%A4%ED%8A%B8%20%EC%86%8C%ED%99%98%EC%82%AC/KR1",
    );
    expect(calls[0].token).toBe(API_KEY);
  });

  it("경기 ID 목록을 쿼리와 함께 요청한다", async () => {
    const { client, calls } = makeClient([json(matchIds)]);
    const ids = await client.getMatchIds("test-puuid-me", { start: 0, count: 20, queue: 420 });
    expect(ids).toEqual(matchIds);
    expect(calls[0].url).toBe(
      "https://asia.api.riotgames.com/lol/match/v5/matches/by-puuid/test-puuid-me/ids?start=0&count=20&queue=420",
    );
  });

  it("경기와 타임라인을 받는다", async () => {
    const { client, calls } = makeClient([json(match), json(timeline)]);
    expect((await client.getMatch("KR_7000000001")).info.participants).toHaveLength(10);
    expect((await client.getTimeline("KR_7000000001")).info.frames).toHaveLength(26);
    expect(calls.map((c) => c.url)).toEqual([
      "https://asia.api.riotgames.com/lol/match/v5/matches/KR_7000000001",
      "https://asia.api.riotgames.com/lol/match/v5/matches/KR_7000000001/timeline",
    ]);
  });

  it("sea 플랫폼은 match는 sea, account는 asia로 보낸다", async () => {
    const { client, calls } = makeClient([json(account), json(match)], "oc1");
    await client.getAccountByRiotId("a", "b");
    await client.getMatch("OC1_1");
    expect(calls[0].url).toMatch(/^https:\/\/asia\./);
    expect(calls[1].url).toMatch(/^https:\/\/sea\./);
  });

  it("429면 Retry-After만큼 기다렸다가 다시 시도한다", async () => {
    const { client, calls, clock } = makeClient([status(429, { "Retry-After": "7" }), json(match)]);
    await expect(client.getMatch("KR_7000000001")).resolves.toEqual(match);
    expect(calls).toHaveLength(2);
    expect(clock.sleeps).toContain(7_000);
  });

  it("Retry-After가 없으면 1초 기다린다", async () => {
    const { client, clock } = makeClient([status(429), json(match)]);
    await client.getMatch("KR_7000000001");
    expect(clock.sleeps).toContain(1_000);
  });

  it("429가 계속되면 maxRetries 뒤에 에러를 낸다", async () => {
    const { client, calls } = makeClient([status(429), status(429), status(429)], "kr", 2);
    await expect(client.getMatch("KR_1")).rejects.toMatchObject({ status: 429 });
    expect(calls).toHaveLength(3);
  });

  it("다른 에러는 다시 시도하지 않고, 에러 메시지에 API 키를 넣지 않는다", async () => {
    const { client, calls } = makeClient([status(404)]);
    const error = await client.getMatch("KR_404").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RiotApiError);
    expect((error as RiotApiError).status).toBe(404);
    expect(String(error)).not.toContain(API_KEY);
    expect(calls).toHaveLength(1);
  });

  it("API 키가 비어 있으면 만들 수 없다", () => {
    expect(() => new RiotClient({ apiKey: "", platform: "kr" })).toThrow("RIOT_API_KEY");
  });
});
