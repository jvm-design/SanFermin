import React, { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { BattleViewState, Projectile } from "../game/types";
import { Viro } from "./viro";
import { incomingPhase, opponentWindup } from "../game/feel";

/**
 * True-AR renderer of the battle view-model (founder decision 0007) — v2.
 *
 * The same authoritative state that drives the 2D canvas drives this 3D
 * scene. The anonymous opponent floats ~2.5 m ahead of where you looked
 * when the round started, bobs gently, and squashes when hit; tomatoes
 * spin through the room with a lob arc; splats stick to the avatar and
 * pop in. Your covered-vision splats stay 2D overlays on top (your EYES
 * get covered, not the world), as do gesture, HUD, countdown, meters.
 *
 * Everything is procedural (driven by nowMs) — no Viro animation timing
 * to go wrong; the scene just re-renders ~30 fps from the view-model.
 */

interface SceneInput {
  view: BattleViewState;
  nowMs: number;
  layoutWidth: number;
  layoutHeight: number;
}

/** Opponent anchor in camera-start space (meters): 3 m ahead, eye level. */
const OPPONENT_POS: [number, number, number] = [0, -0.1, -3.0];
/** Incoming tomatoes are held here (above the head) during the wind-up. */
const WINDUP_POS: [number, number, number] = [0.28, OPPONENT_POS[1] + 0.55, OPPONENT_POS[2]];
/** Incoming tomatoes stop just in front of the camera (camera is at z=0). */
const INCOMING_END_Z = -0.35;
const INCOMING_R_START = 0.09;
const INCOMING_R_END = 0.16;
/** Your tomato starts here (just below the camera) and lobs this high. */
const OUTGOING_START: [number, number, number] = [0, -0.3, -0.45];
const OUTGOING_ARC_M = 0.8;
const OUTGOING_R = 0.085;
/** Trail ghosts behind an incoming tomato: progress lag of each ghost. */
const TRAIL_LAGS = [0.06, 0.12, 0.18];
const OPPONENT_RADIUS_M = 0.35;
/** Screen-space aim maps to this lateral spread (meters). */
const SPREAD_M = 0.9;
const SPLAT_GROW_MS = 220;
const AVATAR_SQUASH_MS = 260;

let registered = false;
function registerAssets() {
  if (registered || !Viro) return;
  registered = true;
  Viro.ViroMaterials.createMaterials({
    // kawaii palette (decision 0011), mirrors `kawaii` in theme.ts
    tomatoBody: { diffuseColor: "#ff5a4e", lightingModel: "Lambert" },
    kawaiiInk: { diffuseColor: "#2b1a1a", lightingModel: "Constant" },
    kawaiiGloss: { diffuseColor: "#ffffff", lightingModel: "Constant" },
    kawaiiBlush: { diffuseColor: "#ff9db0", lightingModel: "Constant" },
    tomatoTrail: { diffuseColor: "#ff6a4d55", lightingModel: "Constant" },
    opponentWindup: { diffuseColor: "#ff9db0", lightingModel: "Lambert" },
    tomatoStem: { diffuseColor: "#6cc04a", lightingModel: "Lambert" },
    // kawaii anonymous avatar (decision 0011), mirrors theme.ts `kawaii`
    opponentBody: { diffuseColor: "#c9b6ff", lightingModel: "Lambert" },
    opponentEar: { diffuseColor: "#a993f0", lightingModel: "Lambert" },
    splatA: { diffuseColor: "#ff5a4e", lightingModel: "Lambert" },
    splatB: { diffuseColor: "#e8483e", lightingModel: "Lambert" },
  });
}

function easeOutBack(p: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}


/** Deterministic point on the avatar's front hemisphere from the splat id. */
function splatSpot(id: number): [number, number, number] {
  const a = ((id * 137.5) % 70) - 35; // azimuth deg
  const b = ((id * 73.3) % 56) - 28; // elevation deg
  const ar = (a * Math.PI) / 180;
  const br = (b * Math.PI) / 180;
  const r = OPPONENT_RADIUS_M * 0.92;
  return [
    r * Math.sin(ar) * Math.cos(br),
    r * Math.sin(br),
    r * Math.cos(ar) * Math.cos(br),
  ];
}

function buildScene(getInput: () => SceneInput) {
  /** Latest layout, read by IncomingTomato (kept out of its props). */
  const layoutRef = { width: 1, height: 1 };
  const {
    ViroARScene,
    ViroAmbientLight,
    ViroDirectionalLight,
    ViroSphere,
    ViroNode,
    ViroText,
  } = Viro;

  const LEAVES = [0, 1, 2, 3, 4];

  /**
   * Kawaii tomato (decision 0011). Its face is on +z, i.e. toward the
   * camera (tomatoes always sit at negative z). It never spins — that would
   * hide the face — `spinDeg` only drives a small side-to-side wobble.
   */
  function Tomato3D({
    position,
    r,
    spinDeg,
  }: {
    position: [number, number, number];
    r: number;
    spinDeg: number;
  }) {
    const wobbleDeg = Math.sin((spinDeg * Math.PI) / 180) * 14;
    const eyeX = r * 0.33;
    return (
      <ViroNode position={position} rotation={[0, 0, wobbleDeg]}>
        {/* squat glossy body */}
        <ViroNode scale={[1.08, 0.92, 1.0]}>
          <ViroSphere radius={r} materials={["tomatoBody"]} />
        </ViroNode>
        <ViroNode position={[-r * 0.42, r * 0.42, r * 0.62]} scale={[1, 0.6, 0.35]}>
          <ViroSphere radius={r * 0.2} materials={["kawaiiGloss"]} />
        </ViroNode>
        {/* 5-leaf crown + stem */}
        {LEAVES.map((i) => {
          const a = (i * 2 * Math.PI) / 5;
          return (
            <ViroNode
              key={i}
              position={[Math.cos(a) * r * 0.3, r * 0.86, Math.sin(a) * r * 0.3]}
              rotation={[0, (-a * 180) / Math.PI, -25]}
              scale={[1, 0.28, 0.5]}
            >
              <ViroSphere radius={r * 0.3} materials={["tomatoStem"]} />
            </ViroNode>
          );
        })}
        <ViroSphere radius={r * 0.09} position={[0, r * 1.02, 0]} materials={["tomatoStem"]} />
        {/* eyes with sparkles */}
        {/* keys must be STABLE: keying by position (which changes as the
            tomato grows) remounted the eyes every frame and crashed Viro's
            insertReactSubview (decision 0011) */}
        {[-1, 1].map((side) => (
          <ViroNode key={side} position={[side * eyeX, r * 0.04, r * 0.86]}>
            <ViroNode scale={[1, 1.1, 0.5]}>
              <ViroSphere radius={r * 0.17} materials={["kawaiiInk"]} />
            </ViroNode>
            <ViroSphere radius={r * 0.065} position={[r * 0.06, r * 0.06, r * 0.08]} materials={["kawaiiGloss"]} />
            <ViroSphere radius={r * 0.03} position={[-r * 0.05, -r * 0.06, r * 0.08]} materials={["kawaiiGloss"]} />
          </ViroNode>
        ))}
        {/* blush */}
        {[-1, 1].map((side) => (
          <ViroNode key={side} position={[side * r * 0.55, -r * 0.16, r * 0.78]} scale={[1, 0.55, 0.3]}>
            <ViroSphere radius={r * 0.15} materials={["kawaiiBlush"]} />
          </ViroNode>
        ))}
        {/* tiny mouth */}
        <ViroNode position={[0, -r * 0.24, r * 0.9]} scale={[1, 0.45, 0.3]}>
          <ViroSphere radius={r * 0.08} materials={["kawaiiInk"]} />
        </ViroNode>
      </ViroNode>
    );
  }

  /** Where an incoming tomato is at travel progress e (0..1). */
  function incomingPos(
    e: number,
    toX: number,
    toY: number,
  ): [number, number, number] {
    const arc = Math.sin(e * Math.PI) * 0.45;
    return [
      WINDUP_POS[0] + (toX - WINDUP_POS[0]) * e,
      WINDUP_POS[1] + (toY - WINDUP_POS[1]) * e + arc,
      WINDUP_POS[2] + (INCOMING_END_Z - WINDUP_POS[2]) * e,
    ];
  }

  /**
   * Opponent throw: wind-up (tomato grows above the avatar's head, wobbling)
   * then a readable lob toward your face with a short trail of ghosts.
   */
  function IncomingTomato({ p, nowMs }: { p: Projectile; nowMs: number }) {
    const { windup, travel } = incomingPhase(p, nowMs);
    const spinDeg = travel * 540 + ((p.id * 53) % 360);
    // aim point on YOUR screen, mapped to a small window in front of you
    const toX = ((p.to.x / Math.max(1, layoutRef.width)) - 0.5) * 0.5;
    const toY = (0.5 - p.to.y / Math.max(1, layoutRef.height)) * 0.35;
    if (travel === 0) {
      const wobble = Math.sin(nowMs / 60) * 0.02 * windup;
      return (
        <Tomato3D
          position={[WINDUP_POS[0] + wobble, WINDUP_POS[1], WINDUP_POS[2]]}
          r={INCOMING_R_START * (0.3 + 0.7 * windup)}
          spinDeg={windup * 90}
        />
      );
    }
    const r = INCOMING_R_START + (INCOMING_R_END - INCOMING_R_START) * travel;
    return (
      <ViroNode>
        {TRAIL_LAGS.map((lag, i) => {
          const te = travel - lag;
          if (te <= 0) return null;
          return (
            <ViroSphere
              key={i}
              position={incomingPos(te, toX, toY)}
              radius={r * (0.7 - i * 0.15)}
              materials={["tomatoTrail"]}
            />
          );
        })}
        <Tomato3D position={incomingPos(travel, toX, toY)} r={r} spinDeg={spinDeg} />
      </ViroNode>
    );
  }

  /** Where your tomato is at linear progress t (0..1): a Pokémon-GO lob. */
  function outgoingPos(t: number, p: Projectile): [number, number, number] {
    const w = Math.max(1, layoutRef.width);
    const fromX = ((p.from.x / w) - 0.5) * 0.35;
    const toX = ((p.to.x / w) - 0.5) * 2 * SPREAD_M;
    const arc = Math.sin(t * Math.PI) * OUTGOING_ARC_M;
    return [
      fromX + (toX - fromX) * t,
      OUTGOING_START[1] + (OPPONENT_POS[1] - OUTGOING_START[1]) * t + arc,
      OUTGOING_START[2] + (OPPONENT_POS[2] + OPPONENT_RADIUS_M - OUTGOING_START[2]) * t,
    ];
  }

  /**
   * Your throw: leaves from where your finger released, lobs toward the
   * opponent at near-constant speed (no ease-out: it must stay readable)
   * with the same ghost trail as incoming tomatoes.
   */
  function OutgoingTomato({ p, nowMs }: { p: Projectile; nowMs: number }) {
    const t = Math.min(1, Math.max(0, (nowMs - p.startedAt) / p.durationMs));
    const spinDeg = t * 720 + ((p.id * 53) % 360);
    return (
      <ViroNode>
        {TRAIL_LAGS.map((lag, i) => {
          const tt = t - lag;
          if (tt <= 0) return null;
          return (
            <ViroSphere
              key={i}
              position={outgoingPos(tt, p)}
              radius={OUTGOING_R * (0.7 - i * 0.15)}
              materials={["tomatoTrail"]}
            />
          );
        })}
        <Tomato3D position={outgoingPos(t, p)} r={OUTGOING_R} spinDeg={spinDeg} />
      </ViroNode>
    );
  }

  return function ARBattleScene() {
    const [, setTick] = useState(0);
    const [tracking, setTracking] = useState(true);
    const lastOpponentHits = useRef(0);
    const squashAt = useRef(0);

    useEffect(() => {
      const id = setInterval(() => setTick((t) => t + 1), 33);
      return () => clearInterval(id);
    }, []);

    const { view, nowMs, layoutWidth, layoutHeight } = getInput();
    layoutRef.width = layoutWidth;
    layoutRef.height = layoutHeight;

    // avatar squash when a new splat lands on it
    if (view.opponentSplats.length > lastOpponentHits.current) {
      lastOpponentHits.current = view.opponentSplats.length;
      squashAt.current = nowMs;
    }
    const sinceSquash = nowMs - squashAt.current;
    const squashK =
      squashAt.current > 0 && sinceSquash < AVATAR_SQUASH_MS
        ? Math.sin((sinceSquash / AVATAR_SQUASH_MS) * Math.PI) * 0.22
        : 0;

    // gentle idle bob so the avatar feels alive
    const bobY = Math.sin(nowMs / 700) * 0.03;
    // wind-up tell: the avatar puffs up and reddens before each throw
    const windupK = opponentWindup(view.projectiles, nowMs);
    const puff = windupK * 0.14 * (0.85 + 0.15 * Math.sin(nowMs / 45));


    const onTracking = (state: unknown) => {
      // 3 = NORMAL in Viro's ViroTrackingStateConstants
      setTracking(state === 3 || state === "TRACKING_NORMAL");
    };

    return (
      <ViroARScene onTrackingUpdated={onTracking}>
        <ViroAmbientLight color="#ffffff" intensity={400} />
        <ViroDirectionalLight color="#ffffff" direction={[0.3, -1, -0.4]} intensity={600} />

        {!tracking && (
          <ViroText
            text={"Move your phone slowly\nto scan the room…"}
            position={[0, 0, -1.5]}
            scale={[0.4, 0.4, 0.4]}
            color="#ffffff"
            extrusionDepth={0}
          />
        )}

        {/* anonymous opponent avatar, floating in the room */}
        <ViroNode
          position={[OPPONENT_POS[0], OPPONENT_POS[1] + bobY, OPPONENT_POS[2]]}
          scale={[1 + squashK + puff, 1 - squashK + puff, 1 + squashK + puff]}
        >
          {/* children list stays STABLE (no conditional nodes): Viro crashes
              on index-shifting inserts — expressions are prop changes only */}
          <ViroSphere
            radius={OPPONENT_RADIUS_M}
            materials={[windupK > 0.5 ? "opponentWindup" : "opponentBody"]}
          />
          {/* ears */}
          {[-1, 1].map((side) => (
            <ViroSphere
              key={`ear${side}`}
              radius={OPPONENT_RADIUS_M * 0.26}
              position={[side * OPPONENT_RADIUS_M * 0.6, OPPONENT_RADIUS_M * 0.78, 0]}
              materials={["opponentEar"]}
            />
          ))}
          {/* eyes: sparkly, squeezed shut ("> <") while hit */}
          {[-1, 1].map((side) => (
            <ViroNode
              key={`eye${side}`}
              position={[side * OPPONENT_RADIUS_M * 0.34, OPPONENT_RADIUS_M * 0.06, OPPONENT_RADIUS_M * 0.86]}
              scale={[1, squashK > 0 ? 0.22 : 1, 1]}
            >
              <ViroNode scale={[1, 1.1, 0.5]}>
                <ViroSphere radius={OPPONENT_RADIUS_M * 0.14} materials={["kawaiiInk"]} />
              </ViroNode>
              <ViroSphere
                radius={OPPONENT_RADIUS_M * 0.055}
                position={[OPPONENT_RADIUS_M * 0.05, OPPONENT_RADIUS_M * 0.05, OPPONENT_RADIUS_M * 0.07]}
                materials={["kawaiiGloss"]}
              />
            </ViroNode>
          ))}
          {/* blush */}
          {[-1, 1].map((side) => (
            <ViroNode
              key={`blush${side}`}
              position={[side * OPPONENT_RADIUS_M * 0.55, -OPPONENT_RADIUS_M * 0.14, OPPONENT_RADIUS_M * 0.8]}
              scale={[1, 0.55, 0.3]}
            >
              <ViroSphere radius={OPPONENT_RADIUS_M * 0.13} materials={["kawaiiBlush"]} />
            </ViroNode>
          ))}
          {/* little smile */}
          <ViroNode position={[0, -OPPONENT_RADIUS_M * 0.22, OPPONENT_RADIUS_M * 0.93]} scale={[1.6, 0.45, 0.3]}>
            <ViroSphere radius={OPPONENT_RADIUS_M * 0.06} materials={["kawaiiInk"]} />
          </ViroNode>
          {/* splats you landed: flattened blobs popping onto the avatar */}
          {view.opponentSplats.map((s) => {
            const grow = Math.min(1, (nowMs - s.createdAt) / SPLAT_GROW_MS);
            const e = easeOutBack(grow);
            const spot = splatSpot(s.id);
            return (
              <ViroNode
                key={s.id}
                position={spot}
                scale={[e, e, 0.35 * e]}
                transformBehaviors={["billboard"]}
              >
                <ViroSphere
                  radius={0.085}
                  materials={[s.id % 2 === 0 ? "splatA" : "splatB"]}
                />
              </ViroNode>
            );
          })}
        </ViroNode>

        {/* tomatoes in flight, both directions, spinning with a lob arc */}
        {view.projectiles.map((p) => {
          if (p.direction === "outgoing") {
            return <OutgoingTomato key={p.id} p={p} nowMs={nowMs} />;
          } else {
            return <IncomingTomato key={p.id} p={p} nowMs={nowMs} />;
          }
        })}
      </ViroARScene>
    );
  };
}

interface ARProps {
  getView: () => { view: BattleViewState; nowMs: number };
  layoutWidth: number;
  layoutHeight: number;
}

export function ARBattleView({ getView, layoutWidth, layoutHeight }: ARProps) {
  // ViroARSceneNavigator only reads `initialScene` ONCE, so the scene must
  // not capture this render's props: it reads the latest ones through a
  // ref. And it takes the clock from Date.now() — the battle's `nowMs`
  // snapshot froze at the first render, which kept every tomato at its
  // start point and every splat at zero size (founder playtest, 0010 v4).
  const latest = useRef({ getView, layoutWidth, layoutHeight });
  latest.current = { getView, layoutWidth, layoutHeight };
  const scene = useMemo(
    () =>
      Viro
        ? buildScene(() => {
            const { getView: gv, layoutWidth: w, layoutHeight: h } = latest.current;
            return { view: gv().view, nowMs: Date.now(), layoutWidth: w, layoutHeight: h };
          })
        : null,
    [],
  );
  if (!Viro || !scene) return null;
  registerAssets();
  const { ViroARSceneNavigator } = Viro;
  return (
    <ViroARSceneNavigator
      style={StyleSheet.absoluteFill}
      autofocus
      initialScene={{ scene }}
    />
  );
}
