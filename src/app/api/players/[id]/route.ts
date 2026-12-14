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

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    const playerId = Number(id);
    if (!Number.isInteger(playerId)) {
      return NextResponse.json({ error: "Invalid player id" }, { status: 400 });
    }

    const existing = await prisma.player.findUnique({
      where: { id: playerId },
      include: { team: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }
    if (!canCaptainManageTeam(user, existing.team)) {
      return NextResponse.json(
        { error: "Only the team captain who created this team can edit players." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data: {
      name?: string;
      jerseyNumber?: number | null;
      role?: PlayerRole;
      battingStyle?: BattingStyle;
      bowlingStyle?: string | null;
      imageUrl?: string | null;
      isCaptain?: boolean;
      mobileNumber?: string | null;
      userId?: number | null;
    } = {};

    if (body.name !== undefined) {
      const trimmedName = String(body.name).trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Player name cannot be empty." },
          { status: 400 }
        );
      }
      data.name = trimmedName;
    }
    if (body.jerseyNumber !== undefined) {
      data.jerseyNumber =
        body.jerseyNumber === null || body.jerseyNumber === ""
          ? null
          : Number(body.jerseyNumber);
    }
    if (body.role !== undefined && VALID_ROLES.includes(body.role)) {
      data.role = body.role;
    }
    if (
      body.battingStyle !== undefined &&
      VALID_BATTING.includes(body.battingStyle)
    ) {
      data.battingStyle = body.battingStyle;
    }
    if (body.bowlingStyle !== undefined) {
      data.bowlingStyle = body.bowlingStyle
        ? String(body.bowlingStyle).trim()
        : null;
    }
    if (body.imageUrl !== undefined) {
      data.imageUrl = sanitizeImageUrl(body.imageUrl);
    }
    if (body.isCaptain !== undefined) {
      data.isCaptain = Boolean(body.isCaptain);
    }

    const rawMobile =
      body.mobileNumber !== undefined ? String(body.mobileNumber ?? "") : undefined;
    const normalizedMobile =
      rawMobile !== undefined
        ? rawMobile.trim()
          ? normalizeMobileNumber(rawMobile)
          : null
        : undefined;
    const newPassword = body.password ? String(body.password) : "";

    if (normalizedMobile && !isValidMobileNumber(normalizedMobile)) {
      return NextResponse.json(
        { error: "Enter a valid mobile number (8-15 digits)." },
        { status: 400 }
      );
    }
    if (newPassword && newPassword.length < 4) {
      return NextResponse.json(
        { error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    if (normalizedMobile !== undefined) {
      data.mobileNumber = normalizedMobile;
    }

    const player = await prisma.$transaction(async (tx) => {
      if (existing.userId) {
        const userUpdate: {
          name?: string;
          mobileNumber?: string;
          passwordHash?: string;
        } = {};
        if (data.name) userUpdate.name = data.name;
        if (normalizedMobile) {
          const conflict = await tx.user.findFirst({
            where: {
              mobileNumber: normalizedMobile,
              id: { not: existing.userId },
            },
          });
          if (conflict) {
            throw new Error(
              "Another account already uses this mobile number."
            );
          }
          userUpdate.mobileNumber = normalizedMobile;
        }
        if (newPassword) {
          userUpdate.passwordHash = hashPassword(newPassword);
        }
        if (Object.keys(userUpdate).length > 0) {
          await tx.user.update({
            where: { id: existing.userId },
            data: userUpdate,
          });
        }
      } else if (normalizedMobile && newPassword) {
        const existingUser = await tx.user.findUnique({
          where: { mobileNumber: normalizedMobile },
        });
        if (existingUser) {
          throw new Error(
            "An account with this mobile number already exists."
          );
        }
        const createdUser = await tx.user.create({
          data: {
            name: data.name ?? existing.name,
            mobileNumber: normalizedMobile,
            passwordHash: hashPassword(newPassword),
            role: "PLAYER",
          },
        });
        data.userId = createdUser.id;
      }

      if (data.isCaptain) {
        await tx.player.updateMany({
          where: { teamId: existing.teamId, id: { not: playerId } },
          data: { isCaptain: false },
        });
      }

      return tx.player.update({
        where: { id: playerId },
        data,
        include: { team: true },
      });
    });

    return NextResponse.json({ player });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update player",
      },
      { status: 400 }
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
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    const playerId = Number(id);
    if (!Number.isInteger(playerId)) {
      return NextResponse.json({ error: "Invalid player id" }, { status: 400 });
    }

    const existing = await prisma.player.findUnique({
      where: { id: playerId },
      include: { team: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }
    if (!canCaptainManageTeam(user, existing.team)) {
      return NextResponse.json(
        { error: "Only the team captain who created this team can remove players." },
        { status: 403 }
      );
    }

    const ballRef = await prisma.ball.findFirst({
      where: {
        OR: [
          { batsmanId: playerId },
          { nonStrikerId: playerId },
          { bowlerId: playerId },
        ],
      },
    });
    if (ballRef) {
      return NextResponse.json(
        {
          error:
            "Cannot delete a player who has already appeared in recorded match balls.",
        },
        { status: 409 }
      );
    }

    await prisma.player.delete({ where: { id: playerId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to delete player",
      },
      { status: 500 }
    );
  }
}
