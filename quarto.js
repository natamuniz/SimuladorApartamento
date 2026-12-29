// Quarto de casal em escala real. Unidade: metro.
// x = largura (0 a 2,40, da parede da porta até a parede oposta)
// z = comprimento (0 a 3,15, da parede do armário até a janela), y = altura
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mistura } from './paletas.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SALA = { L: 2.40, C: 3.15, H: 2.50, porta: [0.12, 0.87, 2.10], janela: [0.49, 1.92, 1.05, 2.25] };
export const ARMARIO = { x0: 0.84, x1: 2.40, p: 0.60 };
export const CAMAS = { casal: { L: 1.38, C: 1.88 }, queen: { L: 1.58, C: 1.98 } };
const CAB = 0.06; // espessura da cabeceira
const EIXO_Z = 1.93; // eixo da cama quando a cabeceira fica na parede direita

// Retângulo que a cama ocupa no piso
export function areaCama(layout, cama) {
  const { L, C } = CAMAS[cama];
  return layout === 'parede'
    ? { x0: SALA.L - CAB - C, x1: SALA.L, z0: EIXO_Z - L / 2, z1: EIXO_Z + L / 2 }
    : { x0: SALA.L / 2 - L / 2, x1: SALA.L / 2 + L / 2, z0: SALA.C - CAB - C, z1: SALA.C };
}
// Folgas de circulação, calculadas das medidas acima
export function folgas(layout, cama) {
  const b = areaCama(layout, cama);
  if (layout === 'parede') return [
    { nome: 'Pé da cama até a parede da porta', cm: b.x0, a: [0, EIXO_Z], b: [b.x0, EIXO_Z] },
    { nome: 'Armário até a cama', cm: b.z0 - ARMARIO.p, a: [1.35, ARMARIO.p], b: [1.35, b.z0] },
    { nome: 'Cama até a janela', cm: SALA.C - b.z1, a: [1.2, b.z1], b: [1.2, SALA.C] }];
  return [
    { nome: 'Armário até o pé da cama', cm: b.z0 - ARMARIO.p, a: [1.2, ARMARIO.p], b: [1.2, b.z0] },
    { nome: 'Lado esquerdo da cama', cm: b.x0, a: [0, 2.0], b: [b.x0, 2.0] },
    { nome: 'Lado direito da cama', cm: SALA.L - b.x1, a: [b.x1, 2.0], b: [SALA.L, 2.0] }];
}

