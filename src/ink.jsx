// The ink look: real photos redrawn as pen-and-ink engravings on cream paper or night black, serif captions with one
// word in red, numbers typed on paper tags, chapters as postage stamps. Calm camera moves, no 3D.
import React from "react";
import {AbsoluteFill, FPS, Img, Sfx, fmt, rnd, staticFile, useCurrentFrame, wide} from "./kit";
import {clamp, easeOut, easeInOut, lerp} from "./clean";

export const CASLON = '"Libre Caslon Text"', TYPEW = '"Special Elite"';
export const INK_FONTS = ['700 40px "Libre Caslon Text"', '400 40px "Libre Caslon Text"', '400 40px "Special Elite"'];
const CREAM = "#ECE5D5", NIGHT = "#121110", INKC = "#1C1A17", PAPER_TXT = "#EFE9DC", RED = "#C23F28", RED_N = "#E2613F", SLAB = "#BE4229";
const useT = () => useCurrentFrame() / FPS;

// *word* in red, the rest plain
const Red = ({text, color}) => text.split(/(\*[^*]+\*)/).filter(Boolean).map((p, i) => p[0] === "*" ? <span key={i} style={{color}}>{p.slice(1, -1)}</span> : <span key={i}>{p.replace(/~/g, "")}</span>);
const fitTo = (text, max, box, font = CASLON, weight = 700) => Math.min(max, box / Math.max(0.1, wide(text, font, weight)));

// the sheet everything sits on: paper or night, a little grain that moves, darker edges
const Sheet = ({paper = "cream", children, push}) => {
  const f = useCurrentFrame(), bg = paper === "night" ? NIGHT : paper === "red" ? SLAB : CREAM;
  return (
    <AbsoluteFill style={{background: bg, overflow: "hidden"}}>
      <AbsoluteFill style={push ? {transform: `scale(${push.s}) translate(${push.x}px, ${push.y}px)`} : null}>{children}</AbsoluteFill>
      <AbsoluteFill style={{pointerEvents: "none", opacity: paper === "night" ? 0.08 : 0.16, mixBlendMode: paper === "night" ? "screen" : "multiply", backgroundImage: `url(${staticFile("art/grain.png")})`, backgroundPosition: `${(f * 97) % 256}px ${(f * 53) % 256}px`}} />
      <AbsoluteFill style={{pointerEvents: "none", background: `radial-gradient(ellipse 80% 75% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,${paper === "night" ? 0.55 : 0.22}) 100%)`}} />
    </AbsoluteFill>
  );
};
// a slow push that never stops, its direction picked by the scene number
const usePush = (n, frames, k = 1) => {
  const t = useT(), r = rnd(n * 2.3 + 0.4), p = easeInOut(t / Math.max(1, frames / FPS)), dx = (r() - 0.5) * 60 * k, dy = (r() - 0.5) * 30 * k;
  return {s: lerp(1.02, 1.02 + 0.07 * k, p), x: lerp(-dx, dx, p), y: lerp(-dy, dy, p)};
};
// the line under the picture: big serif, centred, one red word
export const Cap = ({text, t, at = 0.25, paper = "cream", y = 150}) => {
  if (!text) return null;
  const q = easeOut((t - at) / 0.55), size = fitTo(text, 74, 1500), night = paper !== "cream";
  return (
    <div style={{position: "absolute", left: 160, right: 160, bottom: y, textAlign: "center", opacity: q, transform: `translateY(${(1 - q) * 18}px)`,
      font: `700 ${size}px/1.16 ${CASLON}`, letterSpacing: "-0.01em", color: night ? PAPER_TXT : INKC,
      textShadow: night ? "0 3px 24px rgba(0,0,0,.85), 0 0 2px rgba(0,0,0,.9)" : "0 0 18px rgba(236,229,213,.95), 0 0 3px rgba(236,229,213,1)"}}>
      <Red text={text} color={night ? RED_N : RED} />
    </div>
  );
};

