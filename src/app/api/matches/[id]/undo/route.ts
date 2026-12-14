import { NextRequest, NextResponse } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import { undoLastBall } from "@/backend/cricketEngine";
import { notifyMatchUpdated } from "@/backend/matchEvents";
import { getFullMatchById } from "@/backend/matchQueries";
import { prisma } from "@/backend/prisma";

export async function POST(
  _req: NextRequest,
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
            "Only the team captains who created the participating teams can undo deliveries in this match.",
        },
        { status: 403 }
      );
    }

    await undoLastBall(matchId);
    notifyMatchUpdated(matchId);
    const match = await getFullMatchById(matchId);
    return NextResponse.json({
      match: match
        ? { ...match, canScore: canCaptainScoreMatch(user, match) }
        : null,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to undo last ball",
      },
      { status: 400 }
    );
  }
}
