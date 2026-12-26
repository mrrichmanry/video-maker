// Scissors, glue, markers and tape. Everything here is a little crooked on purpose.
import React, {useMemo} from "react";
import {AbsoluteFill, Img as RemotionImg, staticFile, useCurrentFrame} from "remotion";
import {getStroke} from "perfect-freehand";
import rough from "roughjs/bundled/rough.esm.js";

export const FPS = 24;
export const INK = "#1E1D24", PAPER = "#FBFAF6";
export const COLOR = {sun: "#FFC72C", tomato: "#EE4B35", sky: "#63BCE9", pink: "#FF9DB8", mint: "#74CBA6", cobalt: "#2C52D6", white: "#F7F6F3", graph: "#F7F8F7", kraft: "#C69A6A", news: "#DEDCD5", mat: "#1F6B57", ink: INK};
export const TONE = {red: COLOR.tomato, gold: COLOR.sun, teal: COLOR.mint, ink: COLOR.cobalt};
export const DARK = new Set(["cobalt", "mat", "ink", "tomato"]);
export const BIG = '"Bowlby One"', HAND = '"Shantell Sans Variable"', TYPE = '"Special Elite"';
const CUTFONTS = ["Bowlby One", "Alfa Slab One", "Ultra", "Anton", "Caprasimo", "Titan One", "Abril Fatface", "Londrina Solid", "Luckiest Guy"];
export const FONTS = [...CUTFONTS.map((f) => `400 40px "${f}"`), '400 40px "Special Elite"', '800 40px "Shantell Sans Variable"'];

// ---------- chance and time ----------
export const rnd = (seed) => { // same seed, same drawing
  let a = (Math.floor(seed * 7919) ^ 0x9e3779b9) >>> 0;
  return (lo = 0, hi = 1) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return lo + ((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo));
  };
};
export const pick = (seed, list) => list[Math.floor(rnd(seed)(0, list.length))];
// objects move twelve times a second, like stop motion; only the camera is smooth
// Past lets a finished page lie under the next one: everything on it has already landed
export const Past = React.createContext(0);
export const useClock = () => { const f = useCurrentFrame(); return (f - (f % 2)) / FPS + React.useContext(Past); };
// when each of n things should appear: at the marked words if there are enough marks, else spread over the scene
export const useCues = (cues = [], n, frames, first = 0.15) => {
  if (cues.length >= n) return cues.slice(0, n);
  if (cues.length === n - 1) return [first, ...cues];
  const len = (frames / FPS) * 0.66; return Array.from({length: n}, (_, i) => first + (i * len) / n);
};
// drawn lines tremble through three versions; one shared rhythm, so a finished page is only ever three different pictures
export const useBoil = () => Math.floor(useCurrentFrame() / 6) % 3;
export const useWiggle = () => [1, -1, 0.1][useBoil()];
export const pop = (t, k = 14, d = 6.5) => (t <= 0 ? 0 : d * t > 7 ? 1 : 1 - Math.exp(-d * t) * Math.cos(k * t));
export const run = (t, dur) => Math.max(0, Math.min(1, t / dur));
export const out = (x) => 1 - (1 - x) ** 3;
export const fmt = (v, d = 0) => v.toLocaleString("en-US", {minimumFractionDigits: d, maximumFractionDigits: d});

// Sound and camera are not rendered here. While frames are compared (see Root), every page reports what it needs and when.
export const Probe = React.createContext(null);
const useReport = (kind, at, data) => { const probe = React.useContext(Probe), past = React.useContext(Past), f = useCurrentFrame(); if (probe && !past) probe.log(kind, probe.frame - f, at, data); return null; };
export const Sfx = ({id, at = 0, vol = 0.3}) => useReport("sfx", at, {id, vol});
export const Focus = ({x = 960, y = 540, push = 0.03}) => useReport("cam", 0, {x, y, push}); // where the slow zoom goes
export const Img = (p) => (React.useContext(Probe) ? <i data-src={p.src} style={p.style} /> : <RemotionImg {...p} />);

