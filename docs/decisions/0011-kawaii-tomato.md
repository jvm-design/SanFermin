# 0011 — Kawaii tomato art direction

Date: 2026-12-07. Status: v1 running on iPhone (founder: "it works").

## Context

Founder: "make the tomatoes kawaii to get closer to young people". The
battle is the product's first impression; a cute, expressive tomato
softens a "food fight with strangers" into something playful.

## Scope check (CLAUDE.md)

MVP excludes "cosmetics, special tomatoes". This is NOT that: it changes
the art direction of the single standard tomato everyone throws — no
variants, no collection, no unlocks, no monetization.

## Decision

One kawaii tomato, identical in the 2D canvas (`components/KawaiiTomato.tsx`,
Skia) and in AR (`Tomato3D` in `ar/ARBattleView.tsx`, Viro primitives):

- squat glossy body in a brighter red (`#ff5a4e`) with a big highlight;
- crown of 5 fresh-green leaves (`#6cc04a`) and a stem;
- face: big black eyes with two sparkles each, pink blush, tiny mouth;
- it no longer spins (that hid the face): a small side-to-side wobble;
- in your hand (2D) it closes its eyes happily ("^ ^").

Palette lives in `theme.ts` (`kawaii`); Viro materials mirror it.

## v2 — everything kawaii (founder: "yes, all kawaii")

- **Opponent avatar** (2D `components/KawaiiAvatar.tsx`, AR in
  `ARBattleView.tsx`): a round lavender creature (`#c9b6ff`) with ears,
  sparkly eyes, blush and a smile; "> <" / squeezed eyes right after a
  hit; turns pink during the wind-up. Still the SAME creature for
  everyone — anonymity (invariant 2) unchanged.
- **Splats:** brighter candy reds; 2D impacts pop 4 sparkle stars.
- **UI:** light palette (cream `#fff4ef`, soft pink, cocoa text) replaces
  the dark brown theme; dark status bar; HUD meters, buttons and hint sit
  in white pills (`hudPill`) so they stay readable over the camera feed;
  covered screen is tomato red with white text.
- AR avatar keeps a STABLE children list (expressions are prop changes
  only), per the Viro key gotcha below.

## Gotcha: stable React keys under Viro

v1 keyed the 3D eyes by their position (`key={ex}`), which changes every
frame as an incoming tomato grows. React remounted them each frame and
Viro crashed in `-[VRTView insertReactSubview:atIndex:]` (SIGABRT, index
out of bounds) as soon as a battle started. Always key Viro children by
stable ids (fixed in 246f72d).
