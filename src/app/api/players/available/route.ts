import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/backend/auth";
import { prisma } from "@/backend/prisma";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const teamIdParam = req.nextUrl.searchParams.get("teamId");
    const targetTeamId =
      teamIdParam && Number.isInteger(Number(teamIdParam))
        ? Number(teamIdParam)
        : null;

    // Find all teams currently playing an ongoing match (LIVE or INNINGS_BREAK)
    const ongoingMatches = await prisma.match.findMany({
      where: {
        status: { in: ["LIVE", "INNINGS_BREAK"] },
      },
      select: {
        teamAId: true,
        teamBId: true,
      },
    });

    const ongoingTeamIds = Array.from(
      new Set(ongoingMatches.flatMap((m) => [m.teamAId, m.teamBId]))
    );

    const conditions = [];
    if (ongoingTeamIds.length > 0) {
      conditions.push({
        playerProfiles: {
          none: {
            teamId: { in: ongoingTeamIds },
          },
        },
      });
    }
    if (targetTeamId !== null) {
      conditions.push({
        playerProfiles: {
          none: {
            teamId: targetTeamId,
          },
        },
      });
    }

    const users = await prisma.user.findMany({
      where: conditions.length > 0 ? { AND: conditions } : undefined,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        mobileNumber: true,
        role: true,
        _count: {
          select: { playerProfiles: true },
        },
      },
    });

    const players = users.map((u) => ({
      id: u.id,
      name: u.name,
      mobileNumber: u.mobileNumber,
      role: u.role,
      teamCount: u._count.playerProfiles,
    }));

    return NextResponse.json({ players });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch available registered players",
      },
      { status: 500 }
    );
  }
}