/* ---------- utilidades ---------- */
let semente = 7;
const rnd = () => { semente |= 0; semente = semente + 0x6D2B79F5 | 0; let t = Math.imul(semente ^ semente >>> 15, 1 | semente); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function ruido(x, y, px = 0, py = 0) { // ruído de valor; px/py = período para repetir sem emenda
  const xi = Math.floor(x), yi = Math.floor(y), f = x - xi, g = y - yi, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  const m = (a, p) => p ? ((a % p) + p) % p : a;
  const a = hash(m(xi, px), m(yi, py)), b = hash(m(xi + 1, px), m(yi, py)), c = hash(m(xi, px), m(yi + 1, py)), d = hash(m(xi + 1, px), m(yi + 1, py));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const rgb = h => { const c = parseInt(h.slice(1), 16); return [c >> 16, c >> 8 & 255, c & 255]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

function tela(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function textura(c, cor = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = LEVE ? 2 : 8;
  if (cor) t.colorSpace = THREE.SRGBColorSpace; return t;
}
// perfil leve (celular): texturas pela metade, menos divisões nas formas e sem relevo
let LEVE = false, ESC = 1;
export const perfil = v => { if (v !== LEVE) { for (const m of memo.values()) m.v?.dispose?.(); memo.clear(); } LEVE = v; ESC = v ? .5 : 1; };
export const ehLeve = () => LEVE;
const seg = n => LEVE ? Math.max(4, Math.round(n * .55)) : n;
function pixels(w0, h0, f0) { const w = w0 * ESC, h = h0 * ESC, f = ESC === 1 ? f0 : (x, y) => f0(x / ESC, y / ESC); const c = tela(w, h), g = c.getContext('2d'), d = g.createImageData(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const p = f(x, y); d.data[i] = p[0]; d.data[i + 1] = p[1]; d.data[i + 2] = p[2]; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; }
function relevo(w, h, f, forca) { // altura para mapa de normais
  if (LEVE) return textura(tela(2, 2), false);
  const a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = f(x, y);
  return textura(pixels(w, h, (x, y) => {
    const dx = (a[y * w + (x + 1) % w] - a[y * w + (x + w - 1) % w]) * forca, dy = (a[((y + 1) % h) * w + x] - a[((y + h - 1) % h) * w + x]) * forca, n = 1 / Math.hypot(dx, dy, 1);
    return [(-dx * n * .5 + .5) * 255, (dy * n * .5 + .5) * 255, (n * .5 + .5) * 255];
  }), false);
}
const memo = new Map(); let vez = 0;
const uma = (k, f) => { let m = memo.get(k); if (!m) memo.set(k, m = { v: f() }); m.vez = vez; return m.v; };
// depois de cada montagem, descarta texturas que ficaram três montagens sem uso
export const novaVez = () => { vez++; }; export const limpa = () => { for (const [k, m] of memo) if (m.vez < vez - 3) { m.v?.dispose?.(); memo.delete(k); } };

/* ---------- materiais ---------- */
function madeira(c1, c2, reguas = 0) {
  return uma('mad' + c1 + c2 + reguas, () => {
    const a = rgb(c1), b = rgb(c2), W = 1024, H = 512, n = reguas || 1;
    return textura(pixels(W, H, (x, y) => {
      const r = Math.floor(y / H * n), desl = reguas ? (r * 379) % W : 0, xx = (x + desl) % W, y0 = y % (H / n);
      const corte = reguas ? Math.floor(((x + desl) % W) / (W / 1.0)) : 0;
      const onda = ruido(xx / 128, y / 40 + r * 7, 8) * 26 + ruido(xx / 64, y / 9 + r * 31, 16) * 5;
      const veio = .5 + .5 * Math.sin((y + onda) * .34 + r * 2.1);
      const fino = ruido(xx / 32, y * .9 + r * 13, 32), medio = ruido(xx / 256, y / 60 + r * 3.3, 4);
      let t = veio * .32 + fino * .36 + medio * .32; if (reguas) t = lim(t + (hash(r, corte + 5) - .5) * .34, 0, 1);
      let c = mix(a, b, t);
      if (reguas && (y0 < 1.3 || xx < 1.6)) c = mix(c, [40, 24, 14], .55);
      return c;
    }));
  });
}
const plasterN = () => uma('plN', () => relevo(256, 256, (x, y) => ruido(x / 8, y / 8, 32, 32) * .6 + ruido(x / 2, y / 2, 128, 128) * .4, .55));
const tramaN = () => uma('trN', () => relevo(256, 256, (x, y) => { const a = Math.sin(x * Math.PI / 4), b = Math.sin(y * Math.PI / 4), k = (Math.floor(x / 8) + Math.floor(y / 8)) & 1; return (k ? Math.abs(a) : Math.abs(b)) * (.75 + .5 * ruido(x / 6, y / 6, 0, 0) * .5); }, 1.1));
const nuvem = (c1, c2, k) => uma('nv' + c1 + c2 + k, () => { const a = rgb(c1), b = rgb(c2); return textura(pixels(512, 512, (x, y) => mix(a, b, lim(ruido(x / 128, y / 128, 4, 4) * .5 + ruido(x / 42.667, y / 42.667, 12, 12) * .3 + ruido(x / 8, y / 32, 64, 16) * .2, 0, 1)))); });
const palha = (f, e) => uma('ph' + f + e, () => {
  const S = 256, n = 4, p = S / n, c = tela(S, S), g = c.getContext('2d'); g.fillStyle = e; g.fillRect(0, 0, S, S); g.strokeStyle = f; g.lineCap = 'butt';
  g.lineWidth = p * .13; for (let i = -n; i <= 2 * n; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p + S, S); g.moveTo(i * p, 0); g.lineTo(i * p - S, S); g.stroke(); }
  g.lineWidth = p * .12; for (let i = 0; i < n; i++) for (const o of [.36, .64]) { g.beginPath(); g.moveTo(0, (i + o) * p); g.lineTo(S, (i + o) * p); g.moveTo((i + o) * p, 0); g.lineTo((i + o) * p, S); g.stroke(); }
  return textura(c);
});

function mat(nome, o, m = 1, grao = 'x') {
  const M = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, ...o, name: nome });
  M.userData = { m: Array.isArray(m) ? m : [m, m], grao }; return M;
}
const N = v => new THREE.Vector2(v, v);
const tecido = (nome, cor, m = .09, n = .5, extra = {}) => mat(nome, { color: cor, roughness: .95, normalMap: tramaN(), normalScale: N(n), side: THREE.DoubleSide, ...extra }, m);
// nas tintas Suvinil, compensa o que o filtro de imagem tira de cor, para a parede na tela ficar perto do RGB publicado
const rgbDe = h => rgb(h);
const fiel = h => { if (!K?.suvinil) return h; const c = new THREE.Color(h), l = c.r * .2126 + c.g * .7152 + c.b * .0722, m = Math.max(...rgbDe(h)), k = (m - Math.min(...rgbDe(h))) / m < .12 ? 1.9 : 1; return new THREE.Color(...[c.r, c.g, c.b].map(v => lim(l + (v - l) * k, 0, 1))); };
const pintura = (nome, cor) => mat(nome, { color: fiel(cor), roughness: .93, normalMap: plasterN(), normalScale: N(.25) }, .6);
const lenho = (nome, c1, c2, r = .55, grao = 'x') => mat(nome, { map: madeira(c1, c2), roughness: r }, [1.5, .75], grao);

/* ---------- geometria ---------- */
const EX = ['x', 'y', 'z'];
function uvMundo(g, [mu, mv], grao = 'x') { // projeta a textura em metros, face a face
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, uv = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), ox = rnd(), oy = rnd();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C);
    const n = [Math.abs(B.x), Math.abs(B.y), Math.abs(B.z)], k = n.indexOf(Math.max(...n)), o = EX.filter((_, j) => j !== k), u = o.includes(grao) ? grao : o[0], v = o.find(e => e !== u);
    for (let j = i; j < i + 3; j++) { A.fromBufferAttribute(p, j); uv[j * 2] = A[u] / mu + ox; uv[j * 2 + 1] = A[v] / mv + oy; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
function por(pai, g, m, x = 0, y = 0, z = 0, sombra = true) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = sombra; o.receiveShadow = true; pai.add(o); return o; }
// caixa pelo centro da base
function caixa(pai, w, h, d, m, x, y, z, r = 0, grao) {
  let g = r ? new RoundedBoxGeometry(w, h, d, LEVE ? 2 : 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  return por(pai, uvMundo(g, m.userData.m || [1, 1], grao || m.userData.grao), m, x, y + h / 2, z);
}
const entre = (pai, x0, x1, y0, y1, z0, z1, m, r, grao) => caixa(pai, x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, y0, (z0 + z1) / 2, r, grao);
const cil = (pai, r1, r2, h, m, x, y, z, s = 32) => por(pai, new THREE.CylinderGeometry(r1, r2, h, s), m, x, y + h / 2, z);
const torno = (pai, pts, m, x, y, z) => por(pai, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), m, x, y, z);

function grade(nu, nv, f) { // superfície paramétrica
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q[0], q[1], q[2]); uv.push(q[3] ?? i / nu, q[4] ?? j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function dobra(a, A, r) { const i = A - r; if (a <= i) return [a, 0]; const q = (a - i) / r; if (q < Math.PI / 2) return [i + r * Math.sin(q), r * (1 - Math.cos(q))]; return [A, r + (a - i - r * Math.PI / 2)]; }
// pano que cobre o colchão e cai pelas laterais
function pano({ L, topo, z0, z1, fim, cai, caiPe = 0, fofo = .012, onda = .016, esp = .03, k = 1 }) {
  const S = L / 2 + cai, T = z1 + (caiPe ? caiPe : 0), r = .055, q = .05;
  return grade(seg(110), seg(100), (u, v) => {
    const s = (u * 2 - 1) * S, t = z0 + (T - z0) * v, [x, dx] = dobra(Math.abs(s), L / 2, r), [z, dz] = caiPe ? dobra(t, fim, r) : [t, 0], d = Math.max(dx, dz), sg = Math.sign(s);
    let y = topo - d + (d < r ? fofo * (ruido(s * 5 + 20, t * 4 + 9) + .5 * ruido(s * 13 + 7, t * 11 + 3) + .22 * ruido(s * 34 + 90, t * 9 + 5) - .5) * 1.6 : 0);
    const e0 = t - z0, e1 = caiPe ? 9 : T - t; for (const e of [e0, e1]) if (e < q) y -= esp * (1 - Math.sqrt(1 - (1 - e / q) ** 2));
    const f = lim(d / .3, 0, 1); let X = sg * x, Z = z;
    if (dx > 0) X += sg * f * onda * (1.1 + Math.sin(t * 17 + 3) + .5 * Math.sin(t * 31 + 1));
    if (dz > 0) Z += f * onda * (1.1 + Math.sin(s * 15 + 5) + .5 * Math.sin(s * 29));
    return [X, y, Z, s / .09, t / .09];
  });
}
function almofada(w, d, t) {
  const face = s => grade(seg(26), seg(26), (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, h = Math.pow((1 - a ** 4) * (1 - b ** 4), .55) * (1 + .07 * ruido(a * 3 + 5 * w, b * 3 + 9)); return [s * w / 2 * a * (1 - .07 * (1 - b * b)), s * t / 2 * h, d / 2 * b * (1 - .07 * (1 - a * a)), u * w / .09, v * d / .09]; });
  return mergeGeometries([face(1), face(-1)]);
}
function cortina(w, h, n, amp) { return grade(n * (LEVE ? 7 : 10), LEVE ? 6 : 14, (u, v) => { const f = u * n * Math.PI * 2, a = amp * (.75 + .25 * v); return [(u - .5) * w + .012 * Math.sin(f * 2 + v), h * (1 - v), a * Math.sin(f + .5 * Math.sin(v * 2.2 + u * 9)), u * w * 2.2 / .09, v * h / .09]; }); }

function folha(c, l) { // folha com nervura central dobrada
  return grade(4, 7, (u, v) => { const a = u * 2 - 1, larg = l * Math.sin(Math.PI * Math.pow(v, .62)) * .5 + .0005; return [a * larg, Math.abs(a) * larg * .35 - c * .28 * v * v, v * c]; });
}
function ramo(lista) { return mergeGeometries(lista.map(({ g, p, r, e = 1 }) => { g = g.clone(); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(e, e, e))); return g; })); }
const tubo = (pai, pts, r, m) => por(pai, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), LEVE ? 10 : 24, r, LEVE ? 5 : 7), m);

