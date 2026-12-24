// Animated maps for the clean look: a relief model of the map lying on a table, seen by a camera that glides
// and zooms between views. Territory spreads, arrows draw themselves, toy soldiers and ships march along routes,
// battles flash. Geography: Natural Earth (public domain) through world-atlas and us-atlas, rivers and lakes in ./geo.
import React, {useMemo} from "react";
import {geoBounds, geoGraticule, geoMercator, geoPath} from "d3-geo";
import {feature, mesh} from "topojson-client";
import us from "us-atlas/states-10m.json";
import world from "world-atlas/countries-50m.json";
import riversRaw from "./geo/rivers.json";
import lakesRaw from "./geo/lakes.json";
import {FPS, Sfx, useCues} from "./kit";
import {GOLD, Kicker, RED, Room, SANS, SERIF, TEXT, TONES, clamp, easeInOut, easeOut, lerp, shade, useTime} from "./clean";

const TILT = 30, OX = 340, OY = 360, PW = 2600, PH = 1800; // the plane is larger than the frame, so its far edge never shows
const COLORS = {...TONES, blue: "#5B86E5", gray: "#B9B2A6", green: "#5FA772", white: "#EDEAE2"};
const col = (t) => COLORS[t] || t || GOLD;
const withBounds = (fs) => fs.map((f) => { const b = geoBounds(f); return {f, name: f.properties.name, b, wide: b[0][0] > b[1][0]}; });
const COUNTRIES = withBounds(feature(world, world.objects.countries).features);
const STATES = withBounds(feature(us, us.objects.states).features);
const RIVERS = withBounds(riversRaw.features), LAKES = withBounds(lakesRaw.features);
const near = (x, [w, s, e, n]) => x.wide || !(x.b[1][0] < w || x.b[0][0] > e || x.b[1][1] < s || x.b[0][1] > n);
export const REGIONS = {us: new Set(STATES.map((x) => x.name)), world: new Set(COUNTRIES.map((x) => x.name))};

// ---------- geometry ----------
const smooth = (pts, k = 10) => { // Catmull-Rom through the points, so routes curve like a hand would draw them
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * t3))); }
  }
  out.push(pts[pts.length - 1]); return out;
};
const lengths = (pts) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L; };
const cut = (pts, L, q) => { // the first q of a route, and where its tip points
  const want = L[L.length - 1] * clamp(q), out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    if (L[i] >= want) { const a = (want - L[i - 1]) / Math.max(1e-9, L[i] - L[i - 1]), p = [lerp(pts[i - 1][0], pts[i][0], a), lerp(pts[i - 1][1], pts[i][1], a)]; out.push(p); return {pts: out, tip: p, dir: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0])}; }
    out.push(pts[i]);
  }
  const n = pts.length; return {pts: out, tip: pts[n - 1], dir: Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0])};
};
const poly = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
const ribbon = (pts, w0, w1) => { // a tapered band along a route
  const L = lengths(pts), T = L[L.length - 1] || 1, left = [], right = [];
  pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, w = lerp(w0, w1, L[i] / T) / 2; left.push([p[0] + Math.cos(d) * w, p[1] + Math.sin(d) * w]); right.push([p[0] - Math.cos(d) * w, p[1] - Math.sin(d) * w]); });
  return poly([...left, ...right.reverse()]) + "Z";
};

// ---------- figures that stand up on the map ----------
const Soldier = ({tone, h = 74, step = 0}) => { const c = col(tone), d = shade(c.startsWith("#") ? c : "#888888", 0.55), sw = Math.sin(step) * 4;
  return <svg width={h * 0.5} height={h} viewBox="0 0 40 80" style={{overflow: "visible", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.5))"}}>
    <rect x={14 - sw / 2} y={54} width={5} height={24} rx={2} fill={d} /><rect x={21 + sw / 2} y={54} width={5} height={24} rx={2} fill={d} />
    <rect x={11} y={26} width={18} height={30} rx={4} fill={c} /><rect x={11} y={46} width={18} height={4} fill="#EDEAE2" />
    <line x1={8} y1={58} x2={31} y2={8} stroke="#3A2A1C" strokeWidth={3} strokeLinecap="round" /><line x1={30} y1={10} x2={33} y2={2} stroke="#C9CED6" strokeWidth={2} />
    <circle cx={20} cy={19} r={7} fill="#E6C49C" /><rect x={12} y={4} width={16} height={11} rx={2} fill={d} /><rect x={10} y={13} width={20} height={3} rx={1} fill={d} />
  </svg>; };
