// HOON'S 편의점 3D 매장 (Three.js)
// p: 0 = 밤거리에서 본 매장 외관, 1 = 지붕을 연 매장 안내도.
// 스크롤이 문턱을 넘으면 전환이 시간에 따라 끝까지 재생된다 (중간에 멈춰 보이지 않게).
import * as THREE from 'three';

const root = document.documentElement;
const canvas = document.getElementById('store3d');
const stage = document.querySelector('.stage');
const track = document.querySelector('.stage-3d');
const pinBox = document.querySelector('.stage-pin');

try {
  if (canvas && track && root.classList.contains('has-3d')) start();
} catch (err) {
  console.error('[store3d]', err);
  root.classList.remove('has-3d');
}

function start() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 220);

  /* ───────── helpers ───────── */
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (v, a, b) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const matCache = new Map();
  const M = (color) => {
    if (!matCache.has(color)) matCache.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.82 }));
    return matCache.get(color);
  };
  const glowMat = (color, intensity = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.6 });
  const asMat = (m) => (typeof m === 'number' ? M(m) : m);
  function box(parent, w, h, d, material, x, y, z, shadow = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), asMat(material));
    mesh.position.set(x, y, z); mesh.castShadow = shadow; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  function cyl(parent, rTop, rBot, h, material, x, y, z, seg = 20) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), asMat(material));
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
    parent.add(mesh); return mesh;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function gridTex(bg, line, px = 128) {
    const t = canvasTex(px, px, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, px, px);
      g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, px, px);
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function roundedRect(w, h, r) {
    const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return new THREE.ShapeGeometry(s);
  }

  // 진열 상품은 InstancedMesh 두 개(상자, 캔)로 모아서 그린다
  const stock = { box: [], can: [] };
  const put = (kind, x, y, z, sx, sy, sz, color) => stock[kind].push({ x, y, z, sx, sy, sz, color });

  const C = { mint: 0x17c6a1, tomato: 0xff5a3c, blue: 0x2f7cf6, amber: 0xffb300, pink: 0xf0569b, yellow: 0xffd83a,
    wall: 0xf3f5f7, white: 0xffffff, navy: 0x1b2136, frame: 0x1c2238, metal: 0xc9d1d6 };

  /* ───────── 바닥(디오라마 받침) ───────── */
  const world = new THREE.Group(); scene.add(world);
  box(world, 17.4, 0.6, 14, 0x161d38, 0, -0.36, 0);
  const pave = new THREE.MeshStandardMaterial({ map: gridTex('#353f61', '#2b3452'), roughness: 0.95 });
  pave.map.repeat.set(8.7, 7);
  box(world, 17.4, 0.08, 14, [M(0x2b3452), M(0x2b3452), pave, M(0x2b3452), M(0x2b3452), M(0x2b3452)], 0, -0.02, 0);
  box(world, 17.36, 0.1, 0.45, 0x55618a, 0, -0.01, 6.78);
  for (let i = 0; i < 5; i++) box(world, 1.1, 0.012, 0.5, 0x6d7aa6, -6.6 + i * 3.3, 0.026, 6.1, false);

  const store = new THREE.Group(); store.position.set(0, 0.02, -1.3); world.add(store);
  const FY = 0.1; // 매장 바닥 높이
  const WH = 3.2; // 벽 높이

  const floorMat = new THREE.MeshStandardMaterial({ map: gridTex('#f1f4f4', '#d9e0df'), roughness: 0.7 });
  floorMat.map.repeat.set(10, 7);
  // 바닥과 벽은 서로 맞닿기만 하고 같은 평면에 겹치지 않게 치수를 잡는다 (겹치면 그 면이 떨려 보인다)
  box(store, 10.2, 0.1, 7.36, [M(0xd9e0df), M(0xd9e0df), floorMat, M(0xd9e0df), M(0xd9e0df), M(0xd9e0df)], 0, 0.05, 0);

  /* ───────── 벽 ───────── */
  box(store, 10.2, WH - 0.012, 0.2, C.wall, 0, (WH - 0.012) / 2, -3.6);
  box(store, 0.2, WH, 7.4, C.wall, -5.2, WH / 2, 0);
  box(store, 10.2, 0.3, 0.03, C.mint, 0, 2.95, -3.485, false);
  box(store, 0.03, 0.3, 7.0, C.mint, -5.085, 2.95, 0, false);

  const rightG = new THREE.Group(); rightG.position.set(5.2, 0, 0); store.add(rightG);
  box(rightG, 0.2, WH, 7.4, C.wall, 0, WH / 2, 0);

  const frontG = new THREE.Group(); frontG.position.set(0, 0, 3.6); store.add(frontG);
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.2, depthWrite: false });
  // 앞벽은 옆벽 끝면보다 1cm 안쪽에 둔다 (면이 이어 붙은 자리에 실금이 보이지 않게)
  box(frontG, 5.8, 0.45, 0.19, C.wall, -2.2, 0.225, -0.005);
  box(frontG, 2.2, 0.45, 0.19, C.wall, 4.0, 0.225, -0.005);
  box(frontG, 10.2, 0.7, 0.19, C.wall, 0, 2.85, -0.005);
  box(frontG, 5.9, 2.05, 0.04, glass, -2.25, 1.475, 0, false).renderOrder = 5;
  box(frontG, 2.3, 2.05, 0.04, glass, 4.05, 1.475, 0, false).renderOrder = 5;
  box(frontG, 5.9, 0.16, 0.05, C.mint, -2.25, 1.0, 0.01, false);
  box(frontG, 2.3, 0.16, 0.05, C.mint, 4.05, 1.0, 0.01, false);
  // 양 끝 기둥은 옆벽 안쪽 면(±5.1)과 같은 평면에 놓이면 면이 겹쳐 깜빡이므로 조금 안으로 들인다
  for (const x of [-5.04, -3.68, -2.21, -0.74, 0.7, 2.9, 4.03, 5.04]) box(frontG, 0.1, 2.05, 0.16, C.frame, x, 1.475, 0);
  const doors = [];
  for (const side of [-1, 1]) {
    const d = new THREE.Group(); d.position.set(1.8 + side * 0.55, 0, 0.1); frontG.add(d);
    box(d, 1.08, 2.36, 0.04, glass, 0, 1.3, 0, false).renderOrder = 5;
    box(d, 1.08, 0.1, 0.07, C.frame, 0, 0.17, 0);
    box(d, 1.08, 0.1, 0.07, C.frame, 0, 2.44, 0);
    box(d, 0.07, 2.36, 0.07, C.frame, -side * 0.5, 1.3, 0);
    box(d, 1.0, 0.14, 0.05, C.mint, 0, 1.0, 0, false);
    doors.push({ g: d, side });
  }

  /* ───────── 지붕 + 간판 (안내도에서 열린다) ───────── */
  const roofG = new THREE.Group(); store.add(roofG);
  const roofMats = [];
  const RM = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, transparent: true, ...opts }); roofMats.push(m); return m; };
  const roofSlab = box(roofG, 11, 0.24, 7.9, RM(0xe3e8ec), 0, 3.32, 0);
  box(roofG, 1.7, 0.6, 1.1, RM(C.metal), -3.2, 3.74, -1.7);
  box(roofG, 1.0, 0.4, 0.9, RM(C.metal), 2.6, 3.64, -2.2);
  const tube = RM(0xffffff, { emissive: 0xf2fbff, emissiveIntensity: 1.6 });
  box(roofG, 7.4, 0.05, 0.3, tube, -0.6, 3.17, -1.2, false);
  box(roofG, 7.4, 0.05, 0.3, tube, -0.6, 3.17, 1.5, false);

  const signCanvas = document.createElement('canvas'); signCanvas.width = 2048; signCanvas.height = 176;
  const signTex = new THREE.CanvasTexture(signCanvas); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 8;
  function drawSign() {
    const g = signCanvas.getContext('2d'); const w = 2048, h = 176;
    g.fillStyle = '#17c6a1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0fae8d'; g.fillRect(0, h - 22, w, 22);
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
    g.font = '400 124px "Black Han Sans","Pretendard",sans-serif'; g.textAlign = 'left';
    g.fillText("HOON'S", 96, h / 2 - 6);
    const x = 96 + g.measureText("HOON'S").width + 34;
    g.font = '800 74px "Pretendard",sans-serif'; g.fillStyle = '#04261f';
    g.fillText('편의점', x, h / 2 - 2);
    g.fillStyle = '#04261f'; g.beginPath(); g.roundRect(w - 520, 34, 424, 100, 50); g.fill();
    g.fillStyle = '#ffd83a'; g.font = '400 62px "Black Han Sans","Pretendard",sans-serif'; g.textAlign = 'center';
    g.fillText('OPEN 24H', w - 308, h / 2);
    signTex.needsUpdate = true;
  }
  drawSign();
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('124px "Black Han Sans"'), document.fonts.load('800 74px "Pretendard"')]).then(drawSign, () => {});
  }
  const signFace = RM(0xffffff, { map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.85 });
  const signSide = RM(0x0fae8d);
  // 간판은 지붕 판보다 조금 넓게 (옆면이 같은 평면에 겹치지 않게)
  box(roofG, 11.08, 0.95, 0.3, [signSide, signSide, signSide, signSide, signFace, signSide], 0, 3.0, 3.87);

  const glowTex = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x38f0c8, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  signGlow.scale.set(15, 4.2, 1); signGlow.position.set(0, 3.1, 4.3); signGlow.renderOrder = 10; roofG.add(signGlow);

  /* ───────── B 냉장고 (만든 앱 4종) ───────── */
  const appCols = [0x2f7cf6, 0x7a5cff, 0x1fae6b, 0xf0569b];
  box(store, 5.8, 2.5, 0.5, C.navy, -2.05, FY + 1.25, -3.2);
  box(store, 5.84, 0.3, 0.95, 0x151a2c, -2.05, FY + 2.36, -2.98);
  box(store, 5.84, 0.2, 0.95, 0x151a2c, -2.05, FY + 0.1, -2.98);
  box(store, 5.6, 0.07, 0.03, glowMat(0x8fd8ff, 2.2), -2.05, FY + 2.26, -2.495, false);
  for (let b = 0; b <= 4; b++) box(store, 0.08, 2.0, 0.42, 0x151a2c, -4.95 + b * 1.45, FY + 1.2, -2.74);
  for (let b = 0; b < 4; b++) {
    const cx = -4.95 + 0.725 + b * 1.45;
    box(store, 1.37, 2.0, 0.02, glowMat(0xd4f0ff, 0.75), cx, FY + 1.2, -2.94, false);
    for (let l = 0; l < 4; l++) {
      const y = FY + 0.2 + l * 0.5;
      if (l) box(store, 1.37, 0.03, 0.38, C.white, cx, y, -2.75, false);
      for (let k = 0; k < 5; k++) {
        const shade = new THREE.Color(appCols[b]).lerp(new THREE.Color(0xffffff), (k + l) % 3 === 0 ? 0.45 : 0);
        put('can', cx - 0.5 + k * 0.25, y + 0.16, -2.75, 0.1, 0.28, 0.1, shade);
      }
    }
  }

  /* ───────── A 주력 진열대 (실무 프로젝트 4종) ───────── */
  const workCols = [0xff5a3c, 0xff9a1f, 0x16b3a6, 0x2e9e5b];
  const ax = -1.7, az = 0.55;
  box(store, 3.8, 0.22, 1.2, 0xf7f9f9, ax, FY + 0.11, az);
  box(store, 3.8, 1.5, 0.08, 0xf7f9f9, ax, FY + 0.97, az);
  box(store, 3.9, 0.07, 0.34, C.tomato, ax, FY + 1.76, az);
  for (const sx of [-1.94, 1.94]) box(store, 0.08, 1.75, 1.2, C.tomato, ax + sx, FY + 0.875, az);
  for (const side of [-1, 1]) {
    for (let l = 0; l < 3; l++) {
      const y = FY + 0.22 + l * 0.5;
      if (l) box(store, 3.8, 0.04, 0.5, C.white, ax, y, az + side * 0.31, false);
      for (let k = 0; k < 12; k++) {
        const col = new THREE.Color(workCols[Math.floor(k / 3)]).offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
        const h = 0.26 + rnd() * 0.1;
        put('box', ax - 1.65 + k * 0.3, y + h / 2 + 0.02, az + side * 0.34, 0.23, h, 0.2, col);
      }
    }
  }

  /* ───────── C 원재료 코너 (기술 스택 10분류) ───────── */
  const skillCols = [0xffb300, 0xff7a45, 0x17c6a1, 0x2f7cf6, 0x7a5cff, 0xf0569b, 0x1fae6b, 0xffd83a, 0x26c6da, 0xff5a3c];
  const cz = 0.3;
  box(store, 0.08, 2.1, 5.4, 0xf7f9f9, -5.05, FY + 1.05, cz);
  box(store, 0.55, 0.2, 5.4, 0xf7f9f9, -4.8, FY + 0.1, cz);
  box(store, 0.6, 0.08, 5.45, C.amber, -4.8, FY + 2.12, cz);
  for (let l = 0; l < 4; l++) {
    const y = FY + 0.2 + l * 0.48;
    if (l) box(store, 0.5, 0.04, 5.4, C.white, -4.78, y, cz, false);
    for (let k = 0; k < 20; k++) {
      const col = new THREE.Color(skillCols[Math.floor(k / 2)]);
      const z = cz - 2.56 + k * 0.27;
      if ((l + Math.floor(k / 2)) % 2) put('can', -4.74, y + 0.15, z, 0.09, 0.26, 0.09, col);
      else put('box', -4.74, y + 0.16, z, 0.3, 0.28, 0.2, col);
    }
  }

  /* ───────── D 계산대 (경력 · 연락) ───────── */
  box(store, 0.8, 0.95, 2.9, 0xf2f4f5, 3.3, FY + 0.475, -1.9);
  box(store, 0.92, 0.06, 3.0, 0x2a3350, 3.3, FY + 0.98, -1.9);
  box(store, 0.02, 0.3, 2.9, C.pink, 2.89, FY + 0.62, -1.9, false);
  box(store, 1.45, 0.95, 0.7, 0xf2f4f5, 4.42, FY + 0.475, -0.8);
  box(store, 1.5, 0.06, 0.82, 0x2a3350, 4.42, FY + 0.98, -0.8);
  box(store, 0.5, 0.3, 0.55, C.navy, 3.32, FY + 1.16, -1.5);
  const till = box(store, 0.05, 0.34, 0.44, glowMat(0x7ff3d7, 1.1), 3.42, FY + 1.5, -1.5, false); till.rotation.z = -0.25;
  box(store, 0.14, 0.26, 0.02, C.white, 3.2, FY + 1.42, -1.14, false);
  box(store, 0.5, 0.62, 0.48, 0x3a4466, 3.34, FY + 1.32, -2.75);
  for (let k = 0; k < 3; k++) put('can', 3.2 + k * 0.14, FY + 1.11, -2.3, 0.06, 0.16, 0.06, new THREE.Color(0xffffff));
  box(store, 1.4, 1.9, 0.34, 0xf7f9f9, 4.35, FY + 0.95, -3.32);
  for (let l = 0; l < 3; l++) for (let k = 0; k < 6; k++) {
    put('box', 3.82 + k * 0.21, FY + 0.6 + l * 0.52, -3.12, 0.17, 0.26, 0.1, new THREE.Color([C.pink, C.yellow, C.mint, C.blue][(k + l) % 4]));
  }

  /* ───────── 점장 ───────── */
  const clerk = new THREE.Group(); clerk.position.set(1.8, FY, 1.75); store.add(clerk);
  const skin = M(0xffd9b8), shirt = M(0xffffff), dark = M(0x1c2233);
  cyl(clerk, 0.09, 0.09, 0.52, 0x27304d, -0.12, 0.26, 0, 10);
  cyl(clerk, 0.09, 0.09, 0.52, 0x27304d, 0.12, 0.26, 0, 10);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.44, 6, 16), shirt); torso.position.y = 0.98; torso.castShadow = true; clerk.add(torso);
  box(clerk, 0.44, 0.56, 0.1, C.mint, 0, 0.92, 0.245);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 18), skin); head.position.y = 1.64; head.castShadow = true; clerk.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.275, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), dark); hair.position.set(0, 1.66, -0.02); hair.rotation.x = -0.25; clerk.add(hair);
  cyl(clerk, 0.27, 0.28, 0.09, C.mint, 0, 1.86, 0, 20);
  box(clerk, 0.36, 0.03, 0.22, C.mint, 0, 1.83, 0.3);
  for (const ex of [-0.09, 0.09]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), dark); e.position.set(ex, 1.65, 0.245); clerk.add(e); }
  const armGeo = new THREE.CapsuleGeometry(0.075, 0.36, 4, 10);
  const armL = new THREE.Mesh(armGeo, shirt); armL.position.set(-0.37, 0.98, 0); armL.rotation.z = -0.18; armL.castShadow = true; clerk.add(armL);
  const armPivot = new THREE.Group(); armPivot.position.set(0.34, 1.2, 0); clerk.add(armPivot);
  const armR = new THREE.Mesh(armGeo, shirt); armR.position.y = 0.26; armR.castShadow = true; armPivot.add(armR);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), skin); hand.position.y = 0.5; armPivot.add(hand);
  armPivot.rotation.z = -0.5;

  box(store, 1.9, 0.03, 1.0, 0x12ab8b, 1.8, FY + 0.015, 2.95, false);

  /* ───────── 진열 상품 InstancedMesh ───────── */
  const dummy = new THREE.Object3D();
  function instanced(geo, list) {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), list.length);
    list.forEach((it, i) => {
      dummy.position.set(it.x, it.y, it.z); dummy.scale.set(it.sx, it.sy, it.sz); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix); mesh.setColorAt(i, it.color);
    });
    mesh.castShadow = true; mesh.receiveShadow = true; store.add(mesh);
  }
  instanced(new THREE.BoxGeometry(1, 1, 1), stock.box);
  instanced(new THREE.CylinderGeometry(1, 1, 1, 14), stock.can);

  /* ───────── 코너 바닥 표시 + 이름표 위치 ───────── */
  const zones = {
    owner: { color: C.mint, rect: [2.7, 2.3, 1.8, 2.2], pin: [1.8, 2.25, 1.75] },
    a: { color: C.tomato, rect: [4.7, 2.5, ax, az], pin: [ax, 2.05, az] },
    b: { color: C.blue, rect: [6.0, 0.95, -2.05, -2.0], pin: [-2.05, 2.85, -2.9] },
    c: { color: C.amber, rect: [0.85, 5.5, -4.05, cz], pin: [-4.8, 2.4, 1.3] },
    d: { color: C.pink, rect: [2.3, 3.4, 4.05, -1.75], pin: [3.5, 1.75, -1.7] },
  };
  for (const key in zones) {
    const z = zones[key];
    const m = new THREE.Mesh(roundedRect(z.rect[0], z.rect[1], 0.3), new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(z.rect[2], FY + 0.012, z.rect[3]); store.add(m);
    z.decal = m; z.anchor = new THREE.Vector3(z.pin[0], z.pin[1], z.pin[2]); z.heat = 0;
    z.el = document.querySelector(`.pin[data-zone="${key}"]`);
    if (z.el) {
      const on = () => { hot = key; }, off = () => { if (hot === key) hot = null; };
      z.el.addEventListener('pointerenter', on); z.el.addEventListener('pointerleave', off);
      z.el.addEventListener('focus', on); z.el.addEventListener('blur', off);
    }
  }
  let hot = null;

  /* ───────── 매장 밖 소품 ───────── */
  // 파라솔 테이블
  const para = new THREE.Group(); para.position.set(-5.9, 0.02, 4.6); world.add(para);
  cyl(para, 0.6, 0.6, 0.06, C.white, 0, 0.72, 0, 24);
  cyl(para, 0.05, 0.05, 2.5, C.metal, 0, 1.25, 0, 8);
  cyl(para, 0.3, 0.34, 0.06, 0x8a93a8, 0, 0.03, 0, 16);
  const stripeTex = canvasTex(256, 8, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#17c6a1'; g.fillRect(i * 32, 0, 32, 8); } });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 8, 1, true), new THREE.MeshStandardMaterial({ map: stripeTex, side: THREE.DoubleSide, roughness: 0.9 }));
  canopy.position.y = 2.45; canopy.castShadow = true; para.add(canopy);
  for (const [sx, sz, col] of [[0.95, 0.25, C.blue], [-0.7, 0.7, C.tomato], [-0.35, -0.9, C.blue]]) cyl(para, 0.2, 0.17, 0.45, col, sx, 0.225, sz, 12);
  cyl(para, 0.07, 0.07, 0.2, 0x1fae6b, 0.15, 0.85, 0.1, 10);
  cyl(para, 0.07, 0.07, 0.2, C.tomato, -0.2, 0.85, -0.12, 10);

  // 아이스크림 냉동고
  box(world, 1.7, 0.8, 0.8, C.white, -3.3, 0.42, 2.82);
  box(world, 1.72, 0.16, 0.82, C.mint, -3.3, 0.3, 2.82, false);
  box(world, 1.56, 0.04, 0.66, glowMat(0xbfeaff, 0.5), -3.3, 0.83, 2.82, false);
  // 입간판
  for (const s of [-1, 1]) { const b = box(world, 0.7, 1.0, 0.05, C.yellow, 4.2, 0.5, 3.75 + s * 0.16); b.rotation.x = -s * 0.3; }
  // 분리수거함, 화분, 택배 상자
  box(world, 0.45, 0.72, 0.45, C.blue, 4.55, 0.38, 2.68);
  box(world, 0.45, 0.72, 0.45, 0x8a93a8, 5.08, 0.38, 2.68);
  for (const px of [0.15, -0.6]) {
    cyl(world, 0.2, 0.15, 0.34, 0xd9825f, px - 0.2, 0.19, 2.75, 12);
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), M(0x1fae6b)); bush.position.set(px - 0.2, 0.6, 2.75); bush.castShadow = true; world.add(bush);
  }
  box(world, 0.9, 0.6, 0.7, 0xc99a66, 6.5, 0.32, 0.2);
  const cb = box(world, 0.7, 0.5, 0.6, 0xd4a877, 6.45, 0.87, 0.25); cb.rotation.y = 0.3;
  box(world, 0.6, 0.45, 0.5, 0xc99a66, 6.6, 0.245, 1.1);
  // 가로등
  cyl(world, 0.07, 0.09, 4.5, 0x2a3350, 7.6, 2.25, 5.0, 10);
  box(world, 1.2, 0.08, 0.08, 0x2a3350, 7.05, 4.46, 5.0);
  box(world, 0.6, 0.1, 0.3, glowMat(0xffe2a8, 2.4), 6.6, 4.38, 5.0, false);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd28a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  lampGlow.scale.set(3.4, 3.4, 1); lampGlow.position.set(6.6, 4.3, 5.0); lampGlow.renderOrder = 10; world.add(lampGlow);
  const lamp = new THREE.PointLight(0xffd9a0, 26, 13, 2); lamp.position.set(6.6, 4.0, 5.0); world.add(lamp);

  // 유리창에서 새어 나오는 빛
  const spillTex = canvasTex(64, 64, (g) => {
    const r = g.createLinearGradient(0, 0, 0, 64);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 3.6), new THREE.MeshBasicMaterial({ map: spillTex, color: 0xcfeeff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.035, 4.2); spill.renderOrder = 4; world.add(spill);

  /* ───────── 조명 ───────── */
  const hemi = new THREE.HemisphereLight(0xa9bcff, 0x1a2038, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xdfe8ff, 1.2); sun.position.set(9, 16, 10); sun.castShadow = true;
  const small = Math.min(innerWidth, innerHeight) < 700;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  const in1 = new THREE.PointLight(0xf2fbff, 34, 16, 2); in1.position.set(-2.4, 2.9, 0.4); store.add(in1);
  const in2 = new THREE.PointLight(0xf2fbff, 30, 16, 2); in2.position.set(2.8, 2.9, 0.6); store.add(in2);

  /* ───────── 카메라 · 스크롤 ───────── */
  let W = 1, H = 1, wide = true;
  function resize() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; wide = W >= 900;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, wide ? 2 : 1.75));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    dirty = true;
  }
  let pTarget = 0, p = 0, dirty = true, visible = true;
  function readScroll() {
    const r = track.getBoundingClientRect();
    const span = Math.max(1, r.height - innerHeight);
    const raw = clamp01(-r.top / span);
    if (raw > 0.14) pTarget = 1; else if (raw < 0.06) pTarget = 0;
  }
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });
  addEventListener('scroll', readScroll, { passive: true });
  addEventListener('resize', () => { resize(); readScroll(); });
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { rootMargin: '80px' }).observe(pinBox);

  const T0 = new THREE.Vector3(0, 1.7, 0.4), T1 = new THREE.Vector3(0, 0.5, -0.9), target = new THREE.Vector3();
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(15));
  const v = new THREE.Vector3();
  let lastP = -1, mapMode = false, lastT = 0;
  const DURATION = 1.7; // 전환에 걸리는 시간(초)

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible || document.hidden) return;
    const t = now / 1000;
    const dt = Math.min(0.12, Math.max(0, t - lastT)); lastT = t;
    if (calm) p = pTarget;
    else if (p < pTarget) p = Math.min(pTarget, p + dt / DURATION);
    else if (p > pTarget) p = Math.max(pTarget, p - dt / DURATION);
    mouse.x += (mouse.tx - mouse.x) * 0.05; mouse.y += (mouse.ty - mouse.y) * 0.05;

    if (Math.abs(p - lastP) > 0.0005) {
      lastP = p;
      stage.style.setProperty('--p', p.toFixed(4));
      const m = p > 0.45;
      if (m !== mapMode) { mapMode = m; stage.classList.toggle('is-map', m); }
    }

    const e = smooth(p, 0.04, 0.8);
    // 화면 안에서 매장이 놓일 자리 (가로 화면: 오른쪽, 세로 화면: 아래쪽)
    const fracW = wide ? lerp(0.5, 0.56, e) : 0.98;
    const fracH = wide ? 0.82 : lerp(0.5, 0.56, e);
    const cx = wide ? lerp(0.735, 0.7, e) : 0.5;
    const cy = wide ? lerp(0.52, 0.56, e) : lerp(0.6, 0.62, e);
    const needW = lerp(17.5, wide ? 16.5 : 12.6, e), needH = lerp(8.2, 13.5, e);
    const dist = Math.max(needH / (2 * tanHalf * fracH), needW / (2 * tanHalf * camera.aspect * fracW));
    const sway = calm ? 0 : Math.sin(t * 0.3) * 0.045;
    const az = lerp(0.5, 0.62, e) + sway + (wide ? mouse.x * 0.07 : 0);
    const el = lerp(0.2, 0.9, e) - (wide ? mouse.y * 0.03 : 0);
    target.lerpVectors(T0, T1, e);
    camera.position.set(target.x + dist * Math.sin(az) * Math.cos(el), target.y + dist * Math.sin(el), target.z + dist * Math.cos(az) * Math.cos(el));
    camera.lookAt(target);
    // 깊이 정밀도를 매장 주변에 모은다 (얇게 겹친 면이 떨리지 않게)
    camera.near = Math.max(1, dist - 26); camera.far = dist + 40;
    camera.setViewOffset(W, H, -(cx - 0.5) * W, -(cy - 0.5) * H, W, H);
    camera.updateMatrixWorld();

    // 지붕이 열리고, 앞·오른쪽 벽이 내려간다
    const r = smooth(p, 0.1, 0.46);
    roofG.visible = r < 0.995;
    if (roofG.visible) {
      roofG.position.y = r * 4.5;
      for (const m of roofMats) { m.opacity = 1 - r; m.depthWrite = r < 0.05; }
      signGlow.material.opacity = 0.32 * (1 - r);
      roofSlab.castShadow = r < 0.3;
    }
    const s = smooth(p, 0.26, 0.6);
    frontG.scale.y = rightG.scale.y = lerp(1, 0.035, s);
    spill.material.opacity = 0.4 * (1 - s);

    // 자동문
    // 가만히 있을 때는 20초쯤에 한 번만 천천히 열렸다 닫힌다
    const idle = calm ? 0 : smooth(Math.sin(t * 0.3), 0.82, 0.97);
    const open = Math.max(idle, smooth(p, 0.01, 0.12));
    for (const d of doors) d.g.position.x = 1.8 + d.side * (0.55 + open * 1.02);

    // 점장 인사
    if (!calm) {
      armPivot.rotation.z = -0.55 + Math.sin(t * 5) * 0.32;
      clerk.position.y = FY + Math.abs(Math.sin(t * 2.5)) * 0.03;
      canopy.rotation.y = t * 0.12;
    }

    // 조명: 밤 → 안내도(밝게)
    hemi.intensity = lerp(1.0, 2.5, e); sun.intensity = lerp(1.2, 3.0, e);
    in1.intensity = lerp(34, 9, e); in2.intensity = lerp(30, 8, e);

    // 코너 표시와 이름표
    const show = smooth(p, 0.6, 0.86);
    for (const key in zones) {
      const z = zones[key];
      z.heat += ((hot === key ? 1 : 0) - z.heat) * 0.15;
      z.decal.material.opacity = show * (0.4 + z.heat * 0.5 + (calm ? 0 : Math.sin(t * 2.2 + z.rect[2]) * 0.06));
      if (z.el && show > 0.01) {
        v.copy(z.anchor); store.localToWorld(v); v.project(camera);
        const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
        z.el.style.transform = `translate3d(${x.toFixed(1)}px,${(y - (1 - show) * 14 - z.heat * 5).toFixed(1)}px,0) translate(-50%,calc(-100% - 20px))`;
      }
    }
    pinsEl.style.opacity = show.toFixed(3);

    renderer.render(scene, camera);
  }

  const pinsEl = document.getElementById('pins');
  scene.updateMatrixWorld(true);
  resize(); readScroll(); p = pTarget;
  requestAnimationFrame(frame);
  root.classList.add('store-ready');
}
