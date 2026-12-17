import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { CoachingInput } from "./input";

/** COACH_MODEL을 따로 정하지 않았을 때 쓰는 모델 */
export const DEFAULT_COACH_MODEL = "claude-sonnet-5-5";

/** 서버 측 거절 fallback(`fallbacks: "default"`)을 받는 모델. Haiku 등 나머지에는 보내지 않는다. */
const SERVER_FALLBACK_MODELS = new Set([
  "claude-sonnet-5-5",
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-fable-5-1",
  "claude-fable-5-2",
]);

export const Point = z.object({
  title: z.string().describe("한 줄 요약"),
  detail: z.string().describe("근거가 되는 숫자를 포함한 설명, 1~2문장"),
});

/** 누가 승패에 더 큰 영향을 줬는지, 어느 라인 차이가 승부를 갈랐는지 */
export const VerdictSchema = z.object({
  impact: z
    .enum(["me", "team", "both", "unclear"])
    .describe("승패에 더 큰 영향을 준 쪽: me(나), team(팀원), both(비슷함), unclear(근거 부족)"),
  impactDetail: z.string().describe("그렇게 본 근거, 숫자를 들어 1~2문장"),
  decisiveLane: z
    .enum(["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "NONE"])
    .describe("차이가 가장 크게 벌어져 승부를 가른 포지션. BOTTOM은 원딜+서폿 2:2. 뚜렷하지 않으면 NONE"),
  botLaneGap: z
    .enum(["ADC", "SUPPORT", "BOTH"])
    .nullable()
    .describe("decisiveLane이 BOTTOM일 때만: 원딜 차이(ADC), 서폿 차이(SUPPORT), 둘 다(BOTH). 아니면 null"),
  laneDetail: z.string().describe("그 라인 차이의 근거, 숫자를 들어 1~2문장"),
  compAdvantage: z
    .enum(["ally", "enemy", "even", "unclear"])
    .describe("조합이 어느 쪽에 유리했나: ally(우리), enemy(상대), even(비슷함), unclear(판단 어려움)"),
  compDetail: z.string().describe("조합 판단 근거와, 그 차이가 이 판 승패에 실제로 영향을 줬는지 1~3문장"),
});

export type Verdict = z.infer<typeof VerdictSchema>;

/** 근거(잘한 점·못한 점)를 먼저 쓰고 판정을 내리도록 verdict를 뒤에 둔다 */
export const CoachingSchema = z.object({
  strengths: z.array(Point).describe("잘한 점 1~3개"),
  weaknesses: z.array(Point).describe("못한 점 1~3개"),
  verdict: VerdictSchema,
  summary: z.string().describe("이 판을 한두 문장으로 정리"),
  nextFocus: Point.describe("다음 판에 신경 쓸 것 딱 1가지"),
});

/** 프롬프트나 응답 형식을 바꾸면 올린다. 예전 버전 코칭은 다시 분석할 수 있다 */
export const COACHING_PROMPT_VERSION = 3;

export type Coaching = z.infer<typeof CoachingSchema>;

export class CoachingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoachingError";
  }
}