const Ship = ({tone, h = 60}) => { const c = col(tone);
  return <svg width={h * 1.5} height={h} viewBox="0 0 90 60" style={{overflow: "visible", filter: "drop-shadow(0 5px 6px rgba(0,0,0,.5))"}}>
    <path d="M4 40 L86 40 L76 56 L14 56 Z" fill="#2B2F38" /><rect x={18} y={30} width={50} height={10} fill="#4A505C" />
    <rect x={38} y={12} width={8} height={19} fill="#6B6255" /><line x1={60} y1={30} x2={60} y2={4} stroke="#2B2F38" strokeWidth={2} /><path d="M60 5 L76 10 L60 15 Z" fill={c} />
    <circle cx={30} cy={8} r={5} fill="rgba(220,220,220,.35)" /><circle cx={36} cy={3} r={4} fill="rgba(220,220,220,.25)" />
  </svg>; };
const Cannon = ({tone, h = 46}) => { const c = col(tone);
  return <svg width={h * 1.6} height={h} viewBox="0 0 80 50" style={{overflow: "visible", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.5))"}}>
    <rect x={10} y={14} width={52} height={12} rx={6} fill="#30343C" transform="rotate(-14 36 20)" /><circle cx={30} cy={34} r={13} fill="none" stroke="#6B5236" strokeWidth={5} /><circle cx={30} cy={34} r={3} fill={c} />
  </svg>; };
const Figure = ({kind, tone, step}) => kind === "ship" ? <Ship tone={tone} /> : kind === "cannon" ? <Cannon tone={tone} /> : <Soldier tone={tone} step={step} />;
// a billboard: placed on the plane, turned back up to face the camera
const Stand = ({x, y, children, scale = 1, o = 1}) => (
  <div style={{position: "absolute", left: x + OX, top: y + OY, width: 0, height: 0, transformStyle: "preserve-3d", opacity: o}}>
    <div style={{position: "absolute", left: 0, bottom: 0, transformOrigin: "50% 100%", transform: `translateX(-50%) rotateX(${-TILT}deg) scale(${scale})`, display: "flex", flexDirection: "column", alignItems: "center"}}>{children}</div>
  </div>
);
const Tag = ({text, sub, tone}) => (
  <div style={{marginBottom: 10, padding: "10px 20px 11px", background: "rgba(12,14,19,.86)", borderLeft: `6px solid ${col(tone)}`, borderRadius: 6, boxShadow: "0 10px 30px rgba(0,0,0,.5)", whiteSpace: "nowrap", textAlign: "left"}}>
    <div style={{font: `750 40px/1.05 ${SANS}`, color: TEXT, letterSpacing: "-0.01em"}}>{text}</div>
    {sub && <div style={{font: `600 26px/1.2 ${SANS}`, color: "rgba(243,239,230,.7)", marginTop: 4, letterSpacing: "0.08em", textTransform: "uppercase"}}>{sub}</div>}
  </div>
);

