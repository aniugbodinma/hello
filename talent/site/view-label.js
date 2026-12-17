/* Anything that opens a page or a section: the cursor becomes a frosted-glass "View" label */
(function () {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var gcur = document.querySelector('.gcur');
  if (!gcur) { gcur = document.createElement('div'); gcur.className = 'gcur'; gcur.setAttribute('aria-hidden', 'true'); document.body.appendChild(gcur); }
  if (!document.querySelector('style[data-gcur]')) {
    var st = document.createElement('style'); st.setAttribute('data-gcur', '');
    st.textContent = '.gcur{position:fixed;left:0;top:0;z-index:1000;pointer-events:none;white-space:nowrap;opacity:0;font:600 17px/1 "Libre Caslon Condensed",Georgia,serif;color:#111;padding:10px 16px 11px;border-radius:999px;border:2px solid rgba(255,255,255,.5);background:linear-gradient(135deg,rgba(255,255,255,.5),rgba(255,255,255,.2)),color-mix(in srgb,var(--c,#fff) 30%,transparent);-webkit-backdrop-filter:blur(14px) saturate(180%);backdrop-filter:blur(14px) saturate(180%);transition:opacity .35s cubic-bezier(.22,1,.36,1)}.gcur.show{opacity:1}.cursor.hide{opacity:0 !important}';
    if (!getComputedStyle(gcur).position || getComputedStyle(gcur).position !== 'fixed') document.head.appendChild(st);
  }
  var cur = document.querySelector('.cursor'), on = false, gx = 0, gy = 0, lx = 0, ly = 0, raf = 0;
  var glide = function () { lx += (gx - lx) * .2; ly += (gy - ly) * .2; gcur.style.transform = 'translate(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px)'; if (on) raf = requestAnimationFrame(glide); };
  addEventListener('mousemove', function (e) { gx = e.clientX + 4; gy = e.clientY + 4; });
  document.addEventListener('mouseover', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    var want = !!a && !a.closest('#work-panel-0') && !a.closest('.toc') && !a.classList.contains('logo');
    if (want && !on) {
      on = true; gx = lx = e.clientX + 4; gy = ly = e.clientY + 4;
      gcur.textContent = 'View'; gcur.style.setProperty('--c', '#8fd3ff');
      gcur.classList.add('show'); cur && cur.classList.add('hide');
      cancelAnimationFrame(raf); raf = requestAnimationFrame(glide);
    } else if (!want && on) {
      on = false; gcur.classList.remove('show'); cur && cur.classList.remove('hide');
    }
  });
  document.addEventListener('mouseleave', function () { if (on) { on = false; gcur.classList.remove('show'); cur && cur.classList.remove('hide'); } });
})();
