# 0010 — Incoming tomato readability (wind-up + slower lob)

Date: 2026-12-07. Status: DONE — validated by the founder on iPhone (v4).

## Context

First true-AR playtest on iPhone (founder, solo battle): the opponent
avatar is visible, but "I can't see the trajectory of the tomatoes I
receive, so I don't know where to throw". Incoming tomatoes flew 650 ms
from 2.5 m, starting 10 cm wide, with no warning before the throw.

## Decision

Client-side feel change only, shared by practice and online battles and
by both renderers (`apps/mobile/src/game/feel.ts`):

- **Wind-up tell, 450 ms:** a tomato grows and wobbles above the
  opponent's head while the avatar puffs up and reddens.
- **Slower travel, 850 ms** (total 1.3 s instead of 0.65 s), bigger
  tomato (9 → 16 cm), a lob arc and a 3-ghost trail.
- Lands just in front of the camera (z = -0.35 m) instead of behind it,
  so the last frames are visible.
- Opponent anchor moved from 2.5 m to 3 m for more depth to read the lob.

The 2D canvas (Expo Go fallback) gets the same wind-up/travel split.

## Known trade-off (follow-up)

The server applies the hit to the splat meter as soon as the throw is
received (`BattleRoom.ts`, `opponent.splat + SPLAT_PER_HIT`). Online, your
meter now rises ~1.3 s before the tomato visually lands (was ~0.65 s).
Fix if it feels wrong in a 2-player test: have the server apply the hit
after `INCOMING_FLIGHT_MS` (move the constant to `packages/shared`),
which also delays round end. Not done now: practice battle is unaffected,
and the server stays authoritative either way.

## v2 — Pokémon GO pacing + live tuner (same day)

Founder playtest of v1: "still needs adjusting, find the same speed as
the Pokémon GO experience". Pokémon GO's throw is deliberate: a visible
lob of about a second, a clear tell, a calm opponent.

- Wind-up 450 → 600 ms, incoming travel 850 → 1100 ms (1.7 s total).
- Your own throw 420 → 900 ms, with a higher lob (arc 0.5 → 0.8 m).
- Practice bot cadence 1.4–2.6 s → 2.5–4 s between throws.
- All durations live in `feel.ts` and are scaled by `feelTuning.tempo`.
  A DEV-only tuner (🐇 / 🐢, `components/TempoTuner.tsx`, solo battle
  screen, hidden in release) changes the tempo live (0.5×–2×) so the
  founder finds the right speed on device. Once chosen, bake the value
  into `BASE` and keep or drop the tuner.

The online meter lag noted above grows to ~1.7 s with v2 pacing.

## v3 — visible outgoing lob + iOS home gesture (same day)

Founder playtest of v2: "I want to see my tomato travel to the other
player with its trajectory" and "careful with the gesture: on iPhone it
can close the app and go back to the home screen".

- Your tomato (AR) now leaves from where your finger released, flies at
  near-constant speed (no ease-out, which made it vanish in the first
  frames), is bigger (6.5 → 8.5 cm) and has the same 3-ghost trail as
  incoming tomatoes.
- Resting tomato moved from 90 px to 190 px above the bottom edge
  (`REST_FROM_BOTTOM_PX`), out of the home-indicator zone.
- Native: `withSceneLifecycle.js` defers the bottom screen edge
  (`preferredScreenEdgesDeferringSystemGestures = .bottom`), the standard
  game behavior: the first swipe only reveals the home bar.

## v4 — the real bug: frozen AR clock (same day)

Founder playtest of v3: still no visible trajectories, and no sign the
opponent gets hit. Root cause was not tuning: `ViroARSceneNavigator` reads
`initialScene` once, so the scene kept the props of the first render,
including the battle's `nowMs` SNAPSHOT. Time never advanced in the 3D
scene: tomatoes stayed at their start point (then vanished when they
landed) and splats on the avatar stayed at zero size. The 2D overlay used
the live clock, which is why incoming hits did show on your screen.
Fix: `ARBattleView` builds the scene once and reads the latest props
through a ref, with `nowMs = Date.now()` (same clock as the battle hooks).
v1–v3 changes were never actually visible in AR before this fix.

## Outcome

Founder: "I see everything" (trajectories both ways, hits on the
opponent) and "the current speed is the right one". The v2 values in
`feel.ts` (`BASE`, tempo ×1.0) are final. The dev tempo tuner was removed
from the battle screen; `feelTuning.tempo` remains as a single knob.
