// Haut de page « site vitrine » : l'abeille pixel se transforme en site.
// Le HTML porte l'état final ; les pixels du cadre qui viennent de l'abeille
// portent leur décalage (data-bx / data-by) en unités de grille.
const INK = '#1b1b1b';

export function initPixelHero(gsap, root) {
  const all = [...root.querySelectorAll('rect')];
  const beeCells = all.filter((r) => r.dataset.bx !== undefined);
  const rest = all.filter((r) => r.dataset.bx === undefined);
  const group = (g) => rest.filter((r) => r.dataset.g === g);
  const finalFill = new Map(all.map((r) => [r, r.getAttribute('fill')]));

  gsap.set(beeCells, { x: (i, r) => +r.dataset.bx, y: (i, r) => +r.dataset.by, fill: INK, autoAlpha: 0, scale: .4, transformOrigin: '50% 50%' });
  gsap.set(rest, { autoAlpha: 0, scale: .4, transformOrigin: '50% 50%' });

  const tl = gsap.timeline({ delay: .7 });
  // 1. L'abeille apparaît pixel par pixel
  tl.to(beeCells, { autoAlpha: 1, scale: 1, duration: .5, ease: 'back.out(2)', stagger: { amount: .5, from: 'random' } })
    .addLabel('bee', '+=.55')
    // 2. Ses pixels s'envolent pour dessiner le cadre de la fenêtre
    .to(beeCells, { x: 0, y: 0, fill: (i, r) => finalFill.get(r), duration: 1.1, ease: 'expo.inOut', stagger: { amount: .35, from: 'center' } }, 'bee')
    // 3. Le reste du site se remplit, de haut en bas
    .to(group('frame'), { autoAlpha: 1, scale: 1, duration: .35, ease: 'power3.out', stagger: { amount: .3, from: 'random' } }, 'bee+=.95');
  [['nav', .15], ['title', .3], ['text', .25], ['btn', .2]].forEach(([g, amount], k) => {
    tl.to(group(g), { autoAlpha: 1, scale: 1, duration: .4, ease: 'back.out(2)', stagger: { amount } }, `bee+=${1.15 + k * .16}`);
  });
  tl.to([...group('img'), ...group('lake')], { autoAlpha: 1, scale: 1, duration: .45, ease: 'power3.out', stagger: { grid: [10, 7], amount: .7, from: 'end' } }, 'bee+=1.3');

  // 4. Le site vit : le lac scintille, le bouton s'allume de temps en temps
  const lake = group('lake');
  let lit = false;
  tl.add(() => {
    if (lit) return;
    lit = true;
    lake.filter((r, i) => i % 2).forEach((r) => gsap.fromTo(r, { attr: { 'fill-opacity': 1 } }, { attr: { 'fill-opacity': .72 }, duration: gsap.utils.random(1, 2), repeat: -1, yoyo: true, ease: 'sine.inOut', delay: gsap.utils.random(0, 1.2) }));
  });
  const btn = group('btn');
  gsap.timeline({ repeat: -1, repeatDelay: 3.2, delay: 5 })
    .to(btn, { fill: '#6a74e6', duration: .25, stagger: .03 })
    .to(btn, { fill: '#2836D9', duration: .45, stagger: .03 });

  // Survol : le site redevient abeille, puis se reconstruit
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let busy = false;
    root.addEventListener('mouseenter', () => {
      if (busy || tl.isActive()) return;
      busy = true;
      tl.timeScale(1.6).tweenTo('bee', { onComplete: () => { tl.timeScale(1).play(); busy = false; } });
    });
  }
  return tl;
}
