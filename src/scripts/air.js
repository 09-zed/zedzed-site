// Refonte : mouvement du site avec GSAP + ScrollTrigger + SplitText, défilement doux avec Lenis.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { initBeeTirage } from './beeTirage.js';
import { initDemos, initFeature } from './demos.js';

gsap.registerPlugin(ScrollTrigger, SplitText);
// Sur iPhone, la barre d'adresse qui se replie change la hauteur de l'écran : on ne recalcule pas tout pour ça.
ScrollTrigger.config({ ignoreMobileResize: true });

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'expo.out';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];


/* Navigation : verre dès qu'on quitte le haut, masquée en descendant, revient en remontant */
const nav = $('[data-nav]');
let lastY = 0;
const hero = $('[data-hero]');
const themed = $$('[data-theme]');
const onNavScroll = (y) => {
  nav.classList.toggle('is-solid', y > 40);
  // la barre prend la couleur de la section qui passe dessous
  const under = themed.find((el) => { const r = el.getBoundingClientRect(); return r.top <= 36 && r.bottom > 36; });
  nav.classList.toggle('on-light', !under || under.dataset.theme === 'light');
  lastY = y;
};

/* Réservation : la fenêtre Cal.com s'ouvre par-dessus la page. Sans JavaScript, le lien mène à la page Cal.com. */
let calReady = false;
const loadCal = () => {
  if (calReady) return; calReady = true;
  (function (C, A, L) { const p = (a, ar) => a.q.push(ar); const d = C.document; C.Cal = C.Cal || function () { const cal = C.Cal; const ar = arguments; if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement('script')).src = A; cal.loaded = true; } if (ar[0] === L) { const api = function () { p(api, arguments); }; const ns = ar[1]; api.q = api.q || []; if (typeof ns === 'string') { cal.ns[ns] = cal.ns[ns] || api; p(cal.ns[ns], ar); p(cal, ['initNamespace', ns]); } else p(cal, ar); return; } p(cal, ar); }; })(window, 'https://app.cal.com/embed/embed.js', 'init');
  Cal('init', 'zedzed', { origin: 'https://cal.com' });
  Cal.ns.zedzed('ui', { theme: 'light', layout: 'month_view', hideEventTypeDetails: true,
    cssVarsPerTheme: { light: { 'cal-brand': '#1b1b1b', 'cal-brand-emphasis': '#2836D9', 'cal-brand-text': '#f5f5f5', 'cal-bg': '#f5f5f5', 'cal-bg-muted': '#ffffff', 'cal-text': '#1b1b1b', 'cal-text-subtle': '#5f5f5f' } } });
};
$$('[data-book]').forEach((a) => {
  a.addEventListener('pointerenter', loadCal, { once: true });
  a.addEventListener('focus', loadCal, { once: true });
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); loadCal();
    Cal.ns.zedzed('modal', { calLink: new URL(a.href).pathname.slice(1), config: { layout: 'month_view', theme: 'light' } });
  });
});

/* Pied de page : l'abeille en verre (Three.js), chargée seulement à l'approche du bas de page */
const beeHost = $('[data-bee3d]');
if (beeHost) {
  const io3d = new IntersectionObserver(async (es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io3d.disconnect();
    try {
      const img = new Image(); img.src = '/img/footer-lac.webp'; await img.decode();
      const { initBee3D } = await import('./bee3d.js');
      beeHost._bee = initBee3D({ host: beeHost, image: img, reduce });
    } catch (err) { /* sans WebGL, l'image seule reste affichée */ }
  }, { rootMargin: '1200px 0px' });
  io3d.observe(beeHost);
}

