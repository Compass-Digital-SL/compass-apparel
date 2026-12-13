// OFFCUT 3D zine: a stapled street zine whose leaves turn with the scroll, and a T-shirt
// pegged on a line behind it that waves harder while a page turns.
// Bundled to assets/js/zine3d.bundle.js with esbuild (see README.md).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, BufferGeometry, BufferAttribute, Mesh, Group,
  MeshStandardMaterial, CanvasTexture, SRGBColorSpace, DirectionalLight, HemisphereLight, PointLight,
  PlaneGeometry, CylinderGeometry, BoxGeometry, DoubleSide, FrontSide, Vector3, Vector2, Raycaster,
  PCFSoftShadowMap, PMREMGenerator, ACESFilmicToneMapping, RepeatWrapping, MathUtils,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const PAGE_W = 1.6;
const PAGE_H = 2.16;
const COLS = 28;
const LEAF_GAP = 0.006;
const ZINE_TILT = 0.42;
const LINE_Y = 3.05;
const LINE_Z = -1.75;
const TEE_W = 1.75;
const TEE_H = 1.95;
const LIME = '#D4FF3A';
const INK = '#0B0B0B';
const PAPER = '#D9DAD4';
const DISPLAY = '"Big Shoulders Display", "Arial Narrow", sans-serif';
const BODY = '"Atkinson Hyperlegible", system-ui, sans-serif';
// overview camera, checked by projecting the zine and tee corners (desktop 1440x900, phone 390x844)
const OV_DESK = { lookY: 1.15, camY: 3.7, r: 6.8, offX: -0.17, offY: 0, fov: 38 };
const OV_PHONE = { lookY: 1.3, camY: 4.6, r: 9.2, offX: 0, offY: 0.22, fov: 46 };
let OV = OV_DESK;
const TEX_W = 1024;
const TEX_H = Math.round(TEX_W * PAGE_H / PAGE_W);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else { line = test; }
  }
  if (line) lines.push(line);
  return lines;
}

function halftone(ctx, x, y, w, h, colour, step) {
  ctx.fillStyle = colour;
  for (let yy = y; yy < y + h; yy += step) {
    for (let xx = x; xx < x + w; xx += step) {
      const r = step * 0.42 * (0.25 + 0.75 * ((xx - x) / w));
      ctx.beginPath(); ctx.arc(xx + ((yy / step) % 2 ? step / 2 : 0), yy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function pinkedEdge(ctx, y, colour, flip) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, y);
  const t = 22;
  for (let x = 0; x <= TEX_W; x += t) ctx.lineTo(x + t / 2, y + (flip ? -t / 2 : t / 2)), ctx.lineTo(x + t, y);
  ctx.lineTo(TEX_W, flip ? 0 : TEX_H);
  ctx.lineTo(0, flip ? 0 : TEX_H);
  ctx.closePath();
  ctx.fill();
}

function drawPhoto(ctx, img, x, y, w, h, mono) {
  if (!img) { ctx.fillStyle = '#2a2a28'; ctx.fillRect(x, y, w, h); return; }
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * r;
  const ih = img.naturalHeight * r;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (mono) ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.05)';
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  ctx.restore();
  ctx.filter = 'none';
}

function tape(ctx, x, y, w, angle) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(212,255,58,0.86)';
  ctx.fillRect(-w / 2, -26, w, 52);
  ctx.restore();
}

function pageNumber(ctx, n, colour, right) {
  ctx.fillStyle = colour;
  ctx.font = `800 44px ${DISPLAY}`;
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillText(String(n).padStart(2, '0'), right ? TEX_W - 48 : 48, TEX_H - 44);
  ctx.textAlign = 'left';
}

function paintCover(ctx, data, img) {
  ctx.fillStyle = LIME; ctx.fillRect(0, 0, TEX_W, TEX_H);
  halftone(ctx, 560, 40, 440, 300, 'rgba(11,11,11,0.10)', 26);
  ctx.fillStyle = INK;
  ctx.font = `900 300px ${DISPLAY}`;
  ctx.fillText('OFFCUT', 40, 300);
  ctx.font = `800 64px ${DISPLAY}`;
  ctx.fillText('THE T-SHIRT INTERVIEW', 48, 390);
  ctx.font = `400 34px ${BODY}`;
  ctx.fillText('Issue 01 · free street zine · Colombo', 50, 446);
  drawPhoto(ctx, img, 48, 500, TEX_W - 96, TEX_H - 640, true);
  ctx.fillStyle = INK; ctx.fillRect(48, TEX_H - 132, 420, 70);
  ctx.fillStyle = LIME; ctx.font = `800 46px ${DISPLAY}`;
  ctx.fillText('5 QUESTIONS, 1 TEE', 64, TEX_H - 80);
  pageNumber(ctx, data.page, INK, true);
}

