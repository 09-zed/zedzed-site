// Abeille zedzed en verre, au-dessus du lac du pied de page.
// La forme vient du SVG pixel (src/assets/abeille-zedzed.svg) : les pixels qui se touchent par un côté
// sont fusionnés en une seule pièce, puis extrudés avec un léger biseau. Les ailes gardent leurs
// ouvertures et les bandes du corps restent séparées. Toutes les pièces tournent autour d'un même pivot.
// Le paysage est dessiné dans la scène 3D (un plan au fond) pour que le verre le réfracte vraiment.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import svgSource from '../assets/abeille-zedzed.svg?raw';

/* ---------- 1. Lire les pixels du SVG ---------- */
const readCells = (svg) => {
  const d = svg.match(/\sd="([^"]+)"/)[1];
  const cells = new Set();
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g)) {
    const [x, y, w, h] = m.slice(1).map(Number);
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) cells.add(`${x + i},${y + j}`);
  }
  return cells;
};

/* ---------- 2. Regrouper les pixels qui se touchent par un côté ---------- */
const components = (cells) => {
  const seen = new Set(), groups = [];
  for (const c of cells) {
    if (seen.has(c)) continue;
    const group = [], stack = [c]; seen.add(c);
    while (stack.length) {
      const cur = stack.pop(); group.push(cur);
      const [x, y] = cur.split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = `${x + dx},${y + dy}`;
        if (cells.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); }
      }
    }
    groups.push(group);
  }
  return groups;
};

/* ---------- 3. Contour continu de chaque pièce (les arêtes partagées s'annulent) ---------- */
const outline = (group, cx, cy) => {
  const edges = new Map();
  const add = (a, b) => {
    const k = `${a}>${b}`, r = `${b}>${a}`;
    if (edges.has(r)) edges.delete(r); else edges.set(k, [a, b]);
  };
  for (const c of group) {
    const [x, y] = c.split(',').map(Number);
    // repère « y vers le haut » : le pixel (x, y) occupe u ∈ [x, x+1], v ∈ [-y-1, -y]
    const p = (u, v) => `${u},${v}`;
    add(p(x, -y - 1), p(x + 1, -y - 1)); add(p(x + 1, -y - 1), p(x + 1, -y));
    add(p(x + 1, -y), p(x, -y)); add(p(x, -y), p(x, -y - 1));
  }
  const from = new Map();
  for (const [a, b] of edges.values()) { if (!from.has(a)) from.set(a, []); from.get(a).push(b); }
  const loops = [];
  while (from.size) {
    const start = from.keys().next().value; const loop = []; let cur = start;
    do {
      loop.push(cur.split(',').map(Number));
      const nexts = from.get(cur); const nxt = nexts.pop(); if (!nexts.length) from.delete(cur);
      cur = nxt;
    } while (cur !== start && from.has(cur));
    // retirer les points alignés pour des faces bien continues
    const simple = loop.filter((p, i) => {
      const a = loop[(i - 1 + loop.length) % loop.length], b = loop[(i + 1) % loop.length];
      return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
    }).map(([u, v]) => new THREE.Vector2(u - cx, v + cy));
    loops.push(simple);
  }
  const area = (pts) => pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;
  const outers = loops.filter((l) => area(l) > 0), holes = loops.filter((l) => area(l) < 0);
  return outers.map((o) => {
    const shape = new THREE.Shape(o);
    holes.filter((h) => THREE.ShapeUtils.isClockWise(h) && inside(h[0], o)).forEach((h) => shape.holes.push(new THREE.Path(h)));
    return shape;
  });
};
const inside = (pt, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < ((b.x - a.x) * (pt.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
};

/* ---------- 4. Scène ---------- */
export function initBee3D({ host, image, reduce }) {
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H(), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.className = 'f-3d';
  canvas.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W() / H(), 1, 600);
  camera.position.set(0, 0, 80);

  // Environnement : de grandes sources de lumière douces, pour que les reflets glissent sur le verre
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
  scene.environmentIntensity = 1.5;

  // Le paysage, au fond, cadré comme l'image (calé en bas, recadré sur les côtés)
  const tex = new THREE.Texture(image); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: false }));
  bg.position.z = -220; scene.add(bg);

  // L'abeille
  const cells = readCells(svgSource);
  const shapes = components(cells).flatMap((g) => outline(g, 8, 8));
  const geo = new THREE.ExtrudeGeometry(shapes, { depth: 1.5, bevelEnabled: true, bevelThickness: .14, bevelSize: .07, bevelSegments: 1, curveSegments: 1 });
  geo.translate(0, 0, -.75);
  geo.computeVertexNormals();
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dfe3ff'), metalness: 0, roughness: .04,
    transmission: 1, thickness: 1.4, ior: 1.52,
    attenuationColor: new THREE.Color('#2836D9'), attenuationDistance: 1.3,
    emissive: new THREE.Color('#2836D9'), emissiveIntensity: .12,
    clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, envMapIntensity: 1.4,
  });
  const bee = new THREE.Group();
  bee.add(new THREE.Mesh(geo, glass));
  // Arêtes lumineuses : un liseré très fin sur les arêtes vives
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), new THREE.LineBasicMaterial({ color: '#cfd5ff', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }));
  bee.add(edges);
  scene.add(bee);

  // Mise en place : taille et hauteur de l'abeille selon l'écran, plan du paysage en « cover »
  const layout = () => {
    const w = W(), h = H(); if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const visH = (z) => 2 * (camera.position.z - z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const vh = visH(0);
    const mob = w < 820;
    // comme la référence : l'abeille flotte au-dessus du lac, centrée un peu au-dessus de l'horizon
    const px = mob ? Math.min(w * .52, 220) : h * .42; // hauteur voulue de l'abeille, en pixels
    bee.scale.setScalar((px / h) * vh / 12);
    bee.position.y = (.5 - (mob ? .5 : .44)) * vh;
    const bh = visH(bg.position.z), bw = bh * camera.aspect;
    bg.scale.set(bw, bh, 1);
    const ia = image.naturalWidth / image.naturalHeight, va = bw / bh;
    if (ia > va) { tex.repeat.set(va / ia, 1); tex.offset.set((1 - va / ia) / 2, 0); }
    else { tex.repeat.set(1, ia / va); tex.offset.set(0, 0); }
  };
  layout();
  new ResizeObserver(layout).observe(host);

  // Rotation : un tour complet en 10 s, vitesse constante, en boucle, en partant de face
  const spin = reduce ? null : gsap.to(bee.rotation, { y: Math.PI * 2, duration: 10, ease: 'none', repeat: -1 });

  // On ne dessine que lorsque la scène est à l'écran
  let visible = false, raf = 0;
  const tick = () => { renderer.render(scene, camera); raf = visible ? requestAnimationFrame(tick) : 0; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(tick); }, { rootMargin: '100px' }).observe(host);
  renderer.render(scene, camera);
  host.appendChild(canvas);
  host.classList.add('is-3d');
  return { renderer, bee, spin };
}
