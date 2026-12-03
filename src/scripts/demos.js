// Démos des cartes « Ce que vous obtenez » (pages services), en timelines GSAP.
// Le HTML et le CSS montrent l'état final : sans JavaScript ou sans animation, tout est lisible.
// Ici, on pose l'état de départ puis on joue l'histoire une fois, quand la carte arrive à l'écran.
const E = 'expo.out', S = 'power3.inOut';

const type = (gsap, el, from, to, dur) => {
  const o = { n: 0 };
  return gsap.to(o, { n: 1, duration: dur, ease: 'none', onUpdate() {
    const t = o.n;
    if (t < .5) el.textContent = from.slice(0, Math.round(from.length * (1 - t * 2)));
    else el.textContent = to.slice(0, Math.round(to.length * (t - .5) * 2));
  } });
};
const typeIn = (gsap, el, text, dur) => {
  const o = { n: 0 };
  return gsap.to(o, { n: text.length, duration: dur, ease: 'none', onUpdate() { el.textContent = text.slice(0, Math.round(o.n)); } });
};

const DEMOS = {
  review(gsap, root) {
    const $ = (s) => root.querySelector(s);
    const btn = $('[data-r-btn]'), ring = $('[data-r-ring]'), b1 = $('[data-r-b1]'), b2 = $('[data-r-b2]'), ok = $('[data-r-ok]'), cur = $('.dm-cursor');
    const rb = root.getBoundingClientRect(), bb = btn.getBoundingClientRect();
    const tx = bb.left - rb.left + bb.width * .6, ty = bb.top - rb.top + bb.height * .55;
    gsap.set(btn, { backgroundColor: 'rgba(255,255,255,.14)', color: '#fff' });
    gsap.set(ring, { autoAlpha: 0, scale: 1.08 });
    gsap.set([b1, b2, ok], { autoAlpha: 0, y: 10, scale: .96 });
    gsap.set(cur, { autoAlpha: 0, x: rb.width * .92, y: rb.height * .95 });
    return gsap.timeline({ paused: true, defaults: { ease: E } })
      .to(cur, { autoAlpha: 1, duration: .3 })
      .to(cur, { x: tx, y: ty, duration: 1.1, ease: S }, '<')
      .to(cur, { scale: .82, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1 })
      .to(ring, { autoAlpha: 1, scale: 1, duration: .6 }, '<')
      .to(b1, { autoAlpha: 1, y: 0, scale: 1, duration: .7 }, '+=.1')
      .to(cur, { autoAlpha: 0, duration: .4 }, '<')
      .to(b2, { autoAlpha: 1, y: 0, scale: 1, duration: .7 }, '+=.5')
      .to(btn, { backgroundColor: '#2836D9', duration: .6, ease: 'power2.inOut' }, '<.15')
      .to(ring, { autoAlpha: 0, duration: .4 }, '+=.3')
      .to(ok, { autoAlpha: 1, y: 0, scale: 1, duration: .8 }, '<.1');
  },

  brand(gsap, root) {
    const $ = (s) => root.querySelector(s);
    const title = $('[data-b-title]'), bbtn = $('[data-b-btn]'), sel = $('[data-b-sel]');
    const tiles = [...root.querySelectorAll('.dm-f')], sws = [...root.querySelectorAll('.dm-sw i')], pick = $('[data-pick]');
    const pos = (i) => ({ x: tiles[i].offsetLeft, width: tiles[i].offsetWidth });
    gsap.set(title, { fontFamily: 'system-ui, sans-serif' });
    gsap.set(bbtn, { backgroundColor: 'rgba(255,255,255,.14)' });
    gsap.set(sel, { autoAlpha: 0, ...pos(0) });
    gsap.set(tiles, { autoAlpha: 0, y: 12 });
    gsap.set(sws, { scale: 0 });
    gsap.set(pick, { '--ring': 0 });
    const tl = gsap.timeline({ paused: true, defaults: { ease: E }, onStart: () => { title.style.fontFamily = 'system-ui, sans-serif'; } })
      .to(tiles, { autoAlpha: 1, y: 0, duration: .7, stagger: .08 })
      .to(sel, { autoAlpha: 1, duration: .3 }, '-=.2');
    [0, 2, 1].forEach((i, k) => {
      tl.to(sel, { ...pos(i), duration: .7, ease: S }, k ? '+=.35' : '<')
        .add(() => { title.style.fontFamily = tiles[i].dataset.font; }, '-=.25')
        .fromTo(title, { autoAlpha: .3, y: 4 }, { autoAlpha: 1, y: 0, duration: .45, immediateRender: false }, '<');
    });
    tl.to(sws, { scale: 1, duration: .6, stagger: .06, ease: 'back.out(2)' }, '+=.2')
      .to(pick, { '--ring': 1, duration: .4 }, '+=.2')
      .to(bbtn, { backgroundColor: '#c2532d', duration: .6, ease: 'power2.inOut' }, '<');
    return tl;
  },

  search(gsap, root) {
    const $ = (s) => root.querySelector(s);
    const q = $('[data-s-q]'), you = $('[data-s-you]'), others = [...root.querySelectorAll('[data-s-other]')];
    const rows = [you, ...others], list = $('[data-s-list]');
    const step = () => you.offsetHeight + (parseFloat(getComputedStyle(list).rowGap) || 8);
    const text = q.textContent;
    // les chiffres (et non la pastille) changent : un span dans chaque pastille
    const digits = rows.map((r) => r.querySelector('em span'));
    const start = ['3', '1', '2'], end = ['1', '2', '3'];
    // état de départ, remis à chaque lecture (les textes changés pendant l'histoire ne se rembobinent pas seuls)
    const reset = () => {
      q.textContent = '';
      digits.forEach((d, i) => { d.textContent = start[i]; gsap.set(d, { yPercent: 0, autoAlpha: 1 }); });
      gsap.set(rows, { autoAlpha: 0 });
      gsap.set(you, { y: step() * 2, backgroundColor: '#141416', borderColor: '#2a2a2e' });
      gsap.set(others, { y: -step() });
    };
    reset();
    const swap = (el, v) => gsap.timeline()
      .to(el, { yPercent: -110, autoAlpha: 0, duration: .2, ease: 'power2.in' })
      .add(() => { el.textContent = v; })
      .fromTo(el, { yPercent: 110 }, { yPercent: 0, autoAlpha: 1, duration: .35, ease: E });
    return gsap.timeline({ paused: true, defaults: { ease: E }, onStart: reset })
      .add(typeIn(gsap, q, text, 1.1))
      .to([others[0], others[1], you], { autoAlpha: 1, duration: .5, stagger: .1 }, '+=.15')
      .addLabel('climb', '+=.5')
      .to(you, { y: 0, duration: 1.1, ease: S }, 'climb')
      .to(others, { y: 0, duration: 1.1, ease: S }, 'climb')
      .to(you, { backgroundColor: '#151c5c', borderColor: '#6a74e6', duration: .6 }, 'climb')
      .add(swap(digits[0], end[0]), 'climb+=.45').add(swap(digits[1], end[1]), 'climb+=.45').add(swap(digits[2], end[2]), 'climb+=.45');
  },

  edit(gsap, root) {
    const $ = (s) => root.querySelector(s);
    const txt = $('[data-e-text]'), selbg = $('[data-e-sel]'), pub = $('[data-e-pub]'), label = $('[data-e-publabel]'), live = $('[data-e-live]');
    const to = txt.textContent, from = 'Lun–Ven · 8h–18h';
    const reset = () => {
      txt.textContent = from; live.textContent = from; label.textContent = 'Publier';
      gsap.set(selbg, { scaleX: 0, autoAlpha: 1 });
      gsap.set(pub, { backgroundColor: 'rgba(255,255,255,0)', borderColor: 'rgba(255,255,255,.4)' });
    };
    reset();
    return gsap.timeline({ paused: true, defaults: { ease: E }, onStart: reset })
      .to(selbg, { scaleX: 1, duration: .6, ease: S }, '+=.3')
      .to(selbg, { autoAlpha: 0, duration: .15 }, '+=.3')
      .add(type(gsap, txt, from, to, 1.6), '<')
      .to(pub, { scale: .94, duration: .12, ease: 'power2.out', yoyo: true, repeat: 1 }, '+=.3')
      .to(pub, { backgroundColor: '#2836D9', borderColor: '#2836D9', duration: .4 }, '<.1')
      .add(() => { label.textContent = 'Publié'; }, '<')
      .to(live, { autoAlpha: 0, duration: .25, ease: 'power2.in' }, '+=.15')
      .add(() => { live.textContent = to; })
      .to(live, { autoAlpha: 1, duration: .5 });
  },
};