function paintQuestion(ctx, data, index) {
  const lime = index % 2 === 0;
  ctx.fillStyle = lime ? LIME : PAPER; ctx.fillRect(0, 0, TEX_W, TEX_H);
  halftone(ctx, 40, TEX_H - 520, TEX_W - 80, 360, lime ? 'rgba(11,11,11,0.09)' : 'rgba(11,11,11,0.12)', 22);
  ctx.fillStyle = INK;
  ctx.font = `900 420px ${DISPLAY}`;
  ctx.fillText(data.q, 30, 380);
  ctx.font = `900 118px ${DISPLAY}`;
  const lines = wrapLines(ctx, data.ask.toUpperCase(), TEX_W - 100);
  lines.forEach((l, i) => ctx.fillText(l, 46, 520 + i * 108));
  ctx.font = `400 38px ${BODY}`;
  const body = wrapLines(ctx, data.answer, TEX_W - 110);
  const top = 560 + lines.length * 108;
  body.slice(0, 7).forEach((l, i) => ctx.fillText(l, 50, top + i * 52));
  if (!lime) pinkedEdge(ctx, 18, LIME, true);
  pageNumber(ctx, data.page, INK, false);
}

function paintPhoto(ctx, data, img) {
  ctx.fillStyle = '#121211'; ctx.fillRect(0, 0, TEX_W, TEX_H);
  drawPhoto(ctx, img, 0, 0, TEX_W, TEX_H, false);
  const g = ctx.createLinearGradient(0, TEX_H - 260, 0, TEX_H);
  g.addColorStop(0, 'rgba(11,11,11,0)'); g.addColorStop(1, 'rgba(11,11,11,0.75)');
  ctx.fillStyle = g; ctx.fillRect(0, TEX_H - 260, TEX_W, 260);
  tape(ctx, 120, 40, 220, -0.18);
  tape(ctx, TEX_W - 110, 54, 200, 0.22);
  pageNumber(ctx, data.page, LIME, true);
}

function paintBack(ctx) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.fillStyle = LIME; ctx.font = `900 150px ${DISPLAY}`;
  ctx.fillText('FILL A', 60, 420); ctx.fillText('HANG TAG', 60, 560);
}

function pageTexture(renderer, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W; canvas.height = TEX_H;
  const ctx = canvas.getContext('2d');
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const redraw = (...args) => { paint(ctx, ...args); tex.needsUpdate = true; };
  return { tex, redraw };
}

