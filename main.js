const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine   = matchMedia('(pointer: fine)').matches;

/* ============================================================
   reveal-on-scroll  (also drives tile__art scale-in)
   ============================================================ */
const targets = document.querySelectorAll(
  '.tile__art, .tile__brand, .tile__sub, .tile__indexbar, .tile__details, ' +
  '.section-intro__copy .kicker, .section-intro__title, .section-intro__lede, .section-intro__art, ' +
  '.about__stat, .about__caps-h, .about__caps-list li, ' +
  '.exp > li, .cred-block, ' +
  '.contact__title, .contact__tagline, .contact__email-link, .contact__cta, .contact__status, .contact__art, .contact__channels li, ' +
  '.hero__eyebrow, .hero__lede, .hero__meta, .hero__cta, .hero__art, ' +
  '.works-band__kicker, .works-band__title, .works-band__meta, ' +
  '.play__head .kicker, .play__title, .play__lede, .play__frame'
);
targets.forEach((el) => el.classList.add('reveal'));

if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  targets.forEach((el) => io.observe(el));
} else {
  targets.forEach((el) => el.classList.add('is-in'));
}

/* ============================================================
   smooth-scroll for in-page anchors
   ============================================================ */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (!id || id === '#') return;
    const t = document.querySelector(id);
    if (!t) return;
    e.preventDefault();
    t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  });
});

/* ============================================================
   3D mouse tilt on [data-tilt] elements
   uses perspective + rotateX/rotateY on the inner wrapper
   ============================================================ */
function attachTilt(stage) {
  const inner = stage.querySelector(
    '.hero__art-inner, .tile__art-inner, .section-intro__art-inner, .contact__art-inner'
  );
  if (!inner) return;

  const max = parseFloat(stage.dataset.tiltStrength || '10');
  let raf = 0;
  let targetRX = 0, targetRY = 0, targetTZ = 0;
  let curRX = 0,    curRY = 0,    curTZ = 0;
  let active = false;

  const apply = () => {
    curRX += (targetRX - curRX) * 0.12;
    curRY += (targetRY - curRY) * 0.12;
    curTZ += (targetTZ - curTZ) * 0.12;
    inner.style.transform =
      `rotateX(${curRX.toFixed(2)}deg) rotateY(${curRY.toFixed(2)}deg) translateZ(${curTZ.toFixed(2)}px)`;
    if (
      Math.abs(targetRX - curRX) > 0.02 ||
      Math.abs(targetRY - curRY) > 0.02 ||
      Math.abs(targetTZ - curTZ) > 0.05
    ) {
      raf = requestAnimationFrame(apply);
    } else {
      raf = 0;
      if (!active) inner.style.transform = '';
    }
  };

  const startLoop = () => {
    if (!raf) raf = requestAnimationFrame(apply);
  };

  stage.addEventListener('pointerenter', () => {
    active = true;
    targetTZ = 12;
    startLoop();
  });

  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width)  * 2 - 1;
    const y = ((e.clientY - r.top)  / r.height) * 2 - 1;
    targetRX = -y * max;
    targetRY =  x * (max + 2);
    startLoop();
  });

  stage.addEventListener('pointerleave', () => {
    active = false;
    targetRX = 0;
    targetRY = 0;
    targetTZ = 0;
    startLoop();
  });
}

if (!reduce && fine) {
  document.querySelectorAll('[data-tilt]').forEach(attachTilt);
}

/* ============================================================
   TILE EXTRAS
   - inject `.tile__spot` + `data-bignum="NN"` per tile
   - track cursor inside each tile to drive spotlight gradient
   ============================================================ */
document.querySelectorAll('.tile').forEach((tile, i) => {
  const num = String(i + 1).padStart(2, '0');
  if (!tile.hasAttribute('data-bignum')) tile.setAttribute('data-bignum', num);

  if (!tile.querySelector('.tile__spot')) {
    const spot = document.createElement('div');
    spot.className = 'tile__spot';
    spot.setAttribute('aria-hidden', 'true');
    tile.prepend(spot);
  }

  if (fine && !reduce) {
    tile.addEventListener('pointermove', (e) => {
      const r = tile.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width)  * 100;
      const y = ((e.clientY - r.top)  / r.height) * 100;
      tile.style.setProperty('--mx', `${x}%`);
      tile.style.setProperty('--my', `${y}%`);
    }, { passive: true });
    tile.addEventListener('pointerenter', () => document.body.classList.add('cursor-tile'));
    tile.addEventListener('pointerleave', () => document.body.classList.remove('cursor-tile'));
  }
});

/* ============================================================
   MAGNETIC BUTTONS  (subtle attract toward cursor)
   ============================================================ */
