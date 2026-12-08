import type { ModelViewerElement } from '../model-viewer';

export type RectHighlight = { kind: 'rect'; x: number; y: number; w: number; h: number };
export type PolygonHighlight = { kind: 'polygon'; points: { x: number; y: number }[] };
export type FaceGroup = { mesh: number; primitive: number; indices: number[] };
export type FacesHighlight = {
  kind: 'faces';
  mesh: number;
  primitive: number;
  indices: number[];
  groups?: FaceGroup[];
  points?: { x: number; y: number }[];
  cameraOrbit?: string;
  cameraTarget?: string;
  fieldOfView?: string;
};
export type PartHighlight = RectHighlight | PolygonHighlight | FacesHighlight;

export function isRectHighlight(value: unknown): value is RectHighlight {
  if (!value || typeof value !== 'object') return false;
  const raw = value as RectHighlight;
  return raw.kind === 'rect' && [raw.x, raw.y, raw.w, raw.h].every((n) => typeof n === 'number' && Number.isFinite(n));
}

export function isPolygonHighlight(value: unknown): value is PolygonHighlight {
  if (!value || typeof value !== 'object') return false;
  const raw = value as PolygonHighlight;
  return (
    raw.kind === 'polygon' &&
    Array.isArray(raw.points) &&
    raw.points.length >= 3 &&
    raw.points.every((p) => typeof p?.x === 'number' && typeof p?.y === 'number')
  );
}

export function isFacesHighlight(value: unknown): value is FacesHighlight {
  if (!value || typeof value !== 'object') return false;
  const raw = value as FacesHighlight;
  return raw.kind === 'faces' && Array.isArray(raw.indices) && raw.indices.length > 0;
}

export function mergeFaceHighlights(base: FacesHighlight, extra: FacesHighlight): FacesHighlight {
  const buckets = new Map<string, FaceGroup>();
  const absorb = (highlight: FacesHighlight) => {
    const groups = highlight.groups?.length
      ? highlight.groups
      : [{ mesh: highlight.mesh, primitive: highlight.primitive, indices: highlight.indices }];
    for (const group of groups) {
      const key = `${group.mesh}:${group.primitive}`;
      const bucket = buckets.get(key) ?? { mesh: group.mesh, primitive: group.primitive, indices: [] };
      const seen = new Set(bucket.indices);
      for (const index of group.indices) {
        if (seen.has(index) || bucket.indices.length >= 2000) continue;
        seen.add(index);
        bucket.indices.push(index);
      }
      buckets.set(key, bucket);
    }
  };
  absorb(base);
  absorb(extra);
  const groups = [...buckets.values()].filter((group) => group.indices.length).sort((a, b) => b.indices.length - a.indices.length).slice(0, 12);
  const main = groups[0];
  return {
    kind: 'faces',
    mesh: main.mesh,
    primitive: main.primitive,
    indices: main.indices,
    groups,
  };
}

type SceneLike = {
  getNDC: (x: number, y: number) => { x: number; y: number };
  hitFromPoint: (ndc: { x: number; y: number }) => {
    faceIndex?: number;
    object?: {
      isMesh?: boolean;
      geometry?: GeometryLike;
      material?: MaterialLike | MaterialLike[];
      userData?: { associations?: { meshes?: number; primitives?: number }; noHit?: boolean };
      add?: (child: unknown) => void;
      constructor: new (geometry: unknown, material: unknown) => OverlayMesh;
    };
  } | null;
  queueRender?: () => void;
  traverse: (fn: (obj: OverlayMesh) => void) => void;
  camera?: {
    position: {
      x: number;
      y: number;
      z: number;
      constructor: new (x: number, y: number, z: number) => { x: number; y: number; z: number; project: (camera: unknown) => void };
    };
  };
};

type GeometryLike = {
  index: { getX: (i: number) => number; count: number } | null;
  attributes: {
    position: {
      getX: (i: number) => number;
      getY: (i: number) => number;
      getZ: (i: number) => number;
      count: number;
      isInterleavedBufferAttribute?: boolean;
      constructor: new (array: Float32Array, itemSize: number) => unknown;
    };
  };
  userData: { ietmAdj?: Map<number, number[]> };
  constructor: new () => { setAttribute: (name: string, value: unknown) => void };
};

