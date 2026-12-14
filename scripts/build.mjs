import { execSync } from "node:child_process";

const env = {
  ...process.env,
  NODE_ENV: "production",
};

execSync("npx prisma generate", { stdio: "inherit", env });
execSync("npx next build", { stdio: "inherit", env });
