import { NextRequest, NextResponse } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import { notifyMatchUpdated } from "@/backend/matchEvents";
import { getFullMatchById } from "@/backend/matchQueries";
import { prisma } from "@/backend/prisma";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const matchId = Number(id);
    if (!Number.isInteger(matchId)) {
      return NextResponse.json({ error: "Invalid match id" }, { status: 400 });
    }

    const matchMeta = await prisma.match.findUnique({
      where: { id: matchId },
      include: { teamA: true, teamB: true },
    });
    if (!matchMeta) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canCaptainScoreMatch(user, matchMeta)) {
      return NextResponse.json(
        {
          error:
            "Only the team captains who created the participating teams can manage lineup or score this match.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const action = String(body.action ?? "SET_LINEUP");

    await prisma.$transaction(async (tx) => {
      const match = await tx.match.findUnique({
        where: { id: matchId },
        include: {
          teamA: { include: { players: { orderBy: { id: "asc" } } } },
          teamB: { include: { players: { orderBy: { id: "asc" } } } },
          innings: { orderBy: { inningsNumber: "asc" } },
        },
      });
      if (!match) throw new Error("Match not found");

      if (action === "START_SECOND_INNINGS") {
        const firstInnings = match.innings.find((i) => i.inningsNumber === 1);
        if (!firstInnings) throw new Error("First innings not found");

        const existingSecond = match.innings.find(
          (i) => i.inningsNumber === 2
        );
        if (existingSecond) {
          throw new Error("Second innings already exists");
        }

        await tx.innings.update({
          where: { id: firstInnings.id },
          data: {
            isCompleted: true,
            strikerId: null,
            nonStrikerId: null,
            currentBowlerId: null,
          },
        });

        const secondBattingId = firstInnings.bowlingTeamId;
        const secondBowlingId = firstInnings.battingTeamId;
        const battingTeamPlayers =
          secondBattingId === match.teamAId
            ? match.teamA.players
            : match.teamB.players;
        const bowlingTeamPlayers =
          secondBowlingId === match.teamAId
            ? match.teamA.players
            : match.teamB.players;

        const strikerId = body.strikerId
          ? Number(body.strikerId)
          : battingTeamPlayers[0]?.id ?? null;
        const nonStrikerId = body.nonStrikerId
          ? Number(body.nonStrikerId)
          : battingTeamPlayers[1]?.id ?? null;
        const currentBowlerId = body.currentBowlerId
          ? Number(body.currentBowlerId)
          : bowlingTeamPlayers[0]?.id ?? null;

        const secondInnings = await tx.innings.create({
          data: {
            matchId: match.id,
            inningsNumber: 2,
            battingTeamId: secondBattingId,
            bowlingTeamId: secondBowlingId,
            targetRuns: firstInnings.totalRuns + 1,
            strikerId,
            nonStrikerId,
            currentBowlerId,
          },
        });

        if (strikerId) {
          await tx.battingScore.create({
            data: {
              inningsId: secondInnings.id,
              playerId: strikerId,
              battingOrder: 1,
            },
          });
        }
        if (nonStrikerId && nonStrikerId !== strikerId) {
          await tx.battingScore.create({
            data: {
              inningsId: secondInnings.id,
              playerId: nonStrikerId,
              battingOrder: 2,
            },
          });
        }
        if (currentBowlerId) {
          await tx.bowlingScore.create({
            data: {
              inningsId: secondInnings.id,
              playerId: currentBowlerId,
              bowlingOrder: 1,
            },
          });
        }

        await tx.match.update({
          where: { id: match.id },
          data: {
            status: "LIVE",
            currentInningsNumber: 2,
          },
        });
        return;
      }

      const activeInnings = match.innings.find(
        (i) => i.inningsNumber === match.currentInningsNumber
      );
      if (!activeInnings) throw new Error("Active innings not found");

      if (action === "SWAP_STRIKE") {
        await tx.innings.update({
          where: { id: activeInnings.id },
          data: {
            strikerId: activeInnings.nonStrikerId,
            nonStrikerId: activeInnings.strikerId,
          },
        });
        return;
      }

      if (action === "END_INNINGS") {
        await tx.innings.update({
          where: { id: activeInnings.id },
          data: {
            isCompleted: true,
            strikerId: null,
            nonStrikerId: null,
            currentBowlerId: null,
          },
        });

        if (activeInnings.inningsNumber === 1) {
          await tx.match.update({
            where: { id: match.id },
            data: { status: "INNINGS_BREAK" },
          });
        } else {
          const target = activeInnings.targetRuns ?? 0;
          const battingTeam =
            activeInnings.battingTeamId === match.teamAId
              ? match.teamA
              : match.teamB;
          const bowlingTeam =
            activeInnings.bowlingTeamId === match.teamAId
              ? match.teamA
              : match.teamB;

          let winnerTeamId: number | null = null;
          let resultSummary = "Match Tied";
          if (activeInnings.totalRuns >= target) {
            winnerTeamId = battingTeam.id;
            resultSummary = `${battingTeam.name} won`;
          } else if (activeInnings.totalRuns < target - 1) {
            winnerTeamId = bowlingTeam.id;
            const diff = target - 1 - activeInnings.totalRuns;
            resultSummary = `${bowlingTeam.name} won by ${diff} run${diff === 1 ? "" : "s"}`;
          }

          await tx.match.update({
            where: { id: match.id },
            data: {
              status: "COMPLETED",
              winnerTeamId,
              resultSummary,
            },
          });
        }
        return;
      }

      const strikerId =
        body.strikerId !== undefined
          ? body.strikerId
            ? Number(body.strikerId)
            : null
          : activeInnings.strikerId;
      const nonStrikerId =
        body.nonStrikerId !== undefined
          ? body.nonStrikerId
            ? Number(body.nonStrikerId)
            : null
          : activeInnings.nonStrikerId;
      const currentBowlerId =
        body.currentBowlerId !== undefined
          ? body.currentBowlerId
            ? Number(body.currentBowlerId)
            : null
          : activeInnings.currentBowlerId;

      if (strikerId && nonStrikerId && strikerId === nonStrikerId) {
        throw new Error("Striker and Non-Striker cannot be the same player.");
      }

      await tx.innings.update({
        where: { id: activeInnings.id },
        data: { strikerId, nonStrikerId, currentBowlerId },
      });

      for (const pid of [strikerId, nonStrikerId]) {
        if (pid) {
          const exists = await tx.battingScore.findUnique({
            where: {
              inningsId_playerId: {
                inningsId: activeInnings.id,
                playerId: pid,
              },
            },
          });
          if (!exists) {
            const count = await tx.battingScore.count({
              where: { inningsId: activeInnings.id },
            });
            await tx.battingScore.create({
              data: {
                inningsId: activeInnings.id,
                playerId: pid,
                battingOrder: count + 1,
              },
            });
          }
        }
      }

      if (currentBowlerId) {
        const exists = await tx.bowlingScore.findUnique({
          where: {
            inningsId_playerId: {
              inningsId: activeInnings.id,
              playerId: currentBowlerId,
            },
          },
        });
        if (!exists) {
          const count = await tx.bowlingScore.count({
            where: { inningsId: activeInnings.id },
          });
          await tx.bowlingScore.create({
            data: {
              inningsId: activeInnings.id,
              playerId: currentBowlerId,
              bowlingOrder: count + 1,
            },
          });
        }
      }
    });

    notifyMatchUpdated(matchId);

    const updatedMatch = await getFullMatchById(matchId);
    return NextResponse.json({
      match: updatedMatch
        ? { ...updatedMatch, canScore: canCaptainScoreMatch(user, updatedMatch) }
        : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update lineup",
      },
      { status: 400 }
    );
  }
}