type MaterialLike = {
  clone: () => MaterialLike;
  color?: { set?: (hex: number) => void };
  emissive?: { set?: (hex: number) => void };
  emissiveIntensity?: number;
  metalness?: number;
  roughness?: number;
  map?: unknown;
  emissiveMap?: unknown;
  normalMap?: unknown;
  roughnessMap?: unknown;
  metalnessMap?: unknown;
  aoMap?: unknown;
  alphaMap?: unknown;
  lightMap?: unknown;
  bumpMap?: unknown;
  transparent?: boolean;
  opacity?: number;
  depthTest?: boolean;
  depthWrite?: boolean;
  polygonOffset?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  side?: number;
  needsUpdate?: boolean;
};

type OverlayMesh = {
  name?: string;
  isMesh?: boolean;
  geometry?: GeometryLike;
  material?: MaterialLike | MaterialLike[];
  userData?: { associations?: { meshes?: number; primitives?: number }; noHit?: boolean };
  parent?: { remove: (child: OverlayMesh) => void } | null;
  add?: (child: OverlayMesh) => void;
  renderOrder?: number;
  frustumCulled?: boolean;
  matrixWorld?: { elements: number[] };
  updateWorldMatrix?: (updateParents: boolean, updateChildren: boolean) => void;
  constructor: new (geometry: unknown, material: unknown) => OverlayMesh;
};

const HIGHLIGHT_NAME = 'ietm-part-highlight';

function sceneOf(el: HTMLElement): SceneLike | null {
  for (const sym of Object.getOwnPropertySymbols(el)) {
    const value = (el as unknown as Record<symbol, SceneLike>)[sym];
    if (
      value &&
      typeof value.hitFromPoint === 'function' &&
      typeof value.getNDC === 'function' &&
      typeof value.traverse === 'function'
    ) {
      return value;
    }
  }
  return null;
}

function vertexOf(geom: GeometryLike, face: number, corner: number) {
  const at = face * 3 + corner;
  return geom.index ? geom.index.getX(at) : at;
}

function adjacency(geom: GeometryLike) {
  if (geom.userData.ietmAdj) return geom.userData.ietmAdj;
  const faceCount = geom.index ? geom.index.count / 3 : geom.attributes.position.count / 3;
  const edges = new Map<string, number[]>();
  for (let face = 0; face < faceCount; face++) {
    const ids = [0, 1, 2].map((corner) => vertexOf(geom, face, corner));
    for (let corner = 0; corner < 3; corner++) {
      const a = ids[corner];
      const b = ids[(corner + 1) % 3];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      const list = edges.get(key);
      if (list) list.push(face);
      else edges.set(key, [face]);
    }
  }
  const adj = new Map<number, number[]>();
  for (const faces of edges.values()) {
    for (let i = 0; i < faces.length; i++) {
      for (let j = i + 1; j < faces.length; j++) {
        const a = faces[i];
        const b = faces[j];
        if (!adj.has(a)) adj.set(a, []);
        if (!adj.has(b)) adj.set(b, []);
        adj.get(a)!.push(b);
        adj.get(b)!.push(a);
      }
    }
  }
  geom.userData.ietmAdj = adj;
  return adj;
}

function faceNormal(geom: GeometryLike, face: number) {
  const p = geom.attributes.position;
  const a = vertexOf(geom, face, 0);
  const b = vertexOf(geom, face, 1);
  const c = vertexOf(geom, face, 2);
  const ax = p.getX(b) - p.getX(a);
  const ay = p.getY(b) - p.getY(a);
  const az = p.getZ(b) - p.getZ(a);
  const bx = p.getX(c) - p.getX(a);
  const by = p.getY(c) - p.getY(a);
  const bz = p.getZ(c) - p.getZ(a);
  let x = ay * bz - az * by;
  let y = az * bx - ax * bz;
  let z = ax * by - ay * bx;
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

function growFaces(geom: GeometryLike, seeds: number[]) {
  const maxFaces = 400;
  const adj = adjacency(geom);
  const normals = new Map<number, { x: number; y: number; z: number }>();
  const normalOf = (face: number) => {
    let n = normals.get(face);
    if (!n) {
      n = faceNormal(geom, face);
      normals.set(face, n);
    }
    return n;
  };
  const seen = new Set(seeds);
  const queue = [...seeds];
  const out = [...seeds];
  while (queue.length && out.length < maxFaces) {
    const face = queue.shift()!;
    const n = normalOf(face);
    for (const next of adj.get(face) ?? []) {
      if (seen.has(next)) continue;
      const other = normalOf(next);
      if (n.x * other.x + n.y * other.y + n.z * other.z < 0.9) continue;
      seen.add(next);
      out.push(next);
      queue.push(next);
      if (out.length >= maxFaces) break;
    }
  }
  return out.length >= maxFaces && seeds.length > 6 ? seeds : out;
}

function toWorld(mesh: OverlayMesh, x: number, y: number, z: number) {
  const m = mesh.matrixWorld?.elements;
  if (!m || m.length < 16) return null;
  return {
    x: m[0] * x + m[4] * y + m[8] * z + m[12],
    y: m[1] * x + m[5] * y + m[9] * z + m[13],
    z: m[2] * x + m[6] * y + m[10] * z + m[14],
  };
}

function projectClient(
  scene: SceneLike,
  el: HTMLElement,
  world: { x: number; y: number; z: number },
) {
  const camera = scene.camera;
  if (!camera?.position) return null;
  const point = new camera.position.constructor(world.x, world.y, world.z);
  point.project(camera);
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const rect = el.getBoundingClientRect();
  return {
    x: ((point.x + 1) / 2) * rect.width + rect.left,
    y: ((1 - point.y) / 2) * rect.height + rect.top,
    z: point.z,
  };
}

function pointInTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
  const denom = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  if (Math.abs(denom) < 1e-8) return false;
  const u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / denom;
  const v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / denom;
  return u >= -0.02 && v >= -0.02 && u + v <= 1.02;
}

