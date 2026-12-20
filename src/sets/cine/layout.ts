// Pure, deterministic environment layouts (no React / Three). One description drives the
// renderer, the marks, seat volumes, camera blockers and the Node QC, so they cannot drift apart.
export type V3 = [number, number, number];
export type Prim = { g: 'box' | 'cyl' | 'ball' | 'cone'; p: V3; s: V3; r?: V3; m: string };
export type Solid = { id: string; center: V3; halfExtents: V3 };
export type Seat = { kind: 'chair' | 'sofa' | 'bed' | 'table'; center: V3; halfExtents: V3; seatHeight?: number; exit?: V3 };
export type Layout = {
  prims: Prim[]; solids: Solid[]; seats: Record<string, Seat>; marks: Record<string, V3>;
  lights: { p: V3; c: string; i: number; d: number }[];
  w: number; d: number; h: number; interior: boolean; palette: string;
  particles: 'none' | 'dust' | 'snow' | 'rain' | 'glow';
};
export type Params = {
  width?: number; depth?: number; height?: number; seed?: number; density?: number;
  style?: string; palette?: string; particles?: Layout['particles'];
  colors?: Record<string, string>;
};

// material key -> [base colour, procedural texture, roughness, metalness]
export const MATERIALS: Record<string, [string, string, number, number]> = {
  wall: ['#d8d2c6', 'plaster', 0.95, 0], accent: ['#3f6673', 'plaster', 0.9, 0], trim: ['#f1ede4', 'none', 0.6, 0],
  wood: ['#9a6a45', 'wood', 0.6, 0], darkwood: ['#5a3b2a', 'wood', 0.55, 0], floor: ['#a57a52', 'wood', 0.45, 0.05],
  tile: ['#d5d8d6', 'tile', 0.25, 0.1], marble: ['#e6e1d8', 'marble', 0.15, 0.15], concrete: ['#9a9c9a', 'concrete', 0.9, 0],
  brick: ['#9d5540', 'brick', 0.95, 0], carpet: ['#4d586b', 'fabric', 1, 0], fabric: ['#8a4b55', 'fabric', 1, 0],
  linen: ['#e9e6de', 'fabric', 1, 0], metal: ['#8d979f', 'none', 0.3, 0.85], dark: ['#23262d', 'none', 0.5, 0.3],
  gold: ['#c9a24e', 'none', 0.25, 0.9], glass: ['#8fc1d8', 'none', 0.05, 0.6], water: ['#2c7a92', 'none', 0.08, 0.5],
  asphalt: ['#41434a', 'concrete', 0.95, 0], grass: ['#5b7c46', 'ground', 1, 0], sand: ['#d5b47c', 'ground', 1, 0],
  rock: ['#73706a', 'concrete', 1, 0], leaf: ['#3d6b42', 'ground', 1, 0], snow: ['#eef2f6', 'ground', 0.8, 0],
  glow: ['#fff0c8', 'glow', 1, 0], screen: ['#62c4e8', 'glow', 1, 0], neon: ['#e356c8', 'glow', 1, 0],
  stainless: ['#aeb9c2', 'metalgrain', 0.22, 0.88], ceramic: ['#e7e9e8', 'ceramic', 0.18, 0.04],
  rubber: ['#25282b', 'rubber', 0.92, 0], foliage: ['#527b4c', 'foliage', 0.92, 0],
  pavement: ['#777a7b', 'concrete', 0.88, 0], safety: ['#e4b83f', 'none', 0.52, 0.05],
};

