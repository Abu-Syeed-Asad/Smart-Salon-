import { app } from "./app.js";
import { closeDashboardStreams } from "./modules/dashboard/dashboard.controller.js";
import { db, env } from "./shared/core.js";
import { startWorker } from "./worker.js";
await db.$connect();
const server = app.listen(env.PORT, () =>
  console.log(`API listening on ${env.PORT}`),
);
const stopWorker = env.WORKER_ENABLED ? startWorker() : async () => {};
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    const deadline = setTimeout(() => process.exit(1), 15000);
    deadline.unref();
    const workerStopped = stopWorker();
    closeDashboardStreams();
    const drained = new Promise<void>((resolve) =>
      server.close(() => resolve()),
    );
    server.closeIdleConnections();
    await Promise.all([workerStopped, drained]);
    await db.$disconnect();
    process.exit(0);
  });