// ---------- the scene ----------
// view: [west, south, east, north] at the start. steps appear one by one at the | marks of the narration:
// {view} moves the camera, {fill: [names], tone, from: [lon, lat]} colours states or countries (spreading from a point),
// {area: [[lon, lat]...], tone} colours a drawn territory, {arrow: [[lon, lat]...], tone} draws an advance,
// {line: [[lon, lat]...], tone, dash} a front or a route, {unit: [[lon, lat]...], kind, tone, count} moves figures,
// {battle: [lon, lat], label, sub}, {pin: [lon, lat], label}, {text: [lon, lat], label}, {date}. held: the same things, already there.
export const Atlas = ({title, base = "us", view, extent, held = [], steps = [], date, legend = [], rivers = [], frames, n, cues}) => {
  const t = useTime(), dur = frames / FPS, at = useCues(cues, Math.max(1, steps.length), frames, 0.35);
  const geo = useMemo(() => {
    const views = [view, ...steps.filter((s) => s.view).map((s) => s.view)], ext = extent || [Math.min(...views.map((v) => v[0])), Math.min(...views.map((v) => v[1])), Math.max(...views.map((v) => v[2])), Math.max(...views.map((v) => v[3]))];
    const [w, s, e, nn] = ext, pad = [w - 25, s - 18, e + 25, nn + 18];
    const proj = geoMercator().fitExtent([[0, 0], [1920, 1080]], {type: "MultiPoint", coordinates: [[w, s], [e, s], [e, nn], [w, nn]]}), path = geoPath(proj), P = (q) => proj(q);
    const rect = (v) => { const a = P([v[0], v[3]]), b = P([v[2], v[1]]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min((1920 * 0.72) / Math.max(1, b[0] - a[0]), (1080 * 0.66) / Math.max(1, b[1] - a[1]))]; };
    const lands = COUNTRIES.filter((x) => near(x, pad)).map((x) => ({name: x.name, d: path(x.f)})).filter((x) => x.d);
    const states = base === "us" ? STATES.filter((x) => near(x, pad)).map((x) => ({name: x.name, d: path(x.f)})).filter((x) => x.d) : [];
    const names = (base === "us" ? STATES : COUNTRIES).filter((x) => near(x, pad)).map((x) => { const b = path.bounds(x.f); return {name: x.name, c: path.centroid(x.f), w: b[1][0] - b[0][0]}; }).filter((x) => isFinite(x.c[0]) && x.w > 0);
    const byName = Object.fromEntries((base === "us" ? [...COUNTRIES, ...STATES] : [...STATES, ...COUNTRIES]).map((x) => [x.name, x.f])); // the base wins a shared name, like Georgia
    const border = base === "us" ? path(mesh(us, us.objects.states, (a, b) => a !== b)) : path(mesh(world, world.objects.countries, (a, b) => a !== b));
    const water = RIVERS.filter((x) => near(x, pad)).map((x) => ({name: x.name, d: path(x.f), hot: rivers.includes(x.name)})).filter((x) => x.d);
    const lakes = LAKES.filter((x) => near(x, pad)).map((x) => path(x.f)).filter(Boolean);
    const grid = path(geoGraticule().step([5, 5]).extent([[pad[0], Math.max(-80, pad[1])], [pad[2], Math.min(80, pad[3])]])());
    const region = (names, from) => { const fs = names.map((k) => byName[k]).filter(Boolean), d = fs.map((f) => path(f)).join(""), bs = fs.map((f) => path.bounds(f)), o = from ? P(from) : null;
      const R = o ? Math.max(...bs.flatMap((b) => [b[0], [b[0][0], b[1][1]], [b[1][0], b[0][1]], b[1]].map((c) => Math.hypot(c[0] - o[0], c[1] - o[1])))) * 1.05 : 0; return {d, o, R}; };
    const route = (pts) => { const q = smooth(pts.map(P)); return {pts: q, L: lengths(q)}; };
    const prep = (s) => ({...s, ...(s.fill ? {reg: region(s.fill, s.from)} : {}), ...(s.area ? {reg: {d: poly(s.area.map(P)) + "Z"}} : {}),
      ...(s.arrow ? {r: route(s.arrow)} : {}), ...(s.line ? {r: route(s.line)} : {}), ...(s.unit ? {r: route(s.unit.length > 1 ? s.unit : [s.unit[0], s.unit[0]])} : {}),
      ...(s.view ? {cam: rect(s.view)} : {}), ...(s.battle ? {xy: P(s.battle)} : {}), ...(s.pin ? {xy: P(s.pin)} : {}), ...(s.text ? {xy: P(s.text)} : {})});
    const kept = (Array.isArray(held) ? held : []).map(prep);
    return {names, lands, states, border, water, lakes, grid, start: rect(view), kept, steps: steps.map(prep)};
  }, [n]);

  // the camera: where it looks, how close, eased from view to view, with a slow push all the way through
  let [cx, cy, k] = geo.start;
  geo.steps.forEach((s, i) => { if (s.cam && t > at[i]) { const p = easeInOut((t - at[i]) / 1.7); cx = lerp(cx, s.cam[0], p); cy = lerp(cy, s.cam[1], p); k = Math.exp(lerp(Math.log(k), Math.log(s.cam[2]), p)); } });
  k *= 1 + 0.045 * easeInOut(t / dur);
  const S = ([x, y]) => [(x - cx) * k + 960, (y - cy) * k + 560], ty = (pts) => pts.map(S);
  const swing = lerp(-2.2, 2.2, easeInOut(t / dur)) * (n % 2 ? 1 : -1);
  const G = `translate(${960 - cx * k} ${560 - cy * k}) scale(${k})`;
  const items = [...geo.kept.map((s) => ({s, at: -9})), ...geo.steps.map((s, i) => ({s, at: at[i]}))].filter((x) => t >= x.at);
  const dateNow = [date, ...geo.steps.map((s, i) => (s.date && t >= at[i] ? s.date : null))].filter(Boolean).pop(), dateAt = Math.max(0, ...geo.steps.map((s, i) => (s.date && t >= at[i] ? at[i] : 0)));

  const fills = items.filter((x) => x.s.reg), flat = [], stands = [];
  const anchor = ({s}, u) => s.unit ? S(cut(s.r.pts, s.r.L, easeInOut(u / 2.6)).tip) : s.battle || s.pin ? S(s.xy) : null;
  const tags = items.map((x) => { const p = (x.s.label || x.s.battle) && !x.s.text ? anchor(x, t - x.at) : null; return p && {p, at: x.at}; });
  const tagO = (j) => { const me = tags[j]; if (!me) return 1; let o = 1; tags.forEach((q, i) => { if (q && i !== j && q.at > me.at && Math.abs(q.p[0] - me.p[0]) < 340 && Math.abs(q.p[1] - me.p[1]) < 130) o = Math.min(o, 1 - easeOut((t - q.at) / 0.4)); }); return o; };
  items.forEach(({s, at: a}, j) => {
    const u = t - a;
    if (s.arrow) { const q = easeInOut(u / 1.6), c = cut(s.r.pts, s.r.L, q), p = ty(c.pts), tip = S(c.tip), h = 52;
      flat.push(<g key={`a${j}`} opacity={easeOut(u / 0.2)}>
        <path d={ribbon(p.map(([x, y]) => [x + 5, y + 7]), 20, 30)} fill="rgba(0,0,0,.4)" />
        <path d={ribbon(p, 18, 30)} fill={col(s.tone)} stroke={shade(col(s.tone), 0.6)} strokeWidth={2} />
        {q > 0.02 && <path d={`M${h * 0.62} 0 L${-h * 0.4} ${h * 0.55} L${-h * 0.2} 0 L${-h * 0.4} ${-h * 0.55} Z`} transform={`translate(${tip[0]} ${tip[1]}) rotate(${(c.dir * 180) / Math.PI})`} fill={col(s.tone)} stroke={shade(col(s.tone), 0.6)} strokeWidth={2} />}
      </g>); }
    if (s.line) { const q = s.dash ? 1 : easeInOut(u / 1.4), c = cut(s.r.pts, s.r.L, q), p = ty(c.pts);
      flat.push(<g key={`l${j}`} opacity={s.dash ? easeOut(u / 0.8) : 1}>
        <path d={poly(p)} fill="none" stroke={col(s.tone)} strokeOpacity={0.35} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
        <path d={poly(p)} fill="none" stroke={col(s.tone)} strokeWidth={s.dash ? 5 : 7} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dash ? "18 14" : undefined} strokeDashoffset={s.dash ? -t * 40 : undefined} />
      </g>); }
    if (s.unit) { const q = easeInOut(u / 2.6), c = cut(s.r.pts, s.r.L, q), [x, y] = S(c.tip), moving = q > 0 && q < 1, many = s.count || (s.kind === "ship" ? 1 : 3);
      flat.push(<ellipse key={`us${j}`} cx={x} cy={y} rx={30 + many * 12} ry={12 + many * 4} fill="rgba(0,0,0,.42)" opacity={easeOut(u / 0.4)} />);
      if (s.unit.length > 1 && s.trail !== false) { const p = ty(c.pts); flat.push(<path key={`ut${j}`} d={poly(p)} fill="none" stroke={col(s.tone)} strokeOpacity={0.55} strokeWidth={4} strokeDasharray="4 12" strokeLinecap="round" />); }
      stands.push(<Stand key={`u${j}`} x={x} y={y} scale={easeOut(u / 0.45)}>
        {s.label && <div style={{opacity: tagO(j)}}><Tag text={s.label} sub={s.sub} tone={s.tone} /></div>}
        <div style={{display: "flex", alignItems: "flex-end", gap: 2}}>{Array.from({length: many}, (_, m) => <div key={m} style={{transform: `translateY(${moving ? -Math.abs(Math.sin(t * 9 + m * 1.7)) * 5 : 0}px)`, marginBottom: m % 2 ? 8 : 0}}><Figure kind={s.kind} tone={s.tone} step={moving ? t * 9 + m : 0} /></div>)}</div>
      </Stand>); }
    if (s.battle) { const [x, y] = S(s.xy), b = easeOut(u / 0.35), ring = clamp(u / 1.3);
      flat.push(<g key={`b${j}`}><circle cx={x} cy={y} r={30 + ring * 190} fill="none" stroke={RED} strokeWidth={8 * (1 - ring)} opacity={1 - ring} /><circle cx={x} cy={y} r={26 * b} fill={RED} opacity={0.35} /></g>);
      stands.push(<Stand key={`bb${j}`} x={x} y={y} scale={b}>
        {s.label && <div style={{opacity: tagO(j)}}><Tag text={s.label} sub={s.sub} tone="red" /></div>}
        <svg width={86} height={86} viewBox="-50 -50 100 100" style={{overflow: "visible", marginBottom: -30, transform: `rotate(${u * 25}deg) scale(${1 + 0.18 * Math.max(0, 1 - u * 2)})`}}>
          <path d={Array.from({length: 16}, (_, i) => { const r = i % 2 ? 20 : 46, a = (i / 16) * Math.PI * 2; return `${i ? "L" : "M"}${Math.cos(a) * r} ${Math.sin(a) * r}`; }).join("") + "Z"} fill={GOLD} stroke={RED} strokeWidth={7} strokeLinejoin="round" />
        </svg>
      </Stand>); }
    if (s.pin) { const [x, y] = S(s.xy), b = easeOut(u / 0.45);
      flat.push(<g key={`p${j}`}><circle cx={x} cy={y} r={15 * b} fill={GOLD} stroke="#0E1015" strokeWidth={4} /><circle cx={x} cy={y} r={15 + 26 * clamp(u / 1)} fill="none" stroke={GOLD} strokeWidth={3} opacity={1 - clamp(u / 1)} /></g>);
      stands.push(<Stand key={`pp${j}`} x={x} y={y - 22} scale={b} o={tagO(j)}><Tag text={s.label} sub={s.sub} tone={s.tone || "gold"} /></Stand>); }
    if (s.text) { const [x, y] = S(s.xy), b = easeOut(u / 0.9);
      flat.push(<text key={`t${j}`} x={x} y={y} textAnchor="middle" dominantBaseline="middle" opacity={0.78 * b} style={{font: `800 ${s.size || 60}px ${SANS}`, letterSpacing: `${0.3 + 0.12 * (1 - b)}em`, textTransform: "uppercase", fill: s.tone ? col(s.tone) : TEXT, paintOrder: "stroke", stroke: "rgba(8,10,14,.55)", strokeWidth: 8}}>{s.label}</text>); }
  });

  const shown = [...geo.steps.map((s, i) => [s, at[i]])];
  return (
    <Room cam={{x: 0, z: 0, rx: TILT, ry: swing}} back={<div style={{position: "absolute", inset: 0, background: "radial-gradient(ellipse 80% 70% at 50% 40%, #1A2B40 0%, #0F1A28 55%, #070B11 100%)"}} />}
      overlay={<>
        {title && <Kicker text={title} t={t} style={{left: 110, top: 86}} />}
        {dateNow && <div key={dateNow} style={{position: "absolute", right: 110, top: 64, textAlign: "right", opacity: easeOut((t - dateAt) / 0.5), transform: `translateY(${(1 - easeOut((t - dateAt) / 0.5)) * 24}px)`}}>
          <div style={{font: `400 86px/1 ${SERIF}`, color: TEXT, textShadow: "0 6px 30px rgba(0,0,0,.7)"}}>{dateNow}</div>
          <div style={{width: 120, height: 5, background: GOLD, marginLeft: "auto", marginTop: 14, borderRadius: 3}} />
        </div>}
        {legend.length > 0 && <div style={{position: "absolute", left: 110, bottom: 110, display: "flex", gap: 34, opacity: easeOut((t - 0.4) / 0.6)}}>
          {legend.map((l, i) => <div key={i} style={{display: "flex", alignItems: "center", gap: 14, font: `650 34px ${SANS}`, color: TEXT, textShadow: "0 3px 14px rgba(0,0,0,.8)"}}><div style={{width: 30, height: 30, borderRadius: 7, background: col(l.tone)}} />{l.label}</div>)}
        </div>}
      </>}>
      <div style={{position: "absolute", left: -OX, top: -OY, width: PW, height: PH, transformStyle: "preserve-3d"}}>
        <svg width={PW} height={PH} viewBox={`${-OX} ${-OY} ${PW} ${PH}`} style={{position: "absolute", left: 0, top: 0}}>
          <defs>{fills.map(({s, at: a}, j) => s.reg.o && <clipPath key={j} id={`atl${n}-${j}`}><circle cx={s.reg.o[0]} cy={s.reg.o[1]} r={Math.max(0.01, s.reg.R * easeInOut((t - a) / 1.8))} /></clipPath>)}</defs>
          <g transform={G}>
            <path d={geo.grid} fill="none" stroke="rgba(150,180,220,.10)" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
            <g transform={`translate(0 ${16 / k})`}>{geo.lands.map((l, i) => <path key={i} d={l.d} fill="rgba(0,0,0,.55)" />)}</g>
            {[10, 7, 4].map((o) => <g key={o} transform={`translate(0 ${o / k})`}>{geo.lands.map((l, i) => <path key={i} d={l.d} fill={o > 6 ? "#141920" : "#1B222B"} />)}</g>)}
            {geo.lands.map((l, i) => <path key={i} d={l.d} fill={base === "us" && l.name === "United States of America" ? "#3A4352" : "#2C333E"} stroke="#4A5464" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
            {geo.states.map((l, i) => <path key={i} d={l.d} fill="#3A4352" />)}
            {fills.map(({s, at: a}, j) => { const u = t - a, lift = 7 * easeOut((u - 0.2) / 0.9), c = col(s.tone), o = s.reg.o ? 1 : easeOut(u / 0.9);
              return <g key={j} clipPath={s.reg.o ? `url(#atl${n}-${j})` : undefined} opacity={o * (s.fade ?? 1)}>
                <path d={s.reg.d} fill={shade(c, 0.45)} />
                <path d={s.reg.d} transform={`translate(0 ${-lift / k})`} fill={c} fillOpacity={0.86} stroke={shade(c, 1.25)} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              </g>; })}
            <path d={geo.border} fill="none" stroke="rgba(235,240,250,.28)" strokeWidth={1.3} vectorEffect="non-scaling-stroke" />
            {geo.lakes.map((d, i) => <path key={i} d={d} fill="#16283C" stroke="#2D4A68" strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
            {geo.water.map((r, i) => <path key={i} d={r.d} fill="none" stroke={r.hot ? "#7CC0F0" : "#3F6E96"} strokeOpacity={r.hot ? 1 : 0.75} strokeWidth={r.hot ? 4.5 : 1.6} strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
          </g>
          {geo.names.filter((r) => r.w * k > 230).map((r, i) => { const [x, y] = S(r.c); return x < -200 || x > 2120 || y < -250 || y > 1250 ? null : <text key={`nm${i}`} x={x} y={y} textAnchor="middle" dominantBaseline="middle" style={{font: `700 ${Math.min(34, 18 + r.w * k * 0.02)}px ${SANS}`, letterSpacing: "0.22em", textTransform: "uppercase", fill: "rgba(14,16,21,.42)", paintOrder: "stroke", stroke: "rgba(255,255,255,.10)", strokeWidth: 3}}>{r.name}</text>; })}
          {flat}
        </svg>
        {stands}
      </div>
      {shown.map(([s, a], i) => <React.Fragment key={i}>
        {s.view && <Sfx id="whoosh-fast-soft" at={a} vol={0.12} />}
        {(s.fill || s.area) && <Sfx id="tone-step-2" at={a} vol={0.14} />}
        {s.battle && <Sfx id="impact-medium-soft" at={a} vol={0.3} />}
        {s.arrow && <Sfx id="writing-marker-draw" at={a} vol={0.12} />}
        {s.unit && <Sfx id="foley-paper-slide" at={a} vol={0.14} />}
        {(s.pin || s.date) && <Sfx id="tone-step-1" at={a} vol={0.1} />}
      </React.Fragment>)}
    </Room>
  );
};