class B {
  prims: Prim[] = []; solids: Solid[] = []; seats: Record<string, Seat> = {}; lights: Layout['lights'] = [];
  private s: number; private n = 0;
  constructor(seed: number) { this.s = (Math.abs(Math.floor(seed)) % 233280) + 1; }
  rnd(a = 0, b = 1) { this.s = (this.s * 9301 + 49297) % 233280; return a + (this.s / 233280) * (b - a); }
  add(g: Prim['g'], m: string, p: V3, s: V3, r?: V3) { this.prims.push({ g, m, p, s, r }); }
  box(m: string, p: V3, s: V3, r?: V3) { this.add('box', m, p, s, r); }
  cyl(m: string, x: number, y: number, z: number, rad: number, h: number, r?: V3) { this.add('cyl', m, [x, y, z], [rad, h, rad], r); }
  solid(x: number, z: number, w: number, h: number, d: number, y = 0) {
    this.solids.push({ id: `solid-${this.n++}`, center: [x, y + h / 2, z], halfExtents: [w / 2, h / 2, d / 2] });
  }
  block(m: string, x: number, z: number, w: number, h: number, d: number, y = 0) { this.box(m, [x, y + h / 2, z], [w, h, d]); this.solid(x, z, w, h, d, y); }
  chair(x: number, z: number, face = 0, m = 'fabric', id?: string, exitSide = 1) {
    const c = Math.cos(face), s = Math.sin(face);
    const at = (lx: number, y: number, lz: number): V3 => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    this.box(m, at(0, 0.47, 0), [0.48, 0.08, 0.46], [0, face, 0]);
    this.box(m, at(0, 0.8, -0.2), [0.48, 0.56, 0.06], [0, face, 0]);
    for (const lx of [-0.2, 0.2]) for (const lz of [-0.18, 0.18]) this.box('dark', at(lx, 0.22, lz), [0.04, 0.44, 0.04]);
    this.solid(x, z, 0.5, 0.5, 0.5);
    if (id) this.seats[id] = { kind: 'chair', center: [x, 0, z], halfExtents: [0.25, 0.5, 0.25], seatHeight: 0.5, exit: at(0, 0, 0.75 * exitSide) };
  }
  table(x: number, z: number, w: number, d: number, m = 'wood', h = 0.75) {
    this.box(m, [x, h, z], [w, 0.07, d]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('dark', [x + a * (w / 2 - 0.08), h / 2, z + b * (d / 2 - 0.08)], [0.07, h, 0.07]);
    this.solid(x, z, w, h + 0.04, d);
  }
  sofa(x: number, z: number, w = 2.2, m = 'fabric', id?: string) {
    this.box(m, [x, 0.3, z], [w, 0.34, 0.9]); this.box(m, [x, 0.72, z - 0.36], [w, 0.55, 0.22]);
    for (const a of [-1, 1]) this.box(m, [x + a * (w / 2 - 0.1), 0.55, z], [0.2, 0.3, 0.9]);
    for (let i = 0; i < 3; i++) this.box('linen', [x + (i - 1) * (w - 0.5) / 3, 0.51, z + 0.08], [(w - 0.55) / 3, 0.08, 0.66]);
    this.solid(x, z, w, 0.95, 0.9);
    if (id) this.seats[id] = { kind: 'sofa', center: [x, 0, z], halfExtents: [w / 2, 0.5, 0.45], seatHeight: 0.52, exit: [x, 0, z + 1] };
  }
  plant(x: number, z: number, h = 1.3) {
    this.cyl('brick', x, 0.22, z, 0.22, 0.44);
    for (let i = 0; i < 6; i++) this.add('ball', 'leaf', [x + this.rnd(-0.2, 0.2), this.rnd(0.6, h), z + this.rnd(-0.2, 0.2)], [0.24, 0.2, 0.24]);
    this.solid(x, z, 0.55, h, 0.55);
  }
  shelf(x: number, z: number, w = 2, h = 2.4) {
    this.box('darkwood', [x, h / 2, z - 0.18], [w, h, 0.05]);
    for (const a of [-1, 1]) this.box('darkwood', [x + a * w / 2, h / 2, z], [0.06, h, 0.42]);
    const cols = ['accent', 'fabric', 'linen', 'gold', 'leaf'];
    for (let row = 0; row < 4; row++) {
      const y = 0.1 + row * (h - 0.2) / 4;
      this.box('wood', [x, y, z], [w, 0.05, 0.42]);
      for (let bx = -w / 2 + 0.1; bx < w / 2 - 0.12; bx += 0.11) {
        const bh = this.rnd(0.25, 0.42);
        this.box(cols[Math.floor(this.rnd(0, 4.99))], [x + bx, y + bh / 2 + 0.03, z], [0.08, bh, 0.28]);
      }
    }
    this.solid(x, z, w + 0.1, h, 0.45);
  }
  lamp(x: number, y: number, z: number, c = '#ffd9a0', i = 6) {
    this.add('ball', 'glow', [x, y, z], [0.14, 0.1, 0.14]); this.cyl('dark', x, y + 0.25, z, 0.02, 0.4);
    if (this.lights.length < 4) this.lights.push({ p: [x, y - 0.2, z], c, i, d: 9 });
  }
  // Reusable prop builders. Each builder creates render geometry and a conservative
  // collision solid so camera/character planning can reason about the same asset.
  door(x: number, z: number, width = 1.15, height = 2.25, material = 'darkwood', facing: 'north' | 'south' = 'north') {
    const front = facing === 'north' ? -1 : 1;
    this.box('trim', [x, height / 2, z], [width + 0.18, height + 0.16, 0.16]);
    this.box(material, [x, height / 2, z + front * 0.045], [width, height, 0.09]);
    this.box('metal', [x + width * 0.34, height * 0.48, z + front * 0.11], [0.055, 0.055, 0.055]);
    this.solid(x, z, width + 0.18, height + 0.16, 0.18);
  }
  monitor(x: number, y: number, z: number, width = 0.8, height = 0.52) {
    this.box('dark', [x, y, z], [width, height, 0.09]);
    this.box('screen', [x, y, z + 0.052], [width - 0.08, height - 0.08, 0.012]);
    this.box('metal', [x, y - height * 0.62, z], [0.07, height * 0.24, 0.08]);
    this.box('dark', [x, y - height * 0.76, z], [width * 0.42, 0.035, 0.22]);
  }
  cabinet(x: number, z: number, width = 1.1, height = 1.8, depth = 0.48, material = 'wood') {
    this.block(material, x, z, width, height, depth);
    for (const side of [-1, 1]) {
      this.box('trim', [x + side * width * 0.24, height * 0.52, z + depth / 2 + 0.018], [0.018, height * 0.86, 0.025]);
      this.box('metal', [x + side * width * 0.12, height * 0.52, z + depth / 2 + 0.045], [0.035, 0.08, 0.035]);
    }
    this.box('trim', [x, height * 0.52, z + depth / 2 + 0.02], [width * 0.94, 0.035, 0.025]);
  }
  ceilingFixture(x: number, y: number, z: number, width = 1.2, color = '#fff0d2') {
    this.box('dark', [x, y, z], [width + 0.16, 0.08, 0.28]);
    this.box('glow', [x, y - 0.05, z], [width, 0.035, 0.18]);
    if (this.lights.length < 4) this.lights.push({ p: [x, y - 0.18, z], c: color, i: 3.5, d: 7 });
  }
  crate(x: number, z: number, size = 0.7, material = 'wood') {
    this.block(material, x, z, size, size * 0.82, size);
    for (const y of [0.18, 0.42]) this.box('darkwood', [x, y, z + size / 2 + 0.015], [size * 0.86, 0.035, 0.025]);
    this.box('darkwood', [x, size * 0.41, z], [size * 0.055, size * 0.8, size + 0.025]);
  }
  tree(x: number, z: number, h: number, pine = false) {
    this.cyl('darkwood', x, h * 0.3, z, h * 0.045, h * 0.6);
    if (pine) for (let i = 0; i < 3; i++) this.add('cone', 'leaf', [x, h * (0.5 + i * 0.2), z], [h * (0.24 - i * 0.05), h * 0.34, h * (0.24 - i * 0.05)]);
    else for (let i = 0; i < 6; i++) this.add('ball', 'leaf', [x + this.rnd(-0.12, 0.12) * h, h * this.rnd(0.62, 0.85), z + this.rnd(-0.1, 0.1) * h], [h * 0.17, h * 0.14, h * 0.17]);
    this.solid(x, z, h * 0.12, h * 0.6, h * 0.12);
  }
  tower(x: number, z: number, w: number, h: number, d: number, m = 'glass') {
    this.block(m, x, z, w, h, d);
    for (let y = 3; y < h; y += 1.6) this.box('trim', [x, y, z + d / 2 + 0.03], [w + 0.08, 0.14, 0.06]);
    for (let i = -w / 2; i <= w / 2 + 0.01; i += w / 4) this.box('metal', [x + i, h / 2, z + d / 2 + 0.06], [0.1, h, 0.1]);
    for (let k = 0; k < h / 2; k++) this.box('glow', [x + this.rnd(-w / 2 + 0.5, w / 2 - 0.5), 3.8 + Math.floor(this.rnd(0, (h - 5) / 1.6)) * 1.6, z + d / 2 + 0.02], [0.6, 0.8, 0.02]);
    this.box('dark', [x, h + 0.25, z], [w * 0.6, 0.5, d * 0.6]);
    this.box('dark', [x, 1.3, z + d / 2 + 0.04], [w * 0.7, 2.4, 0.06]);
  }
  shell(w: number, d: number, h: number, floor: string, wall = 'wall', windows = true) {
    this.box(floor, [0, -0.1, 0], [w, 0.2, d]);
    // Architectural finish package: layered skirting, dado rail, ceiling coving,
    // and subtle floor inlays. These are render-only details, not collision solids.
    this.box(wall, [0, h / 2, -d / 2 - 0.1], [w, h, 0.2]);
    this.box('trim', [0, 0.13, -d / 2 + 0.025], [w, 0.22, 0.055]);
    this.box('trim', [0, 1.02, -d / 2 + 0.025], [w, 0.055, 0.055]);
    this.box('trim', [0, h - 0.12, -d / 2 + 0.025], [w, 0.18, 0.06]);
    // Floor joints add scale cues to tile/concrete interiors without excessive polygons.
    if (floor === 'tile' || floor === 'marble') {
      for (let x = -w / 2 + 1; x < w / 2; x += 2) this.box('trim', [x, 0.006, 0], [0.012, 0.006, d - 0.15]);
      for (let z = -d / 2 + 1; z < d / 2; z += 2) this.box('trim', [0, 0.006, z], [w - 0.15, 0.006, 0.012]);
    }
    for (const a of [-1, 1]) {
      this.box(wall, [a * (w / 2 + 0.1), h / 2, 0], [0.2, h, d]);
      this.box('trim', [a * (w / 2 - 0.02), 0.08, 0], [0.04, 0.16, d]);
      this.box('trim', [a * (w / 2 - 0.05), h - 0.08, 0], [0.1, 0.14, d]);
      // Repeated pilaster/panel rhythm gives long side walls architectural depth.
      for (let z = -d / 2 + 1; z < d / 2; z += 3) {
        this.box('trim', [a * (w / 2 - 0.05), h / 2, z], [0.1, h, 0.22]);
        this.box('accent', [a * (w / 2 - 0.035), h * 0.48, z], [0.035, Math.max(0.5, h - 0.9), 0.045]);
      }
    }
    this.box('trim', [0, 0.08, -d / 2 + 0.02], [w, 0.16, 0.04]);
    this.box('trim', [0, h + 0.08, 0], [w, 0.16, d]);
    // Recessed ceiling light housings create visible fixture rhythm in interiors.
    for (let x = -w / 2 + 1.6; x < w / 2; x += 3.2) {
      this.box('dark', [x, h + 0.015, 0], [0.72, 0.035, 0.22]);
      this.box('glow', [x, h - 0.012, 0], [0.56, 0.018, 0.12]);
    }
    for (let z = -d / 2 + 1.5; z < d / 2; z += 2.6) {
      this.box('wall', [0, h - 0.08, z], [w, 0.16, 0.16]);
      for (const x of [-w / 4, w / 4]) this.box('glow', [x, h - 0.02, z + 1], [1.2, 0.03, 0.3]);
    }
    if (windows) for (let x = -w / 2 + 2; x < w / 2 - 1.4; x += 2.8) {
      const wh = Math.min(1.9, h - 1.4), y = 0.95 + wh / 2, z = -d / 2;
      this.box('glass', [x, y, z + 0.02], [1.9, wh, 0.03]);
      for (const a of [-0.97, 0, 0.97]) this.box('trim', [x + a, y, z + 0.06], [0.08, wh + 0.1, 0.08]);
      for (const a of [-wh / 2, wh / 2]) this.box('trim', [x, y + a, z + 0.08], [2.05, 0.09, 0.14]);
    }
  }
  ground(m: string, size = 160) { this.box(m, [0, -0.1, 0], [size, 0.2, size]); }
}

type Template = { interior: boolean; w: number; d: number; h: number; palette: string; particles?: Layout['particles']; description: string; build: (b: B, c: { w: number; d: number; h: number; style: string; k: number }) => object };

export const TEMPLATES: Record<string, Template> = {
  city: { interior: false, w: 34, d: 30, h: 30, palette: 'golden', description: 'Modern downtown: skyscrapers, road, sidewalks, street furniture.', build: (b, { k, style }) => {
    b.ground('concrete'); b.box('asphalt', [0, 0.005, 3], [120, 0.02, 7]);
    if (style === 'rain') for (const [x, z, w, d] of [[-13, 2.2, 3.2, 1.1], [-7, 4.0, 2.4, 0.9], [0, 2.6, 3.8, 1.2], [7, 4.1, 2.8, 0.85], [13, 2.0, 3.0, 1.0]]) b.box('water', [x, 0.025, z], [w, 0.018, d]);
    for (let x = -30; x <= 30; x += 3) b.box('trim', [x, 0.022, 3], [1.4, 0.01, 0.14]);
    for (let z = 0.2; z < 6; z += 0.8) b.box('trim', [6, 0.024, z], [2.4, 0.01, 0.4]);
    for (let i = -3; i <= 3; i++) b.tower(i * 8.5, -14 - b.rnd(0, 5), b.rnd(5, 7), b.rnd(14, 34), 5, i % 2 ? 'glass' : 'concrete');
    for (let x = -16; x <= 16; x += 8) { b.cyl('dark', x, 2, -1.4, 0.07, 4); b.solid(x, -1.4, 0.2, 4, 0.2); b.lamp(x, 3.85, -1.1); }
    for (let i = 0; i < 6 * k; i++) b.tree(-15 + i * 5.5, -6, b.rnd(3, 4));
    for (const x of [-9, 9]) { b.block('wood', x, -3.5, 2, 0.45, 0.5); b.box('wood', [x, 0.75, -3.72], [2, 0.4, 0.08]); }
    return { sidewalk: [0, 0, -3], crossing: [6, 0, 3], farSidewalk: [0, 0, 8], corner: [-12, 0, -3] };
  } },
  residential: { interior: false, w: 34, d: 30, h: 8, palette: 'afternoon', description: 'Residential street with detailed houses, fences, gardens and driveways.', build: (b, { style }) => {
    b.ground('grass'); b.box('asphalt', [0, 0.005, 3], [120, 0.02, 6]); b.box('concrete', [0, 0.012, -1], [120, 0.02, 1.8]);
    for (let i = -2; i <= 2; i++) {
      const x = i * 8, wall = style === 'brick' || i % 2 ? 'brick' : 'wall';
      b.block(wall, x, -11, 5.6, 3.6, 4.6);
      for (const a of [-1, 1]) b.box('fabric', [x + a * 1.45, 4.35, -11], [3.35, 0.18, 5.1], [0, 0, -a * 0.5]);
      for (let j = 0; j < 7; j++) b.box(wall, [x, 3.7 + j * 0.2, -11], [5.4 - j * 0.73, 0.2, 4.6]);
      b.box('trim', [x, 3.62, -8.66], [5.8, 0.14, 0.12]); b.box('darkwood', [x + 1.3, 1.1, -8.66], [1, 2.2, 0.08]);
      for (const wx of [-1.5, -0.2]) { b.box('glass', [x + wx, 1.7, -8.68], [0.95, 1.1, 0.04]); b.box('trim', [x + wx, 1.1, -8.62], [1.1, 0.08, 0.14]); b.box('trim', [x + wx, 1.7, -8.64], [0.05, 1.1, 0.04]); }
      b.box('concrete', [x + 1.3, 0.03, -5.3], [1.3, 0.04, 6.6]);
      for (let f = -3.4; f < 0.5; f += 0.3) b.box('trim', [x + f, 0.45, -2.3], [0.1, 0.9, 0.05]);
      b.box('trim', [x - 1.5, 0.65, -2.33], [3.9, 0.07, 0.04]); b.solid(x - 1.5, -2.3, 3.9, 0.9, 0.12);
      b.tree(x - 3.6, -6, b.rnd(3, 4.4));
    }
    return { sidewalk: [0, 0, -1], door: [1.3, 0, -7.6], road: [0, 0, 3], yard: [-1.2, 0, -5] };
  } },
  home: { interior: true, w: 12, d: 10, h: 3.4, palette: 'interior', description: 'Apartment or luxury residence: lounge, dining, kitchen, art. style: apartment | luxury.', build: (b, { w, d, h, style }) => {
    const lux = style === 'luxury';
    b.shell(w, d, h, lux ? 'marble' : 'floor');
    b.box('carpet', [-2.2, 0.01, -1.2], [3.8, 0.02, 3.2]);
    b.sofa(-2.2, -2.6, lux ? 3 : 2.2, lux ? 'linen' : 'fabric', 'sofa'); b.table(-2.2, -1, 1.2, 0.6, lux ? 'marble' : 'wood', 0.4);
    b.cabinet(4.8, -4.0, 1.25, 1.05, 0.55, 'darkwood'); b.door(-5.35, 3.9, 1.05, 2.25, 'darkwood');
    b.block('darkwood', -2.2, 0.9, 2.2, 0.5, 0.4); b.box('dark', [-2.2, 1.05, 0.9], [1.6, 0.9, 0.08]);
    b.table(2.8, -1, 1.8, 1, 'darkwood'); b.chair(2.8, -1.9, 0, 'fabric', 'diningNorth'); b.chair(2.8, -0.1, Math.PI, 'fabric', 'diningSouth');
    b.block('accent', w / 2 - 0.4, -2.8, 0.7, 0.9, 3); b.box('marble', [w / 2 - 0.4, 0.93, -2.8], [0.75, 0.06, 3.05]);
    b.box('accent', [w / 2 - 0.22, 2.1, -2.8], [0.4, 0.7, 3]); b.block('metal', w / 2 - 0.45, -0.7, 0.8, 2.1, 0.8);
    b.shelf(-w / 2 + 0.35, -3.8, 0.6, 2.2); b.plant(-w / 2 + 0.6, 1.8); b.plant(0.2, -d / 2 + 0.55, 1.6);
    b.box('gold', [-w / 2 + 0.04, 1.8, 0], [0.04, 0.9, 1.4]); b.box('accent', [-w / 2 + 0.07, 1.8, 0], [0.02, 0.76, 1.26]);
    b.lamp(-2.2, h - 0.6, -1.4); b.lamp(2.8, h - 0.7, -1);
    if (lux) for (const x of [-5, 5]) { b.cyl('marble', x, h / 2, 2.8, 0.24, h); b.solid(x, 2.8, 0.5, h, 0.5); }
    return { center: [0.2, 0, 1.6], lounge: [-0.2, 0, -1.4], kitchen: [3.9, 0, -2.6], window: [0.9, 0, -3.8] };
  } },
  office: { interior: true, w: 16, d: 12, h: 3.8, palette: 'interior', description: 'Corporate floor with workstations and a glazed meeting room.', build: (b, { w, d, h, k }) => {
    b.shell(w, d, h, 'carpet');
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) {
      const x = -6.4 + i * 2.6, z = -3.4 + r * 2.8;
      b.table(x, z, 1.7, 0.8, 'linen'); b.monitor(x, 1.12, z - 0.18, 0.7, 0.42);
      b.box('dark', [x, 0.86, z - 0.18], [0.06, 0.2, 0.06]); b.box('dark', [x, 0.8, z + 0.14], [0.45, 0.02, 0.16]);
      b.chair(x, z + 0.72, Math.PI, 'accent', `desk${r * 3 + i + 1}`);
    }
    b.table(4.6, -1.8, 2.2, 4, 'darkwood');
    for (let i = 0; i < 3 * k; i++) { const z = -3.2 + i * 1.3; b.chair(3.15, z, Math.PI / 2, 'dark', `meetL${i + 1}`); b.chair(6.05, z, -Math.PI / 2, 'dark', `meetR${i + 1}`); }
    for (let z = -5; z <= 0.01; z += 1.25) b.box('metal', [2.1, h / 2, z], [0.08, h, 0.06]);
    b.box('dark', [4.6, 2.1, -d / 2 + 0.14], [2.4, 1.3, 0.08]); b.box('screen', [4.6, 2.1, -d / 2 + 0.19], [2.2, 1.14, 0.01]);
    b.plant(-w / 2 + 0.5, 2.4); b.plant(w / 2 - 0.5, 2.4); b.lamp(4.6, h - 0.8, -1.8, '#fff1dc');
    return { lobby: [0, 0, 3], aisle: [0.8, 0, -1.5], boardroom: [4.6, 0, 1.4], window: [0.2, 0, -5] };
  } },
  boardroom: { interior: true, w: 18, d: 14, h: 4.6, palette: 'interiorNight', description: 'Executive boardroom with long polished conference table, twelve seats, glass walls, city view, presentation display and practical lighting.', build: (b, { w, d, h }) => {
    b.shell(w, d, h, 'marble', 'wall', false);
    for (const x of [-7.2, -3.6, 0, 3.6, 7.2]) {
      b.box('glass', [x, 2.1, -d / 2 + 0.12], [3.35, 3.55, 0.055]);
      b.box('metal', [x - 1.7, 2.1, -d / 2 + 0.16], [0.07, 3.7, 0.09]);
      b.box('metal', [x + 1.7, 2.1, -d / 2 + 0.16], [0.07, 3.7, 0.09]);
    }
    b.table(0, -0.9, 8.2, 1.85, 'darkwood', 0.78);
    b.box('marble', [0, 0.83, -0.9], [7.8, 0.025, 0.22]);
    for (const x of [-2.8, 0, 2.8]) b.cyl('metal', x, 0.83, -0.9, 0.09, 0.035);
    let seat = 0;
    for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
      // Leave a real stand-up pocket between the rear row and the conference table.
      b.chair(x, -2.95, 0, 'dark', `boardSeat${++seat}`, -1);
      b.chair(x, 0.45, Math.PI, 'dark', `boardSeat${++seat}`, -1);
    }
    // Side chairs are set beyond the table ends so their exit marks remain walkable.
    b.chair(-5.6, -0.9, Math.PI / 2, 'accent', `boardSeat${++seat}`, -1);
    b.chair(5.6, -0.9, -Math.PI / 2, 'accent', `boardSeat${++seat}`, -1);
    b.block('dark', 0, -6.1, 5.8, 2.0, 0.42, 0.7);
    b.box('screen', [0, 2.05, -5.86], [5.25, 1.55, 0.035]);
    b.cabinet(-6.8, 3.6, 2.1, 1.0, 0.55, 'darkwood');
    for (const x of [-6.2, 6.2]) { b.block('accent', x, -5.2, 0.22, 2.2, 0.22); b.box('gold', [x, 2.4, -5.2], [0.65, 0.42, 0.04]); }
    for (const x of [-5.5, -1.8, 1.8, 5.5]) b.ceilingFixture(x, h - 0.16, 0, 1.5, '#fff0d8');
    b.plant(-7.6, 4.7, 1.8); b.plant(7.6, 4.7, 1.8);
    return { center: [0, 0, 2.7], presentation: [0, 0, -5.0], headOfTable: [0, 0, -4.0], entry: [0, 0, 5.3], leftAisle: [-6.7, 0, 1.0], rightAisle: [6.7, 0, 1.0] };
  } },
  busInterior: { interior: true, w: 6.6, d: 15, h: 3.5, palette: 'interiorNight', description: 'Modern city bus interior with paired passenger seats, central aisle, grab rails, driver cockpit, route display and rain-streaked windows.', build: (b, { w, d, h }) => {
    b.shell(w, d, h, 'rubber', 'metal', false);
    for (const x of [-w / 2 + 0.08, w / 2 - 0.08]) {
      b.box('glass', [x, 2.05, -0.2], [0.045, 1.45, 12.2]);
      for (let i = 0; i < 18; i++) {
        const z = -5.4 + (i % 9) * 1.3, y = 1.58 + Math.floor(i / 9) * 0.62;
        b.box('water', [x * 0.985, y, z], [0.012, 0.18 + (i % 4) * 0.1, 0.012]);
      }
      for (const z of [-5.3, -2.0, 1.3, 4.6]) b.box('metal', [x * 0.98, 2.05, z], [0.09, 1.6, 0.08]);
      b.box('metal', [x * 0.98, 2.82, -0.2], [0.09, 0.08, 12.4]);
    }
    for (const x of [-2.6, 2.6]) b.block('dark', x, 4.8, 1.15, 0.65, 2.2, 0.18);
    b.block('dark', 0, -6.25, 4.8, 1.35, 0.28, 0.8);
    b.box('glass', [0, 1.8, -6.05], [4.6, 1.4, 0.045]);
    b.monitor(-1.35, 2.35, -6.0, 0.8, 0.45);
    b.chair(1.15, -5.35, Math.PI, 'dark', 'driverSeat', -1);
    let seat = 0;
    for (const z of [-3.8, -1.3, 1.2, 3.7, 5.8]) {
      b.chair(-2.0, z, Math.PI / 2, 'accent', `passengerSeat${++seat}`);
      b.chair(2.0, z, -Math.PI / 2, 'accent', `passengerSeat${++seat}`);
    }
    for (const x of [-2.85, 2.85]) {
      for (const z of [-4.4, -1.0, 2.4, 5.5]) { b.cyl('stainless', x, 1.65, z, 0.045, 2.8); b.solid(x, z, 0.12, 2.8, 0.12); }
      b.cyl('stainless', x, 2.95, 0, 0.035, 11.5, [Math.PI / 2, 0, 0]);
    }
    b.box('dark', [0, 3.05, -4.6], [2.4, 0.42, 0.12]);
    b.box('screen', [0, 3.06, -4.52], [2.15, 0.25, 0.025]);
    for (const z of [-3.0, 0.5, 4.0]) b.box('safety', [2.9, 2.3, z], [0.08, 0.12, 0.12]);
    b.ceilingFixture(0, h - 0.12, -2.8, 2.4, '#e7f2ff');
    b.ceilingFixture(0, h - 0.12, 1.8, 2.4, '#e7f2ff');
    return { aisle: [0, 0, 0.2], front: [0, 0, -5.0], rear: [0, 0, 6.4], door: [0, 0, 4.9], windowLeft: [-2.8, 0, 0], windowRight: [2.8, 0, 0] };
  } },
  elevator: { interior: true, w: 6.4, d: 6.0, h: 3.8, palette: 'interiorNight', description: 'Premium executive elevator with brushed stainless panels, full-height mirror, warm ceiling coves, floor indicator and control panel.', build: (b, { w, d, h }) => {
    b.shell(w, d, h, 'marble', 'stainless', false);
    b.box('glass', [0, 1.9, -d / 2 + 0.16], [w - 0.5, 3.35, 0.035]);
    for (const x of [-w / 2 + 0.28, w / 2 - 0.28]) b.box('gold', [x, 1.9, -d / 2 + 0.12], [0.08, 3.45, 0.08]);
    b.box('dark', [0, 1.18, d / 2 - 0.08], [2.15, 2.45, 0.12]);
    b.box('stainless', [-0.53, 1.18, d / 2 - 0.15], [1.02, 2.32, 0.06]);
    b.box('stainless', [0.53, 1.18, d / 2 - 0.15], [1.02, 2.32, 0.06]);
    b.box('dark', [w / 2 - 0.18, 1.55, 0.25], [0.08, 1.8, 0.72]);
    b.box('screen', [w / 2 - 0.12, 2.45, 0.25], [0.025, 0.38, 0.48]);
    for (let i = 0; i < 8; i++) b.cyl('gold', w / 2 - 0.12, 1.92 - i * 0.18, 0.25, 0.045, 0.035, [0, 0, Math.PI / 2]);
    b.box('glow', [0, h - 0.18, 0], [w - 0.5, 0.06, d - 0.5]);
    b.box('stainless', [0, 0.92, d / 2 - 0.52], [w - 1.0, 0.055, 0.055]);
    b.box('stainless', [0, 0.92, -d / 2 + 0.52], [w - 1.0, 0.055, 0.055]);
    b.lamp(-1.9, h - 0.5, -1.8, '#ffe0bb', 2.5); b.lamp(1.9, h - 0.5, 1.8, '#ffe0bb', 2.5);
    return { center: [0, 0, 0], mirror: [0, 0, -2.45], doors: [0, 0, 2.0], panel: [1.9, 0, 0.25], left: [-2.0, 0, 0], right: [2.0, 0, -1.2] };
  } },
  rooftop: { interior: false, w: 24, d: 20, h: 9, palette: 'night', particles: 'dust', description: 'High-rise rooftop at night with safe parapets, HVAC equipment, access door, warning lights and layered city skyline.', build: (b, { w, d }) => {
    b.ground('concrete', 160);
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) {
      b.block('concrete', x, 0, 0.24, 1.25, d); b.box('trim', [x, 1.28, 0], [0.34, 0.08, d + 0.12]);
      for (const z of [-7, 0, 7]) b.lamp(x, 1.6, z, '#ffb46e', 1.8);
    }
    for (const z of [-d / 2 + 0.12, d / 2 - 0.12]) {
      b.block('concrete', 0, z, w, 1.25, 0.24); b.box('trim', [0, 1.28, z], [w + 0.12, 0.08, 0.34]);
    }
    for (const x of [-7, 7]) {
      b.block('metal', x, -5.6, 2.8, 1.5, 1.8, 0.2);
      for (let i = 0; i < 5; i++) b.box('dark', [x - 0.9 + i * 0.45, 1.08, -5.6], [0.08, 0.75, 1.45]);
      b.cyl('stainless', x, 1.95, -5.6, 0.18, 0.22); b.solid(x, -5.6, 3.0, 1.9, 2.0);
    }
    b.block('brick', -8.6, 6.0, 3.4, 2.7, 2.6); b.door(-8.6, 4.65, 1.15, 2.25, 'darkwood');
    b.box('glow', [0, 0.04, 0], [5.8, 0.025, 4.0]);
    for (let i = -5; i <= 5; i++) {
      const x = i * 5.5, towerH = 8 + ((i * i + 3) % 6) * 2.2;
      b.tower(x, -23, 3.5, towerH, 3.5, i % 2 ? 'glass' : 'dark');
      b.box('glow', [x, towerH + 0.08, -23], [0.1, 0.12, 0.1]);
    }
    for (const x of [-3.5, 3.5]) { b.cyl('metal', x, 3.0, 7.2, 0.045, 6); b.box('safety', [x, 5.9, 7.2], [0.38, 0.22, 0.04]); }
    return { center: [0, 0, 0], access: [-5.7, 0, 7.3], skyline: [0, 0, -7.5], hvacSide: [7, 0, -2.6], safeArea: [0, 0, 4.2] };
  } },
  school: { interior: true, w: 14, d: 12, h: 3.8, palette: 'interior', description: 'style: classroom | lecture | library.', build: (b, { w, d, h, style }) => {
    b.shell(w, d, h, style === 'library' ? 'floor' : 'tile', 'wall', style !== 'library');
    if (style === 'library') {
      for (const x of [-5.6, -3.4, 3.4, 5.6]) for (const z of [-4.6, -2.2, 0.2]) b.shelf(x, z, 1.8, 2.6);
      b.shelf(0, -d / 2 + 0.3, 3.6, 3);
      b.table(0, -1, 1.6, 3, 'darkwood'); for (let i = 0; i < 3; i++) { b.chair(-1.15, -2 + i, Math.PI / 2, 'accent', `readL${i + 1}`); b.chair(1.15, -2 + i, -Math.PI / 2, 'accent', `readR${i + 1}`); }
      b.lamp(0, 2.6, -2); b.lamp(0, 2.6, 0);
      return { center: [0, 0, 2.4], stacks: [-4.5, 0, 1.8], desk: [2, 0, 2], back: [0, 0, -4] };
    }
    b.box('dark', [0, 2, -d / 2 + 0.16], [5, 1.5, 0.06]); b.box('trim', [0, 1.2, -d / 2 + 0.22], [5.1, 0.07, 0.14]);
    b.table(-3.6, -3.8, 1.8, 0.8, 'darkwood');
    const tiers = style === 'lecture';
    for (let r = 0; r < 3; r++) for (const x of [-4, -1.5, 1.5, 4]) {
      const z = -1.6 + r * 1.9;
      b.table(x, z, 1.4, tiers ? 0.5 : 0.65); b.chair(x, z + 0.65, Math.PI, 'accent', `seat${Object.keys(b.seats).length + 1}`);
    }
    if (tiers) b.box('darkwood', [0, 0.08, -4.6], [w * 0.6, 0.16, 1]);
    b.shelf(w / 2 - 0.3, -4.6, 0.5, 2); b.lamp(0, h - 0.6, -3, '#fff6e8');
    return { board: [0, 0, -3.6], aisle: [0, 0, 1], door: [w / 2 - 1.2, 0, 3.6], teacher: [-2, 0, -3.4] };
  } },
  hospital: { interior: true, w: 14, d: 10, h: 3.5, palette: 'interior', description: 'Ward with beds, monitors, IV stands, curtains and nurse station.', build: (b, { w, d, h }) => {
    b.shell(w, d, h, 'tile');
    [-4.6, -1.4, 1.8].forEach((x, i) => {
      b.box('metal', [x, 0.35, -3.3], [1.1, 0.14, 2.2]); b.box('linen', [x, 0.52, -3.3], [1.02, 0.2, 2.1]); b.box('accent', [x, 0.64, -2.9], [1.05, 0.07, 1.3]);
      b.box('linen', [x, 0.7, -4.1], [0.7, 0.14, 0.35]); b.box('trim', [x, 0.8, -4.45], [1.15, 0.8, 0.08]);
      for (const a of [-0.5, 0.5]) for (const c of [-4.3, -2.3]) b.cyl('dark', x + a, 0.15, c, 0.07, 0.3);
      b.solid(x, -3.35, 1.15, 0.75, 2.3);
      b.seats[`bed${i + 1}`] = { kind: 'bed', center: [x, 0, -3.3], halfExtents: [0.55, 0.4, 1.1], seatHeight: 0.62, exit: [x, 0, -1.6] };
      b.cyl('metal', x - 0.85, 1, -4, 0.025, 2); b.box('glass', [x - 0.85, 1.85, -4], [0.16, 0.26, 0.06]); b.solid(x - 0.85, -4, 0.2, 2, 0.2);
      b.monitor(x + 0.8, 1.45, -4.75, 0.55, 0.42);
      b.box('metal', [x + 1.55, 2.6, -3.4], [0.04, 0.05, 2.8]); for (let z = -4.6; z < -3.6; z += 0.18) b.box('linen', [x + 1.55, 1.45, z], [0.07, 2.2, 0.14]);
    });
    b.block('accent', 5.2, 0, 1, 1.05, 2.8); b.box('marble', [5.2, 1.09, 0], [1.1, 0.08, 2.9]); b.chair(6.3, 0, -Math.PI / 2, 'dark', 'nurse');
    b.plant(-w / 2 + 0.5, 2.5); b.lamp(-1.4, h - 0.6, -2, '#eef6ff');
    return { corridor: [0, 0, 1.6], station: [3.9, 0, 0], bedside: [0.2, 0, -2.2], entry: [-4.5, 0, 2.8] };
  } },
  factory: { interior: true, w: 20, d: 14, h: 6, palette: 'interior', particles: 'dust', description: 'Production hall: conveyor, machines, tanks, pipes, safety lanes.', build: (b, { w, d, h, k }) => {
    b.shell(w, d, h, 'concrete', 'brick');
    b.block('dark', 0, -1.5, 13, 0.8, 1.1);
    for (let x = -6.2; x < 6.4; x += 0.45) b.cyl('metal', x, 0.86, -1.5, 0.07, 1.05, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6 * k; i++) b.box('wood', [-5.5 + i * 2.1, 1.14, -1.5], [0.55, 0.42, 0.55]);
    for (const x of [-7, -2.4, 2.4, 7]) { b.block('accent', x, -5, 2.4, 2.2, 1.4); b.box('screen', [x - 0.6, 1.5, -4.28], [0.5, 0.35, 0.02]); b.box('gold', [x, 0.12, -4.25], [2.4, 0.24, 0.04]); b.cyl('metal', x + 0.7, 3.1, -5, 0.18, 1.8); }
    for (const x of [-8.6, 8.6]) { b.cyl('metal', x, 1.7, 1, 0.8, 3.4); b.add('ball', 'metal', [x, 3.4, 1], [0.8, 0.45, 0.8]); b.solid(x, 1, 1.6, 3.8, 1.6); }
    for (const y of [4.4, 4.9]) b.cyl(y > 4.5 ? 'gold' : 'metal', 0, y, -6.6, 0.14, w - 0.4, [0, 0, Math.PI / 2]);
    for (const z of [0.2, 2.6]) b.box('gold', [0, 0.008, z], [w - 2, 0.015, 0.1]);
    for (let x = -8; x <= 8; x += 4) b.box('metal', [x, h - 0.45, 0], [0.18, 0.3, d]);
    b.lamp(-4, 4.4, -2); b.lamp(4, 4.4, -2);
    return { aisle: [0, 0, 1.4], line: [0, 0, -0.3], control: [-6, 0, 3.4], dock: [6, 0, 4] };
  } },
  dining: { interior: true, w: 14, d: 11, h: 3.8, palette: 'interiorNight', description: 'style: restaurant | cafe | mall.', build: (b, { w, d, h, style, k }) => {
    const mall = style === 'mall';
    b.shell(w, d, h, mall ? 'marble' : style === 'cafe' ? 'tile' : 'floor', style === 'mall' ? 'wall' : 'brick', false);
    if (mall) {
      for (const x of [-4.6, 0, 4.6]) { b.box('glass', [x, 1.4, -d / 2 + 0.06], [3.8, 2.6, 0.05]); b.box('neon', [x, 2.95, -d / 2 + 0.12], [2.4, 0.28, 0.03]); for (const a of [-1, 0, 1]) { b.block('trim', x + a, -4.7, 0.5, 0.5, 0.4); b.add('cone', a ? 'fabric' : 'accent', [x + a, 1.05, -4.7], [0.24, 1.1, 0.2]); } }
      for (const x of [-3, 3]) { b.plant(x, -1, 1.8); b.sofa(x, 0.6, 1.8, 'accent', x < 0 ? 'benchL' : 'benchR'); }
      b.lamp(0, h - 0.5, -2);
      return { atrium: [0, 0, 1], shopfront: [0, 0, -3.4], left: [-5, 0, 2], right: [5, 0, 2] };
    }
    b.block('darkwood', -3, -3.9, 4.4, 1.05, 0.8); b.box('marble', [-3, 1.1, -3.9], [4.6, 0.09, 0.95]); b.shelf(-3, -d / 2 + 0.25, 4, 2.6);
    b.box('metal', [-4.2, 1.4, -3.9], [0.6, 0.5, 0.45]);
    let n = 0;
    for (const x of [-4.2, 0, 4.2]) for (const z of [-1.2, 1.4]) {
      if (++n > 6 * k) continue;
      b.cyl('wood', x, 0.75, z, 0.55, 0.07); b.cyl('metal', x, 0.37, z, 0.06, 0.74); b.solid(x, z, 1.1, 0.8, 1.1);
      b.chair(x - 0.9, z, Math.PI / 2, 'fabric', `table${n}A`); b.chair(x + 0.9, z, -Math.PI / 2, 'fabric', `table${n}B`);
      b.cyl('glow', x, 0.86, z, 0.04, 0.14);
    }
    b.plant(w / 2 - 0.6, -d / 2 + 0.6, 1.8); for (const x of [-4.2, 0, 4.2]) b.lamp(x, 2.5, -1.2);
    return { entry: [0, 0, 4], counter: [-3, 0, -2.8], aisle: [2.1, 0, 0.1], corner: [5.6, 0, -3.6] };
  } },
  transit: { interior: true, w: 22, d: 14, h: 6, palette: 'interior', description: 'style: airport | rail.', build: (b, { w, d, h, style }) => {
    const rail = style === 'rail';
    b.shell(w, d, h, rail ? 'concrete' : 'tile', rail ? 'brick' : 'wall', !rail);
    if (rail) {
      for (const z of [-5.4, -4.2]) b.box('metal', [0, 0.06, z], [w, 0.1, 0.1]);
      for (let x = -w / 2 + 0.4; x < w / 2; x += 0.8) b.box('darkwood', [x, 0.02, -4.8], [0.25, 0.04, 2]);
      b.block('accent', 0, -4.8, 15, 2.8, 1.8, 0.2);
      for (let x = -6.4; x <= 6.4; x += 1.6) b.box('glass', [x, 1.95, -3.88], [1.1, 0.95, 0.03]);
      b.box('gold', [0, 0.015, -3.2], [w, 0.02, 0.25]);
    } else {
      for (const x of [-7, -3.5, 0]) { b.block('linen', x, -4.2, 2.2, 1.1, 0.8); b.box('screen', [x, 1.45, -4.2], [0.6, 0.4, 0.05]); b.box('dark', [x + 1.4, 0.2, -4.2], [0.5, 0.4, 1.6]); }
      b.add('cyl', 'trim', [6, 4.4, -6], [0.55, 4.5, 0.55], [0, 0, Math.PI / 2]); b.box('trim', [6, 4.4, -5.8], [1, 0.08, 2.4]);
    }
    let n = 0;
    for (const x of [-5, 0, 5]) for (let i = -2; i <= 2; i++) b.chair(x + i * 0.56, 0.6, Math.PI, 'accent', `wait${++n}`);
    for (const x of [-8, 8]) { b.cyl('metal', x, h / 2, -2, 0.25, h); b.solid(x, -2, 0.5, h, 0.5); b.block('fabric', x * 0.85, 2.4, 0.45, 0.65, 0.3); }
    b.box('dark', [0, 3.9, -2], [4.2, 1, 0.14]); for (let i = 0; i < 4; i++) b.box('screen', [0, 4.25 - i * 0.22, -1.92], [3.8, 0.09, 0.01]);
    b.lamp(-5, 4.6, 0, '#f2f8ff'); b.lamp(5, 4.6, 0, '#f2f8ff');
    return { concourse: [0, 0, 3], platform: [0, 0, -2.4], checkIn: [-3.5, 0, -2.8], exit: [9.5, 0, 4.6] };
  } },
  nature: { interior: false, w: 30, d: 30, h: 20, palette: 'day', description: 'style: forest | mountain | beach | desert.', build: (b, { style, k }) => {
    const beach = style === 'beach', desert = style === 'desert', mtn = style === 'mountain';
    b.ground(beach || desert ? 'sand' : mtn ? 'rock' : 'grass', 200);
    const out = () => { let x = 0, z = 0; do { x = b.rnd(-28, 28); z = b.rnd(-30, 14); } while (Math.abs(x) < 6 && z > -12); return [x, z]; };
    if (beach) {
      b.box('water', [0, 0.02, -40], [200, 0.03, 50]); for (const z of [-15, -13.5]) b.box('snow', [0, 0.04, z], [200, 0.02, 0.2]);
      for (let i = 0; i < 7; i++) { const x = (i % 2 ? 1 : -1) * b.rnd(7, 18), z = b.rnd(-10, 8); b.cyl('wood', x, 2.2, z, 0.17, 4.4); b.solid(x, z, 0.4, 4.4, 0.4); for (let j = 0; j < 6; j++) { const a = j * 1.05; b.add('ball', 'leaf', [x + Math.cos(a), 4.35, z + Math.sin(a)], [1.2, 0.09, 0.3], [0, -a, -0.25]); } }
      b.cyl('trim', -3.5, 1.1, -2, 0.04, 2.2); b.add('cone', 'fabric', [-3.5, 2.3, -2], [1.4, 0.45, 1.4]); b.block('linen', 3.5, -2, 0.8, 0.28, 1.9);
    } else if (desert) {
      for (let i = 0; i < 14; i++) { const [x, z] = out(); b.add('ball', 'sand', [x, -0.3, z - 8], [b.rnd(5, 10), b.rnd(1.2, 2.8), b.rnd(3, 6)]); }
      for (let i = 0; i < 26 * k; i++) { const [x, z] = out(); const s = b.rnd(0.2, 1); b.add('ball', 'rock', [x, s * 0.4, z], [s, s * 0.7, s * 0.85], [0, b.rnd(0, 3), 0]); b.solid(x, z, s * 1.6, s, s * 1.4); }
      for (const x of [-7, 8, 12]) { b.cyl('leaf', x, 1.3, -6, 0.28, 2.6); b.cyl('leaf', x + 0.5, 1.6, -6, 0.16, 1, [0, 0, -0.7]); b.solid(x, -6, 0.6, 2.6, 0.6); }
    } else {
      for (let i = 0; i < (mtn ? 40 : 110) * k; i++) { const [x, z] = out(); b.tree(x, z, b.rnd(3, 7), mtn || i % 3 === 0); }
      for (let i = 0; i < 160 * k; i++) { const [x, z] = out(); b.add('cone', 'leaf', [x * 0.6, 0.12, z * 0.6 + 6], [0.1, 0.25, 0.1]); }
      b.box('sand', [0, 0.008, 2], [2.6, 0.02, 30]);
    }
    if (mtn || style === 'forest') for (let i = -4; i <= 4; i++) { const h = b.rnd(14, mtn ? 34 : 18), x = i * 16, z = -55 - b.rnd(0, 12); b.add('cone', 'rock', [x, h / 2, z], [h * 0.75, h, h * 0.5]); if (mtn) b.add('cone', 'snow', [x, h * 0.86, z], [h * 0.222, h * 0.285, h * 0.15]); }
    return { clearing: [0, 0, 0], near: [0, 0, 6], far: [0, 0, -9], side: [-4.5, 0, 1] };
  } },
  scifi: { interior: true, w: 16, d: 14, h: 5, palette: 'interiorNight', particles: 'glow', description: 'style: interior | city (open-air futuristic city).', build: (b, { w, d, h }) => {
    b.shell(w, d, h, 'metal', 'dark', false);
    for (let z = -d / 2 + 1; z < d / 2; z += 2.4) for (const a of [-1, 1]) { b.box('metal', [a * (w / 2 - 0.25), h / 2, z], [0.3, h, 0.4]); b.box('screen', [a * (w / 2 - 0.42), h / 2, z], [0.04, h - 0.8, 0.07]); }
    b.cyl('dark', 0, 0.45, -2.4, 1.3, 0.9); b.cyl('screen', 0, 0.93, -2.4, 1.1, 0.04); b.solid(0, -2.4, 2.6, 1, 2.6);
    b.add('ball', 'screen', [0, 2.1, -2.4], [0.45, 0.45, 0.45]);
    for (const x of [-4.6, 4.6]) { b.block('dark', x, -5.6, 3, 1, 0.9); b.box('screen', [x, 1.8, -6.1], [2.8, 1.1, 0.05]); b.chair(x, -4.6, Math.PI, 'metal', x < 0 ? 'consoleL' : 'consoleR'); }
    b.box('neon', [0, 3.6, -d / 2 + 0.1], [7, 0.12, 0.04]); b.lamp(-3, 3.8, -2, '#70d8ff', 9); b.lamp(3, 3.8, -2, '#e070ff', 9);
    return { entry: [0, 0, 4], core: [0, 0, -0.4], left: [-4.6, 0, -3], right: [4.6, 0, -3] };
  } },
  futureCity: { interior: false, w: 34, d: 30, h: 45, palette: 'night', particles: 'rain', description: 'Neon futuristic city with skybridges and hover traffic.', build: (b) => {
    b.ground('asphalt'); b.box('dark', [0, 0.01, -1], [120, 0.02, 9]);
    for (const z of [-5.4, 3.4]) b.box('screen', [0, 0.03, z], [120, 0.02, 0.1]);
    for (let i = -4; i <= 4; i++) { const h = b.rnd(18, 46), x = i * 8, z = -15 - b.rnd(0, 8); b.tower(x, z, b.rnd(4, 6), h, 4.5, 'dark'); b.box(i % 2 ? 'neon' : 'screen', [x - 1.6, h * 0.55, z + 2.4], [0.18, h * 0.6, 0.06]); }
    for (const y of [8, 14]) b.box('metal', [0, y, -16], [60, 0.6, 1.2]);
    for (let i = 0; i < 7; i++) { const x = b.rnd(-20, 20), y = b.rnd(5, 16), z = b.rnd(-9, -6); b.add('ball', 'metal', [x, y, z], [1.2, 0.35, 0.6]); b.box('neon', [x, y - 0.3, z], [1.4, 0.06, 0.4]); }
    for (const x of [-9, -3, 3, 9]) { b.block('metal', x, -4, 0.3, 1.1, 0.3); b.lamp(x, 1.35, -4, '#80d8ff'); }
    return { plaza: [0, 0, -2], walkway: [0, 0, 3], left: [-6, 0, -1], right: [6, 0, -1] };
  } },
  campus: { interior: false, w: 34, d: 30, h: 18, palette: 'afternoon', description: 'University campus courtyard with detailed academic facade, colonnade, planted quad, benches and paths.', build: (b, { k }) => {
    b.ground('grass', 150);
    b.box('pavement', [0, 0.015, 2], [34, 0.05, 9]);
    b.box('tile', [0, 0.045, 2], [2.2, 0.025, 9]);
    // Main academic building and layered facade
    b.block('brick', 0, -13, 23, 9.5, 4.2);
    b.box('trim', [0, 9.65, -10.82], [23.8, 0.28, 4.5]);
    b.box('darkwood', [0, 2.0, -10.78], [2.0, 4.0, 0.12]);
    b.box('glass', [0, 2.1, -10.69], [1.45, 2.9, 0.025]);
    for (const x of [-9,-6,-3,3,6,9]) {
      b.box('glass', [x, 3.0, -10.72], [1.55, 2.0, 0.035]);
      b.box('trim', [x, 3.0, -10.65], [1.68, 0.10, 0.12]);
      b.box('trim', [x, 3.0, -10.65], [0.09, 2.1, 0.12]);
      b.box('trim', [x, 6.3, -10.72], [1.55, 1.1, 0.035]);
    }
    for (const x of [-7.5,-2.5,2.5,7.5]) {
      b.cyl('ceramic', x, 2.7, -8.45, 0.28, 5.4);
      b.cyl('trim', x, 0.16, -8.45, 0.48, 0.32);
      b.cyl('trim', x, 5.45, -8.45, 0.43, 0.22);
      b.solid(x, -8.45, 0.58, 5.6, 0.58);
    }
    // Quad paths, seating, planters and campus furniture
    for (const x of [-13,-8,8,13]) {
      b.box('pavement', [x, 0.035, 1], [1.25, 0.04, 23]);
      for (const z of [-7,-1,5,11]) { b.plant(x + (x < 0 ? 1.2 : -1.2), z, 1.8); }
    }
    for (const x of [-5,5]) {
      b.block('darkwood', x, 5.2, 2.4, 0.48, 0.55);
      b.box('wood', [x, 0.78, 5.0], [2.35, 0.12, 0.52]);
      for (const dx of [-0.9,0.9]) b.box('metal', [x+dx,0.38,5.0],[0.08,0.72,0.08]);
      b.solid(x,5.0,2.5,0.85,0.65);
    }
    for (let i=0;i<Math.round(8*k);i++) { const x=-14+i*4; b.tree(x,8, b.rnd(2.8,4.2)); }
    for (const x of [-10,10]) { b.cyl('metal',x,3.0,3,0.045,6); b.box('safety',[x,5.9,3],[0.9,0.55,0.04]); }
    b.lamp(-12,4,0,'#fff0d2',5); b.lamp(12,4,0,'#fff0d2',5);
    return { quad:[0,0,2], entrance:[0,0,-6.4], garden:[-9,0,7], bench:[5,0,4.0], walkway:[0,0,10] };
  } },
  clinicOR: { interior: true, w: 16, d: 13, h: 4.2, palette: 'interior', description: 'Modern clinic operating theatre with surgical table, articulated lights, monitors, sterile storage and equipment.', build: (b,{w,d,h}) => {
    b.shell(w,d,h,'tile','wall',true);
    // Cleanable wall panels and ceiling service rails
    for (const x of [-5.5,0,5.5]) b.box('ceramic',[x,1.8,-d/2+0.18],[3.0,2.7,0.035]);
    for (const x of [-4.5,4.5]) b.box('stainless',[x,3.8,0],[0.12,0.12,d-1]);
    // Operating table and articulated support
    b.block('stainless',0,-1.0,2.5,0.72,0.95,0.62);
    b.box('linen',[0,1.42,-1.0],[2.35,0.12,0.86]);
    b.box('linen',[0,1.53,-1.48],[0.72,0.18,0.48]);
    b.cyl('stainless',0,0.35,-1.0,0.16,0.7);
    b.solid(0,-1.0,2.65,1.5,1.05);
    // Surgical light arms and twin lamp heads
    for (const x of [-1.8,1.8]) {
      b.cyl('stainless',x,3.45,-1.0,0.055,1.2);
      b.box('stainless',[x,2.95,-1.0],[0.95,0.16,0.75]);
      b.box('glow',[x,2.84,-1.0],[0.72,0.035,0.55]);
      b.lights.push({p:[x,2.75,-1.0],c:'#e5f4ff',i:3.2,d:5});
    }
    // Monitors, carts, cabinets and sinks
    for (const x of [-6.0,6.0]) {
      b.block('ceramic',x,-4.7,1.6,2.3,0.75);
      b.box('stainless',[x,2.5,-4.28],[1.5,0.12,0.08]);
      b.box('dark',[x,2.05,-4.24],[0.9,0.72,0.08]);
      b.box('screen',[x,2.05,-4.18],[0.78,0.58,0.025]);
      b.cyl('stainless',x,0.95,-2.9,0.035,1.9);
      b.box('stainless',[x,0.55,-2.9],[0.65,0.08,0.48]);
      for (const dx of [-0.22,0.22]) b.cyl('rubber',x+dx,0.12,-2.9,0.09,0.12);
      b.solid(x,-2.9,0.85,1.1,0.65);
    }
    b.block('ceramic',-6.1,2.0,1.5,2.1,1.0);
    b.box('stainless',[-6.1,2.9,2.0],[1.6,0.12,1.05]);
    b.box('tile',[6.0,2.0,3.7],[1.7,0.08,0.9]);
    b.box('glass',[6.0,2.55,3.7],[1.5,1.0,0.04]);
    b.lamp(0,h-0.55,3.5,'#f1f7ff',4);
    return { entry:[0,0,4.8], operatingTable:[0,0,0.5], monitorLeft:[-4,0,-2.5], monitorRight:[4,0,-2.5], prep:[-5,0,3.5] };
  } },
  outdoorPlatform: { interior: false, w: 32, d: 28, h: 9, palette: 'golden', particles: 'dust', description: 'Outdoor railway platform with detailed train carriage, rails, platform canopy, tactile edge and waiting area.', build: (b,{k}) => {
    b.ground('concrete',180);
    // Track bed, sleepers and paired rails
    b.box('rock',[0,0.02,-8],[150,0.18,7]);
    for (let z=-10.4;z<=-5.6;z+=0.8) b.box('darkwood',[0,0.18,z],[150,0.16,0.48]);
    for (const z of [-9.3,-6.7]) b.cyl('stainless',0,0.34,z,0.095,150,[0,0,Math.PI/2]);
    // Raised platform and tactile warning strip
    // Walkable platform deck: render surface only, not a blocking collision solid.
    b.box('tile',[0,0.39,-1.5],[150,0.42,5.2]);
    b.box('safety',[0,0.62,-3.65],[150,0.045,0.34]);
    for (let x=-15;x<=15;x+=1.0) b.box('safety',[x,0.65,-3.65],[0.06,0.035,0.28]);
    // Train carriage body, lower chassis, windows, doors and bogies
    b.block('linen',0,-8.2,34,3.15,4.1,0.65);
    b.box('accent',[0,2.05,-6.08],[34,0.38,0.08]);
    b.box('dark',[0,0.92,-6.05],[34,0.32,0.08]);
    for (let x=-15.0;x<=15.1;x+=3.0) {
      b.box('glass',[x,2.65,-6.04],[2.25,1.05,0.055]);
      b.box('trim',[x,2.65,-5.99],[2.38,1.18,0.07]);
      b.box('glass',[x,2.65,-5.94],[2.18,0.96,0.025]);
    }
    for (const x of [-10,0,10]) {
      b.box('metal',[x,2.1,-6.0],[1.15,2.35,0.09]);
      b.box('glass',[x,2.45,-5.94],[0.72,0.9,0.025]);
      b.cyl('rubber',x,0.55,-8.1,0.48,0.22,[Math.PI/2,0,0]);
    }
    // Canopy roof, columns, benches, timetable and lighting
    for (const x of [-13,-7,-1,5,11]) {
      b.cyl('stainless',x,3.0,-0.5,0.11,6.0);
      b.solid(x,-0.5,0.22,6.0,0.22);
    }
    b.box('metal',[-1,6.15,-0.5],[29,0.28,7.5]);
    b.box('darkwood',[-1,6.0,-0.5],[29,0.12,7.7]);
    for (const x of [-11,-3,5,13]) {
      b.block('darkwood',x,1.1,2.2,0.45,0.55);
      b.box('wood',[x,0.8,1.1],[2.1,0.12,0.5]);
      for (const dx of [-0.8,0.8]) b.box('stainless',[x+dx,0.4,1.1],[0.08,0.72,0.08]);
      b.solid(x,1.1,2.3,0.9,0.62);
    }
    b.box('dark',[0,3.1,2.5],[4.8,1.25,0.16]);
    b.box('screen',[0,3.1,2.4],[4.45,0.92,0.035]);
    for (const x of [-10,0,10]) b.lamp(x,5.55,-0.5,'#fff0cf',5);
    return { platform:[0,0,-1.5], waiting:[0,0,2.8], trackside:[0,0,-4.6], entrance:[15,0,3.0], benchLeft:[-8,0,3.0] };
  } },
  bunker: { interior: true, w: 20, d: 17, h: 4.4, palette: 'interior', particles: 'dust', description: 'Hardened underground doomsday bunker with blast doors, control room, supply racks, bunks, emergency lighting and long corridor.', build: (b,{w,d,h,k}) => {
    b.shell(w,d,h,'concrete','concrete',false);
    // Reinforced blast-door frame and sealed vault door
    b.block('dark',0,-d/2+0.25,4.2,3.6,0.42);
    b.box('stainless',[0,1.82,-d/2+0.48],[3.25,3.25,0.16]);
    b.door(0,-d/2+0.62,3.0,3.05,'stainless');
    for (const x of [-1.35,1.35]) for (const y of [0.65,1.45,2.25,3.0]) b.cyl('safety',x,y,-d/2+0.58,0.075,0.08,[Math.PI/2,0,0]);
    b.box('safety',[0,3.62,-d/2+0.55],[4.7,0.12,0.16]);
    // Command consoles and status wall
    b.block('dark',-5.6,-3.9,4.2,1.05,1.0,0.72);
    for (let i=0;i<3;i++) { const x=-6.8+i*1.2; b.monitor(x,1.95,-4.38,0.92,0.72); }
    b.box('dark',[5.2,2.45,-d/2+0.35],[5.8,1.45,0.12]);
    for(let i=0;i<8;i++) b.box(i%3?'screen':'safety',[2.8+(i%4)*1.55,2.45+Math.floor(i/4)*0.42,-d/2+0.43],[0.72,0.24,0.025]);
    // Supply racks, labelled crates and water canisters
    for(const x of [-8,8]) { b.shelf(x,-1.0,2.3,2.8); for(let i=0;i<4;i++){ b.crate(x+(i%2)*0.72-0.36,-0.65,0.52,i%2?'safety':'darkwood'); } }
    for(let i=0;i<5;i++){ const x=-7.5+i*1.0; b.cyl('stainless',x,0.7,4.6,0.25,1.2); b.box('safety',[x,1.34,4.6],[0.36,0.08,0.36]); }
    // Bunk beds along side wall
    for(const x of [-8,8]) for(let level=0;level<2;level++){ const y=0.65+level*1.15; b.box('metal',[x,y,5.4],[2.3,0.12,0.9]); b.box('linen',[x,y+0.12,5.4],[2.15,0.16,0.82]); b.box('metal',[x,y+0.5,5.78],[2.3,0.75,0.08]); }
    // Ceiling conduits, warning stripes and emergency fixtures
    for(const x of [-6,-2,2,6]){ b.cyl('metal',x,h-0.35,0,0.07,d-1,[Math.PI/2,0,0]); b.box('safety',[x,h-0.12,0],[0.42,0.08,1.0]); b.lamp(x,h-0.65,0,'#ffb35c',3); }
    return { corridor:[0,0,2.2], blastDoor:[0,0,-6.0], command:[-4.8,0,-2.8], supplies:[5.2,0,-0.4], bunks:[-8,0,5.4], storage:[0,0,6.2] };
  } },
  familyHome: { interior: true, w: 14, d: 12, h: 3.5, palette: 'interior', description: 'Detailed family home interior with living room, dining area, family photographs, toy storage, kitchen and warm practical lighting.', build: (b,{w,d,h}) => {
    b.shell(w,d,h,'wood','wall',true);
    // Living room focal wall and framed family art
    b.sofa(-2.7,-2.7,2.8,'fabric','familySofa'); b.table(-2.6,-0.9,1.25,0.8,'wood',0.42);
    b.box('darkwood',[-2.7,1.95,-d/2+0.28],[3.8,1.75,0.16]);
    for(const x of [-3.8,-2.7,-1.6]){ b.box('gold',[x,2.05,-d/2+0.18],[0.72,0.92,0.06]); b.box('accent',[x,2.05,-d/2+0.13],[0.58,0.76,0.025]); }
    // Dining set, kitchen island and cabinetry
    b.table(3.0,-1.5,2.4,1.25,'darkwood');
    for(const x of [2.1,3.9]) for(const z of [-2.35,-0.65]) b.chair(x,z,z< -1.5?0:Math.PI,'accent');
    b.block('accent',w/2-0.5,-3.4,0.85,2.2,3.2); b.box('marble',[w/2-0.5,2.28,-3.4],[0.95,0.12,3.3]);
    for(let i=0;i<4;i++) b.box('darkwood',[w/2-0.96,0.45+i*0.52,-4.2],[0.06,0.46,0.72]);
    // Toy basket, books, plant and floor rug
    b.box('carpet',[-2.6,0.015,-2.2],[4.2,0.025,3.1]);
    b.cyl('fabric',-5.2,0.22,1.4,0.48,0.42); for(let i=0;i<5;i++) b.add('ball',['gold','accent','leaf'][i%3],[-5.2+(i-2)*0.15,0.65+(i%2)*0.12,1.4],[0.18,0.18,0.18]);
    b.shelf(5.8,1.2,1.1,2.3); b.cabinet(5.9,-3.8,1.15,1.9,0.52,'darkwood'); b.door(-6.2,4.0,1.0,2.2,'darkwood'); b.plant(-5.6,-4.4,1.5); b.lamp(-2.6,2.9,-2.6,'#ffd7a0',4); b.lamp(3.1,3.0,1.7,'#ffe4bd',3);
    return { livingRoom:[-2.7,0,-1.8], sofa:[-4.5,0,-2.7], dining:[3,0,-0.4], kitchen:[5.2,0,-3.2], familyWall:[-2.7,0,-5.0], playArea:[-5,0,1.4] };
  } },
  eventHall: { interior: true, w: 22, d: 18, h: 7.2, palette: 'interior', particles: 'glow', description: 'Large event and celebration hall with stage, backdrop, banquet tables, chairs, ceiling trusses and layered decorative lighting.', build: (b,{w,d,h,k}) => {
    b.shell(w,d,h,'marble','wall',false);
    // Stage, stairs, curtains and backdrop
    b.block('darkwood',0,-6.4,12,0.65,3.2); b.box('gold',[0,1.12,-7.95],[12.2,0.08,0.12]);
    for(const x of [-4,0,4]) b.box('fabric',[x,3.2,-8.15],[3.8,4.2,0.18]);
    b.box('dark',[0,4.0,-8.02],[6.4,2.6,0.08]);
    for(let i=0;i<5;i++) b.box('glow',[-5+i*2.5,6.1,-7.7],[0.55,0.12,0.08]);
    // Banquet tables and chair rings
    for(const x of [-7,7]) for(const z of [-1,4]) { b.cyl('linen',x,0.78,z,1.15,0.12); for(let a=0;a<8;a++){ const ang=a*Math.PI/4; b.chair(x+Math.cos(ang)*1.65,z+Math.sin(ang)*1.65,ang+Math.PI/2,'fabric'); } }
    // Ceiling beams, chandeliers and side uplights
    for(const x of [-8,-4,0,4,8]){ b.box('darkwood',[x,h-0.25,0],[0.18,0.28,d-1]); b.cyl('gold',x,h-1.15,0,0.38,0.12); b.lamp(x,h-1.4,0,'#ffe0a6',5); }
    for(const x of [-10,10]) for(const z of [-5,0,5]) { b.block('dark',x,z,0.45,1.8,0.45); b.lamp(x,2.1,z,'#f3b9ff',3); }
    return { stage:[0,0,-4.4], centerAisle:[0,0,2], leftTables:[-4.5,0,4], rightTables:[4.5,0,4], entrance:[0,0,8], danceFloor:[0,0,-1] };
  } },

  aquarium: { interior: true, w: 24, d: 20, h: 6, palette: 'interiorNight', particles: 'glow',
    description: 'Immersive public aquarium gallery: giant blue viewing tanks, marine life silhouettes, coral gardens, visitor rails, suspended lighting and a broad central visitor aisle.',
    build: (b, { w, d, h, k }) => {
      b.shell(w, d, h, 'tile', 'wall', false);
      // Deep viewing tanks sit against the rear wall; their collision volumes stay behind the visitor rail.
      for (const x of [-7, 0, 7]) {
        b.block('dark', x, -7.25, 5.6, 4.6, 0.75, 0.55);
        b.box('water', [x, 2.7, -7.18], [5.25, 3.65, 0.08]);
        b.box('glass', [x, 2.7, -6.72], [5.3, 3.7, 0.08]);
        b.box('trim', [x, 0.78, -6.68], [5.55, 0.12, 0.16]);
        for (let i = 0; i < 5 * k; i++) {
          const fx = x + b.rnd(-2.1, 2.1), fy = b.rnd(1.25, 4.6), fz = -6.92 + b.rnd(-0.08, 0.05);
          b.add('ball', i % 2 ? 'gold' : 'accent', [fx, fy, fz], [0.22, 0.12, 0.07]);
          b.add('cone', 'fabric', [fx + 0.18, fy, fz], [0.12, 0.09, 0.07], [0, 0, -Math.PI / 2]);
        }
        for (let i = 0; i < 8 * k; i++) b.add('ball', i % 3 ? 'leaf' : 'accent', [x + b.rnd(-2.25, 2.25), b.rnd(0.95, 1.8), -7.0 + b.rnd(-0.2, 0.2)], [b.rnd(0.12, 0.3), b.rnd(0.2, 0.55), 0.18]);
        b.lamp(x, 5.1, -5.6, '#8fdcff', 4.5);
      }
      // Curved-feeling visitor gallery, benches and tactile safety edge.
      b.box('dark', [0, 0.55, -4.75], [18, 1.1, 0.16]);
      b.box('metal', [0, 0.98, -4.62], [18, 0.08, 0.08]);
      for (const x of [-8, 8]) b.sofa(x, 3.8, 2.4, 'fabric');
      for (const x of [-10, 10]) { b.plant(x, 1.5, 1.4); b.lamp(x, 3.2, 1.5, '#74c8ee', 3); }
      b.box('glow', [0, h - 0.18, 1], [11, 0.06, 0.35]);
      b.box('accent', [0, 3.1, -9.65], [9.5, 0.32, 0.08]);
      return { center: [0, 0, 2], visitorAisle: [0, 0, 5], viewingLeft: [-7, 0, -2.3], viewingRight: [7, 0, -2.3], entrance: [0, 0, 8] };
    } },
  castleCourtyard: { interior: false, w: 36, d: 32, h: 20, palette: 'golden', particles: 'dust',
    description: 'Grand medieval castle courtyard with crenellated curtain walls, flanking stone towers, arched gatehouse, banners, braziers, cobbled route and distant keep.',
    build: (b, { k }) => {
      b.ground('rock', 120);
      b.box('marble', [0, 0.015, 2], [16, 0.03, 26]);
      // Rear curtain wall with a clear central gateway.
      b.block('rock', -8.0, -12.5, 7.0, 7.2, 1.8);
      b.block('rock', 8.0, -12.5, 7.0, 7.2, 1.8);
      b.block('rock', -12.7, -12.0, 3.8, 11.5, 4.0);
      b.block('rock', 12.7, -12.0, 3.8, 11.5, 4.0);
      b.box('rock', [0, 7.6, -12.0], [7.8, 1.1, 2.2]);
      for (const x of [-12.7, 12.7]) {
        b.box('trim', [x, 11.8, -12], [4.4, 0.35, 4.5]);
        for (let i = -1; i <= 1; i++) b.block('rock', x + i * 1.2, -12, 0.65, 0.9, 4.25, 11.95);
        b.cyl('gold', x, 12.7, -12, 0.16, 0.3);
        b.box('fabric', [x, 10.5, -10.1], [1.0, 2.1, 0.08], [0, 0, x < 0 ? -0.12 : 0.12]);
      }
      // A distant keep facade gives the establishing view a second depth layer.
      b.block('brick', 0, -21.5, 10.5, 8.5, 1.6);
      b.box('trim', [0, 8.95, -21.5], [11.3, 0.4, 2.0]);
      for (const x of [-3.2, 0, 3.2]) b.box('dark', [x, 3.0, -20.6], [1.15, 4.2, 0.08]);
      for (const x of [-6, 6]) {
        b.cyl('darkwood', x, 1.05, -5.5, 0.09, 2.1);
        b.cyl('gold', x, 2.05, -5.5, 0.38, 0.18);
        b.add('cone', 'glow', [x, 2.45, -5.5], [0.22, 0.6, 0.22]);
        b.lights.push({ p: [x, 2.45, -5.3], c: '#ff9b4f', i: 6, d: 9 });
      }
      // Dense courtyard paving, wall crenellations and heraldic details enrich close and wide views.
      for (let x = -7.5; x <= 7.5; x += 1.5) {
        b.box('trim', [x, 0.035, 3], [0.055, 0.025, 17]);
        b.box('marble', [x, 0.028, -5.8], [1.25, 0.025, 0.9]);
      }
      for (let x = -10; x <= 10; x += 2) {
        b.box('rock', [x, 8.25, -12.0], [0.85, 0.65, 1.65]);
        b.box('trim', [x, 7.0, -12.0], [0.16, 0.12, 1.8]);
      }
      for (const x of [-10.8, 10.8]) for (const y of [3.0, 5.0, 7.0, 9.0]) {
        b.box('dark', [x, y, -10.0], [0.62, 0.9, 0.09]);
        b.box('trim', [x, y + 0.52, -9.94], [0.85, 0.12, 0.12]);
      }
      for (const x of [-4, 4]) {
        b.cyl('marble', x, 0.55, 1.8, 0.62, 1.1);
        b.cyl('trim', x, 1.16, 1.8, 0.78, 0.13);
        b.add('cone', 'gold', [x, 1.75, 1.8], [0.3, 0.62, 0.3]);
      }
      for (const x of [-14.0, 14.0]) for (const z of [-8, -3, 2, 7]) {
        b.box('darkwood', [x, 3.0, z], [0.08, 3.0, 0.08]);
        b.box('fabric', [x + (x < 0 ? 0.55 : -0.55), 3.6, z], [1.1, 1.7, 0.08]);
        b.box('gold', [x + (x < 0 ? 0.55 : -0.55), 4.48, z], [1.1, 0.08, 0.09]);
      }
      // Garden statuary, shield plaques and a procession of low path lanterns.
      for (const x of [-8, -4, 4, 8]) {
        b.cyl('rock', x, 1.0, 1.4, 0.36, 2.0);
        b.cyl('marble', x, 2.08, 1.4, 0.48, 0.16);
        b.add('cone', 'gold', [x, 2.7, 1.4], [0.28, 0.62, 0.28]);
        b.box('gold', [x, 0.22, 8.5], [0.58, 0.12, 0.58]);
      }
      for (const x of [-9, -6, -3, 3, 6, 9]) {
        b.box('darkwood', [x, 4.1, -8.5], [0.07, 2.4, 0.07]);
        b.box('fabric', [x + 0.48, 3.8, -8.5], [0.92, 1.25, 0.08]);
        b.box('gold', [x + 0.48, 4.45, -8.45], [0.92, 0.06, 0.08]);
      }
      for (let i = 0; i < 7 * k; i++) b.box(i % 2 ? 'trim' : 'rock', [b.rnd(-7, 7), 0.035, b.rnd(-8, 8)], [b.rnd(0.25, 0.8), 0.025, b.rnd(0.25, 0.8)]);
      return { center: [0, 0, 4], courtyard: [0, 0, 8], gateApproach: [0, 0, -6], westYard: [-5.5, 0, 5], eastYard: [5.5, 0, 5] };
    } },
  themePark: { interior: false, w: 38, d: 34, h: 18, palette: 'golden', particles: 'glow',
    description: 'Colourful amusement park midway with a large illuminated Ferris wheel, carousel pavilion, ticket kiosks, food stalls, pennant strings and landscaped paths.',
    build: (b, { k }) => {
      b.ground('grass', 120);
      b.box('concrete', [0, 0.02, 3], [25, 0.05, 25]);
      // Ferris wheel: spoke geometry, gondolas and a raised hub behind the visitor plaza.
      const cx = -10, cy = 5.3, cz = -9, radius = 4.2;
      b.block('dark', cx - 2.4, cz, 0.55, 5.5, 0.55);
      b.block('dark', cx + 2.4, cz, 0.55, 5.5, 0.55);
      b.cyl('gold', cx, cy, cz, 0.62, 0.42, [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        b.box('metal', [cx + Math.cos(a) * radius / 2, cy + Math.sin(a) * radius / 2, cz], [0.08, radius, 0.08], [0, 0, a]);
        const gx = cx + Math.cos(a) * radius, gy = cy + Math.sin(a) * radius;
        b.box('fabric', [gx, gy - 0.2, cz + 0.18], [0.72, 0.55, 0.65]);
        b.box('gold', [gx, gy + 0.1, cz + 0.18], [0.78, 0.08, 0.68]);
      }
      b.cyl('metal', cx, cy, cz, radius + 0.08, 0.1, [Math.PI / 2, 0, 0]);
      // Carousel with striped canopy, warm bulbs and animal-shaped low-poly silhouettes.
      b.cyl('gold', 8, 0.35, -7, 3.0, 0.28);
      b.cyl('metal', 8, 2.5, -7, 0.18, 4.3);
      b.cyl('fabric', 8, 4.55, -7, 3.5, 0.28);
      b.add('cone', 'gold', [8, 5.25, -7], [2.8, 1.25, 2.8]);
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 2 / 10;
        const x = 8 + Math.cos(a) * 2.1, z = -7 + Math.sin(a) * 2.1;
        b.cyl('gold', x, 1.3, z, 0.045, 2.1);
        b.add('ball', 'fabric', [x, 0.9, z], [0.38, 0.5, 0.24]);
        b.lamp(x, 4.25, z, '#ffe09b', 2.5);
      }
      // Ticket and concession kiosks are staged around, not across, the clear central route.
      for (const x of [-13, 13]) {
        b.block('brick', x, 6.4, 3.2, 2.7, 2.2);
        b.box('trim', [x, 2.85, 5.3], [3.3, 0.18, 2.25]);
        b.box('glass', [x, 1.85, 5.25], [1.6, 0.9, 0.06]);
        b.box('glow', [x, 3.1, 5.3], [2.4, 0.12, 0.08]);
      }
      for (let i = 0; i < 12; i++) {
        // Each deterministic environment variant subtly shifts the midway bunting.
        const x = -11 + i * 2 + b.rnd(-0.22, 0.22);
        const y = 8.2 + b.rnd(-0.18, 0.18);
        b.box('fabric', [x, y, 0], [0.65, 0.38, 0.06], [0, 0, i % 2 ? 0.18 : -0.18]);
      }
      b.box('glow', [0, 7.7, 0], [22, 0.06, 0.06]);
      return { center: [0, 0, 5], plaza: [0, 0, 9], ticketLine: [-13, 0, 10], carouselApproach: [8, 0, -2], wheelView: [-8, 0, 1] };
    } },
  harbor: { interior: false, w: 38, d: 34, h: 18, palette: 'golden', particles: 'dust',
    description: 'Busy stylised commercial harbour with deep blue water, timber pier, moored boats, stacked shipping containers, warehouse facade, dock crane and navigation lights.',
    build: (b, { k }) => {
      b.ground('water', 140);
      b.box('water', [0, -0.015, 0], [120, 0.08, 120]);
      // Timber pier and marked loading lane; keep its walking surface free of collision solids.
      b.box('wood', [0, 0.08, 2], [22, 0.16, 12]);
      for (let z = -3; z <= 7; z += 1.2) b.box('darkwood', [0, 0.17, z], [22, 0.035, 0.06]);
      for (const x of [-10, -6, 6, 10]) {
        b.cyl('darkwood', x, 0.7, -3.0, 0.14, 1.4);
        b.cyl('darkwood', x, 0.7, 7.0, 0.14, 1.4);
        b.box('gold', [x, 1.42, -3], [0.28, 0.12, 0.28]);
      }
      // Warehouse and cold-storage boxes on the far quay.
      b.block('concrete', 0, -15.3, 13.5, 6.4, 3.2);
      b.box('trim', [0, 6.55, -15.3], [14, 0.3, 3.35]);
      for (const x of [-4.5, 0, 4.5]) b.box('dark', [x, 2.7, -13.64], [2.1, 3.4, 0.08]);
      for (const x of [-12, 12]) {
        b.block('accent', x, -8.2, 3.6, 2.8, 2.5);
        for (let y = 0.35; y < 2.6; y += 0.7) b.box('trim', [x, y, -6.9], [3.5, 0.06, 0.08]);
      }
      // Dock crane, hook and container handling gantry.
      b.block('metal', 15.5, -5.0, 0.55, 10.5, 0.55);
      b.block('metal', 10.3, -5.0, 0.55, 10.5, 0.55);
      b.box('metal', [12.8, 10.5, -5], [6.0, 0.35, 0.45]);
      b.box('metal', [10.3, 7.8, -5], [0.28, 5.6, 0.28]);
      b.box('dark', [10.3, 5.1, -5], [0.08, 2.1, 0.08]);
      b.cyl('gold', 10.3, 3.9, -5, 0.18, 0.12);
      // Two moored vessels with cabin, deck stripe, bow and navigation lamps.
      for (const x of [-10, 10]) {
        b.box('dark', [x, 0.3, 10], [4.6, 0.52, 8.0]);
        b.box('metal', [x, 0.62, 9.8], [2.1, 0.65, 3.0]);
        b.box('glass', [x, 1.05, 9.5], [1.4, 0.55, 1.0]);
        b.box('safety', [x, 0.58, 6.2], [4.1, 0.06, 0.18]);
        b.lamp(x - 1.8, 1.2, 8.2, '#ff5b4e', 2);
        b.lamp(x + 1.8, 1.2, 8.2, '#58d7a9', 2);
        // Cabin portholes and upper deck rails provide scale cues in medium shots.
        for (const dx of [-0.55, 0.55]) {
          b.cyl('gold', x + dx, 1.1, 9.0, 0.12, 0.035, [Math.PI / 2, 0, 0]);
          b.box('metal', [x + dx, 1.6, 8.1], [0.06, 0.72, 0.06]);
        }
      }
      // Mooring bollards, edge reflectors and waterline buoys along the visitor-facing pier.
      for (const x of [-9, -6, -3, 3, 6, 9]) {
        b.cyl('darkwood', x, 0.32, 3.0, 0.16, 0.64);
        b.cyl('metal', x, 0.68, 3.0, 0.21, 0.12);
        b.box('glow', [x, 0.18, -2.5], [0.22, 0.07, 0.14]);
      }
      // Variable pallet stacks and cargo straps make repeated harbour visits feel lived-in.
      for (let i = 0; i < 2 * k; i++) {
        const side = i % 2 ? -1 : 1;
        const x = side * b.rnd(13.1, 16.0), z = b.rnd(-10.8, -4.2), h = b.rnd(0.55, 1.25);
        b.box(i % 3 ? 'wood' : 'darkwood', [x, h / 2, z], [b.rnd(0.7, 1.25), h, b.rnd(0.55, 0.95)]);
        b.box('trim', [x, h + 0.025, z], [b.rnd(0.75, 1.3), 0.05, 0.04]);
      }
      return { center: [0, 0, 2], pier: [0, 0, 4], pierEnd: [0, 0, -3], westLookout: [-7, 0, 5], eastLoadingLane: [7, 0, 5] };
    } },
  greenhouse: { interior: true, w: 24, d: 20, h: 6, palette: 'afternoon', particles: 'dust',
    description: 'Large botanical glasshouse with steel ribs, glass roof, tropical planting beds, hanging baskets, propagation benches, misting lines and a clear central visitor aisle.',
    build: (b, { w, d, h, k }) => {
      b.shell(w, d, h, 'tile', 'glass', false);
      for (const x of [-10, -5, 0, 5, 10]) {
        b.box('metal', [x, h / 2, 0], [0.12, h, d]);
        b.box('metal', [x, h + 0.02, 0], [0.12, 0.12, d]);
      }
      for (let z = -8; z <= 8; z += 4) {
        b.box('metal', [0, h - 0.12, z], [w, 0.12, 0.12]);
        b.box('glass', [0, h - 0.3, z], [w - 0.2, 0.035, 0.08]);
      }
      // Long planting beds flank the open visitor aisle.
      for (const x of [-8, 8]) for (const z of [-5, 0, 5]) {
        b.block('rock', x, z, 3.6, 0.42, 2.7, 0.12);
        for (let i = 0; i < 7 * k; i++) {
          const px = x + b.rnd(-1.45, 1.45), pz = z + b.rnd(-0.95, 0.95), ph = b.rnd(0.75, 1.8);
          b.add('cyl', 'leaf', [px, ph / 2 + 0.45, pz], [0.055, ph, 0.055]);
          b.add('ball', 'foliage', [px, ph + 0.45, pz], [0.32, 0.3, 0.32]);
        }
      }
      for (const x of [-4, 4]) {
        b.table(x, -6.5, 2.8, 1.1, 'wood', 0.9);
        b.box('leaf', [x, 1.45, -6.5], [2.3, 0.55, 0.85]);
        b.lamp(x, 5.15, -6.5, '#c7f0bf', 2.8);
      }
      for (let i = 0; i < 9; i++) {
        const x = -9 + i * 2.25;
        b.box('darkwood', [x, 5.35, 1], [0.04, 0.06, 0.04]);
        b.add('ball', 'leaf', [x, 4.85, 1], [0.4, 0.48, 0.4]);
      }
      return { center: [0, 0, 2], entry: [0, 0, 8], westAisle: [-3.4, 0, -2], eastAisle: [3.4, 0, -2], propagationBench: [0, 0, -6] };
    } },
  redRockCanyon: { interior: false, w: 40, d: 36, h: 20, palette: 'golden', particles: 'dust',
    description: 'Monumental red-rock canyon with layered sandstone cliffs, isolated hoodoo spires, a turquoise river, a timber footbridge, scattered boulders and a distant waterfall.',
    build: (b, { k }) => {
      b.ground('sand', 150);
      b.box('water', [0, 0.015, -9], [8, 0.03, 24]);
      // Canyon walls frame the scene while preserving a broad, traversable river corridor.
      for (const x of [-17, 17]) {
        b.block('rock', x, -5, 2.6, 15.5, 30);
        b.box('brick', [x, 11.2, -5], [3.1, 7.0, 30]);
        for (let z = -16; z <= 8; z += 6) b.box('trim', [x + (x < 0 ? 1 : -1) * 0.85, 7.7, z], [0.22, 3.2, 4.2]);
      }
      // Hoodoos and broken sandstone shelves sit behind the visitor route.
      for (const x of [-11, -7, 7, 11]) {
        b.block('brick', x, -15, 2.4, 5.8, 3.6);
        b.add('cone', 'rock', [x, 7.2, -15], [1.7, 3.2, 1.7]);
        b.box('sand', [x, 10.3, -15], [3.8, 0.45, 4.0]);
      }
      // Timber crossing is a visible, walkable visual structure; its deck is not a blocker.
      b.box('darkwood', [0, 0.23, -9], [11, 0.22, 2.4]);
      for (const x of [-5, -2.5, 0, 2.5, 5]) {
        b.box('wood', [x, 0.72, -9], [0.12, 1.0, 0.12]);
        for (const z of [-10.0, -8.0]) b.box('wood', [x, 0.92, z], [0.12, 0.12, 0.1]);
      }
      for (const x of [-13, 13]) {
        b.add('cone', 'brick', [x, 6.0, -2], [2.0, 8.0, 2.0]);
        b.box('rock', [x, 10.2, -2], [4.0, 0.55, 3.4]);
      }
      b.box('water', [0, 3.0, -20], [5.4, 6.0, 0.18]);
      for (const x of [-2.1, 2.1]) b.box('glow', [x, 2.8, -19.82], [0.12, 5.5, 0.05]);
      // Stratified cliff faces, talus piles and hardy scrub create scale and depth behind the trail.
      for (const side of [-1, 1]) {
        for (let z = -17; z <= 7; z += 4) {
          const x = side * 15.2;
          b.box('sand', [x, 2.2 + (z % 3) * 0.12, z], [1.15, 0.28, 3.3]);
          b.box('trim', [side * 14.45, 5.1 + (z % 2) * 0.2, z + 0.4], [0.26, 0.16, 2.6]);
          b.box('brick', [side * 16.0, 8.2, z - 0.5], [0.48, 0.24, 2.1]);
        }
        for (const z of [-4, 2, 8]) {
          const x = side * 7.2;
          b.add('ball', 'rock', [x, 0.35, z], [0.9, 0.55, 0.85]);
          b.add('ball', 'sand', [x + side * 0.8, 0.22, z + 0.6], [0.55, 0.32, 0.62]);
        }
        for (const z of [-12, -1, 10]) {
          const x = side * 12.8;
          b.cyl('leaf', x, 0.55, z, 0.1, 1.1);
          b.add('cone', 'leaf', [x, 1.25, z], [0.42, 0.8, 0.42]);
          b.add('cone', 'leaf', [x, 0.95, z], [0.36, 0.65, 0.36]);
        }
      }
      // Small stepping slabs, dry-bank pebbles and river highlights animate depth in wide compositions.
      for (let i = 0; i < 12; i++) {
        const x = -4.4 + (i % 4) * 2.9, z = 12.5 - Math.floor(i / 4) * 1.8;
        b.box(i % 2 ? 'sand' : 'rock', [x, 0.045, z], [1.05, 0.06, 0.68], [0, (i % 3 - 1) * 0.12, 0]);
      }
      for (let i = 0; i < 12; i++) {
        const x = b.rnd(-3.3, 3.3), z = b.rnd(-17.0, -3.0);
        b.add('ball', i % 3 ? 'water' : 'glow', [x, 0.08, z], [b.rnd(0.12, 0.34), 0.035, b.rnd(0.12, 0.28)]);
      }
      for (let i = 0; i < 16 * k; i++) {
        const x = b.rnd(-14, 14), z = b.rnd(-17, 13);
        if (Math.abs(x) > 8) b.add('ball', 'rock', [x, 0.28, z], [b.rnd(0.35, 0.95), b.rnd(0.3, 0.75), b.rnd(0.35, 0.9)]);
      }
      return { center: [0, 0, 6], trail: [0, 0, 11], bridge: [0, 0.34, -9], westBank: [-9, 0, -8], eastBank: [9, 0, -8], overlook: [0, 0, 14] };
    } },

  historic: { interior: false, w: 30, d: 30, h: 12, palette: 'golden', particles: 'dust', description: 'Classical forum: colonnade, temple, steps, braziers. style: stone | brick.', build: (b, { style }) => {
    b.ground('sand'); b.box('marble', [0, 0.01, -2], [20, 0.02, 14]);
    const m = style === 'brick' ? 'brick' : 'marble';
    for (let s = 0; s < 3; s++) b.box('rock', [0, 0.09 + s * 0.18, -9.4 - s * 0.45], [13 - s * 0.4, 0.18, 1.2]);
    b.solid(0, -10.2, 13, 0.55, 2.8);
    for (let x = -5.5; x <= 5.5; x += 2.2) { b.cyl(m, x, 3, -11, 0.38, 4.9); b.box('trim', [x, 0.7, -11], [0.95, 0.3, 0.95]); b.box('trim', [x, 5.55, -11], [0.95, 0.3, 0.95]); b.solid(x, -11, 0.95, 5.7, 0.95); }
    b.box('rock', [0, 6.1, -11.6], [13, 0.8, 2.4]);
    for (const a of [-1, 1]) b.box('brick', [a * 3.15, 7.2, -11.4], [6.9, 0.35, 2], [0, 0, -a * 0.28]);
    b.block(m, 0, -13.4, 11, 5.7, 1); b.box('darkwood', [0, 2.1, -12.86], [2.2, 3.6, 0.08]);
    for (const x of [-10, 10]) for (let z = -8; z <= 4; z += 3) { b.cyl(m, x, 2.2, z, 0.34, b.rnd(2.5, 4.4)); b.solid(x, z, 0.7, 4.4, 0.7); }
    for (const x of [-4, 4]) { b.cyl('dark', x, 0.55, -7, 0.08, 1.1); b.cyl('gold', x, 1.15, -7, 0.3, 0.2); b.add('cone', 'glow', [x, 1.5, -7], [0.18, 0.5, 0.18]); b.solid(x, -7, 0.6, 1.4, 0.6); b.lights.push({ p: [x, 1.7, -6.8], c: '#ff9a4a', i: 7, d: 8 }); }
    return { forum: [0, 0, -2], steps: [0, 0, -7.6], left: [-6, 0, -1], right: [6, 0, -1] };
  } },
};

