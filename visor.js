// Câmeras, luz e navegação do apartamento
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { PALETAS } from './paletas.js';
import { perfil } from './quarto.js';
import { AMBIENTES, CASAL, CORTE, zona, onde, montarApto, desmontarApto } from './apto.js';

const lim = (v, a, b) => Math.min(b, Math.max(a, v)), OLHO = 1.6, RAIO = .14, CENTRO = [4.56, 2.62];
// abertura que ilumina cada zona de dia: posição, alvo, largura, altura, força
const VAOS = { social: [[2.9, 1.25, 4.2], [2.9, 1.1, 0], 2.3, 2.1, 5], varanda: [[2, 1.7, 5.3], [2, 1.2, 4], 3.8, 1.2, 4], banheiro: [[7.28, 1.75, .65], [5, 1.2, .65], .7, .7, 13], quarto2: [[5.42, 1.65, 5.18], [5.42, 1.2, 2], 1.24, 1.15, 8], casal: [[7.93, 1.65, 4.39], [7.93, 1.2, 1.2], 1.4, 1.15, 8] };
const MEIO = { social: [3.0, 1.4, 1.9], varanda: [2.2, 1.4, 4.8], banheiro: [5.95, 1.45, .75], quarto2: [5.2, 1.4, 3.6], casal: [CASAL[0] + 1.5, 1.35, CASAL[1] + 1] };

