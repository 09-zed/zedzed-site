// Ciel du site : un dégradé et des nuages calculés en direct (WebGL), fixés derrière toute la page.
// Les couleurs suivent le défilement : nuit en haut, jour au milieu, crépuscule vers le contact.
// Aucune image : si WebGL manque, le fond CSS de secours (nuit) reste affiché.

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uScroll, uDensity, uStars;
uniform vec3 uTop, uBot, uCloud, uGlow;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0., a = .5;
  mat2 r = mat2(.8, -.6, .6, .8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.02; a *= .5; }
  return v;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);

  // Dégradé vertical + halo doux près de l'horizon
  vec3 col = mix(uBot, uTop, smoothstep(0., 1., pow(uv.y, .85)));
  float halo = exp(-pow(length((uv - vec2(.5, -.15)) * vec2(1.1, 1.6)), 2.) * 2.2);
  col += uGlow * halo * .3;

  // Étoiles (la nuit seulement), avec une parallaxe très lente
  vec2 sp = gl_FragCoord.xy + vec2(0., uScroll * .04 * uRes.y / 900.);
  vec2 cell = floor(sp / 3.);
  float st = step(.9965, hash(cell)) * (.55 + .45 * sin(uTime * 1.7 + hash(cell + 7.) * 40.));
  col += vec3(st) * uStars * smoothstep(.15, .7, uv.y);

  // Nuages : bruit déformé, qui dérive avec le temps et remonte au défilement
  vec2 q = p * 1.35 + vec2(uTime * .012, uScroll * .00055);
  float w = fbm(q * .6 + vec2(0., uTime * .004));
  float d = fbm(q + w * 1.4);
  // Plus de nuages en bas et sur les bords, moins derrière la colonne de texte
  float low = 1. - smoothstep(.05, .75, uv.y);
  float side = smoothstep(.22, .5, abs(uv.x - .5));
  float mask = clamp(.35 + .65 * max(low, side), 0., 1.);
  float c = smoothstep(.42, .76, d) * uDensity * mask;
  float edge = smoothstep(.6, .9, d);
  vec3 cloud = mix(mix(col, uCloud, .55), uCloud, edge);
  col = mix(col, cloud, clamp(c, 0., 1.) * .72);

  // Léger grain pour éviter les bandes dans le dégradé
  col += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// Ambiances : haut du ciel, bas du ciel, couleur des nuages, halo, densité des nuages, étoiles
const MOODS = {
  nuit:       { top: '#03051a', bot: '#121c5c', cloud: '#5f6ab8', glow: '#2836d9', density: .5, stars: 1 },
  aube:       { top: '#0a1a63', bot: '#2c58b8', cloud: '#c9d4ff', glow: '#6d8cff', density: .6,  stars: .25 },
  jour:       { top: '#0f3596', bot: '#285aae', cloud: '#b9cbf0', glow: '#4a74c8', density: .9,  stars: 0 },
  plein:      { top: '#1a4cc0', bot: '#3d76d4', cloud: '#e8efff', glow: '#5f8ee0', density: 1,   stars: 0 },
  apresmidi:  { top: '#0f2f86', bot: '#2550a2', cloud: '#b4c5ec', glow: '#4a6ed0', density: .72, stars: 0 },
  crepuscule: { top: '#0a1048', bot: '#352f7c', cloud: '#9583bd', glow: '#8c95ff', density: .55, stars: .35 },
  soir:       { top: '#03051a', bot: '#171a62', cloud: '#8c8fd0', glow: '#2836d9', density: .4,  stars: .9 },
};
const KEYS = ['top', 'bot', 'cloud', 'glow'];
const parse = (m) => ({ top: hex(m.top), bot: hex(m.bot), cloud: hex(m.cloud), glow: hex(m.glow), density: m.density, stars: m.stars });

export function initSky({ reduce }) {
  const canvas = document.querySelector('[data-sky]');
  if (!canvas) return null;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) { canvas.remove(); return null; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['uRes', 'uTime', 'uScroll', 'uDensity', 'uStars', 'uTop', 'uBot', 'uCloud', 'uGlow'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  // Le ciel est flou par nature : on le calcule à mi-résolution, c'est quatre fois moins de travail.
  const resize = () => {
    const s = Math.min(devicePixelRatio || 1, 2) * .5;
    canvas.width = Math.round(innerWidth * s);
    canvas.height = Math.round(innerHeight * s);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  // Points d'ancrage : chaque section porte data-mood ; on mélange les deux ambiances qui entourent le milieu de l'écran.
  let anchors = [];
  const measure = () => {
    anchors = [...document.querySelectorAll('[data-mood]')].map((el) => {
      const box = (el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el).getBoundingClientRect();
      const y = box.top + scrollY + Math.min(box.height, innerHeight) * .5;
      return { y, m: parse(MOODS[el.dataset.mood] ?? MOODS.nuit) };
    }).sort((a, b) => a.y - b.y);
  };
  measure();

  const target = () => {
    const mid = scrollY + innerHeight * .5;
    if (!anchors.length) return parse(MOODS.nuit);
    if (mid <= anchors[0].y) return anchors[0].m;
    const last = anchors[anchors.length - 1];
    if (mid >= last.y) return last.m;
    const i = anchors.findIndex((a) => a.y > mid);
    const a = anchors[i - 1], b = anchors[i];
    let t = (mid - a.y) / (b.y - a.y);
    t = t * t * (3 - 2 * t);
    const out = { density: a.m.density + (b.m.density - a.m.density) * t, stars: a.m.stars + (b.m.stars - a.m.stars) * t };
    KEYS.forEach((k) => { out[k] = a.m[k].map((v, j) => v + (b.m[k][j] - v) * t); });
    return out;
  };

  const cur = target();
  const start = performance.now();
  let frozen = 0;

  const draw = (now) => {
    const goal = target();
    const f = reduce ? 1 : .08;
    cur.density += (goal.density - cur.density) * f;
    cur.stars += (goal.stars - cur.stars) * f;
    KEYS.forEach((k) => { cur[k] = cur[k].map((v, j) => v + (goal[k][j] - v) * f); });
    const t = reduce ? frozen : (now - start) / 1000;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, t);
    gl.uniform1f(U.uScroll, scrollY);
    gl.uniform1f(U.uDensity, cur.density);
    gl.uniform1f(U.uStars, cur.stars);
    gl.uniform3fv(U.uTop, cur.top);
    gl.uniform3fv(U.uBot, cur.bot);
    gl.uniform3fv(U.uCloud, cur.cloud);
    gl.uniform3fv(U.uGlow, cur.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  addEventListener('resize', () => { resize(); measure(); draw(performance.now()); });

  if (reduce) {
    // Sans mouvement : ciel immobile, redessiné seulement quand on défile.
    let queued = false;
    addEventListener('scroll', () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; draw(0); }); }, { passive: true });
    draw(0);
  } else {
    const loop = (now) => { draw(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  canvas.classList.add('is-on');
  return { measure };
}
