/** Riot API 응답 중 이 앱이 쓰는 필드만 적은 타입. */

export interface RiotAccount {
  puuid: string;
  gameName: string;
  tagLine: string;
}

export interface MatchParticipant {
  puuid: string;
  participantId: number;
  teamId: number;
  championName: string;
  teamPosition: string;
  win: boolean;
  kills: number;
  deaths: number;
  assists: number;
  totalMinionsKilled: number;
  neutralMinionsKilled: number;
  goldEarned: number;
  visionScore: number;
  totalDamageDealtToChampions: number;
  wardsPlaced: number;
  wardsKilled: number;
  /** 제어 와드 설치 수 */
  detectorWardsPlaced: number;
}

export interface MatchDto {
  metadata: { matchId: string; participants: string[] };
  info: {
    gameCreation: number;
    gameDuration: number;
    queueId: number;
    participants: MatchParticipant[];
  };
}

export interface ParticipantFrame {
  participantId: number;
  totalGold: number;
  xp: number;
  minionsKilled: number;
  jungleMinionsKilled: number;
  position: { x: number; y: number };
}

export interface TimelineEvent {
  type: string;
  timestamp: number;
  killerId?: number;
  victimId?: number;
  assistingParticipantIds?: number[];
  position?: { x: number; y: number };
  /** LEVEL_UP: 레벨이 오른 선수와 오른 뒤 레벨 */
  participantId?: number;
  level?: number;
  /** WARD_PLACED: 와드를 놓은 선수 */
  creatorId?: number;
  wardType?: string;
}

export interface TimelineDto {
  metadata: { matchId: string; participants: string[] };
  info: {
    frameInterval: number;
    frames: {
      timestamp: number;
      participantFrames: Record<string, ParticipantFrame>;
      events: TimelineEvent[];
    }[];
  };
}
