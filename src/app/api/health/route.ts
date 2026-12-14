import { NextResponse } from "next/server";
import { appEnv } from "@/backend/env";
import { prisma } from "@/backend/prisma";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      ok: true,
      appName: appEnv.appName,
      database: "connected",
      host: appEnv.mysqlHost,
      schema: appEnv.mysqlDatabase,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        appName: appEnv.appName,
        database: "disconnected",
        error:
          error instanceof Error
            ? error.message
            : "Failed to connect to MySQL database",
      },
      { status: 500 }
    );
  }
}
