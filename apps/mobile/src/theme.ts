/**
 * App palette — kawaii (decision 0011): light cream and soft pink with
 * cocoa text, replacing the original dark brown theme.
 */
export const colors = {
  background: "#fff4ef",
  surface: "#ffe1e6",
  tomato: "#ff5a4e",
  tomatoDark: "#d93c33",
  tomatoDeep: "#c2352d",
  stem: "#6cc04a",
  text: "#4a2b2b",
  textDim: "#9a6f6f",
  meterTrack: "#f3d3d3",
  white: "#ffffff",
} as const;

/** White rounded pill that keeps HUD text readable over the camera feed. */
export const hudPill = {
  backgroundColor: "rgba(255, 255, 255, 0.88)",
  borderRadius: 16,
} as const;

/** Kawaii tomato palette (decision 0011): brighter, softer, younger. */
export const kawaii = {
  body: "#ff5a4e",
  bodyShade: "#d93c33",
  gloss: "#ffffff",
  leaf: "#6cc04a",
  stem: "#4f9a35",
  blush: "#ff9db0",
  ink: "#2b1a1a",
  avatar: "#c9b6ff",
  avatarShade: "#a993f0",
  sparkle: "#fff3a6",
} as const;
