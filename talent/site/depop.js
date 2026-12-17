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
  var bar = document.querySelector(".progress");
  var reduce = false;
  try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
  function paint() {
    if (!bar) return;
    var h = document.documentElement.scrollHeight - innerHeight;
    var p = h > 0 ? Math.min(1, scrollY / h) : 0;
    bar.style.transform = "scaleX(" + p + ")";
  }
  paint();
  addEventListener("scroll", paint, { passive: true });

  // the same slow, smooth scroll as the home page
  var lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.1, easing: function (t) { return 1 - Math.pow(1 - t, 4); }, smoothWheel: true, wheelMultiplier: 1 });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }

  // side menu: glide to a section, and mark the one being read
  var links = [].slice.call(document.querySelectorAll(".toc a:not(.toc-back)"));
  var heads = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  links.forEach(function (a, i) {
    a.addEventListener("click", function (e) {
      if (!heads[i]) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(heads[i], { offset: -100, duration: 1.2 });
      else heads[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
  });
  function spy() {
    var on = 0;
    heads.forEach(function (h, i) { if (h && h.getBoundingClientRect().top < innerHeight * 0.35) on = i; });
    links.forEach(function (a, i) { if (i === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  spy();
  addEventListener("scroll", spy, { passive: true });

  document.querySelectorAll("[data-switch]").forEach(function (root) {
    var buttons = [].slice.call(root.querySelectorAll("[role='tab']"));
    var panels = [].slice.call(root.querySelectorAll("[data-panel]"));
    function show(id) {
      buttons.forEach(function (b) {
        var on = b.getAttribute("aria-controls") === id;
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p) {
        var on = p.id === id;
        p.hidden = !on;
        if (!on) p.querySelectorAll("video").forEach(function (v) { v.pause(); });
      });
    }
    buttons.forEach(function (b, i) {
      b.addEventListener("click", function () { show(b.getAttribute("aria-controls")); });
      b.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        var n = buttons[(i + (e.key === "ArrowRight" ? 1 : buttons.length - 1)) % buttons.length];
        n.focus();
        show(n.getAttribute("aria-controls"));
      });
    });
  });
  if (reduce && bar) bar.style.transition = "none";
  if (reduce) document.querySelectorAll("video").forEach(function (v) { v.preload = "none"; });
  // looping recordings play like a GIF while on screen, pause when scrolled away, and stay still for reduced motion
  document.querySelectorAll("video.loop").forEach(function (v) {
    if (reduce) { v.removeAttribute("autoplay"); v.pause(); v.controls = true; return; }
    if (!("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }); }, { threshold: 0.2 }).observe(v);
  });
})();

/* Problem diagram: hovering, focusing or tapping a card highlights its area on the phone */
(function(){
  var fig=document.querySelector('.limits'); if(!fig) return;
  var cards=fig.querySelectorAll('.lim-card');
  function set(k){ fig.setAttribute('data-on',k||''); cards.forEach(function(c){ c.setAttribute('aria-pressed', c.dataset.k===k ? 'true':'false'); }); }
  cards.forEach(function(c){
    c.addEventListener('mouseenter',function(){ set(c.dataset.k); });
    c.addEventListener('focus',function(){ set(c.dataset.k); });
    c.addEventListener('click',function(){ set(fig.getAttribute('data-on')===c.dataset.k && !matchMedia('(hover:hover)').matches ? '' : c.dataset.k); });
  });
  fig.querySelector('.lim-cards').addEventListener('mouseleave',function(){ set(''); });
  fig.addEventListener('focusout',function(e){ if(!fig.contains(e.relatedTarget)) set(''); });
  set('');
})();

/* Problem diagram autoplay: when it first comes into view, cycle the highlights on their own, continuously.
   Pauses while off screen or while the visitor hovers, focuses or taps a card, then carries on
   from the next problem. */
(function(){
  var fig=document.querySelector('.limits'); if(!fig || !('IntersectionObserver' in window)) return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var keys=['actions','grid','active'], STEP=2500, TOTAL=Infinity, used=0, i=0, timer=null, done=false,
      inView=false, held=false, idle=null;
  function show(k){ fig.setAttribute('data-on',k); }
  function stop(){ clearInterval(timer); timer=null; }
  function tick(){ used+=STEP; if(used>=TOTAL){ stop(); done=true; show(''); return; } i=(i+1)%keys.length; show(keys[i]); }
  function run(){ if(done||timer||!inView||held) return; show(keys[i]); timer=setInterval(tick,STEP); }
  function hold(k){ held=true; stop(); clearTimeout(idle); var n=keys.indexOf(k); if(n>-1) i=(n+1)%keys.length; }
  function release(delay){ clearTimeout(idle); idle=setTimeout(function(){ held=false; run(); },delay||0); }
  new IntersectionObserver(function(es){ es.forEach(function(e){ inView=e.isIntersecting; if(inView) run(); else { stop(); if(!done) show(''); } }); },{threshold:.5}).observe(fig);
  var cards=fig.querySelector('.lim-cards');
  fig.querySelectorAll('.lim-card').forEach(function(c){
    c.addEventListener('mouseenter',function(){ hold(c.dataset.k); });
    c.addEventListener('focus',function(){ hold(c.dataset.k); });
    c.addEventListener('pointerdown',function(e){ hold(c.dataset.k); if(e.pointerType!=='mouse') release(4000); });
  });
  cards.addEventListener('mouseleave',function(){ release(0); });
  fig.addEventListener('focusout',function(e){ if(!fig.contains(e.relatedTarget)) release(0); });
})();

/* Problem diagram connectors: dashed curves drawn in real pixels, a small dot resting on each,
   and a dot that travels along the active one */
(function(){
  var fig=document.querySelector('.limits'); if(!fig) return;
  var svg=fig.querySelector('.lim-lines'); if(!svg) return;
  var NS='http://www.w3.org/2000/svg', still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var paths=[].slice.call(svg.querySelectorAll('path'));
  var rests=paths.map(function(p){ var c=document.createElementNS(NS,'circle'); c.setAttribute('r','2.6'); c.setAttribute('class','rest'); c.dataset.k=p.dataset.k; svg.appendChild(c); return c; });
  var runner=document.createElementNS(NS,'circle'); runner.setAttribute('r','5'); runner.setAttribute('class','runner'); svg.appendChild(runner);
  function draw(){
    var w=svg.clientWidth, h=svg.clientHeight; if(!w||!h) return;
    svg.setAttribute('viewBox','0 0 '+w+' '+h); svg.setAttribute('preserveAspectRatio','none');
    var cy=h/2, tops={actions:h/6, grid:cy, active:h*5/6};
    paths.forEach(function(p,n){
      var ty=tops[p.dataset.k];
      p.setAttribute('d','M0 '+cy+' C'+(w*.42)+' '+cy+' '+(w*.38)+' '+ty+' '+(w-6)+' '+ty);
      var pt=p.getPointAtLength(p.getTotalLength()*.55); rests[n].setAttribute('cx',pt.x); rests[n].setAttribute('cy',pt.y);
    });
  }
  var t0=0;
  function loop(t){
    var k=fig.getAttribute('data-on'), p=paths.filter(function(x){ return x.dataset.k===k; })[0];
    if(p){ if(!t0) t0=t; var f=((t-t0)%1600)/1600, pt=p.getPointAtLength(p.getTotalLength()*f);
      runner.setAttribute('cx',pt.x); runner.setAttribute('cy',pt.y); runner.style.opacity=1; }
    else { t0=0; runner.style.opacity=0; }
    requestAnimationFrame(loop);
  }
  draw();
  if('ResizeObserver' in window) new ResizeObserver(draw).observe(svg); else addEventListener('resize',draw);
  if(!still) requestAnimationFrame(loop); else runner.style.display='none';
})();

/* Concept demos: a cursor glides to a control, clicks it, and the screen switches. Loops while on screen;
   tapping a control yourself takes over for a while. Positions come from data-pos-<state> and data-rest. */
document.querySelectorAll('.tabs-demo').forEach(function(d){
  var cur=d.querySelector('.td-cursor'), rip=d.querySelector('.td-ripple');
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches, inView=false, hold=null, timers=[], running=false;
  function pt(name){ return (d.getAttribute(name)||'50,50').split(',').map(Number); }
  var REST=pt('data-rest');
  function set(t){ d.setAttribute('data-tab',t); d.querySelectorAll('.td-hit').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.go===t?'true':'false'); }); }
  function at(p){ cur.style.left=p[0]+'%'; cur.style.top=p[1]+'%'; }
  function later(fn,ms){ timers.push(setTimeout(fn,ms)); }
  function stop(){ timers.forEach(clearTimeout); timers=[]; running=false; cur.classList.remove('press'); }
  function cycle(){
    var next=d.getAttribute('data-tab')==='active'?'sold':'active', p=pt('data-pos-'+next);
    at(p);
    later(function(){ cur.classList.add('press'); rip.style.left=p[0]+'%'; rip.style.top=p[1]+'%'; rip.classList.remove('go'); void rip.offsetWidth; rip.classList.add('go'); },1000);
    later(function(){ set(next); },1120);
    later(function(){ cur.classList.remove('press'); },1260);
    later(function(){ at(REST); },1700);
    later(cycle,3600);
  }
  function run(){ if(still||running||!inView||hold) return; running=true; d.classList.add('td-auto'); later(cycle,500); }
  at(REST);
  d.querySelectorAll('.td-hit').forEach(function(b){ b.addEventListener('click',function(){ stop(); d.classList.remove('td-auto'); set(b.dataset.go); clearTimeout(hold); hold=setTimeout(function(){ hold=null; run(); },6000); }); });
  if('IntersectionObserver' in window) new IntersectionObserver(function(es){ es.forEach(function(e){ inView=e.isIntersecting; if(inView) run(); else { stop(); clearTimeout(hold); hold=null; } }); },{threshold:.4}).observe(d);
});

/* Concept tabs: the active tab's underline fills over 30s, then the next concept opens. Pauses off screen. */
(function(){
  var root=document.querySelector('.concept-switch'); if(!root) return;
  var tabs=[].slice.call(root.querySelectorAll('[role="tab"]'));
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){ root.classList.add('no-auto'); return; }
  function active(){ return tabs.filter(function(t){ return t.getAttribute('aria-selected')==='true'; })[0]; }
  function restart(){ tabs.forEach(function(t){ t.classList.remove('is-loading'); }); var a=active(); if(!a) return; void a.offsetWidth; a.classList.add('is-loading'); }
  tabs.forEach(function(t,i){
    t.addEventListener('animationend',function(){ if(!t.classList.contains('is-loading')) return; tabs[(i+1)%tabs.length].click(); });
    t.addEventListener('click',function(){ setTimeout(restart,0); });
  });
  root.classList.add('is-paused'); restart();
  if('IntersectionObserver' in window) new IntersectionObserver(function(es){ es.forEach(function(e){ root.classList.toggle('is-paused',!e.isIntersecting); }); },{threshold:.25}).observe(root);
  else root.classList.remove('is-paused');
})();

/* Testing findings: dashed curves from the phone to the Pro and Con cards, drawn in real pixels */
document.querySelectorAll('.findings').forEach(function(f){
  var svg=f.querySelector('.fd-lines'), cards=f.querySelectorAll('.fd-card'); if(!svg) return;
  var paths=svg.querySelectorAll('path');
  function draw(){
    var w=svg.clientWidth, h=svg.clientHeight; if(!w||!h) return;
    var top=svg.getBoundingClientRect().top;
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    var cy=h/2;
    cards.forEach(function(c,i){ var r=c.getBoundingClientRect(), ty=r.top+r.height/2-top;
      paths[i] && paths[i].setAttribute('d','M0 '+cy+' C'+(w*.5)+' '+cy+' '+(w*.4)+' '+ty+' '+(w-4)+' '+ty); });
  }
  draw(); addEventListener('load',draw);
  if('ResizeObserver' in window) new ResizeObserver(draw).observe(f); else addEventListener('resize',draw);
});

/* Testing: centre each "Concept" label over its phone */
(function(){
  var labels=[].slice.call(document.querySelectorAll('.r-label.r-center'));
  function place(){labels.forEach(function(l){
    var f=l.nextElementSibling, ph=f&&f.querySelector('.fd-phone'); if(!ph) return;
    l.style.transform='';
    var a=ph.getBoundingClientRect(), b=l.getBoundingClientRect();
    l.style.transform='translateX('+Math.round((a.left+a.right)/2-(b.left+b.right)/2)+'px)';
  });}
  place(); addEventListener('load',place); addEventListener('resize',place);
})();

/* What shipped: dashed line from the stat to the highlighted button */
document.querySelectorAll('.ba-after').forEach(function(h){
  var svg=h.querySelector('.ba-line'), path=svg&&svg.querySelector('path'), st=h.querySelector('.ba-copy p:not(.ba-lab):not(.ba-stat)'), hl=h.querySelector('.ba-hl');
  if(!path||!st||!hl) return;
  function draw(){
    if(getComputedStyle(svg).display==='none') return;
    var o=h.getBoundingClientRect(), a=st.getBoundingClientRect(), b=hl.getBoundingClientRect();
    var range=document.createRange(); range.selectNodeContents(st); var t=range.getBoundingClientRect();
    var x1=Math.min(t.right,a.right)-o.left+10, y1=a.top-o.top+a.height/2, x2=b.left-o.left-6, y2=b.top-o.top+b.height/2;
    var mx=(x1+x2)/2;
    path.setAttribute('d','M'+x1+' '+y1+' C'+mx+' '+y1+' '+mx+' '+y2+' '+x2+' '+y2);
  }
  draw(); addEventListener('load',draw); addEventListener('resize',draw);
  if('ResizeObserver' in window) new ResizeObserver(draw).observe(h);
});

/* Concept tabs: size the border loader to each pill */
(function(){
  var btns=[].slice.call(document.querySelectorAll('.concept-switch .steps button'));
  function size(){ btns.forEach(function(b){
    var w=b.offsetWidth, h=b.offsetHeight; if(!w) return;
    b.querySelectorAll('.tl rect').forEach(function(r){
      r.setAttribute('x',.75); r.setAttribute('y',.75); r.setAttribute('width',Math.max(0,w-1.5)); r.setAttribute('height',Math.max(0,h-1.5));
      r.setAttribute('rx',(h-1.5)/2); r.setAttribute('ry',(h-1.5)/2);
    });
  }); }
  size(); addEventListener('load',size); addEventListener('resize',size);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(size);
})();

/* Result chart: play when scrolled into view, count the numbers up */
document.querySelectorAll('.rc').forEach(function(rc){
  var nums=[].slice.call(rc.querySelectorAll('.rc-num')), timers=[];
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fmt(v,to){ var d=(String(to).split('.')[1]||'').length; return v.toFixed(d)+'%'; }
  function count(el,delay,dur){
    var to=parseFloat(el.dataset.to); el.textContent=fmt(0,to);
    timers.push(setTimeout(function(){ var t0=performance.now();
      (function step(t){ var k=Math.min(1,(t-t0)/dur); k=1-Math.pow(1-k,3); el.textContent=fmt(to*k,to); if(k<1) requestAnimationFrame(step); })(t0);
    },delay));
  }
  function play(){ rc.classList.add('on'); if(reduce){ rc.classList.add('two'); return; } count(nums[0],100,900); count(nums[1],3700,1200); timers.push(setTimeout(function(){ rc.classList.add('two'); },3500)); timers.push(setTimeout(function(){ reset(true); timers.push(setTimeout(play,1100)); },9500)); }
  function reset(keep){ if(!keep){ timers.forEach(clearTimeout); timers=[]; } rc.classList.remove('on','two'); nums.forEach(function(n){ n.textContent=fmt(0,parseFloat(n.dataset.to)); }); }
  if(!('IntersectionObserver' in window)||reduce){ rc.classList.add('on','two'); return; }
  reset();
  new IntersectionObserver(function(es){ es.forEach(function(e){
    if(e.isIntersecting && e.intersectionRatio>=.45){ if(!rc.classList.contains('on')) play(); }
    else if(!e.isIntersecting){ reset(); }
  }); },{threshold:[0,.45]}).observe(rc);
});

/* Glass cursor */
(function(){
  var cur=document.querySelector('.cursor'); if(!cur||!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var x=innerWidth/2,y=innerHeight/2,cx=x,cy=y;
  addEventListener('mousemove',function(e){x=e.clientX;y=e.clientY;cur.classList.add('on');});
  document.addEventListener('mouseleave',function(){cur.classList.remove('on');});
  (function loop(){cx+=(x-cx)*.22;cy+=(y-cy)*.22;cur.style.transform='translate('+cx+'px,'+cy+'px)';requestAnimationFrame(loop);})();
  document.addEventListener('mouseover',function(e){var t=e.target;cur.classList.toggle('view',!!t.closest('a,button,[role="tab"],video'));cur.classList.toggle('navhover',!!t.closest('.nav nav a,.nav a'));});
})();
