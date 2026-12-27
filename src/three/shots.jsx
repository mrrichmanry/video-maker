// Real 3D shots, drawn by three.js in software WebGL: lit, shadowed, with depth, glow and a moving camera.
// Everything is a function of the frame, so any frame renders the same on any machine.
import React, {useContext, useEffect, useMemo} from "react";
import * as THREE from "three";
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {useThree} from "@react-three/fiber";
import {EffectComposer, Bloom, Vignette} from "@react-three/postprocessing";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";
import {FPS, Probe, Sfx} from "../kit";
import {Title3D, rand, ease, clamp01, lerp, span} from "./kit3d";

const BG = "#07080D", GOLD = "#F2B544", TEXT = "#F3EFE6", RED = "#E4572E", TEAL = "#4FB3A9", INK = "#6C93F0";
export const TONE3 = {gold: GOLD, red: RED, teal: TEAL, ink: INK, white: TEXT};
const SANS = '"Inter Variable"';

// image-based light, so metal and glass have something to reflect
const Env = () => {
  const {gl, scene} = useThree();
  useEffect(() => { const pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = env; scene.environmentIntensity = 0.55; return () => { env.dispose(); pm.dispose(); }; }, [gl, scene]);
  return null;
};
// the camera looks where it is told every frame
const Cam = ({pos, look = [0, 0, 0], fov = 35, roll = 0}) => {
  const {camera} = useThree();
  camera.position.set(...pos); camera.fov = fov; camera.up.set(Math.sin(roll), Math.cos(roll), 0); camera.lookAt(...look); camera.updateProjectionMatrix();
  return null;
};
const Floor = ({y = -1.4, color = "#10131C"}) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow><planeGeometry args={[200, 200]} /><meshStandardMaterial color={color} roughness={0.55} metalness={0.35} /></mesh>
);
const Lights = ({key1 = "#FFE6C0", rim = "#4E7BFF", k = 1}) => (
  <>
    <ambientLight intensity={0.12} />
    <spotLight position={[6, 10, 8]} angle={0.55} penumbra={0.7} intensity={260 * k} castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} color={key1} />
    <pointLight position={[-8, 3, -4]} intensity={90 * k} color={rim} />
    <pointLight position={[0, -1, 6]} intensity={20 * k} color="#ffffff" />
  </>
);
// bright things glow, the edges darken
const Look = ({bloom = 1}) => <EffectComposer multisampling={0}><Bloom intensity={0.85 * bloom} luminanceThreshold={0.72} luminanceSmoothing={0.2} mipmapBlur /><Vignette darkness={0.62} offset={0.28} /></EffectComposer>;

// drifting motes of light all around
const Motes = ({f, count = 900, spread = 50, color = "#FFD27A", size = 0.05, seed = 3, y0 = -2}) => {
  const base = useMemo(() => { const r = rand(seed), a = new Float32Array(count * 3); for (let i = 0; i < count; i++) { a[i * 3] = (r() - 0.5) * spread; a[i * 3 + 1] = y0 + r() * spread * 0.4; a[i * 3 + 2] = (r() - 0.5) * spread; } return a; }, [count, spread, seed, y0]);
  const pos = useMemo(() => new Float32Array(count * 3), [count]);
  for (let i = 0; i < count; i++) { pos[i * 3] = base[i * 3] + Math.sin(f * 0.01 + i) * 0.4; pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(f * 0.013 + i * 1.7) * 0.3 + f * 0.004; pos[i * 3 + 2] = base[i * 3 + 2]; }
  return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} needsUpdate /></bufferGeometry><pointsMaterial color={color} size={size} sizeAttenuation transparent opacity={0.8} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
};
// a burst of sparks that rise, open and fall, from time t0 (seconds)
const Burst = ({t, t0, at = [0, 2, 0], count = 700, color = GOLD, seed = 1, power = 5}) => {
  const dirs = useMemo(() => { const r = rand(seed), a = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const u = r() * 2 - 1, th = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), v = 0.55 + r() * 0.45; a[i * 4] = s * Math.cos(th) * v; a[i * 4 + 1] = u * v; a[i * 4 + 2] = s * Math.sin(th) * v; a[i * 4 + 3] = r(); } return a; }, [count, seed]);
  const pos = useMemo(() => new Float32Array(count * 3), [count]), dt = t - t0;
  if (dt < 0) return null;
  const open = 1 - Math.exp(-dt * 3.2);
  for (let i = 0; i < count; i++) { pos[i * 3] = at[0] + dirs[i * 4] * power * open; pos[i * 3 + 1] = at[1] + dirs[i * 4 + 1] * power * open - 1.1 * dt * dt; pos[i * 3 + 2] = at[2] + dirs[i * 4 + 2] * power * open; }
  return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} needsUpdate /></bufferGeometry><pointsMaterial color={color} size={0.09} sizeAttenuation transparent opacity={Math.max(0, 1 - dt / 2.4)} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
};