// real width of a text in em, so that nothing runs off the page
const ruler = document.createElement("canvas").getContext("2d");
export const wide = (text, font = BIG, weight = 400) => { ruler.font = `${weight} 100px ${font}`; return ruler.measureText(text.replace(/[*~]/g, "")).width / 100; };
export const lines = (text, size, box, font = HAND, weight = 800) => { let n = 1, w = 0; for (const x of text.replace(/[*~]/g, "").split(" ")) { const k = wide(x, font, weight) * size; if (w && w + k > box) { n++; w = 0; } w += k + size * 0.28; } return n; };
// the largest size at which a handwritten text fits a box
export const fitBox = (text, max, w, h, lh = 1.14, font = HAND, weight = 800) => { let z = max; while (z > 20 && (lines(text, z, w, font, weight) * z * lh > h || Math.max(...text.replace(/[*~]/g, "").split(" ").map((x) => wide(x, font, weight))) * z > w)) z -= 2; return z; };

// ---------- paper ----------
export const Sheet = ({name, n = 0}) => (
  <Img src={staticFile(`art/${name}.jpg`)} style={{position: "absolute", left: -40, top: -25, width: 2000, height: 1130, transform: `scale(${n % 2 ? -1 : 1}, ${n % 3 ? 1 : -1})`}} />
);

// edge of a torn or cut sheet, in px and % so that it fits any box
export const edge = (seed, {torn = 7, wave = 5, sides = "lr"} = {}) => {
  const r = rnd(seed), P = [], N = 11, j = (s) => (sides.includes(s) ? torn : 0);
  for (let i = 0; i <= 5; i++) P.push(`${i * 20}% ${r(0, wave).toFixed(1)}px`);
  for (let i = 0; i <= N; i++) P.push(`calc(100% - ${r(0, 2 + 2 * j("r")).toFixed(1)}px) ${((i / N) * 100).toFixed(1)}%`);
  for (let i = 5; i >= 0; i--) P.push(`${i * 20}% calc(100% - ${r(0, wave).toFixed(1)}px)`);
  for (let i = N; i >= 0; i--) P.push(`${r(0, 2 + 2 * j("l")).toFixed(1)}px ${((i / N) * 100).toFixed(1)}%`);
  return `polygon(${P.join(",")})`;
};

// A thing that lands on the desk. how: slap (thrown down), pop (springs up), slide (pushed in from the side)
export const Land = ({at = 0, how = "slap", rot = 0, seed = 1, from = "left", style, children}) => {
  const t = useClock() - at, r = rnd(seed + 0.37);
  if (t < 0) return null;
  let tr;
  if (how === "pop") { const p = pop(t + 0.04); tr = `rotate(${rot + (1 - p) * r(-26, 26)}deg) scale(${Math.max(0.01, p)})`; }
  else if (how === "slide") { const p = pop(t + 0.04, 10, 7), d = {left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1]}[from]; tr = `translate(${(1 - p) * 1300 * d[0]}px, ${(1 - p) * 1000 * d[1]}px) rotate(${rot + (1 - p) * 7}deg)`; }
  else { const p = run(t + 0.08, 0.2), k = 1 + 0.55 * (1 - p * p) - (p >= 1 && t < 0.55 ? 0.035 * Math.exp(-14 * (t - 0.12)) : 0); tr = `rotate(${rot + (1 - p) * r(-10, 10)}deg) scale(${k})`; }
  return <div style={{...style, transform: `${style?.transform || ""} ${tr}`}}>{children}</div>;
};

