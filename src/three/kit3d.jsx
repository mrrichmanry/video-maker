import React, {useMemo} from "react";
import * as THREE from "three";
import {Font} from "three/examples/jsm/loaders/FontLoader.js";
import {TextGeometry} from "three/examples/jsm/geometries/TextGeometry.js";
import anton from "./fonts/anton.json";

export const FONT = new Font(anton);
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const span = (f, a, b) => ease(clamp01((f - a) / (b - a)));

// solid extruded title, centred on its own origin
export const Title3D = ({text, size = 1, depth = 0.25, bevel = 0.03, color = "#F3EFE6", metal = 0.2, rough = 0.35, emissive = "#000000", ei = 0, ...rest}) => {
  const geo = useMemo(() => {
    const g = new TextGeometry(text, {font: FONT, size, depth, curveSegments: 6, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelSegments: 3});
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2);
    return g;
  }, [text, size, depth, bevel]);
  return <mesh geometry={geo} castShadow receiveShadow {...rest}><meshStandardMaterial color={color} metalness={metal} roughness={rough} emissive={emissive} emissiveIntensity={ei} /></mesh>;
};

// deterministic random
export const rand = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// a cloud of glowing points that drifts; positions come from the frame, never from time
export const Dust = ({count = 1200, spread = 40, f = 0, color = "#FFD27A", size = 0.06, speed = 0.002, seed = 7}) => {
  const base = useMemo(() => { const r = rand(seed), a = new Float32Array(count * 3); for (let i = 0; i < a.length; i++) a[i] = (r() - 0.5) * spread; return a; }, [count, spread, seed]);
  const pos = useMemo(() => new Float32Array(count * 3), [count]);
  for (let i = 0; i < count; i++) { pos[i * 3] = base[i * 3] + Math.sin(f * speed * 7 + i) * 0.3; pos[i * 3 + 1] = base[i * 3 + 1] + ((f * speed * spread + i * 0.37) % spread) * 0.05; pos[i * 3 + 2] = base[i * 3 + 2]; }
  return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} count={count} array={pos} itemSize={3} needsUpdate /></bufferGeometry><pointsMaterial color={color} size={size} sizeAttenuation transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
};
