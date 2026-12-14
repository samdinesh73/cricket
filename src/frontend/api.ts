import {
  AccountData,
  AuthUser,
  AvailableRegisteredPlayer,
  BattingStyle,
  ExtraType,
  Match,
  MatchType,
  Player,
  PlayerRole,
  Team,
  TossDecision,
  UserRole,
  WicketType,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{
      ok: boolean;
      appName: string;
      database: string;
      host?: string;
      schema?: string;
      error?: string;
    }>("/health"),

  me: () => request<{ user: AuthUser | null }>("/auth/me"),

  login: (payload: { mobileNumber: string; password: string }) =>
    request<{ user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: {
    name: string;
    mobileNumber: string;
    password: string;
    role: UserRole;
  }) =>
    request<{ user: AuthUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  logout: () => request<{ ok: boolean }>("/auth/logout", { method: "POST" }),

  getAccount: () => request<{ account: AccountData }>("/account"),

  updateAccount: (payload: {
    name: string;
    mobileNumber: string;
    currentPassword?: string;
    newPassword?: string;
    playerProfiles?: {
      id: number;
      jerseyNumber: number | null;
      role: PlayerRole;
      battingStyle: BattingStyle;
      bowlingStyle: string | null;
      imageUrl?: string | null;
    }[];
  }) =>
    request<{ account: AccountData }>("/account", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getTeams: () => request<{ teams: Team[] }>("/teams"),

  createTeam: (payload: {
    name: string;
    shortName: string;
    color: string;
    city?: string;
    imageUrl?: string | null;
  }) =>
    request<{ team: Team }>("/teams", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateTeam: (
    id: number,
    payload: {
      name?: string;
      shortName?: string;
      color?: string;
      city?: string;
      imageUrl?: string | null;
    }
  ) =>
    request<{ team: Team }>(`/teams/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteTeam: (id: number) =>
    request<{ deleted: boolean }>(`/teams/${id}`, { method: "DELETE" }),

  getAvailablePlayers: (teamId?: number) =>
    request<{ players: AvailableRegisteredPlayer[] }>(
      teamId ? `/players/available?teamId=${teamId}` : "/players/available"
    ),

  createPlayer: (payload: {
    teamId: number;
    existingUserId?: number;
    name?: string;
    jerseyNumber?: number | null;
    role: PlayerRole;
    battingStyle: BattingStyle;
    bowlingStyle?: string;
    imageUrl?: string | null;
    isCaptain?: boolean;
    mobileNumber?: string;
    password?: string;
  }) =>
    request<{ player: Player }>("/players", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updatePlayer: (
    id: number,
    payload: {
      name?: string;
      jerseyNumber?: number | null;
      role?: PlayerRole;
      battingStyle?: BattingStyle;
      bowlingStyle?: string | null;
      imageUrl?: string | null;
      isCaptain?: boolean;
      mobileNumber?: string | null;
      password?: string;
    }
  ) =>
    request<{ player: Player }>(`/players/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deletePlayer: (id: number) =>
    request<{ deleted: boolean }>(`/players/${id}`, { method: "DELETE" }),

  getMatches: () => request<{ matches: Match[] }>("/matches"),

  getMatch: (id: number) => request<{ match: Match }>(`/matches/${id}`),

  createMatch: (payload: {
    title?: string;
    venue?: string;
    matchType: MatchType;
    totalOvers: number;
    teamAId: number;
    teamBId: number;
    tossWinnerId: number;
    tossDecision: TossDecision;
    strikerId?: number;
    nonStrikerId?: number;
    currentBowlerId?: number;
  }) =>
    request<{ match: Match }>("/matches", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteMatch: (id: number) =>
    request<{ deleted: boolean }>(`/matches/${id}`, { method: "DELETE" }),

  updateLineup: (
    matchId: number,
    payload: {
      action:
        | "SET_LINEUP"
        | "SWAP_STRIKE"
        | "END_INNINGS"
        | "START_SECOND_INNINGS";
      strikerId?: number | null;
      nonStrikerId?: number | null;
      currentBowlerId?: number | null;
    }
  ) =>
    request<{ match: Match }>(`/matches/${matchId}/lineup`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  recordBall: (
    matchId: number,
    payload: {
      runsScored: number;
      extraType: ExtraType;
      extraRuns: number;
      isWicket: boolean;
      wicketType?: WicketType | null;
      dismissedPlayerId?: number | null;
      fielderId?: number | null;
      nextBatsmanId?: number | null;
      commentary?: string;
    }
  ) =>
    request<{ match: Match }>(`/matches/${matchId}/balls`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  undoLastBall: (matchId: number) =>
    request<{ match: Match }>(`/matches/${matchId}/undo`, {
      method: "POST",
    }),
};
