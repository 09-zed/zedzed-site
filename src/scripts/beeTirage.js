// L'abeille « tirage » du hero, en 2,5D : le logo pixel extrudé en volume (une boîte par bande de pixels),
// rendu en raymarching puis tramé en points cobalt (tramage ordonné), sur fond transparent.
// Elle pivote doucement et suit un peu la souris ; quand elle rejoint la barre, elle revient de face.
// Un point de trame = 2 pixels CSS : l'image est calculée au tiers puis agrandie sans lissage.
import svgSource from '../assets/abeille-zedzed.svg?raw';

const MAX = 32;
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 uRes, uRot;
uniform vec4 uBox[${MAX}];
uniform int uCount;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float map(vec3 p){
  p.xz *= rot(uRot.x); p.yz *= rot(uRot.y);
  float d = 1e9;
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uCount) break;
    vec4 b = uBox[i];
    d = min(d, sdBox(p - vec3(b.x, b.y, 0.), vec3(b.z, b.w, .62), .05));
  }
  return d;
}
vec3 nrm(vec3 p){ vec2 e = vec2(.01, 0.); return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx))); }
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float bayer8(vec2 a){ return bayer2(.25 * a) * .0625 + bayer2(.5 * a) * .25 + bayer2(a); }
void main(){
  vec2 uv = (gl_FragCoord.xy - uRes * .5) / (uRes.y * .5);
  vec3 ro = vec3(0., 0., 24.), rd = normalize(vec3(uv * .3, -1.));
  // on ne calcule que les pixels dont le rayon traverse la sphère qui englobe l'abeille
  float bb = dot(ro, rd), cc = dot(ro, ro) - 64.; float disc = bb * bb - cc;
  if (disc < 0.) { gl_FragColor = vec4(0.); return; }
  float t = -bb - sqrt(disc), hit = 0.; vec3 p;
  for (int i = 0; i < 48; i++) { p = ro + rd * t; float s = map(p); if (s < .006) { hit = 1.; break; } t += s; if (t > 34.) break; }
  if (hit < .5) { gl_FragColor = vec4(0.); return; }
  vec3 n = nrm(p); vec3 l = normalize(vec3(-.7, .6, .45));
  float lum = .1 + .78 * max(dot(n, l), 0.) + .12 * pow(1. - max(dot(n, -rd), 0.), 2.);
  if (lum < bayer8(gl_FragCoord.xy)) gl_FragColor = vec4(.157, .212, .851, 1.);
  else gl_FragColor = vec4(0.);
}`;

// Bandes de pixels du SVG → boîtes centrées (x, y, demi-largeur, demi-hauteur), repère « y vers le haut »
const boxes = () => {
  const d = svgSource.match(/\sd="([^"]+)"/)[1], out = [];
  for (const m of d.matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g)) {
    const [x, y, w, h] = m.slice(1).map(Number);
    out.push([x + w / 2 - 8, -(y + h / 2) + 8, w / 2, h / 2]);
  }
  return out;
};

export function initBeeTirage(host, { DOT = innerWidth < 820 ? 3 : 2 } = {}) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: false });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const bx = boxes().slice(0, MAX);
  gl.uniform4fv(gl.getUniformLocation(prog, 'uBox'), new Float32Array(bx.flat()));
  gl.uniform1i(gl.getUniformLocation(prog, 'uCount'), bx.length);
  const uRes = gl.getUniformLocation(prog, 'uRes'), uRot = gl.getUniformLocation(prog, 'uRot');

  canvas.className = 'a-bee-c';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);
  host.classList.add('is-3d');

  let last = [9, 9];
  const size = () => {
    const css = host.clientWidth || 200;
    const n = Math.max(40, Math.round(css / DOT));
    if (canvas.width !== n) { canvas.width = canvas.height = n; gl.viewport(0, 0, n, n); last = [9, 9]; }
  };
  size();
  new ResizeObserver(size).observe(host);

  const draw = (yaw, pitch) => {
    if (Math.abs(yaw - last[0]) < .0015 && Math.abs(pitch - last[1]) < .0015) return;
    last = [yaw, pitch];
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uRot, yaw, pitch);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return { draw };
}
