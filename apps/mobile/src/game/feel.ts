import { Projectile } from "./types";

/**
 * Battle pacing (founder playtests 2026-12-07, see docs/decisions/0010).
 *
 * Target: the deliberate rhythm of a Pokémon GO throw — a visible lobbed
 * flight of about a second each way, a clear tell before the opponent
 * throws, and a calm opponent cadence. Shared by practice and online
 * battles and by both renderers.
 *
 * Founder validated these values on device as final (tempo ×1.0,
 * 2026-12-07). `feelTuning.tempo` scales every duration at projectile
 * creation (>1 = slower); it stays at 1 — kept as a single knob for
 * future tuning sessions.
 */
const BASE = {
  /** Opponent wind-up: tomato grows above its head, avatar puffs up. */
  incomingWindupMs: 600,
  /** Opponent tomato travel toward your face. */
  incomingTravelMs: 1100,
  /** Your tomato's lob toward the opponent. */
  outgoingFlightMs: 900,
  /** Practice bot: pause between its throws. */
  opponentThrowMinMs: 2500,
  opponentThrowMaxMs: 4000,
};

/**
 * Resting tomato: distance from the bottom edge (px). Kept well above the
 * iOS home-indicator zone (~34 px + gesture slop): flicking up from near
 * the bottom edge sent the founder back to the iPhone home screen.
 */
export const REST_FROM_BOTTOM_PX = 190;

export const feelTuning = { tempo: 1 };

export const TEMPO_MIN = 0.5;
export const TEMPO_MAX = 2;

const scaled = (ms: number) => Math.round(ms * feelTuning.tempo);

export const incomingFlightMs = () =>
  scaled(BASE.incomingWindupMs + BASE.incomingTravelMs);
export const outgoingFlightMs = () => scaled(BASE.outgoingFlightMs);
export const opponentThrowDelayMs = () =>
  scaled(
    BASE.opponentThrowMinMs +
      Math.random() * (BASE.opponentThrowMaxMs - BASE.opponentThrowMinMs),
  );

const WINDUP_SHARE =
  BASE.incomingWindupMs / (BASE.incomingWindupMs + BASE.incomingTravelMs);

export interface IncomingPhase {
  /** 0..1 during the wind-up, 1 once the tomato has left the opponent. */
  windup: number;
  /** 0 during the wind-up, then 0..1 linear travel progress. */
  travel: number;
}

export function incomingPhase(p: Projectile, nowMs: number): IncomingPhase {
  const elapsed = Math.max(0, nowMs - p.startedAt);
  const windupMs = Math.max(1, p.durationMs * WINDUP_SHARE);
  const travelMs = Math.max(1, p.durationMs - windupMs);
  return {
    windup: Math.min(1, elapsed / windupMs),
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