/* ---------- quadros autorais ---------- */
function quadro(tipo) {
  return uma('q' + tipo + (K.k ?? K.n), () => {
    const c = tela(640, 640), g = c.getContext('2d');
    const grao = a => { const d = g.getImageData(0, 0, 640, 640); for (let i = 0; i < d.data.length; i += 4) { const n = (hash(i, 3) - .5) * a; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); };
    if (tipo === 'morro') { g.fillStyle = K.clar; g.fillRect(0, 0, 640, 640); [[mistura(K.acento, '#ffffff', .52), 300, 60, .9], [mistura(K.acento, '#ffffff', .15), 400, 46, 2.2], [mistura(K.acento, '#1a1a18', .4), 500, 34, 4]].forEach(([k, y, a, f]) => { g.fillStyle = k; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= 640; x += 8) g.lineTo(x, y + a * Math.sin(x / 150 + f) + a * .5 * Math.sin(x / 67 + f * 2)); g.lineTo(640, 640); g.fill(); }); g.fillStyle = K.ter; g.beginPath(); g.arc(430, 190, 58, 0, 7); g.fill(); }
    if (tipo === 'arcos') { g.fillStyle = K.tap; g.fillRect(0, 0, 640, 640); [[K.acento, 250], [K.ter, 185], [K.tap, 120], [K.sec, 78]].forEach(([k, r]) => { g.fillStyle = k; g.beginPath(); g.arc(320, 400, r, Math.PI, 0); g.lineTo(320 + r, 640); g.lineTo(320 - r, 640); g.fill(); }); }
    if (tipo === 'folhas') { g.fillStyle = K.sec; g.fillRect(0, 0, 640, 640); g.fillStyle = K.tap; g.beginPath(); g.arc(320, 250, 150, 0, 7); g.fill(); for (let i = 0; i < 9; i++) { g.save(); g.translate(320, 590); g.rotate((i - 4) * .3); g.fillStyle = i % 2 ? K.acento : K.ter; g.beginPath(); g.ellipse(0, -240, 34, 190, 0, 0, 7); g.fill(); g.restore(); } }
    if (tipo === 'noite') { const q = g.createLinearGradient(0, 0, 0, 640); q.addColorStop(0, mistura(K.acento, '#101010', .4)); q.addColorStop(1, K.estof); g.fillStyle = q; g.fillRect(0, 0, 640, 640); g.fillStyle = '#E5C79A'; g.beginPath(); g.arc(320, 330, 120, 0, 7); g.fill(); g.fillStyle = mistura(K.sec, '#0a0a0a', .45); g.fillRect(0, 400, 640, 240); }
    grao(12); return textura(c);
  });
}
function tapete(tipo, w, d) {
  return uma('t' + (K.k ?? K.n) + tipo + w.toFixed(2) + d.toFixed(2), () => {
    const W = 1024 * ESC, H = Math.round(W * d / w), c = tela(W, H), g = c.getContext('2d'), px = W / w;
    if (tipo === 'la') { g.fillStyle = K.tap; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += px * .018) { g.fillStyle = `rgba(120,104,80,${.08 + .12 * hash(y | 0, 1)})`; g.fillRect(0, y, W, px * .006); } }
    if (tipo === 'losango') { g.fillStyle = K.tap; g.fillRect(0, 0, W, H); const p = px * .3; g.lineJoin = 'miter'; for (let y = -1; y < H / p + 1; y++) for (let x = -1; x < W / p + 1; x++) { const X = x * p + (y & 1 ? p / 2 : 0), Y = y * p / 2 * 1.0; const l = (s, k) => { g.fillStyle = k; g.beginPath(); g.moveTo(X, Y - p * s); g.lineTo(X + p * s, Y); g.lineTo(X, Y + p * s); g.lineTo(X - p * s, Y); g.fill(); }; l(.36, K.acento); l(.25, K.tap); l(.13, K.sec); } g.strokeStyle = mistura(K.acento, '#1a120c', .25); g.lineWidth = px * .05; g.strokeRect(px * .025, px * .025, W - px * .05, H - px * .05); }
    if (tipo === 'escuro') { g.fillStyle = mistura(K.tap, '#2a221a', .28); g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = hash(i, 2) > .5 ? 'rgba(255,240,215,.07)' : 'rgba(20,14,8,.10)'; g.fillRect(hash(i, 3) * W, hash(i, 4) * H, px * .03, px * .008); } }
    const im = g.getImageData(0, 0, W, H); for (let i = 0; i < im.data.length; i += 4) { const n = (hash(i, 9) - .5) * 26; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    return textura(c);
  });
}
function paisagem(noite) {
  return uma('sky' + noite, () => {
    const c = tela(1024 * ESC, 768 * ESC), g = c.getContext('2d'); g.scale(ESC, ESC);
    // cada camada é desenhada nítida e desfocada uma única vez
    const camada = (blur, f) => { const k = tela(1024 * ESC, 768 * ESC), h = k.getContext('2d'); h.scale(ESC, ESC); f(h); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = `blur(${blur * ESC}px)`; g.drawImage(k, 0, 0); g.restore(); };
    const q = g.createLinearGradient(0, 0, 0, 768); (noite ? [[0, '#0B1426'], [.6, '#1B2A44'], [1, '#3A3A4E']] : [[0, '#8FBBDD'], [.55, '#CFE2EC'], [1, '#F4EBDD']]).forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, 1024, 768);
    if (!noite) camada(16, g => { for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(hash(i, 1) * 1024, 90 + hash(i, 2) * 260, 70 + 90 * hash(i, 3), 16 + 18 * hash(i, 4), 0, 0, 7); g.fill(); } });
    camada(2, g => { for (let k = 0; k < 2; k++) for (let i = 0; i < 15; i++) { const w = 46 + 60 * hash(i, 11 + k), h = 70 + 190 * hash(i, 14 + k) * (k ? .7 : 1), x = i * 74 - 20 + 30 * hash(i, 17), y = 590 + k * 26 - h; g.fillStyle = noite ? (k ? '#0D1523' : '#141F33') : (k ? '#A9AEB0' : '#BFCBD2'); g.fillRect(x, y, w, h + 200); for (let a = 8; a < w - 8; a += 13) for (let b = 10; b < h - 6; b += 17) if (hash(a * 7 + i, b + k * 5) > (noite ? .62 : .35)) { g.fillStyle = noite ? (hash(a, b + i) > .4 ? '#F3C27A' : '#D8DDE2') : 'rgba(90,110,122,.45)'; g.fillRect(x + a, y + b, 6, 8); } } });
    camada(3, g => { for (let i = 0; i < 60; i++) { g.fillStyle = noite ? '#0A130F' : ['#6E8A5E', '#5B7850', '#83996B'][i % 3]; g.beginPath(); g.arc(i * 18, 668 + 26 * hash(i, 21), 34 + 20 * hash(i, 22), 0, 7); g.fill(); } g.fillStyle = noite ? '#0A130F' : '#5B7850'; g.fillRect(0, 690, 1024, 90); });
    return textura(c);
  });
}

