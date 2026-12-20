// Renderer for cinematic layouts: one merged mesh per material (few draw calls), world-scaled
// procedural textures, PBR reflections from a generated environment map, contact shading and particles.
import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MATERIALS, type Layout, type Prim } from './layout';

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  ball: new THREE.SphereGeometry(1, 20, 14),
  cone: new THREE.ConeGeometry(1, 1, 18),
};

function noise(i: number) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

const textures = new Map<string, THREE.CanvasTexture>();
/** Grey-scale detail map (multiplied by the material colour). Deterministic. */
function texture(kind: string): THREE.CanvasTexture | null {
  if (kind === 'none' || kind === 'glow') return null;
  let t = textures.get(kind);
  if (t) return t;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grey = (v: number) => `rgb(${v},${v},${v})`;
  g.fillStyle = grey(236); g.fillRect(0, 0, S, S);
  const grain = kind === 'plaster' ? 12 : kind === 'marble' ? 8 : kind === 'metalgrain' ? 5 : kind === 'ceramic' ? 4 : kind === 'rubber' ? 18 : kind === 'foliage' ? 34 : 28;
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = grey(236 - Math.floor(noise(i) * grain));
    const s = kind === 'ground' || kind === 'concrete' ? 4 : 2;
    g.fillRect(noise(i + 1) * S, noise(i + 2) * S, s, s);
  }
  g.fillStyle = g.strokeStyle = grey(170); g.lineWidth = 2;
  if (kind === 'wood') for (let y = 0; y < S; y += 32) { g.fillRect(0, y, S, 2); g.fillRect(noise(y) * S, y, 2, 32); }
  if (kind === 'tile') for (let y = 0; y < S; y += 128) { g.fillRect(0, y, S, 3); g.fillRect(y, 0, 3, S); }
  if (kind === 'brick') for (let y = 0, r = 0; y < S; y += 32, r++) { g.fillRect(0, y, S, 4); for (let x = r % 2 ? 32 : 0; x < S; x += 64) g.fillRect(x, y, 4, 32); }
  if (kind === 'fabric') { g.globalAlpha = 0.12; for (let x = 0; x < S; x += 4) { g.fillRect(x, 0, 1, S); g.fillRect(0, x, S, 1); } g.globalAlpha = 1; }
  if (kind === 'metalgrain') { for (let y=0;y<S;y+=5) { g.globalAlpha=0.10; g.fillRect(0,y,S,1); } g.globalAlpha=1; }
  if (kind === 'ceramic') { g.globalAlpha=0.18; g.strokeRect(3,3,S-6,S-6); g.globalAlpha=1; }
  if (kind === 'rubber') { for (let y=0;y<S;y+=8) for(let x=0;x<S;x+=8) g.fillRect(x,y,2,2); }
  if (kind === 'foliage') { for(let i=0;i<850;i++){ g.globalAlpha=0.16; g.beginPath(); g.arc(noise(i+30)*S,noise(i+60)*S,1+noise(i+90)*4,0,Math.PI*2); g.fill(); } g.globalAlpha=1; }
  if (kind === 'marble') for (let i = 0; i < 9; i++) {
    g.globalAlpha = 0.35; g.beginPath(); let x = noise(i * 9) * S; g.moveTo(x, 0);
    for (let y = 0; y <= S; y += 32) { x += (noise(i * 50 + y) - 0.5) * 50; g.lineTo(x, y); }
    g.stroke(); g.globalAlpha = 1;
  }
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  textures.set(kind, t);
  return t;
}

/** Merge primitives and give them UVs in metres so texture scale matches object scale. */
export function mergePrims(prims: Prim[]): THREE.BufferGeometry {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const parts = prims.map(p => {
    const g = GEO[p.g].clone();
    q.setFromEuler(e.set(...(p.r || [0, 0, 0])));
    g.applyMatrix4(m.compose(new THREE.Vector3(...p.p), q, new THREE.Vector3(...p.s)));
    const pos = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const u = ax >= ay && ax >= az ? pos.getZ(i) : pos.getX(i);
      const v = ay >= ax && ay >= az ? pos.getZ(i) : pos.getY(i);
      uv.setXY(i, u / 2, v / 2);
    }
    return g;
  });
  const out = mergeGeometries(parts, false)!;
  parts.forEach(g => g.dispose());
  return out;
}

let aoTex: THREE.CanvasTexture | null = null;
function contactTexture() {
  if (aoTex) return aoTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 22; g.shadowOffsetX = 200;
  g.fillRect(-176, 24, 80, 80);
  aoTex = new THREE.CanvasTexture(c);
  return aoTex;
}

