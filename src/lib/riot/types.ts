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
  physicalDamageDealtToChampions: number;
  magicDamageDealtToChampions: number;
  trueDamageDealtToChampions: number;
  /** 다른 챔피언에게 건 CC 시간(초) */
  timeCCingOthers: number;
  totalDamageTaken: number;
  /** 방어력·보호막 등으로 줄인 피해 */
  damageSelfMitigated: number;
  /** 회복량: 흡혈·자가 회복·아군 회복을 모두 더한 값 */
  totalHeal: number;
  totalHealsOnTeammates: number;
  totalDamageShieldedOnTeammates: number;
  wardsPlaced: number;
  wardsKilled: number;
  /** 제어 와드 설치 수 */
  detectorWardsPlaced: number;
  /** 경기 끝 아이템 칸 (0 = 빈 칸) */
  item0: number;
  item1: number;
  item2: number;
  item3: number;
  item4: number;
  item5: number;
  item6: number;
}

export interface MatchDto {
  metadata: { matchId: string; participants: string[] };
  info: {
    gameCreation: number;
    gameDuration: number;
    /** "16.24.846.9498". 예전에 저장한 데이터에는 없을 수 있다 */
    gameVersion?: string;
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
  /** ITEM_PURCHASED / ITEM_SOLD / ITEM_DESTROYED */
  itemId?: number;
  /** ITEM_UNDO: 되돌리기 전 아이템(구매 취소면 산 아이템)과 되돌린 뒤 아이템(판매 취소면 돌아온 아이템) */
  beforeId?: number;
  afterId?: number;
  /** WARD_PLACED: 와드를 놓은 선수 */
  creatorId?: number;
  wardType?: string;
  /** ELITE_MONSTER_KILL: 잡은 팀, 몬스터 종류 (DRAGON이면 subType에 용 종류) */
  killerTeamId?: number;
  monsterType?: string;
  monsterSubType?: string;
  /** BUILDING_KILL: 건물 주인 팀(깨진 쪽), 종류, 라인 */
  teamId?: number;
  buildingType?: string;
  towerType?: string;
  laneType?: string;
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
