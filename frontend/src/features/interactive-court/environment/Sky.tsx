// Cielo notturno estivo: gradiente, stelle discrete, luna.
import { useEffect, useMemo } from "react";
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, PointsMaterial, ShaderMaterial,
} from "three";
import { mulberry32 } from "./bake";
import { PALETTE } from "./palette";

const skyMaterial = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  uniforms: {
    top: { value: new Color(PALETTE.skyTop) },
    mid: { value: new Color(PALETTE.skyHorizon) },
    low: { value: new Color(PALETTE.fog) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    uniform vec3 top; uniform vec3 mid; uniform vec3 low;
    void main() {
      float h = normalize(vDir).y;
      vec3 c = mix(low, mid, smoothstep(0.0, 0.14, h));
      c = mix(c, top, smoothstep(0.14, 0.6, h));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

const starMaterial = new PointsMaterial({
  color: "#cfe0ff", size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.75,
  depthWrite: false, fog: false, blending: AdditiveBlending,
});

export function Sky({ stars }: { stars: number }) {
  const starGeo = useMemo(() => {
    const rand = mulberry32(21);
    const pos = new Float32Array(stars * 3);
    for (let i = 0; i < stars; i++) {
      const a = rand() * Math.PI * 2;
      const y = 0.16 + rand() * rand() * 0.84;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3));
    return g;
  }, [stars]);
  useEffect(() => () => starGeo.dispose(), [starGeo]);

  return (
    <group>
      <mesh material={skyMaterial} renderOrder={-2}>
        <sphereGeometry args={[400, 24, 16]} />
      </mesh>
      <points geometry={starGeo} material={starMaterial} />
      {/* luna: alta sopra il lato alberi */}
      <mesh position={[-110, 120, 260]}>
        <sphereGeometry args={[7, 20, 14]} />
        <meshBasicMaterial color="#f4f0d8" fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
