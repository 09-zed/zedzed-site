// Le tirage : une sculpture en volume, imprimée en trame cobalt sur papier, fixée derrière la page.
// Chaque section choisit sa forme (data-shape), sa place (data-pos « x,y » en fractions d'écran),
// sa taille (data-scale) et la force de l'encre (data-ink). Au défilement, la forme se transforme
// d'une section à l'autre. Au pied de page, la feuille passe en cobalt et la trame en papier.
// Rendu à un tiers de la résolution puis agrandi sans lissage : chaque pixel calculé = un point de trame.

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAG = `
precision highp float;
uniform vec2 uRes, uCenter, uMouse;
uniform float uTime, uSpin, uScale, uInk, uMix, uA, uB, uSplit, uSway;

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdRB(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
float sdHex(vec3 p, vec2 h){
  const vec3 k = vec3(-.8660254, .5, .57735); p = abs(p);
  p.xy -= 2. * min(dot(k.xy, p.xy), 0.) * k.xy;
  vec2 d = vec2(length(p.xy - vec2(clamp(p.x, -k.z * h.x, k.z * h.x), h.x)) * sign(p.y - h.x), p.z - h.y);
  return min(max(d.x, d.y), 0.) + length(max(d, 0.));
}
float sdCone(vec3 p, float h, float r1, float r2){
  vec2 q = vec2(length(p.xz), p.y), k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2. * h);
  vec2 ca = vec2(q.x - min(q.x, (q.y < 0.) ? r1 : r2), abs(q.y) - h);
  vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0., 1.);
  float s = (cb.x < 0. && ca.y < 0.) ? -1. : 1.;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }

// 0 sculpture · 1 deux anneaux · 2 écran · 3 crayon · 4 téléphone · 5 calques · 6 bulle · 7 abeille
float shape(vec3 p, float id){
  if (id < .5) {
    p.xz *= rot(.9 * sin(uTime * .2) * p.y);
    return sdRB(p, vec3(.55, .9, .55), .16);
  } else if (id < 1.5) {
    float a = sdTorus(p - vec3(-.38, 0., 0.), vec2(.62, .13));
    vec3 q = p - vec3(.38, 0., 0.); q.yz *= rot(1.5708);
    return min(a, sdTorus(q, vec2(.62, .13)));
  } else if (id < 2.5) {
    float outer = sdRB(p, vec3(1.25, .8, .05), .05);
    float inner = sdRB(p - vec3(0., .04, .09), vec3(1.12, .66, .06), .02);
    float foot = sdRB(p - vec3(0., -.98, -.1), vec3(.35, .18, .04), .03);
    return min(max(outer, -inner), foot);
  } else if (id < 3.5) {
    vec3 q = p.xzy; q.xy *= rot(.5236);
    float body = sdHex(q - vec3(0., 0., .2), vec2(.26, .85));
    float tip = sdCone(p - vec3(0., -.92, 0.), .27, .26, .02);
    return smin(body, tip, .02);
  } else if (id < 4.5) {
    float outer = sdRB(p, vec3(.5, 1., .06), .1);
    float inner = sdRB(p - vec3(0., 0., .11), vec3(.42, .88, .06), .04);
    return max(outer, -inner);
  } else if (id < 5.5) {
    float g = .34 + .08 * sin(uTime * .8);
    float a = sdRB(p - vec3(0., g, 0.), vec3(.95, .025, .65), .04);
    float b = sdRB(p, vec3(.95, .025, .65), .04);
    float c = sdRB(p + vec3(0., g, 0.), vec3(.95, .025, .65), .04);
    return min(a, min(b, c));
  } else if (id < 6.5) {
    float s = length(p) - .82;
    float tail = sdCone(p - vec3(-.5, -.75, 0.), .22, .22, .0);
    return smin(s + .03 * sin(p.x * 6. + uTime) * sin(p.y * 5.), tail, .15);
  } else {
    // abeille : abdomen rayé, thorax, tête, deux grandes ailes et des antennes
    vec3 q = p;
    float abd = sdEll(q - vec3(.38, -.05, 0.), vec3(.72, .46, .46));
    float band = smoothstep(.55, .95, sin((q.x - .38) * 11.5)) * step(-.15, q.x);
    abd += .07 * band;
    float tho = length(q - vec3(-.42, .02, 0.)) - .33;
    float head = length(q - vec3(-.86, .1, 0.)) - .25;
    float body = smin(smin(abd, tho, .1), head, .06);
    vec3 w = q - vec3(-.25, .5, 0.); float side = sign(w.z); w.z = abs(w.z); w.yz *= rot(-.25 - .35 * sin(uTime * 9.)); w.z -= .36; w.xy *= rot(-.35);
    float wings = sdEll(w, vec3(.62, .045, .3));
    vec3 an = q - vec3(-1.0, .32, 0.); an.z = abs(an.z) - .1; an.xy *= rot(.6);
    float ant = sdRB(an, vec3(.02, .2, .02), .015);
    return min(body, min(wings, ant));
  }
}

float map(vec3 p){
  p /= uScale;
  vec2 m = uMouse;
  p.xz *= rot(mix(uSpin, -.35 + .35 * sin(uTime * .6), uSway) + m.x * .6);
  p.yz *= rot(mix(.38, .22, uSway) + m.y * .3);
  return mix(shape(p, uA), shape(p, uB), uMix) * uScale;
}
vec3 nrm(vec3 p){ vec2 e = vec2(.003, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }

float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer8(vec2 a){ return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }

void main(){
  vec2 uv = (gl_FragCoord.xy - uCenter) / uRes.y;
  vec3 ro = vec3(0., 0., 5.), rd = normalize(vec3(uv, -1.15));
  float d = 0., hit = 0.; vec3 p;
  for (int i = 0; i < 70; i++) { p = ro + rd * d; float s = map(p); if (s < .002) { hit = 1.; break; } d += s; if (d > 9.) break; }
  float lum = 1.02;
  if (hit > .5) {
    vec3 n = nrm(p); vec3 l = normalize(vec3(-.6, .7, .55));
    float dif = clamp(dot(n, l), 0., 1.), fr = pow(1. - clamp(dot(n, -rd), 0., 1.), 2.);
    lum = .1 + .8 * dif + .22 * fr;
  } else {
    float sh = smoothstep(.3, 0., length((uv - vec2(.04, -.3 * uScale)) * vec2(.9 / uScale, 3.4 / uScale)));
    lum = 1.02 - sh * .42;
  }
  lum = mix(1.02, lum, uInk);
  bool dot = lum < bayer8(gl_FragCoord.xy);
  vec3 paper = vec3(.961), ink = vec3(.157, .212, .851);
  bool inv = gl_FragCoord.y < uSplit;
  vec3 bg = inv ? ink : paper, fg = inv ? paper : ink;
  gl_FragColor = vec4(dot ? fg : bg, 1.);
}`;

