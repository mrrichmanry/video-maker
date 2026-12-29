// The catalogue look for whole episodes: everything sits on a soft coloured ground (cream, sage, sky, blush, sand,
// and now and then a dark slate), the ground melts from one colour to the next, words are an italic serif with small
// caps, photos are framed prints. Nothing cuts hard: each scene lets its things go just before the next one arrives.
import React from "react";
import {AbsoluteFill, FPS, Img, Sfx, fmt, rnd, staticFile, useCues, useCurrentFrame, wide} from "./kit";
import {Shelf} from "./shelf";
import {Ground, toneOf} from "./ground";
export {CAT_TONES} from "./ground";

const SERIF = '"Libre Caslon Text"', SANS = '"Inter Variable"';
export const NOLIG = {fontFeatureSettings: '"liga" 0, "clig" 0, "dlig" 0, "hlig" 0, "calt" 0', fontVariantLigatures: "none"};
export const GOLDTAG = "#A8843A";
const clamp = (x) => Math.max(0, Math.min(1, x));
const out = (x) => 1 - (1 - clamp(x)) ** 3;
const ease = (x) => { const k = clamp(x); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
const lerp = (a, b, p) => a + (b - a) * p;
const useT = () => useCurrentFrame() / FPS;
const fitTo = (text, max, box, font = SERIF, weight = 400) => Math.min(max, box / Math.max(0.1, wide(text.replace(/[*~|]/g, ""), font, weight)));

// *word* in the accent colour, the rest plain
const Acc = ({text, c}) => text.replace(/[|~]/g, "").split(/(\*[^*]+\*)/).filter(Boolean).map((p, i) => p[0] === "*" ? <span key={i} style={{color: c.accent}}>{p.slice(1, -1)}</span> : <span key={i}>{p}</span>);

// the things of a scene: they leave just before the scene ends, unless the next scene picks them up
const Leave = ({frames, keep, children}) => {
  const t = useT(), end = frames / FPS, q = keep ? 1 : 1 - out((t - (end - 0.32)) / 0.3);
  return <AbsoluteFill style={{opacity: q, transform: `translateY(${(1 - q) * -10}px)`}}>{children}</AbsoluteFill>;
};
const Rise = ({t, at = 0, dur = 0.7, dy = 22, style, children}) => { const q = out((t - at) / dur); return <div style={{opacity: q, transform: `translateY(${(1 - q) * dy}px)`, ...style}}>{children}</div>; };
const Small = ({text, c, size = 24, style}) => <div style={{font: `600 ${size}px/1.2 ${SANS}`, letterSpacing: "0.28em", textTransform: "uppercase", color: c.soft, ...style}}>{text}</div>;
const Rule = ({w, c, style}) => <div style={{width: w, height: 2, background: c.accent, opacity: 0.8, ...style}} />;
const Page = ({tone, was, frames, keep, children}) => <Ground tone={tone} was={was}><Leave frames={frames} keep={keep}><AbsoluteFill className="nolig">{children}</AbsoluteFill></Leave></Ground>;

export const CatTitle = ({text, line, tone, was, frames}) => {
  const t = useT(), c = toneOf(tone), s = Math.min(132, fitTo(text, 132, 2600)), q = out((t - 0.25) / 1.1);
  return (
    <Page tone={tone} was={was} frames={frames}>
      <div style={{position: "absolute", left: 160, right: 160, top: 0, bottom: 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center"}}>
        <div style={{font: `italic 400 ${s}px/1.12 ${SERIF}`, color: c.ink, opacity: q, transform: `translateY(${(1 - q) * 24}px)`, textWrap: "balance", letterSpacing: "-0.01em"}}><Acc text={text} c={c} /></div>
        <div style={{display: "flex", alignItems: "center", gap: 26, marginTop: 44}}>
          <Rule w={150 * out((t - 0.7) / 0.9)} c={c} />{line && <Small text={line} c={c} size={26} style={{opacity: out((t - 0.9) / 0.6)}} />}<Rule w={150 * out((t - 0.7) / 0.9)} c={c} />
        </div>
      </div>
      <Sfx id="foley-paper-slide" at={0.1} vol={0.12} />
    </Page>
  );
};
export const CatChapter = ({number, title, line, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), at = useCues(cues, 2, frames, 0.35), s = fitTo(title, 140, 1500);
  return (
    <Page tone={tone} was={was} frames={frames}>
      <div style={{position: "absolute", left: 160, right: 160, top: 0, bottom: 30, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center"}}>
        {number != null && <Rise t={t} at={0.1}><Small text={`Chapter ${String(number).padStart(2, "0")}`} c={c} size={26} /></Rise>}
        <Rule w={90 * out((t - 0.2) / 0.8)} c={c} style={{margin: "34px 0 40px"}} />
        <Rise t={t} at={at[0]} dur={0.9} dy={26}><div style={{font: `italic 400 ${s}px/1.1 ${SERIF}`, color: c.ink, whiteSpace: "nowrap"}}>{title}</div></Rise>
        <Rise t={t} at={at[1]} dy={16} style={{marginTop: 40}}><div style={{font: `500 ${fitTo(line, 44, 1400, SANS, 500)}px/1.3 ${SANS}`, color: c.soft}}><Acc text={line} c={c} /></div></Rise>
      </div>
      <Sfx id="foley-paper-slide" at={0.05} vol={0.14} /><Sfx id="tone-step-1" at={at[0]} vol={0.08} />
    </Page>
  );
};
export const CatCard = ({lines, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), at = useCues(cues, lines.length, frames, 0.12), S = lines.map((l) => fitTo(l, 112, 1560));
  return (
    <Page tone={tone} was={was} frames={frames}>
      <div style={{position: "absolute", left: 160, right: 160, top: 0, bottom: 30, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 18, textAlign: "center"}}>
        {lines.map((l, i) => <Rise key={i} t={t} at={at[i]} dur={0.8} dy={22}><div style={{font: `italic 400 ${S[i]}px/1.2 ${SERIF}`, color: i ? c.ink : c.ink, letterSpacing: "-0.01em"}}><Acc text={l} c={c} /></div></Rise>)}
      </div>
      {lines.map((l, i) => <Sfx key={i} id="tone-step-1" at={at[i]} vol={0.07} />)}
    </Page>
  );
};
// tabular digits keep a count-up from wobbling, but give the point and comma a full digit's width ("6. 6", "2, 448") and let an italic % lean into the digit before it
const Num = ({s}) => <>{[...s].map((ch, i) => ch === "." || ch === "," ? <span key={i} style={{display: "inline-block", width: "0.3em", textAlign: "center"}}>{ch}</span> : ch === "%" ? <span key={i} style={{marginLeft: "0.08em"}}>%</span> : ch)}</>;
export const CatStat = ({kicker, value, prefix = "", suffix = "", decimals = 0, label, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), hit = cues?.[0] ?? Math.min(1, (frames / FPS) * 0.3), go = ease((t - hit + 0.7) / 1.3), full = `${prefix}${fmt(value, decimals)}${suffix}`;
  const shown = `${prefix}${fmt(go >= 1 ? value : value * go, decimals)}${suffix}`, s = fitTo(full, full.length < 5 ? 330 : 270, 1500, SERIF, 400);
  return (
    <Page tone={tone} was={was} frames={frames}>
      <div style={{position: "absolute", left: 120, right: 120, top: 0, bottom: 40, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center"}}>
        <Rise t={t} at={0.1}><Small text={kicker} c={c} size={26} /></Rise>
        <div style={{marginTop: 30, font: `italic 400 ${s}px/1 ${SERIF}`, color: c.ink, opacity: out((t - hit + 0.7) / 0.5), fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em"}}><Num s={shown} /></div>
        <Rise t={t} at={hit + 0.4} style={{marginTop: 36}}><div style={{display: "inline-block", padding: "14px 34px 15px", borderRadius: 999, background: c.pill, color: c.dark ? c.bg : "#FBF8F2", font: `600 ${fitTo(label, 40, 1300, SANS, 600)}px/1.1 ${SANS}`}}>{label.replace(/[*~|]/g, "")}</div></Rise>
      </div>
      <Sfx id="tone-step-1" at={hit + 0.4} vol={0.1} />
    </Page>
  );
};
export const CatQuote = ({text, by, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), words = text.split(" "), t0 = cues?.[0] ?? 0.5, len = Math.max(0.8, frames / FPS - t0 - 0.7), size = text.length > 120 ? 62 : text.length > 70 ? 76 : text.length > 34 ? 94 : 120;
  return (
    <Page tone={tone} was={was} frames={frames}>
      <div style={{position: "absolute", left: 250, right: 250, top: 0, bottom: 40, display: "flex", flexDirection: "column", justifyContent: "center"}}>
        <div style={{font: `italic 400 220px/0.6 ${SERIF}`, color: c.accent, opacity: 0.8 * out(t / 0.7), marginBottom: 20}}>“</div>
        <div style={{font: `italic 400 ${size}px/1.3 ${SERIF}`, color: c.ink}}>{words.map((w, i) => { const a = t0 + (len * words.slice(0, i).join(" ").length) / text.length; return <span key={i} style={{opacity: lerp(0.2, 1, out((t - a) / 0.35))}}>{w} </span>; })}</div>
        <Rise t={t} at={0.5} style={{marginTop: 46}}><Small text={by} c={c} size={26} /></Rise>
      </div>
    </Page>
  );
};
// a framed print; when the scene before was a print too, the old one slides away left as this one comes in from the right
export const CatPhoto = ({img, iw, ih, caption, tone, was, frames, n, keep, after}) => {
  const t = useT(), c = toneOf(tone), r = rnd(n * 3.1 + 1), rot = (r() - 0.5) * 3, k = Math.min(1400 / iw, 720 / ih), w = iw * k, h = ih * k, p = after ? ease(t / 1.0) : out((t - 0.05) / 0.9);
  const push = lerp(1.0, 1.06, clamp(t / Math.max(1, frames / FPS))), dx = (r() - 0.5) * 40 * clamp(t / Math.max(1, frames / FPS));
  const Print = ({src, ww, hh, x, y, o, a}) => (
    <div style={{position: "absolute", left: x - ww / 2 - 16, top: y - hh / 2 - 16, width: ww + 32, height: hh + 32, background: "#FBFAF7", opacity: o, transform: `rotate(${a}deg)`, boxShadow: c.dark ? "0 30px 60px rgba(0,0,0,.5)" : "0 26px 50px rgba(40,32,20,.22), 0 4px 10px rgba(40,32,20,.12)"}}>
      <div style={{position: "absolute", left: 16, top: 16, width: ww, height: hh, overflow: "hidden"}}><Img src={staticFile(src)} style={{width: ww, height: hh, objectFit: "cover", transform: `scale(${push}) translateX(${dx}px)`}} /></div>
    </div>
  );
  const y = caption ? 500 : 540;
  return (
    <Page tone={tone} was={was} frames={frames} keep={keep}>
      {after && (() => { const k2 = Math.min(1400 / after.iw, 720 / after.ih); return <Print src={after.img} ww={after.iw * k2} hh={after.ih * k2} x={lerp(960, -700, p)} y={after.caption ? 500 : 540} o={1 - p * 0.6} a={(rnd(after.n * 3.1 + 1)() - 0.5) * 3} />; })()}
      <Print src={img} ww={w} hh={h} x={after ? lerp(2600, 960, p) : 960} y={y + (after ? 0 : (1 - p) * 30)} o={after ? 1 : p} a={rot} />
      {caption && <Rise t={t} at={after ? 0.8 : 0.6} style={{position: "absolute", left: 200, right: 200, top: y + h / 2 + 52, textAlign: "center"}}><div style={{font: `italic 400 ${fitTo(caption, 46, 1400)}px/1.2 ${SERIF}`, color: c.ink}}><Acc text={caption} c={c} /></div></Rise>}
      <Sfx id="foley-paper-slide" at={0.05} vol={0.1} />
    </Page>
  );
};
export const CatList = ({title, points, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), N = points.length, at = useCues(cues, N, frames, 0.4), row = Math.min(132, 640 / N), size = Math.min(50, row * 0.42), y0 = 600 - (N * row) / 2 + 30;
  return (
    <Page tone={tone} was={was} frames={frames}>
      <Rise t={t} at={0.05} style={{position: "absolute", left: 0, right: 0, top: 110, textAlign: "center"}}><div style={{font: `italic 400 ${fitTo(title, 76, 1500)}px/1.15 ${SERIF}`, color: c.ink}}>{title}</div></Rise>
      {points.map((p, i) => (
        <Rise key={i} t={t} at={at[i]} dy={18} style={{position: "absolute", left: 510, right: 410, top: y0 + i * row, height: row, display: "flex", alignItems: "center", borderTop: i ? `1.5px solid ${c.dark ? "rgba(255,255,255,.12)" : "rgba(40,32,20,.12)"}` : "none"}}>
          <div style={{width: size * 2.4, font: `italic 400 ${size * 1.3}px/1 ${SERIF}`, color: c.accent}}>{String(i + 1).padStart(2, "0")}</div>
          <div style={{flex: 1, font: `500 ${size}px/1.2 ${SANS}`, color: c.ink}}><Acc text={p} c={c} /></div>
          <Sfx id="tone-step-1" at={at[i]} vol={0.07} />
        </Rise>
      ))}
    </Page>
  );
};
export const CatTimeline = ({title, events, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), N = events.length, at = useCues(cues, N, frames, 0.35), gap = 560, x0 = Math.max(380, 960 - ((N - 1) * gap) / 2), world = x0 * 2 + (N - 1) * gap;
  let cam = 0; at.forEach((a, i) => { const goal = (k) => Math.max(0, Math.min(world - 1920, x0 + k * gap - 1100)); cam += (goal(i) - (i ? goal(i - 1) : 0)) * ease((t - a + 0.3) / 1.0); });
  return (
    <Page tone={tone} was={was} frames={frames}>
      <Rise t={t} at={0.05} style={{position: "absolute", left: 0, right: 0, top: 110, textAlign: "center"}}><div style={{font: `italic 400 ${fitTo(title, 76, 1500)}px/1.15 ${SERIF}`, color: c.ink}}>{title}</div></Rise>
      <div style={{position: "absolute", left: -cam, top: 0, width: world, height: 1080}}>
        <div style={{position: "absolute", left: 0, top: 620, width: world * out(t / 1.0), height: 2, background: c.soft, opacity: 0.5}} />
        {events.map((e, i) => { const x = x0 + i * gap, q = out((t - at[i]) / 0.7); return (
          <React.Fragment key={i}>
            <div style={{position: "absolute", left: x - 11, top: 610, width: 22, height: 22, borderRadius: 11, background: q > 0 ? c.accent : c.soft, opacity: lerp(0.4, 1, q), transform: `scale(${0.6 + 0.4 * q})`}} />
            <div style={{position: "absolute", left: x - 250, width: 500, top: 380, textAlign: "center", opacity: q, transform: `translateY(${(1 - q) * 24}px)`}}>
              <div style={{font: `italic 400 104px/1 ${SERIF}`, color: c.ink}}>{e.year}</div>
            </div>
            <div style={{position: "absolute", left: x - 250, width: 500, top: 672, textAlign: "center", opacity: q, font: `500 38px/1.25 ${SANS}`, color: c.ink, textWrap: "balance"}}>{e.text}</div>
            <Sfx id="tone-step-1" at={at[i]} vol={0.07} />
          </React.Fragment>); })}
      </div>
    </Page>
  );
};
export const CatBars = ({title, items, prefix = "", suffix = "", decimals = 0, tone, was, frames, cues}) => {
  const t = useT(), c = toneOf(tone), N = items.length, at = useCues(cues, N, frames, 0.4), max = Math.max(...items.map((i) => i.value)), row = Math.min(140, 600 / N), y0 = 600 - (N * row) / 2 + 30;
  return (
    <Page tone={tone} was={was} frames={frames}>
      <Rise t={t} at={0.05} style={{position: "absolute", left: 0, right: 0, top: 110, textAlign: "center"}}><div style={{font: `italic 400 ${fitTo(title, 76, 1500)}px/1.15 ${SERIF}`, color: c.ink}}>{title}</div></Rise>
      {items.map((it, i) => { const q = ease((t - at[i]) / 1.1), W = 880 * (it.value / max); return (
        <div key={i} style={{position: "absolute", left: 260, right: 200, top: y0 + i * row, height: row, display: "flex", alignItems: "center", opacity: out((t - at[i]) / 0.4)}}>
          <div style={{width: 460, paddingRight: 30, textAlign: "right", font: `600 ${Math.min(32, fitTo(it.label, 32, 430, SANS, 600))}px/1.15 ${SANS}`, letterSpacing: "0.04em", color: c.soft}}>{it.label}</div>
          <div style={{width: Math.max(10, W * q), height: row * 0.42, borderRadius: 999, background: i === N - 1 || it.tone === "red" || it.tone === "gold" ? (it.tone === "gold" ? GOLDTAG : c.accent) : c.pill, opacity: 0.92}} />
          <div style={{marginLeft: 26, font: `italic 400 ${Math.min(64, row * 0.5)}px/1 ${SERIF}`, color: c.ink}}>{prefix}{fmt(it.value * q, decimals)}{suffix}</div>
          <Sfx id="tone-step-1" at={at[i]} vol={0.07} />
        </div>); })}
    </Page>
  );
};
const CatShelf = (p) => <Shelf {...p} />;
export const CAT_VIEWS = {title: CatTitle, chapter: CatChapter, card: CatCard, stat: CatStat, quote: CatQuote, photo: CatPhoto, list: CatList, timeline: CatTimeline, bars: CatBars, shelf: CatShelf};
export const CAT_TYPES = Object.keys(CAT_VIEWS);
