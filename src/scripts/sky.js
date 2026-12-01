// Ciel du site, calculé en direct derrière toute la page.
// - Dégradé + nuages : WebGL (bruit simplex, nuages en deux couches, éclairés par le haut).
// - Étoiles : dessinées une fois en 2D, rondes et nettes, avec un scintillement doux en CSS.
// Les couleurs suivent une journée : matin clair en haut, plein jour, crépuscule, puis la nuit au contact.
// Sans WebGL, le fond CSS de secours (nuit) reste affiché.

const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uScroll, uCover, uDay, uRays, uFree;
uniform vec3 uTop, uBot, uLit, uGlow;

// Bruit simplex 2D (Ian McEwan, Ashima Arts, licence MIT)
vec3 permute(vec3 x){ return mod(((x * 34.) + 1.) * x, 289.); }
float snoise(vec2 v){
  const vec4 C = vec4(.211324865405187, .366025403784439, -.577350269189626, .024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1., 0.) : vec2(0., 1.);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1;
  i = mod(i, 289.);
  vec3 p = permute(permute(i.y + vec3(0., i1.y, 1.)) + i.x + vec3(0., i1.x, 1.));
  vec3 m = max(.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.);
  m = m * m; m = m * m;
  vec3 x = 2. * fract(p * C.www) - 1.;
  vec3 h = abs(x) - .5;
  vec3 a0 = x - floor(x + .5);
  m *= 1.79284291400159 - .85373472095314 * (a0 * a0 + h * h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130. * dot(m, g);
}
const mat2 R = mat2(.8, -.6, .6, .8);
float fbm3(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 3; i++) { v += a * snoise(p); p = R * p * 2.03; a *= .5; } return v; }
float fbm5(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * snoise(p); p = R * p * 2.03; a *= .5; } return v; }

float billow(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { float n = snoise(p); v += a * sqrt(n * n + .04); p = R * p * 2.1; a *= .5; } return v; }

// Densité d'un nuage : grandes masses douces + détail « en chou-fleur » pour les bords gonflés.
float dens(vec2 q){ return (fbm3(q * .7) * .5 + .5) * .85 + billow(q * 2.2) * .3 - .14; }

