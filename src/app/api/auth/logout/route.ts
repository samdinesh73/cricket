import { NextResponse } from "next/server";
import { appEnv } from "@/backend/env";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({
    name: appEnv.authCookieName,
    value: "",
    path: "/",
    maxAge: 0,
  });
  return res;
}
