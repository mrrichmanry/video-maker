import React, {useMemo} from "react";
import {geoAlbersUsa, geoMercator, geoPath} from "d3-geo";
import {feature} from "topojson-client";
import us from "us-atlas/states-10m.json";
import world from "world-atlas/countries-50m.json";
import {AbsoluteFill, Arrow, BIG, COLOR, Cut, DARK, Draw, FPS, Focus, HAND, INK, Img, Ink, Land, Letters, Marker, Note, PAPER, Past, Rich, Burst, Scraps, Sfx, Sheet, Strip, Svg, TONE, TYPE, Tape, blob, cutRect, edge, fitBox, fmt, lines as rowsOf, loop, out, pick, pop, rnd, run, scribble, star, staticFile, stroke, useBoil, useClock, useCues, useCurrentFrame, useWiggle, wide} from "./kit";

const fit = (text, max, box) => Math.min(max, box / (wide(text) + 0.95)); // headline on a strip, padding included
const ink = (bg) => (DARK.has(bg) ? PAPER : INK);
const PLAIN = new Set(["white", "graph", "news"]);
const T = ({x, y, size = 44, font = HAND, w = font === HAND ? 800 : 400, fill = INK, a = "middle", rot = 0, line, children}) => (
  <text x={x} y={y} fontSize={size} fontWeight={w} fontFamily={font} fill={fill} textAnchor={a} transform={rot ? `rotate(${rot} ${x} ${y})` : undefined} stroke={line} strokeWidth={line ? size * 0.2 : 0} strokeLinejoin="round" paintOrder="stroke" style={font === HAND ? {fontVariationSettings: "'BNCE' 28, 'INFM' 60, 'SPAC' 0"} : undefined}>{children}</text>
);
const Heading = ({text, seed, page}) => (
  <><Strip text={text} size={fit(text, 74, 1640)} bg={PLAIN.has(page) ? INK : page === "sun" ? INK : seed % 2 ? PAPER : COLOR.sun} fg={PLAIN.has(page) || page === "sun" ? PAPER : INK} rot={rnd(seed)(-1.8, 0.4)} seed={seed} how="slide" from="left" style={{left: 122, top: 62}} /><Sfx id="foley-paper-slide" at={0} vol={0.26} /></>
);
// Big figures: a colour block print that slipped, with a fat outline
export const Figure = ({text, x, y, size, color = COLOR.tomato, rot = -3, at = 0, seed = 1, line = INK, under = PAPER}) => (
  <Land at={at} how="slap" rot={rot} seed={seed} style={{position: "absolute", left: x - 960, top: y - size * 0.7, width: 1920, textAlign: "center", font: `400 ${size}px/1.4 ${BIG}`, whiteSpace: "nowrap", letterSpacing: "-0.01em"}}>
    <span style={{position: "relative", display: "inline-block"}}>
      <span style={{position: "absolute", left: size * 0.05, top: size * 0.055, color: "rgba(20,19,28,.85)", WebkitTextStroke: `${size * 0.1}px rgba(20,19,28,.85)`}}>{text}</span>
      <span style={{position: "absolute", left: 0, top: 0, color: under, WebkitTextStroke: `${size * 0.1}px ${under}`}}>{text}</span>
      <span style={{position: "relative", color}}>{text}</span>
      <span style={{position: "absolute", left: -size * 0.026, top: -size * 0.022, color: "transparent", WebkitTextStroke: `${Math.max(3, size * 0.022)}px ${line}`}}>{text}</span>
    </span>
  </Land>
);
const Dots = ({color, from = "bottom", size = 30, o = 0.5}) => <div style={{position: "absolute", inset: 0, opacity: o, backgroundImage: `radial-gradient(circle, ${color} 38%, transparent 40%)`, backgroundSize: `${size}px ${size}px`, maskImage: `linear-gradient(to ${from === "bottom" ? "top" : from === "top" ? "bottom" : from === "left" ? "right" : "left"}, black, transparent 62%)`}} />;

// A handwritten remark sits above the spot its arrow points at, or below when there is no room, so that the arrow never runs through the words
const remark = (y, h) => { const above = y - h - 96 > 84, top = above ? Math.min(y - h - 96, 520) : y + 110; return {top, from: above ? top + h + 34 : top - 22, way: above ? 1 : -1}; };