function triangleHitsPolygon(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  polygon: { x: number; y: number }[],
) {
  if ([a, b, c].some((point) => pointInPolygon(point.x, point.y, polygon))) return true;
  const mid = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
  if (pointInPolygon(mid.x, mid.y, polygon)) return true;
  return polygon.some((point) => pointInTriangle(point.x, point.y, a.x, a.y, b.x, b.y, c.x, c.y));
}

function probeOnTriangle(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number },
  polygon: { x: number; y: number }[],
) {
  const mid = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
  if (pointInPolygon(mid.x, mid.y, polygon)) return mid;
  const inside = [a, b, c].filter((point) => pointInPolygon(point.x, point.y, polygon));
  if (inside.length) {
    return {
      x: inside.reduce((sum, point) => sum + point.x, 0) / inside.length,
      y: inside.reduce((sum, point) => sum + point.y, 0) / inside.length,
    };
  }
  return polygon.find((point) => pointInTriangle(point.x, point.y, a.x, a.y, b.x, b.y, c.x, c.y)) ?? mid;
}

function facesCoveredByPolygon(scene: SceneLike, el: HTMLElement, mesh: OverlayMesh, polygon: { x: number; y: number }[]) {
  if (!mesh.geometry || !scene.camera) return [];
  mesh.updateWorldMatrix?.(true, false);
  const geom = mesh.geometry;
  const position = geom.attributes.position;
  const faceCount = geom.index ? Math.floor(geom.index.count / 3) : Math.floor(position.count / 3);
  const assoc = mesh.userData?.associations ?? {};
  const meshIndex = Number(assoc.meshes ?? 0);
  const primitive = Number(assoc.primitives ?? 0);
  const faces: number[] = [];
  for (let face = 0; face < faceCount && faces.length < 2000; face++) {
    const locals = [0, 1, 2].map((corner) => {
      const at = vertexOf(geom, face, corner);
      return { x: position.getX(at), y: position.getY(at), z: position.getZ(at) };
    });
    const worlds = locals.map((point) => toWorld(mesh, point.x, point.y, point.z));
    if (worlds.some((point) => !point)) continue;
    const projected = worlds.map((point) => projectClient(scene, el, point!));
    if (projected.some((point) => !point)) continue;
    if (projected.every((point) => point!.z < 0 || point!.z > 1)) continue;
    const screen = projected.map((point) => ({ x: point!.x, y: point!.y }));
    if (!triangleHitsPolygon(screen[0], screen[1], screen[2], polygon)) continue;
    const probe = probeOnTriangle(screen[0], screen[1], screen[2], polygon);
    const hit = scene.hitFromPoint(scene.getNDC(probe.x, probe.y));
    if (!hit || hit.faceIndex !== face || !hit.object) continue;
    const hitAssoc = hit.object.userData?.associations ?? {};
    if (Number(hitAssoc.meshes ?? 0) !== meshIndex || Number(hitAssoc.primitives ?? 0) !== primitive) continue;
    faces.push(face);
  }
  return faces;
}

export function pointInPolygon(x: number, y: number, polygon: { x: number; y: number }[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;
    const denom = yj - yi || 1e-9;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / denom + xi) inside = !inside;
  }
  return inside;
}

