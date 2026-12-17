import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { COACH_MODEL, CoachingError, requestCoaching, SYSTEM_PROMPT } from "@/lib/coach/coach";
import { buildCoachingInput } from "@/lib/coach/input";
import { computeMatchMetrics } from "@/lib/metrics";
import { sampleCoaching } from "../fixtures/coaching";
import { makeMatch } from "../fixtures/make-match";

const { match, timeline } = makeMatch("KR_7000000001");
const input = buildCoachingInput(computeMatchMetrics(match, timeline, "test-puuid-me"));

/** 실제 SDK에 가짜 fetch를 꽂아 Claude API를 부르지 않고 요청과 응답 처리를 검사한다. */
function fakeAnthropic(reply: { text: string; stop_reason?: string }) {
  const requests: { headers: Headers; body: Record<string, unknown> }[] = [];
  const client = new Anthropic({
    apiKey: "sk-ant-test-not-real",
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push({ headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) });
      const message = {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: COACH_MODEL,
        content: [{ type: "text", text: reply.text }],
        stop_reason: reply.stop_reason ?? "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 10 },
      };
      return new Response(JSON.stringify(message), { headers: { "content-type": "application/json" } });
    },
  });
  return { client, requests };
}

describe("requestCoaching", () => {
  it("요약 지표로 요청하고 구조화된 코칭을 돌려준다", async () => {
    const { client, requests } = fakeAnthropic({ text: JSON.stringify(sampleCoaching) });
    const result = await requestCoaching(client, input);

    expect(result).toEqual({ coaching: sampleCoaching, model: COACH_MODEL });

    const { headers, body } = requests[0];
    expect(body).toMatchObject({
      model: "claude-opus-5-5",
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      output_config: { effort: "medium", format: { type: "json_schema" } },
    });
    expect(headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    expect(body).not.toHaveProperty("thinking");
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