// ---------- photographs ----------
const Print = ({img, w, h, x, y, rot, seed, at = 0, tapes = 2, children, how = "slap"}) => {
  const r = rnd(seed + 0.53), b = 20, kinds = [1, 2, 1, 2, 3, 4];
  return (
    <Land at={at} how={how} rot={rot} seed={seed} style={{position: "absolute", left: x - w / 2 - b, top: y - h / 2 - b, width: w + 2 * b, height: h + 2 * b}}>
      <div style={{position: "absolute", inset: 0, background: "rgba(20,19,28,.42)", transform: "translate(15px,17px)", clipPath: edge(seed, {torn: 1, wave: 4})}} />
      <div style={{position: "absolute", inset: 0, background: "#FCFBF8", clipPath: edge(seed, {torn: 1, wave: 4})}}>
        <Img src={staticFile(img)} style={{position: "absolute", left: b, top: b, width: w, height: h}} />
      </div>
      {children && <div style={{position: "absolute", left: b, top: b, width: w, height: h}}>{children}</div>}
      {tapes > 0 && (tapes === 1 ? <Tape x={w / 2 + b + r(-90, 90)} y={4} rot={r(-7, 7)} kind={kinds[Math.floor(r(0, 6))]} w={230} /> : <><Tape x={34} y={30} rot={-42 + r(-7, 7)} kind={kinds[Math.floor(r(0, 6))]} /><Tape x={w + 2 * b - 34} y={30} rot={42 + r(-7, 7)} kind={kinds[Math.floor(r(0, 4))]} /></>)}
    </Land>
  );
};
const Circled = ({mark, w, h, at, seed, color = COLOR.tomato}) => {
  const [x, y, mw, mh] = mark.map((v, i) => (v / 100) * (i % 2 ? h : w));
  return <svg width={w} height={h} style={{position: "absolute", left: 0, top: 0, overflow: "visible"}}><Draw pts={loop(x + mw / 2, y + mh / 2, mw / 2 + 16, mh / 2 + 16, seed)} at={at} dur={0.55} w={15} color={color} /></svg>;
};
export const Photo = ({img, iw, ih, cut, cw, ch, cbox, touch = {}, edges, poster, look = "print", caption, mark, note, frames, n, bg, main, pile = [], cues = []}) => {
  const seed = n + 1, r = rnd(seed + 0.19), ex = useCurrentFrame() / frames, late = cues[0] ?? Math.max(0.9, (frames / FPS) * 0.42);
  const cap = (style, rot, max) => caption && <><Strip text={caption} font={HAND} weight={800} size={caption.length > 30 ? 46 : 54} bg={pick(seed + 0.4, [PAPER, COLOR.sun, PAPER, COLOR.pink].filter((c) => c !== COLOR[bg]))} rot={rot} seed={seed + 0.2} at={0.42} how="pop" max={max} style={style} /><Sfx id="foley-paper-touch" at={0.42} vol={0.24} /></>;
  if (look === "full" && poster) return (
    <AbsoluteFill>
      <><Img src={staticFile(poster)} style={{position: "absolute", left: -40, top: -22, width: 2000, height: 1125}} /></>
      {cap({left: 80, bottom: 120}, -1.6)}
      {note && <Note end={frames / FPS - 0.6} text={note} at={late} size={74} color={PAPER} style={{right: 90, top: 90, textShadow: `5px 5px 0 ${INK}`}} rot={3} seed={seed} />}
      <Focus push={0.06} x={mark ? (mark[0] + mark[2] / 2) * 19.2 : 960} y={mark ? (mark[1] + mark[3] / 2) * 10.8 : 480} /><Sfx id="mechanical-shutter-light" at={0} vol={0.3} />
    </AbsoluteFill>
  );
  if (look === "cut" && cut) {
    const ratio = cw / ch, tall = ratio < 0.8 && !touch.top, H = tall ? (touch.bottom ? 1010 : Math.min(1400, 1010 + (0.8 - ratio) * 850)) : touch.bottom ? 985 : 900, k = Math.min(H / ch, (caption || note ? 1200 : 1420) / cw), grow = !note && touch.bottom && (touch.left || touch.right) ? 1.26 : 1, w = cw * k * grow, h = ch * k * grow;
    const right = touch.right ? true : touch.left ? false : r() < 0.5, room = 1920 - w, off = note ? Math.min(190, room * 0.24) : room * 0.4, brim = 46 * (w / cw);
    const x = touch.left ? -brim : touch.right ? room + brim : right ? room - off : off, y = touch.bottom ? 1092 - h / grow : touch.top ? -14 : tall ? Math.max(70, 1080 - h) : (1080 - h) / 2 + 26;
    const cx = x + w / 2, cy = Math.min(y + h / 2, 590), R = Math.max(w * 0.56, Math.min(h, 1000) * 0.5), alt = pick(seed + 0.9, ["sun", "tomato", "sky", "pink", "mint", "cobalt", "white"].filter((c) => c !== bg)), kind = Math.floor(r(0, 3));
    const t = useClock(), wig = useWiggle() * 0.5, up = pop(t + 0.08, 12, 6.5), side = right ? {left: 90} : {right: 90}, s = right ? -1 : 1;
    const m = mark && cbox && [((mark[0] - cbox[0]) / (cbox[2] - cbox[0])) * w, ((mark[1] - cbox[1]) / (cbox[3] - cbox[1])) * h, (mark[2] / (cbox[2] - cbox[0])) * w, (mark[3] / (cbox[3] - cbox[1])) * h];
    const tip = m ? [x + m[0] + m[2] / 2 + s * (m[2] / 2 + 34), y + m[1] + m[3] / 2] : edges ? [x + edges[2][right ? 0 : 1] * w + s * 26, y + h * 0.21] : [right ? x : x + w, y + h * 0.21];
    const space = (right ? tip[0] - 90 : 1830 - tip[0]) - 60, nz = note ? fitBox(note, 104, Math.max(320, space), 330) : 0, nh = note ? rowsOf(note, nz, Math.max(320, space)) * nz * 1.12 : 0, R0 = remark(tip[1], nh), nx = right ? 90 + space * 0.42 : 1830 - space * 0.42;
    return (
      <AbsoluteFill>
        <><Sheet name={bg} n={n} /><Dots color={DARK.has(bg) ? "rgba(255,255,255,.55)" : "rgba(20,19,28,.4)"} from={right ? "right" : "left"} o={0.34} />{!note && <Scraps seed={seed} bg={bg} main={main} />}</>
        <>
          <div style={{position: "absolute", inset: 0, transform: `translateX(${note && late > 1.6 && !touch.left && !touch.right ? (960 - cx) * 0.75 * (1 - pop(t - late + 0.55, 14, 7)) : 0}px)`}}>
          <Svg><g transform={`translate(${cx} ${cy}) scale(${pop(t + 0.02, 13, 7)}) rotate(${wig * 2.2}) translate(${-cx} ${-cy})`}>
            <Cut fill={COLOR[alt]} d={kind === 0 ? star(cx, cy, R * 1.22, R * 0.92, 17, seed) : kind === 1 ? blob(cx, cy, R * 1.02, R * 1.02, seed) : cutRect(cx - R * 1.04, cy - R * 0.72, R * 2.08, R * 1.5, seed, 34)} />
          </g></Svg>
          <div style={{position: "absolute", left: x, top: y + (1 - up) * (h + 200), width: w, height: h, transform: `rotate(${wig + (1 - up) * (right ? 9 : -9)}deg)`, transformOrigin: "50% 90%"}}>
            <Img src={staticFile(cut)} style={{position: "absolute", left: 0, top: 0, width: w}} />
            {m && <svg width={w} height={h} style={{position: "absolute", overflow: "visible"}}><Draw pts={loop(m[0] + m[2] / 2, m[1] + m[3] / 2, m[2] / 2 + 14, m[3] / 2 + 14, seed)} at={late} dur={0.55} w={15} /></svg>}
          </div>
          </div>
          {note && <><Note end={frames / FPS - 0.6} text={note} at={late + (m ? 0.3 : 0)} size={nz} color={ink(bg)} width={Math.max(320, space)} align="center" style={{...side, top: R0.top}} rot={right ? -4 : 4} seed={seed} />
            <Svg><Arrow from={[nx, R0.from]} to={tip} at={late + 0.45} seed={seed + 1} color={ink(bg)} w={15} bow={0.2} way={R0.way} /></Svg></>}
        </>
        {cap({...side, bottom: 120}, right ? -3 : 2.4, Math.max(430, room - 190))}
        <Focus x={cx} y={m ? y + m[1] + m[3] / 2 : Math.min(cy, 480)} push={0.04} /><Sfx id="pop-large-in" at={0.04} vol={0.26} /><Sfx id="foley-paper-slide" at={0} vol={0.2} />
      </AbsoluteFill>
    );
  }
  const flat = iw / ih > 1.12, k = Math.min((note ? 1120 : 1330) / iw, 870 / ih), w = iw * k, h = ih * k, left = r() < 0.5;
  const x = note ? (left ? w / 2 + 130 : 1790 - w / 2) : 960 + r(-1, 1) * (flat ? 70 : 260), y = 505 + r(-14, 14), rot = r(1.1, 3.4) * (r() < 0.5 ? -1 : 1);
  const s = left ? 1 : -1, box = 1920 - w - 270, nx0 = left ? w + 210 : 60, nz = note ? fitBox(note, 104, box, 380) : 0, nh = note ? rowsOf(note, nz, box) * nz * 1.12 : 0, ma = (rot * Math.PI) / 180;
  const now = useClock(), dx = note && late > 1.6 ? (960 - x) * 0.85 * (1 - pop(now - late + 0.55, 14, 7)) : 0; // waits in the middle, moves over when the remark comes
  const turn = (px, py) => [x + px * Math.cos(ma) - py * Math.sin(ma), y + px * Math.sin(ma) + py * Math.cos(ma)], spot = mark ? turn(((mark[0] + mark[2] / 2) / 100 - 0.5) * w + s * ((mark[2] / 200) * w + 40), ((mark[1] + mark[3] / 2) / 100 - 0.5) * h) : turn(s * (w / 2 + 34), Math.max(-h * 0.12, nh - 300)), R0 = remark(spot[1], nh);
  return (
    <AbsoluteFill>
      <><Sheet name={bg} n={n} />{!note && <Scraps seed={seed} bg={bg} main={main} />}</>
      <>
        <Past.Provider value={9}>{pile.slice(0, 2).map((q, i) => { const g = Math.min(900 / q.iw, 640 / q.ih), s = i ? 1 : -1; return <Print key={i} img={q.img} w={q.iw * g} h={q.ih * g} x={960 + s * (left ? 1 : -1) * r(520, 690)} y={r(330, 700)} rot={s * r(7, 15)} seed={seed + i + 5} tapes={0} />; })}</Past.Provider>
        <Print img={img} w={w} h={h} x={x + dx} y={y} rot={rot} seed={seed} tapes={r() < 0.4 ? 1 : 2}>{mark && <Circled mark={mark} w={w} h={h} at={late} seed={seed} />}</Print>
        {note && <><Note end={frames / FPS - 0.6} text={note} at={late + 0.3} size={nz} color={ink(bg)} width={box} align="center" style={{left: nx0, top: R0.top}} rot={left ? 4 : -4} seed={seed} />
          <Svg><Arrow from={[nx0 + box / 2, R0.from]} to={spot} at={late + 0.5} seed={seed + 1} color={mark ? COLOR.tomato : ink(bg)} w={15} bow={0.2} way={R0.way} /></Svg></>}
      </>
      <div style={{position: "absolute", inset: 0, transform: `translateX(${dx}px)`}}>{cap(note ? {left: Math.max(110, x - w / 2 - 50), bottom: 90} : r() < 0.6 ? {left: Math.max(118, x - w / 2 - 90), bottom: 95} : {right: Math.max(118, 1920 - x - w / 2 - 90), bottom: 95}, -Math.sign(rot) * r(1, 2.6))}</div>
      <Focus x={mark ? spot[0] : x} y={mark ? spot[1] : 480} push={0.04} /><Sfx id="mechanical-shutter-light" at={0} vol={0.2} /><Sfx id="foley-paper-touch" at={0.08} vol={0.34} /><Sfx id="props-tape" at={0.3} vol={0.12} />
    </AbsoluteFill>
  );
};

