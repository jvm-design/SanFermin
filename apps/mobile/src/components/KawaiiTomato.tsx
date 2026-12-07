import React from "react";
import { Circle, Group, Oval, Path } from "@shopify/react-native-skia";
import { kawaii } from "../theme";

/**
 * Kawaii tomato (decision 0011): squat glossy body, 5-leaf crown, big
 * sparkly eyes, blush and a tiny smile. It never spins (the face must stay
 * readable) — `wobble` tilts it a little instead. `happy` closes the eyes
 * into "^ ^" (used while you hold it).
 */
export function KawaiiTomato({
  x,
  y,
  r,
  wobble = 0,
  happy = false,
}: {
  x: number;
  y: number;
  r: number;
  /** Tilt in radians, keep small (±0.3). */
  wobble?: number;
  happy?: boolean;
}) {
  const w = r * 1.08; // squat: a bit wider than tall
  const h = r * 0.94;
  const eyeX = r * 0.34;
  const eyeY = y + r * 0.02;
  const eyeR = r * 0.17;
  const leaves = [0, 1, 2, 3, 4];

  const smile = `M ${x - r * 0.12} ${y + r * 0.28} Q ${x} ${y + r * 0.4} ${x + r * 0.12} ${y + r * 0.28}`;
  const happyEye = (cx: number) =>
    `M ${cx - eyeR} ${eyeY + eyeR * 0.3} Q ${cx} ${eyeY - eyeR * 1.1} ${cx + eyeR} ${eyeY + eyeR * 0.3}`;

  return (
    <Group transform={[{ rotate: wobble }]} origin={{ x, y }}>
      {/* body: soft bottom shade, then the bright body */}
      <Oval x={x - w} y={y - h + r * 0.1} width={w * 2} height={h * 2} color={kawaii.bodyShade} />
      <Oval x={x - w} y={y - h} width={w * 2} height={h * 2 - r * 0.06} color={kawaii.body} />
      {/* glossy highlight */}
      <Oval
        x={x - r * 0.72}
        y={y - r * 0.7}
        width={r * 0.46}
        height={r * 0.28}
        color={kawaii.gloss}
        opacity={0.75}
      />
      <Circle cx={x - r * 0.2} cy={y - r * 0.62} r={r * 0.06} color={kawaii.gloss} opacity={0.9} />

      {/* 5-leaf crown + stem */}
      {leaves.map((i) => {
        const a = -Math.PI / 2 + ((i - 2) * Math.PI) / 5;
        const lx = x + Math.cos(a) * r * 0.32;
        const ly = y - h + r * 0.08 + (Math.sin(a) + 1) * r * 0.12;
        return (
          <Group key={i} transform={[{ rotate: a + Math.PI / 2 }]} origin={{ x: lx, y: ly }}>
            <Oval x={lx - r * 0.09} y={ly - r * 0.2} width={r * 0.18} height={r * 0.4} color={kawaii.leaf} />
          </Group>
        );
      })}
      <Oval x={x - r * 0.05} y={y - h - r * 0.2} width={r * 0.1} height={r * 0.28} color={kawaii.stem} />

      {/* blush */}
      <Oval x={x - eyeX - r * 0.3} y={y + r * 0.14} width={r * 0.3} height={r * 0.16} color={kawaii.blush} opacity={0.8} />
      <Oval x={x + eyeX} y={y + r * 0.14} width={r * 0.3} height={r * 0.16} color={kawaii.blush} opacity={0.8} />

      {/* eyes */}
      {happy ? (
        <Group>
          <Path path={happyEye(x - eyeX)} style="stroke" strokeWidth={Math.max(2, r * 0.07)} strokeCap="round" color={kawaii.ink} />
          <Path path={happyEye(x + eyeX)} style="stroke" strokeWidth={Math.max(2, r * 0.07)} strokeCap="round" color={kawaii.ink} />
        </Group>
      ) : (
        [x - eyeX, x + eyeX].map((cx, i) => (
          <Group key={i}>
            <Circle cx={cx} cy={eyeY} r={eyeR} color={kawaii.ink} />
            <Circle cx={cx + eyeR * 0.35} cy={eyeY - eyeR * 0.35} r={eyeR * 0.38} color={kawaii.gloss} />
            <Circle cx={cx - eyeR * 0.3} cy={eyeY + eyeR * 0.35} r={eyeR * 0.16} color={kawaii.gloss} />
          </Group>
        ))
      )}

      {/* tiny smile */}
      <Path path={smile} style="stroke" strokeWidth={Math.max(1.5, r * 0.05)} strokeCap="round" color={kawaii.ink} />
    </Group>
  );
}
