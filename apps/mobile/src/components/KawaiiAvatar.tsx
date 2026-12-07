import React from "react";
import { Circle, Group, Oval, Path } from "@shopify/react-native-skia";
import { kawaii } from "../theme";

/**
 * Kawaii opponent avatar (decision 0011): a round lavender creature with
 * little ears, sparkly eyes, blush and a smile. Still ANONYMOUS by design
 * (invariant 2): same creature for everyone, no name, photo or profile.
 * `hurt` swaps the eyes for "> <" right after a hit lands.
 */
export function KawaiiAvatar({
  cx,
  cy,
  r,
  hurt = false,
}: {
  cx: number;
  cy: number;
  r: number;
  hurt?: boolean;
}) {
  const eyeX = r * 0.34;
  const eyeY = cy - r * 0.08;
  const eyeR = r * 0.14;
  const stroke = Math.max(2, r * 0.06);
  const hurtEye = (x: number, dir: 1 | -1) =>
    `M ${x - eyeR * dir} ${eyeY - eyeR} L ${x + eyeR * dir} ${eyeY} L ${x - eyeR * dir} ${eyeY + eyeR}`;
  const smile = hurt
    ? `M ${cx - r * 0.08} ${cy + r * 0.3} Q ${cx} ${cy + r * 0.22} ${cx + r * 0.08} ${cy + r * 0.3}`
    : `M ${cx - r * 0.12} ${cy + r * 0.22} Q ${cx} ${cy + r * 0.34} ${cx + r * 0.12} ${cy + r * 0.22}`;

  return (
    <Group>
      {/* ears */}
      {[-1, 1].map((side) => (
        <Group key={side}>
          <Circle cx={cx + side * r * 0.62} cy={cy - r * 0.74} r={r * 0.26} color={kawaii.avatarShade} />
          <Circle cx={cx + side * r * 0.62} cy={cy - r * 0.74} r={r * 0.13} color={kawaii.blush} opacity={0.7} />
        </Group>
      ))}
      {/* body */}
      <Circle cx={cx} cy={cy + r * 0.05} r={r} color={kawaii.avatarShade} />
      <Circle cx={cx} cy={cy} r={r} color={kawaii.avatar} />
      <Oval x={cx - r * 0.66} y={cy - r * 0.72} width={r * 0.42} height={r * 0.24} color={kawaii.gloss} opacity={0.6} />
      {/* blush */}
      {[-1, 1].map((side) => (
        <Oval
          key={`b${side}`}
          x={cx + side * (eyeX + r * 0.08) - r * 0.15}
          y={cy + r * 0.08}
          width={r * 0.3}
          height={r * 0.15}
          color={kawaii.blush}
          opacity={0.85}
        />
      ))}
      {/* eyes */}
      {hurt
        ? [-1, 1].map((side) => (
            <Path
              key={`h${side}`}
              path={hurtEye(cx + side * eyeX, side === -1 ? -1 : 1)}
              style="stroke"
              strokeWidth={stroke}
              strokeCap="round"
              strokeJoin="round"
              color={kawaii.ink}
            />
          ))
        : [-1, 1].map((side) => (
            <Group key={`e${side}`}>
              <Circle cx={cx + side * eyeX} cy={eyeY} r={eyeR} color={kawaii.ink} />
              <Circle cx={cx + side * eyeX + eyeR * 0.35} cy={eyeY - eyeR * 0.35} r={eyeR * 0.38} color={kawaii.gloss} />
              <Circle cx={cx + side * eyeX - eyeR * 0.3} cy={eyeY + eyeR * 0.35} r={eyeR * 0.16} color={kawaii.gloss} />
            </Group>
          ))}
      <Path path={smile} style="stroke" strokeWidth={stroke * 0.8} strokeCap="round" color={kawaii.ink} />
    </Group>
  );
}
