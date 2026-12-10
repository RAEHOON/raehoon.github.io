// HOON'S 편의점 — 화면 모션 (GSAP + CSS 3D). GSAP이 없어도 내용은 모두 보인다.
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ── 3D 상품 상자 / 캔 만들기 ── */
  function buildBox(pack) {
    var ico = pack.querySelector('.ico');
    var box = document.createElement('div'); box.className = 'box3d';
    ['front', 'back', 'right', 'left', 'top', 'bottom'].forEach(function (f) {
      var face = document.createElement('i'); face.className = 'f-' + f; box.appendChild(face);
      if (f === 'front') {
        if (ico) face.appendChild(ico);
        var em = document.createElement('em'); em.textContent = pack.dataset.label || ''; face.appendChild(em);
      }
    });
    pack.textContent = ''; pack.appendChild(box);
  }

  function labelImage(pack, color) {
    var W = 640, H = 336, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (var i = -H; i < W; i += 46) { g.beginPath(); g.moveTo(i, H); g.lineTo(i + 22, H); g.lineTo(i + H + 22, 0); g.lineTo(i + H, 0); g.fill(); }
    var metal = g.createLinearGradient(0, 0, 0, 26); metal.addColorStop(0, '#f1f4f7'); metal.addColorStop(1, '#aab3bd');
    g.fillStyle = metal; g.fillRect(0, 0, W, 26); g.fillRect(0, H - 22, W, 22);
    var name = pack.dataset.label || '';
    var sym = document.getElementById(pack.dataset.icon || '');
    for (var k = 0; k < 2; k++) {
      var ox = k * W / 2;
      // 세로 이름 띠
      g.fillStyle = '#fff'; g.fillRect(ox + 62, 26, 78, H - 48);
      g.save(); g.translate(ox + 101, H / 2 + 2); g.rotate(-Math.PI / 2);
      g.fillStyle = '#131a2b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var size = 46; g.font = '800 ' + size + 'px Pretendard, sans-serif';
      while (g.measureText(name).width > H - 84 && size > 18) { size -= 2; g.font = '800 ' + size + 'px Pretendard, sans-serif'; }
      g.fillText(name, 0, 2);
      g.restore();
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 20px "Nanum Gothic Coding", monospace'; g.fillStyle = 'rgba(255,255,255,.92)';
      g.fillText('COLD APP', ox + 228, 252);
      g.fillText('355ml', ox + 228, 280);
      if (sym && window.Path2D) {
        g.save(); g.translate(ox + 228 - 55, 78); g.scale(2.3, 2.3);
        g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
        $('path,circle,rect,ellipse', sym).forEach(function (n) {
          var path;
          if (n.tagName === 'path') path = new Path2D(n.getAttribute('d'));
          else {
            path = new Path2D(); var a = function (q) { return parseFloat(n.getAttribute(q) || 0); };
            if (n.tagName === 'circle') path.arc(a('cx'), a('cy'), a('r'), 0, 7);
            else if (n.tagName === 'ellipse') path.ellipse(a('cx'), a('cy'), a('rx'), a('ry'), 0, 0, 7);
            else if (path.roundRect) path.roundRect(a('x'), a('y'), a('width'), a('height'), a('rx')); else path.rect(a('x'), a('y'), a('width'), a('height'));
          }
          g.stroke(path);
        });
        g.restore();
      }
    }
    return c.toDataURL('image/png');
  }

  var canCount = 0;
  function buildCan(pack) {
    var color = getComputedStyle(pack).getPropertyValue('--pc').trim() || '#2f7cf6';
    var N = 18, R = 40, circ = 2 * Math.PI * R, sw = circ / N;
    var can = document.createElement('div'); can.className = 'can3d';
    var spin = document.createElement('div'); spin.className = 'can-spin';
    spin.style.animationDelay = (-2.1 - 0.35 * (canCount++ % 4)) + 's';
    for (var i = 0; i < N; i++) {
      var s = document.createElement('i');
      s.style.transform = 'rotateY(' + (i * 360 / N) + 'deg) translateZ(' + (R - 0.6) + 'px)';
      s.style.backgroundPosition = (-i * sw).toFixed(2) + 'px 0';
      spin.appendChild(s);
    }
    var lid = document.createElement('div'); lid.className = 'can-lid';
    var shade = document.createElement('div'); shade.className = 'can-shade';
    can.appendChild(spin); can.appendChild(lid); can.appendChild(shade);
    var paint = function () { can.style.setProperty('--label', 'url(' + labelImage(pack, color) + ')'); };
    paint();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
    pack.textContent = ''; pack.appendChild(can);
  }

  $('.pack').forEach(function (pack) {
    try { (pack.dataset.pack === 'can' ? buildCan : buildBox)(pack); } catch (e) { /* 평면 아이콘 그대로 둔다 */ }
  });

  /* ── 카드 3D 기울기 ── */
  if (fine && !calm) {
    $('.tilt').forEach(function (el) {
      var max = el.classList.contains('badge') ? 10 : 5;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.classList.add('tilting');
        el.style.setProperty('--ry', ((x - 0.5) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - y) * 2 * max).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('tilting');
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ── 현재 코너 표시 ── */
  var spy = {};
  $('.topnav a[data-spy]').forEach(function (a) { spy[a.dataset.spy] = a; });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(spy).forEach(function (k) { spy[k].classList.toggle('on', k === en.target.id); });
        var on = spy[en.target.id];
        if (on && on.scrollIntoView && on.parentNode.parentNode.scrollWidth > on.parentNode.parentNode.clientWidth) {
          var ul = on.parentNode.parentNode; ul.scrollTo({ left: on.offsetLeft - ul.clientWidth / 2 + on.offsetWidth / 2, behavior: 'smooth' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(spy).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
    var top = document.getElementById('top');
    if (top) new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) Object.keys(spy).forEach(function (k) { spy[k].classList.remove('on'); });
    }, { rootMargin: '-45% 0px -50% 0px' }).observe(top);
  }

  /* ── 스크롤 등장 모션 ── */
  if (calm || !window.gsap || !window.ScrollTrigger) return;
  var gsap = window.gsap; gsap.registerPlugin(window.ScrollTrigger);

  if (document.documentElement.classList.contains('intro')) {
    gsap.from('.copy-inner > *', { y: 26, opacity: 0, duration: 0.8, stagger: 0.08, delay: 1.25, ease: 'power3.out', clearProps: 'transform,opacity' });
  }

  // 천장에 매달린 코너 안내판이 흔들리며 내려온다
  $('.hang').forEach(function (el) {
    gsap.from(el, { rotation: -9, y: -30, opacity: 0, duration: 1.5, ease: 'elastic.out(1,0.42)', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });

  // 안내 간판이 차례로 뒤집혀 켜진다
  gsap.from('.zone', { rotationX: -70, y: 30, opacity: 0, duration: 0.8, stagger: 0.09, ease: 'back.out(1.5)', clearProps: 'transform,opacity',
    scrollTrigger: { trigger: '.zones', start: 'top 86%', once: true } });

  // 상품이 진열대에 올라온다
  window.ScrollTrigger.batch('.reveal', {
    start: 'top 90%', once: true,
    onEnter: function (els) {
      // 키가 큰 성분표는 기울이면 화면 밖으로 크게 휘어 보여서 밀어 올리기만 한다
      var tall = els.filter(function (el) { return el.classList.contains('facts'); });
      var rest = els.filter(function (el) { return !el.classList.contains('facts'); });
      if (tall.length) gsap.from(tall, { y: 30, opacity: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity' });
      if (rest.length) gsap.from(rest, { y: 46, opacity: 0, rotationX: -14, transformPerspective: 900, duration: 0.85, stagger: 0.1, ease: 'power3.out', clearProps: 'transform,opacity' });
    }
  });

  // 성분표 줄이 차례로 찍힌다
  $('.facts dl').forEach(function (dl) {
    gsap.from(dl.children, { x: -18, opacity: 0, duration: 0.45, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity',
      scrollTrigger: { trigger: dl, start: 'top 90%', once: true } });
  });

  // 영수증 출력
  var receipt = document.querySelector('.receipt');
  if (receipt) {
    gsap.from(receipt, { yPercent: -100, duration: 2.2, ease: 'steps(22)', clearProps: 'transform',
      scrollTrigger: { trigger: '.receipt-wrap', start: 'top 78%', once: true } });
  }

  gsap.from('.bye', { letterSpacing: '0.4em', opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: '.outro', start: 'top 85%', once: true } });

  window.addEventListener('load', function () { window.ScrollTrigger.refresh(); });
})();