/* Hero : la grande abeille tramée s'imprime, puis rejoint le logo au centre de la barre quand on défile */
const beeSpot = $('[data-bee-spot]'), beeFly = $('[data-bee-fly]'), navLogo = $('[data-nav-logo]');
if (beeSpot && beeFly && navLogo && !reduce) {
  beeFly.classList.add('is-printing');
  navLogo.style.opacity = '0';
  document.body.appendChild(beeFly);
  beeFly.classList.add('is-fixed');
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;
  const introEl = $('[data-intro]'), pinEl = $('.a-intro-pin'), hint = $('[data-intro-hint]');
  // Mesures prises une fois (et à chaque vrai changement de largeur), jamais pendant le défilement :
  // la hauteur de l'épinglage est en « svh », stable même quand la barre d'adresse de l'iPhone se replie.
  const M = { run: 1, ax: 0, ay: 0, aw: 1, bx: 0, by: 0, bw: 1, lastW: 0 };
  const measure = () => {
    M.lastW = innerWidth;
    M.run = Math.max(1, (introEl ? introEl.offsetHeight : 0) - (pinEl ? pinEl.offsetHeight : innerHeight));
    const pr = pinEl.getBoundingClientRect();
    M.ax = pr.left + beeSpot.offsetLeft; M.ay = beeSpot.offsetTop; M.aw = beeSpot.offsetWidth; // repère : le haut de l'écran pendant l'intro
    const b = navLogo.querySelector('svg').getBoundingClientRect();
    M.bx = b.left; M.by = b.top; M.bw = b.width;
    beeFly.style.width = beeFly.style.height = `${M.aw}px`;
  };
  const progress = () => Math.min(1, Math.max(0, scrollY / M.run));
  let queued = false;
  const place = () => {
    queued = false;
    const p = progress(), e = ease(p);
    const size = lerp(M.aw, M.bw, e);
    // l'abeille ne remonte jamais au-dessus de la barre : elle s'y accroche et rétrécit jusqu'à devenir le logo
    const top = Math.max(M.ay, M.by);
    beeFly.style.transform = `translate3d(${lerp(M.ax, M.bx, e).toFixed(1)}px, ${lerp(top, M.by, e).toFixed(1)}px, 0) scale(${(size / M.aw).toFixed(4)})`;
    const swap = Math.min(1, Math.max(0, (p - .82) / .18));
    beeFly.style.opacity = String(1 - swap);
    beeFly.style.visibility = swap >= 1 ? 'hidden' : 'visible';
    navLogo.style.opacity = String(swap);
    if (hint) hint.style.opacity = String(Math.max(0, 1 - p * 5));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { if (innerWidth !== M.lastW) { measure(); ask(); } });
  measure(); place();
  document.fonts?.ready.then(() => { measure(); place(); });

  // Le volume : l'abeille tramée pivote doucement et suit la souris, puis se remet de face en rejoignant la barre
  const tir = initBeeTirage(beeFly);
  if (tir) {
    const m = { x: 0, y: 0, tx: 0, ty: 0 };
    addEventListener('pointermove', (ev) => { m.tx = ev.clientX / innerWidth - .5; m.ty = ev.clientY / innerHeight - .5; }, { passive: true });
    const t0 = performance.now();
    const spin = (now) => {
      const p = progress();
      if (p < 1 && !document.hidden) {
        // au repos : un léger balancement qui suit la souris ; au défilement : un tour complet, pour arriver de face
        const t = (now - t0) / 1000, e = ease(p), k = 1 - e;
        m.x += (m.tx - m.x) * .06; m.y += (m.ty - m.y) * .06;
        tir.draw(Math.PI * 2 * e + (.45 * Math.sin(t * .55) + m.x * .6) * k, (-.18 + .08 * Math.sin(t * .4) + m.y * .3) * k);
      }
      requestAnimationFrame(spin);
    };
    requestAnimationFrame(spin);
  }
}

/* Menu mobile : s'ouvre en plein écran, se ferme au clic sur un lien, sur la croix ou avec Échap */
const burger = $('[data-burger]'), menu = $('[data-menu]');
if (burger && menu) {
  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
    document.documentElement.classList.toggle('menu-open', open);
    if (open) {
      menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open'));
      window.zzLenis?.stop(); document.documentElement.style.overflow = 'hidden';
      menu.querySelector('a')?.focus({ preventScroll: true });
    } else {
      menu.classList.remove('is-open'); setTimeout(() => { if (burger.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, 300);
      window.zzLenis?.start(); document.documentElement.style.overflow = '';
    }
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); } });
  matchMedia('(min-width: 821px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
}

/* Bento et projets : le halo suit le curseur dans chaque carte */
$$('.b-card, .a-proj').forEach((c) => c.addEventListener('pointermove', (e) => {
  const r = c.getBoundingClientRect();
  c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true }));

addEventListener('scroll', () => onNavScroll(scrollY), { passive: true });
onNavScroll(scrollY);

