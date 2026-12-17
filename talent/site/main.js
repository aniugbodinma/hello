(function () {
  // Reloading the page always starts at the top (and drops any #section from the address)
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    var navEntry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (navEntry && navEntry.type === 'reload') {
      if (location.hash) history.replaceState(null, '', location.pathname + location.search);
      window.scrollTo(0, 0);
      addEventListener('load', function () { window.scrollTo(0, 0); });
    }
  } catch (e) {}
  const hasGsap = window.gsap && window.ScrollTrigger;
  const mobile = () => window.matchMedia('(max-width: 820px)').matches;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Smooth, eased scrolling for the whole page (Lenis), driven by the GSAP ticker so scroll effects stay in step
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 2.8, easing: t => 1 - Math.pow(1 - t, 4), smoothWheel: true, wheelMultiplier: 0.45 });
    if (hasGsap) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  // on reload, also stop GSAP and Lenis from restoring the old scroll position
  if (navEntry && navEntry.type === 'reload') {
    if (hasGsap && ScrollTrigger.clearScrollMemory) ScrollTrigger.clearScrollMemory('manual');
    const toTop = () => { window.scrollTo(0, 0); if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); };
    toTop(); addEventListener('load', () => { toTop(); setTimeout(toTop, 60); });
  }
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  let gliding = false;
  const glideTo = (target) => {
    if (gliding) return;
    // stop with the project logos clear of the fixed top nav (on phones the nav is taller than the space above the logos)
    let offset = 0;
    if (typeof target !== 'number') {
      const nav = document.querySelector('.nav'), tabs = target.querySelector && target.querySelector('.work-tabs');
      if (nav && tabs) offset = -Math.max(0, nav.offsetHeight + 28 - (tabs.getBoundingClientRect().top - target.getBoundingClientRect().top));
    }
    if (!lenis) { if (typeof target === 'number') window.scrollTo(0, target); else window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY + offset); return; }
    gliding = true;
    lenis.scrollTo(target, { offset, duration: 4.5, easing: easeInOut, lock: true, force: true, onComplete: () => { gliding = false; } });
    setTimeout(() => { gliding = false; }, 5000);
  };

  // Placeholder gradients on the strip slots (match the inline images)
  document.querySelectorAll('.slot').forEach((s, i) => s.classList.add('g' + (i + 1)));

  // In-page links. The hero timeline, if it is still running, is settled first so the about card and logos are in place.
  let finishHero = function () {};
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    if (id.length > 1 && !document.querySelector(id)) return;
    e.preventDefault();
    finishHero();
    glideTo(id.length > 1 ? document.querySelector(id) : 0);
  }));

  // Custom cursor
  const cur = document.querySelector('.cursor');
  if (cur && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    addEventListener('mousemove', e => { x = e.clientX; y = e.clientY; cur.classList.add('on'); });
    document.addEventListener('mouseleave', () => cur.classList.remove('on'));
    const loop = () => { cx += (x - cx) * 0.22; cy += (y - cy) * 0.22; cur.style.transform = `translate(${cx}px,${cy}px)`; requestAnimationFrame(loop); };
    loop();
    document.addEventListener('mouseover', e => { cur.classList.toggle('view', !!e.target.closest('a,button,.card,.slot')); cur.classList.toggle('navhover', !!e.target.closest('.nav nav a')); });
    // over a hero tile at rest, the cursor becomes a frosted-glass label with the name
    const gcur = document.querySelector('.gcur'), heroStage = document.querySelector('.stage');
    if (gcur && heroStage) {
      let tileOn = null, gx = 0, gy = 0, lx = 0, ly = 0, justOn = false;
      // the label glides after the pointer with a soft ease
      const glide = () => { lx += (gx - lx) * (still ? 1 : .2); ly += (gy - ly) * (still ? 1 : .2); gcur.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`; requestAnimationFrame(glide); };
      requestAnimationFrame(glide);
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const leaveTile = () => { if (!tileOn) return; tileOn.classList.remove('on'); tileOn.style.rotate = ''; tileOn.style.scale = ''; tileOn = null; gcur.classList.remove('show'); cur.classList.remove('hide'); };
      // tilt the tile toward the cursor, the same way the background tiles move
      const tilt = (t, e) => {
        if (still) return;
        const r = t.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const k = Math.min(1, Math.hypot(dx, dy));
        t.style.rotate = k > .02 ? `${-dy} ${dx} 0 ${(k * 13).toFixed(1)}deg` : '';
        t.style.scale = '0.95';
      };
      addEventListener('mousemove', e => {
        const t = heroStage.classList.contains('rest') && e.target.closest ? e.target.closest('.hero .fly') : null;
        if (t !== tileOn) {
          leaveTile();
          if (t) { tileOn = t; justOn = true; t.classList.add('on'); gcur.textContent = t.dataset.name || ''; gcur.style.setProperty('--c', t.dataset.tint || '#fff'); gcur.classList.add('show'); cur.classList.add('hide'); }
        }
        gx = e.clientX + 4; gy = e.clientY + 4;
        if (!t) return;
        if (justOn) { lx = gx; ly = gy; justOn = false; }
        tilt(tileOn, e);
      });
      document.addEventListener('mouseleave', leaveTile);
      addEventListener('wheel', () => { if (!heroStage.classList.contains('rest')) leaveTile(); }, { passive: true });
      window.__leaveTile = leaveTile;
    }
  }

  function initWorkTabs() {
    const root = document.querySelector('.projects');
    if (!root || root.dataset.ready) return;
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = [...root.querySelectorAll('[role="tabpanel"]')];
    if (!tabs.length) return;
    root.dataset.ready = '1';
    root.classList.add('work-ready');
    let current = Math.max(0, tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'));
    const pip = root.querySelector('.work-pip');
    const list = root.querySelector('.work-tabs');
    const frame = root.querySelector('.work-panels');
    function fit(animate) {
      const panel = panels[current];
      if (!frame || !panel) return;
      // every project card is the height of the tallest one, with its content centred
      panels.forEach(p => { p.style.height = ''; });
      const h = Math.max(...panels.map(p => p.offsetHeight));
      panels.forEach(p => { p.style.height = h + 'px'; });
      if (!animate) frame.style.transition = 'none';
      frame.style.height = h + 'px';
      if (!animate) requestAnimationFrame(() => { frame.style.transition = ''; });
    }
    function placePip(animate) {
      const tab = tabs[current];
      if (!pip || !tab || !list) return;
      const hr = list.getBoundingClientRect();
      const tr = tab.getBoundingClientRect();
      const x = tr.left - hr.left + tr.width / 2 - pip.offsetWidth / 2;
      const y = tr.top - hr.top + tr.height / 2 - pip.offsetHeight / 2;
      if (!animate) pip.style.transition = 'none';
      pip.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      pip.style.background = tab.dataset.color || '#eceae4';
      if (!animate) requestAnimationFrame(() => { pip.style.transition = ''; });
    }
    function select(i, focus) {
      current = (i + tabs.length) % tabs.length;
      tabs.forEach((tab, j) => {
        const on = j === current;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (focus && on) tab.focus();
      });
      panels.forEach((panel, j) => {
        const on = j === current;
        panel.classList.toggle('is-on', on);
        panel.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      placePip(true);
      fit(true);
      if (typeof restartAuto === 'function') restartAuto();
    }
    tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i, false)));
    if (list) list.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); select(current + 1, true); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); select(current - 1, true); }
      else if (e.key === 'Home') { e.preventDefault(); select(0, true); }
      else if (e.key === 'End') { e.preventDefault(); select(tabs.length - 1, true); }
    });
    root.querySelectorAll('.work-arrow').forEach(btn => {
      btn.addEventListener('click', () => select(current + Number(btn.dataset.dir), false));
    });
    // Auto-advance: a loader rings the selected tab for 30 seconds, then the next project shows.
    // It only counts while the section is on screen and the browser tab is visible.
    const DWELL = 20000, ring = pip && pip.querySelector('.work-ring rect');
    let timer = 0, startedAt = 0, remaining = DWELL, onScreen = false;
    const ringTo = (left, ms) => {
      if (!ring) return;
      ring.style.transition = 'none';
      ring.style.strokeDashoffset = (100 * left / DWELL).toFixed(2);
      if (ms) { ring.getBoundingClientRect(); ring.style.transition = `stroke-dashoffset ${ms}ms linear`; ring.style.strokeDashoffset = '0'; }
    };
    let stopped = false;
    const running = () => onScreen && !document.hidden && !stopped && revealed;
    // the first scroll after the case studies are in view stops auto-switching and removes the loader for this visit
    const stopAuto = () => {
      if (stopped || gliding || !onScreen || (window.scrollY || 0) < 60) return;
      stopped = true; clearTimeout(timer); startedAt = 0;
      if (ring) ring.closest('svg').classList.add('is-off');
    };
    // the grey highlight and the loader appear the moment the logos land in their tabs on the way down; scrolling up hides
    // the highlight until the logos land again
    let lastY = window.scrollY || 0, dirDown = true, revealed = false, raf = 0;
    const projects = root.closest('.projects') || root;
    const tabsInView = () => { const r = (list || root).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; };
    const check = () => {
      raf = 0;
      if (!pip) return;
      const docked = !projects.classList.contains('is-flight');
      const show = dirDown && docked && tabsInView();
      pip.classList.toggle('no-bg', !show);
      if (show && !revealed) { revealed = true; restartAuto(); }
    };
    addEventListener('scroll', () => {
      const y = window.scrollY || 0;
      if (y !== lastY) dirDown = y > lastY;
      lastY = y;
      if (!raf) raf = requestAnimationFrame(check);
    }, { passive: true });
    raf = requestAnimationFrame(check);
    // landing straight on the projects (index.html#work, or Back from a case study) never scrolls, so check again once
    // the page has settled and whenever the logo flight state changes
    const recheck = () => { if (!raf) raf = requestAnimationFrame(check); };
    addEventListener('load', recheck);
    [250, 800, 1600, 3000].forEach(ms => setTimeout(recheck, ms));
    if ('MutationObserver' in window) new MutationObserver(recheck).observe(projects, { attributes: true, attributeFilter: ['class'] });
    addEventListener('wheel', stopAuto, { passive: true });
    addEventListener('touchmove', stopAuto, { passive: true });
    addEventListener('keydown', e => { if (['ArrowDown','ArrowUp','PageDown','PageUp',' ','Home','End'].includes(e.key)) stopAuto(); });
    const run = () => {
      clearTimeout(timer);
      if (!running()) { ringTo(remaining, 0); return; }
      startedAt = performance.now();
      ringTo(remaining, remaining);
      timer = setTimeout(() => select(current + 1, false), remaining);
    };
    const hold = () => {
      if (!startedAt) return;
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - startedAt));
      startedAt = 0;
      ringTo(remaining, 0);
    };
    var restartAuto = () => { if (stopped) return; clearTimeout(timer); startedAt = 0; remaining = DWELL; run(); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; onScreen ? run() : hold(); }, { threshold: 0.35 }).observe(frame || root);
    } else { onScreen = true; }
    document.addEventListener('visibilitychange', () => { document.hidden ? hold() : run(); });
    select(current, false);
    fit(false);
    window.addEventListener('resize', () => { placePip(false); fit(false); });
    window.addEventListener('load', () => { placePip(false); fit(false); });
    root.querySelectorAll('img').forEach(img => {
      if (!img.complete) img.addEventListener('load', () => fit(false), { once: true });
    });
  }
  initWorkTabs();
  if (!hasGsap) return;
  gsap.registerPlugin(ScrollTrigger);
  const ease = 'power3.out';

  // Signature: hero images fly into the dark strip
  const stage = document.querySelector('.stage');
  const strip = document.querySelector('.strip');
  const flyers = [...document.querySelectorAll('.fly')];
  const slots = [...document.querySelectorAll('.slot')];
  let tl = null;

  function build() {
    if (typeof dockST !== 'undefined' && dockST) { dockST.kill(); dockST = null; }
    if (typeof resetLogoDock === 'function') resetLogoDock();
    if (tl) { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); tl = null; }
    gsap.set(flyers, { clearProps: 'transform' });
    gsap.set(slots, { clearProps: 'background' });
    stage.classList.remove('done');
    // no about card on the home page any more: skip the fly-in, logos go straight to the work tabs on scroll
    if (!strip) { heroState = 'done'; stage.classList.toggle('rest', (window.scrollY || 0) < 60); armLogoDock(); return; }
    const m = mobile();
    document.documentElement.classList.toggle('anim-m', m && !reduce);
    if (m && !reduce) slots.forEach(s => { s.querySelectorAll('img').forEach(im => im.remove()); s.style.background = ''; });
    if (reduce) { gsap.set(strip, { clearProps: 'transform' }); slots.forEach((s,i)=>{ s.classList.add('g'+(i+1)); if (mobile() && flyers[i] && !s.querySelector('img')) { const im = flyers[i].querySelector('img'); if (im) { s.appendChild(im.cloneNode()); s.style.background = 'transparent'; } } }); stage.classList.add('done'); return; }
    // measure slots at final strip position
    const endY = m ? 0 : 50, startY = m ? 130 : 250;
    gsap.set(strip, { yPercent: endY, y: 0 });
    const targets = slots.map(s => s.getBoundingClientRect());
    const peek = m ? strip.offsetHeight + 16 - 56 : 0;
    gsap.set(strip, m ? { yPercent: 0, y: peek } : { yPercent: startY });
    const sources = flyers.map(f => f.getBoundingClientRect());
    slots.forEach(s => s.style.background = 'transparent');

    tl = gsap.timeline({ paused: true, defaults: { ease: 'none' },
      onComplete: () => stage.classList.add('done'),
      onReverseComplete: () => stage.classList.remove('done') });
    tl.to(strip, { yPercent: endY, y: 0, duration: 1, ease: 'power2.out' }, 0);
    // hero text stays solid; the dark strip covers it
    tl.to('.hero-sub', { opacity: 0, duration: 0.2 }, 0);
    flyers.forEach((f, i) => {
      const s = sources[i], t = targets[i];
      if (!t) return;
      tl.to(f, {
        x: (t.left + t.width / 2) - (s.left + s.width / 2),
        y: (t.top + t.height / 2) - (s.top + s.height / 2),
        scale: t.width / s.width,
        borderRadius: '32%',
        duration: 0.9, ease: 'power2.inOut'
      }, 0.05 + i * 0.03);
    });
    // a rebuild (fonts finishing loading, window resize) must not drop the card back off-screen once the intro has played
    if (heroState !== 'idle' || (window.scrollY || 0) > 8) { tl.progress(1); stage.classList.add('done'); heroState = 'done'; stage.classList.remove('rest'); armLogoDock(); }
  }

  // Hero intro plays on its own (time-based), scroll is held while it runs
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);
  let heroState = 'idle'; // idle | playing | done | reversing
  const setRest = (on) => { stage.classList.toggle('rest', on); if (!on && window.__leaveTile) window.__leaveTile(); };
  setRest(true);
  const atTop = () => (window.scrollY || 0) < 4;
  finishHero = function () {
    if (!tl || reduce || heroState === 'done') return;
    tl.progress(1);
    stage.classList.add('done');
    heroState = 'done'; setRest(false);
    armLogoDock();
  };
  let touchY = 0;
  const intent = (dy, e) => {
    // one scroll down from the hero goes straight to the case studies
    if (!strip && dy > 0 && atTop()) {
      if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
      const work = (stage && stage.nextElementSibling && stage.nextElementSibling.matches('section')) ? stage.nextElementSibling : document.querySelector('#work');
      if (work) { e.cancelable && e.preventDefault(); glideTo(work); }
      return;
    }
    if (!tl || reduce) return;
    if (e.target && e.target.closest && e.target.closest('.work-tabs, input, textarea, select')) return;
    if (heroState === 'playing' || heroState === 'reversing') { e.cancelable && e.preventDefault(); return; }
    if (heroState === 'idle' && dy > 0 && atTop()) {
      e.cancelable && e.preventDefault(); heroState = 'playing'; setRest(false);
      tl.eventCallback('onComplete', () => { stage.classList.add('done'); heroState = 'done'; armLogoDock(); }); tl.timeScale(mobile() ? 1/3.5 : 0.5).play();
    } else if (heroState === 'done' && dy < 0 && atTop()) {
      e.cancelable && e.preventDefault(); rev();
    }
  };
  // Desktop return matches the intro. Mobile return stays at 2s, shorter than the 3.5s intro.
  const rev = () => {
    if (heroState !== 'done') return;
    resetLogoDock(); heroState = 'reversing';
    tl.eventCallback('onReverseComplete', () => { stage.classList.remove('done'); heroState = 'idle'; setRest(true); }); tl.timeScale(mobile() ? 1/2 : 0.5).reverse();
  };
  // mobile: touch momentum carries the page to the top after the finger lifts, so start the reverse when the top is reached
  let lastY = window.scrollY || 0;
  window.addEventListener('scroll', () => { const y = window.scrollY || 0;
    if (!strip) setRest(y < 60);
    if (tl && !reduce && heroState === 'idle' && y > 8) finishHero();
    if (tl && !reduce && mobile() && heroState === 'done' && y < 4 && lastY > y) rev();
    lastY = y; }, { passive: true });
  window.addEventListener('wheel', e => intent(e.deltaY, e), { passive: false });
  window.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', e => intent(touchY - e.touches[0].clientY, e), { passive: false });
  window.addEventListener('keydown', e => { if (['ArrowDown','PageDown',' '].includes(e.key)) intent(1, e); if (['ArrowUp','PageUp'].includes(e.key)) intent(-1, e); });

  // Blur reveal headings
  document.querySelectorAll('.blur-reveal').forEach(h => {
    gsap.fromTo(h, { opacity: 0, filter: 'blur(14px)', scaleX: 1.08, x: -40, transformOrigin: 'left center' },
      { opacity: 1, filter: 'blur(0px)', scaleX: 1, x: 0, duration: 1.2, ease,
        scrollTrigger: { trigger: h, start: 'top 85%' } });
  });
  // Parallax highlight
  const hl = document.querySelector('.hl-bg');
  if (hl) gsap.fromTo(hl, { x: -14, y: 6 }, { x: 14, y: -6, ease: 'none',
    scrollTrigger: { trigger: '.split', start: 'top bottom', end: 'bottom top', scrub: true } });
  // Card stagger
  gsap.utils.toArray('.card, .steps > div, .cols3 > div, .reveal').forEach(el => {
    gsap.from(el, { opacity: 0, y: 40, duration: 1, ease, scrollTrigger: { trigger: el, start: 'top 90%' } });
  });

  // Logos leave the about card and settle on the work tabs. Scroll-scrubbed, so it reverses.
  let dockST = null, dockHomes = null;
  const dockPairs = () => [
    [document.querySelector('.fly.c-monday'), document.querySelector('[data-dock="monday"]')],
    [document.querySelector('.fly.c-depop'), document.querySelector('[data-dock="depop"]')],
    [document.querySelector('.fly.c-shopify'), document.querySelector('[data-dock="shopify"]')]
  ].filter(pair => pair[0] && pair[1]);
  function clearLogoClones() {
    document.querySelectorAll('.logo-flight').forEach(n => n.remove());
  }
  function resetLogoDock() {
    clearLogoClones();
    if (dockHomes) dockHomes.forEach(item => { item.clone = null; });
    document.querySelectorAll('.fly.logo').forEach(el => { el.style.opacity = ''; });
    const sec = document.querySelector('.projects');
    if (sec) sec.classList.remove('is-docked', 'is-flight');
  }
  function logoDocPoint(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 + window.scrollX, y: r.top + r.height / 2 + window.scrollY, w: r.width };
  }
  function captureDockHomes() {
    return dockPairs().map(([fly, tab]) => {
      const home = logoDocPoint(fly);
      return { fly, tab, home, clone: null };
    });
  }
  function applyLogoDock(p) {
    const sec = document.querySelector('.projects');
    if (reduce || heroState !== 'done' || !dockHomes) { resetLogoDock(); return; }
    if (p <= 0.001 || (window.scrollY || 0) < 1) { resetLogoDock(); return; }
    if (sec) {
      sec.classList.toggle('is-flight', p > 0.001 && p < 0.995);
      sec.classList.toggle('is-docked', p >= 0.995);
    }
    // ease out so the logos slow down as they settle into the tabs
    const q = 1 - Math.pow(1 - p, 3);
    dockHomes.forEach(item => {
      item.fly.style.opacity = '0';
      const target = logoDocPoint(item.tab);
      const x = item.home.x + (target.x - item.home.x) * q;
      const y = item.home.y + (target.y - item.home.y) * q;
      const w = item.home.w + (target.w - item.home.w) * q;
      if (!item.clone) {
        const img = item.fly.querySelector('img');
        const clone = document.createElement('img');
        clone.className = 'logo-flight';
        clone.alt = '';
        clone.setAttribute('aria-hidden', 'true');
        if (img) clone.src = img.currentSrc || img.src;
        document.body.appendChild(clone);
        item.clone = clone;
      }
      item.clone.hidden = p >= 0.995;
      item.clone.style.width = w + 'px';
      item.clone.style.height = w + 'px';
      item.clone.style.left = (x - window.scrollX - w / 2) + 'px';
      item.clone.style.top = (y - window.scrollY - w / 2) + 'px';
    });
  }
  function armLogoDock() {
    if (reduce || !document.querySelector('.work-tabs')) return;
    resetLogoDock();
    // the logos only fly when the company tabs sit right below the hero; further down the page they would cross other sections
    const sec = document.querySelector('.projects'), hero = document.querySelector('.stage');
    if (sec && hero && sec.getBoundingClientRect().top - hero.getBoundingClientRect().bottom > window.innerHeight * 0.5) { if (dockST) { dockST.kill(); dockST = null; } dockHomes = null; return; }
    dockHomes = captureDockHomes();
    if (dockST) dockST.kill();
    dockST = ScrollTrigger.create({
      // measured in scroll distance and never before the first pixel of scroll: on phones the hero is 100svh, so when the
      // browser bars shrink the work section already peeks in at the top and the logos would sit half-way at scroll 0
      start: () => { const t = document.querySelector('.projects').getBoundingClientRect().top + window.scrollY; return Math.max(1, t - window.innerHeight); },
      end: () => { const t = document.querySelector('.projects').getBoundingClientRect().top + window.scrollY; return Math.max(Math.max(1, t - window.innerHeight) + 160, t - window.innerHeight * 0.15); },
      scrub: true,
      invalidateOnRefresh: false,
      onUpdate: self => applyLogoDock(self.progress)
    });
    applyLogoDock(dockST.progress);
  }

  window.addEventListener('load', () => setTimeout(() => { window.__pageReady = true; }, 300));
  const init = () => { build(); ScrollTrigger.refresh(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(init); else addEventListener('load', init);
  let rt, lw = innerWidth; addEventListener('resize', () => { if (mobile() && innerWidth === lw) return; lw = innerWidth; clearTimeout(rt); rt = setTimeout(init, 250); });
})();

/* monday.com card: hovering the animation tilts it and the cursor becomes a "Coming soon" glass label */
(function () {
  const card = document.querySelector('#work-panel-0'), box = card && card.querySelector('.org-anim'), gcur = document.querySelector('.gcur'), cur = document.querySelector('.cursor');
  if (!card || !box || !gcur) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let on = false, gx = 0, gy = 0, lx = 0, ly = 0, raf = 0, tapT = 0;
  const label = () => { gcur.textContent = 'Coming soon'; gcur.style.setProperty('--c', '#ffcb00'); };
  const glide = () => { lx += (gx - lx) * .2; ly += (gy - ly) * .2; gcur.style.transform = `translate(${lx.toFixed(1)}px,${ly.toFixed(1)}px)`; if (on) raf = requestAnimationFrame(glide); };
  const pop = () => { if (still) return; gcur.classList.remove('pop'); void gcur.offsetWidth; gcur.classList.add('pop'); };
  card.classList.add('soon');
  if (fine) {
    card.addEventListener('mouseenter', e => {
      on = true; gx = lx = e.clientX + 4; gy = ly = e.clientY + 4; label();
      gcur.classList.add('show'); cur && cur.classList.add('hide'); box.classList.add('hov');
      cancelAnimationFrame(raf); raf = requestAnimationFrame(glide);
    });
    card.addEventListener('mousemove', e => {
      gx = e.clientX + 4; gy = e.clientY + 4;
      if (still) return;
      const r = box.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2))), dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      const k = Math.min(1, Math.hypot(dx, dy));
      box.style.rotate = k > .02 ? `${-dy} ${dx} 0 ${(k * 6).toFixed(1)}deg` : '';
    });
    card.addEventListener('mouseleave', () => {
      on = false; gcur.classList.remove('show', 'pop'); cur && cur.classList.remove('hide');
      box.classList.remove('hov'); box.style.rotate = '';
    });
  }
  // a click anywhere on the card answers with the label: it pops under the pointer, and on touch screens it appears where you tapped
  card.addEventListener('click', e => {
    if (e.target.closest('a,button')) return;
    if (!fine) {
      label(); gcur.style.transform = `translate(${e.clientX - 40}px,${e.clientY - 56}px)`;
      gcur.classList.add('tap', 'show'); clearTimeout(tapT);
      tapT = setTimeout(() => gcur.classList.remove('show', 'tap'), 1400);
    }
    pop();
  });
})();

/* Depop and Shopify cards: hovering tilts the visual toward the cursor, the same as the monday card */
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  [['#work-panel-1', '.work-shot'], ['#work-panel-2', '.work-phone']].forEach(([c, v]) => {
    const card = document.querySelector(c), box = card && card.querySelector(v);
    if (!box) return;
    box.classList.add('tilt');
    card.addEventListener('mouseenter', () => box.classList.add('hov'));
    card.addEventListener('mousemove', e => {
      const r = box.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2))), dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
      const k = Math.min(1, Math.hypot(dx, dy));
      box.style.rotate = k > .02 ? `${-dy} ${dx} 0 ${(k * 6).toFixed(1)}deg` : '';
    });
    card.addEventListener('mouseleave', () => { box.classList.remove('hov'); box.style.rotate = ''; });
  });
})();
