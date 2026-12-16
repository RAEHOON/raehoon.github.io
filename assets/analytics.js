// Google Analytics 4: 방문 통계 + 클릭 이벤트
// 측정 ID(G-로 시작)를 아래 한 곳에만 넣으면 모든 페이지에 적용됩니다.
(function () {
  var GA_ID = 'G-XYNL3CZBTT';
  if (!/^G-[A-Z0-9]{6,}$/.test(GA_ID)) return;
  // 로컬 미리보기는 통계에서 제외
  if (!/(^|\.)raehoon\.com$/.test(location.hostname)) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(s);

  function text(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim().slice(0, 80) : ''; }

  // 어떤 앱·프로젝트의 어떤 링크가 눌렸는지 기록
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var card = a.closest('article, .product');
    var item = text(card && card.querySelector('h3')) || text(document.querySelector('h1')) || document.title;
    var label = text(a).replace(/[→←]/g, '').trim() || a.getAttribute('aria-label') || '';

    if (/(^|\/)projects\/[\w-]+\.html/.test(href) || (/^[\w-]+\.html$/.test(href) && /\/projects\//.test(location.pathname))) {
      window.gtag('event', 'project_detail_click', { item_name: item, link_text: label, link_url: a.href });
    } else if (/(^|\/)apps\/[\w-]+\.html/.test(href) || (/^[\w-]+\.html$/.test(href) && /\/apps\//.test(location.pathname))) {
      window.gtag('event', 'app_detail_click', { item_name: item, link_text: label, link_url: a.href });
    } else if (/^https?:/i.test(href) && a.hostname !== location.hostname) {
      var kind = /play\.google\.com/.test(a.hostname) ? 'play_store'
        : /github\.com/.test(a.hostname) ? 'github'
        : /youtu\.?be/.test(a.hostname) ? 'video' : 'site';
      window.gtag('event', 'app_link_click', { item_name: item, link_type: kind, link_text: label, link_url: a.href });
    } else if (/^mailto:/i.test(href)) {
      window.gtag('event', 'contact_click', { link_type: 'email', link_location: a.closest('.fab-contact') ? 'floating_button' : 'page' });
    }
  }, true);
})();