// Construit la timeline d'une démo à la demande (ses mesures dépendent de sa taille à l'écran).
export const buildDemo = (gsap, root) => (DEMOS[root.dataset.demo] ? DEMOS[root.dataset.demo](gsap, root) : null);

// Démos isolées : jouées une fois quand elles arrivent à l'écran.
export function initDemos(gsap, ScrollTrigger, scope = document) {
  scope.querySelectorAll('[data-demo]').forEach((root) => {
    if (root._tl) return;
    ScrollTrigger.create({ trigger: root, start: 'top 72%', once: true, onEnter: () => { root._tl = root._tl || buildDemo(gsap, root); root._tl?.play(); } });
  });
}

// Étapes à droite, bloc fixe à gauche (ordinateur) : le bloc affiche la démo de l'étape lue et la (re)joue.
export function initFeature(gsap, ScrollTrigger) {
  const feat = document.querySelector('[data-feat]');
  if (!feat) return;
  const box = feat.querySelector('[data-feat-box]');
  const steps = [...feat.querySelectorAll('[data-feat-step]')];
  const demos = steps.map((s) => s.querySelector('[data-demo]'));
  const mm = gsap.matchMedia();
  mm.add('(min-width: 821px)', () => {
    demos.forEach((d) => { box.appendChild(d); d._tl?.kill(); d._tl = null; });
    gsap.set(demos, { autoAlpha: 0 });
    let cur = -1;
    const show = (i) => {
      if (i === cur) return;
      const prev = demos[cur];
      cur = i;
      steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
      // Défilement rapide : une démo peut encore être en train d'apparaître quand on la quitte.
      // On coupe toute animation d'entrée/sortie en cours, et toutes les autres démos sont cachées.
      demos.forEach((o, k) => { if (k !== i && o !== prev) { gsap.killTweensOf(o); o._tl?.pause(); gsap.set(o, { autoAlpha: 0 }); } });
      if (prev) { prev._tl?.pause(); gsap.killTweensOf(prev); gsap.to(prev, { autoAlpha: 0, y: -12, duration: .35, ease: 'power2.in' }); }
      const d = demos[i];
      d._tl = d._tl || buildDemo(gsap, d);
      gsap.killTweensOf(d);
      gsap.fromTo(d, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .6, ease: 'expo.out', delay: prev ? .2 : 0 });
      d._tl?.restart(true);
    };
    const triggers = steps.map((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: (st) => st.isActive && show(i) }));
    show(0);
    return () => {
      triggers.forEach((t) => t.kill());
      demos.forEach((d, i) => { d._tl?.kill(); d._tl = null; gsap.set(d, { clearProps: 'all' }); steps[i].querySelector('.s-step-v').appendChild(d); });
      steps.forEach((s) => s.classList.remove('is-on'));
    };
  });
  mm.add('(max-width: 820px)', () => { initDemos(gsap, ScrollTrigger, feat); });
}
