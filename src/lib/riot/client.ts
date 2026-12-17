import { RateLimiter, systemClock, type Clock } from "./rate-limiter";
import { accountRegion, matchRegion } from "./routing";
import type { MatchDto, RiotAccount, TimelineDto } from "./types";

export class RiotApiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`Riot API 요청 실패 (${status}): ${path}`);
    this.name = "RiotApiError";
  }
}

export interface RiotClientOptions {
  apiKey: string;
  platform: string;
  fetch?: typeof fetch;
  clock?: Clock;
  limiter?: RateLimiter;
  /** 429를 받았을 때 다시 시도하는 최대 횟수. */
  maxRetries?: number;
}

export interface MatchIdsQuery {
  start?: number;
  count?: number;
  queue?: number;
  /** epoch 초 */
  startTime?: number;
}

const DEFAULT_RETRY_AFTER_SEC = 1;

export class RiotClient {
  private readonly apiKey: string;
  private readonly accountHost: string;
  private readonly matchHost: string;
  private readonly fetch: typeof fetch;
  private readonly clock: Clock;
  private readonly limiter: RateLimiter;
  private readonly maxRetries: number;

  constructor(options: RiotClientOptions) {
    if (!options.apiKey) throw new Error("RIOT_API_KEY가 비어 있습니다.");
    this.apiKey = options.apiKey;
    this.accountHost = `https://${accountRegion(options.platform)}.api.riotgames.com`;
    this.matchHost = `https://${matchRegion(options.platform)}.api.riotgames.com`;
    this.fetch = options.fetch ?? fetch;
    this.clock = options.clock ?? systemClock;
    this.limiter = options.limiter ?? new RateLimiter(undefined, this.clock);
    this.maxRetries = options.maxRetries ?? 3;
  }

  getAccountByRiotId(gameName: string, tagLine: string): Promise<RiotAccount> {
    const path = `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`;
    return this.get(this.accountHost, path);
  }

  getMatchIds(puuid: string, query: MatchIdsQuery = {}): Promise<string[]> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) params.set(key, String(value));
    }
    const qs = params.size > 0 ? `?${params}` : "";
    return this.get(this.matchHost, `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids${qs}`);
  }

  getMatch(matchId: string): Promise<MatchDto> {
    return this.get(this.matchHost, `/lol/match/v5/matches/${encodeURIComponent(matchId)}`);
  }

  getTimeline(matchId: string): Promise<TimelineDto> {
    return this.get(this.matchHost, `/lol/match/v5/matches/${encodeURIComponent(matchId)}/timeline`);
  }

  private async get<T>(host: string, path: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      await this.limiter.acquire();
      const res = await this.fetch(host + path, { headers: { "X-Riot-Token": this.apiKey } });

      if (res.ok) return (await res.json()) as T;
      if (res.status !== 429 || attempt >= this.maxRetries) {
        throw new RiotApiError(res.status, path);
      }
      await this.clock.sleep(retryAfterMs(res.headers.get("Retry-After")));
    }
  }
}

function retryAfterMs(header: string | null): number {
  const sec = Number(header);
  return (Number.isFinite(sec) && sec > 0 ? sec : DEFAULT_RETRY_AFTER_SEC) * 1_000;
}