export function faceUnderPoint(
  el: HTMLElement,
  clientX: number,
  clientY: number,
): { mesh: number; primitive: number; face: number } | null {
  const scene = sceneOf(el);
  if (!scene) return null;
  const hit = scene.hitFromPoint(scene.getNDC(clientX, clientY));
  if (!hit || hit.faceIndex == null || hit.faceIndex < 0 || !hit.object) return null;
  const assoc = hit.object.userData?.associations ?? {};
  return {
    mesh: Number(assoc.meshes ?? 0),
    primitive: Number(assoc.primitives ?? 0),
    face: hit.faceIndex,
  };
}

export function pickModelPolygon(
  el: HTMLElement,
  polygon: { x: number; y: number }[],
): { highlight: FacesHighlight; position3d: string; normal3d: string } | null {
  if (polygon.length < 3) return null;
  const scene = sceneOf(el);
  const viewer = el as ModelViewerElement;
  if (!scene || typeof viewer.positionAndNormalFromPoint !== 'function') return null;
  const left = Math.min(...polygon.map((p) => p.x));
  const right = Math.max(...polygon.map((p) => p.x));
  const top = Math.min(...polygon.map((p) => p.y));
  const bottom = Math.max(...polygon.map((p) => p.y));
  const width = Math.max(right - left, 1);
  const height = Math.max(bottom - top, 1);
  const stepsX = Math.min(36, Math.max(6, Math.ceil(width / 5)));
  const stepsY = Math.min(36, Math.max(6, Math.ceil(height / 5)));
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  const buckets = new Map<
    string,
    {
      mesh: number;
      primitive: number;
      faces: Set<number>;
      geometry?: GeometryLike;
      samples: { x: number; y: number; d: number }[];
    }
  >();

  for (let iy = 0; iy <= stepsY; iy++) {
    for (let ix = 0; ix <= stepsX; ix++) {
      const x = left + (width * ix) / stepsX;
      const y = top + (height * iy) / stepsY;
      if (!pointInPolygon(x, y, polygon)) continue;
      const hit = scene.hitFromPoint(scene.getNDC(x, y));
      if (!hit || hit.faceIndex == null || hit.faceIndex < 0 || !hit.object?.geometry) continue;
      const assoc = hit.object.userData?.associations ?? {};
      const mesh = Number(assoc.meshes ?? 0);
      const primitive = Number(assoc.primitives ?? 0);
      const key = `${mesh}:${primitive}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = { mesh, primitive, faces: new Set(), geometry: hit.object.geometry, samples: [] };
        buckets.set(key, bucket);
      }
      bucket.faces.add(hit.faceIndex);
      bucket.samples.push({ x, y, d: (x - centerX) ** 2 + (y - centerY) ** 2 });
    }
  }

  const ranked = [...buckets.values()].sort((a, b) => b.faces.size - a.faces.size);
  if (!ranked.length) return null;
  const hitsByMesh = new Map<number, number>();
  for (const bucket of ranked) hitsByMesh.set(bucket.mesh, (hitsByMesh.get(bucket.mesh) ?? 0) + bucket.faces.size);
  const mesh = [...hitsByMesh.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const chosen = ranked.filter((bucket) => bucket.mesh === mesh && bucket.geometry);
  const primary = chosen[0];
  if (!primary || primary.faces.size === 0) return null;
  const sample = [...primary.samples].sort((a, b) => a.d - b.d)[0];
  const surface = viewer.positionAndNormalFromPoint(sample.x, sample.y);
  if (!surface) return null;
  const refined = new Map<number, number[]>();
  if (scene.camera) {
    scene.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry || obj.name === HIGHLIGHT_NAME || obj.userData?.noHit) return;
      const assoc = obj.userData?.associations ?? {};
      if (Number(assoc.meshes ?? 0) !== mesh) return;
      const primitive = Number(assoc.primitives ?? 0);
      const faces = facesCoveredByPolygon(scene, el, obj, polygon);
      if (faces.length) refined.set(primitive, faces);
    });
  }
  const groups = refined.size
    ? [...refined.entries()].map(([primitive, faces]) => ({ mesh, primitive, indices: faces.slice(0, 2000) }))
    : chosen.map((bucket) => ({
        mesh: bucket.mesh,
        primitive: bucket.primitive,
        indices: [...bucket.faces].slice(0, 2000),
      }));
  const main = [...groups].sort((a, b) => b.indices.length - a.indices.length)[0];
  return {
    highlight: {
      kind: 'faces',
      mesh: main.mesh,
      primitive: main.primitive,
      indices: main.indices,
      groups,
    },
    position3d: surface.position.toString(),
    normal3d: surface.normal.toString(),
  };
}

export function clearPartHighlight(el: HTMLElement | null) {
  if (!el) return;
  const scene = sceneOf(el);
  if (!scene) return;
  const drop: OverlayMesh[] = [];
  scene.traverse((obj) => {
    if (obj.name === HIGHLIGHT_NAME) drop.push(obj);
  });
  for (const obj of drop) obj.parent?.remove(obj);
  scene.queueRender?.();
}

type IndexAttr = {
  getX: (i: number) => number;
  count: number;
  isInterleavedBufferAttribute?: boolean;
  constructor: new (array: Uint16Array | Uint32Array | Float32Array, itemSize: number) => unknown;
};

function overlayGeometry(geom: GeometryLike, faces: number[]) {
  const index = geom.index as IndexAttr | null;
  const clone = (geom as GeometryLike & { clone?: () => { setIndex?: (index: unknown) => void } }).clone;
  if (index && !index.isInterleavedBufferAttribute && typeof clone === 'function') {
    const next = clone.call(geom);
    const indices: number[] = [];
    for (const face of faces) {
      for (let corner = 0; corner < 3; corner++) indices.push(vertexOf(geom, face, corner));
    }
    if (indices.length >= 3 && typeof next.setIndex === 'function') {
      const array = indices.some((n) => n > 65535) ? new Uint32Array(indices) : new Uint16Array(indices);
      next.setIndex(new index.constructor(array, 1));
      return next;
    }
  }
  const source = geom.attributes.position;
  if (!index || source.isInterleavedBufferAttribute) return null;
  const positions: number[] = [];
  for (const face of faces) {
    for (let corner = 0; corner < 3; corner++) {
      const at = vertexOf(geom, face, corner);
      if (at < 0 || at >= source.count) continue;
      positions.push(source.getX(at), source.getY(at), source.getZ(at));
    }
  }
  if (positions.length < 9) return null;
  const next = new geom.constructor();
  next.setAttribute('position', new index.constructor(new Float32Array(positions), 3));
  return next;
}

function paintGroup(scene: SceneLike, group: FaceGroup) {
  const found: { mesh: OverlayMesh | null } = { mesh: null };
  scene.traverse((obj) => {
    if (found.mesh || !obj.isMesh || !obj.geometry) return;
    const assoc = obj.userData?.associations;
    const meshIndex = Number(assoc?.meshes ?? 0);
    const primitive = Number(assoc?.primitives ?? 0);
    if (meshIndex === group.mesh && primitive === group.primitive) found.mesh = obj;
  });
  const target = found.mesh;
  if (!target?.geometry || !target.add || !group.indices.length) return;
  const geometry = overlayGeometry(target.geometry, group.indices);
  if (!geometry) return;
  const base = Array.isArray(target.material) ? target.material[0] : target.material;
  if (!base?.clone) return;
  const material = base.clone();
  material.map = null;
  material.emissiveMap = null;
  material.normalMap = null;
  material.roughnessMap = null;
  material.metalnessMap = null;
  material.aoMap = null;
  material.alphaMap = null;
  material.lightMap = null;
  material.bumpMap = null;
  material.color?.set?.(0x3b82f6);
  material.emissive?.set?.(0x93c5fd);
  material.emissiveIntensity = 0.45;
  material.metalness = 0;
  material.roughness = 1;
  material.transparent = true;
  material.opacity = 0.55;
  material.depthTest = true;
  material.depthWrite = false;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -4;
  material.polygonOffsetUnits = -4;
  material.side = 2;
  material.needsUpdate = true;
  const overlay = new target.constructor(geometry, material);
  overlay.name = HIGHLIGHT_NAME;
  overlay.userData = { ...(overlay.userData ?? {}), noHit: true };
  overlay.renderOrder = 999;
  overlay.frustumCulled = false;
  target.add(overlay);
}

export function applyPartHighlight(el: HTMLElement | null, highlight: FacesHighlight | null) {
  clearPartHighlight(el);
  if (!el || !highlight?.indices.length) return;
  const scene = sceneOf(el);
  if (!scene) return;
  const groups = highlight.groups?.filter((group) => group.indices.length) ?? [];
  const list = groups.length
    ? groups
    : [{ mesh: highlight.mesh, primitive: highlight.primitive, indices: highlight.indices }];
  for (const group of list) paintGroup(scene, group);
  scene.queueRender?.();
  (el as HTMLElement & { play?: () => void }).play?.();
}
