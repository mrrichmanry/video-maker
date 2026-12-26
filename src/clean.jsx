// The clean look: a dark studio, photographs as lit planes in 3D space, a camera that glides, tidy type.
// Every frame moves (24 a second), nothing boils or bounces.
import React, {useMemo} from "react";
import {AbsoluteFill, FPS, Img, Sfx, fmt, rnd, staticFile, useCues, useCurrentFrame, wide} from "./kit";

export const SANS = '"Inter Variable"', SERIF = '"DM Serif Display"';
export const CLEAN_FONTS = ['700 40px "Inter Variable"', '400 40px "DM Serif Display"'];
export const BG = "#0E1015", TEXT = "#F3EFE6", DIM = "rgba(243,239,230,.62)", GOLD = "#E9B44C", RED = "#E4572E";
export const TONES = {red: RED, gold: GOLD, teal: "#4FB3A9", ink: "#6C93F0"};

// ---------- time ----------
export const clamp = (x) => Math.max(0, Math.min(1, x));
export const easeOut = (x) => 1 - (1 - clamp(x)) ** 3;
export const easeInOut = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
export const lerp = (a, b, p) => a + (b - a) * p;
export const useTime = () => useCurrentFrame() / FPS;
export const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.max(0, Math.min(255, v * k)))); return `rgb(${c.join(",")})`; };
export const fit = (text, max, box, font = SANS, weight = 800) => Math.min(max, box / Math.max(0.1, wide(text, font, weight)));

// *word* is gold, ~word~ is struck through in red
export const Rich = ({text, t = 9, at = 0}) => {
  const parts = text.split(/(\*[^*]+\*|~[^~]+~)/).filter(Boolean);
  return parts.map((p, i) => {
    if (p[0] === "*") return <span key={i} style={{color: GOLD}}>{p.slice(1, -1)}</span>;
    if (p[0] === "~") { const q = easeOut((t - at - 0.5) / 0.35); return <span key={i} style={{position: "relative", color: q > 0 ? DIM : TEXT}}>{p.slice(1, -1)}<span style={{position: "absolute", left: "-2%", top: "52%", height: "0.08em", width: `${104 * q}%`, background: RED, borderRadius: 4}} /></span>; }
    return <span key={i}>{p}</span>;
  });
};

