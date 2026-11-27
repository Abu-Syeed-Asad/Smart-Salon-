import "dotenv/config";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

// Every run owns a fresh schema. Never reset or truncate a shared database.
if (process.env.NODE_ENV === "production")
  throw new Error("Use a development database for integration tests");
const schema = "salon_test_" + randomBytes(8).toString("hex");
const direct = new URL(process.env.DATABASE_URL_UNPOOLED);
direct.searchParams.set("schema", schema);
const pooled = new URL(process.env.DATABASE_URL);
pooled.searchParams.set("schema", schema);
const env = {
  ...process.env,
  DATABASE_URL: pooled.toString(),
  DATABASE_URL_UNPOOLED: direct.toString(),
  NODE_ENV: "test",
  SMS_MODE: "mock",
  WORKER_ENABLED: "false",
  DASHBOARD_INTERVAL_MS: "1000",
};
const admin = new PrismaClient({ datasourceUrl: direct.toString() });
const testFiles = ["test/integration.test.mjs", "test/auth-recovery.test.mjs"];
const selected = process.argv.slice(2);
if (selected.some((f) => !testFiles.includes(f)))
  throw new Error("Unknown test file");
let exitCode = 1;
try {
  let r = spawnSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "migrate", "deploy"],
    { env, stdio: "inherit" },
  );
  if (r.status !== 0) throw new Error("Test migration failed");
  r = spawnSync(
    process.execPath,
    [
      "--test",
      "--test-concurrency=1",
      ...(selected.length ? selected : testFiles),
    ],
    { env, stdio: "inherit" },
  );
  exitCode = r.status ?? 1;
} finally {
  if (!/^salon_test_[a-f0-9]{16}$/.test(schema))
    throw new Error("Unsafe test schema");
  await admin.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await admin.$disconnect();
}
process.exitCode = exitCode;
