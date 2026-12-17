import Anthropic from "@anthropic-ai/sdk";
import { COACH_MODEL } from "@/lib/coach/coach";

/** 실제 SDK에 가짜 fetch를 꽂아 Claude API를 부르지 않고 요청과 응답 처리를 검사한다. */
export function fakeAnthropic(reply: { text: string; stop_reason?: string }) {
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