export function criarVisor(tela, rotulos, avisos, { leve = false } = {}) {
  perfil(leve);
  const R = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = leve ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = THREE.AgXToneMapping; R.localClippingEnabled = true; R.setClearColor('#000', 0);
  if (!leve) RectAreaLightUniformsLib.init(); const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .03, 80), corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 99);
  cena.environment = (() => { const s = new THREE.Scene(), g = new THREE.BoxGeometry(), b = (c, i, p, e) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(...p); m.scale.set(...e); s.add(m); }; b('#b9ab98', .55, [0, 0, 0], [8, 5, 8]); b('#ffffff', 6, [0, .3, 3.9], [3, 2.2, .1]); b('#ffe2bd', 2, [-3.9, .6, -1], [.1, .7, .7]); b('#7a5a3e', .5, [0, -2.4, 0], [7.8, .1, 7.8]); const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, .03).texture; p.dispose(); return t; })();

  const ceu = new THREE.HemisphereLight('#FFFDF8', '#D9BC9C', 1), sol = new THREE.DirectionalLight('#FFE9C9', 5), vao = leve ? new THREE.DirectionalLight('#EAF2FF', 1) : new THREE.RectAreaLight('#EAF2FF', 8, 1, 1);
  sol.position.set(CENTRO[0] - 4, 8, CENTRO[1] + 11.6); sol.target.position.set(CENTRO[0], 1, CENTRO[1]); sol.castShadow = true; const grande = Math.min(R.capabilities.maxTextureSize, leve ? 1536 : 4096); sol.shadow.mapSize.set(grande, grande); Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 4.6, bottom: -4.6, near: 1, far: 26 }); sol.shadow.bias = -.0004; sol.shadow.normalBias = .015;
  cena.add(ceu, sol, sol.target, vao); const geral = new THREE.AmbientLight('#FFFFFF', 0); if (leve) cena.add(vao.target, geral); // no modo leve, faz o papel da luz rebatida
  // cinco lâmpadas que acompanham o ambiente em que a pessoa está
  const lamp = Array.from({ length: leve ? 3 : 5 }, (_, i) => { const p = new THREE.PointLight('#FFC48C', 0, 6, 2); if (i < 2 && !leve) { p.castShadow = true; p.shadow.mapSize.set(1024, 1024); p.shadow.bias = -.004; p.shadow.normalBias = .035; p.shadow.radius = 4; p.shadow.camera.near = .04; } cena.add(p); return p; });

  let comp = null; if (!leve) { const alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), c = new EffectComposer(R, alvo), ao = new GTAOPass(cena, cam, 4, 4);
  ao.updateGtaoMaterial({ radius: .28, distanceExponent: 1.4, thickness: 1.2, scale: 1.15, samples: 16, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.5, rings: 2, samples: 12 }); ao.normalMaterial.side = THREE.DoubleSide;
  c.addPass(new RenderPass(cena, cam)); c.addPass(ao); c.addPass(new OutputPass()); comp = c; }
  const cubo = new THREE.WebGLCubeRenderTarget(leve ? 128 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), camCubo = new THREE.CubeCamera(.05, 40, cubo);

  let M = null, est = null, sujo = true, modo = 'andar', larg = 0, alt = 0, fino = !leve, lento = 0, assada = '', dpr = 0, antes = 0, z0 = null, aqui = null, espelhos = [], voo = null;
  const orb = { t: 0, f: .7, r: 1, alvo: new THREE.Vector3() }, pe = { x: 2.5, z: .5, y: OLHO, gira: 0, inc: 0 };

  function ilumina(z) { // ajusta a luz para a zona atual; a maquete usa uma luz por ambiente
    z0 = z; const noite = est.hora === 'noite', mq = modo !== 'andar', esc = PALETAS[est.p - 1].base === 'penumbra';
    ceu.intensity = noite ? (mq ? .75 : .46) : mq ? 1.7 : z === 'banheiro' ? 1.5 : 1.15; ceu.color.set(noite ? '#FFD9B0' : '#FFFDF8'); ceu.groundColor.set(noite ? '#8A6448' : '#D9BC9C');
    sol.intensity = 4.6; sol.visible = !noite; const v = VAOS[z]; vao.visible = !mq && !noite; vao.position.set(...v[0]); // luz apagada sai da conta de cada pixel
    if (leve) { vao.intensity = .7; vao.target.position.set(...v[1]); geral.color.set(noite ? '#FFE3C6' : '#FBFAFF'); geral.intensity = noite ? .22 : mq ? .35 : 1.5; } else { vao.intensity = v[4]; vao.width = v[2]; vao.height = v[3]; vao.lookAt(...v[1]); }
    cena.environmentIntensity = noite ? .2 : .42; R.toneMappingExposure = noite ? 1.85 : PALETAS[est.p - 1].suvinil ? 1.32 : (esc && z === 'casal' ? 1.3 : 1.12);
    const l = !noite ? [] : mq ? [{ p: [3, 2, 3.1], i: 3 }, { p: [CASAL[0] + 1.9, 1.7, 3.2], i: 2.6 }, { p: [2.6, 2, 1], i: 3 }, { p: [5.4, 2, 3.7], i: 2.6 }, { p: [6, 2, .7], i: 1.8 }] : [...M.luz[z]].sort((a, b) => !!b.sombra - !!a.sombra);
    lamp.forEach((p, i) => { const q = l[i]; p.visible = noite; p.intensity = q ? q.i * (mq ? 1 : .95) * (leve ? 1.15 : 1) : 0; if (q) p.position.set(...q.p); });
    const chave = M.raiz.uuid + (noite ? (leve ? 'n' : z + mq) : 'd'); if (chave !== assada) { assada = chave; assaSombra(); } reflete(); sujo = true;
  }
  const mostra = v => { R.localClippingEnabled = !v; M.G.teto.visible = M.G.fora.visible = v; M.G.tampas.visible = !v; corte.constant = v ? 99 : CORTE; };
  const mini = new THREE.WebGLRenderTarget(8, 8);
  function assaSombra() { mostra(true); R.shadowMap.needsUpdate = true; const a = R.getRenderTarget(); R.setRenderTarget(mini); R.render(cena, cam); R.setRenderTarget(a); }
  function reflete() { if (!espelhos.length) return; const an = modo === 'andar', usa = an && (z0 === 'casal' || z0 === 'banheiro'); if (usa) { espelhos.forEach(o => o.visible = false); mostra(true); camCubo.position.set(...MEIO[z0]); const t = R.toneMapping; R.toneMapping = THREE.NoToneMapping; camCubo.update(R, cena); R.toneMapping = t; espelhos.forEach(o => o.visible = true); } for (const o of espelhos) { const t = usa ? cubo.texture : null; if (o.material.envMap !== t) { o.material.envMap = t; o.material.needsUpdate = true; } o.material.envMapIntensity = usa ? (est.hora === 'noite' ? 5 : 2.2) : 1; } }

  function aplica(e) { est = { ...e }; if (M) desmontarApto(cena, M); M = montarApto(cena, PALETAS[est.p - 1], est.hora); espelhos = []; M.raiz.traverse(o => { if (o.isMesh && o.material.userData.espelho) espelhos.push(o); }); for (const k of ['paredes', 'preso']) M.G[k].traverse(o => { if (o.isMesh) { o.material.clippingPlanes = [corte]; } }); pontoCasal(); if (modo === 'andar' && (pe.y < 1.5 || preso(pe.x, pe.z))) ir(aqui || 'sala', true); ilumina(zona(pe.x, pe.z)); etiquetas(); }
  const olhar = (x, y, z, ax, ay, az) => { const dx = ax - x, dy = ay - y, dz = az - z; return { x, y, z, gira: Math.atan2(-dx, -dz), inc: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  function pontoCasal() { const p = PALETAS[est.p - 1].layout === 'parede', [a, b] = CASAL; AMBIENTES.find(q => q.id === 'casal').v = p ? [a + .16, OLHO, b + .72, a + 1.75, .72, b + 2.1] : [a + .16, OLHO, b + .72, a + 1.35, .8, b + 2.75]; }

  const preso = (x, z) => M.obst.some(o => x > o[0] - RAIO && x < o[2] + RAIO && z > o[1] - RAIO && z < o[3] + RAIO);
  function anda(dx, dz) { if (!preso(pe.x + dx, pe.z)) { pe.x += dx; sujo = true; } if (!preso(pe.x, pe.z + dz)) { pe.z += dz; sujo = true; } }
  function ir(id, seco) { const a = AMBIENTES.find(q => q.id === id); if (!a) return; const f = () => { const era = modo; modo = 'andar'; voo = null; Object.assign(pe, olhar(...a.v)); const z = zona(pe.x, pe.z); if (z !== z0 || era !== 'andar') ilumina(z); etiquetas(); sujo = true; }; if (seco || matchMedia('(prefers-reduced-motion:reduce)').matches) return f(); tela.style.opacity = 0; setTimeout(() => { f(); requestAnimationFrame(() => requestAnimationFrame(() => tela.style.opacity = 1)); }, 190); }
  async function fotos(cada) { // fotografa os oito ambientes com as cores atuais e volta para onde a pessoa estava
    const era = { modo, pe: { ...pe }, orb: { ...orb, alvo: orb.alvo.clone() } }, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 720; c.height = 480; ocupado = true;
    try { modo = 'andar'; for (const a of AMBIENTES) { Object.assign(pe, olhar(...a.v)); ilumina(zona(pe.x, pe.z)); posiciona(); cam.aspect = larg / alt; if (fino) comp.render(); else R.render(cena, cam); const q = Math.min(tela.width / 720, tela.height / 480), w = 720 * q, h = 480 * q; g.drawImage(tela, (tela.width - w) / 2, (tela.height - h) / 2, w, h, 0, 0, 720, 480); cada(a.id, c.toDataURL('image/jpeg', .85)); await new Promise(r => setTimeout(r, 20)); } }
    finally { ocupado = false; modo = era.modo; Object.assign(pe, era.pe); orb.t = era.orb.t; orb.f = era.orb.f; orb.r = era.orb.r; ilumina(zona(pe.x, pe.z)); etiquetas(); sujo = true; }
  }
  function vista(m) { modo = m; voo = null; if (m === 'andar') ir(aqui || 'sala', true); else { orb.alvo.set(CENTRO[0], m === 'planta' ? 0 : .3, CENTRO[1]); orb.t = m === 'planta' ? 0 : -.38; orb.f = .72; orb.r = 1; ilumina(z0 || 'social'); } etiquetas(); sujo = true; }

  function posiciona() {
    const q = larg / alt;
    if (modo === 'andar') { cam.fov = q < .8 ? 84 : lim(72 - (q - 1.3) * 9, 56, 78); cam.near = .03; cam.position.set(pe.x, pe.y, pe.z); cam.rotation.set(pe.inc, pe.gira, 0, 'YXZ'); mostra(true); }
    else { const top = modo === 'planta', girado = top && q < .8; cam.fov = top ? 10 : 30; cam.near = .3; const h = Math.tan(cam.fov * Math.PI / 360), wx = top ? (girado ? 6.2 : 10.1) : 10.6, wy = top ? (girado ? 13.4 : 7.6) : 8.2, d = Math.max(wy / 2 / h, wx / 2 / h / q) * orb.r, f = top ? .0001 : orb.f, t = girado ? Math.PI / 2 : orb.t; cam.position.set(orb.alvo.x + d * Math.sin(f) * Math.sin(t), orb.alvo.y + d * Math.cos(f), orb.alvo.z + d * Math.sin(f) * Math.cos(t)); cam.up.set(0, 1, 0); cam.lookAt(orb.alvo); mostra(false); }
    cam.aspect = q; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  let et = [];
  function etiquetas() { rotulos.replaceChildren(); et = []; if (modo === 'andar') return; for (const a of AMBIENTES) { const b = document.createElement('button'), s = document.createElement('small'); b.textContent = a.nome; if (modo === 'planta') { s.textContent = a.m || ''; b.append(s); } b.onclick = () => avisos.entrar(a.id); rotulos.append(b); et.push([a, b]); } }
  const v3 = new THREE.Vector3(); function poeEtiquetas() { for (const [a, b] of et) { v3.set((a.r[0] + a.r[2]) / 2, .5, (a.r[1] + a.r[3]) / 2).project(cam); b.style.transform = `translate(${(v3.x + 1) / 2 * larg}px,${(1 - v3.y) / 2 * alt}px) translate(-50%,-50%)`; } }
  function desenha() { posiciona(); if (fino && modo === 'andar') comp.render(); else R.render(cena, cam); poeEtiquetas(); if (modo === 'andar') { const o = onde(pe.x, pe.z) || aqui; if (o !== aqui) { aqui = o; avisos.local(o); } avisos.posicao(pe.x, pe.z, pe.gira); } }
  function tamanho() { const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h || (w === larg && h === alt)) return; larg = w; alt = h; resolucao(dpr || Math.min(devicePixelRatio || 1, leve ? 1.3 : w * h > 9e5 ? 1.5 : 2)); }
  function resolucao(p) { dpr = p; R.setPixelRatio(p); R.setSize(larg, alt, false); if (comp) { comp.setPixelRatio(p); comp.setSize(larg, alt); } sujo = true; }
  const obs = new ResizeObserver(() => { tamanho(); if (M && !parado && sujo) { sujo = false; desenha(); } }); obs.observe(tela);

  const teclas = new Set(), dedos = new Map(); let manche = [0, 0], moveu = 0, pinca = 0;
  tela.addEventListener('pointerdown', e => { tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); moveu = 0; voo = null; tela.focus({ preventScroll: true }); });
  tela.addEventListener('pointermove', e => { const d = dedos.get(e.pointerId); if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; dedos.set(e.pointerId, [e.clientX, e.clientY]); moveu += Math.abs(dx) + Math.abs(dy); if (dedos.size === 2) { const [a, b] = [...dedos.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinca) zoom(pinca / q); pinca = q; return; } if (modo === 'andar') { const k = .0042 * (cam.fov / 70); pe.gira += dx * k; pe.inc = lim(pe.inc + dy * k, -1.35, 1.35); } else if (modo === 'maquete') { orb.t -= dx * .007; orb.f = lim(orb.f - dy * .006, .12, 1.3); } sujo = true; });
  const solta = e => { if (dedos.delete(e.pointerId) && moveu < 6 && e.type === 'pointerup' && modo === 'andar') caminha(e); pinca = 0; }; tela.addEventListener('pointerup', solta); tela.addEventListener('pointercancel', solta);
  const raio = new THREE.Raycaster();
  function caminha(e) { const r = tela.getBoundingClientRect(); raio.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, cam); const h = raio.intersectObjects([M.G.base, M.G.movel, M.G.paredes], true)[0]; if (!h || h.point.y > .05) return; const dx = h.point.x - pe.x, dz = h.point.z - pe.z, L = Math.hypot(dx, dz), n = Math.ceil(L / .04); let k = 0; while (k < n && !preso(pe.x + dx * (k + 1) / n, pe.z + dz * (k + 1) / n)) k++; if (k) voo = { a: { ...pe }, b: { ...pe, x: pe.x + dx * k / n, z: pe.z + dz * k / n, y: OLHO }, t0: performance.now(), ms: 350 + 330 * L * k / n }; }
  function zoom(k) { if (modo === 'andar') return; orb.r = lim(orb.r * k, .35, 1.5); sujo = true; }
  tela.addEventListener('wheel', e => { if (!e.ctrlKey && !document.fullscreenElement) return; e.preventDefault(); zoom(1 + e.deltaY * .001); }, { passive: false });
  const mapa = { w: 'f', arrowup: 'f', s: 't', arrowdown: 't', a: 'e', d: 'd', arrowleft: 'ge', arrowright: 'gd', q: 'ge', e: 'gd' };
  tela.addEventListener('keydown', e => { const k = mapa[e.key.toLowerCase()]; if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); teclas.add(k); }); tela.addEventListener('keyup', e => teclas.delete(mapa[e.key.toLowerCase()])); tela.addEventListener('blur', () => teclas.clear());
  let ult = 0, parado = false, ocupado = false;
  function quadro(t) {
    if (parado) return; requestAnimationFrame(quadro); if (ocupado) return; const dt = Math.min(.05, (t - ult) / 1000 || 0); ult = t; if (!M || !larg) return; const k = n => teclas.has(n) ? 1 : 0, fr = k('f') - k('t') - manche[1], la = k('d') - k('e') + manche[0], g = k('ge') - k('gd');
    if (g) { if (modo === 'andar') pe.gira += g * dt * 1.7; else orb.t -= g * dt * 1.4; sujo = true; }
    if (modo === 'andar' && (fr || la)) { voo = null; const v = 1.4 * dt, s = Math.sin(pe.gira), c = Math.cos(pe.gira); anda((-s * fr + c * la) * v, (-c * fr - s * la) * v); }
    if (voo) { const q = lim((performance.now() - voo.t0) / voo.ms, 0, 1), e = q * q * (3 - 2 * q); for (const n of ['x', 'y', 'z']) pe[n] = voo.a[n] + (voo.b[n] - voo.a[n]) * e; if (q === 1) voo = null; sujo = true; }
    if (sujo) { sujo = false; if (modo === 'andar') { const z = zona(pe.x, pe.z); if (z !== z0) { ilumina(z); sujo = false; } } desenha();
      // quadros seguidos acima de 36 ms: primeiro tira o acabamento extra, depois baixa a resolução
      const q = t - antes; antes = t; if (q < 400) { lento = q > 36 ? lento + 1 : Math.max(0, lento - 1); if (lento > (leve ? 8 : 16)) { lento = 0; if (fino) { fino = false; sujo = true; } else if (dpr > .75) resolucao(Math.max(.7, dpr * .82)); } } }
  }
  requestAnimationFrame(quadro);
  tela.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!parado) avisos.erro('O 3D parou neste aparelho. Recarregue a página para voltar.'); });
  return { aplica, vista, ir, zoom, fotos, leve, fim() { parado = true; obs.disconnect(); if (M) desmontarApto(cena, M); R.dispose(); R.forceContextLoss(); }, manche: (x, y) => { manche = [x, y]; }, get modo() { return modo; }, teste: { para() { parado = true; }, desenha() { tamanho(); desenha(); }, pe, orb, preso, R, get M() { return M; } } };
}
