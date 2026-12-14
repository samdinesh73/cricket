import { UserRole } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  isValidMobileNumber,
  normalizeMobileNumber,
  sessionCookieOptions,
} from "@/backend/auth";
import { prisma } from "@/backend/prisma";

const VALID_ROLES: UserRole[] = ["CAPTAIN", "PLAYER"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim();
    const mobileNumber = normalizeMobileNumber(String(body.mobileNumber ?? ""));
    const password = String(body.password ?? "");
    const role: UserRole = VALID_ROLES.includes(body.role)
      ? body.role
      : "PLAYER";

    if (!name || !mobileNumber || !password) {
      return NextResponse.json(
        { error: "Name, mobile number, and password are required." },
        { status: 400 }
      );
    }

    if (!isValidMobileNumber(mobileNumber)) {
      return NextResponse.json(
        { error: "Enter a valid mobile number (8-15 digits)." },
        { status: 400 }
      );
    }

    if (password.length < 4) {
      return NextResponse.json(
        { error: "Password must be at least 4 characters." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { mobileNumber } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this mobile number already exists." },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        name,
        mobileNumber,
        passwordHash: hashPassword(password),
        role,
      },
      select: {
        id: true,
        name: true,
        mobileNumber: true,
        role: true,
      },
    });

    const token = createSessionToken(user.id);
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";
    const res = NextResponse.json({ user }, { status: 201 });
    res.cookies.set({
      ...sessionCookieOptions(isHttps),
      value: token,
    });
    return res;
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Registration failed",
      },
      { status: 500 }
    );
  }
}
