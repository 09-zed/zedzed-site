// Champ de points tramés cobalt derrière le haut de page des services : une bande
// qui monte du bas à gauche vers le coin haut droit, rendue en trame ordonnée
// (Bayer 4×4), la même technique que l'abeille de la page d'accueil.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const STEP = 6, DOT = 2;
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function initHeroDots(canvas, { gsap, animate }) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, shades = null, cols = 0, rows = 0;

  const measure = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(W / STEP); rows = Math.ceil(H / STEP);
    shades = new Float32Array(cols * rows);
    for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
      const u = gx / cols, v = gy / rows;
      // la bande principale et une seconde, plus discrète, juste en dessous
      const k = Math.pow(clamp((u - .28) / .72), 1.5);
      const yc = .86 - .8 * k, w = .05 + .09 * u;
      const b1 = Math.exp(-(((v - yc) / w) ** 2));
      const b2 = .45 * Math.exp(-(((v - yc - .1 - .04 * u) / (w * .7)) ** 2));
      // s'efface vers la gauche pour laisser le texte respirer
      const fade = smooth(.38, .85, u) * smooth(.06, .16, v); // ni sur le texte ni sous la barre de navigation
      shades[gy * cols + gx] = Math.min(.9, (b1 + b2) * fade);
    }
  };

  const draw = (g = 1) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(40,54,217,.5)';
    for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
      // apparition en balayage depuis le coin haut droit
      const u = gx / cols, v = gy / rows;
      const reveal = clamp((g * 1.6 - ((1 - u) * .7 + v * .5)) * 2.5);
      const s = shades[gy * cols + gx] * reveal;
      if (s > (BAYER[(gy & 3) * 4 + (gx & 3)] + .5) / 16) ctx.fillRect(gx * STEP + 2, gy * STEP + 2, DOT, DOT);
    }
  };

  measure();
  const state = { g: animate ? 0 : 1 };
  draw(state.g);
  if (animate) gsap.to(state, { g: 1, duration: 2.2, ease: 'power2.out', delay: .5, onUpdate: () => draw(state.g) });

  let lastW = W;
  addEventListener('resize', () => {
    if (canvas.clientWidth === lastW) return; // la barre d'adresse mobile ne compte pas
    lastW = canvas.clientWidth; measure(); draw(state.g);
  });
}