// flat text on top, for the words that must stay sharp
const Kicker = ({text, t, at = 0.2}) => text ? (
  <div style={{position: "absolute", left: 150, top: 104, font: `700 34px/1 ${SANS}`, letterSpacing: "0.16em", textTransform: "uppercase", color: GOLD, opacity: clamp01((t - at) / 0.4), transform: `translateY(${(1 - ease(clamp01((t - at) / 0.6))) * 20}px)`}}>
    <span style={{display: "inline-block", width: 54 * ease(clamp01((t - at) / 0.6)), height: 4, background: GOLD, verticalAlign: "middle", marginRight: 18}} />{text}
  </div>) : null;
const Under = ({text, t, at}) => text ? (
  <div style={{position: "absolute", left: 0, right: 0, bottom: 70, padding: "26px 0 30px", textAlign: "center", font: `600 54px/1.2 ${SANS}`, color: "rgba(243,239,230,.92)", background: "linear-gradient(transparent, rgba(7,8,13,.72) 40%)", textShadow: "0 6px 30px rgba(0,0,0,.8)", opacity: clamp01((t - at) / 0.4), transform: `translateY(${(1 - ease(clamp01((t - at) / 0.7))) * 26}px)`}}>{text}</div>) : null;

const at = (cues, i, fallback) => (cues && cues[i] != null ? cues[i] : fallback);

// ---------- the shots ----------
// numbers fly out of the dark, one after another, and the last word lands with a burst
const Countdown = ({f, t, d, from = 10, to = 1, word = "", tone = "gold", cues}) => {
  const nums = []; for (let k = from; from > to ? k >= to : k <= to; k += from > to ? -1 : 1) nums.push(String(k));
  const end = at(cues, 0, d * 0.62), gap = 9, travel = ease(clamp01(t / end)), z = lerp(10, -(nums.length - 1) * gap + 12, travel), land = span(t, end, end + 1.0);
  return (
    <>
      <Cam pos={[Math.sin(t * 0.5) * 1.2, 0.6 + Math.sin(t * 0.7) * 0.3, z]} look={[0, 0.2, z - 10]} fov={40} roll={Math.sin(t * 0.6) * 0.04} />
      {nums.map((n, i) => (
        <group key={i} position={[(i === nums.length - 1 ? 0 : i % 2 ? 2.6 : -2.6), Math.sin(i) * 0.4 + (i === nums.length - 1 ? land * 6 : 0), -i * gap]} rotation={[0, (i % 2 ? -1 : 1) * 0.3 + (i === nums.length - 1 ? land * 3 : 0), 0]} scale={i === nums.length - 1 ? 1 - land : 1} visible={i < nums.length - 1 || land < 1}>
          <Title3D text={n} size={2.2} depth={0.6} color={i === nums.length - 1 ? TONE3[tone] : "#C9CEDA"} metal={0.85} rough={0.22} emissive={TONE3[tone]} ei={i === nums.length - 1 ? 0.25 : 0.03} />
        </group>
      ))}
      {word && land > 0 && <group position={[0, lerp(-5, 0.3, land), -(nums.length - 1) * gap - 2]} rotation={[lerp(-0.8, 0, land), 0, 0]} scale={lerp(0.4, 1, land)}>
        <Title3D text={word} size={2.4} depth={0.7} color={TONE3[tone]} metal={0.9} rough={0.18} emissive={TONE3[tone]} ei={0.35} />
      </group>}
      <Burst t={t} t0={end + 0.5} at={[0, 1, -(nums.length - 1) * gap - 7]} power={7} />
      <Burst t={t} t0={end + 0.8} at={[-5, 3, -(nums.length - 1) * gap - 10]} color={RED} seed={5} power={4} />
      <Burst t={t} t0={end + 1.1} at={[5, 3.5, -(nums.length - 1) * gap - 11]} color={TEAL} seed={9} power={4} />
      <Motes f={f} spread={90} />
      <fog attach="fog" args={[BG, 6, 34]} />
    </>
  );
};