// *word* gets a highlighter, ~word~ gets crossed out (at the time given)
const LIGHT = new Set([PAPER, COLOR.sun, COLOR.sky, COLOR.pink, COLOR.mint, COLOR.white, "rgba(255,255,255,.75)"]);
export const Rich = ({text, seed = 1, jitter = 1, hot = COLOR.sun, at = 0, wave = true}) => {
  const t = useClock() - at, r = rnd(seed), boil = useBoil();
  const parts = text.split(/(\*[^*]+\*[,.;:!?]*|~[^~]+~[,.;:!?]*)/).filter(Boolean); // a comma after a marked word stays on its line
  return parts.map((q0, i) => {
    const tail = /^[*~]/.test(q0) ? q0.match(/[^*~]*$/)[0] : "", p = tail ? q0.slice(0, -tail.length) : q0;
    const mark = p[0] === "*" ? "hi" : p[0] === "~" ? "no" : "", s = mark ? p.slice(1, -1) : p;
    const words = s.split(/(\s+)/).map((w, k) => (/^\s*$/.test(w) ? w && " " : (
      <span key={k} style={{display: "inline-block", whiteSpace: "pre", transform: wave ? `translateY(${r(-3, 3) * jitter}px) rotate(${r(-1.6, 1.6) * jitter}deg)` : undefined}}>{w}</span>)));
    if (!mark) return <React.Fragment key={i}>{words}</React.Fragment>;
    const q = out(run(t - 0.45, mark === "hi" ? 0.35 : 0.42));
    const word = (
      <span key={i} style={{position: "relative", display: "inline-block", whiteSpace: "nowrap"}}>
        {mark === "hi" && <span style={{position: "absolute", left: "-0.12em", right: "-0.12em", top: "0.16em", bottom: "0.06em", background: hot, transformOrigin: "0 50%", transform: `scaleX(${q}) skewX(-7deg) rotate(-0.7deg)`, borderRadius: "0.2em 0.1em 0.25em 0.08em"}} />}
        <span style={{position: "relative", color: mark === "hi" && q > 0.5 ? (LIGHT.has(hot) ? INK : PAPER) : undefined}}>{words}</span>
        {mark === "no" && <svg viewBox="0 0 400 100" preserveAspectRatio="none" style={{position: "absolute", left: "-6%", top: "-4%", width: "112%", height: "112%", overflow: "visible"}}>
          <Marker pts={scribble(8, 18, 384, 62, seed + i, 5)} p={q} w={13} color={COLOR.tomato} boil={boil} /></svg>}
      </span>
    );
    return tail ? <span key={i} style={{whiteSpace: "nowrap"}}>{word}{tail}</span> : word;
  });
};

// Text on a strip of paper
export const Strip = ({text, size = 60, bg = PAPER, fg = INK, font = BIG, weight = 400, rot = 0, seed = 1, at = 0, how = "slap", from, hot, pad, shadow = 9, style, max, wave = true}) => (
  <Land at={at} how={how} from={from} rot={rot} seed={seed} style={{position: "absolute", ...style}}>
    <div style={{position: "relative"}}>
      <div style={{position: "absolute", inset: 0, transform: `translate(${shadow}px, ${shadow}px)`, background: "rgba(20,19,28,.82)", clipPath: edge(seed)}} />
      <div style={{position: "relative", background: bg, color: fg, clipPath: edge(seed), font: `${weight} ${size}px/1.16 ${font}`, padding: pad || `${size * 0.2}px ${size * 0.46}px ${size * 0.26}px`, whiteSpace: max ? "normal" : "nowrap", textWrap: max ? "balance" : undefined, maxWidth: max, fontVariationSettings: font === HAND ? "'BNCE' 28, 'INFM' 60, 'SPAC' 0" : undefined}}>
        <Rich text={text} seed={seed} at={at} hot={hot} jitter={size / 90} wave={wave} />
      </div>
    </div>
  </Land>
);

// Handwriting straight on the page, appearing letter by letter
export const Note = ({text, size = 54, color = INK, at = 0, rot = -3, seed = 1, style, width, align = "left", speed = 34, end, sound = true}) => { // end: written out by this time
  const t = useClock() - at, n = Math.floor(Math.max(0, t) * Math.max(speed, end ? text.length / Math.max(0.12, end - at) : 0));
  if (t < 0) return null;
  return (
    <div style={{position: "absolute", width, textAlign: align, textWrap: "balance", font: `800 ${size}px/1.12 ${HAND}`, fontVariationSettings: "'BNCE' 34, 'INFM' 90, 'SPAC' 0", color, transform: `rotate(${rot}deg)`, ...style}}>
      <span>{text.slice(0, n)}</span><span style={{opacity: 0}}>{text.slice(n)}</span>
      {sound && <Sfx id="writing-marker-write" at={at} vol={0.16} />}
    </div>
  );
};