// Une couche de nuages éclairée par le haut : le dessus est clair, le dessous plus sombre.
// Renvoie x = lumière, y = cœur épais, z = opacité.
vec3 layer(vec2 p, float drift, float cover, float soft){
  vec2 q = p + vec2(drift, 0.);
  q += .1 * vec2(snoise(q * .7 + 11.), snoise(q * .7 - 7.));
  float n = dens(q);
  float nu = dens(q + vec2(-.03, .1));
  float d = smoothstep(cover, cover + soft, n);
  float light = clamp(.7 + (n - nu) * 3.2, 0., 1.);
  float core = smoothstep(cover + soft * .5, cover + soft * 1.8, n);
  return vec3(light, core, d);
}

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp * .78, uv.y);
  float s = uScroll / 1000.;

  vec3 sky = mix(uBot, uTop, smoothstep(0., 1., pow(uv.y, .8)));
  float halo = exp(-pow(length((uv - vec2(.5, -.2)) * vec2(1., 1.7)), 2.) * 2.4);
  sky += uGlow * halo * .28;

  // Rayons de lumière (le matin) : des faisceaux qui partent d'en haut à gauche, lavande sur ciel clair
  vec2 src = vec2(-.25 * asp, 1.35);
  vec2 dv = vec2(uv.x * asp, uv.y) - src;
  float ang = atan(dv.y, dv.x);
  float b1 = snoise(vec2(ang * 7., uTime * .035)) * .5 + .5;
  float b2 = snoise(vec2(ang * 19. + 4., uTime * .05)) * .5 + .5;
  float bands = smoothstep(.42, .95, b1 * .75 + b2 * .35);
  float fall = exp(-length(dv) * .55);
  sky = mix(sky, vec3(.76, .78, 1.), bands * fall * uRays * .7);

  vec3 shade = mix(uBot, uLit, .42) * mix(.72, .9, uDay);
  vec3 col = sky;

  // Derrière la colonne de texte, les nuages restent très légers (lisibilité) ; ils s'épanouissent sur les bords,
  // et partout sur l'affiche « Dessiné. Puis codé. », où il n'y a pas de petit texte (uFree).
  // Sur téléphone, le texte occupe toute la largeur : pas de bords « libres »
  float side = smoothstep(.3, .5, abs(uv.x - .5)) * smoothstep(.85, 1.25, asp);

  // Couche lointaine : petite, lente, transparente
  vec3 far = layer(p * 1.6 + vec2(0., s * .35), uTime * .006, uCover + .07, .2);
  vec3 cFar = mix(shade, uLit, far.x);
  col = mix(col, mix(sky, cFar, .7), far.z * .55 * mix(mix(.3, 1., side), 1., uFree));

  // Couche proche : grande, plus rapide au défilement
  vec3 nr = layer(p * .85 + vec2(3.1, s * .9), uTime * .011, uCover, .24);
  vec3 cNear = mix(shade, uLit, nr.x);
  cNear = mix(cNear, cNear * .9, nr.y * (1. - nr.x) * .6);
  float keep = mix(mix(.22, 1., side), 1., uFree);
  col = mix(col, cNear, nr.z * keep * .92);

  col += (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

// Ambiances : haut du ciel, bas du ciel, nuages éclairés, halo, couverture (plus bas = plus de nuages), jour (0–1), étoiles, rayons
const MOODS = {
  matin:      { top: '#f4f5fb', bot: '#e6e9ff', lit: '#ffffff', glow: '#ffffff', cover: .78, day: 1,   stars: 0, rays: 1, free: 0 },
  nuit:       { top: '#02041a', bot: '#101a58', lit: '#55609f', glow: '#2836d9', cover: 0.52,  day: 0,   stars: 1, rays: 0, free: 0 },
  aube:       { top: '#091a62', bot: '#2a56b6', lit: '#b9c6f2', glow: '#5f7fe8', cover: 0.48, day: .6,  stars: .2, rays: 0, free: 0 },
  jour:       { top: '#0e3496', bot: '#285aae', lit: '#dfe7fb', glow: '#4a74c8', cover: 0.43,  day: 1,   stars: 0, rays: 0, free: 0 },
  plein:      { top: '#1849bd', bot: '#3d76d4', lit: '#f6f8ff', glow: '#5f8ee0', cover: 0.4, day: 1,   stars: 0, rays: 0, free: 1 },
  apresmidi:  { top: '#0f2f86', bot: '#2550a2', lit: '#d3dcf5', glow: '#4a6ed0', cover: 0.45, day: .85, stars: 0, rays: 0, free: 0 },
  crepuscule: { top: '#0a1048', bot: '#352f7c', lit: '#b392c0', glow: '#8c95ff', cover: 0.46, day: .4,  stars: .4, rays: 0, free: 0 },
  soir:       { top: '#02041a', bot: '#151862', lit: '#5d5f9f', glow: '#2836d9', cover: 0.52,  day: 0,   stars: .9, rays: 0, free: 0 },
};
const COLORS = ['top', 'bot', 'lit', 'glow'];
const NUMS = ['cover', 'day', 'stars', 'rays', 'free'];
const parse = (m) => ({ ...Object.fromEntries(COLORS.map((k) => [k, hex(m[k])])), ...Object.fromEntries(NUMS.map((k) => [k, m[k]])) });

// Étoiles : deux calques (le second scintille en CSS), dessinés en 2D à la résolution de l'écran.
function makeStars() {
  const wrap = document.createElement('div');
  wrap.className = 'a-stars';
  wrap.setAttribute('aria-hidden', 'true');
  const layers = [document.createElement('canvas'), document.createElement('canvas')];
  layers[1].className = 'tw';
  layers.forEach((c) => wrap.appendChild(c));
  document.querySelector('[data-sky]').after(wrap);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth, h = innerHeight;
    const count = Math.round((w * h) / 5200);
    seed = 7;
    layers.forEach((c, li) => {
      c.width = Math.round(w * dpr); c.height = Math.round(h * 2 * dpr);
      c.style.width = w + 'px'; c.style.height = h * 2 + 'px';
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      const n = li === 0 ? count : Math.round(count * .25);
      for (let i = 0; i < n; i++) {
        const x = rnd() * w, y = rnd() * h;
        const big = rnd();
        const r = big > .985 ? 1.5 : big > .9 ? 1 : .45 + rnd() * .4;
        const a = big > .9 ? .95 : .35 + rnd() * .5;
        const tint = rnd();
        const col = tint < .2 ? '255,236,214' : tint < .45 ? '214,224,255' : '255,255,255';
        // Chaque étoile est dessinée deux fois (y et y + h) pour que le motif se répète sans couture.
        [y, y + h].forEach((yy) => {
          if (r >= 1) {
            const gr = g.createRadialGradient(x, yy, 0, x, yy, r * 5);
            gr.addColorStop(0, `rgba(${col},${a * .35})`);
            gr.addColorStop(1, `rgba(${col},0)`);
            g.fillStyle = gr; g.beginPath(); g.arc(x, yy, r * 5, 0, Math.PI * 2); g.fill();
          }
          g.fillStyle = `rgba(${col},${a})`;
          g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2); g.fill();
        });
      }
    });
  };
  draw();
  return {
    resize: draw,
    update(opacity, scroll) {
      wrap.style.opacity = opacity.toFixed(3);
      const off = (scroll * .06) % innerHeight;
      wrap.style.transform = `translate3d(0,${-off}px,0)`;
    },
  };
}