/* ---------- conceitos ---------- */
export const CONCEITOS = {
  respiro: { layout: 'parede', hora: 'dia', parede: '#EAE5DA', destaque: ['#D3CBBA', '#C2B9A6'], teto: '#F7F4EE', palco: '#B4BBAA' },
  barro: { layout: 'janela', hora: 'dia', parede: '#F3E8D8', baixo: '#B45A3C', teto: '#FBF5EC', palco: '#D98C6A' },
  penumbra: { layout: 'parede', hora: 'noite', parede: '#3A5A59', teto: '#CFC6B8', palco: '#1B3031' }
};

/* ---------- casca do quarto ---------- */
function casca(grupos, C, hora) {
  const { L, C: P, H, porta: [pz0, pz1, ph], janela: [jx0, jx1, jy0, jy1] } = SALA, t = .12;
  const mp = pintura('parede', C.parede), mb = C.baixo ? pintura('parede-baixo', C.baixo) : mp;
  const md = C.destaque ? mat('parede-destaque', { map: nuvem(...C.destaque, 1), roughness: .95, normalMap: plasterN(), normalScale: N(.35) }, 1.6) : mp;
  const mc = mat('corte', { color: '#4A4D4C', roughness: 1 }), branco = mat('branco', { color: '#F4F3EF', roughness: .5 });
  const peca = (g, x0, x1, y0, y1, z0, z1, m = mp) => { if (C.baixo && y0 < 1.05 && y1 > 1.05) { entre(g, x0, x1, y0, 1.05, z0, z1, mb); entre(g, x0, x1, 1.05, y1, z0, z1, m); } else entre(g, x0, x1, y0, y1, z0, z1, C.baixo && y1 <= 1.05 ? mb : m); };
  const { N: gN, S: gS, L: gL, O: gO, teto, hall } = grupos;
  peca(gN, -t, L + t, 0, H, -t, 0); entre(gN, -t, L + t, H, H + .01, -t, 0, mc);
  peca(gL, L, L + t, 0, H, 0, P, md); entre(gL, L, L + t, H, H + .01, 0, P, mc);
  peca(gO, -t, 0, 0, H, 0, pz0); peca(gO, -t, 0, 0, H, pz1, P); peca(gO, -t, 0, ph, H, pz0, pz1); entre(gO, -t, 0, H, H + .01, 0, P, mc);
  peca(gS, -t, jx0, 0, H, P, P + t); peca(gS, jx1, L + t, 0, H, P, P + t); peca(gS, jx0, jx1, 0, jy0, P, P + t); peca(gS, jx0, jx1, jy1, H, P, P + t); entre(gS, -t, L + t, H, H + .01, P, P + t, mc);
  entre(teto, -t, L + t, H, H + .1, -t, P + t, pintura('teto', C.teto));
  // piso laminado entregue pela construtora
  const piso = mat('piso', { map: madeira('#8C5F3C', '#BF9168', 6), roughness: .48 }, [1.9, 1.14]);
  entre(grupos.base, 0, L, -.05, 0, 0, P, piso); entre(grupos.base, -t, 0, -.05, 0, pz0, pz1, piso);
  entre(grupos.base, -t, L + t, -.12, -.05, -t, P + t, mc);
  // rodapés
  const ra = .07, re = .014, rp = C.baixo ? mat('rodape', { color: '#A04C30', roughness: .6 }) : C.palco === '#1B3031' ? mat('rodape', { color: '#243B3B', roughness: .6 }) : branco;
  entre(gN, 0, L, 0, ra, 0, re, rp); entre(gL, L - re, L, 0, ra, 0, P, rp); entre(gO, 0, re, 0, ra, pz1 + .05, P, rp); entre(gS, 0, L, 0, ra, P - re, P, rp);
  // porta: batente e folha aberta para dentro, encostada na parede do armário
  for (const [a, b, c, d] of [[pz0 - .05, pz0 + .008, 0, ph + .05], [pz1 - .008, pz1 + .05, 0, ph + .05], [pz0 + .008, pz1 - .008, ph - .008, ph + .049]]) entre(gO, -t - .01, .012, c, d, a, b, branco, .004);
  const folhaP = new THREE.Group(); folhaP.position.set(.016, 0, pz0 + .012); folhaP.rotation.y = .03; gO.add(folhaP);
  entre(folhaP, 0, .7, .01, ph - .014, 0, .035, branco, .004); const inox = mat('inox', { color: '#C9C9C6', metalness: 1, roughness: .28 });
  for (const s of [-1, 1]) { const z = .0175 + s * .045; const h = por(folhaP, new THREE.CylinderGeometry(.009, .009, .12, 14), inox, .6, 1.02, z); h.rotation.z = Math.PI / 2; const e = por(folhaP, new THREE.CylinderGeometry(.01, .01, .045, 12), inox, .65, 1.02, .0175 + s * .03); e.rotation.x = Math.PI / 2; }
  // hall do lado de fora
  const hp = pintura('hall', '#E9E6DF'), hc = mat('hall-piso', { color: '#C9CACA', roughness: .4 });
  entre(hall, -1.3, -t, -.05, 0, -.6, 1.7, hc); entre(hall, -1.4, -1.3, 0, H, -.6, 1.7, hp); entre(hall, -1.3, -t, 0, H, -.7, -.6, hp); entre(hall, -1.3, -t, 0, H, 1.7, 1.8, hp); entre(hall, -1.4, -t, H, H + .1, -.7, 1.8, hp);
  // janela: esquadria branca de duas folhas
  const zf = P + .05, e = .045; for (const a of [[jx0 + e, jx1 - e, jy0, jy0 + e], [jx0 + e, jx1 - e, jy1 - e, jy1], [jx0, jx0 + e, jy0, jy1], [jx1 - e, jx1, jy0, jy1]]) entre(gS, ...a, zf - .03, zf + .04, branco, .004);
  const jm = (jx0 + jx1) / 2; for (const [a, b, z] of [[jx0 + e, jm + .025, zf - .012], [jm - .025, jx1 - e, zf + .018]]) { for (const c of [[a + .04, b - .04, jy0 + e, jy0 + e + .04], [a + .04, b - .04, jy1 - e - .04, jy1 - e], [a, a + .04, jy0 + e, jy1 - e], [b - .04, b, jy0 + e, jy1 - e]]) entre(gS, ...c, z - .011, z + .011, branco, .003); const v = entre(gS, a + .03, b - .03, jy0 + e, jy1 - e, z - .002, z + .002, mat('vidro', { color: '#DDEBEE', roughness: .03, transparent: true, opacity: .1 })); v.castShadow = false; }
  entre(gS, jx0 - .02, jx1 + .02, jy0 - .025, jy0, P - .02, P + .06, mat('peitoril', { color: '#D9D6CE', roughness: .35 }), .004);
  const fora = new THREE.Mesh(new THREE.PlaneGeometry(13, 9.75), new THREE.MeshBasicMaterial({ map: paisagem(hora === 'noite'), name: 'paisagem', toneMapped: false })); fora.position.set(1.2, 1.55, P + 5.2); fora.rotation.y = Math.PI; grupos.fora.add(fora);
  // split na parede da porta, no ponto 1 da planta
  const ac = mat('split', { color: '#F6F6F3', roughness: .35 }); entre(gO, 0, .2, 2.1, 2.38, 1.92, 2.7, ac, .035); entre(gO, .15, .203, 2.112, 2.135, 1.98, 2.64, mat('split-aleta', { color: '#B9BAB8', roughness: .5 }), .003);
}