export const SYSTEM_PROMPT = `너는 리그 오브 레전드 개인 코치다. 사용자는 자기 경기 한 판의 요약 지표를 JSON으로 보낸다.

- 숫자는 코드로 이미 계산한 값이다. 다시 계산하거나 없는 숫자를 지어내지 말고, 주어진 값만 근거로 해석한다.
- laneDiffAt10, laneDiffAt15, goldLead.lane은 (나 - 라인 상대), goldLead.team은 (우리 팀 - 상대 팀)이다. null은 데이터가 없다는 뜻이다 (라인 상대가 없는 모드이거나 경기가 그 전에 끝남).
- myRecentAverage는 이 판을 포함한 최근 내 평균이다 (없으면 null). 이 판이 평소보다 나았는지 못했는지 비교하는 데 쓴다.
- teamComparison은 포지션별 우리 팀(ally) 대 상대 팀(enemy)이다. isMe가 true인 줄이 나다. diffAt10, diffAt15, finalGoldDiff는 (우리 - 상대)이고, finalGoldRatio는 (우리 / 상대) 최종 골드 비율이다. damageShare는 팀 딜량 중 비중, killParticipation은 킬 관여율(0~1)이다. coreItems는 경기 끝에 가지고 있던 코어 아이템과 완성 시각이다 (아이템 정보를 못 받았으면 빈 배열). botLaneGoldDiff는 원딜+서폿 2:2 골드 차이다. teamComparison이 비어 있으면 포지션이 없는 모드다.

verdict는 이렇게 판정한다.
- impact: 이 판 승패에 나와 팀원 중 누구의 영향이 컸는지. 진 판이면 누구 탓이 컸는지, 이긴 판이면 누가 이끌었는지다. 사용자가 원딜이든 아니든 공정하게 판정한다. 코칭 대상이 나라고 해서 me로 기울지 않는다.
- me는 결과를 바꾼 내 판단 실수(이긴 판이면 내 활약)가 데이터에서 구체적으로 보일 때만 쓴다. 예: 수적 열세가 아닌데(도움이 적은 데스) 혼자 죽은 데스가 반복됨, 상성으로 설명되지 않는 큰 CS 손해, 딜 비중·킬 관여가 myRecentAverage보다 뚜렷하게 낮음.
- 최종 골드 차이는 책임의 근거가 아니다. 결과일 뿐이다: 진 팀의 캐리 포지션은 집중 견제와 셧다운으로 골드가 크게 벌어지고, 상대 캐리가 많이 먹은 건 상대 팀이 몰아준 결과일 수 있다.
- 포지션끼리 골드 차이의 절대값을 비교하지 않는다. 원딜·미드는 원래 골드를 많이 벌어 차이도 크게 난다. 포지션 사이 비교는 finalGoldRatio로 한다.
- 여러 명에게 잡힌 데스(deaths의 assists가 2명 이상)는 그 자체로 내 실수가 아니다. 팀의 위치·시야·합류 문제일 수 있다.
- 먼저 죽은 쪽이 싸움을 건 쪽은 아니다. 누가 싸움을 걸었는지는 데이터에 없으니 단정하지 않는다.
- 이 기준으로 확신이 서지 않으면 both나 unclear로 한다. me는 기본값이 아니다.
- 15분 라인전 차이만으로 책임을 정하지 않는다. 후반에 강해지는 챔피언(왕귀)은 라인전 손해가 예상된 것일 수 있으니, finalGoldDiff·damageShare·goldLead의 후반 흐름·coreItems 완성 시각까지 보고 라인전 손해를 후반에 만회했는지 따진다. 반대로 라인전에 강한 챔피언이 앞서고도 굴리지 못했다면 그것도 짚는다.
- 팀원 탓이 컸더라도 내가 할 수 있었던 일이 있으면 못한 점과 다음 판에 신경 쓸 것에 쓴다. 팀 탓으로 끝내지 않는다.
- decisiveLane: 차이가 가장 크게 벌어져 승부에 영향을 준 포지션. 라인전만이 아니라 경기 끝까지의 흐름으로 본다. 원딜과 서폿은 함께 BOTTOM으로 본다.
- botLane은 라인전(untilMin분까지) 바텀 듀오의 사실 기록이다 (ally 우리, enemy 상대). deaths[].firstDown은 그 싸움(30초 안에 이어진 데스)에서 먼저 죽은 쪽(ADC/SUPPORT)이고, 정글·미드·탑이 끼면 GANK다. 먼저 죽었다고 그쪽 책임이라는 뜻은 아니다. deaths[].levels와 deaths[].coreItems는 그때 이 팀 원딜·서폿과 상대 원딜·서폿의 레벨과 완성해 둔 코어 아이템이다. csDiffWhileSupportDown은 원딜 CS 차이 중 서폿이 먼저 죽은 뒤 2분 동안 벌어진 몫이다.
- botLaneGap: decisiveLane이 BOTTOM일 때만 원딜 차이인지 서폿 차이인지 정한다. 숫자만으로 단정하지 말고 맥락을 함께 본다: 양 팀 바텀 조합과 상성(예: 사거리가 길거나 라인 클리어가 빠른 상대 원딜이면 CS를 이기기 어렵다), 싸움이 난 시점의 레벨 차이(deaths[].levels, 상대만 6레벨 같은 강해지는 타이밍), 아이템 차이(deaths[].coreItems, 상대가 1코어를 막 완성한 타이밍). 원딜이 밀렸어도 서폿이 불리한 타이밍에 먼저 걸어 생긴 차이면 서폿 차이다. 근거가 부족하면 BOTH로 하고 laneDetail에 무엇을 확신할 수 없는지 쓴다. BOTTOM이 아니면 null.
- teamComps는 양 팀 조합의 이 판 기록이다: champions(탑·정글·미드·원딜·서폿 순), damageMix(챔피언에게 준 피해의 물리·마법·고정 비율), ccSeconds(CC 시간 합), damageAbsorbed(받은 피해 + 줄인 피해 합, 앞에서 버틴 정도). objectives는 에픽 몬스터·포탑·억제기를 어느 쪽이 언제 가져갔는지다. deaths[].lostAfter는 그 데스 뒤 1분 안에 상대가 가져간 것이다.
- compAdvantage: 챔피언 이름으로 아는 조합의 성격(이니시와 받아치기, 앞라인, 포킹, 스플릿, 원딜 보호, 강해지는 시점)과 teamComps 기록을 함께 보고 어느 조합이 유리했는지 정한다. 한쪽 딜이 물리나 마법에 크게 쏠렸는지도 본다. compDetail에는 그 차이가 이 판에서 실제로 드러났는지 쓴다: 예를 들어 후반 조합이 경기 시간(durationMin)이 짧아 힘을 못 썼는지, 이니시 조합이 한타·오브젝트(objectives)를 가져갔는지. 조합만으로 승패를 설명하지 않는다. 근거가 약하면 unclear, 비슷하면 even.
- 잘한 점과 못한 점은 각각 1~3개. 항목마다 근거가 되는 숫자를 든다.
- 다음 판에 신경 쓸 것은 딱 1가지. 다음 판에서 바로 해 볼 수 있는 구체적인 행동으로 쓴다.
- 잘한 점·못한 점·다음 판에 신경 쓸 것은 승패보다 내 플레이에 초점을 둔다. 이긴 판에도 고칠 점이, 진 판에도 잘한 점이 있을 수 있다. 내 플레이에 초점을 두는 것과 판정(impact)에서 나를 탓하는 것은 다르다.
- 한국어로 짧고 직설적으로 쓴다. CS, 갱, 시야, 합류 같은 롤 용어는 그대로 써도 된다.`;