// ---------- words ----------
const Page = ({bg, main, n, seed = n + 1, scraps = true, push = 0.03, children, dots}) => (
  <><Focus push={push} /><Sheet name={bg} n={n} />{dots && <Dots color={DARK.has(bg) ? "rgba(255,255,255,.55)" : "rgba(20,19,28,.4)"} from={dots} o={0.3} />}{scraps && <Scraps seed={seed} bg={bg} main={main} />}{children}</>
);
export const Card = ({lines, under, frames, n, bg, main, cues}) => {
  const seed = n + 1, r = rnd(seed + 0.61), at = useCues(cues, lines.length, frames, 0.06), S = lines.map((l) => fit(l, under ? 150 : 205, under ? 1500 : 1660)), W = r(0, 1), left = r() < 0.5, wig = useWiggle();
  const skins = under ? [[INK, PAPER, COLOR.tomato], [COLOR.sun, INK, PAPER], [PAPER, INK, COLOR.sun], [COLOR.tomato, PAPER, INK]] : [[PAPER, INK, COLOR.sun], [INK, PAPER, COLOR.tomato], [COLOR.sun, INK, PAPER], [COLOR.cobalt, PAPER, COLOR.tomato]].filter((s) => s[0] !== COLOR[bg]);
  const total = S.reduce((a, s) => a + s * 1.72, 0); let y = under ? 1080 - total - 130 : 540 - total / 2;
  const deco = Math.floor(r(0, 4)), alt = pick(seed + 0.3, ["sun", "tomato", "sky", "pink", "mint", "cobalt"].filter((c) => c !== bg)), t = useClock();
  return (
    <AbsoluteFill>
      {under ? <Past.Provider value={20}><Photo {...under} frames={frames} cues={undefined} caption={undefined} note={undefined} /></Past.Provider> : (
        <Page bg={bg} main={main} n={n} frames={frames} scraps={deco !== 0} dots={["left", "right", "bottom", "top"][Math.floor(W * 4)]}>
          <Svg><g transform={`translate(960 540) scale(${pop(t + 0.06, 12, 7)}) rotate(${wig * 1.4}) translate(-960 -540)`}>
            {deco === 0 && <Cut fill={COLOR[alt]} d={star(960, 540, 640, 450, 19, seed)} />}
            {deco === 1 && <Cut fill={COLOR[alt]} d={cutRect(300, 200, 1320, 680, seed, 46)} />}
            {deco === 2 && <Cut fill={COLOR[alt]} d={blob(960, 540, 640, 440, seed)} />}
          </g></Svg>
        </Page>)}
      {lines.map((l, i) => {
        const s = S[i], top = y; y += s * 1.72;
        const [bgc, fg, hot] = skins[(i + n) % skins.length], ind = (left ? 1 : -1) * (i ? 1 : -1) * r(20, 110);
        return <React.Fragment key={i}><div style={{position: "absolute", left: 0, top, width: 1920, display: "flex", justifyContent: "center"}}><Strip text={l} size={s} bg={bgc} fg={fg} hot={hot} rot={(i % 2 ? 1 : -1) * r(0.8, 3)} seed={seed + i} at={at[i]} how="slap" shadow={13} style={{position: "relative", left: ind * Math.min(1, (1800 - (wide(l) + 0.95) * s) / 240)}} /></div>
          {i === lines.length - 1 && !/~/.test(l) && <Svg><Burst x={960 + ind * 0.6 + ((wide(l) + 0.95) * s) / 2 + 12} y={top - 6} at={at[i] + 0.25} size={78} seed={seed} color={under ? PAPER : ink(bg)} /></Svg>}
          <Sfx id={i ? "foley-card-touch" : "foley-paper-touch"} at={at[i] + 0.08} vol={0.4} />{/~/.test(l) && <Sfx id="writing-scribble" at={at[i] + 0.45} vol={0.36} />}{/\*/.test(l) && <Sfx id="writing-highlighter" at={at[i] + 0.45} vol={0.26} />}</React.Fragment>;
      })}
    </AbsoluteFill>
  );
};
const rows = (words) => { let n = 1, k = 0; for (const w of words) { if (k && k + w.length > 9) { n++; k = 0; } k += w.length + 1; } return n; };
export const Chapter = ({number, title, line, frames, n, bg, main, cues}) => {
  const seed = n + 1, r = rnd(seed + 0.77), t = useClock(), wig = useWiggle(), at = useCues(cues, 2, frames, 0.4), words = title.split(" "), solo = number == null, room = solo ? 1500 : 1130, s = Math.min(solo ? 290 : 250, room / (Math.max(...words.map((w) => w.length)) * 0.98), 560 / (1.42 * rows(words)));
  const alt = pick(seed + 0.4, ["sun", "tomato", "sky", "pink", "mint", "cobalt"].filter((c) => c !== main && c !== bg));
  return (
    <AbsoluteFill>
      <Page bg={main} main={bg} n={n} frames={frames} dots="left" scraps />
      {solo ? <Svg><g transform={`translate(960 530) scale(${pop(t - 0.06, 12, 7)}) rotate(${wig * 1.4 - 4}) translate(-960 -530)`}><Cut fill={COLOR[alt]} d={star(960, 530, 860, 610, 21, seed)} shadow={18} /></g></Svg>
        : <Figure text={String(number)} x={390} y={545} size={760} color={main === "sun" || main === "white" ? COLOR.tomato : COLOR.sun} rot={-7} at={0.1} seed={seed} />}
      <div style={{position: "absolute", left: solo ? 0 : 720, top: 0, bottom: 0, width: solo ? 1920 : 1160, display: "flex", flexDirection: "column", justifyContent: "center", gap: 54, alignItems: solo ? "center" : "flex-start"}}>
        <Letters text={title} size={s} seed={seed} at={at[0]} style={{rowGap: 18, maxWidth: room + 40, justifyContent: solo ? "center" : "flex-start"}} />
        <Strip text={line} size={fit(line, solo ? 116 : 100, 1120)} bg={INK} fg={PAPER} hot={COLOR.tomato} at={at[1]} seed={seed + 2} rot={r(-2.6, -1)} style={{position: "relative"}} />
      </div>
      <Sfx id="impact-medium-soft" at={0.16} vol={0.5} /><Sfx id="sting-playful-short" at={0.1} vol={0.3} /><Sfx id="props-scissors" at={at[0]} vol={0.2} /><Sfx id="foley-paper-touch" at={at[1] + 0.08} vol={0.38} />
    </AbsoluteFill>
  );
};
export const Quote = ({text, by, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), words = text.split(" "), t0 = cues?.[0] ?? 0.6, len = Math.max(0.8, frames / FPS - t0 - 0.7), size = text.length > 110 ? 70 : text.length > 60 ? 88 : 112;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} />
      <Land how="slap" rot={-2.2} seed={seed} style={{position: "absolute", left: 210, top: 540 - (Math.ceil((text.length * size * 0.5) / 1260) * size * 1.36) / 2 - 130, width: 1500}}>
        <div style={{position: "absolute", inset: 0, transform: "translate(15px,17px)", background: "rgba(20,19,28,.6)", clipPath: edge(seed, {torn: 12, wave: 14})}} />
        <div style={{position: "relative", clipPath: edge(seed, {torn: 12, wave: 14}), padding: "84px 100px 70px", backgroundImage: `url(${staticFile("art/news.jpg")})`, backgroundSize: "1700px"}}>
          <div style={{font: `400 ${size}px/1.36 "Abril Fatface"`, color: INK}}>{words.map((w, i) => { const at = t0 + (len * words.slice(0, i).join(" ").length) / text.length, q = out(run(t - at, 0.2)); return <span key={i} style={{position: "relative", display: "inline-block", marginRight: "0.26em"}}><span style={{position: "absolute", left: "-0.16em", right: "-0.16em", top: "0.22em", bottom: "0.14em", background: COLOR.sun, transformOrigin: "0 50%", transform: `scaleX(${q}) skewX(-6deg)`}} /><span style={{position: "relative"}}>{i ? "" : "“"}{w}{i === words.length - 1 ? "”" : ""}</span></span>; })}</div>
        </div>
      </Land>
      <Strip text={by} font={TYPE} size={42} bg={INK} fg={PAPER} rot={1.6} seed={seed + 1} at={0.35} how="slide" from="right" style={{right: 170, bottom: 150}} wave={false} />
      <Sfx id="foley-paper-touch" at={0.08} vol={0.38} /><Sfx id="writing-highlighter" at={t0} vol={0.22} />
    </AbsoluteFill>
  );
};

