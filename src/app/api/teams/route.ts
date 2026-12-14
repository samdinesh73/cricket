import { NextRequest, NextResponse } from "next/server";
import { canCaptainManageTeam, getCurrentUser } from "@/backend/auth";
import { sanitizeImageUrl } from "@/backend/imageHelper";
import { prisma } from "@/backend/prisma";

export async function GET() {
  try {
    const user = await getCurrentUser();

    const teams = await prisma.team.findMany({
      orderBy: { name: "asc" },
      include: {
        createdBy: { select: { id: true, name: true } },
        players: {
          orderBy: [{ jerseyNumber: "asc" }, { name: "asc" }],
          select: {
            id: true,
            teamId: true,
            userId: true,
            name: true,
            jerseyNumber: true,
            role: true,
            battingStyle: true,
            bowlingStyle: true,
            imageUrl: true,
            isCaptain: true,
            mobileNumber: true,
          },
        },
        _count: {
          select: { players: true },
        },
      },
    });

    const teamsWithPermissions = teams.map((t) => {
      const canManage = canCaptainManageTeam(user, t);
      return {
        ...t,
        canManage,
        players: t.players.map((p) => ({
          ...p,
          mobileNumber: canManage ? p.mobileNumber : null,
        })),
      };
    });

    return NextResponse.json({ teams: teamsWithPermissions });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fetch teams",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const shortName = String(body.shortName ?? "")
      .trim()
      .toUpperCase()
      .slice(0, 10);
    const color = String(body.color ?? "#14532d").trim();
    const city = body.city ? String(body.city).trim() : null;
    const imageUrl =
      body.imageUrl !== undefined ? sanitizeImageUrl(body.imageUrl) : null;

    if (!name || !shortName) {
      return NextResponse.json(
        { error: "Team name and short code are required." },
        { status: 400 }
      );
    }

    const existing = await prisma.team.findUnique({ where: { name } });
    if (existing) {
      return NextResponse.json(
        { error: `Team "${name}" already exists.` },
        { status: 409 }
      );
    }

    const team = await prisma.$transaction(async (tx) => {
      const createdTeam = await tx.team.create({
        data: { name, shortName, color, city, imageUrl, createdByUserId: user.id },
      });

      if (user.role !== "CAPTAIN") {
        await tx.user.update({
          where: { id: user.id },
          data: { role: "CAPTAIN" },
        });
      }

      await tx.player.create({
        data: {
          teamId: createdTeam.id,
          userId: user.id,
          mobileNumber: user.mobileNumber,
          name: user.name,
          role: "ALL_ROUNDER",
          battingStyle: "RIGHT_HAND",
          isCaptain: true,
        },
      });

      return tx.team.findUniqueOrThrow({
        where: { id: createdTeam.id },
        include: {
          createdBy: { select: { id: true, name: true } },
          players: true,
          _count: { select: { players: true } },
        },
      });
    });

    return NextResponse.json(
      { team: { ...team, canManage: true } },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create team",
      },
      { status: 500 }
    );
  }
}
