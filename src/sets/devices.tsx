// Reusable stylised 3D device and appliance models for production shots.
// These are deterministic Three.js primitive assemblies, not flat icons or external model placeholders.
import React from 'react';
import type { PropSpec } from '../types';
import { At, Ball, Box, Cone, Cyl, Plane } from './kit';

type DeviceProps = { type: string; spec: PropSpec };
const value = (spec: PropSpec, key: string, fallback: string) =>
  typeof spec[key] === 'string' ? (spec[key] as string) : fallback;
const flag = (spec: PropSpec, key: string) => spec[key] === true;
const num = (spec: PropSpec, key: string, fallback: number) =>
  typeof spec[key] === 'number' && Number.isFinite(spec[key]) ? (spec[key] as number) : fallback;

/** Front-facing screen assembly; device front is +Z. */
const Screen: React.FC<{ p: [number, number, number]; w: number; h: number; color: string; frame?: string; depth?: number }> =
  ({ p, w, h, color, frame = '#20242c', depth = 0.055 }) => (
    <At p={p}>
      <Box s={[w, h, depth]} c={frame} />
      <Plane p={[0, 0, depth / 2 + 0.006]} s={[w * 0.91, h * 0.88, 1]} c={color} glow />
    </At>
  );

const DeviceBase: React.FC<{ p?: [number, number, number]; w: number; h: number; d: number; c: string; foot?: boolean }> =
  ({ p = [0, 0, 0], w, h, d, c, foot = false }) => (
    <At p={p}>
      <Box p={[0, h / 2, 0]} s={[w, h, d]} c={c} />
      {foot && <Box p={[0, -h * 0.18, 0]} s={[w * 0.76, h * 0.16, d * 0.8]} c="#30343b" />}
    </At>
  );