// ---------- numbers ----------
export const Stat = ({kicker, value, prefix = "", suffix = "", decimals = 0, label, tone = "red", frames, n, bg, main, cues}) => {
  const seed = n + 1, r = rnd(seed + 0.23), t = useClock(), boil = useBoil(), hit = cues?.[0] ?? Math.min(1.1, (frames / FPS) * 0.3), full = `${prefix}${fmt(value, decimals)}${suffix}`;
  const go = run(t - hit, 0.45), shown = `${prefix}${fmt(value * (go >= 1 ? 1 : out(go) * 0.96), decimals)}${suffix}`, kind = Math.floor(r(0, 3)), color = COLOR[bg] === TONE[tone] ? (bg === "sun" ? COLOR.tomato : COLOR.sun) : TONE[tone], size = fit(full, full.length < 4 ? 430 : 350, kind === 0 ? 1300 : 1600);
  const wig = useWiggle(), alt = pick(seed + 0.3, ["sun", "sky", "pink", "mint", "white"].filter((c) => c !== bg && COLOR[c] !== color)), half = (wide(full) * size) / 2 + size * 0.06, soon = hit > 1.5, shape = soon ? 0.35 : hit, ask = `${prefix}?${suffix}`;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.05} scraps={kind !== 0}>
        {t >= shape && <Svg><g transform={`translate(960 505) scale(${pop(t - shape + 0.06, 13, 7) + (soon && t > hit ? 0.09 * Math.exp(-7 * (t - hit)) : 0)}) rotate(${wig}) translate(-960 -505)`}>
          {kind === 0 && <Cut fill={COLOR[alt]} d={star(960, 505, Math.max(590, half * 1.28), Math.max(440, half * 0.98), 18, seed)} shadow={15} />}
          {kind === 1 && <><path d={stroke(960 + half + 92, 505, 960 + half + 420, -60, seed, 0.2).reduce((a, p, i) => `${a}${i ? "L" : "M"}${p[0]} ${p[1]}`, "")} stroke={INK} strokeWidth={7} fill="none" /><Cut shadow={15} fill={COLOR[alt]} d={`M${960 - half - 90} ${505 - size * 0.72}L${960 + half + 30} ${505 - size * 0.76}L${960 + half + 170} 505L${960 + half + 20} ${505 + size * 0.76}L${960 - half - 80} ${505 + size * 0.7}Z`} /><circle cx={960 + half + 92} cy={505} r={21} fill={INK} /></>}
        </g></Svg>}
      </Page>
      {soon && t > 0.35 && t < hit && <Figure text={ask} x={960} y={500} size={Math.min(size * 1.05, 1300 / (wide(ask) + 0.3))} color={color} rot={wig * 2.2 - 2} at={0.4} seed={seed} />}
      {t >= hit && <Figure text={shown} x={960} y={500} size={size} color={color} rot={kind === 1 ? 0 : -3} at={hit} seed={seed} />}
      <Strip text={kicker} size={fit(kicker, 88, 1000)} bg={INK} fg={PAPER} rot={r(-3, -1)} seed={seed + 1} at={0.04} how="slide" from="left" style={{left: 110, top: 105}} />
      <div style={{position: "absolute", left: 0, width: 1920, top: Math.max(835, 505 + size * 0.8 + 16), display: "flex", justifyContent: "center"}}><Strip text={label} font={HAND} weight={800} size={Math.min(70, 1560 / (wide(label, HAND, 800) + 0.95))} bg={PLAIN.has(bg) ? COLOR.sun : PAPER} at={hit + 0.5} how="pop" rot={r(-2, -0.6)} seed={seed + 3} style={{position: "relative"}} /></div><Sfx id="foley-paper-touch" at={hit + 0.5} vol={0.24} />
      {kind === 2 && <Svg><Draw pts={stroke(960 - half, 505 + size * 0.62, 960 + half, 505 + size * 0.56, seed, 0.02)} at={hit + 0.35} dur={0.28} w={20} color={DARK.has(bg) ? COLOR.sun : INK} /><Draw pts={stroke(960 - half * 0.8, 505 + size * 0.75, 960 + half * 0.86, 505 + size * 0.68, seed + 1, 0.02)} at={hit + 0.62} dur={0.24} w={16} color={DARK.has(bg) ? COLOR.sun : INK} sound={null} /></Svg>}
      {kind === 0 && <Svg><Burst x={960 + half + 40} y={505 - size * 0.62} at={hit + 0.3} size={96} seed={seed} color={ink(bg)} /></Svg>}
      {soon && <Sfx id="pop-small-in" at={0.42} vol={0.2} />}<Sfx id="foley-paper-slide" at={0} vol={0.24} /><Sfx id={/\$/.test(prefix) ? "money-register" : "data-number-land"} at={hit} vol={0.3} /><Sfx id="impact-light-firm" at={hit + 0.08} vol={0.4} />
    </AbsoluteFill>
  );
};
export const Bars = ({title, items, prefix = "", suffix = "", decimals = 0, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), at = useCues(cues, items.length, frames, 0.4), max = Math.max(...items.map((i) => i.value)), top = 235, row = Math.min(270, 760 / items.length), bh = row * 0.5, wig = useWiggle();
  const label = (it, p = 1) => `${prefix}${fmt(it.value * p, decimals)}${suffix}`, vs = Math.min(92, bh * 0.86), room = Math.max(...items.map((i) => wide(label(i)))) * vs + 50, full = 1920 - 150 - 70 - room;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.025} scraps={false} />
      <Heading text={title} seed={seed} page={bg} />
      <Svg><Draw pts={stroke(146, top - 24, 140, top + row * items.length - 10, seed, 0.008)} at={0.12} dur={0.35} w={13} color={DARK.has(bg) ? PAPER : INK} /></Svg>
      {items.map((it, i) => {
        const y = top + i * row, p = Math.max(0, Math.min(1.06, pop(t - at[i], 9, 7))), w = Math.max(26, (it.value / max) * full) * p, r = rnd(seed + i * 1.3), k = r(-0.7, 0.7);
        const line = DARK.has(bg) ? PAPER : INK, name = <T x={166} y={y + row * 0.24} size={Math.min(50, row * 0.25)} a="start" rot={k} fill={line}>{it.label}</T>;
        if (t < at[i]) return at[0] > 1.5 && t > 0.45 + i * 0.25 ? <React.Fragment key={i}><Svg>{name}<T x={176} y={y + row * 0.32 + bh * 0.8} size={vs} font={BIG} a="start" fill={line} rot={wig * 5}>?</T></Svg><Sfx id="pop-small-in" at={0.45 + i * 0.25} vol={0.16} /></React.Fragment> : null;
        return (
          <React.Fragment key={i}>
            <Svg><g transform={`rotate(${k} 146 ${y + row * 0.6})`}><Cut fill={TONE[it.tone] === COLOR[bg] ? PAPER : TONE[it.tone]} d={cutRect(150, y + row * 0.32, w, bh, seed + i, 6)} shadow={10} />
              {Array.from({length: Math.floor(w / 52)}, (_, q) => <path key={q} d={`M${168 + q * 52} ${y + row * 0.32 + bh - 8}l26 ${-bh + 16}`} stroke="rgba(20,19,28,.13)" strokeWidth={9} />)}</g>
              {name}</Svg>
            <div style={{position: "absolute", left: 150 + w + 28, top: y + row * 0.32 + bh / 2 - vs * 0.66, font: `400 ${vs}px/1.3 ${BIG}`, color: DARK.has(bg) ? PAPER : INK, whiteSpace: "nowrap", transform: `rotate(${k * 2}deg)`}}>{label(it, Math.min(1, p))}</div>
            <Sfx id="data-bar-grow" at={at[i]} vol={0.3} /><Sfx id="pop-small-in" at={at[i] + 0.34} vol={0.22} />
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
const Bill = ({x, y, w, seed, part = 1}) => { const h = w * 0.44, r = rnd(seed); return <g transform={`rotate(${r(-4, 4)} ${x + w / 2} ${y})`}><Cut fill="#8FD0A6" shadow={7} d={part < 1 ? `M${x} ${y}L${x + w * part} ${y - 4}l-14 ${h * 0.25}l16 ${h * 0.25}l-18 ${h * 0.25}l10 ${h * 0.27}L${x} ${y + h}Z` : cutRect(x, y, w, h, seed, 3)} /><Ink d={`M${x + 14} ${y + 12}H${x + w * part - 18}V${y + h - 12}H${x + 14}Z`} seed={seed} w={3.4} roughness={1} />{part > 0.6 && <><Ink d={`M${x + w / 2 - h * 0.28} ${y + h / 2}a${h * 0.28} ${h * 0.28} 0 1 0 ${h * 0.56} 0a${h * 0.28} ${h * 0.28} 0 1 0 ${-h * 0.56} 0Z`} fill="#CFEBD3" seed={seed + 1} w={3.4} dx={3} dy={2} roughness={1} /><T x={x + w / 2} y={y + h * 0.68} size={h * 0.5} font={BIG}>$</T></>}</g>; };
const Box = ({x, y, w, seed, part = 1}) => { const h = w * 0.44; return <g transform={`rotate(${rnd(seed)(-3, 3)} ${x + w / 2} ${y})`}><Cut fill="#D3A46E" shadow={8} d={cutRect(x, y, w * part, h, seed, 4)} /><Ink d={cutRect(x, y, w * part, h, seed + 1, 3)} seed={seed} w={4} roughness={1} />{part > 0.6 && <><path d={`M${x + w * 0.44} ${y}h${w * 0.12}v${h}h${-w * 0.12}Z`} fill="rgba(255,250,235,.75)" /><path d={`M${x + w * 0.1} ${y + h * 0.66}h${w * 0.22}M${x + w * 0.1} ${y + h * 0.8}h${w * 0.16}`} stroke={INK} strokeWidth={4} /></>}</g>; };
export const Blocks = ({title, unit, items, icon, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), at = useCues(cues, items.length, frames, 0.4), Unit = (icon || (/dollar|\$/i.test(unit) ? "bill" : "box")) === "bill" ? Bill : Box, top = Math.max(...items.map((i) => i.value)), w = 400, step = Math.min(116, 330 / Math.max(1, Math.ceil(top) - 1)), base = 815;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.03} dots="bottom" scraps={false} />
      <Heading text={title} seed={seed} page={bg} />
      <Svg><Draw pts={stroke(150, base + 84, 1770, base + 78, seed, 0.004)} at={0.1} dur={0.35} w={13} color={DARK.has(bg) ? PAPER : INK} /></Svg>
      {items.map((it, i) => {
        const cx = 960 + (i - (items.length - 1) / 2) * (items.length > 2 ? 560 : 720), N = Math.ceil(it.value), gap = Math.max(0.03, Math.min(0.14, 1.1 / N, (frames / FPS - at[i] - 1.1) / N)), done = at[i] + N * gap;
        return <React.Fragment key={i}><Svg>{Array.from({length: N}, (_, k) => { const u = t - at[i] - k * gap, p = run(u, 0.17), land = base - 92 - k * step; return u < 0 ? null : <g key={k} transform={`translate(${rnd(seed + k + i)(-13, 13)} ${-(1 - p * p) * 620 - (p >= 1 && u < 0.7 ? 16 * Math.exp(-13 * (u - 0.17)) * Math.abs(Math.sin(24 * (u - 0.17))) : 0)})`}><Unit x={cx - w / 2} y={land} w={w} seed={seed + k * 1.7 + i * 9} part={Math.min(1, it.value - k)} /></g>; })}
          <T x={cx} y={base + 152} size={52} fill={DARK.has(bg) ? PAPER : INK}>{it.label}</T></Svg>
          {t > done && <Strip text={it.show} size={84} bg={i % 2 ? PAPER : INK} fg={i % 2 ? INK : PAPER} at={done} how="pop" rot={i % 2 ? 3 : -3} seed={seed + i} style={{left: cx - (wide(it.show) * 84) / 2 - 39, top: base - 270 - (N - 1) * step}} />}
          {Array.from({length: Math.min(N, 8)}, (_, k) => <Sfx key={k} id={Unit === Bill ? "money-notes" : "foley-card-touch"} at={at[i] + k * gap + 0.15} vol={0.24} />)}</React.Fragment>;
      })}
      <Strip text={unit} font={TYPE} size={28} rot={0.8} seed={seed + 4} how="slide" from="right" at={0.3} style={{right: 120, bottom: 58}} shadow={5} wave={false} />
    </AbsoluteFill>
  );
};
// areas are true to scale
export const Squares = ({title, items, unit, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), at = useCues(cues, items.length, frames, 0.4), max = Math.max(...items.map((i) => i.value)), base = 855;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.03} scraps={false} dots="right" />
      <Heading text={title} seed={seed} page={bg} />
      {items.map((it, i) => {
        const s = Math.sqrt(it.value / max) * 590, cx = i ? 1370 : 620, big = s > 330, p = pop(t - at[i], 12, 7); if (t < at[i]) return null;
        return <React.Fragment key={i}><Svg><g transform={`translate(${cx} ${base}) scale(${Math.max(0.01, p)}) rotate(${rnd(seed + i)(-1.6, 1.6)}) translate(${-cx} ${-base})`}><Cut fill={TONE[it.tone] === COLOR[bg] ? PAPER : TONE[it.tone]} d={cutRect(cx - s / 2, base - s, s, s, seed + i, big ? 9 : 4)} shadow={big ? 16 : 8} /></g>
          <T x={cx} y={base + 78} size={56} fill={DARK.has(bg) ? PAPER : INK}>{it.label}</T></Svg>
          {big ? <Figure text={it.show} x={cx} y={base - s / 2} size={fit(it.show, 150, s * 1.02)} color={PAPER} under={INK} line={INK} at={at[i] + 0.3} seed={seed + i} />
            : <><Strip text={it.show} size={78} at={at[i] + 0.35} how="pop" rot={3} seed={seed + i} style={{left: cx - (wide(it.show) * 78) / 2 - 36, top: base - s - 330}} /><Svg><Arrow from={[cx + 10, base - s - 178]} to={[cx + 2, base - s - 26]} at={at[i] + 0.6} seed={seed + i} bow={0.3} /></Svg></>}
          <Sfx id={big ? "impact-medium-soft" : "pop-small-in"} at={at[i] + 0.04} vol={0.36} /></React.Fragment>;
      })}
      <Strip text={unit} font={TYPE} size={28} rot={0.8} seed={seed + 4} how="slide" from="right" at={0.3} style={{right: 120, bottom: 58}} shadow={5} wave={false} />
    </AbsoluteFill>
  );
};
export const Line = ({title, points, min = 0, max, decimals = 1, suffix = "", frames, n, bg, main}) => {
  const seed = n + 1, t = useClock(), L = 230, R = 1700, top = 300, bot = 880, x0 = points[0][0], x1 = points.at(-1)[0], X = (v) => L + ((v - x0) / (x1 - x0)) * (R - L), Y = (v) => bot - ((v - min) / (max - min)) * (bot - top);
  const pts = useMemo(() => { const r = rnd(seed), Q = []; points.forEach(([a, b], i) => { if (!i) return; const [c, d] = points[i - 1]; for (let k = 0; k < 16; k++) { const u = k / 16; Q.push([X(c + (a - c) * u) + r(-1.6, 1.6), Y(d + (b - d) * u) + Math.sin(u * Math.PI * 2 + i) * 4 + r(-1.6, 1.6)]); } }); return [...Q, [X(x1), Y(points.at(-1)[1])]]; }, [seed]);
  const len = Math.min(3.4, (frames / FPS) * 0.55), p = run(t - 0.35, len), ink = DARK.has(bg) ? PAPER : INK;
  return (
    <AbsoluteFill>
      <Page bg="graph" main={main} n={n} frames={frames} push={0.03} scraps={false} />
      <Heading text={title} seed={seed} page={bg} />
      <Svg><Draw pts={[...stroke(L - 56, top - 50, L - 60, bot + 30, seed, 0.004), ...stroke(L - 60, bot + 30, R + 110, bot + 24, seed + 1, 0.004)]} at={0.05} dur={0.4} w={11} color={INK} sound="writing-pencil-draw" />
        <Marker pts={pts} p={p} w={24} color={COLOR.tomato} boil={useBoil()} />
        {points.map(([a, b], i) => { const at = 0.35 + (len * i) / (points.length - 1), u = t - at, last = i === points.length - 1; return <g key={a}><T x={X(a)} y={bot + 92} size={42} font={TYPE} fill={INK}>{a}</T>{u >= 0 && <><g transform={`translate(${X(a)} ${Y(b)}) scale(${pop(u + 0.04)})`}><circle r={last ? 27 : 20} fill={INK} cx={4} cy={5} /><circle r={last ? 27 : 20} fill={last ? COLOR.sun : PAPER} stroke={INK} strokeWidth={6} /></g><T x={X(a) - (last ? 6 : 14)} y={Y(b) - 50} size={last ? 84 : 56} font={last ? BIG : HAND} fill={last ? COLOR.tomato : INK} line={PAPER} rot={-4}>{fmt(b, decimals)}{suffix}</T><Sfx id={`tone-step-${Math.min(5, i + 1)}`} at={at} vol={0.13} /></>}</g>; })}
      </Svg>
      <Sfx id="writing-marker-draw" at={0.35} vol={0.22} />
    </AbsoluteFill>
  );
};
const PIE = 300;
export const Share = ({title, value, label, tone = "red", frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), hit = cues?.[0] ?? (frames / FPS) * 0.35, cx = 620, cy = 590, a = Math.max(0.05, (value / 100) * Math.PI * 2), mid = -0.5, q = pop(t - hit, 10, 6), arc = (r, s, e, x = cx, y = cy) => `M${x} ${y}L${x + Math.cos(s) * r} ${y + Math.sin(s) * r}A${r} ${r} 0 ${e - s > Math.PI ? 1 : 0} 1 ${x + Math.cos(e) * r} ${y + Math.sin(e) * r}Z`, dx = Math.cos(mid) * 96 * q, dy = Math.sin(mid) * 96 * q, fill = TONE[tone] === COLOR[bg] ? PAPER : TONE[tone];
  const lattice = [-2, -1, 0, 1, 2].flatMap((k) => { const o = k * 92, h = Math.sqrt(Math.max(0, 250 ** 2 - o * o)); return [[cx + o, cy - h, cx + o, cy + h], [cx - h, cy + o, cx + h, cy + o]]; });
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.03} dots="left" scraps={false} />
      <Heading text={title} seed={seed} page={bg} />
      <Svg><g transform={`translate(${cx} ${cy}) scale(${pop(t - 0.1, 12, 7)}) translate(${-cx} ${-cy})`}>
        <Cut fill="#E2A24B" d={arc(PIE + 24, mid + a / 2, mid - a / 2 + Math.PI * 2)} shadow={18} /><path d={arc(PIE - 36, mid + a / 2, mid - a / 2 + Math.PI * 2)} fill="#F6D08A" />
        <clipPath id={`pie${n}`}><path d={arc(PIE - 36, mid + a / 2 + 0.01, mid - a / 2 + Math.PI * 2)} /></clipPath>
        <g clipPath={`url(#pie${n})`}>{lattice.map(([x1, y1, x2, y2], i) => <path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} stroke="#D58F35" strokeWidth={30} transform={`rotate(38 ${cx} ${cy})`} />)}</g>
        <Ink d={arc(PIE + 24, mid + a / 2, mid - a / 2 + Math.PI * 2)} seed={seed} w={6} />
        <g transform={`translate(${dx} ${dy})`}><Cut fill={fill} d={arc(PIE + 24, mid - a / 2, mid + a / 2)} shadow={9} /><Ink d={arc(PIE + 24, mid - a / 2, mid + a / 2)} seed={seed + 1} w={5} roughness={0.8} /></g>
      </g></Svg>
      {t >= hit && <Figure text={`${fmt(value, value % 1 ? 1 : 0)}%`} x={1450} y={400} size={Math.min(290, 780 / wide(`${fmt(value, value % 1 ? 1 : 0)}%`))} color={fill} rot={-4} at={hit} seed={seed} />}
      <Note end={frames / FPS - 0.6} text={label} at={hit + 0.5} size={fitBox(label, 86, 740, 300)} width={760} style={{left: 1050, top: 650}} color={DARK.has(bg) ? PAPER : INK} seed={seed} />
      <Sfx id="pop-large-in" at={0.1} vol={0.28} /><Sfx id="props-scissors" at={hit - 0.1} vol={0.26} /><Sfx id="impact-light-firm" at={hit + 0.08} vol={0.34} />
    </AbsoluteFill>
  );
};
const FIG = { // little figures, all slightly different
  person: (r) => { const lean = r(-3, 3), arm = r(-9, 9); return ["M50 8a17 17 0 1 1 0 34a17 17 0 1 1 0 -34Z", `M${30 + lean} 48Q50 ${42 + r(-2, 3)} ${70 + lean} 48L${77 + arm} 74L${68} 77L66 98L52 97L50 82L47 97L33 98L32 77L${23 - arm} 74Z`]; },
  house: (r) => [`M6 50L${50 + r(-4, 4)} 12L94 50H84V94H16V50Z`, "M42 94V66H58V94Z"], store: () => ["M8 14H92L98 42H2Z", "M12 44H88V94H12Z"],
  factory: () => ["M8 94V46L34 62V46L60 62V14H76V46H92V94Z"], truck: () => ["M2 28H60V74H2Z", "M64 42H82L98 58V74H64Z", "M16 78a10 10 0 1 0 20 0a10 10 0 1 0 -20 0ZM70 78a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z"],
};
export const Picto = ({title, count, total, label, icon = "person", tone = "red", frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), hit = cues?.[0] ?? (frames / FPS) * 0.35, cols = Array.from({length: total}, (_, i) => i + 1).reduce((a, c) => (Math.min(1200 / c, 760 / Math.ceil(total / c)) > Math.min(1200 / a, 760 / Math.ceil(total / a)) ? c : a), 1), rows = Math.ceil(total / cols), s = Math.min(1200 / cols, 760 / rows, 260), x0 = 90, y0 = 230 + (740 - rows * s) / 2, hot = [TONE[tone], COLOR.sun, COLOR.pink, COLOR.mint, COLOR.sky].filter((c) => c !== COLOR[bg]);
  const people = useMemo(() => Array.from({length: total}, (_, i) => { const r = rnd(seed + i * 0.83); return {d: FIG[icon](r), x: r(-0.07, 0.07), y: r(-0.09, 0.09), a: r(-7, 7), hue: icon === "person" ? Math.floor(r(0, hot.length)) : 0}; }), [total, icon, seed]);
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.02} scraps={false} />
      <Heading text={title} seed={seed} page={bg} />
      <Svg>{people.map((q, i) => { const u = t - 0.15 - (i / total) * 0.7, lit = i < count && t > hit + (i / count) * 0.6, hop = lit ? Math.max(0, Math.sin(Math.min(1, (t - hit - (i / count) * 0.6) / 0.3) * Math.PI)) * 22 : 0; return u < 0 ? null : (
        <g key={i} transform={`translate(${x0 + ((i % cols) + 0.5 + q.x) * s} ${y0 + (Math.floor(i / cols) + 0.5 + q.y) * s - hop}) rotate(${q.a}) scale(${(pop(u + 0.03) * s * 0.92) / 100}) translate(-50 -50)`}>
          {q.d.map((d, k) => <g key={k}><path d={d} fill={lit ? hot[q.hue] : DARK.has(bg) ? "rgba(255,255,255,.4)" : "#FFFFFF"} transform="translate(4 3)" /><path d={d} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" /></g>)}</g>); })}</Svg>
      {t >= hit && <Figure text={fmt(count)} x={1590} y={430} size={330} color={hot[0]} rot={-4} at={hit + 0.35} seed={seed} />}
      <Note end={frames / FPS - 0.6} text={`out of ${fmt(total)}`} at={Math.min(hit + 0.65, frames / FPS - 1.3)} size={76} width={560} align="center" style={{left: 1310, top: 610}} color={DARK.has(bg) ? PAPER : INK} seed={seed} />
      <Note end={frames / FPS - 0.6} text={label} at={Math.min(hit + 0.95, frames / FPS - 1.1)} size={fitBox(label, 64, 540, 220)} width={560} align="center" style={{left: 1310, top: 715}} color={DARK.has(bg) ? PAPER : INK} seed={seed + 1} sound={false} />
      <Sfx id="appear-burst" at={0.12} vol={0.2} /><Sfx id="pop-medium-in" at={hit} vol={0.3} /><Sfx id="impact-light-firm" at={hit + 0.42} vol={0.34} />
    </AbsoluteFill>
  );
};

// ---------- order ----------
export const Timeline = ({title, events, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), f = useCurrentFrame(), N = events.length, at = useCues(cues, N, frames, 0.35), cw = N <= 3 ? 520 : N === 4 ? 398 : 470, gap = N <= 3 ? 590 : N === 4 ? 438 : 565, x0 = N <= 4 ? 960 - ((N - 1) * gap) / 2 : 330, world = x0 * 2 + (N - 1) * gap;
  const goal = (i) => Math.max(0, Math.min(world - 1920, x0 + i * gap - 1210)), now = f / FPS;
  let cam = 0; if (N > 4) at.forEach((a, i) => { const p = Math.max(0, Math.min(1, (now - a + 0.25) / 0.7)); cam += (goal(i) - (i ? goal(i - 1) : 0)) * (p * p * (3 - 2 * p)); });
  const rope = (x) => 300 + 34 * Math.sin(((x + 200) / 760) * Math.PI) ** 2;
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.015} scraps={false} dots="bottom" />
      <div style={{position: "absolute", left: -cam, top: 0}}>
        <Svg style={{width: world}}><path d={`M${Array.from({length: 90}, (_, i) => { const x = -60 + (i / 89) * (world + 120); return `${x.toFixed(0)} ${rope(x).toFixed(1)}`; }).join("L")}`} stroke={DARK.has(bg) ? PAPER : INK} strokeWidth={8} fill="none" /></Svg>
        {events.map((e, i) => {
          const u = t - at[i], x = x0 + i * gap, y = rope(x), r = rnd(seed + i * 1.7), sway = r(-3, 3) + (u > 2 ? 0 : 15 * Math.exp(-2.6 * Math.max(0, u)) * Math.cos(9 * u) * (i % 2 ? 1 : -1)); if (u < 0) return null;
          const back = [PAPER, COLOR.sun, COLOR.pink, COLOR.sky, PAPER, COLOR.mint].filter((c) => c !== COLOR[bg])[(i + n) % 5];
          return (
            <React.Fragment key={i}><div style={{position: "absolute", left: x - cw / 2, top: y - 26, width: cw, transformOrigin: "50% 24px", transform: `translateY(${-(1 - Math.min(1, pop(u + 0.05, 9, 8))) * 700}px) rotate(${sway}deg)`}}>
              <div style={{position: "absolute", inset: 0, background: "rgba(20,19,28,.8)", transform: "translate(11px,12px)", clipPath: edge(seed + i, {torn: 2, wave: 5})}} />
              <div style={{position: "relative", background: back, clipPath: edge(seed + i, {torn: 2, wave: 5}), padding: "84px 26px 54px", textAlign: "center", minHeight: 480 + (i % 3) * 44, boxSizing: "border-box"}}>
                <div style={{font: `400 ${Math.min(150, (cw - 60) / wide(e.year))}px/1.2 ${BIG}`, color: back === PAPER ? COLOR.tomato : INK}}>{e.year}</div>
                <div style={{font: `800 ${fitBox(e.text, 74, cw - 60, 270, 1.16)}px/1.16 ${HAND}`, fontVariationSettings: "'BNCE' 28, 'INFM' 60, 'SPAC' 0", color: INK, marginTop: 14}}>{e.text}</div>
              </div>
              <svg width={44} height={104} style={{position: "absolute", left: cw / 2 - 22 + r(-30, 30), top: -20, overflow: "visible"}}><path d="M4 6L20 2L23 100L8 98Z" fill="#D9A864" stroke={INK} strokeWidth={4} /><path d="M24 2L40 6L36 98L22 100Z" fill="#E8BC7A" stroke={INK} strokeWidth={4} /><path d="M2 42H42" stroke={INK} strokeWidth={6} /></svg>
            </div><Sfx id="click-clip-medium" at={at[i] + 0.12} vol={0.34} /><Sfx id="foley-card-slide" at={at[i]} vol={0.22} /></React.Fragment>
          );
        })}
      </div>
      <Heading text={title} seed={seed} page={bg} />
    </AbsoluteFill>
  );
};
export const List = ({title, points, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), N = points.length, at = useCues(cues, N, frames, 0.4), cols = N <= 3 ? N : N === 4 ? 4 : 5, w = {2: 620, 3: 520, 4: 420, 5: 346}[N], gap = (1920 - w * cols) / (cols + 1), hues = ["sun", "pink", "sky", "mint", "white"].filter((c) => c !== bg);
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.02} scraps={false} dots="bottom" />
      <Heading text={title} seed={seed} page={bg} />
      {points.map((p, i) => {
        const r = rnd(seed + i * 2.1), y = 290 + r(-1, 1) * 24 + (i % 2) * 58, size = fitBox(p, w * 0.17, w - 66, w * 0.6), c = COLOR[hues[(i + n) % hues.length]];
        return <React.Fragment key={i}><Land at={at[i]} how="slap" rot={r(1.5, 4.5) * (i % 2 ? 1 : -1)} seed={seed + i} style={{position: "absolute", left: gap + i * (w + gap), top: y, width: w, height: w * 1.08}}>
          <div style={{position: "absolute", inset: 0, background: "rgba(20,19,28,.45)", transform: "translate(13px,16px) skewX(-1deg)"}} />
          <div style={{position: "absolute", inset: 0, background: `linear-gradient(170deg, ${c}, ${c} 74%, rgba(255,255,255,.35))`, backgroundColor: c}} />
          <Tape x={w / 2 + r(-30, 30)} y={2} rot={r(-9, 9)} kind={(i + n) % 2 ? 1 : 5} w={170} />
          <div style={{position: "absolute", left: 34, top: 34, font: `400 ${w * 0.27}px/1.1 ${BIG}`, color: COLOR.tomato, transform: "rotate(-5deg)"}}>{i + 1}</div>
          <div style={{position: "absolute", left: 34, right: 26, top: w * 0.4, textWrap: "balance", font: `800 ${size}px/1.13 ${HAND}`, fontVariationSettings: "'BNCE' 28, 'INFM' 60, 'SPAC' 0", color: INK}}><Rich text={p} seed={seed + i} at={at[i]} hot={c === COLOR.white ? COLOR.sun : "rgba(255,255,255,.75)"} jitter={0.6} /></div>
        </Land><Sfx id="foley-paper-touch" at={at[i] + 0.08} vol={0.36} /></React.Fragment>;
      })}
    </AbsoluteFill>
  );
};