if (!reduce) {
  /* Défilement doux, synchronisé avec ScrollTrigger */
  const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
  window.zzLenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    lenis.scrollTo(target, { offset: 0, duration: 1.4 });
  }));

  document.fonts.ready.then(() => {
    /* 1. Hero : après l'intro de l'abeille, les mots montent depuis leur ligne et les projets s'ouvrent en éventail */
    const splits = $$('[data-split]').map((el) => SplitText.create(el, { type: 'words', wordsClass: 'w', mask: 'words' }));
    const fan = $$('.a-fan-c');
    if ($('[data-intro]')) {
      // Accueil : le titre et l'éventail arrivent quand l'abeille a rejoint la barre
      const reveal = gsap.timeline({ defaults: { ease: EASE }, scrollTrigger: { trigger: '[data-hero-in]', start: 'top 82%', once: true } });
      reveal
        .from(splits[0].words, { yPercent: 110, duration: 1.1, stagger: .07 }, 0)
        .from(splits[1].words, { yPercent: 110, duration: 1.1, stagger: .07 }, .2)
        .from(fan, { y: 220, autoAlpha: 0, duration: 1.4, stagger: .1, ease: 'expo.out' }, .35);
      // Puis l'éventail s'ouvre et remonte au fil du défilement
      const fanST = { trigger: '[data-fan]', start: 'top 60%', end: 'bottom top', scrub: true };
      gsap.to(fan[0], { rotate: -16, xPercent: -150, yPercent: -18, ease: 'none', scrollTrigger: fanST });
      gsap.to(fan[2], { rotate: 16, xPercent: 50, yPercent: -18, ease: 'none', scrollTrigger: fanST });
      gsap.to(fan[1], { yPercent: -40, scale: 1.08, ease: 'none', scrollTrigger: fanST });
    } else if (splits.length) {
      // Autres pages : le titre monte dès le chargement, puis le reste du haut de page
      const tl = gsap.timeline({ defaults: { ease: EASE } });
      splits.forEach((sp, k) => tl.from(sp.words, { yPercent: 110, duration: 1.1, stagger: .06 }, .1 + k * .18));
      tl.from('[data-hero-up]', { y: 24, autoAlpha: 0, duration: 1, stagger: .08 }, .5);
      // L'écran d'administration monte depuis le bas
      if ($('[data-app]')) tl.from('[data-win]', { y: 80, autoAlpha: 0, duration: 1.4 }, .7);
    }
    // Services : les cartes s'empilent, celle du dessous recule ; chaque carte joue sa petite démo à son arrivée
    const cards = $$('[data-stack] .s-card');
    cards.forEach((card, k) => {
      const next = cards[k + 1];
      // la carte recule et s'assombrit sans devenir transparente (sinon on voit celle d'en dessous à travers)
      if (next) gsap.to(card, { scale: .94, filter: 'brightness(.45)', ease: 'none', scrollTrigger: { trigger: next, start: 'top 55%', end: () => `top ${96 + (k + 1) * 18}px`, scrub: true } });
    });
    initFeature(gsap, ScrollTrigger);
    $$('[data-story]').forEach((el) => {
      el.classList.add('is-armed');
      ScrollTrigger.create({ trigger: el, start: 'top 65%', once: true, onEnter: () => setTimeout(() => el.classList.add('is-run'), 200) });
    });

    // Maquette du haut de page des services : elle se compose une fois chargée
    $$('[data-mock-run]').forEach((m) => { m.classList.add('is-armed'); setTimeout(() => m.classList.add('is-run'), 700); });

    /* 2. Manifeste : les mots s'allument un à un au fil du défilement */
    if ($('[data-words]')) gsap.to(SplitText.create('[data-words]', { type: 'words', wordsClass: 'w' }).words, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '[data-words]', start: 'top 80%', end: 'bottom 45%', scrub: true } });

    /* 3. Projets : la rangée défile à l'horizontale pendant que la section reste épinglée (ordinateur) */
    const mm = gsap.matchMedia();
    if ($('[data-track]')) mm.add('(min-width: 821px)', () => {
      const track = $('[data-track]');
      const dist = () => track.scrollWidth - innerWidth;
      const slide = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '[data-work]', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true } });
      $$('[data-par]').forEach((img) => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.a-proj'), containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } }));
    });
    mm.add('(max-width: 820px)', () => {
      $$('.a-proj:not(.a-cor-card)').forEach((p) => gsap.from(p, { y: 48, autoAlpha: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: p, start: 'top 88%' } }));
    });

    /* 3 bis. Projets en couloir (accueil) : on avance entre deux murs où les projets sont accrochés */
    const cor = $('[data-corridor]');
    if (cor) {
      cor.classList.remove('is-flat');
      const pin = $('[data-cor-pin]', cor), world = $('[data-cor-world]', cor), head = $('[data-cor-head]', cor);
      const cards = $$('[data-cor-card]', cor), lines = $$('[data-cor-line]', cor), N = cards.length;
      const cap = $('[data-cor-cap]', cor), capA = $('[data-cor-cap-a]', cor), capN = $('[data-cor-cap-n]', cor), capT = $('[data-cor-cap-t]', cor);
      const clamp = (v) => Math.min(1, Math.max(0, v));
      const G = {};
      const layout = () => {
        const vw = innerWidth, vh = innerHeight, small = vw < 821;
        G.P = small ? 520 : 820;                                // perspective
        G.h = small ? vh * .3 : Math.min(vh * .46, vw * .3);    // hauteur d'une carte
        G.w = G.h * 1.5;                                        // largeur (elle part dans la profondeur)
        G.x = small ? vw * .44 : Math.min(vw * .36, 620);       // distance du centre aux murs
        G.a = small ? 58 : 74;                                  // les projets sont tournés vers nous, moins de biais sur téléphone
        G.S = G.w * .8;                                         // écart entre deux projets
        G.z0 = G.P * .9;                                        // le premier projet commence un peu devant nous
        G.end = G.z0 + (N - 1) * G.S + G.w * 1.1;               // trajet total de la caméra
        pin.style.setProperty('--cor-p', `${G.P}px`); pin.style.setProperty('--cor-w', `${G.w}px`);
        cards.forEach((c, i) => {
          const left = i % 2 === 0, z = -(G.z0 + i * G.S + G.w / 2);
          c._z = z;
          c.style.transform = `translate3d(${left ? -G.x : G.x}px, 0, ${z}px) rotateY(${left ? G.a : -G.a}deg) translate(-50%, -50%)`;
        });
        // les arêtes du couloir : fixes, elles partent de juste devant nous vers le fond
        const len = G.P * 5, ly = G.h * .8;
        lines.forEach((l) => {
          const [side, pos] = l.dataset.corLine.split('-'), left = side === 'l';
          l.style.width = `${len}px`;
          l.style.transform = `translate3d(${left ? -G.x * 1.15 : G.x * 1.15}px, ${pos === 't' ? -ly : ly}px, -40px) rotateY(${left ? 90 : -90}deg)`;
          l.style.transformOrigin = left ? '0 0' : '100% 0';
          if (!left) l.style.left = `${-len}px`;
        });
      };
      let active = -1;
      const render = (p) => {
        const cam = p * G.end;
        world.style.transform = `translate3d(0, 0, ${cam.toFixed(1)}px)`;
        let best = -1, bd = 1e9;
        cards.forEach((c, i) => {
          const z = c._z + cam; // position par rapport à nous (0 = à notre hauteur)
          const far = clamp((z + G.P * 4.2) / (G.P * 1.2)); // brouillard au fond
          const gone = z - G.w / 2 > G.P * .6;              // déjà derrière nous
          c.style.opacity = far.toFixed(3);
          c.style.visibility = gone || far <= 0 ? 'hidden' : 'visible';
          // le nom affiché est celui du projet le plus proche encore devant nous
          const dz = -(z - G.w * .25);
          if (!gone && far > .5 && dz > 0 && dz < bd) { bd = dz; best = i; }
        });
        if (best !== active) {
          active = best;
          cap.classList.toggle('is-on', best >= 0);
          if (best >= 0) { const c = cards[best]; capN.textContent = c.dataset.nom; capT.textContent = c.dataset.type; capA.href = c.dataset.href; }
        }
        head.style.opacity = String(clamp(1 - p * N * 1.6));
        head.style.transform = `translateY(${(-p * N * 60).toFixed(1)}px)`;
      };
      const st = { p: 0 };
      layout();
      gsap.to(st, { p: 1, ease: 'none', onUpdate: () => render(st.p), scrollTrigger: { trigger: cor, start: 'top top', end: () => '+=' + Math.round(innerHeight * N * 1.1), pin, scrub: .6, invalidateOnRefresh: true, onRefresh: () => { layout(); render(st.p); } } });
      render(0);
    }

    /* 4. Affiche : le texte géant traverse l'écran, le ciel s'éclaircit derrière */
    if ($('[data-poster]')) gsap.fromTo('[data-poster-t]', { xPercent: 30 }, { xPercent: -55, ease: 'none', scrollTrigger: { trigger: '[data-poster]', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* 5. Cartes, articles, questions : montée douce en cascade */
    ScrollTrigger.batch('[data-rise]', { start: 'top 88%', once: true, onEnter: (els) => gsap.from(els, { y: 40, autoAlpha: 0, duration: 1, stagger: .08, ease: EASE }) });

    /* 7. Pied de page : l'image et l'abeille restent fixes ; l'appel à l'action monte à son arrivée */
    if ($('[data-scene]')) {
      gsap.from('[data-foot-cta] > *', { y: 30, autoAlpha: 0, duration: 1, stagger: .1, ease: EASE, scrollTrigger: { trigger: '[data-foot-cta]', start: 'top 85%' } });
    }

    /* 6. Bento : chaque carte raconte son histoire une seule fois, à son arrivée à l'écran */
    const bento = $('[data-bento]');
    if (bento) {
      bento.classList.add('is-armed');
      $$('.b-card', bento).forEach((card) => {
        ScrollTrigger.create({ trigger: card, start: 'top 80%', once: true, onEnter: () => setTimeout(() => card.classList.add('is-run'), 250) });
      });
    }

    ScrollTrigger.refresh();
  });
}
