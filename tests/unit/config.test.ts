import { describe, expect, it } from "vitest";
import { coachModel, ConfigError, databasePath, loadAnthropicKey, loadRiotConfig, loadRiotId } from "@/lib/config";

const full = {
  RIOT_API_KEY: " RGAPI-test-key-not-real ",
  RIOT_PLATFORM: "kr",
  RIOT_GAME_NAME: "테스트 소환사",
  RIOT_TAG_LINE: "KR1",
};

describe("loadRiotConfig", () => {
  it("값을 다듬어 돌려준다", () => {
    expect(loadRiotConfig(full)).toEqual({
      apiKey: "RGAPI-test-key-not-real",
      platform: "kr",
      gameName: "테스트 소환사",
      tagLine: "KR1",
    });
  });

  it("빠지거나 빈 변수의 이름만 알려 준다", () => {
    const error = (() => {
      try {
        loadRiotConfig({ ...full, RIOT_GAME_NAME: "  ", RIOT_TAG_LINE: undefined });
      } catch (e) {
        return e;
      }
    })();
    expect(error).toBeInstanceOf(ConfigError);
    expect(String(error)).toContain("RIOT_GAME_NAME, RIOT_TAG_LINE");
    expect(String(error)).not.toContain("RGAPI");
  });
});

describe("loadRiotId", () => {
  it("API 키 없이도 Riot ID만 읽는다", () => {
    expect(loadRiotId({ RIOT_GAME_NAME: "테스트 소환사", RIOT_TAG_LINE: "KR1" })).toEqual({
      gameName: "테스트 소환사",
      tagLine: "KR1",
    });
  });

  it("Riot ID가 없으면 ConfigError", () => {
    expect(() => loadRiotId({})).toThrow(ConfigError);
  });
});

describe("loadAnthropicKey", () => {
  it("키를 돌려주고, 비어 있으면 변수 이름만 알려 준다", () => {
    expect(loadAnthropicKey({ ANTHROPIC_API_KEY: " sk-ant-test-not-real " })).toBe("sk-ant-test-not-real");
    expect(() => loadAnthropicKey({ ANTHROPIC_API_KEY: "" })).toThrow("ANTHROPIC_API_KEY");
  });
});

describe("coachModel", () => {
  it("COACH_MODEL이 있으면 그 모델, 없으면 기본 모델", () => {
    expect(coachModel("claude-sonnet-5-5", {})).toBe("claude-sonnet-5-5");
    expect(coachModel("claude-sonnet-5-5", { COACH_MODEL: " claude-haiku-5-5 " })).toBe("claude-haiku-5-5");
  });
});

describe("databasePath", () => {
  it("없으면 기본 경로를 쓴다", () => {
    expect(databasePath({})).toBe("data/lolcoach.db");
    expect(databasePath({ DATABASE_PATH: "/tmp/x.db" })).toBe("/tmp/x.db");
  });
});
