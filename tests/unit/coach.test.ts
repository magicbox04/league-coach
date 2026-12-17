import { describe, expect, it } from "vitest";
import { CoachingError, requestCoaching, SYSTEM_PROMPT } from "@/lib/coach/coach";
import { buildCoachingInput } from "@/lib/coach/input";
import { computeMatchMetrics } from "@/lib/metrics";
import { sampleCoaching } from "../fixtures/coaching";
import { fakeAnthropic } from "../fixtures/fake-anthropic";
import { makeMatch } from "../fixtures/make-match";

type JsonSchema = { required: string[]; properties: Record<string, { properties: object }> };

const { match, timeline } = makeMatch("KR_7000000001");
const input = buildCoachingInput(computeMatchMetrics(match, timeline, "test-puuid-me"));

describe("requestCoaching", () => {
  it("요약 지표로 요청하고 구조화된 코칭을 돌려준다", async () => {
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleCoaching) });
    const result = await requestCoaching(client, input);

    expect(result).toEqual({ coaching: sampleCoaching, model: "claude-sonnet-5-5" });

    const { headers, body } = requests[0];
    expect(body).toMatchObject({
      model: "claude-sonnet-5-5",
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      output_config: { effort: "medium", format: { type: "json_schema" } },
    });
    expect(headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    expect(body).not.toHaveProperty("thinking");
    // 책임·라인 판정도 응답 형식에 들어간다
    const { schema } = (body as { output_config: { format: { schema: JsonSchema } } }).output_config.format;
    expect(schema.required).toContain("verdict");
    // 근거(잘한 점·못한 점)를 쓴 뒤에 판정한다
    expect(Object.keys(schema.properties)).toEqual([
      "strengths",
      "weaknesses",
      "items",
      "verdict",
      "summary",
      "nextFocus",
    ]);
    expect(Object.keys(schema.properties.verdict.properties)).toEqual([
      "impact",
      "impactDetail",
      "decisiveLane",
      "botLaneGap",
      "laneDetail",
      "compAdvantage",
      "compDetail",
    ]);
  });

  it("판정(verdict)이 빠진 응답은 형식 오류", async () => {
    const { verdict: _omit, ...noVerdict } = sampleCoaching;
    const { client } = fakeAnthropic({ text: JSON.stringify(noVerdict) });
    await expect(requestCoaching(client, input)).rejects.toThrow("형식이 올바르지 않습니다");
  });

  it("서버 측 fallback이 없는 모델(Haiku)에는 fallbacks를 보내지 않는다", async () => {
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleCoaching) }, "claude-haiku-5-5");
    const result = await requestCoaching(client, input);
    expect(result.model).toBe("claude-haiku-5-5");
    expect(requests[0].body.model).toBe("claude-haiku-5-5");
    expect(requests[0].body).not.toHaveProperty("fallbacks");
    expect(requests[0].headers.get("anthropic-beta") ?? "").not.toContain("server-side-fallback");
  });

  it("프롬프트에는 요약 지표만 들어간다", async () => {
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleCoaching) });
    await requestCoaching(client, input);
    const prompt = JSON.stringify(requests[0].body.messages);
    expect(prompt).toContain("Syndra");
    expect(prompt).not.toContain("puuid");
    expect(prompt).not.toContain("participantFrames");
  });

  it("거절되면 CoachingError", async () => {
    const { client } = fakeAnthropic({ text: "", stop_reason: "refusal" });
    await expect(requestCoaching(client, input)).rejects.toThrow(CoachingError);
  });

  it("응답이 끊기면 CoachingError", async () => {
    const { client } = fakeAnthropic({ text: '{"summary": "', stop_reason: "max_tokens" });
    await expect(requestCoaching(client, input)).rejects.toThrow("끊겼습니다");
  });

  it("형식이 틀린 응답은 받아들이지 않는다", async () => {
    const { client } = fakeAnthropic({ text: JSON.stringify({ summary: "요약만" }) });
    await expect(requestCoaching(client, input)).rejects.toThrow("형식이 올바르지 않습니다");
  });
});
