// 앱 상세 페이지: 스크린샷 크게 보기 + 유튜브 시연 영상(누르면 재생) + 목차 현재 위치
(function () {
  // 스크린샷 크게 보기
  var shots = [].slice.call(document.querySelectorAll('.shot button'));
  if (shots.length) {
    var lb = document.createElement('div');
    lb.className = 'lb';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-label', '스크린샷 크게 보기');
    lb.innerHTML = '<img alt=""><p></p><button class="x" aria-label="닫기">✕</button><button class="pv" aria-label="이전">‹</button><button class="nx" aria-label="다음">›</button>';
    document.body.appendChild(lb);
    var img = lb.querySelector('img'), cap = lb.querySelector('p'), cur = 0;
    var show = function (i) {
      cur = (i + shots.length) % shots.length;
      var s = shots[cur].querySelector('img');
      img.src = s.currentSrc || s.src;
      img.alt = s.alt;
      var fc = shots[cur].parentNode.querySelector('figcaption');
      cap.textContent = fc ? fc.textContent : s.alt;
    };
    var close = function () { lb.classList.remove('on'); document.body.style.overflow = ''; };
    shots.forEach(function (b, i) {
      b.addEventListener('click', function () { show(i); lb.classList.add('on'); document.body.style.overflow = 'hidden'; });
    });
    lb.querySelector('.x').addEventListener('click', close);
    lb.querySelector('.pv').addEventListener('click', function () { show(cur - 1); });
    lb.querySelector('.nx').addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
  }

  // 유튜브: 처음엔 썸네일만, 누르면 그 자리에서 재생
  [].slice.call(document.querySelectorAll('.yt[data-id]')).forEach(function (b) {
    var id = b.getAttribute('data-id');
    b.style.backgroundImage = 'url(https://i.ytimg.com/vi/' + id + '/hqdefault.jpg)';
    b.addEventListener('click', function () {
      if (b.querySelector('iframe')) return;
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      f.title = b.getAttribute('aria-label') || '시연 영상';
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      b.innerHTML = '';
      b.appendChild(f);
      if (window.gtag) window.gtag('event', 'app_video_play', { item_name: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : '', video_id: id });
    });
  });

  // 목차 현재 위치
  var links = [].slice.call(document.querySelectorAll('.d-toc a'));
  var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); }).filter(Boolean);
  if ('IntersectionObserver' in window && secs.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id); });
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    secs.forEach(function (s) { io.observe(s); });
  }
})();