// a ring of tiles turns: first one name faces us, then another takes its place
const Dial = ({t, d, labels = [], first = 0, then, tone = "gold", cues}) => {
  const n = labels.length, R = n * 0.62, step = (Math.PI * 2) / n, turn = then == null ? 0 : span(t, at(cues, 0, d * 0.45), at(cues, 0, d * 0.45) + 1.6);
  const target = then == null ? first : then, angle = -(lerp(first, first + ((target - first + n) % n > n / 2 ? (target - first) % n - (target - first > 0 ? n : 0) : (target - first + n) % n), turn)) * step;
  const hi = turn < 0.5 ? first : target, intro = span(t, 0, 1.4);
  return (
    <>
      <Cam pos={[Math.sin(t * 0.25) * 3, lerp(9, 3.2, intro), lerp(R + 16, R + 9, intro)]} look={[0, 0.6, R - 1]} fov={34} />
      <group rotation={[0, angle + (1 - intro) * 1.2, 0]}>
        {labels.map((l, i) => {
          const a = i * step, on = i === hi;
          return (
            <group key={i} position={[Math.sin(a) * R, on ? 0.35 + Math.sin(t * 3) * 0.05 : 0, Math.cos(a) * R]} rotation={[0, a, 0]}>
              <mesh castShadow receiveShadow position={[0, 0.9, -0.12]}><boxGeometry args={[2.3, 2.6, 0.2]} /><meshStandardMaterial color={on ? TONE3[tone] : "#1C2130"} metalness={on ? 0.8 : 0.3} roughness={on ? 0.25 : 0.5} emissive={on ? TONE3[tone] : "#000"} emissiveIntensity={on ? 0.35 : 0} /></mesh>
              <group position={[0, 0.9, 0.05]}><Title3D text={l} size={0.62} depth={0.1} bevel={0.01} color={on ? "#1A1206" : TEXT} metal={0.1} rough={0.6} /></group>
            </group>
          );
        })}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, 0]} receiveShadow><ringGeometry args={[R - 1.5, R + 1.5, 96]} /><meshStandardMaterial color="#161A26" metalness={0.6} roughness={0.4} /></mesh>
      <Floor y={-0.45} />
      <fog attach="fog" args={[BG, 12, 40]} />
    </>
  );
};

// a number counts up while cubes of days rain down and pile into a tower
const Pile = ({f, t, d, from = 0, value = 100, label = "", tone = "gold", cues}) => {
  const go = at(cues, 0, 0.6), p = ease(clamp01((t - go) / Math.max(2, d * 0.55))), shown = String(Math.round(lerp(from, value, p)));
  const cubes = 150, falling = Math.floor(cubes * p), r = useMemo(() => rand(11), []), spots = useMemo(() => Array.from({length: cubes}, (_, i) => [((i % 10) - 4.5) * 0.62 + (r() - 0.5) * 0.05, Math.floor(i / 30) * 0.62, ((Math.floor(i / 10) % 3) - 1) * 0.62 + (r() - 0.5) * 0.05]), [r]);
  return (
    <>
      <Cam pos={[lerp(-8, 6, ease(clamp01(t / d))), lerp(3.5, 5.5, ease(clamp01(t / d))), lerp(15, 12.5, ease(clamp01(t / d)))]} look={[0.5, 1.6, 0]} fov={40} />
      <group position={[-3.6, 0, 0.5]} rotation={[0, 0.35, 0]}>
        {spots.slice(0, Math.min(cubes, falling + 6)).map(([x, y, z], i) => {
          const born = go + (i / cubes) * Math.max(2, d * 0.55), q = ease(clamp01((t - born) / 0.45));
          return <mesh key={i} castShadow receiveShadow position={[x, lerp(y + 9, y - 1.12, q), z]} rotation={[(1 - q) * 2, (1 - q) * 1.5, 0]}><boxGeometry args={[0.56, 0.56, 0.56]} /><meshStandardMaterial color={i >= cubes * (365 / Math.max(value, 1)) && value > 365 ? TONE3[tone] : "#BFC6D6"} metalness={0.5} roughness={0.35} emissive={i >= cubes * (365 / Math.max(value, 1)) && value > 365 ? TONE3[tone] : "#000"} emissiveIntensity={0.25} /></mesh>;
        })}
      </group>
      <group position={[3.6, 3.2, 0]} rotation={[0, -0.25, 0]}><Title3D text={shown} size={2.1} depth={0.6} color={TONE3[tone]} metal={0.9} rough={0.2} emissive={TONE3[tone]} ei={0.2} /></group>
      <group position={[3.6, 1.4, 0.2]} rotation={[0, -0.25, 0]}>{label && <Title3D text={label} size={0.5} depth={0.12} bevel={0.01} color={TEXT} metal={0.2} rough={0.5} />}</group>
      <Floor />
      <Motes f={f} spread={40} size={0.04} />
      <fog attach="fog" args={[BG, 10, 38]} />
    </>
  );
};

