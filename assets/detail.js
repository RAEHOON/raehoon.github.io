// 상세 페이지: 구조도(Mermaid) 그리기 + 목차 현재 위치 표시
import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.esm.min.mjs';

const pc = getComputedStyle(document.body).getPropertyValue('--pc').trim() || '#ff5a3c';
mermaid.initialize({
  startOnLoad: false,
  securityLevel: 'strict',
  theme: 'base',
  fontFamily: 'Pretendard, "Malgun Gothic", sans-serif',
  flowchart: { htmlLabels: true, curve: 'basis', padding: 12 },
  themeVariables: {
    fontSize: '14px',
    primaryColor: '#ffffff',
    primaryBorderColor: pc,
    primaryTextColor: '#131a2b',
    lineColor: '#5a6478',
    secondaryColor: '#eef2f1',
    tertiaryColor: '#f6f8f8',
    clusterBkg: '#eef2f1',
    clusterBorder: '#c4cdcb',
    edgeLabelBackground: '#f6f8f8'
  }
});
// 그린 뒤에는 원래 크기로 두고, 좁은 화면에서는 줄이지 않고 옆으로 넘겨 보게 한다
mermaid.run({ querySelector: 'pre.mermaid' }).then(() => {
  document.querySelectorAll('.diagram svg').forEach(svg => {
    const w = parseFloat(svg.style.maxWidth);
    if (!w) return;
    const box = svg.closest('.diagram');
    // 칸보다 넓으면 60%까지만 줄이고, 그래도 넘치면 옆으로 넘겨 보게 한다 (가운데부터 보이게)
    const shown = Math.min(w, Math.max(box.clientWidth - 24, w * 0.6));
    svg.style.width = shown + 'px';
    svg.style.maxWidth = 'none';
    box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
  });
}).catch(() => {});

const links = [...document.querySelectorAll('.d-toc a')];
const secs = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window && secs.length) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-30% 0px -60% 0px' });
  secs.forEach(s => io.observe(s));
}
