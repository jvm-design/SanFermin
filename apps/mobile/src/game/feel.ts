import { Projectile } from "./types";

/**
 * Incoming-tomato readability (founder playtest 2026-12-07, see
 * docs/decisions/0010): a 650 ms flight with no warning was unreadable in
 * AR. An incoming tomato now has a WIND-UP (the opponent puffs up while a
 * tomato grows above its head) followed by a slower TRAVEL toward you.
 * Shared by practice and online battles and by both renderers.
 */
export const INCOMING_WINDUP_MS = 450;
export const INCOMING_TRAVEL_MS = 850;
export const INCOMING_FLIGHT_MS = INCOMING_WINDUP_MS + INCOMING_TRAVEL_MS;

export interface IncomingPhase {
  /** 0..1 during the wind-up, 1 once the tomato has left the opponent. */
  windup: number;
  /** 0 during the wind-up, then 0..1 linear travel progress. */
  travel: number;
}

export function incomingPhase(p: Projectile, nowMs: number): IncomingPhase {
  const elapsed = Math.max(0, nowMs - p.startedAt);
  const windupMs = Math.min(INCOMING_WINDUP_MS, p.durationMs * 0.5);
  const travelMs = Math.max(1, p.durationMs - windupMs);
  return {
    windup: Math.min(1, elapsed / Math.max(1, windupMs)),
    travel: Math.min(1, Math.max(0, (elapsed - windupMs) / travelMs)),
  };
}

/** Wind-up strength of the newest incoming tomato still winding up (0..1). */
export function opponentWindup(projectiles: Projectile[], nowMs: number): number {
  let k = 0;
  for (const p of projectiles) {
    if (p.direction !== "incoming") continue;
    const { windup, travel } = incomingPhase(p, nowMs);
    if (travel === 0) k = Math.max(k, windup);
  }
  return k;
}