export type CineEntry = { template: string; params?: Params; description?: string };

export function buildLayout(entry: CineEntry): Layout {
  const id = entry.template === 'scifi' && entry.params?.style === 'city' ? 'futureCity' : entry.template;
  const t = TEMPLATES[id];
  if (!t) throw new Error(`unknown environment template "${entry.template}" (have: ${Object.keys(TEMPLATES).join(', ')})`);
  const p = entry.params || {};
  // Rooms may grow but not shrink below the authored furniture footprint.
  const size = (v: number | undefined, base: number) => Math.min(base * 1.6, Math.max(base, Number(v) || base));
  const w = size(p.width, t.w), d = size(p.depth, t.d), h = size(p.height, t.h);
  for (const [k, c] of Object.entries(p.colors || {})) {
    if (!MATERIALS[k] || !/^#[0-9a-fA-F]{6}$/.test(c)) throw new Error(`bad colour override "${k}": "${c}"`);
  }
  const b = new B(p.seed ?? 7);
  const marks = t.build(b, { w, d, h, style: p.style || '', k: Math.min(1, Math.max(0.3, p.density ?? 1)) }) as Record<string, V3>;
  marks.center = marks.center || Object.values(marks)[0];
  return { prims: b.prims, solids: b.solids, seats: b.seats, marks, lights: b.lights, w, d, h, interior: t.interior, palette: p.palette || t.palette, particles: p.particles || t.particles || 'none' };
}