// Each letter cut from a different magazine
export const Letters = ({text, size = 170, seed = 1, at = 0, gap = 0.05, style, colors = ["#F7F6F3", COLOR.sun, INK, COLOR.tomato, COLOR.sky, COLOR.pink]}) => {
  const r = rnd(seed + 0.11), t = useClock();
  let last = -1;
  return (
    <div style={{display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: size * 0.3, ...style}}>
      {text.split(" ").map((word, w, all) => <div key={w} style={{display: "flex", alignItems: "center"}}>{[...word].map((c, q) => {
        const i = all.slice(0, w).join(" ").length + (w ? 1 : 0) + q;
        let k = Math.floor(r(0, colors.length)); if (k === last) k = (k + 1) % colors.length; last = k;
        const bg = colors[k], dark = [INK, COLOR.tomato, COLOR.cobalt].includes(bg), s = size * r(0.86, 1.1), a = r(-7, 7), font = CUTFONTS[Math.floor(r(0, CUTFONTS.length))], dy = r(-0.06, 0.06) * size, up = r() < 0.45;
        const e = [r(0, 7), r(0, 7), 100 - r(0, 7), r(0, 8), 100 - r(0, 6), 100 - r(0, 7), r(0, 7), 100 - r(0, 7)], poly = `polygon(${e[0]}% ${e[1]}%,${e[2]}% ${e[3]}%,${e[4]}% ${e[5]}%,${e[6]}% ${e[7]}%)`;
        const u = t - at - i * 0.055, p = pop(u + 0.03, 15, 8);
        return (
          <div key={i} style={{position: "relative", marginRight: size * gap, transform: `translateY(${dy}px) rotate(${a + (1 - p) * 30}deg) scale(${u < 0 ? 0 : p})`}}>
            <div style={{position: "absolute", inset: 0, transform: "translate(7px,8px)", background: "rgba(20,19,28,.8)", clipPath: poly}} />
            <div style={{position: "relative", background: bg, color: dark ? PAPER : INK, clipPath: poly, font: `400 ${s}px/1 "${font}"`, padding: `${size * 0.1}px ${size * 0.13}px ${size * 0.13}px`, minWidth: size * 0.42, textAlign: "center"}}>{up ? c.toUpperCase() : c}</div>
          </div>
        );
      })}</div>)}
    </div>
  );
};

export const Tape = ({x, y, rot = 0, kind = 1, w = 210}) => <Img src={staticFile(`art/tape${kind}.png`)} style={{position: "absolute", left: x - w / 2, top: y - w * 0.13, width: w, transform: `rotate(${rot}deg)`}} />;