// a month laid out as tiles; some days drop away into the dark and the rest close the gap
const Calendar = ({t, d, month = "", days = 30, weekday = 0, gone = [], tone = "red", cues}) => {  // weekday: 0 = the 1st is a Sunday
  const drop = at(cues, 0, d * 0.35), close = at(cues, 1, drop + 2.4), lost = new Set(gone.length === 2 ? Array.from({length: gone[1] - gone[0] + 1}, (_, i) => gone[0] + i) : gone);
  const after = []; for (let k = 1; k <= days; k++) if (!lost.has(k)) after.push(k);
  const cellOf = (idx) => [((idx + weekday) % 7) * 1.5 - 4.5, -Math.floor((idx + weekday) / 7) * 1.5 + 2.6];
  const c = span(t, close, close + 1.3), intro = span(t, 0, 1.2);
  return (
    <>
      <Cam pos={[lerp(-5, 3, ease(clamp01(t / d))), lerp(3.5, 1.2, intro), lerp(19, 15, ease(clamp01(t / d)))]} look={[0, 0.2, 0]} fov={40} />
      <group rotation={[-0.18, 0, 0]}>
        {month && <group position={[0, 4.6, 0]}><Title3D text={month} size={0.9} depth={0.2} color={TEXT} metal={0.4} rough={0.35} /></group>}
        {Array.from({length: days}, (_, i) => {
          const k = i + 1, isLost = lost.has(k), j = after.indexOf(k), [x0, y0] = cellOf(i), [x1, y1] = j >= 0 ? cellOf(j) : [x0, y0];
          const r = rand(k * 7)(), q = isLost ? ease(clamp01((t - drop - r * 0.6) / 1.4)) : 0, x = lerp(x0, x1, c), y = lerp(y0, y1, c) - q * q * 14, born = span(t, i * 0.025, i * 0.025 + 0.6);
          const color = isLost ? TONE3[tone] : k === after[after.indexOf(k)] && lost.size && (k === Math.min(...lost) - 1 || k === Math.max(...lost) + 1) ? GOLD : "#D9DEE8";
          return (
            <group key={k} position={[x, y, lerp(-6, 0, born) + q * 4]} rotation={[q * 3 * (r - 0.3), q * 2 * (r - 0.5), q * 1.5]}>
              <mesh castShadow receiveShadow><boxGeometry args={[1.32, 1.32, 0.18]} /><meshStandardMaterial color={color} metalness={0.25} roughness={0.4} emissive={isLost ? TONE3[tone] : "#000"} emissiveIntensity={isLost ? 0.3 : 0} transparent opacity={born} /></mesh>
              <group position={[0, 0, 0.12]}><Title3D text={String(k)} size={0.5} depth={0.06} bevel={0} color="#141824" metal={0} rough={0.8} /></group>
            </group>
          );
        })}
      </group>
      <mesh position={[0, 0, -1.2]} receiveShadow><planeGeometry args={[60, 40]} /><meshStandardMaterial color="#0E111A" roughness={0.9} /></mesh>
    </>
  );
};

