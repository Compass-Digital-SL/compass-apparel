// OFFCUT concept page: zine pages, ticker nav, contact sheet, hang tag form.
// The 3D zine (assets/js/zine3d.bundle.js) is loaded and started at the very end of this file.

const CONFIG = {
  brand: 'OFFCUT',
  whatsapp: '94763651998',
  whatsappDisplay: '+94 76 365 1998',
  email: 'info@compassdigital.space',
  phone: '+94 76 365 1998',
  address: 'Colombo, Sri Lanka',
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let zine = null;

/* ---------- contacts, only from CONFIG ---------- */
function fillContacts() {
  $$('[data-contact]').forEach((el) => {
    const kind = el.dataset.contact;
    if (kind === 'whatsapp') {
      if (CONFIG.whatsapp) { el.href = `https://wa.me/${CONFIG.whatsapp}`; el.textContent = `WhatsApp ${CONFIG.whatsappDisplay}`; el.target = '_blank'; el.rel = 'noopener'; }
      else { el.removeAttribute('href'); el.textContent = 'WhatsApp: to be added'; el.classList.add('is-missing'); }
    } else if (kind === 'email') {
      if (CONFIG.email) { el.href = `mailto:${CONFIG.email}`; el.textContent = CONFIG.email; }
      else { el.removeAttribute('href'); el.textContent = 'Email: to be added'; el.classList.add('is-missing'); }
    } else if (kind === 'address') {
      el.textContent = CONFIG.address || 'Address: to be added';
      if (!CONFIG.address) el.classList.add('is-missing');
    }
  });
}

/* ---------- bottom ticker: page numbers on a moving belt ---------- */
function setupTicker() {
  const nav = $('.ticker');
  const win = $('.ticker__window', nav);
  const track = $('.ticker__track', nav);
  const pauseBtn = $('.ticker__pause', nav);
  if (!reduceMotion) {
    const belt = document.createElement('div');
    belt.className = 'ticker__belt';
    const clone = track.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    $$('a', clone).forEach((a) => a.setAttribute('tabindex', '-1'));
    track.replaceWith(belt);
    belt.append(track, clone);
    nav.classList.add('is-belt');
  }
  pauseBtn.addEventListener('click', () => {
    const paused = nav.classList.toggle('is-paused');
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.setAttribute('aria-label', paused ? 'Play the page ticker' : 'Pause the page ticker');
  });
  if (reduceMotion) pauseBtn.hidden = true;

  const now = $('.ticker__p', nav);
  const pages = $$('[data-page]');
  let current = 0;
  const mark = (n) => {
    if (n === current) return;
    current = n;
    now.textContent = 'P.' + String(n).padStart(2, '0');
    $$('a[data-go]', nav).forEach((a) => {
      if (Number(a.dataset.go) === n) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
    if (reduceMotion) {
      const a = $(`.ticker__track a[data-go="${n}"]`, nav);
      if (a) win.scrollTo({ left: a.offsetLeft - 16, behavior: 'auto' });
    }
  };
  const pick = () => {
    const mid = innerHeight * 0.5;
    let best = 1;
    for (const el of pages) {
      const r = el.getBoundingClientRect();
      if (r.top <= mid) best = Number(el.dataset.page);
    }
    mark(best);
  };
  return pick;
}

/* ---------- story progress for the 3D zine ---------- */
function storyProgress() {
  const qs = $$('.story .q');
  const y = scrollY;
  let t = 0;
  for (let i = 0; i < qs.length; i++) {
    const top = qs[i].offsetTop + $('.story').offsetTop;
    const h = qs[i].offsetHeight;
    if (y >= top) t = i + Math.min(1, (y - top) / h);
  }
  return t;
}

/* ---------- fit chips and colour swatches talk to the tee ---------- */
const COLOURS = $$('.swatch').map((b) => ({ name: b.dataset.colour, hex: b.dataset.hex }));
function pressColour(name) {
  $$('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.colour === name)));
  const c = COLOURS.find((x) => x.name === name);
  if (c && zine) zine.setColour(c.hex);
  const radio = $(`#tagForm input[name="colour"][value="${name}"]`);
  if (radio) radio.checked = true;
}
function setupTeeControls() {
  $$('.chip[data-fit]').forEach((b) => b.addEventListener('click', () => {
    $$('.chip[data-fit]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (zine) zine.setFit(b.dataset.fit);
  }));
  $$('.swatch').forEach((b) => b.addEventListener('click', () => pressColour(b.dataset.colour)));
  $$('#tagForm input[name="colour"]').forEach((r) => r.addEventListener('change', () => {
    const c = COLOURS.find((x) => x.name === r.value);
    $$('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.colour === r.value)));
    if (c && zine) zine.setColour(c.hex);
  }));
}
let colourIndex = 1;
function nextColour() {
  colourIndex = (colourIndex + 1) % COLOURS.length;
  pressColour(COLOURS[colourIndex].name);
}

/* ---------- the rack: put an item on the tag ---------- */
function setupRack() {
  $$('[data-item]').forEach((b) => b.addEventListener('click', () => {
    const sel = $('#f-item');
    sel.value = b.dataset.item;
    $('#tagForm').classList.remove('is-back');
    $('#tag').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    setTimeout(() => sel.focus({ preventScroll: true }), reduceMotion ? 0 : 700);
  }));
}

/* ---------- back pages: contact sheet, loupe, viewer ---------- */
function setupSheet() {
  const loupe = $('.loupe');
  const viewer = $('.viewer');
  const vImg = $('img', viewer);
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  $$('.frame').forEach((f) => {
    const thumb = $('img', f);
    if (hover) {
      f.addEventListener('pointerenter', () => { loupe.style.backgroundImage = `url("${f.dataset.full}")`; loupe.classList.add('on'); });
      f.addEventListener('pointerleave', () => loupe.classList.remove('on'));
      f.addEventListener('pointermove', (e) => {
        const r = f.getBoundingClientRect();
        const zoom = 2.6;
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        loupe.style.left = e.clientX + 'px';
        loupe.style.top = e.clientY + 'px';
        loupe.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
        loupe.style.backgroundPosition = `${95 - px * r.width * zoom}px ${95 - py * r.height * zoom}px`;
      });
    }
    f.addEventListener('click', () => {
      f.classList.add('is-marked');
      vImg.src = f.dataset.full;
      vImg.alt = thumb.alt;
      loupe.classList.remove('on');
      if (viewer.showModal) viewer.showModal(); else window.open(f.dataset.full, '_blank', 'noopener');
    });
  });
  $('.viewer__close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
}

/* ---------- hang tag form ---------- */
function setupTag() {
  const form = $('#tagForm');
  const sent = $('.sent');
  const errFront = $('[data-err="front"]', form);
  const errBack = $('[data-err="back"]', form);
  // namedItem, because form.elements.item is the collection's own item() method
  const val = (n) => ((form.elements.namedItem(n) || {}).value || '').trim();

  const checkFront = () => {
    const missing = [];
    if (!val('item')) missing.push(['item', 'the item', '#f-item']);
    if (!val('size')) missing.push(['size', 'a size', 'input[name="size"]']);
    if (!val('colour')) missing.push(['colour', 'a colour', 'input[name="colour"]']);
    if (missing.length) {
      errFront.textContent = 'Please choose ' + missing.map((m) => m[1]).join(', ') + '.';
      $(missing[0][2], form).focus();
      return false;
    }
    errFront.textContent = '';
    return true;
  };
  const checkBack = () => {
    if (!val('name')) { errBack.textContent = 'Please add your name.'; $('#f-name').focus(); return false; }
    const digits = val('phone').replace(/\D/g, '');
    if (digits.length < 9) { errBack.textContent = 'Please add a phone or WhatsApp number we can reply to.'; $('#f-phone').focus(); return false; }
    errBack.textContent = '';
    return true;
  };
  const turn = (side) => {
    form.classList.toggle('is-back', side === 'back');
    setTimeout(() => {
      const first = side === 'back' ? $('#f-name') : $('#f-item');
      first.focus({ preventScroll: true });
    }, reduceMotion ? 0 : 450);
  };
  $$('[data-turn]', form).forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.turn === 'back' && !checkFront()) return;
    turn(b.dataset.turn);
  }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!checkFront()) { turn('front'); return; }
    if (!checkBack()) return;
    const lines = [
      `${CONFIG.brand} hang tag (concept request)`,
      `Item: ${val('item')}`,
      `Size: ${val('size')}`,
      `Colour: ${val('colour')}`,
      `How many: ${val('qty') || 'One'}`,
      `Name: ${val('name')}`,
      `Phone: ${val('phone')}`,
    ];
    if (val('area')) lines.push(`Area: ${val('area')}`);
    if (val('note')) lines.push(`Note: ${val('note')}`);
    lines.push('', 'Sent from the OFFCUT concept page by Compass Digital. A request only: nothing paid or confirmed.');
    const text = lines.join('\n');
    $('.sent__text', sent).textContent = text;
    const wa = $('[data-send="wa"]', sent);
    const mail = $('[data-send="mail"]', sent);
    if (CONFIG.whatsapp) wa.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`; else wa.hidden = true;
    if (CONFIG.email) mail.href = `mailto:${CONFIG.email}?subject=${encodeURIComponent('OFFCUT hang tag: ' + val('item'))}&body=${encodeURIComponent(text)}`; else mail.hidden = true;
    form.classList.add('is-spinning');
    setTimeout(() => {
      form.classList.remove('is-spinning');
      sent.hidden = false;
      $('.sent__title', sent).setAttribute('tabindex', '-1');
      $('.sent__title', sent).focus();
    }, reduceMotion ? 0 : 1600);
  });
  $('[data-again]', sent).addEventListener('click', () => {
    form.reset();
    form.classList.remove('is-back');
    sent.hidden = true;
    $('#f-item').focus();
  });
}

/* ---------- flat spreads: pages turn open as they arrive ---------- */
function setupFlatSpreads() {
  if (reduceMotion || !('IntersectionObserver' in window)) { $$('.q').forEach((q) => q.classList.add('is-open')); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-open'); io.unobserve(e.target); } }), { threshold: 0.3 });
  $$('.q').forEach((q) => io.observe(q));
}

/* ---------- small motion layer (GSAP), never needed to read the page ---------- */
function setupMotion() {
  if (reduceMotion || !window.gsap) return;
  const { gsap } = window;
  gsap.from('.hero__title span', { yPercent: 40, opacity: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' });
  gsap.from('.hero__lead, .hero__actions', { y: 16, opacity: 0, duration: 0.7, delay: 0.25, stagger: 0.08, ease: 'power3.out' });
  if (window.ScrollTrigger) {
    gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.batch('.frame img', {
      start: 'top 85%',
      once: true,
      onEnter: (els) => gsap.fromTo(els, { filter: 'grayscale(1) brightness(0)' }, { filter: 'grayscale(1) brightness(1) contrast(1.15)', duration: 0.9, stagger: 0.07, ease: 'power3.out', clearProps: 'filter' }),
    });
  }
}

/* ---------- wiring ---------- */
fillContacts();
const pickPage = setupTicker();
setupTeeControls();
setupRack();
setupSheet();
setupTag();
setupMotion();

let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    pickPage();
    if (zine) zine.setProgress(storyProgress());
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);
pickPage();

function canRun3D() {
  if (reduceMotion) return false;
  if ((navigator.hardwareConcurrency || 8) <= 2) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

function zinePages() {
  return $$('.story .q').map((q) => ({
    page: Number(q.dataset.page),
    q: ($('.q__num', q)?.textContent || '').split('·')[0].trim(),
    ask: $('h1, h2', q).textContent.trim(),
    answer: ($('.q__answer', q)?.textContent || '').replace(/[“”]/g, '').trim(),
    img: $('.page--photo img', q).getAttribute('src'),
  }));
}

// Start the 3D last, after every function and constant above exists.
async function start3D() {
  if (!canRun3D()) { root.classList.add('no3d'); setupFlatSpreads(); return; }
  try {
    const mod = await import('./assets/js/zine3d.bundle.js?v=1');
    zine = mod.startZine({ canvas: $('.stage__canvas'), pages: zinePages(), onTeeTap: nextColour });
    root.classList.remove('no3d');
    zine.setProgress(storyProgress());
  } catch (err) {
    console.warn('3D zine unavailable, showing flat pages', err);
    root.classList.add('no3d');
    setupFlatSpreads();
  }
}
start3D();
