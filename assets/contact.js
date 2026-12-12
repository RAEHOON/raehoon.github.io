// 오른쪽 아래 떠 있는 "연락하기" 버튼: 누르면 이메일 주소가 바로 뜹니다.
// 이메일을 바꾸려면 아래 EMAIL 한 곳만 수정하면 모든 페이지에 적용됩니다.
(function () {
  var EMAIL = 'danielhoonten@naver.com';
  if (document.querySelector('.fab-contact')) return;

  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params || {});
  }

  var root = document.createElement('div');
  root.className = 'fab-contact';
  root.innerHTML =
    '<div class="fab-card" id="fab-card" role="dialog" aria-label="연락처" hidden>' +
      '<button type="button" class="fab-close" aria-label="닫기">×</button>' +
      '<p class="fab-eyebrow">CALL · 사장님 호출</p>' +
      '<p class="fab-title">편하게 연락 주세요</p>' +
      '<p class="fab-email"></p>' +
      '<div class="fab-actions">' +
        '<button type="button" class="fab-copy">주소 복사</button>' +
        '<a class="fab-mail">메일 보내기</a>' +
      '</div>' +
      '<p class="fab-status" role="status" aria-live="polite"></p>' +
    '</div>' +
    '<button type="button" class="fab-btn" aria-expanded="false" aria-controls="fab-card">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M3 6.5h18v11H3zM3.5 7l8.5 6.5L20.5 7"/></svg>' +
      '<span>연락하기</span>' +
    '</button>';

  var card = root.querySelector('.fab-card');
  var btn = root.querySelector('.fab-btn');
  var copyBtn = root.querySelector('.fab-copy');
  var mail = root.querySelector('.fab-mail');
  var status = root.querySelector('.fab-status');
  root.querySelector('.fab-email').textContent = EMAIL;
  mail.href = 'mailto:' + EMAIL;

  function setOpen(open) {
    card.hidden = !open;
    root.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) { status.textContent = ''; copyBtn.textContent = '주소 복사'; }
  }

  btn.addEventListener('click', function () {
    var open = card.hidden;
    setOpen(open);
    if (open) track('contact_button_click', { page_path: location.pathname });
  });
  root.querySelector('.fab-close').addEventListener('click', function () { setOpen(false); btn.focus(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !card.hidden) { setOpen(false); btn.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (!card.hidden && !root.contains(e.target)) setOpen(false);
  });

  function fallbackCopy() {
    var ta = document.createElement('textarea');
    ta.value = EMAIL;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    ta.remove();
    return ok;
  }
  function copied(ok) {
    if (ok) {
      copyBtn.textContent = '복사 완료 ✓';
      status.textContent = '이메일 주소를 복사했어요.';
      track('contact_email_copy', { page_path: location.pathname });
    } else {
      status.textContent = '복사가 안 되면 주소를 길게 눌러 복사해 주세요.';
    }
  }
  copyBtn.addEventListener('click', function () {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(EMAIL).then(function () { copied(true); }, function () { copied(fallbackCopy()); });
    } else {
      copied(fallbackCopy());
    }
  });

  document.body.appendChild(root);

  // 계산대(연락처)나 맨 아래 인사말이 보일 때는 겹치지 않게 숨김
  if ('IntersectionObserver' in window) {
    var targets = [document.getElementById('contact'), document.querySelector('footer.outro')].filter(Boolean);
    var seen = new Set();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { en.isIntersecting ? seen.add(en.target) : seen.delete(en.target); });
      var hide = seen.size > 0;
      root.classList.toggle('is-away', hide);
      if (hide && !card.hidden) setOpen(false);
    }, { threshold: 0.25 });
    targets.forEach(function (t) { io.observe(t); });
  }
})();
