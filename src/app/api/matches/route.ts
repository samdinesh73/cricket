import { MatchType, TossDecision } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import { getFullMatchById, listMatchesWithSummary } from "@/backend/matchQueries";
import { prisma } from "@/backend/prisma";

const VALID_TYPES: MatchType[] = ["T10", "T20", "ODI", "CUSTOM"];
const VALID_DECISIONS: TossDecision[] = ["BAT", "BOWL"];

export async function GET() {
  try {
    const user = await getCurrentUser();
    const matches = await listMatchesWithSummary();
    const matchesWithPermissions = matches.map((m) => ({
      ...m,
      canScore: canCaptainScoreMatch(user, m),
    }));

    return NextResponse.json({ matches: matchesWithPermissions });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch matches",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const teamAId = Number(body.teamAId);
    const teamBId = Number(body.teamBId);
    const totalOvers = Number(body.totalOvers ?? 20);
    const matchType: MatchType = VALID_TYPES.includes(body.matchType)
      ? body.matchType
      : "T20";
    const venue = body.venue ? String(body.venue).trim() : null;
    const tossWinnerId = body.tossWinnerId ? Number(body.tossWinnerId) : teamAId;
    const tossDecision: TossDecision = VALID_DECISIONS.includes(body.tossDecision)
      ? body.tossDecision
      : "BAT";

    if (
      !Number.isInteger(teamAId) ||
      !Number.isInteger(teamBId) ||
      teamAId === teamBId
    ) {
      return NextResponse.json(
        { error: "Please select two different teams for the match." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(totalOvers) || totalOvers < 1 || totalOvers > 90) {
      return NextResponse.json(
        { error: "Total overs must be between 1 and 90." },
        { status: 400 }
      );
    }

    const [teamA, teamB] = await Promise.all([
      prisma.team.findUnique({
        where: { id: teamAId },
        include: { players: { orderBy: { id: "asc" } } },
      }),
      prisma.team.findUnique({
        where: { id: teamBId },
        include: { players: { orderBy: { id: "asc" } } },
      }),
    ]);

    if (!teamA || !teamB) {
      return NextResponse.json(
        { error: "One or both selected teams were not found." },
        { status: 404 }
      );
    }

    if (teamA.createdByUserId !== user.id && teamB.createdByUserId !== user.id) {
      return NextResponse.json(
        {
          error:
            "You can only start a match involving a team that you created as captain.",
        },
        { status: 403 }
      );
    }

    if (teamA.players.length < 2 || teamB.players.length < 2) {
      const shortTeams = [
        teamA.players.length < 2 ? `${teamA.name} (${teamA.players.length})` : null,
        teamB.players.length < 2 ? `${teamB.name} (${teamB.players.length})` : null,
      ].filter(Boolean);
      return NextResponse.json(
        {
          error: `Both teams must have at least 2 players to create a match. Needs more players: ${shortTeams.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    const teamAUserIds = new Set(
      teamA.players
        .map((p) => p.userId)
        .filter((uid): uid is number => uid !== null)
    );
    const teamAMobiles = new Set(
      teamA.players
        .map((p) => p.mobileNumber)
        .filter((m): m is string => Boolean(m))
    );

    const sharedPlayers = teamB.players.filter(
      (p) =>
        (p.userId !== null && teamAUserIds.has(p.userId)) ||
        (Boolean(p.mobileNumber) && teamAMobiles.has(p.mobileNumber as string))
    );

    if (sharedPlayers.length > 0) {
      const names = Array.from(new Set(sharedPlayers.map((p) => p.name)));
      return NextResponse.json(
        {
          error: `Cannot create match: ${names.join(", ")} ${
            names.length === 1 ? "is" : "are"
          } in both ${teamA.name} and ${teamB.name}.`,
        },
        { status: 400 }
      );
    }

    const title =
      String(body.title ?? "").trim() || `${teamA.name} vs ${teamB.name}`;

    const firstBattingTeamId =
      tossWinnerId === teamAId
        ? tossDecision === "BAT"
          ? teamAId
          : teamBId
        : tossDecision === "BAT"
        ? teamBId
        : teamAId;
    const firstBowlingTeamId =
      firstBattingTeamId === teamAId ? teamBId : teamAId;

    const battingPlayers =
      firstBattingTeamId === teamAId ? teamA.players : teamB.players;
    const bowlingPlayers =
      firstBowlingTeamId === teamAId ? teamA.players : teamB.players;

    const strikerId =
      body.strikerId && Number.isInteger(Number(body.strikerId))
        ? Number(body.strikerId)
        : battingPlayers[0]?.id ?? null;
    const nonStrikerId =
      body.nonStrikerId && Number.isInteger(Number(body.nonStrikerId))
        ? Number(body.nonStrikerId)
        : battingPlayers[1]?.id ?? null;
    const currentBowlerId =
      body.currentBowlerId && Number.isInteger(Number(body.currentBowlerId))
        ? Number(body.currentBowlerId)
        : bowlingPlayers[0]?.id ?? null;

    const createdMatch = await prisma.$transaction(async (tx) => {
      const match = await tx.match.create({
        data: {
          title,
          venue,
          matchType,
          totalOvers,
          teamAId,
          teamBId,
          tossWinnerId,
          tossDecision,
          status: "LIVE",
          currentInningsNumber: 1,
        },
      });

      const innings = await tx.innings.create({
        data: {
          matchId: match.id,
          inningsNumber: 1,
          battingTeamId: firstBattingTeamId,
          bowlingTeamId: firstBowlingTeamId,
          strikerId,
          nonStrikerId,
          currentBowlerId,
        },
      });

      if (strikerId) {
        await tx.battingScore.create({
          data: { inningsId: innings.id, playerId: strikerId, battingOrder: 1 },
        });
      }
      if (nonStrikerId && nonStrikerId !== strikerId) {
        await tx.battingScore.create({
          data: {
            inningsId: innings.id,
            playerId: nonStrikerId,
            battingOrder: 2,
          },
        });
      }
      if (currentBowlerId) {
        await tx.bowlingScore.create({
          data: {
            inningsId: innings.id,
            playerId: currentBowlerId,
            bowlingOrder: 1,
          },
        });
      }

      return match;
    });

    const fullMatch = await getFullMatchById(createdMatch.id);
    return NextResponse.json(
      {
        match: fullMatch
          ? { ...fullMatch, canScore: canCaptainScoreMatch(user, fullMatch) }
          : null,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create match",
      },
      { status: 500 }
    );
  }
}