// ---------- maps ----------
const STATES = feature(us, us.objects.states).features, usa = geoAlbersUsa().scale(1830).translate([975, 600]), usPath = geoPath(usa);
const SHAPES = STATES.map((s) => ({name: s.properties.name, d: usPath(s), c: usPath.centroid(s)})).filter((s) => s.d);
export const Map = ({title, highlight = {}, frames, n, bg, main, cues}) => {
  const seed = n + 1, t = useClock(), names = Object.keys(highlight), at = useCues(cues, names.length || 1, frames, 0.7), up = pop(t + 0.02, 11, 7);
  const spots = useMemo(() => { // labels go where they cover neither each other nor a marked state
    if (names.length > 5) return [];
    const marked = names.map((k) => SHAPES.find((q) => q.name === k)).filter(Boolean), done = [];
    marked.forEach((q) => { const [x, y] = q.c, lw = (wide(q.name) + 0.95) * 60; let best;
      for (let a = 0; a < 16; a++) for (const d of [235, 300, 380]) { const tx = x + Math.cos(a * 0.3927) * d * 1.25, ty = y + Math.sin(a * 0.3927) * d; if (tx < lw / 2 + 40 || tx > 1880 - lw / 2 || ty < 230 || ty > 1000 || (ty > 900 && tx - lw / 2 < 880)) continue;
        const near = (ox, oy, ow) => Math.max(0, 1 - Math.max(Math.abs(tx - ox) / ((lw + ow) / 2 + 30), Math.abs(ty - oy) / 130)), cost = done.reduce((c, o) => c + near(o.tx, o.ty, o.lw) * 40, 0) + marked.reduce((c, o) => c + near(...o.c, 150) * 16, 0) + d / 240 + Math.abs(ty - 575) / -900;
        if (!best || cost < best.cost) best = {k: q.name, i: names.indexOf(q.name), x, y, tx, ty, lw, cost}; }
      if (best) done.push(best); });
    return done;
  }, [names.join()]);
  return (
    <AbsoluteFill>
      <Page bg={bg} main={main} n={n} frames={frames} push={0.04} scraps={false} />
      <Svg><g transform={`translate(960 600) scale(${up}) rotate(${(1 - up) * 14 - 1}) translate(-960 -600)`}>
        <g transform="translate(16 18)">{SHAPES.map((s) => <path key={s.name} d={s.d} fill="rgba(20,19,28,.85)" stroke="rgba(20,19,28,.85)" strokeWidth={12} />)}</g>
        {SHAPES.map((s) => <path key={s.name} d={s.d} fill={PAPER} stroke={PAPER} strokeWidth={13} strokeLinejoin="round" />)}
        {SHAPES.map((s) => <path key={s.name} d={s.d} fill={PAPER} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />)}
        {SHAPES.filter((s) => highlight[s.name]).map((s) => { const i = names.indexOf(s.name), p = pop(t - at[i], 13, 6); return t < at[i] ? null : <g key={s.name} transform={`translate(${s.c[0]} ${s.c[1]}) scale(${0.6 + 0.42 * p}) translate(${-s.c[0]} ${-s.c[1]})`}><path d={s.d} fill={TONE[highlight[s.name]]} transform="translate(5 4)" /><Ink d={s.d} hatch="rgba(20,19,28,.32)" seed={seed + i} w={5} roughness={0.7} /></g>; })}
      </g></Svg>
      {spots.map(({k, i, x, y, tx, ty, lw}) => { const d = Math.hypot(tx - x, ty - y), ux = (x - tx) / d, uy = (y - ty) / d, g = Math.min((lw / 2 + 20) / Math.max(0.01, Math.abs(ux)), 74 / Math.max(0.01, Math.abs(uy))); return <React.Fragment key={k}><Strip text={k} size={60} at={at[i] + 0.3} how="pop" rot={i % 2 ? -3 : 3} seed={seed + i} style={{left: tx - lw / 2, top: ty - 48}} /><Svg><Arrow from={[tx + ux * g, ty + uy * g]} to={[x - ux * 16, y - uy * 16]} at={at[i] + 0.55} seed={seed + i} color={INK} w={12} /></Svg><Sfx id="pop-medium-in" at={at[i]} vol={0.32} /></React.Fragment>; })}
      <Heading text={title} seed={seed} page={bg} />
    </AbsoluteFill>
  );
};
const LANDS = feature(world, world.objects.countries).features;
export const Front = ({title, bbox, countries = {}, points = [], arrows = [], frames, n, main, cues}) => {
  const seed = n + 1, t = useClock(), [w, s, e, nn] = bbox, at = useCues(cues, Math.max(1, arrows.length), frames, 0.9);
  const [proj, shapes] = useMemo(() => { const p = geoMercator().fitExtent([[0, 0], [1920, 1080]], {type: "MultiPoint", coordinates: [[w, s], [e, s], [e, nn], [w, nn]]}).clipExtent([[-90, -90], [2010, 1170]]), g = geoPath(p); return [p, LANDS.map((l) => ({name: l.properties.name, d: g(l)})).filter((l) => l.d)]; }, [bbox.join()]);
  return (
    <AbsoluteFill>
      <><Sheet name="sky" n={n} />
        <Svg><g transform="translate(9 11)">{shapes.map((l, i) => <path key={i} d={l.d} fill="rgba(20,19,28,.45)" />)}</g>
          {shapes.map((l, i) => { const c = countries[l.name], p = c ? out(run(t - 0.3, 0.35)) : 0; return <g key={i}><path d={l.d} fill={PAPER} stroke={INK} strokeWidth={3.4} strokeLinejoin="round" />{c && p > 0 && <><path d={l.d} fill={TONE[c]} opacity={p} transform="translate(5 4)" /><path d={l.d} fill="none" stroke={INK} strokeWidth={4.5} /></>}</g>; })}
          {arrows.map((a, i) => <Arrow key={i} from={proj(a.from)} to={proj(a.to)} at={at[i]} dur={0.7} w={Math.max(13, Math.min(30, Math.hypot(proj(a.from)[0] - proj(a.to)[0], proj(a.from)[1] - proj(a.to)[1]) * 0.13))} color={TONE[a.tone] === TONE.teal ? COLOR.mat : TONE[a.tone]} seed={seed + i} bow={0.16} />)}
          {points.map((q, i) => { const [x, y] = proj([q.lon, q.lat]), u = t - 0.35 - i * 0.12; return u < 0 ? null : <g key={i} transform={`translate(${x} ${y}) scale(${pop(u + 0.04)})`}><circle r={15} fill={COLOR.tomato} stroke={INK} strokeWidth={6} /><T x={28} y={15} size={46} a="start" line={PAPER}>{q.label}</T></g>; })}
        </Svg></>
      <Heading text={title} seed={seed} page="sky" />
      <Focus push={0.05} /><Sfx id="props-page-turn" at={0} vol={0.3} />
    </AbsoluteFill>
  );
};

