import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  normalizeMobileNumber,
  sessionCookieOptions,
  verifyPassword,
} from "@/backend/auth";
import { prisma } from "@/backend/prisma";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mobileNumber = normalizeMobileNumber(String(body.mobileNumber ?? ""));
    const password = String(body.password ?? "");

    if (!mobileNumber || !password) {
      return NextResponse.json(
        { error: "Mobile number and password are required." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { mobileNumber },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid mobile number or password." },
        { status: 401 }
      );
    }

    const token = createSessionToken(user.id);
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" ||
      req.nextUrl.protocol === "https:";
    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        mobileNumber: user.mobileNumber,
        role: user.role,
      },
    });
    res.cookies.set({
      ...sessionCookieOptions(isHttps),
      value: token,
    });
    return res;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Login failed" },
      { status: 500 }
    );
  }
}