export const CineWorld: React.FC<{ layout: Layout; colors?: Record<string, string>; t: number }> = ({ layout, colors, t }) => {
  const { gl } = useThree();
  // A small generated studio used only for reflections (no HDR download).
  const env = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const room = new THREE.Scene();
    room.background = new THREE.Color('#77808c');
    const temporaryMaterials: THREE.Material[] = [];
    const panel = (c: string, p: [number, number, number], s: [number, number, number]) => {
      const material = new THREE.MeshBasicMaterial({ color: c });
      temporaryMaterials.push(material);
      const mesh = new THREE.Mesh(GEO.box, material);
      mesh.position.set(...p); mesh.scale.set(...s); room.add(mesh);
    };
    panel('#ffffff', [0, 6, 0], [6, 0.2, 6]); panel('#ffd9a8', [-7, 1, 0], [0.2, 3, 5]);
    panel('#a8ccff', [7, 1, 0], [0.2, 3, 5]); panel('#403830', [0, -6, 0], [14, 0.2, 14]);
    const target = pm.fromScene(room, 0.03);
    pm.dispose();
    temporaryMaterials.forEach(material => material.dispose());
    return target;
  }, [gl]);

  const meshes = useMemo(() => {
    const groups = new Map<string, Prim[]>();
    layout.prims.forEach(p => { if (!groups.has(p.m)) groups.set(p.m, []); groups.get(p.m)!.push(p); });
    return [...groups].map(([key, prims]) => {
      const [base, tex, roughness, metalness] = MATERIALS[key];
      const color = colors?.[key] || base;
      const material = tex === 'glow'
        ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
        : new THREE.MeshStandardMaterial({ color, map: texture(tex), bumpMap: texture(tex), bumpScale: tex === 'none' ? 0 : (tex === 'metalgrain' ? 0.012 : 0.025), roughness, metalness, envMap: env.texture, envMapIntensity: roughness < 0.4 ? 0.85 : 0.2 });
      return { key, geometry: mergePrims(prims), material, glow: tex === 'glow' };
    });
  }, [layout, colors, env]);
  useLayoutEffect(() => () => meshes.forEach(m => { m.geometry.dispose(); m.material.dispose(); }), [meshes]);
  // Release the PMREM render target after this world leaves the scene; the generator is
  // already disposed after baking, but the target owns a separate GPU allocation.
  useLayoutEffect(() => () => env.dispose(), [env]);

  const contacts = layout.solids.filter(s => s.center[1] - s.halfExtents[1] < 0.05 && s.halfExtents[0] < 8);
  return (
    <group>
      {/* Soft neutral fill keeps dark materials and character-facing surfaces readable;
          authored practical lights below remain responsible for the scene's mood. */}
      <hemisphereLight args={['#dce8ff', '#493b30', 0.28]} />
      <ambientLight intensity={0.12} />
      {meshes.map(m => <mesh key={m.key} geometry={m.geometry} material={m.material} castShadow={!m.glow && m.key !== 'trim'} receiveShadow={!m.glow} />)}
      {contacts.map(s => (
        <mesh key={s.id} position={[s.center[0], 0.028, s.center[2]]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
          <planeGeometry args={[s.halfExtents[0] * 3, s.halfExtents[2] * 3]} />
          <meshBasicMaterial map={contactTexture()} transparent opacity={0.34} depthWrite={false} />
        </mesh>
      ))}
      {layout.lights.map((l, i) => <pointLight key={i} position={l.p} color={l.c} intensity={l.i} distance={l.d} decay={2} />)}
      <Particles layout={layout} t={t} />
    </group>
  );
};

const Particles: React.FC<{ layout: Layout; t: number }> = ({ layout, t }) => {
  const kind = layout.particles;
  const n = kind === 'rain' ? 700 : kind === 'snow' ? 500 : kind === 'none' ? 0 : 160;
  const top = Math.min(layout.h, 9);
  const speed = kind === 'rain' ? -9 : kind === 'snow' ? -0.8 : 0.08;
  // Keep the GPU buffer stable across Remotion frames. Only mutate its positions; allocating
  // hundreds of new point vectors/attributes on every 60-fps frame creates avoidable GC churn.
  const positions = useMemo(() => new Float32Array(n * 3), [n]);
  const positionAttribute = useRef<THREE.BufferAttribute>(null);
  useLayoutEffect(() => {
    for (let i = 0; i < n; i++) {
      positions[i * 3] = (noise(i) - 0.5) * layout.w + Math.sin(t * 0.4 + i) * (kind === 'rain' ? 0 : 0.15);
      positions[i * 3 + 1] = (((noise(i + 7000) * top + t * speed) % top) + top) % top;
      positions[i * 3 + 2] = (noise(i + 13000) - 0.5) * layout.d;
    }
    if (positionAttribute.current) positionAttribute.current.needsUpdate = true;
  }, [positions, n, layout.w, layout.d, top, speed, kind, t]);
  if (kind === 'none') return null;
  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute ref={positionAttribute} attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={kind === 'glow' ? '#8fe8ff' : kind === 'dust' ? '#ffe9c4' : '#dce8f5'} size={kind === 'snow' ? 0.05 : 0.025} transparent opacity={0.6} depthWrite={false} />
    </points>
  );
};
