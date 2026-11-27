import type { Response } from "express";
import { getValidated } from "../../middlewares/validateRequest.js";
import { actor, check, env } from "../../shared/core.js";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import * as schemas from "./dashboard.schema.js";
import * as service from "./dashboard.service.js";
const streams = new Set<Response>();
export function closeDashboardStreams() {
  for (const res of streams) res.end();
}
const connections = new Map<string, number>();
export const getDashboard = catchAsync(async (req, res) => {
  const a = await actor(req, "ADMIN", "MANAGER", "CUTTER");
  const salonId =
    a.role === "ADMIN"
      ? (getValidated(res, schemas.getDashboardQuerySchema, "query").salonId ??
        null)
      : a.salonId;
  check(salonId, "Salon required", 400);
  if (req.path !== "/stream") {
    sendResponse(res, {
      statusCode: 200,
      message: "Dashboard retrieved successfully",
      data: await service.snapshot(a, salonId),
    });
    return;
  }
  const initial = await service.snapshot(a, salonId);
  check((connections.get(a.id) ?? 0) < 5, "Too many streams", 429);
  connections.set(a.id, (connections.get(a.id) ?? 0) + 1);
  streams.add(res);
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write(`event: dashboard\ndata: ${JSON.stringify(initial)}\n\n`);
  let busy = false;
  const timer = setInterval(async () => {
    if (busy || res.destroyed) return;
    busy = true;
    try {
      const current = await actor(req, "ADMIN", "MANAGER", "CUTTER");
      check(
        current.role === a.role && current.salonId === a.salonId,
        "Session scope changed",
        403,
      );
      const data = await service.snapshot(a, salonId);
      if (!res.write(`event: dashboard\ndata: ${JSON.stringify(data)}\n\n`))
        res.end();
    } catch {
      res.end();
    } finally {
      busy = false;
    }
  }, env.DASHBOARD_INTERVAL_MS);
  const lifetime = setTimeout(() => res.end(), 30 * 60 * 1000);
  res.on("close", () => {
    streams.delete(res);
    clearInterval(timer);
    clearTimeout(lifetime);
    const remaining = (connections.get(a.id) ?? 1) - 1;
    if (remaining > 0) connections.set(a.id, remaining);
    else connections.delete(a.id);
  });
});
