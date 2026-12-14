import { prisma } from "./prisma";

export async function getFullMatchById(matchId: number) {
  return prisma.match.findUnique({
    where: { id: matchId },
    include: {
      teamA: {
        include: {
          createdBy: { select: { id: true, name: true } },
          players: { orderBy: [{ jerseyNumber: "asc" }, { id: "asc" }] },
        },
      },
      teamB: {
        include: {
          createdBy: { select: { id: true, name: true } },
          players: { orderBy: [{ jerseyNumber: "asc" }, { id: "asc" }] },
        },
      },
      tossWinner: true,
      winnerTeam: true,
      innings: {
        orderBy: { inningsNumber: "asc" },
        include: {
          battingTeam: true,
          bowlingTeam: true,
          striker: true,
          nonStriker: true,
          currentBowler: true,
          battingScores: {
            orderBy: { battingOrder: "asc" },
            include: {
              player: true,
              bowler: true,
              fielder: true,
            },
          },
          bowlingScores: {
            orderBy: { bowlingOrder: "asc" },
            include: {
              player: true,
            },
          },
          balls: {
            orderBy: { sequenceNumber: "asc" },
            include: {
              batsman: true,
              nonStriker: true,
              bowler: true,
              dismissedPlayer: true,
              fielder: true,
            },
          },
        },
      },
    },
  });
}

export async function listMatchesWithSummary() {
  return prisma.match.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      teamA: {
        include: {
          createdBy: { select: { id: true, name: true } },
        },
      },
      teamB: {
        include: {
          createdBy: { select: { id: true, name: true } },
        },
      },
      tossWinner: true,
      winnerTeam: true,
      innings: {
        orderBy: { inningsNumber: "asc" },
        include: {
          battingTeam: true,
        },
      },
    },
  });
}