/* ---------- peças ---------- */
function roupaDeCama(g, L, C, topo, m) { // topo = altura do colchão
  const z = CAB, fim = CAB + C;
  por(g, pano({ L: L + .03, topo: topo + .035, z0: z + .56, z1: fim + .015, fim: fim + .015, cai: m.cai ?? .26, caiPe: m.cai ?? .26, fofo: .03, k: 1 }), m.edredom);
  por(g, pano({ L: L + .05, topo: topo + .055, z0: z + .53, z1: z + .84, fim: 9, cai: (m.cai ?? .26) * .92, fofo: .03, k: 2 }), m.vira);
  if (m.manta) por(g, pano({ L: L + .075, topo: topo + .06, z0: fim - .68, z1: fim - .2, fim: 9, cai: (m.cai ?? .26) * 1.05, fofo: .03, esp: .024, k: 3 }), m.manta);
  const lt = Math.min(.7, L / 2 - .04), px = L / 4;
  const deita = (w, d, t, mt, x, zc, ang, up = 0) => { const p = por(g, almofada(w, d, t), mt, x, topo + Math.sin(ang) * d / 2 + t * .32 + up, z + zc); p.rotation.x = ang; p.rotation.y = (rnd() - .5) * .05; p.rotation.order = 'YXZ'; return p; };
  for (const s of [-1, 1]) { deita(lt, .48, .17, m.fronha, s * px, .2, 1.13); deita(lt * .97, .46, .16, m.fronha2, s * px, .36, .98); }
  (m.almofadas || []).forEach(a => deita(a.w, a.d ?? .42, .14, a.m, a.x ?? 0, a.z ?? .52, .95));
}
const livro = (g, x, y, z, w, d, h, cor, r = 0) => { const l = caixa(g, w, h, d, mat('livro', { color: cor, roughness: .7 }), x, y, z, .003); l.rotation.y = r; };
function vaso(g, m, x, y, z, e = 1) { return torno(g, [[0, 0], [.045, 0], [.062, .03], [.066, .07], [.05, .12], [.026, .15], [.024, .17], [.029, .18], [.022, .178], [.018, .15]].map(([a, b]) => [a * e, b * e]), m, x, y, z); }
function galho(g, x, y, z, h, cor, n = 26) { const mv = mat('folha', { color: cor, roughness: .6, side: THREE.DoubleSide }), mg = mat('galho', { color: '#5D4A35' }), fs = [], f = folha(.06, .024); for (let k = 0; k < 3; k++) { const a = k * 2.1 + .5, pts = [0, .35, .7, 1].map(t => [x + Math.cos(a) * h * .28 * t * t, y + h * t * (1 - k * .13), z + Math.sin(a) * h * .28 * t * t]); tubo(g, pts, .0028, mg); const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); for (let i = 0; i < n / 2; i++) { const p = cv.getPoint(.35 + .65 * i / (n / 2)); fs.push({ g: f, p: p.toArray(), r: [-.5 + rnd() * .7, i * 2.4 + rnd(), 0], e: .8 + rnd() * .5 }); } } por(g, ramo(fs), mv); }
function plantaGrande(g, x, z, mv) { cil(g, .15, .12, .28, mat('cachepo', { color: '#E8D9C0', roughness: .85, normalMap: tramaN() }), x, 0, z); cil(g, .135, .135, .01, mat('terra', { color: '#3A2A1D', roughness: 1 }), x, .272, z); const fs = [], cab = mat('galho', { color: '#55683A' }); for (let i = 0; i < 13; i++) { const a = i * 2.4, h = .5 + .075 * i, e = .1 + .13 * (1 - i / 16), p1 = [x + Math.cos(a) * e, .28 + h, z + Math.sin(a) * e]; tubo(g, [[x, .27, z], [x + Math.cos(a) * e * .3, .28 + h * .6, z + Math.sin(a) * e * .3], p1], .005, cab); fs.push({ g: folha(.27, .17), p: p1, r: [.25 + rnd() * .35, Math.PI / 2 - a, 0], e: .85 + rnd() * .35 }); } por(g, ramo(fs), mv); }
function pendente(g, x, y, z, mv, n = 5, comp = .7) { const fs = [], f = folha(.075, .062), cab = mat('galho', { color: '#5E7440' }); for (let k = 0; k < n; k++) { const a = k / n * 6.28, l = comp * (.5 + .5 * rnd()), pts = [[x, y, z], [x + Math.cos(a) * .09, y + .03, z + Math.sin(a) * .09], [x + Math.cos(a) * .125, y - l * .4, z + Math.sin(a) * .12], [x + Math.cos(a) * .115, y - l, z + Math.sin(a) * .11]]; tubo(g, pts, .0022, cab); const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); for (let i = 0; i < 15; i++) fs.push({ g: f, p: cv.getPoint(i / 14).toArray(), r: [.5 + rnd() * .6, Math.PI / 2 - a + (rnd() - .5) * 2.4, 0], e: .7 + rnd() * .5 }); } por(g, ramo(fs), mv); }
function moldura(g, tipo, w, h, m, x, y, z, ry) { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; g.add(q); const b = .018; entre(q, -w / 2 + b, w / 2 - b, -h / 2, -h / 2 + b, 0, .028, m); entre(q, -w / 2 + b, w / 2 - b, h / 2 - b, h / 2, 0, .028, m); entre(q, -w / 2, -w / 2 + b, -h / 2, h / 2, 0, .028, m); entre(q, w / 2 - b, w / 2, -h / 2, h / 2, 0, .028, m); const t = quadro(tipo).clone(); t.repeat.set(Math.min(1, w / h), Math.min(1, h / w)); t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2); por(q, new THREE.PlaneGeometry(w - b, h - b), new THREE.MeshStandardMaterial({ map: t, roughness: .7, name: 'quadro' }), 0, 0, .012); }

const luzCor = '#FFC58A';
let K = null; // paleta em uso
export const usarPaleta = p => { K = p; };
const brilho = (nome, cor, dia, noite, hora) => { const m = mat(nome, { color: cor, emissive: '#FFBE7D', emissiveIntensity: hora === 'noite' ? noite : dia, roughness: .8 }); m.userData.luz = true; return m; };

