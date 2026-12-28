import React, {useEffect, useRef, useState} from "react";
import {flushSync} from "react-dom";
import {AbsoluteFill, Artifact, Composition, Freeze, Sequence, continueRender, delayRender, useCurrentFrame} from "remotion";
import "@fontsource/bowlby-one/400.css";
import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/ultra/400.css";
import "@fontsource/anton/400.css";
import "@fontsource/caprasimo/400.css";
import "@fontsource/titan-one/400.css";
import "@fontsource/abril-fatface/400.css";
import "@fontsource/londrina-solid/400.css";
import "@fontsource/luckiest-guy/400.css";
import "@fontsource/special-elite/400.css";
import "@fontsource-variable/shantell-sans/full.css";
import "@fontsource-variable/inter/index.css";
import "@fontsource/dm-serif-display/400.css";
import "@fontsource/libre-caslon-text/400.css";
import "@fontsource/libre-caslon-text/700.css";
import {FONTS, FPS, INK, Probe, Sfx, Strip, TYPE} from "./kit";
import {SCENES, Thumb} from "./scenes";
import {CLEAN, CLEAN_FONTS, CleanThumb, SANS} from "./clean";
import {Atlas} from "./atlas";
import {Three} from "./three/shots";
import {INK_VIEWS, INK_FONTS} from "./ink";
import {Shelf, SHELF_FONTS} from "./shelf";
import {CAT_VIEWS} from "./catalogue";
import "@fontsource/libre-caslon-text/400-italic.css";
const CLEAN_VIEWS = {...CLEAN, atlas: Atlas, three: Three, shelf: Shelf};

// texts are measured, so nothing is laid out before the fonts are there
const loaded = Promise.all([...FONTS, ...CLEAN_FONTS, ...INK_FONTS, ...SHELF_FONTS].map((f) => document.fonts.load(f)));
const WithFonts = ({children}) => {
  const [ok, setOk] = useState(false), [wait] = useState(() => delayRender("fonts"));
  useEffect(() => { loaded.then(() => setOk(true)); }, []);
  useEffect(() => { if (ok) continueRender(wait); }, [ok]);
  return ok ? children : null;
};

// How a page arrives: cut (most of the time), or pushed in like a sheet of paper
const OVER = 8, even = (s) => 2 * Math.round((s * FPS) / 2);
const Enter = ({how, children}) => {
  const f = useCurrentFrame(), q = Math.min(1, (f - (f % 2)) / OVER), p = 1 - (1 - q) ** 3;
  if (how === "cut" || p >= 1) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (how === "fade") { const q = Math.min(1, f / OVER), e = q * q * (3 - 2 * q); return <AbsoluteFill style={{opacity: e, transform: `scale(${1.04 - 0.04 * e})`}}>{children}</AbsoluteFill>; }
  const [x, y, a] = {left: [-1, 0, -5], right: [1, 0, 5], up: [0, 1, 4]}[how];
  return <AbsoluteFill style={{transform: `translate(${x * (1 - p) * 2050}px, ${y * (1 - p) * 1200}px) rotate(${a * (1 - p)}deg)`, boxShadow: "0 0 60px 30px rgba(20,19,28,.45)", outline: "14px solid #FBFAF6"}}>{children}</AbsoluteFill>;
};
const Film = ({scenes}) => (
  <AbsoluteFill style={{background: INK}}>
    {scenes.map((s, i) => {
      const View = (s.inked && INK_VIEWS[s.type]) || (s.cat && CAT_VIEWS[s.type]) || (s.clean ? CLEAN_VIEWS : SCENES)[s.type], next = scenes[i + 1], from = even(s.start), frames = even(next ? next.start : s.start + s.dur) - from;
      if (!View) throw new Error(`Unknown scene type: ${s.type}`);
      return (
        <Sequence key={i} from={from} durationInFrames={frames + (next && (next.enter || "cut") !== "cut" ? OVER : 0)}>
          <Enter how={s.enter || "cut"}><View {...s} n={i} frames={frames} />
            {s.source && s.clean && <div style={{position: "absolute", right: 120, bottom: 46, font: `500 22px/1 ${SANS}`, letterSpacing: "0.02em", color: s.inkdark ? "rgba(28,26,23,.55)" : "rgba(243,239,230,.55)"}}>Source: {s.source}</div>}
            {s.source && !s.clean && <Strip text={s.source} font={TYPE} size={25} rot={-0.5} seed={i + 9} at={0} style={{left: 118, bottom: 62}} shadow={4} pad="7px 16px 5px" wave={false} />}</Enter>
          {s.enter && s.enter !== "cut" && s.enter !== "fade" && <Sfx id="whoosh-fast-soft" at={0.1} vol={0.3} />}
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
const length = (scenes) => (scenes.length ? even(scenes.at(-1).start + scenes.at(-1).dur) : 2);

// The film, or only the frames listed in pick
const Episode = ({scenes, pick}) => { const f = useCurrentFrame(); return <WithFonts>{pick ? <Freeze frame={pick[f]}><Film scenes={scenes} /></Freeze> : <Film scenes={scenes} />}</WithFonts>; };

// Runs through all frames without taking pictures and notes which ones look the same, so that each picture is rendered once
const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const Compare = ({scenes, from, to}) => {
  const step = scenes[0]?.clean ? 1 : 2;
  const [f, setF] = useState(from), [done, setDone] = useState(null), box = useRef(null), notes = useRef(new Map()), [wait] = useState(() => delayRender("comparing frames", {timeoutInMilliseconds: 280000}));
  useEffect(() => { setTimeout(() => { const looks = []; for (let k = from; k < to; k += step) { flushSync(() => setF(k)); looks.push(hash(box.current.innerHTML)); } setDone({looks, notes: [...notes.current.values()]}); continueRender(wait); }, 0); }, []);
  if (done) return <Artifact filename="looks.json" content={JSON.stringify(done)} />;
  const log = (kind, start, at, data) => { const k = `${kind}|${start}|${at.toFixed(3)}|${data.id}`; if (!notes.current.has(k)) notes.current.set(k, {kind, start, at, ...data}); };
  return <div ref={box}><Probe.Provider value={{frame: f, log}}><Freeze frame={f}><Film scenes={scenes} /></Freeze></Probe.Provider></div>;
};

const ThumbPage = (p) => <WithFonts>{p.clean ? <CleanThumb {...p} /> : <Thumb {...p} />}</WithFonts>, ComparePage = (p) => <WithFonts><Compare {...p} /></WithFonts>;
const Page = {width: 1920, height: 1080, fps: FPS, durationInFrames: 1}, whole = ({props}) => ({durationInFrames: length(props.scenes)});
export const Root = () => (
  <>
    <Composition id="Thumb" component={ThumbPage} {...Page} defaultProps={{thumb: []}} />
    <Composition id="Compare" component={ComparePage} {...Page} defaultProps={{scenes: [], from: 0, to: 0}} calculateMetadata={whole} />
    <Composition id="Episode" component={Episode} {...Page} defaultProps={{scenes: []}} calculateMetadata={whole} />
  </>
);