// ---------- marker ----------
const wob = (seed, i, k) => Math.sin(i * 0.9 + seed * 5.1 + k * 2.3) * 0.6 + Math.sin(i * 0.37 + seed * 2.7 + k) * 0.9;
export const Marker = ({pts, p = 1, w = 14, color = INK, boil = 0, o = 0.94}) => {
  const d = useMemo(() => {
    const cut = pts.slice(0, Math.max(2, Math.ceil(pts.length * p))).map(([x, y], i) => [x + wob(1, i, boil) * w * 0.05, y + wob(2, i, boil) * w * 0.05, 0.5 + 0.17 * Math.sin(i * 0.21 + pts.length)]);
    const s = getStroke(cut, {size: w, thinning: 0.55, smoothing: 0.55, streamline: 0.25, simulatePressure: false, start: {taper: w * 0.6}, end: {taper: p >= 1 ? w * 1.6 : 0}});
    return s.length ? `M${s.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z` : "";
  }, [pts, p, w, boil]);
  return p > 0 ? <path d={d} fill={color} opacity={o} /> : null;
};
export const loop = (cx, cy, rx, ry, seed = 1) => { // a circle drawn in a hurry: it misses its own start
  const r = rnd(seed), a0 = r(-2.4, -1.6), k = r(0.05, 0.1), ph = r(0, 6), N = 70, T = Math.PI * 2 * r(1.08, 1.17);
  return Array.from({length: N}, (_, i) => { const u = i / (N - 1), a = a0 + u * T, g = 1 - k / 2 + k * u + 0.028 * Math.sin(a * 2 + ph) + 0.014 * Math.sin(a * 5 + ph); return [cx + Math.cos(a) * rx * g, cy + Math.sin(a) * ry * g]; });
};
export const blob = (cx, cy, rx, ry, seed = 1, n = 21) => { // a circle cut out with scissors
  const r = rnd(seed); return `M${Array.from({length: n}, (_, i) => { const a = (i / n) * Math.PI * 2 + r(-0.05, 0.05), g = r(0.965, 1.03); return `${(cx + Math.cos(a) * rx * g).toFixed(1)} ${(cy + Math.sin(a) * ry * g).toFixed(1)}`; }).join("L")}Z`;
};
export const stroke = (x1, y1, x2, y2, seed = 1, bow = 0.06, way = 0) => {
  const r = rnd(seed), N = 30, L = Math.hypot(x2 - x1, y2 - y1), flip = r() < 0.5 ? -1 : 1, b = bow * L * (way ? way * Math.sign(x2 - x1 || 1) : flip), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, ph = r(0, 6); // way: 1 bulges down, -1 up
  return Array.from({length: N}, (_, i) => { const u = i / (N - 1), h = Math.sin(u * Math.PI) * b + Math.sin(u * 9 + ph) * Math.min(3.4, L * 0.006); return [x1 + (x2 - x1) * u + nx * h, y1 + (y2 - y1) * u + ny * h]; });
};
export const scribble = (x, y, w, h, seed = 1, n = 6) => {
  const r = rnd(seed), P = [];
  for (let i = 0; i <= n; i++) P.push([x + (i / n) * w + r(-1, 1) * w * 0.03, i % 2 ? y + r(0, 0.22) * h : y + h - r(0, 0.22) * h]);
  const Q = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) Q.push([P[i][0] + ((P[i + 1][0] - P[i][0]) * k) / 8, P[i][1] + ((P[i + 1][1] - P[i][1]) * k) / 8]);
  return [...Q, P[n]];
};
export const Arrow = ({from, to, at = 0, seed = 1, w = 13, color = INK, bow = 0.22, way = 0, dur = 0.35, sound = true}) => {
  const t = useClock() - at, boil = useBoil(), p = out(run(t, dur));
  const shaft = useMemo(() => stroke(...from, ...to, seed, bow, way), [from.join(), to.join(), seed, bow, way]);
  if (t < 0) return null;
  const [ax, ay] = shaft[shaft.length - 6], ang = Math.atan2(to[1] - ay, to[0] - ax), L = Math.min(w * 3.4, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.42), q = run(t - dur, 0.16);
  const wing = (a, s) => stroke(to[0] - Math.cos(ang + a) * L, to[1] - Math.sin(ang + a) * L, to[0], to[1], s, 0.05);
  return <>
    <Marker pts={shaft} p={p} w={w} color={color} boil={boil} />
    {q > 0 && <Marker pts={wing(0.62, seed + 1)} p={Math.min(1, q * 2)} w={w} color={color} boil={boil} />}
    {q > 0.5 && <Marker pts={wing(-0.55, seed + 2)} p={q * 2 - 1} w={w} color={color} boil={boil} />}
    {sound && <Sfx id="writing-marker-tick" at={at} vol={0.22} />}
  </>;
};
export const Draw = ({pts, at = 0, dur = 0.5, w = 14, color = COLOR.tomato, sound = "writing-marker-draw", vol = 0.22}) => {
  const t = useClock() - at, boil = useBoil();
  return t < 0 ? null : <><Marker pts={pts} p={out(run(t, dur))} w={w} color={color} boil={boil} />{sound && <Sfx id={sound} at={at} vol={vol} />}</>;
};
// three quick strokes next to something loud
export const Burst = ({x, y, dir = -45, size = 70, at = 0, seed = 1, color = INK}) => <>{[-34, 0, 34].map((d, i) => { const a = ((dir + d) * Math.PI) / 180, k = i === 1 ? 1.25 : 0.9; return <Draw key={i} pts={stroke(x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a) * size * k, y + Math.sin(a) * size * k, seed + i, 0.05)} at={at + i * 0.05} dur={0.12} w={size * 0.2} color={color} sound={i ? null : "writing-marker-tick"} vol={0.14} />; })}</>;
export const Svg = ({children, style}) => <svg width={1920} height={1080} style={{position: "absolute", left: 0, top: 0, overflow: "visible", ...style}}>{children}</svg>;

