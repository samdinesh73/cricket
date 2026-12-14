export const appEnv = {
  databaseUrl: process.env.DATABASE_URL ?? "",
  mysqlHost: process.env.MYSQL_HOST ?? "localhost",
  mysqlPort: Number(process.env.MYSQL_PORT ?? "3306"),
  mysqlUser: process.env.MYSQL_USER ?? "root",
  mysqlPassword: process.env.MYSQL_PASSWORD ?? "",
  mysqlDatabase: process.env.MYSQL_DATABASE ?? "cricket_tracker",
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "CricPulse Live Scorer",
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api",
  authSecret:
    process.env.AUTH_SECRET ?? "cricpulse-fallback-secret-change-me",
  authCookieName: process.env.AUTH_COOKIE_NAME ?? "cricpulse_session",
  nodeEnv: process.env.NODE_ENV ?? "development",
};

export function assertDatabaseEnv(): void {
  if (!appEnv.databaseUrl) {
    throw new Error(
      "Missing DATABASE_URL environment variable. Configure .env using .env.example."
    );
  }
}