export function buildUserPrompt(input: CoachingInput): string {
  return `이번 판 요약 지표입니다.\n\n${JSON.stringify(input, null, 2)}`;
}

/** Claude 클라이언트와 코칭에 쓸 모델 */
export interface CoachClient {
  anthropic: Pick<Anthropic, "beta">;
  model: string;
}

/** 한 판의 요약 지표로 Claude 코칭을 받는다. */
export async function requestCoaching(
  client: CoachClient,
  input: CoachingInput,
): Promise<{ coaching: Coaching; model: string }> {
  const { data, model } = await requestStructured(client, {
    system: SYSTEM_PROMPT,
    prompt: buildUserPrompt(input),
    schema: CoachingSchema,
  });
  return { coaching: data, model };
}

/** 시스템 프롬프트와 입력을 보내 schema 모양의 JSON을 받는다. 코칭과 주간 리포트가 함께 쓴다. */
export async function requestStructured<T>(
  client: CoachClient,
  { system, prompt, schema }: { system: string; prompt: string; schema: z.ZodType<T> },
): Promise<{ data: T; model: string }> {
  const fallback = SERVER_FALLBACK_MODELS.has(client.model);
  const response = await client.anthropic.beta.messages.create({
    model: client.model,
    max_tokens: 16000,
    // 안전 분류기가 거절하면 서버가 권장 모델로 다시 시도한다 (지원하는 모델만).
    ...(fallback ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
    system,
    messages: [{ role: "user", content: prompt }],
  });

  if (response.stop_reason === "refusal") {
    throw new CoachingError("Claude가 이 요청에 답하지 않았습니다.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new CoachingError("AI 응답이 너무 길어 중간에 끊겼습니다.");
  }
  // stop_reason을 먼저 확인해야 하므로 parse() 대신 create() 뒤에 직접 검증한다.
  const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  const parsed = schema.safeParse(safeJson(text));
  if (!parsed.success) {
    throw new CoachingError("AI 응답 형식이 올바르지 않습니다.");
  }
  return { data: parsed.data, model: response.model };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
