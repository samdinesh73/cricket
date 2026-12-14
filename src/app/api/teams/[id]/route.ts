import { NextRequest, NextResponse } from "next/server";
import { canCaptainManageTeam, getCurrentUser } from "@/backend/auth";
import { sanitizeImageUrl } from "@/backend/imageHelper";
import { prisma } from "@/backend/prisma";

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
    const teamId = Number(id);
    if (!Number.isInteger(teamId)) {
      return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
    }

    const existing = await prisma.team.findUnique({ where: { id: teamId } });
    if (!existing) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }
    if (!canCaptainManageTeam(user, existing)) {
      return NextResponse.json(
        { error: "Only the team captain who created this team can edit it." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const data: {
      name?: string;
      shortName?: string;
      color?: string;
      city?: string | null;
      imageUrl?: string | null;
    } = {};

    if (body.name !== undefined) {
      const trimmedName = String(body.name).trim();
      if (!trimmedName) {
        return NextResponse.json(
          { error: "Team name cannot be empty." },
          { status: 400 }
        );
      }
      const duplicate = await prisma.team.findFirst({
        where: { name: trimmedName, id: { not: teamId } },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `Team "${trimmedName}" already exists.` },
          { status: 409 }
        );
      }
      data.name = trimmedName;
    }
    if (body.shortName !== undefined) {
      const trimmedShort = String(body.shortName)
        .trim()
        .toUpperCase()
        .slice(0, 10);
      if (!trimmedShort) {
        return NextResponse.json(
          { error: "Short code cannot be empty." },
          { status: 400 }
        );
      }
      data.shortName = trimmedShort;
    }
    if (body.color !== undefined) data.color = String(body.color).trim();
    if (body.city !== undefined)
      data.city = body.city ? String(body.city).trim() : null;
    if (body.imageUrl !== undefined)
      data.imageUrl = sanitizeImageUrl(body.imageUrl);

    const team = await prisma.team.update({
      where: { id: teamId },
      data,
      include: { players: true },
    });

    return NextResponse.json({ team });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update team",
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
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { id } = await context.params;
    const teamId = Number(id);
    if (!Number.isInteger(teamId)) {
      return NextResponse.json({ error: "Invalid team id" }, { status: 400 });
    }

    const existing = await prisma.team.findUnique({ where: { id: teamId } });
    if (!existing) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 });
    }
    if (!canCaptainManageTeam(user, existing)) {
      return NextResponse.json(
        { error: "Only the team captain who created this team can delete it." },
        { status: 403 }
      );
    }

    const matchRef = await prisma.match.findFirst({
      where: { OR: [{ teamAId: teamId }, { teamBId: teamId }] },
    });
    if (matchRef) {
      return NextResponse.json(
        {
          error:
            "Cannot delete a team that is part of an existing match. Delete its matches first.",
        },
        { status: 409 }
      );
    }

    await prisma.team.delete({ where: { id: teamId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to delete team",
      },
      { status: 500 }
    );
  }
}
