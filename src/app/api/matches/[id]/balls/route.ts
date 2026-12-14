import { ExtraType, WicketType } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { canCaptainScoreMatch, getCurrentUser } from "@/backend/auth";
import { recordBallDelivery } from "@/backend/cricketEngine";
import { notifyMatchUpdated } from "@/backend/matchEvents";
import { getFullMatchById } from "@/backend/matchQueries";
import { prisma } from "@/backend/prisma";

const VALID_EXTRAS: ExtraType[] = ["NONE", "WIDE", "NO_BALL", "BYE", "LEG_BYE"];
const VALID_WICKETS: WicketType[] = [
  "BOWLED",
  "CAUGHT",
  "LBW",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED_HURT",
];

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
            "Only the team captains who created the participating teams can mark the score in this match.",
        },
        { status: 403 }
      );
    }

    const body = await req.json();
    const runsScored = Math.max(0, Number(body.runsScored ?? 0));
    const extraType: ExtraType = VALID_EXTRAS.includes(body.extraType)
      ? body.extraType
      : "NONE";

    let extraRuns = Math.max(0, Number(body.extraRuns ?? 0));
    if ((extraType === "WIDE" || extraType === "NO_BALL") && extraRuns < 1) {
      extraRuns = 1;
    }
    if (extraType === "NONE") {
      extraRuns = 0;
    }

    const isWicket = Boolean(body.isWicket);
    const wicketType: WicketType | null =
      isWicket && VALID_WICKETS.includes(body.wicketType)
        ? body.wicketType
        : isWicket
        ? "BOWLED"
        : null;

    const dismissedPlayerId = body.dismissedPlayerId
      ? Number(body.dismissedPlayerId)
      : null;
    const fielderId = body.fielderId ? Number(body.fielderId) : null;
    const nextBatsmanId = body.nextBatsmanId
      ? Number(body.nextBatsmanId)
      : null;
    const customCommentary = body.commentary
      ? String(body.commentary)
      : null;

    await recordBallDelivery({
      matchId,
      runsScored:
        extraType === "WIDE" || extraType === "BYE" || extraType === "LEG_BYE"
          ? 0
          : runsScored,
      extraType,
      extraRuns,
      isWicket,
      wicketType,
      dismissedPlayerId,
      fielderId,
      nextBatsmanId,
      customCommentary,
    });

    notifyMatchUpdated(matchId);

    const match = await getFullMatchById(matchId);
    return NextResponse.json(
      {
        match: match
          ? { ...match, canScore: canCaptainScoreMatch(user, match) }
          : null,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to record delivery",
      },
      { status: 400 }
    );
  }
}