// ---------- drawings: the colour never quite meets the line ----------
const G = rough.generator();
export const Ink = ({d, fill, seed = 1, w = 5, roughness = 1.3, dx = 6, dy = 5, stroke: line = INK, hatch}) => {
  const boil = useBoil();
  const P = useMemo(() => [0, 1, 2].map((k) => G.toPaths(G.path(d, {roughness, bowing: 1, strokeWidth: w, stroke: line, seed: Math.floor(seed * 97) + 1 + k, preserveVertices: false, disableMultiStroke: roughness < 1}))), [d, seed, w, roughness, line]);
  const H = useMemo(() => hatch && G.toPaths(G.path(d, {stroke: "none", fill: hatch, fillStyle: "hachure", hachureGap: 15, hachureAngle: -38, fillWeight: 5, roughness: 1.6, seed: Math.floor(seed * 31) + 1})), [d, hatch, seed]);
  return <g>{fill && <path d={d} fill={fill} transform={`translate(${dx} ${dy})`} />}{H && H.map((p, i) => <path key={i} d={p.d} stroke={p.stroke === "none" ? hatch : p.stroke} strokeWidth={p.strokeWidth} fill="none" />)}{P[boil].map((p, i) => <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p.strokeWidth} fill="none" strokeLinecap="round" />)}</g>;
};
export const cutRect = (x, y, w, h, seed = 1, k = 7) => { const r = rnd(seed), j = () => r(-k, k); return `M${x + j()} ${y + j()}L${x + w * r(0.4, 0.6)} ${y + j() * 0.6}L${x + w + j()} ${y + j()}L${x + w + j()} ${y + h + j()}L${x + w * r(0.4, 0.6)} ${y + h + j() * 0.6}L${x + j()} ${y + h + j()}Z`; };
export const star = (cx, cy, R, r0, n, seed = 1) => { const r = rnd(seed); return `M${Array.from({length: n * 2}, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - 1.57, q = (i % 2 ? r0 : R) * r(0.94, 1.05); return `${(cx + Math.cos(a) * q).toFixed(1)} ${(cy + Math.sin(a) * q).toFixed(1)}`; }).join("L")}Z`; };
export const Cut = ({d, fill, shadow = 11}) => <g><path d={d} fill="rgba(20,19,28,.82)" transform={`translate(${shadow} ${shadow})`} /><path d={d} fill={fill} /></g>;

// Odds and ends lying around the page, different every time
export const Scraps = ({seed, bg, main}) => {
  const items = useMemo(() => {
    const r = rnd(seed + 0.71), all = ["sun", "tomato", "sky", "pink", "mint", "cobalt", "white"].filter((c) => c !== bg && c !== main), out = [];
    const corner = Math.floor(r(0, 4)), X = corner % 2 ? 1920 : 0, Y = corner > 1 ? 1080 : 0, sx = X ? -1 : 1, sy = Y ? -1 : 1, a = r(330, 720), b = r(230, 470);
    const N = 16, tear = Array.from({length: N + 1}, (_, i) => { const u = i / N; return [X + sx * a * (1 - u) + r(-9, 9), Y + sy * b * u + r(-9, 9)]; });
    out.push({kind: "corner", fill: COLOR[all[Math.floor(r(0, all.length))]], d: `M${X - sx * 40} ${Y - sy * 40}L${X + sx * a} ${Y - sy * 40}L${tear.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}L${X - sx * 40} ${Y + sy * b}Z`, white: `M${X - sx * 40} ${Y - sy * 40}L${X + sx * (a + 16)} ${Y - sy * 40}L${tear.map(([x, y]) => `${(x + sx * r(5, 16)).toFixed(1)} ${(y + sy * r(5, 14)).toFixed(1)}`).join("L")}L${X - sx * 40} ${Y + sy * (b + 14)}Z`});
    const k = Math.floor(r(2, 5));
    for (let i = 0; i < k; i++) {
      const side = r() < 0.5, x = side ? (r() < 0.5 ? r(-20, 110) : r(1810, 1940)) : r(80, 1840), y = side ? r(60, 1020) : r() < 0.5 ? r(-15, 60) : r(1030, 1095), s = r(16, 52);
      out.push({kind: "bit", fill: COLOR[all[Math.floor(r(0, all.length))]], d: `M${Array.from({length: 3 + Math.floor(r(0, 2))}, (_, q, n = 0) => { const an = q * 1.75 + r(-0.4, 0.4); return `${(x + Math.cos(an) * s).toFixed(1)} ${(y + Math.sin(an) * s).toFixed(1)}`; }).join("L")}Z`});
    }
    return out;
  }, [seed, bg, main]);
  return <Svg>{items.map((s, i) => <g key={i}>{s.white && <><path d={s.white} fill="rgba(20,19,28,.3)" transform="translate(7 9)" /><path d={s.white} fill={PAPER} /></>}{!s.white && <path d={s.d} fill="rgba(20,19,28,.35)" transform="translate(4 5)" />}<path d={s.d} fill={s.fill} /></g>)}</Svg>;
};

export {staticFile, AbsoluteFill, useCurrentFrame};
