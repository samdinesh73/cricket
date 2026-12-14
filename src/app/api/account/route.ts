import { BattingStyle, PlayerRole } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentUser,
  hashPassword,
  isValidMobileNumber,
  normalizeMobileNumber,
  verifyPassword,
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

async function fetchAccountPayload(userId: number) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      mobileNumber: true,
      role: true,
      playerProfiles: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          teamId: true,
          name: true,
          jerseyNumber: true,
          role: true,
          battingStyle: true,
          bowlingStyle: true,
          imageUrl: true,
          isCaptain: true,
          team: {
            select: {
              id: true,
              name: true,
              shortName: true,
              color: true,
            },
          },
        },
      },
    },
  });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const account = await fetchAccountPayload(user.id);
    return NextResponse.json({ account });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load account",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const mobileNumber = normalizeMobileNumber(
      String(body.mobileNumber ?? "")
    );
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const profilesInput = Array.isArray(body.playerProfiles)
      ? body.playerProfiles
      : [];

    if (!name) {
      return NextResponse.json(
        { error: "Full name is required." },
        { status: 400 }
      );
    }
    if (!isValidMobileNumber(mobileNumber)) {
      return NextResponse.json(
        { error: "Enter a valid mobile number (8-15 digits)." },
        { status: 400 }
      );
    }
    if (newPassword && newPassword.length < 4) {
      return NextResponse.json(
        { error: "New password must be at least 4 characters." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      const dbUser = await tx.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      if (mobileNumber !== dbUser.mobileNumber) {
        const conflict = await tx.user.findFirst({
          where: { mobileNumber, id: { not: user.id } },
        });
        if (conflict) {
          throw new Error("Another account already uses this mobile number.");
        }
      }

      const userUpdate: {
        name: string;
        mobileNumber: string;
        passwordHash?: string;
      } = {
        name,
        mobileNumber,
      };

      if (newPassword) {
        if (!currentPassword) {
          throw new Error(
            "Enter your current password to set a new password."
          );
        }
        if (!verifyPassword(currentPassword, dbUser.passwordHash)) {
          throw new Error("Current password is incorrect.");
        }
        userUpdate.passwordHash = hashPassword(newPassword);
      }

      await tx.user.update({
        where: { id: user.id },
        data: userUpdate,
      });

      // Keep linked player records synced with updated name & mobile number
      await tx.player.updateMany({
        where: { userId: user.id },
        data: { name, mobileNumber },
      });

      // Update cricket details for each owned player profile
      for (const rawProfile of profilesInput) {
        const profileId = Number(rawProfile?.id);
        if (!Number.isInteger(profileId)) continue;

        const existingProfile = await tx.player.findFirst({
          where: { id: profileId, userId: user.id },
        });
        if (!existingProfile) continue;

        const jerseyRaw = rawProfile.jerseyNumber;
        const jerseyNumber =
          jerseyRaw === null || jerseyRaw === undefined || jerseyRaw === ""
            ? null
            : Number(jerseyRaw);

        const role: PlayerRole = VALID_ROLES.includes(rawProfile.role)
          ? rawProfile.role
          : existingProfile.role;
        const battingStyle: BattingStyle = VALID_BATTING.includes(
          rawProfile.battingStyle
        )
          ? rawProfile.battingStyle
          : existingProfile.battingStyle;
        const bowlingStyle = rawProfile.bowlingStyle
          ? String(rawProfile.bowlingStyle).trim()
          : null;
        const profileUpdate: {
          jerseyNumber: number | null;
          role: PlayerRole;
          battingStyle: BattingStyle;
          bowlingStyle: string | null;
          imageUrl?: string | null;
        } = {
          jerseyNumber: Number.isInteger(jerseyNumber) ? jerseyNumber : null,
          role,
          battingStyle,
          bowlingStyle,
        };
        if (rawProfile.imageUrl !== undefined) {
          profileUpdate.imageUrl = sanitizeImageUrl(rawProfile.imageUrl);
        }

        await tx.player.update({
          where: { id: profileId },
          data: profileUpdate,
        });
      }
    });

    const account = await fetchAccountPayload(user.id);
    return NextResponse.json({ account });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to update account",
      },
      { status: 400 }
    );
  }
}
