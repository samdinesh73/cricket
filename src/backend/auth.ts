import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { UserRole } from "@prisma/client";
import { cookies } from "next/headers";
import { appEnv } from "./env";
import { prisma } from "./prisma";

export interface SessionUser {
  id: number;
  name: string;
  mobileNumber: string;
  role: UserRole;
}

interface TokenPayload {
  userId: number;
  exp: number;
}

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function normalizeMobileNumber(raw: string): string {
  return raw.replace(/[\s\-()]/g, "").trim();
}

export function isValidMobileNumber(mobile: string): boolean {
  return /^\+?[0-9]{8,15}$/.test(mobile);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const keyBuf = Buffer.from(keyHex, "hex");
  const derived = scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return timingSafeEqual(keyBuf, derived);
}

function signPayload(payloadB64: string): string {
  return createHmac("sha256", appEnv.authSecret)
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(userId: number): string {
  const payload: TokenPayload = {
    userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function parseSessionToken(token: string): TokenPayload | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (
    sigBuf.length !== expectedBuf.length ||
    !timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as TokenPayload;
    if (
      !parsed ||
      !Number.isInteger(parsed.userId) ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(appEnv.authCookieName)?.value;
  if (!token) return null;

  const payload = parseSessionToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      name: true,
      mobileNumber: true,
      role: true,
    },
  });
  return user;
}

export function sessionCookieOptions(isHttps = false) {
  return {
    name: appEnv.authCookieName,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: isHttps,
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function canCaptainManageTeam(
  user: SessionUser | null,
  team: { createdByUserId: number | null }
): boolean {
  if (!user) return false;
  return team.createdByUserId === user.id;
}

export function canCaptainScoreMatch(
  user: SessionUser | null,
  match: {
    teamA: { createdByUserId: number | null };
    teamB: { createdByUserId: number | null };
  }
): boolean {
  if (!user) return false;
  return (
    match.teamA.createdByUserId === user.id ||
    match.teamB.createdByUserId === user.id
  );
}
