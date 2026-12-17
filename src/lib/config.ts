export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

type Env = Record<string, string | undefined>;

export interface RiotConfig {
  apiKey: string;
  platform: string;
  gameName: string;
  tagLine: string;
}

const RIOT_VARS = ["RIOT_API_KEY", "RIOT_PLATFORM", "RIOT_GAME_NAME", "RIOT_TAG_LINE"] as const;

/** 빠진 변수는 이름만 알려 주고 값은 메시지에 넣지 않는다. */
export function loadRiotConfig(env: Env = process.env): RiotConfig {
  const missing = RIOT_VARS.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new ConfigError(`.env에 다음 값이 없습니다: ${missing.join(", ")}`);
  }
  return {
    apiKey: env.RIOT_API_KEY!.trim(),
    platform: env.RIOT_PLATFORM!.trim(),
    gameName: env.RIOT_GAME_NAME!.trim(),
    tagLine: env.RIOT_TAG_LINE!.trim(),
  };
}

export function databasePath(env: Env = process.env): string {
  return env.DATABASE_PATH?.trim() || "data/lolcoach.db";
}