// a lit crystal ball slides down its pole over a city of lit windows; at the bottom the sky opens up
const Ball = ({f, t, d, word = "", tone = "gold", cues}) => {
  const end = at(cues, 0, d * 0.7), q = ease(clamp01(t / end)), y = lerp(7.5, 2.2, q), town = useMemo(() => { const r = rand(4); return Array.from({length: 60}, () => [(r() - 0.5) * 50, 1.5 + r() * 9, -8 - r() * 30, 1.5 + r() * 2.5, 1.5 + r() * 2.5, r()]); }, []);
  const win = useMemo(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d"), r = rand(8); g.fillStyle = "#0A0C14"; g.fillRect(0, 0, 64, 128); for (let yy = 4; yy < 128; yy += 8) for (let xx = 4; xx < 64; xx += 8) if (r() < 0.45) { g.fillStyle = r() < 0.7 ? "#FFD58A" : "#9FC4FF"; g.fillRect(xx, yy, 4, 5); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }, []);
  const land = span(t, end, end + 0.9);
  return (
    <>
      <Cam pos={[Math.sin(t * 0.2) * 4 + 2, lerp(2, 4.5, q), lerp(16, 10, q)]} look={[0, lerp(6.5, 3.2, q), 0]} fov={38} />
      {town.map(([x, h, z, w, dd, r], i) => <mesh key={i} position={[x, h / 2 - 1.4, z]} castShadow receiveShadow><boxGeometry args={[w, h + 2, dd]} /><meshStandardMaterial color="#141826" map={win} emissiveMap={win} emissive="#ffffff" emissiveIntensity={0.9 + r * 0.6} roughness={0.7} /></mesh>)}
      <mesh position={[0, 3.6, -1]} castShadow><cylinderGeometry args={[0.08, 0.1, 10.5, 16]} /><meshStandardMaterial color="#9AA3B5" metalness={0.9} roughness={0.25} /></mesh>
      <group position={[0, y, -0.2]} rotation={[0, t * 0.8, 0]}>
        <mesh castShadow><icosahedronGeometry args={[1.05, 2]} /><meshStandardMaterial color="#DDE6FF" metalness={0.95} roughness={0.08} flatShading emissive={TONE3[tone]} emissiveIntensity={0.5 + 0.4 * Math.sin(t * 6) ** 2 + land * 1.5} /></mesh>
        <pointLight intensity={40 + land * 120} distance={14} color={TONE3[tone]} />
      </group>
      {word && land > 0 && <group position={[0, lerp(1, 5.3, land), 2.5]} scale={lerp(0.3, 1, land)}><Title3D text={word} size={1.5} depth={0.45} color={TONE3[tone]} metal={0.9} rough={0.18} emissive={TONE3[tone]} ei={0.45} /></group>}
      <Burst t={t} t0={end + 0.2} at={[-4, 8, -6]} seed={2} power={5} />
      <Burst t={t} t0={end + 0.45} at={[4.5, 9, -7]} color={RED} seed={3} power={5} />
      <Burst t={t} t0={end + 0.7} at={[0, 10.5, -10]} color={TEAL} seed={4} power={6} />
      <Burst t={t} t0={end + 1.0} at={[-7, 10, -12]} color={INK} seed={6} power={5} />
      <Floor color="#0C0F17" />
      <Motes f={f} spread={60} size={0.04} color="#9FC4FF" />
      <fog attach="fog" args={[BG, 14, 50]} />
    </>
  );
};


// a big solid number rises out of the floor and counts up; its label settles under it
const NumberShot = ({f, t, d, from = 0, value = 0, prefix = "", suffix = "", label = "", tone = "gold", cues}) => {
  const go = Math.max(0.3, at(cues, 0, 0.4) - 0.5), p = ease(clamp01((t - go) / Math.max(1.2, Math.min(2.6, d * 0.35)))), rise = span(t, go, go + 1.0), lab = span(t, go + 0.6, go + 1.6);
  const shown = prefix + Math.round(lerp(from, value, p)).toLocaleString("en-US") + suffix, w = shown.length;
  const size = w > 9 ? 1.55 : w > 6 ? 1.95 : 2.4, done = span(t, go + Math.max(1.2, Math.min(2.6, d * 0.35)), go + Math.max(1.2, Math.min(2.6, d * 0.35)) + 0.5);
  return (
    <>
      <Cam pos={[lerp(-3.5, 3.2, ease(clamp01(t / d))), lerp(0.8, 2.2, ease(clamp01(t / d))), lerp(13.5, 11.2, ease(clamp01(t / d)))]} look={[0, 1.0, 0]} fov={38} roll={Math.sin(t * 0.5) * 0.015} />
      <group position={[0, lerp(-3.2, 1.6, rise), 0]} rotation={[lerp(-0.5, 0, rise), Math.sin(t * 0.35) * 0.08, 0]} visible={rise > 0}>
        <Title3D text={shown} size={size} depth={0.65} color={TONE3[tone]} metal={0.9} rough={0.18} emissive={TONE3[tone]} ei={0.12 + done * 0.22} />
      </group>
      {label && <group position={[0, lerp(-1.2, -0.25, lab), 0.6]} scale={lerp(0.85, 1, lab)} visible={lab > 0}><Title3D text={label.toUpperCase()} size={0.5} depth={0.1} bevel={0.01} color="#CFCAC0" metal={0.3} rough={0.5} /></group>}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.35, 0]}><ringGeometry args={[4.6, 4.75, 128]} /><meshBasicMaterial color={TONE3[tone]} transparent opacity={0.35 * done} /></mesh>
      <Burst t={t} t0={go + Math.max(1.2, Math.min(2.6, d * 0.35))} at={[0, 1.6, -2]} color={TONE3[tone]} count={420} power={4.5} seed={13} />
      <Floor color="#08090F" />
      <Motes f={f} spread={40} size={0.04} />
      <fog attach="fog" args={[BG, 9, 36]} />
    </>
  );
};