function makeMagnetic(el, strength = 0.28, range = 110) {
  let raf = 0;
  let tx = 0, ty = 0, cx = 0, cy = 0;

  const apply = () => {
    cx += (tx - cx) * 0.18;
    cy += (ty - cy) * 0.18;
    el.style.transform = `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0)`;
    if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
      raf = requestAnimationFrame(apply);
    } else {
      raf = 0;
      if (tx === 0 && ty === 0) el.style.transform = '';
    }
  };

  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const ecx = r.left + r.width  / 2;
    const ecy = r.top  + r.height / 2;
    const dx = e.clientX - ecx;
    const dy = e.clientY - ecy;
    const dist = Math.hypot(dx, dy);
    if (dist > range) { tx = 0; ty = 0; }
    else {
      tx = dx * strength;
      ty = dy * strength;
    }
    if (!raf) raf = requestAnimationFrame(apply);
  });

  el.addEventListener('pointerleave', () => {
    tx = 0;
    ty = 0;
    if (!raf) raf = requestAnimationFrame(apply);
  });
}

if (fine && !reduce) {
  document
    .querySelectorAll('.hero__btn, .contact__btn, .masthead__cta')
    .forEach((el) => makeMagnetic(el));
}

/* ============================================================
   masthead state + scroll progress bar
   single scroll listener keeps things cheap
   ============================================================ */
const masthead    = document.querySelector('.masthead');
const progressBar = document.querySelector('.scroll-progress span');
const heroArt     = document.querySelector('.hero__art-float');
const navIds = ['works', 'about', 'experience', 'credentials', 'contact', 'play'];
const navLinks = document.querySelectorAll('.masthead__nav a[href^="#"]');

function updateActiveNav() {
  const line = window.scrollY + Math.min(140, (masthead?.offsetHeight ?? 64) + 32);
  let current = null;
  for (const id of navIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    const top = el.getBoundingClientRect().top + window.scrollY;
    if (top <= line) current = id;
  }
  if (!current) current = 'works';
  navLinks.forEach((a) => {
    const href = a.getAttribute('href');
    const on = href === `#${current}`;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function onScroll() {
  const sy = window.scrollY;
  if (masthead) masthead.classList.toggle('is-stuck', sy > 16);

  if (progressBar) {
    const max = (document.documentElement.scrollHeight - window.innerHeight) || 1;
    const ratio = Math.max(0, Math.min(1, sy / max));
    progressBar.style.transform = `scaleX(${ratio})`;
  }

  if (heroArt && !reduce) {
    const drift = Math.min(sy * 0.18, 240);
    const fade  = Math.max(0, 1 - sy / (window.innerHeight * 0.9));
    heroArt.style.setProperty('--scroll-y', `${drift}px`);
    heroArt.style.setProperty('--scroll-opacity', fade.toFixed(3));
  }

  updateActiveNav();
}
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll, { passive: true });

/* ============================================================
   LOADER — fade out once the page is ready, lock scroll meanwhile
   ============================================================ */
const loader = document.getElementById('loader');
if (loader) {
  const dismiss = () => {
    setTimeout(() => {
      loader.classList.add('is-done');
      document.body.classList.remove('is-loading');
      setTimeout(() => loader.remove(), 700);
    }, reduce ? 0 : 1100);
  };
  if (document.readyState === 'complete') {
    dismiss();
  } else {
    window.addEventListener('load', dismiss, { once: true });
    setTimeout(dismiss, 2400);
  }
} else {
  document.body.classList.remove('is-loading');
}

/* ============================================================
   CUSTOM CURSOR  (only on fine-pointer devices, smooth follow)
   ============================================================ */
if (fine && !reduce) {
  const dot  = document.querySelector('.cursor__dot');
  const ring = document.querySelector('.cursor__ring');

  if (dot && ring) {
    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx, ry = my;
    let visible = false;

    document.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (!visible) {
        visible = true;
        dot.style.opacity  = '1';
        ring.style.opacity = '1';
      }
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      visible = false;
      dot.style.opacity  = '0';
      ring.style.opacity = '0';
    });

    document.addEventListener('pointerdown', () => document.body.classList.add('cursor-press'));
    document.addEventListener('pointerup',   () => document.body.classList.remove('cursor-press'));

    const ringLoop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%)`;
      requestAnimationFrame(ringLoop);
    };
    ringLoop();

    const hoverSel = 'a, button, summary, [data-tilt], .hero__btn, .contact__btn, .tile__details-toggle, .play__start, .play__padbtn';
    document.querySelectorAll(hoverSel).forEach((el) => {
      el.addEventListener('pointerenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('pointerleave', () => document.body.classList.remove('cursor-hover'));
    });
  }
}

/* ============================================================
   ABOUT STAT COUNTERS — animate 0 -> N when in view
   ============================================================ */
const counters = document.querySelectorAll('.about__stat-num[data-count]');
if (counters.length) {
  const animateCount = (el) => {
    const target = parseInt(el.dataset.count || '0', 10);
    const suffix = el.dataset.suffix || '';
    if (reduce) {
      el.innerHTML = `${target}${suffix ? `<i>${suffix}</i>` : ''}`;
      return;
    }
    const dur = 1200;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(target * eased);
      el.innerHTML = `${v}${suffix ? `<i>${suffix}</i>` : ''}`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          animateCount(e.target);
          cio.unobserve(e.target);
        }
      }
    }, { threshold: 0.4 });
    counters.forEach((el) => cio.observe(el));
  } else {
    counters.forEach(animateCount);
  }
}
