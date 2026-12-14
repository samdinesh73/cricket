export type UserRole = "CAPTAIN" | "PLAYER";
export type PlayerRole = "BATSMAN" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
export type BattingStyle = "RIGHT_HAND" | "LEFT_HAND";
export type MatchType = "T10" | "T20" | "ODI" | "CUSTOM";
export type TossDecision = "BAT" | "BOWL";
export type MatchStatus = "UPCOMING" | "LIVE" | "INNINGS_BREAK" | "COMPLETED";
export type ExtraType = "NONE" | "WIDE" | "NO_BALL" | "BYE" | "LEG_BYE";
export type WicketType =
  | "BOWLED"
  | "CAUGHT"
  | "LBW"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  | "RETIRED_HURT";

export interface AuthUser {
  id: number;
  name: string;
  mobileNumber: string;
  role: UserRole;
}

export interface AccountPlayerProfile {
  id: number;
  teamId: number;
  name: string;
  jerseyNumber: number | null;
  role: PlayerRole;
  battingStyle: BattingStyle;
  bowlingStyle: string | null;
  imageUrl?: string | null;
  isCaptain: boolean;
  team: {
    id: number;
    name: string;
    shortName: string;
    color: string;
  };
}

export interface AccountData {
  id: number;
  name: string;
  mobileNumber: string;
  role: UserRole;
  playerProfiles: AccountPlayerProfile[];
}

export interface AvailableRegisteredPlayer {
  id: number;
  name: string;
  mobileNumber: string;
  role?: UserRole;
  teamCount?: number;
}

export interface Player {
  id: number;
  teamId: number;
  userId?: number | null;
  mobileNumber?: string | null;
  name: string;
  jerseyNumber: number | null;
  role: PlayerRole;
  battingStyle: BattingStyle;
  bowlingStyle: string | null;
  imageUrl?: string | null;
  isCaptain?: boolean;
}

export interface Team {
  id: number;
  name: string;
  shortName: string;
  color: string;
  city: string | null;
  imageUrl?: string | null;
  createdByUserId?: number | null;
  createdBy?: { id: number; name: string } | null;
  canManage?: boolean;
  players?: Player[];
  _count?: { players: number };
}

export interface BattingScore {
  id: number;
  inningsId: number;
  playerId: number;
  battingOrder: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalType: WicketType | null;
  dismissalText: string | null;
  bowlerId: number | null;
  fielderId: number | null;
  player: Player;
  bowler: Player | null;
  fielder: Player | null;
}

export interface BowlingScore {
  id: number;
  inningsId: number;
  playerId: number;
  bowlingOrder: number;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  player: Player;
}

export interface Ball {
  id: number;
  inningsId: number;
  sequenceNumber: number;
  overNumber: number;
  ballInOver: number;
  isLegalDelivery: boolean;
  batsmanId: number;
  nonStrikerId: number;
  bowlerId: number;
  runsScored: number;
  extraRuns: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: WicketType | null;
  dismissedPlayerId: number | null;
  fielderId: number | null;
  commentary: string | null;
  batsman: Player;
  nonStriker: Player;
  bowler: Player;
  dismissedPlayer: Player | null;
  fielder: Player | null;
}

export interface Innings {
  id: number;
  matchId: number;
  inningsNumber: number;
  battingTeamId: number;
  bowlingTeamId: number;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  targetRuns: number | null;
  strikerId: number | null;
  nonStrikerId: number | null;
  currentBowlerId: number | null;
  isCompleted: boolean;
  battingTeam: Team;
  bowlingTeam: Team;
  striker?: Player | null;
  nonStriker?: Player | null;
  currentBowler?: Player | null;
  battingScores?: BattingScore[];
  bowlingScores?: BowlingScore[];
  balls?: Ball[];
}

export interface Match {
  id: number;
  title: string;
  venue: string | null;
  matchType: MatchType;
  totalOvers: number;
  teamAId: number;
  teamBId: number;
  tossWinnerId: number | null;
  tossDecision: TossDecision | null;
  status: MatchStatus;
  winnerTeamId: number | null;
  resultSummary: string | null;
  currentInningsNumber: number;
  createdAt: string;
  canScore?: boolean;
  teamA: Team;
  teamB: Team;
  tossWinner: Team | null;
  winnerTeam: Team | null;
  innings: Innings[];
}
