// Refonte : mouvement du site avec GSAP + ScrollTrigger + SplitText, défilement doux avec Lenis.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'expo.out';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* Navigation : fond noir dès qu'on quitte le haut, masquée en descendant, revient en remontant */
const nav = $('[data-nav]');
let lastY = 0;
const onNavScroll = (y) => {
  nav.classList.toggle('is-solid', y > 40);
  nav.classList.toggle('is-hidden', y > 400 && y > lastY && !nav.contains(document.activeElement));
  lastY = y;
};

/* Calendrier Cal.com chargé seulement à l'approche du pied de page */
const calBox = $('#cal-zedzed');
const loadCal = () => {
  (function (C, A, L) { const p = (a, ar) => a.q.push(ar); const d = C.document; C.Cal = C.Cal || function () { const cal = C.Cal; const ar = arguments; if (!cal.loaded) { cal.ns = {}; cal.q = cal.q || []; d.head.appendChild(d.createElement('script')).src = A; cal.loaded = true; } if (ar[0] === L) { const api = function () { p(api, arguments); }; const ns = ar[1]; api.q = api.q || []; if (typeof ns === 'string') { cal.ns[ns] = cal.ns[ns] || api; p(cal.ns[ns], ar); p(cal, ['initNamespace', ns]); } else p(cal, ar); return; } p(cal, ar); }; })(window, 'https://app.cal.com/embed/embed.js', 'init');
  Cal('init', 'zedzed', { origin: 'https://cal.com' });
  new MutationObserver((m, o) => { if (calBox.querySelector('iframe')) { calBox.classList.add('live'); o.disconnect(); } }).observe(calBox, { childList: true, subtree: true });
  Cal.ns.zedzed('inline', { elementOrSelector: '#cal-zedzed', calLink: calBox.dataset.cal, layout: 'month_view', config: { theme: 'light' } });
  Cal.ns.zedzed('ui', { theme: 'light', layout: 'month_view', hideEventTypeDetails: true,
    cssVarsPerTheme: { light: { 'cal-brand': '#1b1b1b', 'cal-brand-emphasis': '#2836D9', 'cal-brand-text': '#f5f5f5', 'cal-bg': '#f5f5f5', 'cal-bg-muted': '#ffffff', 'cal-text': '#1b1b1b', 'cal-text-subtle': '#555555' } } });
};
if (calBox) {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); loadCal(); } }, { rootMargin: '800px 0px' });
  io.observe(calBox);
}

addEventListener('scroll', () => onNavScroll(scrollY), { passive: true });
onNavScroll(scrollY);

if (!reduce) {
  /* Défilement doux, synchronisé avec ScrollTrigger */
  const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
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
    /* 1. Hero : les mots montent depuis leur ligne, l'image se pose, puis tout s'éloigne au défilement */
    const splits = $$('[data-split]').map((el) => SplitText.create(el, { type: 'chars,words', wordsClass: 'w', mask: 'chars' }));
    const intro = gsap.timeline({ defaults: { ease: EASE } });
    intro
      .from('[data-hero-img]', { scale: 1.25, duration: 2.4, ease: 'power3.out' }, 0)
      .from('[data-hero-k]', { y: 16, autoAlpha: 0, duration: 1 }, .2)
      .from(splits[0].chars, { yPercent: 110, duration: 1.3, stagger: .035 }, .25)
      .from(splits[1].chars, { yPercent: 110, duration: 1.3, stagger: .035 }, .45)
      .from('[data-hero-duo]', { y: 24, autoAlpha: 0, duration: 1.1 }, .9)
      .from('[data-hero-foot]', { y: 24, autoAlpha: 0, duration: 1.1 }, 1.05);

    gsap.to('[data-hero-img]', { yPercent: 18, scale: 1.08, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.a-hero-in', { yPercent: -12, autoAlpha: .2, ease: 'none', scrollTrigger: { trigger: '[data-hero]', start: 'center center', end: 'bottom top', scrub: true } });

    /* 2. Manifeste : les mots s'allument un à un au fil du défilement */
    const words = SplitText.create('[data-words]', { type: 'words', wordsClass: 'w' });
    gsap.to(words.words, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: '[data-words]', start: 'top 80%', end: 'bottom 45%', scrub: true } });

    /* 3. Projets : la rangée défile à l'horizontale pendant que la section reste épinglée (ordinateur) */
    const mm = gsap.matchMedia();
    mm.add('(min-width: 821px)', () => {
      const track = $('[data-track]');
      const dist = () => track.scrollWidth - innerWidth;
      const slide = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '[data-work]', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: .6, invalidateOnRefresh: true } });
      $$('[data-par]').forEach((img) => gsap.fromTo(img, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: img.closest('.a-proj'), containerAnimation: slide, start: 'left right', end: 'right left', scrub: true } }));
    });
    mm.add('(max-width: 820px)', () => {
      $$('.a-proj').forEach((p) => gsap.from(p, { y: 48, autoAlpha: 0, duration: 1, ease: EASE, scrollTrigger: { trigger: p, start: 'top 88%' } }));
    });

    /* 4. Affiche : le texte géant traverse l'écran, le ciel recule */
    gsap.fromTo('[data-poster-t]', { xPercent: 30 }, { xPercent: -55, ease: 'none', scrollTrigger: { trigger: '[data-poster]', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('[data-poster-img]', { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '[data-poster]', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* 5. Cartes, articles, questions : montée douce en cascade */
    ScrollTrigger.batch('[data-rise]', { start: 'top 88%', once: true, onEnter: (els) => gsap.from(els, { y: 40, autoAlpha: 0, duration: 1, stagger: .08, ease: EASE }) });

    /* 6. Méthode : la jauge suit la lecture, l'étape lue s'allume */
    gsap.to('[data-meter]', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.a-steps', start: 'top 60%', end: 'bottom 60%', scrub: true } });
    $$('[data-step]').forEach((s) => gsap.fromTo(s, { opacity: .25 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: s, start: 'top 75%', end: 'top 45%', scrub: true } }));

    /* 7. Grand mot du pied de page */
    gsap.from('[data-foot-word]', { yPercent: 40, ease: 'none', scrollTrigger: { trigger: '[data-foot-word]', start: 'top bottom', end: 'bottom bottom', scrub: true } });

    ScrollTrigger.refresh();
  });
}