/** Procedural toon device library. Position origin is on the floor/surface; front faces +Z. */
export const DeviceProp: React.FC<DeviceProps> = ({ type, spec }) => {
  const body = value(spec, 'color', '#c9ced5');
  const dark = '#20242c';
  const metal = '#8e98a4';
  const screen = value(spec, 'screen', flag(spec, 'active') ? '#78c9ef' : '#496579');
  const accent = value(spec, 'accent', '#43a6cb');
  const displayText = value(spec, 'text', '00:00');
  const lit = flag(spec, 'active') || flag(spec, 'on');
  switch (type) {
    case 'phone':
      return <At>
        <Box p={[0, 0.085, 0]} s={[0.09, 0.17, 0.014]} c={dark} />
        <Plane p={[0, 0.085, 0.008]} s={[0.079, 0.15, 1]} c={screen} glow />
        <Ball p={[0, 0.158, 0.01]} s={0.006} c="#11151b" />
        <Box p={[0.047, 0.09, 0.001]} s={[0.003, 0.035, 0.004]} c={metal} />
      </At>;
    case 'tablet':
      return <At>
        <Box p={[0, 0.012, 0]} s={[0.27, 0.018, 0.36]} c={dark} />
        <Plane p={[0, 0.022, 0]} s={[0.245, 0.325, 1]} c={screen} glow />
        <Ball p={[0, 0.022, 0.17]} s={0.008} c="#11151b" />
      </At>;
    case 'smartwatch':
      return <At>
        <Box p={[0, 0.025, 0]} s={[0.065, 0.22, 0.018]} c="#26313c" />
        <Box p={[0, 0.115, 0.004]} s={[0.12, 0.105, 0.025]} c={metal} />
        <Box p={[0, 0.115, 0.019]} s={[0.098, 0.083, 0.008]} c={dark} />
        <Plane p={[0, 0.115, 0.024]} s={[0.087, 0.073, 1]} c={screen} glow />
        <Cyl p={[0.064, 0.115, 0.005]} r={[Math.PI / 2, 0, 0]} s={[0.012, 0.009, 0.012]} c={metal} />
      </At>;
    case 'laptop':
      return <At>
        <Box p={[0, 0.018, 0]} s={[0.48, 0.035, 0.32]} c={metal} />
        <Box p={[0, 0.19, -0.145]} r={[-0.12, 0, 0]} s={[0.48, 0.34, 0.025]} c={dark} />
        <Plane p={[0, 0.19, -0.127]} r={[-0.12, 0, 0]} s={[0.44, 0.29, 1]} c={screen} glow />
        {[-0.16, -0.08, 0, 0.08, 0.16].map(x => <Box key={x} p={[x, 0.038, 0.015]} s={[0.055, 0.006, 0.018]} c="#59616d" />)}
        <Box p={[0, 0.04, 0.13]} s={[0.14, 0.004, 0.055]} c="#8b929b" />
      </At>;
    case 'desktopComputer':
      return <At>
        <Box p={[0, 0.018, 0]} s={[0.46, 0.035, 0.25]} c={metal} />
        <Screen p={[0, 0.64, -0.07]} w={0.86} h={0.58} color={screen} depth={0.075} />
        <Box p={[0, 0.29, -0.07]} s={[0.07, 0.28, 0.07]} c={metal} />
        <Box p={[0, 0.14, -0.07]} s={[0.28, 0.035, 0.18]} c={dark} />
        <Box p={[0.63, 0.42, -0.02]} s={[0.27, 0.78, 0.48]} c={body} />
        <Box p={[0.63, 0.68, 0.225]} s={[0.16, 0.012, 0.008]} c={accent} glow={lit} />
        <Cyl p={[0.63, 0.3, 0.225]} r={[Math.PI / 2, 0, 0]} s={[0.025, 0.008, 0.025]} c={lit ? accent : metal} />
      </At>;
    case 'television':
      return <At>
        <Screen p={[0, 0.92, 0]} w={1.55} h={0.9} color={screen} depth={0.09} />
        <Box p={[-0.48, 0.42, -0.02]} s={[0.055, 0.32, 0.08]} c={dark} />
        <Box p={[0.48, 0.42, -0.02]} s={[0.055, 0.32, 0.08]} c={dark} />
        <Box p={[0, 0.24, 0]} s={[0.8, 0.06, 0.32]} c={dark} />
        <Ball p={[0.68, 0.53, 0.052]} s={0.014} c={accent} glow={lit} />
      </At>;
    case 'camera':
      return <At>
        <Box p={[0, 0.22, 0]} s={[0.34, 0.24, 0.19]} c={body} />
        <Box p={[-0.09, 0.37, -0.005]} s={[0.14, 0.08, 0.12]} c={dark} />
        <Cyl p={[0, 0.22, 0.125]} r={[Math.PI / 2, 0, 0]} s={[0.095, 0.12, 0.095]} c={dark} />
        <Cyl p={[0, 0.22, 0.19]} r={[Math.PI / 2, 0, 0]} s={[0.067, 0.025, 0.067]} c={accent} glow={lit} />
        <Box p={[0.12, 0.34, 0.03]} s={[0.07, 0.025, 0.045]} c={metal} />
        <Ball p={[-0.105, 0.35, 0.09]} s={0.018} c="#c84b42" />
      </At>;
    case 'securityCamera':
      return <At>
        <Box p={[0, 0.57, -0.16]} s={[0.12, 0.3, 0.12]} c={metal} />
        <Box p={[0, 0.72, -0.08]} s={[0.32, 0.06, 0.24]} c={dark} />
        <Box p={[0, 0.48, 0.05]} s={[0.34, 0.17, 0.48]} c={body} />
        <Cyl p={[0, 0.48, 0.3]} r={[Math.PI / 2, 0, 0]} s={[0.09, 0.08, 0.09]} c={dark} />
        <Cyl p={[0, 0.48, 0.345]} r={[Math.PI / 2, 0, 0]} s={[0.05, 0.012, 0.05]} c={lit ? '#ff453a' : accent} glow={lit} />
      </At>;
    case 'printer':
      return <At>
        <Box p={[0, 0.28, 0]} s={[0.72, 0.48, 0.48]} c={body} />
        <Box p={[0, 0.15, 0.246]} s={[0.48, 0.08, 0.018]} c={dark} />
        <Box p={[0, 0.43, 0.25]} s={[0.2, 0.045, 0.012]} c={metal} />
        <Box p={[0.23, 0.43, 0.252]} s={[0.08, 0.04, 0.012]} c={accent} glow={lit} />
        <Box p={[0, 0.56, -0.13]} s={[0.4, 0.018, 0.3]} c="#f4f2eb" />
        <Box p={[0, 0.59, -0.11]} s={[0.34, 0.015, 0.25]} c="#ffffff" />
        <Box p={[0, 0.36, -0.25]} s={[0.32, 0.1, 0.025]} c="#aeb4bc" />
      </At>;
    case 'router':
      return <At>
        <Box p={[0, 0.075, 0]} s={[0.52, 0.13, 0.32]} c={dark} />
        {[-0.18, -0.06, 0.06, 0.18].map(x => <Box key={x} p={[x, 0.15, 0.11]} s={[0.018, 0.025, 0.012]} c={lit ? '#48ce83' : accent} glow />)}
        {[-0.19, 0.19].map(x => <Cyl key={x} p={[x, 0.36, -0.08]} r={[0, 0, -0.08]} s={[0.012, 0.43, 0.012]} c={body} />)}
      </At>;
    case 'gameConsole':
      return <At>
        <Box p={[0, 0.11, 0]} s={[0.72, 0.22, 0.42]} c={body} />
        <Box p={[0, 0.23, 0.08]} s={[0.58, 0.025, 0.16]} c={dark} />
        {[-0.2, -0.1, 0, 0.1, 0.2].map(x => <Box key={x} p={[x, 0.235, 0.08]} s={[0.015, 0.006, 0.11]} c={metal} />)}
        <Box p={[0.29, 0.18, 0.12]} s={[0.1, 0.015, 0.015]} c={accent} glow={lit} />
      </At>;
    case 'microwave':
      return <At>
        <Box p={[0, 0.32, 0]} s={[0.78, 0.58, 0.52]} c={body} />
        <Box p={[-0.09, 0.33, 0.267]} s={[0.53, 0.4, 0.015]} c={dark} />
        <Plane p={[-0.09, 0.33, 0.277]} s={[0.48, 0.35, 1]} c="#536a78" glow={lit} />
        <Box p={[0.29, 0.35, 0.27]} s={[0.11, 0.42, 0.015]} c={metal} />
        <Cyl p={[0.29, 0.51, 0.29]} r={[Math.PI / 2, 0, 0]} s={[0.035, 0.018, 0.035]} c={dark} />
        <Cyl p={[0.29, 0.2, 0.29]} r={[Math.PI / 2, 0, 0]} s={[0.035, 0.018, 0.035]} c={dark} />
      </At>;
    case 'refrigerator':
      return <At>
        <Box p={[0, 1.0, 0]} s={[0.92, 2.0, 0.76]} c={body} />
        <Box p={[0, 1.37, 0.39]} s={[0.86, 0.012, 0.02]} c={metal} />
        <Box p={[0.32, 1.0, 0.405]} s={[0.035, 0.46, 0.045]} c={metal} />
        <Box p={[0.32, 1.72, 0.405]} s={[0.035, 0.25, 0.045]} c={metal} />
        <Box p={[-0.2, 1.78, 0.395]} s={[0.24, 0.08, 0.012]} c={accent} glow={lit} />
        <Box p={[-0.2, 0.58, 0.395]} s={[0.24, 0.08, 0.012]} c="#d6eaf2" />
      </At>;
    case 'oven':
      return <At>
        <Box p={[0, 0.55, 0]} s={[0.9, 1.08, 0.72]} c={body} />
        <Box p={[0, 0.78, 0.37]} s={[0.69, 0.48, 0.025]} c={dark} />
        <Plane p={[0, 0.78, 0.387]} s={[0.62, 0.4, 1]} c="#536b79" glow={lit} />
        <Box p={[0, 1.1, 0.39]} s={[0.78, 0.12, 0.04]} c={metal} />
        {[-0.27, 0, 0.27].map(x => <Cyl key={x} p={[x, 1.1, 0.42]} r={[Math.PI / 2, 0, 0]} s={[0.045, 0.02, 0.045]} c={dark} />)}
        {[-0.25, 0.25].map(x => <Cyl key={'burner' + x} p={[x, 1.12, -0.08]} s={[0.16, 0.025, 0.16]} c={dark} />)}
      </At>;
    case 'washingMachine':
      return <At>
        <Box p={[0, 0.48, 0]} s={[0.78, 0.96, 0.72]} c={body} />
        <Box p={[0, 0.82, 0.37]} s={[0.68, 0.14, 0.025]} c={metal} />
        <Cyl p={[0, 0.38, 0.38]} r={[Math.PI / 2, 0, 0]} s={[0.25, 0.055, 0.25]} c={dark} />
        <Cyl p={[0, 0.38, 0.412]} r={[Math.PI / 2, 0, 0]} s={[0.19, 0.02, 0.19]} c="#6fa8bd" />
        <Cyl p={[0, 0.38, 0.426]} r={[Math.PI / 2, 0, 0]} s={[0.13, 0.012, 0.13]} c="#2d4553" />
        <Cyl p={[0.25, 0.83, 0.41]} r={[Math.PI / 2, 0, 0]} s={[0.045, 0.02, 0.045]} c={dark} />
      </At>;
    case 'coffeeMachine':
      return <At>
        <Box p={[0, 0.47, 0]} s={[0.46, 0.9, 0.42]} c={body} />
        <Box p={[0, 0.75, 0.218]} s={[0.25, 0.22, 0.015]} c={dark} />
        <Plane p={[0, 0.75, 0.229]} s={[0.21, 0.17, 1]} c={screen} glow />
        <Box p={[0, 0.38, 0.23]} s={[0.3, 0.025, 0.14]} c={metal} />
        <Cyl p={[0, 0.28, 0.2]} s={[0.13, 0.1, 0.13]} c="#f3efe6" />
        <Cyl p={[0, 0.61, 0.24]} s={[0.045, 0.08, 0.045]} c={dark} />
      </At>;
    case 'blender':
      return <At>
        <Box p={[0, 0.15, 0]} s={[0.36, 0.3, 0.32]} c={body} />
        <Box p={[0, 0.3, 0.17]} s={[0.2, 0.045, 0.015]} c={dark} />
        <Cone p={[0, 0.72, 0]} r={[Math.PI, 0, 0]} s={[0.17, 0.72, 0.17]} c="#9bc3cf" />
        <Box p={[0, 1.1, 0]} s={[0.3, 0.08, 0.3]} c={dark} />
        <Cyl p={[0, 0.39, 0.18]} r={[Math.PI / 2, 0, 0]} s={[0.04, 0.018, 0.04]} c={accent} />
      </At>;
    case 'toaster':
      return <At>
        <Box p={[0, 0.21, 0]} s={[0.48, 0.4, 0.3]} c={body} />
        {[-0.12, 0.12].map(x => <Box key={x} p={[x, 0.42, 0]} s={[0.07, 0.012, 0.19]} c={dark} />)}
        <Box p={[0.29, 0.22, 0]} s={[0.035, 0.12, 0.035]} c={metal} />
        <Ball p={[0.29, 0.3, 0.02]} s={0.025} c={accent} glow={lit} />
      </At>;
    case 'electricKettle':
      return <At>
        <Ball p={[0, 0.3, 0]} s={[0.25, 0.29, 0.23]} c={body} />
        <Cone p={[0, 0.57, 0]} s={[0.18, 0.16, 0.18]} c={metal} />
        <Cyl p={[0, 0.63, 0]} s={[0.14, 0.025, 0.14]} c={dark} />
        <At p={[0.21, 0.32, 0]}><Cyl p={[0.07, 0.04, 0]} r={[0, 0, Math.PI / 2]} s={[0.025, 0.24, 0.025]} c={dark} /></At>
        <Box p={[-0.19, 0.29, 0.02]} r={[0, 0, 0.8]} s={[0.18, 0.08, 0.08]} c={body} />
        <Ball p={[0, 0.08, 0.2]} s={0.022} c={lit ? '#51c985' : metal} glow={lit} />
      </At>;
    case 'cashRegister':
      return <At>
        <Box p={[0, 0.15, 0]} s={[0.56, 0.26, 0.42]} c={body} />
        <Box p={[0, 0.04, -0.02]} s={[0.58, 0.07, 0.46]} c={dark} />
        <Screen p={[0.12, 0.52, -0.06]} w={0.34} h={0.23} color={screen} depth={0.035} />
        {[-0.18, -0.08, 0.02].map(x => [-0.05, 0.04].map(z => <Box key={x + ':' + z} p={[x, 0.3, z + 0.12]} s={[0.07, 0.025, 0.06]} c={x < -0.1 ? accent : '#e5e7eb'} />))}
        <Box p={[-0.12, 0.32, -0.1]} s={[0.18, 0.08, 0.05]} c={dark} />
      </At>;
    case 'cardTerminal':
      return <At>
        <Box p={[0, 0.1, 0]} r={[-0.22, 0, 0]} s={[0.2, 0.18, 0.32]} c={dark} />
        <Screen p={[0, 0.2, 0.16]} w={0.17} h={0.1} color={screen} depth={0.018} />
        {[-0.055, 0, 0.055].map(x => [-0.035, 0.025].map(y => <Ball key={x + ':' + y} p={[x, 0.075 + y, 0.12]} s={0.017} c={x === 0 ? accent : metal} />))}
        <Box p={[0, 0.035, -0.11]} s={[0.1, 0.018, 0.025]} c={metal} />
      </At>;
    case 'barcodeScanner':
      return <At>
        <Box p={[0, 0.32, 0]} s={[0.22, 0.16, 0.34]} c={dark} />
        <Box p={[0, 0.19, 0.04]} r={[0, 0, -0.42]} s={[0.13, 0.28, 0.14]} c={body} />
        <Plane p={[0, 0.33, 0.18]} s={[0.14, 0.06, 1]} c={lit ? '#e45b54' : accent} glow />
        <Box p={[0, 0.07, 0.08]} s={[0.11, 0.045, 0.12]} c={dark} />
      </At>;
    case 'atm':
      return <At>
        <Box p={[0, 1.05, 0]} s={[1.0, 2.1, 0.55]} c={body} />
        <Screen p={[0, 1.48, 0.29]} w={0.55} h={0.38} color={screen} depth={0.035} />
        <Box p={[-0.12, 1.02, 0.3]} s={[0.34, 0.075, 0.025]} c={dark} />
        <Box p={[0.28, 1.04, 0.3]} s={[0.12, 0.05, 0.025]} c={accent} glow={lit} />
        <Box p={[0, 0.68, 0.3]} s={[0.48, 0.11, 0.035]} c={dark} />
        {[-0.3, -0.15, 0, 0.15, 0.3].map(x => <Box key={x} p={[x, 1.13, 0.32]} s={[0.045, 0.035, 0.025]} c={metal} />)}
        <Box p={[0, 0.27, 0.3]} s={[0.6, 0.06, 0.035]} c={metal} />
      </At>;
    case 'vendingMachine':
      return <At>
        <Box p={[0, 1.0, 0]} s={[1.1, 2.0, 0.62]} c={body} />
        <Box p={[-0.22, 1.08, 0.32]} s={[0.62, 1.55, 0.025]} c={dark} />
        <Plane p={[-0.22, 1.08, 0.338]} s={[0.57, 1.48, 1]} c="#8bb8c8" glow />
        {[-0.62, -0.25, 0.12, 0.49].map(x => [0.62, 0.98, 1.34].map(y => <Cyl key={x + ':' + y} p={[x, y, 0.36]} r={[Math.PI / 2, 0, 0]} s={[0.055, 0.045, 0.055]} c={accent} />))}
        <Box p={[0.38, 1.35, 0.34]} s={[0.26, 0.34, 0.04]} c={dark} />
        <Plane p={[0.38, 1.35, 0.365]} s={[0.21, 0.27, 1]} c={screen} glow />
        <Box p={[0.38, 0.48, 0.34]} s={[0.32, 0.12, 0.04]} c={dark} />
      </At>;
    case 'calculator':
      return <At>
        <Box p={[0, 0.018, 0]} s={[0.18, 0.03, 0.27]} c={dark} />
        <Screen p={[0, 0.04, -0.07]} w={0.15} h={0.075} color={screen} depth={0.008} />
        {[-0.05, 0, 0.05].map(x => [-0.13, -0.08, -0.03, 0.02].map(z => <Ball key={x + ':' + z} p={[x, 0.042, z + 0.09]} s={0.014} c={x === 0 ? accent : metal} />))}
      </At>;
    case 'projector':
      return <At>
        <Box p={[0, 0.2, 0]} s={[0.65, 0.33, 0.5]} c={body} />
        <Cyl p={[0, 0.23, 0.27]} r={[Math.PI / 2, 0, 0]} s={[0.12, 0.12, 0.12]} c={dark} />
        <Cyl p={[0, 0.23, 0.34]} r={[Math.PI / 2, 0, 0]} s={[0.075, 0.025, 0.075]} c={lit ? '#d9f7ff' : accent} glow />
        <Box p={[0.2, 0.38, -0.08]} s={[0.18, 0.025, 0.22]} c={metal} />
        {[-0.18, -0.12, -0.06].map(x => <Box key={x} p={[x, 0.2, -0.255]} s={[0.025, 0.18, 0.008]} c={dark} />)}
      </At>;
    case 'speaker':
      return <At>
        <Box p={[0, 0.42, 0]} s={[0.48, 0.84, 0.32]} c={body} />
        <Cyl p={[0, 0.55, 0.17]} r={[Math.PI / 2, 0, 0]} s={[0.14, 0.025, 0.14]} c={dark} />
        <Cyl p={[0, 0.55, 0.19]} r={[Math.PI / 2, 0, 0]} s={[0.095, 0.012, 0.095]} c={metal} />
        <Cyl p={[0, 0.22, 0.17]} r={[Math.PI / 2, 0, 0]} s={[0.08, 0.025, 0.08]} c={dark} />
        <Ball p={[0.17, 0.78, 0.17]} s={0.025} c={accent} glow={lit} />
      </At>;
    case 'microphone':
      return <At>
        <Cyl p={[0, 0.28, 0]} r={[0, 0, -0.14]} s={[0.027, 0.48, 0.027]} c={dark} />
        <Ball p={[0, 0.55, 0]} s={[0.07, 0.09, 0.07]} c={metal} />
        <Cyl p={[0, 0.62, 0]} s={[0.055, 0.07, 0.055]} c={dark} />
        <Box p={[0, 0.025, 0]} s={[0.22, 0.04, 0.16]} c={dark} />
      </At>;
    case 'headphones':
      return <At>
        <Cyl p={[-0.16, 0.24, 0]} s={[0.07, 0.18, 0.08]} c={dark} />
        <Cyl p={[0.16, 0.24, 0]} s={[0.07, 0.18, 0.08]} c={dark} />
        <Box p={[0, 0.42, 0]} s={[0.34, 0.055, 0.055]} c={body} />
        <Box p={[-0.16, 0.22, 0.03]} s={[0.11, 0.18, 0.06]} c={body} />
        <Box p={[0.16, 0.22, 0.03]} s={[0.11, 0.18, 0.06]} c={body} />
      </At>;
    case 'patientMonitor':
      return <At>
        <Box p={[0, 0.12, 0]} s={[0.48, 0.22, 0.34]} c={metal} />
        <Cyl p={[0, 0.56, 0]} s={[0.035, 0.68, 0.035]} c={metal} />
        <Screen p={[0, 1.03, 0]} w={0.7} h={0.52} color={screen} depth={0.06} />
        <Plane p={[0, 1.03, 0.04]} s={[0.6, 0.42, 1]} c={lit ? '#143b43' : screen} glow />
        <Box p={[0, 0.72, 0.04]} s={[0.48, 0.07, 0.04]} c={dark} />
        <Box p={[0, 0.18, 0.2]} s={[0.24, 0.1, 0.02]} c={body} />
      </At>;
    case 'ivStand':
      return <At>
        <Cyl p={[0, 1.0, 0]} s={[0.018, 2.0, 0.018]} c={metal} />
        <Cyl p={[0, 2.02, 0]} s={[0.26, 0.025, 0.025]} c={metal} />
        {[-0.12, 0.12].map(x => <Cyl key={x} p={[x, 1.73, 0]} s={[0.012, 0.55, 0.012]} c={metal} />)}
        <Box p={[-0.18, 1.42, 0]} s={[0.19, 0.34, 0.09]} c="#d9e8ee" />
        <Box p={[0.18, 1.42, 0]} s={[0.19, 0.34, 0.09]} c="#d9e8ee" />
        <Cyl p={[0, 0.07, 0]} s={[0.24, 0.04, 0.24]} c={dark} />
        {[-1, 1].map(x => <Cyl key={x} p={[x * 0.22, 0.045, 0]} r={[0, 0, Math.PI / 2]} s={[0.04, 0.065, 0.04]} c={dark} />)}
      </At>;
    case 'defibrillator':
      return <At>
        <Box p={[0, 0.42, 0]} s={[0.56, 0.76, 0.34]} c={body} />
        <Screen p={[0, 0.65, 0.18]} w={0.35} h={0.22} color={screen} depth={0.025} />
        <Ball p={[-0.17, 0.31, 0.18]} s={0.045} c="#e3b44c" />
        <Ball p={[0.17, 0.31, 0.18]} s={0.045} c={lit ? '#d84942' : accent} glow={lit} />
        <Cyl p={[-0.38, 0.08, 0.1]} r={[0, 0, Math.PI / 2]} s={[0.02, 0.32, 0.02]} c= "#e5e8eb" />
        <Cyl p={[0.38, 0.08, 0.1]} r={[0, 0, Math.PI / 2]} s={[0.02, 0.32, 0.02]} c= "#e5e8eb" />
      </At>;
    case 'digitalScale':
      return <At>
        <Box p={[0, 0.06, 0]} s={[0.48, 0.12, 0.38]} c={body} />
        <Box p={[0, 0.13, 0.1]} s={[0.2, 0.035, 0.08]} c={dark} />
        <Plane p={[0, 0.15, 0.1]} s={[0.17, 0.02, 1]} c={screen} glow />
        <Box p={[0, 0.125, -0.03]} s={[0.35, 0.006, 0.19]} c={metal} />
      </At>;
    case 'thermometer':
      return <At>
        <Box p={[0, 0.48, 0]} s={[0.09, 0.9, 0.055]} c={body} />
        <Screen p={[0, 0.64, 0.031]} w={0.06} h={0.14} color={screen} depth={0.008} />
        <Ball p={[0, 0.06, 0.01]} s={0.08} c="#d94d4d" />
        <Box p={[0, 0.22, 0.032]} s={[0.018, 0.22, 0.01]} c="#d94d4d" />
      </At>;
    case 'ticketMachine':
      return <At>
        <Box p={[0, 1.0, 0]} s={[0.72, 2.0, 0.48]} c={body} />
        <Screen p={[0, 1.48, 0.26]} w={0.48} h={0.36} color={screen} depth={0.035} />
        <Box p={[0, 0.98, 0.26]} s={[0.46, 0.08, 0.025]} c={dark} />
        <Box p={[0, 0.65, 0.26]} s={[0.4, 0.1, 0.03]} c={metal} />
        <Box p={[0, 0.35, 0.26]} s={[0.54, 0.12, 0.03]} c={dark} />
      </At>;
    case 'parkingMeter':
      return <At>
        <Cyl p={[0, 0.7, 0]} s={[0.045, 1.4, 0.045]} c={metal} />
        <Box p={[0, 1.5, 0]} s={[0.32, 0.42, 0.22]} c={body} />
        <Screen p={[0, 1.56, 0.12]} w={0.2} h={0.12} color={screen} depth={0.015} />
        <Cyl p={[0, 1.31, 0.13]} r={[Math.PI / 2, 0, 0]} s={[0.025, 0.012, 0.025]} c={accent} />
        <Cyl p={[0, 0.04, 0]} s={[0.19, 0.08, 0.19]} c={dark} />
      </At>;
    case 'cashCounter':
      return <At>
        <Box p={[0, 0.19, 0]} s={[0.62, 0.38, 0.38]} c={body} />
        <Box p={[0, 0.39, 0]} s={[0.58, 0.06, 0.34]} c={dark} />
        <Box p={[0, 0.43, 0.12]} s={[0.38, 0.02, 0.1]} c={metal} />
        <Screen p={[0, 0.62, -0.03]} w={0.42} h={0.2} color={screen} depth={0.035} />
        <Box p={[0, 0.11, 0.21]} s={[0.28, 0.05, 0.02]} c={accent} glow={lit} />
      </At>;
    case 'portableRadio':
      return <At>
        <Box p={[0, 0.28, 0]} s={[0.36, 0.5, 0.18]} c={body} />
        <Cyl p={[0.12, 0.54, 0]} s={[0.018, 0.55, 0.018]} c={metal} />
        <Box p={[-0.08, 0.3, 0.1]} s={[0.15, 0.2, 0.018]} c={dark} />
        {[-0.12, -0.06, 0, 0.06, 0.12].map(y => <Box key={y} p={[-0.08, 0.3 + y, 0.114]} s={[0.11, 0.012, 0.006]} c={metal} />)}
        <Cyl p={[0.13, 0.16, 0.1]} r={[Math.PI / 2, 0, 0]} s={[0.045, 0.012, 0.045]} c={dark} />
      </At>;
    case 'walkieTalkie':
      return <At>
        <Box p={[0, 0.28, 0]} s={[0.18, 0.52, 0.13]} c={body} />
        <Cyl p={[0, 0.62, -0.02]} r={[0, 0, -0.06]} s={[0.012, 0.38, 0.012]} c={dark} />
        <Screen p={[0, 0.4, 0.07]} w={0.1} h={0.1} color={screen} depth={0.012} />
        <Cyl p={[0, 0.15, 0.08]} r={[Math.PI / 2, 0, 0]} s={[0.05, 0.012, 0.05]} c={dark} />
        <Box p={[0.11, 0.3, 0.02]} s={[0.025, 0.15, 0.03]} c={accent} />
      </At>;
    case 'fan':
      return <At>
        <Box p={[0, 0.12, 0]} s={[0.4, 0.12, 0.3]} c={dark} />
        <Cyl p={[0, 0.66, 0]} s={[0.025, 0.92, 0.025]} c={metal} />
        <Cyl p={[0, 1.12, 0]} r={[Math.PI / 2, 0, 0]} s={[0.32, 0.08, 0.32]} c={dark} />
        {[0, 1, 2].map(i => <Box key={i} p={[0, 1.12, 0.08]} r={[0, 0, i * Math.PI / 3]} s={[0.09, 0.025, 0.28]} c={accent} />)}
        <Ball p={[0, 1.12, 0.085]} s={0.055} c={metal} />
      </At>;
    case 'airConditioner':
      return <At>
        <Box p={[0, 0.08, 0]} s={[1.25, 0.22, 0.34]} c={body} />
        <Box p={[0, 0.015, 0.18]} s={[1.12, 0.025, 0.012]} c={dark} />
        {[-0.44, -0.22, 0, 0.22, 0.44].map(x => <Box key={x} p={[x, 0, 0.19]} r={[0, 0, -0.12]} s={[0.02, 0.08, 0.012]} c={metal} />)}
        <Ball p={[0.52, 0.11, 0.17]} s={0.018} c={lit ? '#46c67c' : metal} glow={lit} />
      </At>;
    case 'vacuumCleaner':
      return <At>
        <Ball p={[0, 0.32, -0.08]} s={[0.27, 0.34, 0.28]} c={body} />
        <Cyl p={[0, 0.06, 0]} s={[0.3, 0.06, 0.27]} c={dark} />
        <Cyl p={[0.2, 0.62, -0.08]} r={[0, 0, -0.2]} s={[0.018, 0.54, 0.018]} c={metal} />
        <Cyl p={[0.2, 0.89, -0.08]} r={[0, 0, 0.55]} s={[0.016, 0.38, 0.016]} c={dark} />
        <Box p={[0.2, 0.06, 0.06]} s={[0.52, 0.06, 0.18]} c={dark} />
      </At>;
    case 'drill':
      return <At>
        <Box p={[0, 0.32, 0]} s={[0.22, 0.3, 0.48]} c={body} />
        <Box p={[0, 0.12, 0.05]} r={[0, 0, -0.2]} s={[0.15, 0.32, 0.18]} c={dark} />
        <Cyl p={[0, 0.32, 0.31]} r={[Math.PI / 2, 0, 0]} s={[0.06, 0.22, 0.06]} c={metal} />
        <Cyl p={[0, 0.32, 0.52]} r={[Math.PI / 2, 0, 0]} s={[0.012, 0.24, 0.012]} c={metal} />
        <Ball p={[0.12, 0.46, 0]} s={0.025} c={accent} />
      </At>;
    case 'toolbox':
      return <At>
        <Box p={[0, 0.18, 0]} s={[0.62, 0.34, 0.38]} c={body} />
        <Box p={[0, 0.38, 0]} s={[0.64, 0.08, 0.4]} c={body} />
        <Box p={[0, 0.48, -0.02]} s={[0.25, 0.12, 0.05]} c={dark} />
        <Box p={[0, 0.22, 0.2]} s={[0.16, 0.06, 0.018]} c={metal} />
      </At>;
    case 'taximeter':
      return <At>
        <Box p={[0, 0.2, 0]} s={[0.38, 0.34, 0.24]} c={dark} />
        <Screen p={[0, 0.27, 0.13]} w={0.29} h={0.16} color={lit ? '#7be1a1' : screen} depth={0.02} />
        <Box p={[-0.1, 0.045, 0.13]} s={[0.08, 0.035, 0.02]} c={accent} />
        <Box p={[0.1, 0.045, 0.13]} s={[0.08, 0.035, 0.02]} c={metal} />
      </At>;
    default:
      return null;
  }
};