function mobilia(id, layout, cama, hora, G) {
  const { L: bl, C: bc } = CAMAS[cama], S = SALA, f = G.movel, naParede = layout === 'parede', luzes = [];
  const bg = new THREE.Group(); f.add(bg); // grupo local da cama: cabeceira em z=0, pés em +z
  if (naParede) { bg.position.set(S.L, 0, EIXO_Z); bg.rotation.y = -Math.PI / 2; } else { bg.position.set(S.L / 2, 0, S.C); bg.rotation.y = Math.PI; }
  // vão livre de cada lado da cama no eixo local
  const lado = naParede ? { '-1': EIXO_Z - bl / 2 - ARMARIO.p, '1': S.C - .09 - EIXO_Z - bl / 2 } : { '-1': (S.L - bl) / 2, '1': (S.L - bl) / 2 };
  const painel = naParede ? [-(EIXO_Z - ARMARIO.p) + .01, S.C - .1 - EIXO_Z] : [-S.L / 2 + .002, S.L / 2 - .002];
  const cr = s => { const w = Math.min(.42, lado[s] - .045); return [s * (bl / 2 + .025 + w / 2), w]; };
  const local = (x, y, z) => { bg.updateMatrixWorld(true); return bg.localToWorld(new THREE.Vector3(x, y, z)).toArray(); };
  const acende = (p, i, sombra, dist = 6) => luzes.push({ p, i, sombra, dist });
  const b = areaCama(layout, cama), A = ARMARIO;
  const tap = naParede ? [.12, 1.78, .98, 2.98] : [.1, 2.3, .93, 2.55];
  const porTapete = (tipo, r) => { const w = tap[1] - tap[0], d = tap[3] - tap[2], m = mat('tapete', { map: tapete(tipo, w, d), roughness: 1, normalMap: uma('trT', () => { const t = tramaN().clone(); t.repeat.set(5, 6); return t; }), normalScale: N(.7) }); const g = new THREE.BoxGeometry(w, .012, d); por(f, g, m, (tap[0] + tap[1]) / 2, .0065, (tap[2] + tap[3]) / 2); };
  const cort = (m, w = .44) => { if (!naParede) return; const mt = mat('trilho', { color: '#EDEBE6', roughness: .4 }); entre(G.S, .05, 2.35, 2.455, 2.475, S.C - .075, S.C - .045, mt); for (const x of [.07 + w / 2, 2.33 - w / 2]) por(G.S, cortina(w, 2.43, 7, .032), m, x, .02, S.C - .055); };
  const romana = m => { if (naParede) return; const [x0, x1, , y1] = S.janela, h = .46; por(G.S, grade(20, 60, (u, v) => { const y = y1 + .1 - v * h, k = Math.max(0, v - .45) / .55; return [x0 - .04 + u * (x1 - x0 + .08), y, S.C - .02 - .035 * k * Math.abs(Math.sin(k * Math.PI * 3)) - .008, u * 16, v * 5]; }), m); entre(G.S, x0 - .05, x1 + .05, y1 + .09, y1 + .125, S.C - .04, S.C, m, .005); };
  const tv = () => { if (!naParede) return; const m = mat('tv', { color: '#0B0C0D', roughness: .16, metalness: .2 }), z = EIXO_Z; entre(G.O, .014, .042, 1.02, 1.02 + .56, z - .485, z + .485, m, .006); entre(G.O, 0, .014, 1.15, 1.45, z - .2, z + .2, mat('tv-suporte', { color: '#222' })); };

  if (id === 'respiro') {
    const car = lenho('carvalho', ...K.mad), carV = lenho('carvalho-v', ...K.mad, .55, 'y'), linho = tecido('linho', K.clar), linho2 = tecido('linho-areia', K.neutro), salv = tecido('manta-salvia', K.acento, .14, 1.1), ceram = mat('ceramica', { color: K.ceram, roughness: .75 });
    // plataforma baixa que passa 4 cm do colchão
    entre(bg, -bl / 2 - .0, bl / 2 + .0, .1, .2, CAB, CAB + bc, car, .012); entre(bg, -bl / 2 + .12, bl / 2 - .12, 0, .1, CAB + .1, CAB + bc - .14, mat('base', { color: '#3B332A' }));
    caixa(bg, bl - .02, .22, bc - .02, linho, 0, .2, CAB + bc / 2, .05);
    // painel ripado de parede a parede
    const [p0, p1] = painel, hp = naParede ? 1.12 : 1.0; entre(bg, p0, p1, .0, hp, .001, .02, lenho('carvalho-fundo', mistura(K.mad[0], '#2a1c10', .4), mistura(K.mad[1], '#2a1c10', .35), .6, 'y')); const n = Math.floor((p1 - p0) / .042), rp = []; for (let i = 0; i < n; i++) { const g = new THREE.BoxGeometry(.026, hp, .024); g.translate(p0 + .021 + i * (p1 - p0 - .002) / n, hp / 2, .032); rp.push(uvMundo(g, [1.5, .75], 'y')); } por(bg, mergeGeometries(rp), carV); entre(bg, p0, p1, hp, hp + .022, 0, .055, car, .004);
    roupaDeCama(bg, bl, bc, .42, { edredom: linho, vira: linho2, manta: salv, fronha: linho2, fronha2: linho, cai: .2, almofadas: [{ w: .62, d: .3, m: salv, z: .53 }] });
    for (const s of [-1, 1]) { const [x, w] = cr(s); entre(bg, x - w / 2, x + w / 2, .34, .5, .046, .36, car, .008); entre(bg, x - w / 2 + .012, x + w / 2 - .012, .352, .485, .355, .3625, carV, .003); }
    const [xa] = cr(-1), [xb] = cr(1);
    // luminária de papel pendente do lado da porta, abajur do lado da janela
    const papel = brilho('papel', '#FBF3E2', .12, 1.5, hora), yl = 1.28; const lan = por(bg, grade(48, 40, (u, v) => { const a = u * 6.2832, p = v * Math.PI, r = .13 * (1 + .012 * Math.cos(p * 34)); return [r * Math.sin(p) * Math.cos(a), r * .86 * Math.cos(p), -r * Math.sin(p) * Math.sin(a)]; }), papel, xa, yl, .21, false); lan.material.side = THREE.DoubleSide; cil(bg, .0025, .0025, S.H - yl - .11, mat('fio', { color: '#2B2A28' }), xa, yl + .11, .21, 8); cil(bg, .04, .04, .02, mat('canopla', { color: '#F4F1EA' }), xa, S.H - .021, .21);
    acende(local(xa, yl, .21), 3.4, true);
    cil(bg, .05, .055, .018, ceram, xb, .5, .2); cil(bg, .012, .012, .15, ceram, xb, .518, .2, 12); const ab = brilho('abajur', '#FAF1DF', .1, 1.5, hora); torno(bg, [[.002, .075], [.05, .068], [.088, .035], [.095, 0], [.09, 0], [.08, .03], [.002, .06]], ab, xb, .645, .2).castShadow = false; acende(local(xb, .63, .28), 1.1, false, 4);
    vaso(bg, ceram, xa - .06, .5, .2, .8); galho(bg, xa - .06, .62, .2, .38, '#7D8A66'); livro(bg, xa + .07, .5, .24, .13, .19, .02, K.acento, .2); livro(bg, xa + .07, .52, .24, .12, .17, .016, K.neutro, .05);
    porTapete('la'); cort(tecido('cortina-linho', K.cort, .09, .5, { transparent: false })); romana(tecido('romana', K.cort)); tv();
    if (naParede) moldura(G.L, 'morro', 1.0, .56, car, S.L - .001, 1.68, EIXO_Z, -Math.PI / 2); else moldura(G.O, 'morro', 1.0, .6, car, .001, 1.5, 1.75, Math.PI / 2);
    // armário: moldura de carvalho e painéis claros com travessas
    const cx = mat('laca-clara', { color: K.alto, roughness: .6 }); entre(f, A.x0 + .01, A.x1, 0, 2.41, 0, .56, cx); entre(f, A.x0, A.x0 + .02, 0, 2.42, 0, .6, carV); entre(f, A.x0, A.x1, 2.42, S.H - .002, .02, .575, cx); const mw = (A.x1 - A.x0 - .02) / 2;
    [0, 1].forEach(i => { const x = A.x0 + .02 + i * mw, z = i ? .575 : .598, w = mw + (i ? 0 : .02); entre(f, x, x + w, .03, 2.4, z - .02, z - .006, cx); for (const a of [[x, x + .035, .03, 2.4], [x + w - .035, x + w, .03, 2.4]]) entre(f, ...a, z - .022, z, carV, .003); for (const y of [.03, .62, 1.21, 1.8, 2.365]) entre(f, x + .035, x + w - .035, y, y + (y === .03 || y > 2.3 ? .035 : .018), z - .021, z - .001, car, .002); });
  }

  if (id === 'barro') {
    const fr = lenho('freijo', ...K.mad), frV = lenho('freijo-v', ...K.mad, .5, 'y'), pal = mat('palhinha', { map: palha('#DDB980', '#6B4527'), roughness: .75 }, .075), cru = tecido('algodao-cru', K.clar), terra = tecido('linho-terracota', K.acento), mata = tecido('almofada-mata', K.sec), ocre = tecido('manta-ocre', K.ter, .16, 1.2), barroM = mat('barro-cru', { color: K.ceram, roughness: .92 });
    for (const x of [-1, 1]) for (const z of [CAB + .12, CAB + bc - .1]) cil(bg, .025, .017, .16, fr, x * (bl / 2 - .1), 0, z, 18);
    entre(bg, -bl / 2, bl / 2, .16, .27, CAB, CAB + bc, fr, .014); caixa(bg, bl - .02, .24, bc - .02, cru, 0, .26, CAB + bc / 2, .05);
    // cabeceira de palhinha
    const w = bl + .06, h = 1.0, x0 = -w / 2; entre(bg, x0, x0 + .055, 0, h, .012, .055, frV, .012); entre(bg, -x0 - .055, -x0, 0, h, .012, .055, frV, .012); entre(bg, x0, -x0, h - .055, h, .01, .057, fr, .012); entre(bg, x0, -x0, .42, .47, .012, .055, fr, .006); for (const s of [-1, 1]) entre(bg, s * w / 6 - .0175, s * w / 6 + .0175, .46, h - .05, .014, .053, frV, .006); entre(bg, x0 + .05, -x0 - .05, .46, h - .05, .028, .038, pal);
    roupaDeCama(bg, bl, bc, .5, { edredom: cru, vira: terra, manta: ocre, fronha: terra, fronha2: cru, cai: .25, almofadas: [{ w: .44, m: mata, x: -.22 }, { w: .44, d: .4, m: ocre, x: .24, z: .55 }] });
    for (const s of [-1, 1]) { const [x, lw] = cr(s), r = lw / 2; cil(bg, r, r, .024, fr, x, .5, .06 + r, 48); for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5, p = tubo(bg, [[x + Math.cos(a) * r * .55, .5, .06 + r + Math.sin(a) * r * .55], [x + Math.cos(a) * r * .85, 0, .06 + r + Math.sin(a) * r * .85]], .011, fr); } cil(bg, r * .55, r * .55, .012, fr, x, .2, .06 + r, 32);
      // arandela de barro
      const y = naParede ? 1.32 : 1.38; const d = cil(bg, .045, .045, .02, barroM, x, y, 0); d.rotation.x = Math.PI / 2; d.position.set(x, y, .01); tubo(bg, [[x, y, .01], [x, y + .03, .07], [x, y + .05, .1]], .006, barroM); const cup = torno(bg, [[.012, .1], [.05, .085], [.085, .04], [.1, 0], [.094, 0], [.078, .036], [.045, .076], [.01, .09]], barroM, x, y - .01, .105); cup.material.side = THREE.DoubleSide; const bu = por(bg, new THREE.SphereGeometry(.032, 20, 14), brilho('lampada', '#FFF1DC', .15, 6, hora), x, y + .012, .105, false); acende(local(x, y - .04, .12), 2.3, s < 0); }
    const [xa, wa] = cr(-1), [xb, wb] = cr(1), y = .524; vaso(bg, barroM, xa - .05, y, .2, 1); galho(bg, xa - .05, y + .16, .2, .3, '#4E6B3C', 30); livro(bg, xb + .02, y, .2, .14, .2, .024, K.sec, .3); livro(bg, xb + .02, y + .024, .2, .13, .18, .018, K.ter, .1); torno(bg, [[0, 0], [.028, 0], [.036, .03], [.037, .07], [.033, .07], [.03, .01], [0, .008]], barroM, xb + .02, y + .042, .2);
    porTapete('losango'); cort(tecido('cortina-algodao', K.cort)); romana(tecido('romana', K.cort)); tv();
    const fv = mat('folha', { color: '#3F6B3A', roughness: .5, side: THREE.DoubleSide });
    if (naParede) { plantaGrande(f, .2, 2.86, fv); moldura(G.L, 'arcos', .5, .66, fr, S.L - .001, 1.7, EIXO_Z - .3, -Math.PI / 2); moldura(G.L, 'folhas', .5, .66, fr, S.L - .001, 1.7, EIXO_Z + .3, -Math.PI / 2); }
    else { // prateleira alta com jiboia na parede direita, dupla de quadros na esquerda
      entre(G.L, S.L - .2, S.L, 1.78, 1.81, 1.15, 2.35, fr, .005); for (const z of [1.3, 2.2]) entre(G.L, S.L - .16, S.L, 1.68, 1.78, z - .01, z + .01, fr, .003); torno(G.L, [[0, 0], [.055, 0], [.075, .1], [.078, .13], [.07, .13], [.06, .02]], barroM, S.L - .1, 1.81, 2.12); pendente(G.L, S.L - .1, 1.93, 2.12, fv, 6, .62); [[K.acento, .23], [K.tap, .2], [K.sec, .24], [K.ter, .19], [K.sofa, .22]].forEach(([c, h], i) => entre(G.L, S.L - .17, S.L - .03, 1.81, 1.81 + h, 1.24 + i * .037, 1.272 + i * .037, mat('livro', { color: c, roughness: .7 }), .003)); vaso(G.L, mat('ceramica', { color: K.tap, roughness: .7 }), S.L - .1, 1.81, 1.66, 1.1);
      moldura(G.O, 'arcos', .46, .6, fr, .001, 1.55, 1.3, Math.PI / 2); moldura(G.O, 'folhas', .46, .6, fr, .001, 1.55, 1.84, Math.PI / 2);
    }
    // armário de freijó com portas de palhinha
    entre(f, A.x0 + .01, A.x1, 0, 2.41, 0, .56, frV); entre(f, A.x0, A.x1, 2.42, S.H - .002, .02, .575, frV); entre(f, A.x0, A.x0 + .02, 0, 2.42, .0, .6, frV); const mw = (A.x1 - A.x0 - .02) / 2;
    [0, 1].forEach(i => { const x = A.x0 + .02 + i * mw, z = i ? .575 : .598, ww = mw + (i ? 0 : .02); entre(f, x + .05, x + ww - .05, 1.0, 2.33, z - .015, z - .007, pal); entre(f, x + .05, x + ww - .05, .09, .95, z - .016, z - .005, frV); for (const a of [[x, x + .06, .03, 2.4], [x + ww - .06, x + ww, .03, 2.4]]) entre(f, ...a, z - .022, z, frV, .004); for (const [a, c] of [[.03, .1], [.94, 1.01], [2.32, 2.4]]) entre(f, x + .06, x + ww - .06, a, c, z - .022, z, fr, .004); });
  }

  if (id === 'penumbra') {
    const esc = lenho('nogueira', ...K.mad, .42), escV = lenho('nogueira-v', ...K.mad, .42, 'y'), cour = mat('estofado', { color: K.estof, roughness: .62, normalMap: plasterN(), normalScale: N(.5) }, .25), marf = tecido('percal-marfim', K.clar, .05, .3), petr = tecido('veludo-petroleo', K.acento, .05, .5), carv = tecido('manta-carvao', '#3D3A37', .16, 1.2), lat = mat('latao', { color: K.metal[0], metalness: 1, roughness: .3 }), preto = mat('preto', { color: '#17181A', roughness: .45, metalness: .3 });
    entre(bg, -bl / 2, bl / 2, .06, .28, CAB, CAB + bc, cour, .025); entre(bg, -bl / 2 + .06, bl / 2 - .06, 0, .06, CAB + .05, CAB + bc - .06, preto); caixa(bg, bl - .02, .25, bc - .02, marf, 0, .27, CAB + bc / 2, .05);
    // painel estofado em gomos, de parede a parede, com LED no topo
    const [p0, p1] = painel, hp = naParede ? 1.3 : 1.0, n = Math.round((p1 - p0) / .15), pw = (p1 - p0) / n; for (let i = 0; i < n; i++) caixa(bg, pw - .002, hp - .02, .055, cour, p0 + (i + .5) * pw, .02, .03, .026); entre(bg, p0, p1, hp, hp + .012, 0, .058, lat, .002);
    const led = entre(bg, p0 + .02, p1 - .02, hp + .012, hp + .02, .004, .016, brilho('led', '#FFE2B8', 0, 9, hora)); led.castShadow = false;
    if (hora === 'noite') { const k = uma('grad', () => { const c = tela(8, 256), g = c.getContext('2d'), q = g.createLinearGradient(0, 256, 0, 0); q.addColorStop(0, 'rgba(255,190,120,1)'); q.addColorStop(.12, 'rgba(255,176,104,.55)'); q.addColorStop(.45, 'rgba(255,160,90,.16)'); q.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 8, 256); return textura(c); }); const alto = naParede ? 1.1 : .5; const h = por(bg, new THREE.PlaneGeometry(p1 - p0 - .02, alto), new THREE.MeshBasicMaterial({ map: k, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .42, name: 'fx' }), (p0 + p1) / 2, hp + .02 + alto / 2, .003, false); h.receiveShadow = false; if (!naParede) h.visible = false; for (const t of [.2, .5, .8]) acende(local(p0 + (p1 - p0) * t, hp + .16, .2), .45, false, 2.6); }
    roupaDeCama(bg, bl, bc, .52, { edredom: marf, vira: petr, manta: carv, fronha: petr, fronha2: marf, cai: .24, almofadas: [{ w: .72, d: .32, m: tecido('almofada-caramelo', K.ter, .05, .5), z: .53 }] });
    for (const s of [-1, 1]) { const [x, w] = cr(s); entre(bg, x - w / 2, x + w / 2, .3, .5, .06, .38, escV, .006); entre(bg, x - w / 2 - .001, x + w / 2 + .001, .5, .515, .058, .384, mat('marmore', { map: nuvem('#1B1C1C', '#3C3E3C', 5), roughness: .14 }, .5), .003); entre(bg, x - w / 2 + .02, x + w / 2 - .02, .398, .402, .379, .386, lat);
      const yp = 1.16; cil(bg, .002, .002, S.H - yp - .22, preto, x, yp + .22, .22, 8); cil(bg, .022, .022, .22, lat, x, yp, .22, 28); por(bg, new THREE.SphereGeometry(.03, 24, 16), brilho('lampada', '#FFE9CC', .1, 7, hora), x, yp - .008, .22, false); cil(bg, .035, .035, .012, lat, x, S.H - .013, .22); acende(local(x, yp - .05, .27), 1.7, true); }
    const [xa] = cr(-1), [xb] = cr(1); livro(bg, xa + .02, .515, .22, .14, .2, .022, K.ter, .15); torno(bg, [[0, 0], [.03, 0], [.034, .004], [.034, .075], [.031, .075], [.03, .008], [0, .006]], mat('ambar', { color: '#7A4A20', roughness: .12 }), xb - .03, .515, .2); torno(bg, [[0, 0], [.05, 0], [.055, .01], [.05, .008], [0, .006]], lat, xb + .06, .515, .25);
    porTapete('escuro'); cort(tecido('blackout', K.cort, .06, .4), .5); romana(tecido('romana', K.cort)); tv();
    if (!naParede) moldura(G.O, 'noite', .9, .6, lat, .001, 1.5, 1.75, Math.PI / 2);
    // armário com portas de espelho bronze
    const esp = mat('espelho-bronze', { color: '#B49A80', metalness: 1, roughness: .06 }); esp.userData.espelho = true;
    entre(f, A.x0 + .01, A.x1, 0, 2.41, 0, .56, escV); entre(f, A.x0, A.x1, 2.42, S.H - .002, .02, .575, escV); entre(f, A.x0, A.x0 + .02, 0, 2.42, 0, .6, escV); const mw = (A.x1 - A.x0 - .02) / 2;
    [0, 1].forEach(i => { const x = A.x0 + .02 + i * mw, z = i ? .575 : .598, ww = mw + (i ? 0 : .02); entre(f, x + .01, x + ww - .01, .04, 2.39, z - .012, z - .006, esp); for (const a of [[x, x + .014, .03, 2.4], [x + ww - .014, x + ww, .03, 2.4], [x + .014, x + ww - .014, .03, .046], [x + .014, x + ww - .014, 2.384, 2.4]]) entre(f, ...a, z - .018, z, preto); });
  }
  const cr0 = cr(-1), cr1 = cr(1), obst = [[A.x0, 0, A.x1, A.p], [b.x0, b.z0, b.x1, b.z1], [0, .1, .72, .19]];
  for (const [x, w] of [cr0, cr1]) { const p = local(x - w / 2, 0, 0), q = local(x + w / 2, 0, .38); obst.push([Math.min(p[0], q[0]), Math.min(p[2], q[2]), Math.max(p[0], q[0]), Math.max(p[2], q[2])]); }
  return { luzes, obst };
}

/* ---------- montagem ---------- */
export function montar(cena, estado) {
  semente = 7; const G = {}; const raiz = new THREE.Group();
  for (const k of ['base', 'N', 'S', 'L', 'O', 'teto', 'hall', 'fora', 'movel']) { G[k] = new THREE.Group(); G[k].name = k; raiz.add(G[k]); }
  casca(G, CONCEITOS[estado.conceito], estado.hora);
  const { luzes, obst } = mobilia(estado.conceito, estado.layout, estado.cama, estado.hora, G);
  cena.add(raiz); return { raiz, G, luzes, obst, luzCor };
}
export function desmontar(cena, m) { cena.remove(m.raiz); m.raiz.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
export { THREE };
export { por, caixa, entre, cil, torno, tubo, grade, mat, lenho, tecido, pintura, palha, nuvem, madeira, textura, tela, pixels, relevo, almofada, pano, cortina, ramo, folha, vaso, galho, plantaGrande, pendente, moldura, livro, brilho, mobilia, ruido, hash, uma, N, rnd, quadro, tramaN, plasterN, paisagem, uvMundo, RoundedBoxGeometry, mergeGeometries };
export const semear = n => { semente = n; };
