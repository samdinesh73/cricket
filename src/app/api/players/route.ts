import { BattingStyle, PlayerRole } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  canCaptainManageTeam,
  getCurrentUser,
  hashPassword,
  isValidMobileNumber,
  normalizeMobileNumber,
} from "@/backend/auth";
import { sanitizeImageUrl } from "@/backend/imageHelper";
import { prisma } from "@/backend/prisma";

const VALID_ROLES: PlayerRole[] = [
  "BATSMAN",
  "BOWLER",
  "ALL_ROUNDER",
  "WICKET_KEEPER",
];
const VALID_BATTING: BattingStyle[] = ["RIGHT_HAND", "LEFT_HAND"];

async function assertUserCanJoinTeam(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  userId: number,
  targetTeamId: number
) {
  const alreadyInTeam = await tx.player.findUnique({
    where: {
      teamId_userId: {
        teamId: targetTeamId,
        userId,
      },
    },
  });
  if (alreadyInTeam) {
    throw new Error("This player is already in this team.");
  }

  const userTeams = await tx.player.findMany({
    where: { userId },
    select: {
      teamId: true,
      team: { select: { name: true } },
    },
  });

  if (userTeams.length > 0) {
    const teamIds = userTeams.map((p) => p.teamId);
    const ongoingMatch = await tx.match.findFirst({
      where: {
        status: { in: ["LIVE", "INNINGS_BREAK"] },
        OR: [{ teamAId: { in: teamIds } }, { teamBId: { in: teamIds } }],
      },
      select: { title: true },
    });
    if (ongoingMatch) {
      throw new Error(
        `Cannot add this player while their team has an ongoing match (${ongoingMatch.title}).`
      );
    }
  }
}

export async function GET(req: NextRequest) {
  try {
    const teamIdParam = req.nextUrl.searchParams.get("teamId");
    const where = teamIdParam ? { teamId: Number(teamIdParam) } : undefined;

    const players = await prisma.player.findMany({
      where,
      orderBy: [{ teamId: "asc" }, { jerseyNumber: "asc" }, { name: "asc" }],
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
        team: true,
      },
    });
    return NextResponse.json({ players });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch players",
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
    const teamId = Number(body.teamId);
    const existingUserId = body.existingUserId
      ? Number(body.existingUserId)
      : null;

    if (!Number.isInteger(teamId)) {
      return NextResponse.json(
        { error: "Valid teamId is required." },
        { status: 400 }
      );
    }

    const team = await prisma.team.findUnique({ where: { id: teamId } });
    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }
    if (!canCaptainManageTeam(user, team)) {
      return NextResponse.json(
        { error: "Only the team captain who created this team can add players." },
        { status: 403 }
      );
    }

    const jerseyNumber =
      body.jerseyNumber !== undefined &&
      body.jerseyNumber !== null &&
      body.jerseyNumber !== ""
        ? Number(body.jerseyNumber)
        : null;
    const role: PlayerRole = VALID_ROLES.includes(body.role)
      ? body.role
      : "ALL_ROUNDER";
    const battingStyle: BattingStyle = VALID_BATTING.includes(body.battingStyle)
      ? body.battingStyle
      : "RIGHT_HAND";
    const bowlingStyle = body.bowlingStyle
      ? String(body.bowlingStyle).trim()
      : null;
    const imageUrl =
      body.imageUrl !== undefined ? sanitizeImageUrl(body.imageUrl) : null;
    const isCaptain = Boolean(body.isCaptain);

    // Mode 1: Add an already-registered user (can be in 0, 1, or more other teams unless their team has an ongoing match)
    if (existingUserId !== null) {
      if (!Number.isInteger(existingUserId)) {
        return NextResponse.json(
          { error: "Invalid existingUserId" },
          { status: 400 }
        );
      }

      const player = await prisma.$transaction(async (tx) => {
        const regUser = await tx.user.findUnique({
          where: { id: existingUserId },
        });
        if (!regUser) {
          throw new Error("Registered user account not found.");
        }

        await assertUserCanJoinTeam(tx, regUser.id, teamId);

        const customName = String(body.name ?? "").trim();
        if (isCaptain) {
          await tx.player.updateMany({
            where: { teamId },
            data: { isCaptain: false },
          });
        }
        return tx.player.create({
          data: {
            teamId,
            userId: regUser.id,
            mobileNumber: regUser.mobileNumber,
            name: customName || regUser.name,
            jerseyNumber,
            role,
            battingStyle,
            bowlingStyle,
            imageUrl,
            isCaptain,
          },
          include: { team: true },
        });
      });

      return NextResponse.json({ player }, { status: 201 });
    }

    // Mode 2: Manual add (optionally creating or linking a registered user by mobile number)
    const name = String(body.name ?? "").trim();
    const rawMobile = body.mobileNumber ? String(body.mobileNumber) : "";
    const mobileNumber = rawMobile ? normalizeMobileNumber(rawMobile) : null;
    const password = body.password ? String(body.password) : "";

    if (!name) {
      return NextResponse.json(
        { error: "Player name is required." },
        { status: 400 }
      );
    }

    if (mobileNumber && !isValidMobileNumber(mobileNumber)) {
      return NextResponse.json(
        { error: "Enter a valid mobile number (8-15 digits)." },
        { status: 400 }
      );
    }
    if (mobileNumber && password && password.length < 4) {
      return NextResponse.json(
        { error: "Player login password must be at least 4 characters." },
        { status: 400 }
      );
    }

    const player = await prisma.$transaction(async (tx) => {
      let linkedUserId: number | null = null;

      if (mobileNumber) {
        const existingUser = await tx.user.findUnique({
          where: { mobileNumber },
        });

        if (existingUser) {
          await assertUserCanJoinTeam(tx, existingUser.id, teamId);
          linkedUserId = existingUser.id;
        } else if (password) {
          const createdUser = await tx.user.create({
            data: {
              name,
              mobileNumber,
              passwordHash: hashPassword(password),
              role: "PLAYER",
            },
          });
          linkedUserId = createdUser.id;
        }
      }

      if (isCaptain) {
        await tx.player.updateMany({
          where: { teamId },
          data: { isCaptain: false },
        });
      }

      return tx.player.create({
        data: {
          teamId,
          userId: linkedUserId,
          mobileNumber,
          name,
          jerseyNumber,
          role,
          battingStyle,
          bowlingStyle,
          imageUrl,
          isCaptain,
        },
        include: { team: true },
      });
    });

    return NextResponse.json({ player }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create player",
      },
      { status: 400 }
    );
  }
}