// ---------- the scenes ----------
export const InkPhoto = ({ink, inkn, iw, ih, caption, frames, n, paper = "cream"}) => {
  const t = useT(), push = usePush(n, frames), src = paper === "night" ? inkn : ink, k = Math.max(1920 / iw, 1080 / ih), w = iw * k, h = ih * k, q = easeOut(t / 0.5);
  return (
    <Sheet paper={paper} push={push}>
      <Img src={staticFile(src)} style={{position: "absolute", left: (1920 - w) / 2, top: (1080 - h) / 2, width: w, height: h, opacity: q}} />
      {caption && <div style={{position: "absolute", left: 0, right: 0, bottom: 0, height: 420, background: paper === "night" ? "linear-gradient(transparent, rgba(18,17,16,.82))" : "linear-gradient(rgba(236,229,213,0), rgba(236,229,213,.88))"}} />}
      <AbsoluteFill style={{transform: `scale(${1 / push.s}) translate(${-push.x}px, ${-push.y}px)`}}><Cap text={caption} t={t} paper={paper} /></AbsoluteFill>
      <Sfx id="whoosh-fast-soft" at={0} vol={0.06} />
    </Sheet>
  );
};

// words alone: a red slab for a question, night or paper otherwise
export const InkCard = ({lines, frames, n, cues = [], paper}) => {
  const t = useT(), push = usePush(n, frames, 0.4), mode = paper || (lines.join(" ").includes("?") ? "red" : "night");
  const sizes = lines.map((l) => fitTo(l, 190, 1500)), total = sizes.reduce((a, s) => a + s * 1.12, 0), fg = mode === "cream" ? INKC : PAPER_TXT, hi = mode === "red" ? INKC : mode === "cream" ? RED : RED_N;
  let y = 540 - total / 2;
  return (
    <Sheet paper={mode} push={push}>
      {lines.map((l, i) => { const at = cues[i - 1] ?? 0.15 + i * 0.5, q = easeOut((t - (i ? at : 0.12)) / 0.6), top = y; y += sizes[i] * 1.12; return (
        <div key={i} style={{position: "absolute", left: 160, right: 160, top, textAlign: "center", font: `700 ${sizes[i]}px/1.1 ${CASLON}`, letterSpacing: "-0.02em", color: fg, opacity: q, transform: `translateY(${(1 - q) * 24}px)`}}><Red text={l} color={hi} /></div>); })}
      <Sfx id="tone-step-1" at={0.12} vol={0.1} />
    </Sheet>
  );
};

