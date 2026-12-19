import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { toon } from './materials';
import { DIM, HIP_H } from './actor';
import { createCrowdLayout, normalizeCrowdSpec, type CrowdSpec } from './crowd-layout';

// Match the primary Stickman rig's adult proportions instead of using undersized crowd-only geometry.
const headGeometry = new THREE.SphereGeometry(DIM.headR, 24, 16);
const bodyGeometry = new THREE.CapsuleGeometry(0.075, DIM.torso, 4, 8);
const armGeometry = new THREE.CapsuleGeometry(DIM.limbR, DIM.upperArm + DIM.forearm - 2 * DIM.limbR, 4, 8);
const legGeometry = new THREE.CapsuleGeometry(DIM.limbR, DIM.thigh + DIM.shin - 2 * DIM.limbR, 4, 8);
const headMaterial = toon('#050609', { rim: 0.8, width: 0.72, soft: 0.09 });
const coloredMaterial = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true });

/**
 * Lightweight deterministic background crowd for wide/establishing shots.
 * The field is opt-in in episode.json and uses instancing to keep GitHub-hosted CPU rendering sane.
 */
export const CrowdField: React.FC<{ spec?: CrowdSpec; t: number }> = ({ spec, t }) => {
  const cfg = useMemo(() => normalizeCrowdSpec(spec), [spec]);
  const people = useMemo(() => createCrowdLayout(cfg), [cfg]);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const armRef = useRef<THREE.InstancedMesh>(null);
  const legRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const head = headRef.current, body = bodyRef.current, arms = armRef.current, legs = legRef.current;
    if (!head || !body || !arms || !legs) return;
    const dummy = new THREE.Object3D();
    const tempColor = new THREE.Color();
    people.forEach((person, i) => {
      const walk = cfg.activity === 'walk';
      const phase = t * (walk ? 3.8 * person.stride : 1.15) + person.phase;
      const bob = walk ? Math.abs(Math.sin(phase)) * 0.045 : Math.sin(phase) * 0.012;
      const drift = walk ? Math.sin(t * 0.35 + person.phase) * 0.18 : 0;
      const x = person.x + drift;
      const z = person.z;
      const baseY = cfg.center[1];
      const h = person.height;
      const yaw = person.yaw + Math.sin(phase * 0.3) * 0.045;

      dummy.position.set(x, baseY + (HIP_H + DIM.torso + DIM.headR * 0.84) * h + bob, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(h);
      dummy.updateMatrix();
      head.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + (HIP_H + DIM.torso * 0.5) * h + bob, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(h, h, h);
      dummy.updateMatrix();
      body.setMatrixAt(i, dummy.matrix);
      tempColor.set(person.color);
      body.setColorAt(i, tempColor);

      for (const side of [-1, 1]) {
        const swing = walk ? Math.sin(phase) * 0.22 * side : Math.sin(phase * 0.6) * 0.025;
        dummy.position.set(x + side * DIM.shoulderW * h, baseY + (HIP_H + DIM.torso - 0.035 - (DIM.upperArm + DIM.forearm) * 0.5) * h + bob, z);
        dummy.rotation.set(swing, yaw, side * -0.12);
        dummy.scale.set(h, h, h);
        dummy.updateMatrix();
        arms.setMatrixAt(i * 2 + (side === 1 ? 1 : 0), dummy.matrix);
        arms.setColorAt(i * 2 + (side === 1 ? 1 : 0), tempColor);

        const legSwing = walk ? Math.sin(phase + (side === 1 ? Math.PI : 0)) * 0.22 : 0;
        dummy.position.set(x + side * DIM.hipW * h, baseY + HIP_H * 0.5 * h + bob, z);
        dummy.rotation.set(legSwing, yaw, 0);
        dummy.scale.set(h, h, h);
        dummy.updateMatrix();
        legs.setMatrixAt(i * 2 + (side === 1 ? 1 : 0), dummy.matrix);
        legs.setColorAt(i * 2 + (side === 1 ? 1 : 0), tempColor);
      }
    });
    head.instanceMatrix.needsUpdate = true;
    body.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
    if (arms.instanceColor) arms.instanceColor.needsUpdate = true;
    if (legs.instanceColor) legs.instanceColor.needsUpdate = true;
  }, [people, cfg.activity, t]);

  if (!people.length) return null;
  return (
    <group>
      <instancedMesh ref={headRef} args={[headGeometry, headMaterial, people.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={bodyRef} args={[bodyGeometry, coloredMaterial, people.length]} castShadow frustumCulled={false} />
      <instancedMesh ref={armRef} args={[armGeometry, coloredMaterial, people.length * 2]} castShadow frustumCulled={false} />
      <instancedMesh ref={legRef} args={[legGeometry, coloredMaterial, people.length * 2]} castShadow frustumCulled={false} />
    </group>
  );
};
