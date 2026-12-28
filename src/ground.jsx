// The coloured grounds shared by the catalogue look and its shelves.
import React from "react";
import {AbsoluteFill, FPS, staticFile, useCurrentFrame} from "./kit";
export const CAT_TONES = {
  cream: {bg: "#F6F2EB", ink: "#1F2433", soft: "#8A8376", accent: "#B4553A", pill: "#1F2A44", glow: 0.9},
  sage: {bg: "#E5EBE1", ink: "#1E2A24", soft: "#6C786D", accent: "#A4583A", pill: "#2D4A3E", glow: 0.75},
  sky: {bg: "#E1E8EF", ink: "#1B2635", soft: "#6B798A", accent: "#B4553A", pill: "#1F3550", glow: 0.75},
  blush: {bg: "#F2E4DE", ink: "#2E1F22", soft: "#8B7570", accent: "#A8473A", pill: "#4A2A30", glow: 0.8},
  sand: {bg: "#EFE2CD", ink: "#2A2218", soft: "#84745D", accent: "#A2542F", pill: "#3B2E1E", glow: 0.8},
  slate: {bg: "#1F242B", ink: "#F2EEE6", soft: "#9AA2AB", accent: "#E2A962", pill: "#E9E3D6", glow: 0.07, dark: true},
};
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => { const c = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = c(a), y = c(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p))).join(",")})`; };
export const toneOf = (name) => CAT_TONES[name] || CAT_TONES.cream;
const useT = () => useCurrentFrame() / FPS;
// the ground: its colour melts from the scene before, a soft light in the middle, a little grain
export const Ground = ({tone, was, children}) => {
  const t = useT(), p = was && was !== tone ? ease(t / 0.9) : 1, a = toneOf(was || tone), b = toneOf(tone), glow = lerp(a.glow, b.glow, p), f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: mix(a.bg, b.bg, p), overflow: "hidden", fontVariantLigatures: "no-common-ligatures no-discretionary-ligatures no-historical-ligatures", fontFeatureSettings: '"liga" 0, "clig" 0, "dlig" 0, "hlig" 0, "calt" 0'}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 70% 60% at 50% 42%, rgba(255,255,255,${glow}), rgba(255,255,255,0) 70%)`}} />
      <AbsoluteFill style={{pointerEvents: "none", opacity: 0.05, mixBlendMode: "multiply", backgroundImage: `url(${staticFile("art/grain.png")})`, backgroundPosition: `${(f * 37) % 256}px ${(f * 23) % 256}px`}} />
      <style>{".nolig, .nolig * { font-variant-ligatures: none !important; font-feature-settings: \"liga\" 0, \"clig\" 0, \"dlig\" 0, \"hlig\" 0, \"calt\" 0 !important; }"}</style>
      <AbsoluteFill className="nolig">{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
