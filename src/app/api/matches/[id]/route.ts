import { NextRequest, NextResponse } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import { getFullMatchById } from "@/backend/matchQueries";
import { prisma } from "@/backend/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    const { id } = await context.params;
    const matchId = Number(id);
    if (!Number.isInteger(matchId)) {
      return NextResponse.json({ error: "Invalid match id" }, { status: 400 });
    }

    const match = await getFullMatchById(matchId);
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    return NextResponse.json({
      match: {
        ...match,
        canScore: canCaptainScoreMatch(user, match),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fetch match",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    const existing = await prisma.match.findUnique({
      where: { id: matchId },
      include: { teamA: true, teamB: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    if (!canCaptainScoreMatch(user, existing)) {
      return NextResponse.json(
        {
          error:
            "Only the team captains who created the participating teams can delete this match.",
        },
        { status: 403 }
      );
    }

    await prisma.match.delete({ where: { id: matchId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete match",
      },
      { status: 500 }
    );
  }
}