const lerp = (a, b, t) => a + (b - a) * t;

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
  const U = Object.fromEntries(['uRes', 'uCenter', 'uMouse', 'uTime', 'uSpin', 'uScale', 'uInk', 'uMix', 'uA', 'uB', 'uSplit', 'uSway'].map((n) => [n, gl.getUniformLocation(prog, n)]));

  // Un point de trame = 3 pixels CSS : on calcule l'image au tiers, et le navigateur l'agrandit sans lisser.
  const DOT = 3;
  const resize = () => {
    canvas.width = Math.ceil(innerWidth / DOT);
    canvas.height = Math.ceil(innerHeight / DOT);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  const foot = document.querySelector('.a-foot');
  let anchors = [];
  const measure = () => {
    const mob = innerWidth < 820;
    anchors = [...document.querySelectorAll('[data-shape]')].map((el) => {
      const box = (el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el).getBoundingClientRect();
      const [px, py] = (mob && el.dataset.posM ? el.dataset.posM : el.dataset.pos || '.5,.5').split(',').map(Number);
      return {
        y: box.top + scrollY + Math.min(box.height, innerHeight) * .5,
        shape: +el.dataset.shape, x: px, yy: py,
        scale: +(mob ? el.dataset.scaleM || el.dataset.scale * .7 : el.dataset.scale || 1),
        ink: +(mob ? el.dataset.inkM || Math.min(+el.dataset.ink || 1, .32) : el.dataset.ink || 1),
        sway: +(el.dataset.sway || 0),
      };
    }).sort((a, b) => a.y - b.y);
  };
  measure();

  const target = () => {
    const mid = scrollY + innerHeight * .5;
    const a0 = anchors[0], aN = anchors[anchors.length - 1];
    if (mid <= a0.y) return { a: a0, b: a0, t: 0 };
    if (mid >= aN.y) return { a: aN, b: aN, t: 0 };
    const i = anchors.findIndex((a) => a.y > mid);
    let t = (mid - anchors[i - 1].y) / (anchors[i].y - anchors[i - 1].y);
    // on garde la forme pendant la lecture, la transformation se fait entre deux sections
    t = Math.min(1, Math.max(0, (t - .3) / .4));
    t = t * t * (3 - 2 * t);
    return { a: anchors[i - 1], b: anchors[i], t };
  };

  const cur = { x: .5, y: .8, scale: 1, ink: 1, spin: 0, sway: 0 };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { mouse.tx = e.clientX / innerWidth - .5; mouse.ty = e.clientY / innerHeight - .5; }, { passive: true });
  const start = performance.now();
  let lastY = scrollY;

  const draw = (now) => {
    const { a, b, t } = target();
    const f = reduce ? 1 : .1;
    cur.x = lerp(cur.x, lerp(a.x, b.x, t), f);
    cur.y = lerp(cur.y, lerp(a.yy, b.yy, t), f);
    cur.scale = lerp(cur.scale, lerp(a.scale, b.scale, t), f);
    cur.ink = lerp(cur.ink, lerp(a.ink, b.ink, t), f);
    cur.sway = lerp(cur.sway, lerp(a.sway, b.sway, t), f);
    // la forme tourne doucement, et un peu plus vite quand on défile
    if (!reduce) { cur.spin += .004 + Math.min(.06, Math.abs(scrollY - lastY) * .0006); }
    lastY = scrollY;
    mouse.x = lerp(mouse.x, mouse.tx, .06); mouse.y = lerp(mouse.y, mouse.ty, .06);
    const W = canvas.width, H = canvas.height;
    gl.uniform2f(U.uRes, W, H);
    gl.uniform2f(U.uCenter, cur.x * W, (1 - cur.y) * H);
    gl.uniform2f(U.uMouse, mouse.x, mouse.y);
    gl.uniform1f(U.uTime, reduce ? 0 : (now - start) / 1000);
    gl.uniform1f(U.uSpin, cur.spin);
    gl.uniform1f(U.uScale, cur.scale);
    gl.uniform1f(U.uInk, cur.ink);
    gl.uniform1f(U.uA, a.shape);
    gl.uniform1f(U.uB, b.shape);
    gl.uniform1f(U.uMix, t);
    gl.uniform1f(U.uSway, cur.sway);
    // au-dessous du haut du pied de page, la feuille est cobalt
    const ft = foot ? foot.getBoundingClientRect().top : 1e9;
    gl.uniform1f(U.uSplit, Math.max(0, (innerHeight - ft) / DOT));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  addEventListener('resize', () => { resize(); measure(); });
  if (reduce) {
    let q = false;
    addEventListener('scroll', () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; draw(0); }); }, { passive: true });
    draw(0);
  } else {
    const loop = (now) => { draw(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  canvas.classList.add('is-on');
  return { measure };
}