// ---------- the stage ----------
// one camera path per scene, chosen by the scene number, so no two scenes move alike
const useCam = (n, frames, strength = 1) => {
  const t = useTime(), r = rnd(n * 1.37 + 0.11), dir = r() < 0.5 ? -1 : 1, p = easeInOut(t / Math.max(1, frames / FPS));
  return {ry: lerp(-5.5 * dir, 4 * dir, p) * strength, rx: lerp(r(2, 5), r(-1, 1.5), p) * strength, z: lerp(r(-30, 0), r(80, 130), p) * strength, x: lerp(r(-30, 30), r(-30, 30), p) * strength, p};
};
export const Room = ({children, cam, back, floor = false, overlay}) => (
  <AbsoluteFill style={{background: BG, overflow: "hidden"}}>
    {back || <div style={{position: "absolute", inset: 0, background: "radial-gradient(ellipse 70% 60% at 50% 38%, #2B303C 0%, #171A22 55%, #0B0C10 100%)"}} />}
    <div style={{position: "absolute", inset: 0, perspective: 1700, perspectiveOrigin: "50% 44%"}}>
      <div style={{position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `translate3d(${cam.x}px, 0px, ${cam.z}px) rotateX(${cam.rx}deg) rotateY(${cam.ry}deg)`}}>
        {floor && <div style={{position: "absolute", left: -1040, top: 840, width: 4000, height: 2400, transformOrigin: "50% 0%", transform: "rotateX(90deg)", background: "radial-gradient(ellipse 30% 30% at 50% 22%, rgba(120,135,170,.22), rgba(20,22,30,0) 70%)"}} />}
        {children}
      </div>
    </div>
    {overlay}
    <div style={{position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse 85% 80% at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)"}} />
    <div style={{position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.07, backgroundImage: `url(${staticFile("art/grain.png")})`, backgroundPosition: `${(useCurrentFrame() * 97) % 256}px ${(useCurrentFrame() * 53) % 256}px`}} />
  </AbsoluteFill>
);
const At = ({x = 960, y = 540, z = 0, w, h, rx = 0, ry = 0, style, children}) => (
  <div style={{position: "absolute", left: x - (w || 0) / 2, top: y - (h || 0) / 2, width: w, height: h, transformStyle: "preserve-3d", transform: `translateZ(${z}px) rotateX(${rx}deg) rotateY(${ry}deg)`, ...style}}>{children}</div>
);
// fades and rises into place
export const Rise = ({t, at = 0, dur = 0.6, dy = 36, dz = 0, children, style}) => { const q = easeOut((t - at) / dur); return <div style={{opacity: q, transform: `translate3d(0, ${(1 - q) * dy}px, ${(1 - q) * dz}px)`, transformStyle: "preserve-3d", ...style}}>{children}</div>; };
export const Kicker = ({text, t, at = 0.05, style}) => (
  <Rise t={t} at={at} style={{position: "absolute", display: "flex", alignItems: "center", gap: 22, ...style}}>
    <div style={{width: 58 * easeOut((t - at) / 0.7), height: 5, background: GOLD, borderRadius: 3}} />
    <div style={{font: `700 40px/1 ${SANS}`, letterSpacing: "0.16em", textTransform: "uppercase", color: TEXT}}>{text}</div>
  </Rise>
);
// letters with depth: a stack of copies, each a little further back and darker
const Extrude = ({text, size, color = TEXT, font = SANS, weight = 850, depth = 16, style}) => (
  <div style={{position: "relative", transformStyle: "preserve-3d", font: `${weight} ${size}px/1 ${font}`, letterSpacing: "-0.03em", whiteSpace: "nowrap", ...style}}>
    {Array.from({length: depth}, (_, i) => depth - i).map((i) => <div key={i} style={{position: "absolute", left: 0, top: 0, color: shade(color.startsWith("#") ? color : "#F3EFE6", 0.42 - i * 0.012), transform: `translateZ(${-i * size * 0.0075}px)`}}>{text}</div>)}
    <div style={{position: "relative", backgroundImage: `linear-gradient(175deg, #FFFFFF 0%, ${color} 46%, ${shade(color.startsWith("#") ? color : "#F3EFE6", 0.72)} 100%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent"}}>{text}</div>
  </div>
);
const Blurred = ({src, o = 0.5, cam}) => src ? <><Img src={staticFile(src)} style={{position: "absolute", left: -120 - (cam ? cam.ry * 9 : 0), top: -70, width: 2160, height: 1220, objectFit: "cover", opacity: o}} /><div style={{position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(14,16,21,.55), rgba(14,16,21,.8))"}} /></> : null;

// ---------- photographs ----------
const box = (iw, ih, W, H) => { const k = Math.min(W / iw, H / ih); return [iw * k, ih * k]; };
const Plane = ({img, iw, ih, w, h, t, frames, mark, sweep = true}) => {
  const p = t / (frames / FPS), fx = mark ? mark[0] + mark[2] / 2 : 50, fy = mark ? mark[1] + mark[3] / 2 : 42, z = 1 + 0.07 * easeInOut(p);
  return (
    <div style={{position: "absolute", inset: 0, overflow: "hidden", borderRadius: 6, boxShadow: "0 50px 140px rgba(0,0,0,.65), 0 0 0 2px rgba(255,255,255,.14)"}}>
      <Img src={staticFile(img)} style={{position: "absolute", left: 0, top: 0, width: w, height: h, transform: `scale(${z})`, transformOrigin: `${fx}% ${fy}%`, filter: "contrast(1.05) brightness(.97)"}} />
      {sweep && <div style={{position: "absolute", inset: 0, background: `linear-gradient(105deg, rgba(255,255,255,0) ${lerp(-40, 110, easeInOut(p)) - 18}%, rgba(255,244,220,.13) ${lerp(-40, 110, easeInOut(p))}%, rgba(255,255,255,0) ${lerp(-40, 110, easeInOut(p)) + 18}%)`}} />}
      <div style={{position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(255,250,240,.06), rgba(0,0,0,.18))"}} />
    </div>
  );
};
const Ring = ({mark, w, h, t, at}) => {
  const [x, y, mw, mh] = [mark[0] * w / 100, mark[1] * h / 100, mark[2] * w / 100, mark[3] * h / 100], q = easeOut((t - at) / 0.7), L = 2 * (mw + mh) + 80;
  return <svg width={w} height={h} style={{position: "absolute", left: 0, top: 0, overflow: "visible", transform: "translateZ(2px)"}}>
    <rect x={x - 18} y={y - 18} width={mw + 36} height={mh + 36} rx={18} fill="none" stroke={GOLD} strokeWidth={6} strokeDasharray={L} strokeDashoffset={L * (1 - q)} style={{filter: "drop-shadow(0 0 10px rgba(233,180,76,.6))"}} />
  </svg>;
};
const Lower = ({text, t, at = 0.45, style}) => (
  <Rise t={t} at={at} dy={22} style={{position: "absolute", left: 120, bottom: 118, display: "flex", alignItems: "stretch", gap: 24, maxWidth: 1400, ...style}}>
    <div style={{width: 7, background: GOLD, borderRadius: 3}} />
    <div style={{font: `650 ${text.length > 32 ? 46 : 54}px/1.15 ${SANS}`, color: TEXT, letterSpacing: "-0.01em", textShadow: "0 3px 18px rgba(0,0,0,.7)"}}><Rich text={text} /></div>
  </Rise>
);
export const Photo = ({img, iw, ih, blur, cut, cw, ch, look = "print", caption, mark, note, frames, n, pile = [], cues = []}) => {
  const t = useTime(), cam = useCam(n, frames, look === "full" ? 0.6 : 1), late = cues[0] ?? Math.max(0.9, (frames / FPS) * 0.42), r = rnd(n + 0.77);
  if (look === "cut" && cut) {
    const [w, h] = box(cw, ch, 1150, 960), left = r() < 0.5;
    return (
      <Room cam={cam} back={<Blurred src={blur} o={0.55} cam={cam} />} overlay={caption && <Lower text={caption} t={t} style={left ? {left: "auto", right: 120} : {}} />}>
        <At x={left ? 640 : 1280} y={1080 - h / 2 + 20} z={140} w={w} h={h}><Img src={staticFile(cut)} style={{width: w, height: h, filter: "drop-shadow(0 30px 50px rgba(0,0,0,.7))"}} /></At>
        {note && <At x={left ? 1380 : 540} y={420} z={60} w={700} h={300}><Rise t={t} at={late} style={{font: `700 64px/1.1 ${SANS}`, color: TEXT, textAlign: "center"}}><Rich text={note} /></Rise></At>}
        <Sfx id="whoosh-fast-soft" at={0} vol={0.12} />
      </Room>
    );
  }
  const big = look === "full" || (!caption && !note), [w, h] = box(iw, ih, big ? 1560 : note ? 1180 : 1380, big ? 880 : 800), x = note ? (r() < 0.5 ? 120 + w / 2 : 1800 - w / 2) : 960, y = caption ? 500 : 530;
  const spot = mark ? [x - w / 2 + ((mark[0] + mark[2] / 2) / 100) * w, y - h / 2 + ((mark[1] + mark[3] / 2) / 100) * h] : [x + (x < 960 ? w / 2 : -w / 2), y - h * 0.2];
  const nx = x < 960 ? Math.min(1500, x + w / 2 + 290) : Math.max(420, x - w / 2 - 290);
  return (
    <Room cam={cam} back={<Blurred src={blur} o={0.5} cam={cam} />} overlay={caption && <Lower text={caption} t={t} />}>
      {pile.slice(0, 2).map((q, i) => { const [pw, ph] = box(q.iw, q.ih, 900, 620); return <At key={i} x={960 + (i ? 1 : -1) * 620} y={470 + (i ? 60 : -40)} z={-650} w={pw} h={ph} ry={(i ? -1 : 1) * 14}><div style={{position: "absolute", inset: 0, opacity: 0.5, filter: "brightness(.55)"}}><Plane img={q.img} iw={q.iw} ih={q.ih} w={pw} h={ph} t={0} frames={frames} sweep={false} /></div></At>; })}
      <At x={x} y={y} w={w} h={h}>
        <Rise t={t} at={0} dur={0.5} dy={0} dz={-120}><div style={{position: "relative", width: w, height: h}}><Plane img={img} iw={iw} ih={ih} w={w} h={h} t={t} frames={frames} mark={mark} />{mark && <Ring mark={mark} w={w} h={h} t={t} at={late} />}</div></Rise>
      </At>
      {note && <At x={nx} y={Math.max(200, Math.min(820, spot[1] - 40))} z={90} w={520} h={10}>
        <Rise t={t} at={late + 0.2}><div style={{position: "absolute", left: 0, top: -60, width: 520, textAlign: "center", font: `750 ${note.length > 18 ? 56 : 66}px/1.08 ${SANS}`, color: TEXT, textShadow: "0 4px 24px rgba(0,0,0,.8)"}}><Rich text={note} /></div></Rise>
      </At>}
      {note && <svg width={1920} height={1080} style={{position: "absolute", left: 0, top: 0, overflow: "visible", transform: "translateZ(80px)"}}>{(() => { const a = [nx + (nx > x ? -270 : 270), Math.max(200, Math.min(820, spot[1] - 40))], q = easeOut((t - late - 0.3) / 0.5); return <><line x1={a[0]} y1={a[1]} x2={lerp(a[0], spot[0], q)} y2={lerp(a[1], spot[1], q)} stroke={GOLD} strokeWidth={4} /><circle cx={spot[0]} cy={spot[1]} r={12 * q} fill={GOLD} /></>; })()}</svg>}
      <Sfx id="whoosh-fast-soft" at={0} vol={0.1} />{mark && <Sfx id="tone-step-2" at={late} vol={0.18} />}
    </Room>
  );
};

// ---------- words ----------
export const Card = ({lines, under, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.7), at = useCues(cues, lines.length, frames, 0.12), S = lines.map((l) => fit(l.replace(/[*~]/g, ""), under ? 130 : 150, 1560)), total = S.reduce((a, s) => a + s * 1.22, 0);
  let y = under ? 1080 - total - 150 : 540 - total / 2 - 10;
  return (
    <Room cam={cam} back={under ? <Blurred src={under.blur} o={0.75} cam={cam} /> : null} floor={!under}>
      {lines.map((l, i) => { const s = S[i], top = y; y += s * 1.22; return (
        <At key={i} x={960} y={top + s * 0.6} z={i * 50} w={1800} h={s * 1.2}>
          <Rise t={t} at={at[i]} dur={0.7} dy={50} dz={-80}><div style={{width: 1800, textAlign: "center", font: `800 ${s}px/1.2 ${SANS}`, letterSpacing: "-0.025em", color: TEXT, textShadow: "0 10px 40px rgba(0,0,0,.55)"}}><Rich text={l} t={t} at={at[i]} /></div></Rise>
        </At>); })}
      {lines.map((l, i) => <Sfx key={i} id="tone-step-1" at={at[i]} vol={0.12} />)}
    </Room>
  );
};
export const Title = ({text, line, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.5), s = Math.min(fit(text, 140, 2700, SERIF, 400), 140), rows = Math.ceil((wide(text, SERIF, 400) * s) / 1450), q = easeOut((t - 0.2) / 1.1);
  return (
    <Room cam={cam} floor>
      <At x={960} y={500} w={1600} h={rows * s * 1.12} z={40}>
        <div style={{width: 1600, textAlign: "center", font: `400 ${s}px/1.12 ${SERIF}`, color: TEXT, opacity: q, letterSpacing: `${(1 - q) * 0.06}em`, textShadow: "0 12px 50px rgba(0,0,0,.6)", textWrap: "balance"}}><Rich text={text} /></div>
      </At>
      <At x={960} y={500 + (rows * s * 1.12) / 2 + 70} w={1600} h={60}>
        <div style={{display: "flex", justifyContent: "center", alignItems: "center", gap: 26}}>
          <div style={{width: 160 * easeOut((t - 0.6) / 0.9), height: 2, background: GOLD}} />
          {line && <div style={{font: `700 34px/1 ${SANS}`, letterSpacing: "0.22em", textTransform: "uppercase", color: GOLD, opacity: easeOut((t - 0.8) / 0.6)}}>{line}</div>}
          <div style={{width: 160 * easeOut((t - 0.6) / 0.9), height: 2, background: GOLD}} />
        </div>
      </At>
      <Sfx id="impact-medium-soft" at={0.2} vol={0.22} /><Sfx id="whoosh-fast-soft" at={0} vol={0.16} />
    </Room>
  );
};
export const Chapter = ({number, title, line, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.9), at = useCues(cues, 2, frames, 0.35), solo = number == null, s = fit(title, solo ? 150 : 124, solo ? 1500 : 980, SERIF, 400);
  return (
    <Room cam={cam} floor>
      {!solo && <At x={520} y={540} z={-60} w={600} h={560} ry={10}><Rise t={t} at={0.05} dur={0.9} dy={0} dz={-300}><Extrude text={String(number).padStart(2, "0")} size={430} color={GOLD} depth={22} style={{marginTop: 40}} /></Rise></At>}
      <At x={solo ? 960 : 1380} y={500} w={solo ? 1600 : 1040} h={s * 1.1} z={60}>
        <Rise t={t} at={at[0]} dur={0.8}><div style={{font: `400 ${s}px/1.1 ${SERIF}`, color: TEXT, textAlign: solo ? "center" : "left", whiteSpace: "nowrap", textShadow: "0 10px 40px rgba(0,0,0,.5)"}}>{title}</div></Rise>
      </At>
      <At x={solo ? 960 : 1380} y={500 + s * 0.55 + 70} w={solo ? 1600 : 1040} h={50} z={60}>
        <Rise t={t} at={at[1]} dy={20}><div style={{font: `600 ${fit(line.replace(/[*~]/g, ""), 50, solo ? 1400 : 1040, SANS, 600)}px/1.2 ${SANS}`, color: DIM, textAlign: solo ? "center" : "left"}}><Rich text={line} t={t} at={at[1]} /></div></Rise>
      </At>
      <Sfx id="impact-medium-soft" at={0.15} vol={0.3} /><Sfx id="whoosh-fast-soft" at={0.02} vol={0.2} />
    </Room>
  );
};
export const Quote = ({text, by, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.5), words = text.split(" "), t0 = cues?.[0] ?? 0.5, len = Math.max(0.8, frames / FPS - t0 - 0.7), size = text.length > 120 ? 64 : text.length > 70 ? 80 : text.length > 34 ? 100 : 132;
  return (
    <Room cam={cam}>
      <At x={960} y={520} w={1440} h={600} z={30}>
        <div style={{position: "absolute", left: -40, top: -40, font: `400 300px/1 ${SERIF}`, color: GOLD, opacity: 0.85 * easeOut(t / 0.6)}}>“</div>
        <div style={{position: "absolute", left: 0, right: 0, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center"}}>
          <div style={{font: `400 ${size}px/1.25 ${SERIF}`, color: TEXT}}>{words.map((w, i) => { const a = t0 + (len * words.slice(0, i).join(" ").length) / text.length; return <span key={i} style={{opacity: lerp(0.22, 1, easeOut((t - a) / 0.3))}}>{w} </span>; })}</div>
          <Rise t={t} at={0.4} style={{marginTop: 44, font: `600 36px/1.2 ${SANS}`, letterSpacing: "0.08em", textTransform: "uppercase", color: DIM}}>{by}</Rise>
        </div>
      </At>
    </Room>
  );
};

// ---------- numbers ----------
export const Stat = ({kicker, value, prefix = "", suffix = "", decimals = 0, label, tone = "gold", frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.7), hit = cues?.[0] ?? Math.min(1, (frames / FPS) * 0.3), go = easeOut((t - hit + 0.6) / 1.1), full = `${prefix}${fmt(value, decimals)}${suffix}`;
  const shown = `${prefix}${fmt(go >= 1 ? value : value * go, decimals)}${suffix}`, size = fit(full, full.length < 5 ? 400 : 330, 1600, SANS, 850);
  return (
    <Room cam={cam} floor overlay={<Kicker text={kicker} t={t} style={{left: 150, top: 110}} />}>
      <At x={960} y={480} w={1800} h={size} z={20}><div style={{display: "flex", justifyContent: "center", opacity: easeOut((t - hit + 0.6) / 0.4)}}><Extrude text={shown} size={size} color={TONES[tone] || GOLD} depth={18} /></div></At>
      <At x={960} y={480 + size * 0.62 + 60} w={1600} h={70} z={50}><Rise t={t} at={hit + 0.5}><div style={{textAlign: "center", font: `600 ${fit(label, 62, 1500, SANS, 600)}px/1.2 ${SANS}`, color: DIM}}><Rich text={label} /></div></Rise></At>
      <Sfx id={/\$/.test(prefix) ? "money-register" : "data-number-land"} at={hit + 0.45} vol={0.22} /><Sfx id="whoosh-fast-soft" at={hit - 0.6} vol={0.12} />
    </Room>
  );
};
// columns standing on the floor: front, top and side faces
const Column = ({x, w, h, d = 120, color, label, value, t, at, base = 820}) => {
  const q = easeOut((t - at) / 0.9), H = Math.max(4, h * q);
  return (
    <div style={{position: "absolute", left: x, top: base - H, width: w, height: H, transformStyle: "preserve-3d"}}>
      <div style={{position: "absolute", inset: 0, background: `linear-gradient(180deg, ${shade(color, 1.08)}, ${shade(color, 0.78)})`}} />
      <div style={{position: "absolute", left: 0, top: 0, width: w, height: d, transformOrigin: "50% 0%", transform: "rotateX(90deg)", background: shade(color, 1.25)}} />
      <div style={{position: "absolute", right: 0, top: 0, width: d, height: H, transformOrigin: "100% 50%", transform: "rotateY(90deg)", background: shade(color, 0.55)}} />
      <div style={{position: "absolute", left: -60, width: w + 120, bottom: H + 26, textAlign: "center", font: `800 ${Math.min(76, w * 0.42)}px/1 ${SANS}`, color: TEXT, opacity: easeOut((t - at - 0.5) / 0.4), transform: "translateZ(30px)"}}>{value}</div>
    </div>
  );
};
export const Bars = ({title, items, prefix = "", suffix = "", decimals = 0, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.8), at = useCues(cues, items.length, frames, 0.4), N = items.length, max = Math.max(...items.map((i) => i.value)), w = Math.min(230, 1100 / N), gap = Math.min(360, (1500 - w * N) / Math.max(1, N - 1)), x0 = 960 - (N * w + (N - 1) * gap) / 2;
  return (
    <Room cam={{...cam, rx: cam.rx - 8, ry: cam.ry - 10}} floor overlay={<Kicker text={title} t={t} style={{left: 150, top: 110}} />}>
      {items.map((it, i) => <React.Fragment key={i}>
        <Column x={x0 + i * (w + gap)} w={w} h={Math.max(30, (it.value / max) * 520)} color={TONES[it.tone] || GOLD} value={`${prefix}${fmt(it.value * Math.min(1, easeOut((t - at[i]) / 0.9)), decimals)}${suffix}`} t={t} at={at[i]} />
        <div style={{position: "absolute", left: x0 + i * (w + gap) - gap / 2 + 10, width: w + gap - 20, top: 850, textAlign: "center", font: `600 ${Math.min(40, 1500 / N / 9)}px/1.2 ${SANS}`, color: DIM, opacity: easeOut((t - at[i]) / 0.5), transform: "translateZ(10px)"}}>{it.label}</div>
        <Sfx id="data-bar-grow" at={at[i]} vol={0.18} />
      </React.Fragment>)}
    </Room>
  );
};
export const Share = ({title, value, label, tone = "gold", frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 1), hit = cues?.[0] ?? (frames / FPS) * 0.3, q = easeOut((t - hit + 0.4) / 1.2), R = 250, C = 2 * Math.PI * R, c = TONES[tone] || GOLD;
  return (
    <Room cam={cam} floor overlay={<Kicker text={title} t={t} style={{left: 150, top: 110}} />}>
      <At x={620} y={560} w={640} h={640} ry={18} z={20}>
        <svg width={640} height={640}><circle cx={320} cy={320} r={R} fill="none" stroke="rgba(255,255,255,.1)" strokeWidth={64} /><circle cx={320} cy={320} r={R} fill="none" stroke={c} strokeWidth={64} strokeDasharray={`${C * (value / 100) * q} ${C}`} transform="rotate(-90 320 320)" style={{filter: `drop-shadow(0 0 18px ${c})`}} /></svg>
        <div style={{position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", font: `850 150px/1 ${SANS}`, color: TEXT, transform: "translateZ(40px)"}}>{fmt(value * q, value % 1 ? 1 : 0)}%</div>
      </At>
      <At x={1440} y={560} w={760} h={300} z={60}><Rise t={t} at={hit + 0.6}><div style={{font: `650 ${fit(label, 64, 1500, SANS, 650) > 50 ? 64 : 52}px/1.2 ${SANS}`, color: TEXT}}><Rich text={label} /></div></Rise></At>
      <Sfx id="data-number-land" at={hit + 0.6} vol={0.2} />
    </Room>
  );
};
export const Line = ({title, points, min = 0, max, decimals = 1, suffix = "", frames, n}) => {
  const t = useTime(), cam = useCam(n, frames, 0.8), L = 120, R = 1480, top = 40, bot = 560, x0 = points[0][0], x1 = points.at(-1)[0], X = (v) => L + ((v - x0) / (x1 - x0)) * (R - L), Y = (v) => bot - ((v - min) / (max - min)) * (bot - top);
  const d = points.map(([a, b], i) => `${i ? "L" : "M"}${X(a)} ${Y(b)}`).join(""), len = points.reduce((s, p, i) => (i ? s + Math.hypot(X(p[0]) - X(points[i - 1][0]), Y(p[1]) - Y(points[i - 1][1])) : 0), 0), p = easeInOut((t - 0.4) / Math.min(3.2, (frames / FPS) * 0.55));
  return (
    <Room cam={cam} floor overlay={<Kicker text={title} t={t} style={{left: 150, top: 110}} />}>
      <At x={960} y={590} w={1600} h={680} rx={8} z={0}>
        <div style={{position: "absolute", inset: 0, borderRadius: 18, background: "linear-gradient(180deg, rgba(255,255,255,.07), rgba(255,255,255,.02))", boxShadow: "0 0 0 1.5px rgba(255,255,255,.1), 0 40px 120px rgba(0,0,0,.5)"}} />
        <svg width={1600} height={680} style={{position: "absolute", overflow: "visible"}}>
          {[0, 0.5, 1].map((k) => <line key={k} x1={L} x2={R} y1={lerp(bot, top, k)} y2={lerp(bot, top, k)} stroke="rgba(255,255,255,.08)" strokeWidth={2} />)}
          <path d={d} fill="none" stroke={GOLD} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} style={{filter: "drop-shadow(0 0 12px rgba(233,180,76,.55))"}} />
          {points.map(([a, b], i) => { const show = p >= i / (points.length - 1) - 0.001, last = i === points.length - 1; return <g key={a} opacity={show ? 1 : 0}><circle cx={X(a)} cy={Y(b)} r={last ? 16 : 11} fill={last ? GOLD : TEXT} /><text x={X(a)} y={bot + 70} fontSize={38} fontFamily={SANS} fontWeight={600} fill={DIM} textAnchor="middle">{a}</text>{(last || i === 0) && <text x={X(a)} y={Y(b) - 34} fontSize={52} fontFamily={SANS} fontWeight={800} fill={TEXT} textAnchor="middle">{fmt(b, decimals)}{suffix}</text>}</g>; })}
        </svg>
      </At>
      <Sfx id="writing-pencil-draw" at={0.4} vol={0.1} />
    </Room>
  );
};

// ---------- order ----------
export const List = ({title, points, frames, n, cues}) => {
  const t = useTime(), cam = useCam(n, frames, 0.8), N = points.length, at = useCues(cues, N, frames, 0.4), row = Math.min(150, 700 / N), size = Math.min(54, row * 0.42), y0 = 600 - (N * row) / 2 + 40;
  return (
    <Room cam={{...cam, ry: cam.ry + 7}} floor overlay={<Kicker text={title} t={t} style={{left: 230, top: 120}} />}>
      {points.map((p, i) => (
        <At key={i} x={960} y={y0 + i * row + row / 2} w={1480} h={row - 22} z={-i * 6}>
          <Rise t={t} at={at[i]} dy={0} dz={-160} style={{position: "absolute", inset: 0}}>
            <div style={{position: "absolute", inset: 0, borderRadius: 16, background: "linear-gradient(90deg, rgba(255,255,255,.09), rgba(255,255,255,.03))", boxShadow: "0 0 0 1.5px rgba(255,255,255,.1), 0 24px 60px rgba(0,0,0,.4)"}} />
            <div style={{position: "absolute", left: 40, top: 0, bottom: 0, display: "flex", alignItems: "center", font: `850 ${size * 1.25}px/1 ${SANS}`, color: GOLD}}>{String(i + 1).padStart(2, "0")}</div>
            <div style={{position: "absolute", left: 40 + size * 2.4, right: 40, top: 0, bottom: 0, display: "flex", alignItems: "center", font: `650 ${size}px/1.15 ${SANS}`, color: TEXT}}><div><Rich text={p} t={t} at={at[i]} /></div></div>
          </Rise>
          <Sfx id="tone-step-1" at={at[i]} vol={0.12} />
        </At>
      ))}
    </Room>
  );
};
export const Timeline = ({title, events, frames, n, cues}) => {
  const t = useTime(), N = events.length, at = useCues(cues, N, frames, 0.35), gap = 600, x0 = 360, world = x0 * 2 + (N - 1) * gap;
  let cam = 0; at.forEach((a, i) => { const goal = (k) => Math.max(0, Math.min(world - 1920, x0 + k * gap - 1100)); cam += (goal(i) - (i ? goal(i - 1) : 0)) * easeInOut((t - a + 0.3) / 0.9); });
  const base = useCam(n, frames, 0.5);
  return (
    <Room cam={{...base, x: -cam, rx: base.rx - 6, ry: base.ry * 0.5}} floor overlay={<Kicker text={title} t={t} style={{left: 150, top: 110, maxWidth: 1500}} />}>
      <div style={{position: "absolute", left: 0, top: 640, width: world * easeOut(t / 0.8), height: 4, background: "linear-gradient(90deg, rgba(233,180,76,.2), rgba(233,180,76,.9))", borderRadius: 2}} />
      {events.map((e, i) => { const x = x0 + i * gap, q = easeOut((t - at[i]) / 0.7); return (
        <React.Fragment key={i}>
          <div style={{position: "absolute", left: x - 16, top: 626, width: 32, height: 32, borderRadius: 16, background: q > 0 ? GOLD : "rgba(255,255,255,.2)", boxShadow: q > 0 ? `0 0 ${30 * q}px rgba(233,180,76,.8)` : "none", transform: `scale(${0.5 + 0.5 * q})`}} />
          <At x={x} y={420} w={520} h={300} z={40 * q}>
            <div style={{opacity: q, transform: `translateY(${(1 - q) * 40}px)`, textAlign: "center"}}>
              <div style={{font: `400 110px/1 ${SERIF}`, color: GOLD}}>{e.year}</div>
              <div style={{marginTop: 22, font: `600 ${fit(e.text, 46, 1000, SANS, 600) > 40 ? 44 : 38}px/1.2 ${SANS}`, color: TEXT, textWrap: "balance"}}>{e.text}</div>
            </div>
          </At>
          <Sfx id="tone-step-1" at={at[i]} vol={0.12} />
        </React.Fragment>); })}
    </Room>
  );
};

export const CLEAN = {photo: Photo, card: Card, title: Title, chapter: Chapter, quote: Quote, stat: Stat, bars: Bars, share: Share, line: Line, list: List, timeline: Timeline};

export const CleanThumb = ({thumb = [], img, iw, ih, cut, cw, ch, blur}) => {
  const [w, h] = cut ? box(cw, ch, 1100, 1000) : [0, 0];
  return (
    <AbsoluteFill style={{background: BG}}>
      {img && <Img src={staticFile(img)} style={{position: "absolute", inset: 0, width: 1920, height: 1080, objectFit: "cover", filter: cut ? "blur(18px) brightness(.5)" : "brightness(.75) contrast(1.1)"}} />}
      {cut && <Img src={staticFile(cut)} style={{position: "absolute", right: 40, bottom: 0, width: w, height: h, filter: "drop-shadow(0 30px 50px rgba(0,0,0,.8))"}} />}
      <div style={{position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(10,11,15,.92) 0%, rgba(10,11,15,.7) 45%, rgba(10,11,15,0) 75%)"}} />
      <div style={{position: "absolute", left: 90, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10}}>
        <div style={{width: 120, height: 12, background: RED, marginBottom: 26}} />
        {thumb.map((l, i) => <div key={i} style={{font: `900 ${fit(l.replace(/[*~]/g, ""), 210, 1050, SANS, 900)}px/1.02 ${SANS}`, letterSpacing: "-0.035em", textTransform: "uppercase", color: i === 1 ? GOLD : TEXT, textShadow: "0 8px 30px rgba(0,0,0,.6)"}}>{l.replace(/[*~]/g, "")}</div>)}
      </div>
    </AbsoluteFill>
  );
};
