import { Ball, PlayerRole } from "./types";

export function formatOvers(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

export function calcRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return (runs / (legalBalls / 6)).toFixed(2);
}

export function calcRequiredRunRate(
  runsNeeded: number,
  ballsRemaining: number
): string {
  if (runsNeeded <= 0) return "0.00";
  if (ballsRemaining <= 0) return "-";
  return (runsNeeded / (ballsRemaining / 6)).toFixed(2);
}

export function calcStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return "0.0";
  return ((runs * 100) / balls).toFixed(1);
}

export function calcEconomy(runsConceded: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return (runsConceded / (legalBalls / 6)).toFixed(2);
}

export function formatPlayerName(
  player: { name: string; isCaptain?: boolean; userId?: number | null },
  teamCreatedByUserId?: number | null
): string {
  const isCap =
    Boolean(player.isCaptain) ||
    (teamCreatedByUserId != null && player.userId === teamCreatedByUserId);
  return isCap ? `${player.name} (c)` : player.name;
}

export function formatRoleLabel(role: PlayerRole): string {
  switch (role) {
    case "BATSMAN":
      return "Batsman";
    case "BOWLER":
      return "Bowler";
    case "ALL_ROUNDER":
      return "All-Rounder";
    case "WICKET_KEEPER":
      return "Wicket-Keeper";
  }
}

export function getBallBadge(ball: Ball): {
  label: string;
  tone: "dot" | "run" | "four" | "six" | "wicket" | "extra";
} {
  if (ball.isWicket) {
    const total = ball.runsScored + ball.extraRuns;
    return {
      label: total > 0 ? `W+${total}` : "W",
      tone: "wicket",
    };
  }
  if (ball.extraType === "WIDE") {
    return {
      label: ball.extraRuns > 1 ? `WD+${ball.extraRuns - 1}` : "WD",
      tone: "extra",
    };
  }
  if (ball.extraType === "NO_BALL") {
    const add = ball.runsScored + Math.max(0, ball.extraRuns - 1);
    return {
      label: add > 0 ? `NB+${add}` : "NB",
      tone: "extra",
    };
  }
  if (ball.extraType === "BYE") {
    return { label: `${ball.extraRuns}B`, tone: "extra" };
  }
  if (ball.extraType === "LEG_BYE") {
    return { label: `${ball.extraRuns}LB`, tone: "extra" };
  }
  if (ball.runsScored === 4) return { label: "4", tone: "four" };
  if (ball.runsScored === 6) return { label: "6", tone: "six" };
  if (ball.runsScored === 0) return { label: "•", tone: "dot" };
  return { label: String(ball.runsScored), tone: "run" };
}
