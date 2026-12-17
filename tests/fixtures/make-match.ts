import type { MatchDto, TimelineDto } from "@/lib/riot/types";
import matchFixture from "./riot/match.json" with { type: "json" };
import timelineFixture from "./riot/timeline.json" with { type: "json" };

/** 픽스처 경기를 matchId와 시작 시각만 바꿔 복제한다. */
export function makeMatch(matchId: string, gameCreation = 1765000000000): { match: MatchDto; timeline: TimelineDto } {
  const match = structuredClone(matchFixture) as MatchDto;
  const timeline = structuredClone(timelineFixture) as TimelineDto;
  match.metadata.matchId = matchId;
  match.info.gameCreation = gameCreation;
  timeline.metadata.matchId = matchId;
  return { match, timeline };
}