export function initSky({ reduce }) {
  const canvas = document.querySelector('[data-sky]');
  if (!canvas) return null;
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) { canvas.remove(); return null; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); canvas.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['uRes', 'uTime', 'uScroll', 'uCover', 'uDay', 'uRays', 'uFree', 'uTop', 'uBot', 'uLit', 'uGlow'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  const stars = makeStars();

  // Les nuages sont doux : on les calcule à 60–70 % de la résolution de l'écran, puis le navigateur agrandit.
  const resize = () => {
    const s = innerWidth < 820 ? .7 : .6;
    canvas.width = Math.round(innerWidth * s);
    canvas.height = Math.round(innerHeight * s);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  // Chaque section porte data-mood ; on mélange les deux ambiances qui entourent le milieu de l'écran.
  let anchors = [];
  const measure = () => {
    anchors = [...document.querySelectorAll('[data-mood]')].map((el) => {
      const box = (el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el).getBoundingClientRect();
      return { y: box.top + scrollY + Math.min(box.height, innerHeight) * .5, m: parse(MOODS[el.dataset.mood] ?? MOODS.matin), fast: el.dataset.mood === 'matin' };
    }).sort((a, b) => a.y - b.y);
  };
  measure();

  const lerp = (a, b, t) => a + (b - a) * t;
  const target = () => {
    const mid = scrollY + innerHeight * .5;
    if (!anchors.length) return parse(MOODS.matin);
    if (mid <= anchors[0].y) return anchors[0].m;
    const last = anchors[anchors.length - 1];
    if (mid >= last.y) return last.m;
    const i = anchors.findIndex((a) => a.y > mid);
    const a = anchors[i - 1].m, b = anchors[i].m;
    let t = (mid - anchors[i - 1].y) / (anchors[i].y - anchors[i - 1].y);
    // En quittant le matin clair, on bascule plus vite vers le bleu pour que le texte blanc qui arrive reste lisible.
    if (anchors[i - 1].fast) t = Math.min(1, t / .5);
    t = t * t * (3 - 2 * t);
    const out = {};
    COLORS.forEach((k) => { out[k] = a[k].map((v, j) => lerp(v, b[k][j], t)); });
    NUMS.forEach((k) => { out[k] = lerp(a[k], b[k], k === 'free' ? t * t * t : t); });
    return out;
  };

  const cur = target();
  const start = performance.now();

  const draw = (now) => {
    const goal = target();
    const f = reduce ? 1 : .08;
    COLORS.forEach((k) => { cur[k] = cur[k].map((v, j) => lerp(v, goal[k][j], f)); });
    NUMS.forEach((k) => { cur[k] = lerp(cur[k], goal[k], f); });
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, reduce ? 0 : (now - start) / 1000);
    gl.uniform1f(U.uScroll, scrollY);
    gl.uniform1f(U.uCover, cur.cover);
    gl.uniform1f(U.uDay, cur.day);
    gl.uniform1f(U.uRays, cur.rays);
    gl.uniform1f(U.uFree, cur.free);
    gl.uniform3fv(U.uTop, cur.top);
    gl.uniform3fv(U.uBot, cur.bot);
    gl.uniform3fv(U.uLit, cur.lit);
    gl.uniform3fv(U.uGlow, cur.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stars.update(cur.stars, scrollY);
  };

  addEventListener('resize', () => { resize(); stars.resize(); measure(); draw(performance.now()); });

  if (reduce) {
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