// a number typed on a paper tag that hangs on a string, over a dim engraving
export const InkStat = ({kicker, value, prefix = "", suffix = "", decimals = 0, label, frames, n, cues = [], back}) => {
  const t = useT(), push = usePush(n, frames, 0.5), hit = cues[0] ?? Math.min(1, (frames / FPS) * 0.3), drop = easeOut((t - hit + 0.7) / 0.7), sway = Math.sin(t * 1.6) * 1.2 * (1 - drop * 0.6) - 3;
  const full = `${prefix}${fmt(value, decimals)}${suffix}`, typed = Math.min(full.length, Math.max(0, Math.floor((t - hit + 0.1) / 0.07))), size = fitTo(full, 190, 860, TYPEW, 400);
  return (
    <Sheet paper="night" push={push}>
      {back && <Img src={staticFile(back)} style={{position: "absolute", inset: 0, width: 1920, height: 1080, objectFit: "cover", opacity: 0.22}} />}
      <div style={{position: "absolute", left: 960, top: -40, width: 3, height: lerp(160, 300, drop), background: "#B9AE97", transformOrigin: "top", transform: `rotate(${sway}deg)`}} />
      <div style={{position: "absolute", left: 960 - 520, top: lerp(-520, 250, drop), width: 1040, height: 520, transformOrigin: "50% -20%", transform: `rotate(${sway}deg)`, background: "#F2ECDD", boxShadow: "0 30px 60px rgba(0,0,0,.6)", clipPath: "polygon(6% 0, 94% 0, 100% 14%, 100% 100%, 0 100%, 0 14%)"}}>
        <div style={{position: "absolute", left: 520 - 22, top: 26, width: 44, height: 44, borderRadius: 22, background: NIGHT, boxShadow: "inset 0 0 0 7px #D6CDB8"}} />
        {kicker && <div style={{position: "absolute", left: 0, right: 0, top: 96, textAlign: "center", font: `400 34px/1 ${TYPEW}`, letterSpacing: "0.12em", textTransform: "uppercase", color: RED}}>{kicker}</div>}
        <div style={{position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", font: `400 ${size}px/1.1 ${TYPEW}`, color: INKC}}>{full.slice(0, typed)}<span style={{opacity: typed < full.length && Math.floor(t * 4) % 2 ? 1 : 0}}>|</span></div>
        {label && <div style={{position: "absolute", left: 50, right: 50, top: 160 + size * 1.15, textAlign: "center", font: `400 ${fitTo(label, 44, 900, TYPEW, 400)}px/1.2 ${TYPEW}`, color: "#4A453D", opacity: clamp((t - hit - 0.4) / 0.4)}}><Red text={label} color={RED} /></div>}
        <div style={{position: "absolute", left: 40, right: 40, bottom: 34, borderTop: "2px dashed rgba(28,26,23,.25)"}} />
      </div>
      {Array.from({length: Math.min(full.length, 9)}, (_, i) => <Sfx key={i} id="click-clip-medium" at={hit - 0.1 + i * 0.07} vol={0.05} />)}
    </Sheet>
  );
};

// the opening title: a front page
export const InkTitle = ({text, line, frames, n}) => {
  const t = useT(), push = usePush(n, frames, 0.3), size = Math.min(fitTo(text, 150, 3000), 150), rows = Math.ceil((wide(text, CASLON, 700) * size) / 1560), q = easeOut((t - 0.15) / 0.9), r = easeOut((t - 0.05) / 0.8);
  return (
    <Sheet paper="cream" push={push}>
      <div style={{position: "absolute", left: 180, right: 180, top: 540 - (rows * size * 1.08) / 2 - 90, height: 6, background: INKC, transform: `scaleX(${r})`}} />
      <div style={{position: "absolute", left: 180, right: 180, top: 540 - (rows * size * 1.08) / 2 - 76, height: 2, background: INKC, transform: `scaleX(${r})`}} />
      <div style={{position: "absolute", left: 160, right: 160, top: 540 - (rows * size * 1.08) / 2, textAlign: "center", font: `700 ${size}px/1.08 ${CASLON}`, letterSpacing: "-0.02em", color: INKC, opacity: q, transform: `translateY(${(1 - q) * 20}px)`}}><Red text={text} color={RED} /></div>
      <div style={{position: "absolute", left: 180, right: 180, top: 540 + (rows * size * 1.08) / 2 + 40, height: 2, background: INKC, transform: `scaleX(${r})`}} />
      {line && <div style={{position: "absolute", left: 0, right: 0, top: 540 + (rows * size * 1.08) / 2 + 70, textAlign: "center", font: `400 40px/1 ${TYPEW}`, letterSpacing: "0.18em", textTransform: "uppercase", color: RED, opacity: easeOut((t - 0.7) / 0.5)}}>{line}</div>}
      <Sfx id="foley-paper-slide" at={0.05} vol={0.15} />
    </Sheet>
  );
};

// a chapter is a postage stamp that lands on the page
const Stamp = ({w, h, children}) => {
  const r = 13, gap = 34, holes = [];
  for (let x = gap / 2; x < w; x += gap) holes.push([x, 0], [x, h]);
  for (let y = gap / 2; y < h; y += gap) holes.push([0, y], [w, y]);
  return (
    <svg width={w} height={h} style={{position: "absolute", left: 0, top: 0, overflow: "visible", filter: "drop-shadow(0 18px 30px rgba(0,0,0,.35))"}}>
      <defs><mask id="perf"><rect x={-2} y={-2} width={w + 4} height={h + 4} fill="white" />{holes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill="black" />)}</mask></defs>
      <rect width={w} height={h} fill="#F4EEE0" mask="url(#perf)" />
      <rect x={34} y={34} width={w - 68} height={h - 68} fill="none" stroke={RED} strokeWidth={5} />
      <rect x={46} y={46} width={w - 92} height={h - 92} fill="none" stroke={RED} strokeWidth={2} />
      {children}
    </svg>
  );
};
export const InkChapter = ({number, title, line, frames, n}) => {
  const t = useT(), push = usePush(n, frames, 0.3), q = easeOut((t - 0.1) / 0.55), W = 620, H = 760, ts = fitTo(title, 84, 480);
  return (
    <Sheet paper="cream" push={push}>
      <div style={{position: "absolute", left: 960 - W / 2, top: 540 - H / 2, width: W, height: H, transform: `rotate(${lerp(-14, -3, q)}deg) scale(${lerp(1.35, 1, q)})`, opacity: clamp(q * 2)}}>
        <Stamp w={W} h={H}>
          <text x={W / 2} y={150} textAnchor="middle" style={{font: `400 40px ${TYPEW}`, letterSpacing: "0.3em", fill: RED}}>CHAPTER</text>
          <text x={W / 2} y={430} textAnchor="middle" style={{font: `700 300px ${CASLON}`, fill: RED}}>{number}</text>
          <text x={W / 2} y={570} textAnchor="middle" style={{font: `700 ${ts}px ${CASLON}`, fill: INKC}}>{title}</text>
          {line && <text x={W / 2} y={650} textAnchor="middle" style={{font: `400 34px ${TYPEW}`, letterSpacing: "0.08em", fill: "#5A544A"}}>{line.replace(/\*/g, "")}</text>}
        </Stamp>
      </div>
      <Sfx id="impact-medium-soft" at={0.5} vol={0.14} />
    </Sheet>
  );
};

// a quotation typed on an index card
export const InkQuote = ({text, by, frames, n, back}) => {
  const t = useT(), push = usePush(n, frames, 0.4), q = easeOut((t - 0.1) / 0.6), size = Math.min(66, Math.sqrt((1300 * 420) / Math.max(1, text.length * 0.55)));
  return (
    <Sheet paper="night" push={push}>
      {back && <Img src={staticFile(back)} style={{position: "absolute", inset: 0, width: 1920, height: 1080, objectFit: "cover", opacity: 0.2}} />}
      <div style={{position: "absolute", left: 960 - 760, top: 540 - 330, width: 1520, height: 660, background: "#F3EDDF", boxShadow: "0 30px 70px rgba(0,0,0,.6)", transform: `rotate(${lerp(4, 1.5, q)}deg) translateY(${(1 - q) * 60}px)`, opacity: q,
        backgroundImage: "repeating-linear-gradient(transparent 0 78px, rgba(80,120,170,.18) 78px 80px)", backgroundPosition: "0 40px"}}>
        <div style={{position: "absolute", left: 0, right: 0, top: 0, height: 120, borderBottom: `3px solid ${RED}`, opacity: 0.5}} />
        <div style={{position: "absolute", left: 110, right: 110, top: 150, font: `400 ${size}px/1.3 ${TYPEW}`, color: INKC}}>“{text}”</div>
        {by && <div style={{position: "absolute", left: 110, right: 110, bottom: 70, textAlign: "right", font: `700 40px/1.2 ${CASLON}`, color: RED}}>{by}</div>}
      </div>
      <Sfx id="foley-paper-slide" at={0.05} vol={0.12} />
    </Sheet>
  );
};

export const INK_VIEWS = {photo: InkPhoto, card: InkCard, stat: InkStat, title: InkTitle, chapter: InkChapter, quote: InkQuote};
