// The landing page's background: a grid of faint tiles that tilt towards the pointer. Here it covers the whole window,
// sits behind the page, and stays still while the page scrolls.
(function () {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var layer = document.createElement('div');
  layer.className = 'bg-tiles';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden;perspective:900px';
  document.body.prepend(layer);
  // the tiles stay on for the whole page; the text sits on a frosted strip (see depop.css)
  var sz = 70, tiles = [], mx = -999, my = -999, live = false;
  function build() {
    layer.textContent = ''; tiles = [];
    for (var y = 0; y < innerHeight; y += sz) for (var x = 0; x < innerWidth; x += sz) {
      var t = document.createElement('i');
      t.style.cssText = 'position:absolute;left:' + (x + 4) + 'px;top:' + (y + 4) + 'px;width:' + (sz - 8) + 'px;height:' + (sz - 8) + 'px;border-radius:12px;background:rgba(0,0,0,.008);transition:transform .5s cubic-bezier(.25,1,.5,1),background .5s';
      layer.appendChild(t); tiles.push([t, x + sz / 2, y + sz / 2, false]);
    }
  }
  build();
  addEventListener('resize', build);
  addEventListener('mousemove', function (e) { mx = e.clientX; my = e.clientY; if (!live) { live = true; requestAnimationFrame(frame); } }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = my = -999; });
  function frame() {
    var any = false;
    for (var i = 0; i < tiles.length; i++) {
      var o = tiles[i], dx = mx - o[1], dy = my - o[2], d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - d / 240);
      if (k) {
        any = true; o[3] = true;
        o[0].style.transform = 'rotateX(' + (-dy / d * k * 13) + 'deg) rotateY(' + (dx / d * k * 13) + 'deg) scale(' + (1 - k * .06) + ')';
        o[0].style.background = 'rgba(150,124,239,' + (.008 + k * .045) + ')';
      } else if (o[3]) {
        o[3] = false; o[0].style.transform = 'none'; o[0].style.background = 'rgba(0,0,0,.008)';
      }
    }
    if (any || mx > -900) requestAnimationFrame(frame); else live = false;
  }
})();