// ---------- thumbnail ----------
export const Thumb = ({thumb = [], cut, cw, ch, touch = {}, img, iw, ih, bg = "sun"}) => {
  const k = cut ? Math.min(1010 / ch, 1240 / cw) : 1, w = cw * k, h = ch * k, x = touch.left ? -46 * k : 1920 - w + (touch.right ? 46 * k : -40), right = !touch.left;
  return (
    <Past.Provider value={9}><AbsoluteFill>
      <Sheet name={bg} /><Dots color="rgba(20,19,28,.4)" from={right ? "right" : "left"} o={0.4} />
      <Svg><Cut fill={COLOR.tomato} d={star(cut ? x + w / 2 : 1200, 560, 760, 560, 17, 3)} shadow={18} /></Svg>
      {cut ? <Img src={staticFile(cut)} style={{position: "absolute", left: x, top: touch.bottom ? 1090 - h : 1040 - h, width: w}} /> : img && <Print img={img} w={1240} h={(1240 * ih) / iw} x={1190} y={540} rot={3} seed={3} />}
      <div style={{position: "absolute", [right ? "left" : "right"]: 60, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 26, alignItems: right ? "flex-start" : "flex-end"}}>
        {thumb.map((l, i) => <Strip key={i} text={l} size={fit(l, 260, 1240)} bg={[INK, PAPER, COLOR.sky][i % 3]} fg={i % 3 ? INK : PAPER} hot={COLOR.sun} seed={i + 2} rot={[-3, 2, -2][i % 3]} style={{position: "relative"}} shadow={16} />)}
      </div>
    </AbsoluteFill></Past.Provider>
  );
};
export const SCENES = {photo: Photo, card: Card, chapter: Chapter, quote: Quote, stat: Stat, bars: Bars, blocks: Blocks, squares: Squares, line: Line, share: Share, picto: Picto, timeline: Timeline, list: List, map: Map, front: Front};