// One leaf = one sheet of paper: a front mesh and a back mesh sharing the same moving positions.
function makeLeaf(frontTex, backTex) {
  const count = (COLS + 1) * 2;
  const pos = new BufferAttribute(new Float32Array(count * 3), 3);
  const uvF = new Float32Array(count * 2);
  const uvB = new Float32Array(count * 2);
  const idxF = [];
  const idxB = [];
  for (let i = 0; i <= COLS; i++) {
    for (let r = 0; r < 2; r++) {
      const k = i * 2 + r;
      uvF[k * 2] = i / COLS; uvF[k * 2 + 1] = r === 0 ? 1 : 0;
      uvB[k * 2] = 1 - i / COLS; uvB[k * 2 + 1] = r === 0 ? 1 : 0;
    }
  }
  for (let i = 0; i < COLS; i++) {
    const a = i * 2, c = i * 2 + 1, b = (i + 1) * 2, d = (i + 1) * 2 + 1;
    idxF.push(a, c, b, b, c, d);
    idxB.push(a, b, c, b, d, c);
  }
  const gF = new BufferGeometry();
  gF.setAttribute('position', pos); gF.setAttribute('uv', new BufferAttribute(uvF, 2)); gF.setIndex(idxF);
  const gB = new BufferGeometry();
  gB.setAttribute('position', pos); gB.setAttribute('uv', new BufferAttribute(uvB, 2)); gB.setIndex(idxB);
  const mF = new MeshStandardMaterial({ map: frontTex, roughness: 0.92, metalness: 0, side: FrontSide });
  const mB = new MeshStandardMaterial({ map: backTex, roughness: 0.92, metalness: 0, side: FrontSide });
  const front = new Mesh(gF, mF);
  const back = new Mesh(gB, mB);
  for (const m of [front, back]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  const group = new Group();
  group.add(front, back);
  let last = -1;
  const update = (flip, baseY) => {
    const key = Math.round(flip * 2000) + baseY * 1e6;
    if (key === last) return;
    last = key;
    const A = flip * Math.PI;
    const lift = 0.85 * Math.sin(A);
    const ds = PAGE_W / COLS;
    let x = 0, y = baseY;
    const arr = pos.array;
    for (let i = 0; i <= COLS; i++) {
      for (let r = 0; r < 2; r++) {
        const k = (i * 2 + r) * 3;
        arr[k] = x; arr[k + 1] = y; arr[k + 2] = r === 0 ? -PAGE_H / 2 : PAGE_H / 2;
      }
      const phi = Math.min(Math.PI, A + lift * Math.pow(i / COLS, 1.25));
      x += Math.cos(phi) * ds;
      y += Math.sin(phi) * ds;
    }
    pos.needsUpdate = true;
    gF.computeVertexNormals();
    gB.computeVertexNormals();
  };
  return { group, update };
}

function teeTexture() {
  const W = 512, H = 572;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const path = new Path2D();
  // a crew-neck tee, flat, sleeves out
  path.moveTo(190, 18); path.quadraticCurveTo(256, 70, 322, 18);
  path.lineTo(420, 52); path.lineTo(506, 168); path.lineTo(430, 222); path.lineTo(398, 186);
  path.lineTo(398, 560); path.lineTo(114, 560); path.lineTo(114, 186); path.lineTo(82, 222);
  path.lineTo(6, 168); path.lineTo(92, 52); path.closePath();
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e6e6e6');
  x.fillStyle = g; x.fill(path);
  x.save(); x.clip(path);
  // knit grain
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.06)';
    x.fillRect(Math.random() * W, Math.random() * H, 1.5, 3);
  }
  x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 3; x.setLineDash([7, 6]);
  x.beginPath(); x.moveTo(114, 540); x.lineTo(398, 540); x.stroke();
  x.beginPath(); x.moveTo(114, 548); x.lineTo(398, 548); x.stroke();
  x.beginPath(); x.moveTo(22, 176); x.lineTo(94, 228); x.moveTo(490, 176); x.lineTo(418, 228); x.stroke();
  x.setLineDash([]);
  x.strokeStyle = 'rgba(0,0,0,0.16)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(114, 186); x.quadraticCurveTo(118, 110, 92, 52); x.stroke();
  x.beginPath(); x.moveTo(398, 186); x.quadraticCurveTo(394, 110, 420, 52); x.stroke();
  // collar rib
  x.strokeStyle = 'rgba(0,0,0,0.28)'; x.lineWidth = 14;
  x.beginPath(); x.moveTo(190, 22); x.quadraticCurveTo(256, 76, 322, 22); x.stroke();
  // chest print
  x.fillStyle = 'rgba(0,0,0,0.30)'; x.font = `900 34px ${DISPLAY}`; x.textAlign = 'center';
  x.fillText('OFFCUT', 256, 200);
  x.restore();
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

function groundTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#151514'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = 20 + Math.random() * 40;
    x.fillStyle = `rgb(${v},${v},${v - 2})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(14, 14); t.colorSpace = SRGBColorSpace;
  return t;
}

export function startZine({ canvas, pages, onTeeTap }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new WebGLRenderer({ canvas, antialias: !small, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  scene.background = new Color('#0B0B0B');
  scene.fog = new Fog('#0B0B0B', 7, 16);
  const pmrem = new PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.35;

  const camera = new PerspectiveCamera(38, 1, 0.05, 60);

  scene.add(new HemisphereLight('#f2f2ee', '#0b0b0b', 0.45));
  const key = new DirectionalLight('#ffffff', 2.4);
  key.position.set(-3.2, 6.5, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new PointLight(LIME, 6, 7, 2);
  rim.position.set(1.8, 2.6, -2.8);
  scene.add(rim);

  const ground = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ map: groundTexture(), roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  scene.add(ground);

  // the zine, propped at an angle like it was dropped on a step
  const zine = new Group();
  zine.rotation.x = ZINE_TILT;
  zine.position.set(0, 0.42, 0.2);
  scene.add(zine);
  const board = new Mesh(new BoxGeometry(PAGE_W * 2 + 0.08, 0.05, PAGE_H + 0.08), new MeshStandardMaterial({ color: '#1d1d1b', roughness: 0.9 }));
  board.position.set(0, -0.03, 0);
  board.receiveShadow = true; board.castShadow = true;
  zine.add(board);
  const staple = new MeshStandardMaterial({ color: '#c9c9c4', metalness: 1, roughness: 0.3 });
  for (const z of [-0.55, 0.55]) {
    const s = new Mesh(new BoxGeometry(0.02, 0.012, 0.22), staple);
    s.position.set(0, 0.05, z);
    zine.add(s);
  }

  // page textures: leaf k front = right-hand page of spread k, back = left-hand page of spread k+1
  const cover = pages[0];
  const qs = pages.slice(1);
  const N = qs.length + 1;
  const leaves = [];
  const fronts = [];
  const backs = [];
  for (let k = 0; k < N; k++) {
    let front, back;
    if (k === 0) front = pageTexture(renderer, (ctx, img) => paintCover(ctx, cover, img));
    else front = pageTexture(renderer, (ctx, img) => paintPhoto(ctx, { page: qs[k - 1].page }, img));
    if (k < N - 1) back = pageTexture(renderer, (ctx) => paintQuestion(ctx, qs[k], k));
    else back = pageTexture(renderer, (ctx) => paintBack(ctx));
    front.redraw(null);
    back.redraw();
    fronts.push(front); backs.push(back);
    const leaf = makeLeaf(front.tex, back.tex);
    zine.add(leaf.group);
    leaves.push(leaf);
  }
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  fontsReady.then(() => {
    backs.forEach((b) => b.redraw());
    fronts[0].redraw(null);
    loadImage(cover.img).then((img) => fronts[0].redraw(img));
    qs.forEach((q, i) => loadImage(q.img).then((img) => fronts[i + 1].redraw(img)));
  });

  // the line, two pegs and the tee
  const line = new Mesh(new CylinderGeometry(0.012, 0.012, 12, 6), new MeshStandardMaterial({ color: '#cfd0c8', roughness: 0.6 }));
  line.rotation.z = Math.PI / 2;
  line.position.set(0, LINE_Y + 0.02, LINE_Z);
  scene.add(line);
  const pegMat = new MeshStandardMaterial({ color: LIME, roughness: 0.55 });
  const pegs = [];
  for (const px of [-0.52, 0.52]) {
    const p = new Mesh(new BoxGeometry(0.07, 0.26, 0.06), pegMat);
    p.position.set(px, LINE_Y - 0.04, LINE_Z + 0.04);
    p.castShadow = true;
    scene.add(p); pegs.push(p);
  }
  const teeGeo = new PlaneGeometry(TEE_W, TEE_H, 30, 34);
  teeGeo.translate(0, -TEE_H / 2, 0);
  const teeBase = Float32Array.from(teeGeo.attributes.position.array);
  const teeMat = new MeshStandardMaterial({ map: teeTexture(), color: new Color('#ECEBE6'), roughness: 0.95, metalness: 0, side: DoubleSide, alphaTest: 0.5 });
  const tee = new Mesh(teeGeo, teeMat);
  tee.position.set(0, LINE_Y + 0.05, LINE_Z);
  tee.castShadow = true;
  scene.add(tee);
  const teeColour = new Color('#ECEBE6');
  const teeScale = new Vector2(1, 1);
  const teeScaleTarget = new Vector2(1, 1);

  // state
  let progress = 0;
  let shown = 0;
  let lastFlipSum = 0;
  let gust = 0;
  let yaw = 0, yawTarget = 0, pitch = 0, pitchTarget = 0;
  let running = false;
  let visible = true;
  let raf = 0;
  const view = { offX: 0, offY: 0, w: 1, h: 1 };

  const overviewPos = new Vector3();
  const overviewLook = new Vector3();
  const closePos = new Vector3();
  const closeLook = new Vector3();
  const camLook = new Vector3();
  const pageNormal = new Vector3(0, Math.cos(ZINE_TILT), Math.sin(ZINE_TILT));

  function resize() {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    OV = w > 760 && w / h > 0.9 ? OV_DESK : OV_PHONE;
    view.w = w; view.h = h;
    view.offX = OV.offX * w;
    view.offY = OV.offY * h;
    camera.setViewOffset(w, h, view.offX, view.offY, w, h);
    camera.fov = OV.fov;
    camera.updateProjectionMatrix();
  }

  function layout(t) {
    const c = Math.min(N - 1, Math.floor(t));
    const u = t - c;
    let flipSum = 0;
    for (let k = 0; k < N; k++) {
      let f;
      if (k < c - 1) f = 1;
      else if (k === c - 1) f = smooth(0, 0.42, u);
      else f = 0;
      if (k === N - 1) f = 0;
      flipSum += f;
      const right = LEAF_GAP * (N - k) + 0.002;
      const left = LEAF_GAP * (k + 1) + 0.002;
      leaves[k].update(f, right + (left - right) * f);
    }
    const push = c === 0 ? 0 : smooth(0.48, 0.74, u) * (c === N - 1 ? 1 : 1 - smooth(0.9, 1, u));
    return { flipSum, push };
  }

  function frame(time) {
    raf = 0;
    if (!running) return;
    const tSec = time / 1000;
    shown += (progress - shown) * 0.12;
    if (Math.abs(progress - shown) < 0.0005) shown = progress;
    const { flipSum, push } = layout(shown);
    const flipSpeed = Math.abs(flipSum - lastFlipSum);
    lastFlipSum = flipSum;
    gust = Math.min(1.6, gust * 0.96 + flipSpeed * 14);

    // tee cloth
    teeMat.color.lerp(teeColour, 0.08);
    teeScale.lerp(teeScaleTarget, 0.08);
    tee.scale.set(teeScale.x, teeScale.y, 1);
    const wind = 0.32 + gust;
    const p = teeGeo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x0 = teeBase[i], y0 = teeBase[i + 1];
      const s = Math.pow(-y0 / TEE_H, 1.15);
      const wave = 0.11 * Math.sin(2.2 * x0 + tSec * 2.4 + s * 3.2) + 0.06 * Math.sin(5.3 * s - tSec * 3.3 + x0 * 1.7);
      p[i] = x0 + 0.035 * Math.sin(tSec * 1.6 + s * 4) * s * wind;
      p[i + 1] = y0 + 0.08 * s * s * gust;
      p[i + 2] = wind * wave * s + 0.28 * s * s * gust;
    }
    teeGeo.attributes.position.needsUpdate = true;
    teeGeo.computeVertexNormals();
    tee.rotation.z = 0.02 * Math.sin(tSec * 0.9) * wind;

    // camera: overview drifts a little per chapter, then pushes into the right-hand photo
    yaw += (yawTarget - yaw) * 0.06;
    pitch += (pitchTarget - pitch) * 0.06;
    const drift = 0.16 * Math.sin(shown * 1.25) + yaw;
    const r = OV.r;
    overviewLook.set(0.25, OV.lookY, -0.45);
    overviewPos.set(overviewLook.x + Math.sin(drift) * r, OV.camY + pitch, overviewLook.z + Math.cos(drift) * r);
    zine.updateMatrixWorld();
    closeLook.set(PAGE_W * 0.5, 0, 0).applyMatrix4(zine.matrixWorld);
    closePos.copy(closeLook).addScaledVector(pageNormal, 1.35);
    closePos.x += yaw * 0.4;
    const e = push * push * (3 - 2 * push);
    camera.position.lerpVectors(overviewPos, closePos, e);
    camLook.lerpVectors(overviewLook, closeLook, e);
    camera.lookAt(camLook);
    camera.setViewOffset(view.w, view.h, view.offX * (1 - e), view.offY * (1 - e), view.w, view.h);

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  function play() {
    if (running || !visible || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; }

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((en) => en.isIntersecting);
    if (visible) play(); else stop();
  });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
  addEventListener('resize', resize);

  // pointer: gentle look-around on hover, drag to swing further, tap the tee for a gust
  const ray = new Raycaster();
  const ndc = new Vector2();
  let dragX = null;
  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (ev.clientX - rect.left) / rect.width - 0.5;
    const ny = (ev.clientY - rect.top) / rect.height - 0.5;
    if (dragX !== null) { yawTarget = MathUtils.clamp(yawTarget + (ev.clientX - dragX) * 0.004, -0.6, 0.6); dragX = ev.clientX; }
    else if (ev.pointerType === 'mouse') { yawTarget = nx * 0.25; pitchTarget = -ny * 0.5; }
  });
  canvas.addEventListener('pointerdown', (ev) => { dragX = ev.clientX; });
  addEventListener('pointerup', () => { dragX = null; });
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(tee, false)[0];
    if (hit) { gust = 1.4; if (onTeeTap) onTeeTap(); }
  });

  resize();
  play();
  canvas.closest('.stage')?.classList.add('is-live');

  return {
    setProgress(t) { progress = Math.max(0, Math.min(N - 0.001, t)); },
    setColour(hex) { teeColour.set(hex); gust = Math.max(gust, 0.9); },
    setFit(fit) {
      if (fit === 'Boxy') teeScaleTarget.set(1.12, 0.94);
      else if (fit === 'Slim') teeScaleTarget.set(0.88, 1.03);
      else teeScaleTarget.set(1, 1);
      gust = Math.max(gust, 0.7);
    },
    get chapters() { return N; },
    dispose() { stop(); io.disconnect(); renderer.dispose(); envRT.dispose(); pmrem.dispose(); },
  };
}
