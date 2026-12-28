// The catalogue look: real objects cut out and set on warm white, an italic serif title, small caps labels and price-tag
// pills. Scenes flow into each other: an object that is in this scene and the one before glides from its old place
// and size to its new one, new ones float in, old ones sink away, the title cross-fades. No hard cuts.
import React from "react";
import {AbsoluteFill, FPS, Img, Sfx, staticFile, useCurrentFrame, wide} from "./kit";
import {Ground, toneOf} from "./ground";

const CASLON = '"Libre Caslon Text"', SANS = '"Inter Variable"';
export const SHELF_FONTS = ['italic 400 40px "Libre Caslon Text"', '600 40px "Inter Variable"'];
const GOLDTAG = "#A8843A", C = React.createContext(toneOf("cream"));
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
const out = (x) => 1 - (1 - clamp(x)) ** 3;
const lerp = (a, b, p) => a + (b - a) * p;
const MOVE = 1.0;  // seconds for the glide from the last layout

// where each object sits: centre x, centre y and height, for a layout and a count
const place = (layout, items) => {
  const n = items.length, sc = items.map((x) => x.scale || 1), big = Math.max(...sc);
  if (layout === "hero") return items.map((x, i) => ({x: 960, y: 560, h: Math.min(520 * (sc[i] / big), 1100 / ((x.cw || 1) / (x.ch || 1)))}));
  if (layout === "pair") { const r = (x) => (x.cw || 1) / (x.ch || 1), k = Math.min(1, ...items.map((x, i) => 640 / (440 * (sc[i] / big) * r(x)))); return items.map((x, i) => ({x: i ? 1330 : 590, y: 560, h: 440 * k * (sc[i] / big)})); }
  const gap = 1640 / n, h = Math.min(400, gap * 0.86), ratio = (x) => (x.cw || 1) / (x.ch || 1);
  const k = Math.min(1, ...items.map((x, i) => (gap * 0.9) / (h * (sc[i] / big) * ratio(x))));  // wide things shrink together, so sizes still compare
  return items.map((x, i) => ({x: 140 + gap * (i + 0.5), y: 560, h: h * k * (sc[i] / big)}));
};
const sizeOf = (it, h) => { const r = (it.cw || 1) / (it.ch || 1); return [h * r, h]; };

const Thing = ({it, x, y, h, o = 1, lift = 0, t, k}) => {
  const [w] = sizeOf(it, h), bob = Math.sin(t * 1.1 + k * 1.7) * 4;
  return (
    <div style={{position: "absolute", left: x - w / 2, top: y - h / 2 + lift + bob, width: w, height: h, opacity: o}}>
      <div style={{position: "absolute", left: w * 0.08, right: w * 0.08, bottom: -h * 0.07 - bob, height: h * 0.1, borderRadius: "50%", background: "radial-gradient(ellipse at center, rgba(40,32,20,.28), rgba(40,32,20,0) 70%)", filter: "blur(6px)"}} />
      <Img src={staticFile(it.cut)} style={{position: "absolute", inset: 0, width: w, height: h, filter: "drop-shadow(0 18px 22px rgba(40,32,20,.18))"}} />
    </div>
  );
};
const Label = ({it, x, y, h, q, layout}) => {
  const c = React.useContext(C), size = layout === "row" ? 22 : 26;
  return (
    <div style={{position: "absolute", left: x - 260, width: 520, top: y + h / 2 + (layout === "row" ? 34 : 42), textAlign: "center", opacity: q, transform: `translateY(${(1 - q) * 14}px)`}}>
      <div style={{font: `600 ${size}px/1.2 ${SANS}`, letterSpacing: "0.22em", textTransform: "uppercase", color: c.soft}}>{it.label}</div>
      {it.tag && <div style={{display: "inline-block", marginTop: 16, padding: "9px 22px 10px", borderRadius: 999, background: it.gold ? GOLDTAG : c.pill, color: c.dark && !it.gold ? c.bg : "#FBF8F2", font: `600 ${size + 10}px/1 ${SANS}`, letterSpacing: "0.02em", boxShadow: "0 8px 20px rgba(31,42,68,.18)"}}>{it.tag}</div>}
    </div>
  );
};
const Title = ({title, sub, q, dy = 0}) => {
  const c = React.useContext(C), size = Math.min(78, 1500 / Math.max(0.1, wide(title, CASLON, 400)));
  return (
    <div style={{position: "absolute", left: 0, right: 0, top: 96 + dy, textAlign: "center", opacity: q}}>
      <div style={{font: `italic 400 ${size}px/1.15 ${CASLON}`, color: c.ink, letterSpacing: "-0.01em"}}>{title}</div>
      {sub && <div style={{marginTop: 18, font: `600 22px/1 ${SANS}`, letterSpacing: "0.3em", textTransform: "uppercase", color: c.soft}}>{sub}</div>}
    </div>
  );
};

export const Shelf = ({title, sub, layout = "hero", items = [], prev, n, tone, was, frames, keep = true}) => {
  const f = useCurrentFrame(), t = f / FPS, p = prev ? ease(t / MOVE) : 1, now = place(layout, items), old = prev ? place(prev.layout, prev.items) : [];
  const keyOf = (it) => it.cut, before = new Map((prev?.items || []).map((it, i) => [keyOf(it), old[i]]));
  return (
    <Ground tone={tone || "cream"} was={prev ? was : was || null}><C.Provider value={toneOf(tone)}><AbsoluteFill style={{opacity: keep ? 1 : 1 - Math.max(0, Math.min(1, (t - frames / FPS + 0.32) / 0.3))}}>
      {prev && <Title title={prev.title} sub={prev.sub} q={1 - out(t / 0.35)} dy={-out(t / 0.35) * 16} />}
      <Title title={title} sub={sub} q={prev ? out((t - 0.25) / 0.55) : out((t - 0.1) / 0.7)} dy={(1 - out((t - (prev ? 0.25 : 0.1)) / 0.6)) * 18} />
      {(prev?.items || []).filter((it) => !items.some((x) => keyOf(x) === keyOf(it))).map((it, i) => { const a = before.get(keyOf(it)), q = out(t / 0.55); return <Thing key={"o" + i} it={it} x={a.x} y={a.y} h={a.h * (1 - 0.12 * q)} o={1 - q} lift={q * 40} t={t} k={i + 9} />; })}
      {items.map((it, i) => {
        const b = now[i], a = before.get(keyOf(it));
        if (a) { const x = lerp(a.x, b.x, p), y = lerp(a.y, b.y, p), h = lerp(a.h, b.h, p); return <Thing key={i} it={it} x={x} y={y} h={h} t={t} k={i} />; }
        const at = (prev ? 0.35 : 0.15) + i * 0.09, q = out((t - at) / 0.7);
        return <Thing key={i} it={it} x={b.x} y={b.y} h={b.h * lerp(0.86, 1, q)} o={q} lift={(1 - q) * 46} t={t} k={i} />;
      })}
      {layout === "pair" && items.length === 2 && <div style={{position: "absolute", left: 0, right: 0, top: 520, textAlign: "center", font: `italic 400 64px/1 ${CASLON}`, color: toneOf(tone).soft, opacity: out((t - (prev ? 0.6 : 0.4)) / 0.5)}}>vs</div>}
      {items.map((it, i) => <Label key={"l" + i} it={it} {...now[i]} layout={layout} q={out((t - (prev ? MOVE * 0.75 : 0.6) - i * 0.08) / 0.5)} />)}
      <Sfx id="foley-card-slide" at={0.05} vol={0.08} />
    </AbsoluteFill></C.Provider></Ground>
  );
};
