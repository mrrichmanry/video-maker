import React from "react";
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from "remotion";
import {ThreeCanvas} from "@remotion/three";
import {EffectComposer, Bloom, Vignette} from "@react-three/postprocessing";
import {Title3D, Dust, span, lerp} from "./kit3d";

const Cam = ({f}) => null;
export const Test3D = () => {
  const f = useCurrentFrame(), {width, height} = useVideoConfig();
  const t = span(f, 0, 60), z = lerp(14, 7, t), x = Math.sin(f / 60) * 2;
  return (
    <AbsoluteFill style={{background: "#0B0D16"}}>
      <ThreeCanvas width={width} height={height} shadows camera={{fov: 35, position: [x, 1.2, z]}} gl={{antialias: true}} onCreated={({camera}) => camera.lookAt(0, 0, 0)}>
        <color attach="background" args={["#0B0D16"]} />
        <fog attach="fog" args={["#0B0D16", 10, 40]} />
        <ambientLight intensity={0.25} />
        <spotLight position={[5, 8, 6]} angle={0.5} penumbra={0.6} intensity={180} castShadow shadow-mapSize={[1024, 1024]} color="#FFE6C0" />
        <pointLight position={[-6, 2, -3]} intensity={60} color="#4E7BFF" />
        <group rotation={[0, (1 - t) * 0.9, 0]} position={[0, lerp(-3, 0, t), 0]}>
          <Title3D text="2027" size={1.6} depth={0.5} color="#F2B544" metal={0.7} rough={0.25} />
        </group>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.3, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#141826" roughness={0.9} /></mesh>
        <Dust f={f} />
        <EffectComposer><Bloom intensity={0.9} luminanceThreshold={0.6} mipmapBlur /><Vignette darkness={0.6} /></EffectComposer>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
