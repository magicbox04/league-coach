export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

type Env = Record<string, string | undefined>;

export interface RiotId {
  gameName: string;
  tagLine: string;
}

export interface RiotConfig extends RiotId {
  apiKey: string;
  platform: string;
}

/** 빠진 변수는 이름만 알려 주고 값은 메시지에 넣지 않는다. */
function requireVars<const K extends string>(env: Env, names: readonly K[]): Record<K, string> {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new ConfigError(`.env에 다음 값이 없습니다: ${missing.join(", ")}`);
  }
  return Object.fromEntries(names.map((name) => [name, env[name]!.trim()])) as Record<K, string>;
}

/** 화면에서 내 경기를 고를 때 쓴다. API 키는 필요 없다. */
export function loadRiotId(env: Env = process.env): RiotId {
  const vars = requireVars(env, ["RIOT_GAME_NAME", "RIOT_TAG_LINE"]);
  return { gameName: vars.RIOT_GAME_NAME, tagLine: vars.RIOT_TAG_LINE };
}

/** Riot API를 부를 때 쓴다. */
export function loadRiotConfig(env: Env = process.env): RiotConfig {
  const vars = requireVars(env, ["RIOT_API_KEY", "RIOT_PLATFORM", "RIOT_GAME_NAME", "RIOT_TAG_LINE"]);
  return {
    apiKey: vars.RIOT_API_KEY,
    platform: vars.RIOT_PLATFORM,
    gameName: vars.RIOT_GAME_NAME,
    tagLine: vars.RIOT_TAG_LINE,
  };
}

/** Claude API 키. SDK가 다른 자격 증명으로 몰래 넘어가지 않도록 .env 값을 직접 넘긴다. */
export function loadAnthropicKey(env: Env = process.env): string {
  return requireVars(env, ["ANTHROPIC_API_KEY"]).ANTHROPIC_API_KEY;
}

/** 코칭·주간 리포트에 쓸 Claude 모델. 비어 있으면 fallback 값을 쓴다. */
export function coachModel(fallback: string, env: Env = process.env): string {
  return env.COACH_MODEL?.trim() || fallback;
}

export function databasePath(env: Env = process.env): string {
  return env.DATABASE_PATH?.trim() || "data/lolcoach.db";
}