// two lines of solid letters: the first slides in, the second rises out of the floor in the tone colour
const Words = ({f, t, d, top = "", big = "", tone = "gold", cues}) => {
  const a1 = span(t, 0.05, 0.9), a2 = span(t, Math.max(0.5, at(cues, 0, 0.6) - 0.35), Math.max(0.5, at(cues, 0, 0.6) - 0.35) + 0.9), longest = Math.max(top.length, big.length);
  const s1 = longest > 16 ? 0.95 : longest > 11 ? 1.2 : 1.45, s2 = big.length > 16 ? 1.05 : big.length > 11 ? 1.35 : 1.75;
  return (
    <>
      <Cam pos={[lerp(2.6, -2.2, ease(clamp01(t / d))), lerp(1.2, 1.9, ease(clamp01(t / d))), lerp(13, 11, ease(clamp01(t / d)))]} look={[0, 1.0, 0]} fov={38} roll={Math.sin(t * 0.45) * 0.012} />
      {top && <group position={[lerp(-6, 0, a1), 2.35, 0]} rotation={[0, lerp(0.6, 0, a1), 0]} visible={a1 > 0}><Title3D text={top} size={s1} depth={0.35} color="#BDB8AE" metal={0.35} rough={0.42} /></group>}
      {big && <group position={[0, lerp(-2.6, top ? 0.25 : 1.2, a2), 0.4]} rotation={[lerp(-0.7, 0, a2), 0, 0]} visible={a2 > 0}><Title3D text={big} size={s2} depth={0.55} color={TONE3[tone]} metal={0.9} rough={0.18} emissive={TONE3[tone]} ei={0.16 + 0.12 * a2} /></group>}
      <Floor color="#08090F" />
      <Motes f={f} spread={45} size={0.04} seed={7} />
      <fog attach="fog" args={[BG, 9, 36]} />
    </>
  );
};

const SHOTS = {countdown: Countdown, dial: Dial, pile: Pile, calendar: Calendar, ball: Ball, number: NumberShot, words: Words};
const SOUND = {countdown: ["appear-burst", 0.1], dial: ["whoosh-fast-soft", 0.3], pile: ["data-number-land", 1], calendar: ["impact-medium-soft", 1.2], ball: ["impact-medium-soft", 0.5], number: ["data-number-land", 1.4], words: ["whoosh-fast-soft", 0.1]};

export const Three = ({shot, kicker, line, frames, n, cues = [], ...rest}) => {
  const f = useCurrentFrame(), {width, height} = useVideoConfig(), t = f / FPS, d = frames / FPS, probe = useContext(Probe), Shot = SHOTS[shot];
  if (!Shot) throw new Error(`Unknown 3D shot: ${shot}`);
  const sounds = SOUND[shot] ? <Sfx id={SOUND[shot][0]} at={SOUND[shot][1]} vol={0.22} /> : null;
  if (probe) return <><i data-f={f} data-n={n} data-shot={shot} />{sounds}</>; // every frame of a 3D shot is its own picture
  return (
    <AbsoluteFill style={{background: BG}}>
      <ThreeCanvas width={width} height={height} shadows linear={false} gl={{antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.ACESFilmicToneMapping}} camera={{fov: 35, near: 0.1, far: 200, position: [0, 2, 12]}}>
        <color attach="background" args={[BG]} />
        <Env /><Lights />
        <Shot f={f} t={t} d={d} cues={cues} {...rest} />
        <Look />
      </ThreeCanvas>
      <Kicker text={kicker} t={t} />
      <Under text={line} t={t} at={at(cues, 1, d * 0.5)} />
      {sounds}
    </AbsoluteFill>
  );
};
