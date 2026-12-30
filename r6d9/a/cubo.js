"use strict";
// El cubo mágico de tapas: tres pisos que giran, y adentro la agenda con el nombre en dorado.
// Habla con la página así:  window.cubo3d.armar(i) · .nombre("Sofi") · .mezclar() · .abrir(true) · .hoja(canvas)
// y avisa con los eventos de window "cubo:tapa" {i, clave} · "cubo:mezcla" · "cubo:abre" {si}
(() => {
  const T = window.T3, J = document.querySelector("#cubo"), lienzo = J.querySelector("canvas"), lugar = J.querySelector(".lugar"), quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const TAPAS = [
    { clave: "ceibo", plancha: "#122a1c", tela: "#1b3a27", elastico: "#d9563b" },
    { clave: "rio", plancha: "#06214d", tela: "#0a2f66", elastico: "#c9b8ea" },
    { clave: "patio", plancha: "#4a2413", tela: "#8a452a", elastico: "#f0dcbc" },
    { clave: "siesta", plancha: "#37431a", tela: "#eebf4a", elastico: "#5a6b2c" },
  ];
  const lim = (a, b, x) => Math.max(a, Math.min(b, x)), suave = x => x * x * (3 - 2 * x), sale = x => 1 - (1 - x) ** 4, PI = Math.PI, C = PI / 2;
  const R = new T.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "high-performance" });
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.autoUpdate = false;
  const E = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 60), anis = Math.min(8, R.capabilities.getMaxAnisotropy());

  // ——— el estudio: paneles de luz que se reflejan en el dorado
  { const s = new T.Scene(), panel = (w, h, x, y, z, f, c = "#fff") => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: new T.Color("#8d8794").multiplyScalar(.62), side: T.BackSide })));
    panel(12, 7, 0, 12, 2, 5.2); panel(3.2, 13, -11, 3, 6, 6.5, "#fff4e2"); panel(2, 13, 12, 2, 4, 5, "#eef3ff"); panel(9, 1.6, 2, 5, 13, 4.5); panel(6, 6, 7, -2, -11, 2); panel(16, 8, 0, -12, 3, .5, "#cbb9e8"); panel(5, 2.4, -4, -1.5, 14, 1.5);
    const pm = new T.PMREMGenerator(R); E.environment = pm.fromScene(s, .025).texture; pm.dispose(); }
  const sol = new T.DirectionalLight("#fff6e8", 1.9); sol.position.set(-4.5, 9, 6.5); sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 2, far: 22 }); sol.shadow.radius = 5; sol.shadow.bias = -.0006; sol.shadow.normalBias = .03; E.add(sol); const frente_ = new T.DirectionalLight("#fff", .75); frente_.position.set(1, 1.5, 9); E.add(frente_);
  const piso = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: .2, color: "#120c26" })); piso.rotation.x = -C; piso.position.y = -2.02; piso.receiveShadow = true; E.add(piso);
  // sombra de apoyo: una mancha blanda debajo
  const mancha = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, "rgba(18,10,38,.62)"); g.addColorStop(.5, "rgba(18,10,38,.26)"); g.addColorStop(1, "rgba(18,10,38,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const m = new T.Mesh(new T.PlaneGeometry(6.4, 6.4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -C; m.position.y = -2; E.add(m); return m; })();

  // ——— materiales
  const cargador = new T.TextureLoader(), baja = (u, color) => new Promise((ok, no) => cargador.load(u, t => { t.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = anis; ok(t); }, undefined, no));
  const lienzoNuevo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const trama = (() => { const c = lienzoNuevo(64, 64), x = c.getContext("2d"), d = x.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const a = i % 64, b = i >> 6, v = ((a >> 2) + (b >> 2)) % 2 ? Math.sin((a % 4 + .5) / 4 * PI) : Math.sin((b % 4 + .5) / 4 * PI), n = 90 + v * 120 + Math.random() * 30; d.data.set([n, n, n, 255], i * 4); } x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = anis; return t; })();
  const plastico = new T.MeshPhysicalMaterial({ color: "#f4ecdf", roughness: .34, clearcoat: .6, clearcoatRoughness: .22 });
  const caras = [], unos = TAPAS.map(t => new T.MeshPhysicalMaterial({ color: t.elastico, roughness: .42, clearcoat: .5, clearcoatRoughness: .2 }));

  // ——— el cubo
  const redondo = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -C, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, C); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, C, PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, PI, PI * 1.5); return s; };
  const cuerpo = new T.RoundedBoxGeometry(.985, .985, .985, 5, .1);
  const plaquita = (c, f) => { const g = new T.ExtrudeGeometry(redondo(.84, .84, .1), { depth: .022, bevelEnabled: true, bevelSize: .016, bevelThickness: .014, bevelSegments: 3, curveSegments: 7 }), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (c + .5 + p.getX(i)) / 3, (f + .5 + p.getY(i)) / 3); return g; };
  const PLACAS = Array.from({ length: 9 }, (_, i) => plaquita(i % 3, i / 3 | 0)), mundo = new T.Group(), dado = new T.Group(), libro = new T.Group(); E.add(mundo); mundo.add(dado, libro);
  const pisos = [0, 1, 2].map(() => { const g = new T.Group(); dado.add(g); return { g, a: 0, v: 0, va: 0 }; }), cubitos = [], blancos = [];
  function hacerCubo() {
    for (let y = 0; y < 3; y++) for (let x = -1; x < 2; x++) for (let z = -1; z < 2; z++) {
      const g = new T.Group(), m = new T.Mesh(cuerpo, plastico); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(x, y - 1, z); g.userData.piso = y; m.userData.piso = y; blancos.push(m);
      const pone = (geo, mat, ry, rx) => { const p = new T.Mesh(geo, mat); p.rotation.set(rx || 0, ry || 0, 0, "YXZ"); p.translateZ(.478); p.receiveShadow = true; g.add(p); };
      if (z === 1) pone(PLACAS[y * 3 + x + 1], caras[0], 0); if (x === 1) pone(PLACAS[y * 3 + 1 - z], caras[1], C); if (z === -1) pone(PLACAS[y * 3 + 1 - x], caras[2], PI); if (x === -1) pone(PLACAS[y * 3 + z + 1], caras[3], -C);
      if (y === 2) pone(PLACAS[4], unos[(x + z * 2 + 9) % 4], 0, -C); if (y === 0) pone(PLACAS[4], plastico, 0, C);
      const d = new T.Vector3(x + (Math.random() - .5) * .5, (y - 1) * 1.1 + .15, z + (Math.random() - .5) * .5).normalize(); g.userData.va = d; g.userData.pos = g.position.clone(); g.userData.gira = new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(9);
      pisos[y].g.add(g); cubitos.push(g);
    }
  }

  // ——— la agenda
  const AN = 2.36, AL = 3.24, GR = .3, W = 896, H = 1230, cartel = { x: 188, y: 356, w: 520, h: 430 };
  const dib = lienzoNuevo(W, H), met = lienzoNuevo(W, H), tDib = new T.CanvasTexture(dib), tMet = new T.CanvasTexture(met); tDib.colorSpace = T.SRGBColorSpace; tDib.anisotropy = tMet.anisotropy = anis;
  const hoja = lienzoNuevo(720, 1000), tHoja = new T.CanvasTexture(hoja); tHoja.colorSpace = T.SRGBColorSpace; tHoja.anisotropy = anis;
  const tapaMat = new T.MeshPhysicalMaterial({ map: tDib, roughnessMap: tMet, metalnessMap: tMet, metalness: 1, roughness: 1, bumpMap: trama, bumpScale: .55 }), telaMat = new T.MeshStandardMaterial({ roughness: .72, bumpMap: trama, bumpScale: .5 }), hojaMat = new T.MeshStandardMaterial({ map: tHoja, roughness: .86 }), papel = new T.MeshStandardMaterial({ color: "#f7f1e4", roughness: .9 }), metal = new T.MeshStandardMaterial({ color: "#eec46e", metalness: 1, roughness: .2 }), goma = new T.MeshStandardMaterial({ roughness: .8 }), guarda = new T.MeshStandardMaterial({ roughness: .8 });
  const tapa = new T.Group(), elastico = new T.Group();
  function hacerLibro() {
    const plana = (w, h, d, r) => { const g = new T.ExtrudeGeometry(redondo(w, h, r), { depth: d, bevelEnabled: true, bevelSize: .014, bevelThickness: .012, bevelSegments: 2, curveSegments: 8 }), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; };
    trama.repeat.set(26, 36); const dura = plana(AN, AL, .05, .09), pon = (g, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    pon(libro, dura, telaMat, 0, 0, -GR / 2 - .06);
    // el canto de las hojas, rayado
    const c = lienzoNuevo(8, 128), x = c.getContext("2d"); for (let i = 0; i < 128; i++) { const v = 216 + Math.random() * 34; x.fillStyle = `rgb(${v},${v - 6},${v - 20})`; x.fillRect(0, i, 8, 1); } const canto = new T.CanvasTexture(c); canto.colorSpace = T.SRGBColorSpace; const cv = canto.clone(); cv.center.set(.5, .5); cv.rotation = C; const mc = new T.MeshStandardMaterial({ map: canto, roughness: .95 }), mv = new T.MeshStandardMaterial({ map: cv, roughness: .95 });
    const bloque = new T.Mesh(new T.BoxGeometry(AN - .12, AL - .12, GR - .02), [mv, mv, mc, mc, hojaMat, papel]); bloque.position.set(.02, 0, .0); bloque.castShadow = bloque.receiveShadow = true; libro.add(bloque);
    // tapa de adelante, con el eje en el espiral
    tapa.position.set(-AN / 2 + .09, 0, 0); libro.add(tapa); pon(tapa, dura, [tapaMat, telaMat], AN / 2 - .09, 0, GR / 2 + .004); pon(tapa, new T.PlaneGeometry(AN - .1, AL - .1), guarda, AN / 2 - .09, 0, GR / 2 - .012).rotation.y = PI;
    // espiral de metal
    const aro = new T.TorusGeometry(.235, .0175, 8, 26), n = 15, esp = new T.InstancedMesh(aro, metal, n * 2), o = new T.Object3D(); for (let i = 0; i < n * 2; i++) { const k = i >> 1; o.position.set(-AN / 2 + .02, -AL / 2 + .26 + k * (AL - .52) / (n - 1) + (i % 2 ? .034 : -.034), .0); o.rotation.set(C, 0, 0); o.scale.set(.82, 1, 1); o.updateMatrix(); esp.setMatrixAt(i, o.matrix); } esp.castShadow = true; libro.add(esp);
    const g = GR + .17; for (const [w, h, d, x, y, z] of [[.075, AL + .035, .014, 0, 0, g / 2 - .004], [.075, .014, g, 0, AL / 2 + .02, -.01], [.075, .014, g, 0, -AL / 2 - .02, -.01], [.075, AL + .035, .014, 0, 0, -g / 2 - .012]]) pon(elastico, new T.BoxGeometry(w, h, d), goma, x, y, z); elastico.position.x = AN / 2 - .27; libro.add(elastico);
    libro.visible = false;
  }
  let nombre = "", cual = 0, artes = [], oros = [];
  function escribirNombre(x, color, t) {
    const pal = t.trim().split(/\s+/), una = t.length <= 9 || pal.length < 2, r = una ? [t] : (() => { let k = 1, m = 1e9; for (let i = 1; i < pal.length; i++) { const d = Math.max(pal.slice(0, i).join(" ").length, pal.slice(i).join(" ").length); if (d < m) { m = d; k = i; } } return [pal.slice(0, k).join(" "), pal.slice(k).join(" ")]; })();
    let c = una ? 168 : 116; x.font = `${c}px Playball`; const w = Math.max(...r.map(s => x.measureText(s).width)), max = cartel.w - 84; if (w > max) { c *= max / w; x.font = `${c}px Playball`; }
    x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "alphabetic"; const cy = cartel.y + cartel.h * .47; r.forEach((s, i) => x.fillText(s, W / 2, cy + c * .3 + (i - (r.length - 1) / 2) * c * .96));
  }
  const contorno = (x, m) => { const { x: a, y: b, w, h } = cartel, r = 46 - m * .4; x.beginPath(); x.moveTo(a + m + r, b + m); x.lineTo(a + w - m - r, b + m); x.arc(a + w - m, b + m, r, PI, C, true); x.lineTo(a + w - m, b + h - m - r); x.arc(a + w - m, b + h - m, r, -C, PI, true); x.lineTo(a + m + r, b + h - m); x.arc(a + m, b + h - m, r, 0, -C, true); x.lineTo(a + m, b + m + r); x.arc(a + m, b + m, r, C, 0, true); x.closePath(); };
  function pintarTapa() {
    if (!artes.length) return; const t = TAPAS[cual], x = dib.getContext("2d"), y = met.getContext("2d"), corte = (1 - W / H) / 2, a = artes[cual], o = oros[cual], negro = "rgb(0,158,0)", oro = "rgb(0,62,255)", dorado = "#eec46e";
    x.drawImage(a, a.width * corte, 0, a.width * (1 - corte * 2), a.height, 0, 0, W, H); y.drawImage(o, o.width * corte, 0, o.width * (1 - corte * 2), o.height, 0, 0, W, H);
    contorno(x, 0); x.fillStyle = t.plancha; x.fill(); contorno(y, 0); y.fillStyle = negro; y.fill();
    for (const [c, col] of [[x, dorado], [y, oro]]) { c.strokeStyle = col; contorno(c, 2); c.lineWidth = 7; c.stroke(); contorno(c, 19); c.lineWidth = 2.5; c.stroke(); escribirNombre(c, col, nombre === " " ? "" : nombre || "Tu nombre"); c.font = "62px Caprasimo"; c.fillText("2027", W / 2, cartel.y + cartel.h - 58); c.fillRect(W / 2 - 150, cartel.y + cartel.h - 82, 62, 3); c.fillRect(W / 2 + 88, cartel.y + cartel.h - 82, 62, 3); }
    for (const c of [x, y]) { c.fillStyle = c === x ? "rgba(0,0,0,.72)" : negro; for (let k = 0; k < 15; k++) { const cy = H * (1 - (.26 + k * (AL - .52) / 14) / AL); c.beginPath(); c.roundRect(26, cy - 21, 17, 42, 8); c.fill(); } }
    tDib.needsUpdate = tMet.needsUpdate = true; telaMat.color.set(t.tela); goma.color.set(t.elastico); guarda.color.set(t.elastico);
  }
  function hojaPropia() { const x = hoja.getContext("2d"), t = TAPAS[cual], a = artes[cual]; x.fillStyle = "#fbf6ea"; x.fillRect(0, 0, 720, 1000); if (a) x.drawImage(a, 0, a.height * .3, a.width, a.height * .3, 0, 0, 720, 216); x.fillStyle = "#231c33"; x.textAlign = "center"; x.font = "40px 'Instrument Sans'"; x.fillText("Esta agenda es de", 360, 400); let c = 150; x.font = `${c}px Playball`; const w = x.measureText(nombre || "…").width; if (w > 600) { c *= 600 / w; x.font = `${c}px Playball`; } x.fillStyle = t.clave === "siesta" ? "#b5531a" : t.tela; x.fillText(nombre || "…", 360, 550); x.strokeStyle = "#cfc4ae"; x.lineWidth = 2; for (const y of [600, 720, 800, 880]) { x.beginPath(); x.moveTo(90, y); x.lineTo(630, y); x.stroke(); } x.fillStyle = "#7d7365"; x.textAlign = "left"; x.font = "26px 'Instrument Sans'"; x.fillText("Si la encontrás, llamame:", 90, 690); tHoja.needsUpdate = true; }

  // ——— cámara: el objeto entra justo en el hueco que le deja la página
  let ancho = 0, alto = 0, foco = 0, focoVa = 0, unidad = 90;
  function encuadre() {
    const r = lugar.getBoundingClientRect(), b = lienzo.getBoundingClientRect(); if (!r.width || !b.width) return; const abre = suave(focoVa), an = 4.5 + (3.15 - 4.5) * suave(foco) + abre * 1.75, al = 4.75 + (3.95 - 4.75) * suave(foco), hueco = (innerWidth < 1024 ? 46 : 0) * (1 - suave(foco)), porU = Math.min((r.width - hueco) / an, r.height / al), k = Math.tan(cam.fov / 2 * PI / 180), D = alto / porU / 2 / k; unidad = porU;
    cam.aspect = ancho / alto; const ele = .3 - .2 * suave(foco); cam.position.set(0, Math.sin(ele) * D, Math.cos(ele) * D); cam.lookAt(0, -.12 + .12 * foco, 0); const cx = r.left - b.left + (r.width - hueco) / 2, cy = r.top - b.top + r.height / 2; cam.setViewOffset(ancho, alto, ancho / 2 - cx, alto / 2 - cy, ancho, alto); cam.updateProjectionMatrix();
  }
  function medir() { const b = J.getBoundingClientRect(); ancho = Math.round(b.width); alto = Math.round(b.height); R.setPixelRatio(Math.min(devicePixelRatio || 1, ancho < 700 ? 2 : 1.75)); R.setSize(ancho, alto, false); encuadre(); ver(); }

  // ——— el andar
  let fase = "mezcla", reloj = 0, desde = 0, antes = 0, corre = false, visible = true, base = -.46, yaw = base, yawV = 0, yawVa = base, inc = 0, incVa = 0, gx = 0, gxVa = 0, abierta = 0, abiertaVa = 0, invita = 0, tocado = false, elegida = -1;
  const ver = () => { if (!corre && visible && !document.hidden) { corre = true; antes = performance.now(); requestAnimationFrame(cuadro); } };
  function cuadro(t) { if (!corre) return; const dt = Math.min(.04, (t - antes) / 1000 || .016); antes = t; reloj += dt; const sigue = paso(dt); R.shadowMap.needsUpdate = true; encuadre(); R.render(E, cam); if (sigue && visible && !document.hidden) requestAnimationFrame(cuadro); else corre = false; }
  const resorte = (o, a, v, va, dt, k, c) => { o[v] += ((o[va] - o[a]) * k - o[v] * c) * dt; o[a] += o[v] * dt; return Math.abs(o[va] - o[a]) > .0006 || Math.abs(o[v]) > .004; };
  function paso(dt) {
    let sigue = false; for (const p of pisos) { if (!p.lleva) sigue = resorte(p, "a", "v", "va", dt, 260, 21) || sigue; p.g.rotation.y = p.a; }
    const y = { yaw, yawV, yawVa }; sigue = resorte(y, "yaw", "yawV", "yawVa", dt, fase === "agenda" ? 60 : 90, fase === "agenda" ? 11 : 13) || sigue; yaw = y.yaw; yawV = y.yawV;
    const s = Math.min(1, dt * 7); inc += (incVa - inc) * s; gx += (gxVa - gx) * s; sigue = sigue || Math.abs(incVa - inc) + Math.abs(gxVa - gx) > .001;
    if (Math.abs(abiertaVa - abierta) > .001) { abierta += (abiertaVa - abierta) * Math.min(1, dt * 4.2); sigue = true; } focoVa = abierta;
    if (fase === "revienta" || fase === "vuelve") { sigue = true; desde += dt; reventar(); }
    if (invita > 0) { invita -= dt; sigue = true; const k = Math.sin(lim(0, 1, invita / .9) * PI); pisos[1].g.rotation.y = pisos[1].a + k * .17; }
    dado.rotation.set(inc * .25, yaw, 0); libro.rotation.set(inc, (fase === "agenda" ? yaw : libroGira) + gx, 0); libro.position.x = abierta * AN * .5; tapa.rotation.y = -abierta * 2.93; elastico.visible = abierta < .02; mancha.material.opacity = fase === "agenda" ? .75 : 1; mancha.scale.set(foco ? .72 + abierta * .5 : 1, foco ? .5 : 1, 1); mancha.position.x = 0;
    return sigue;
  }
  let libroGira = 0;
  function reventar() { // los cubitos salen volando y la agenda queda en el medio; al revés, vuelven
    const ida = fase === "revienta", largo = 1.25, k = lim(0, 1, (desde - (ida ? .42 : 0)) / largo), t = ida ? k : 1 - k, e = ida ? sale(t) : t * t; dado.visible = t < .995;
    for (const c of cubitos) { const u = c.userData; c.position.copy(u.pos).addScaledVector(u.va, e * 5.4); c.position.y -= t * t * 1.4; c.rotation.set(u.gira.x * e * .6, u.gira.y * e * .6, u.gira.z * e * .6); c.scale.setScalar(Math.max(.001, 1 - suave(lim(0, 1, (t - .15) / .75)))); }
    const a = ida ? sale(lim(0, 1, (desde - .46) / 1.25)) : 1 - suave(lim(0, 1, desde / .5)); libro.visible = a > .01; libro.scale.setScalar(Math.max(.001, .25 + a * .75) * (a > .01 ? 1 : .001)); libroGira = (1 - a) * -4.4 + (ida ? 0 : 0); foco = a; piso.material.opacity = .2;
    if (ida && k >= 1 && a > .999) { fase = "agenda"; foco = 1; yaw = libroGira; yawV = 0; yawVa = -.2; J.dataset.fase = "agenda"; }
    if (!ida && k >= 1) { fase = "mezcla"; foco = 0; libro.visible = false; J.dataset.fase = "mezcla"; }
  }
  const avisar = (n, d) => window.dispatchEvent(new CustomEvent("cubo:" + n, { detail: d }));
  const vuelta = a => ((Math.round(a / C) % 4) + 4) % 4, frente = () => (4 - vuelta(pisos[1].va + yawVa - base)) % 4;
  function revisar() { if (fase !== "mezcla") return; const v = pisos.map(p => vuelta(p.va)); if (v[0] === v[1] && v[1] === v[2]) ganar(); }
  function ganar() { cual = frente(); elegida = cual; pintarTapa(); hojaPropia(); fase = "gana"; J.dataset.fase = "gana"; suena("calza", .9); navigator.vibrate?.([12, 40, 18]); yawVa = Math.round((yawVa - base) / C) * C; avisar("tapa", { i: cual, clave: TAPAS[cual].clave }); ver();
    setTimeout(() => { suena("oro", .9); suena("abre", .35); desde = 0; fase = "revienta"; if (quieto) desde = 9; ver(); }, quieto ? 0 : 560); }
  function mezclar(i) { if (fase !== "agenda") return; abiertaVa = 0; const v = [1, 0, 3]; pisos.forEach((p, k) => { p.a = p.va = (v[k] - (elegida < 0 ? 0 : elegida)) * C; p.v = 0; }); yaw = yawVa = base; yawV = 0; desde = quieto ? 9 : 0; fase = "vuelve"; J.dataset.fase = "vuelve"; avisar("mezcla", {}); if (i != null) setTimeout(() => armar(i), quieto ? 30 : 1350); ver(); }
  function armar(i) { tocado = true; if (fase === "agenda") return i === cual ? undefined : cambiar(i); if (fase !== "mezcla") return; const q = Math.round((yawVa - base) / C); [2, 1, 0].forEach((k, n) => setTimeout(() => { const p = pisos[k], va = -(i + q) * C; let d = (va - p.va) % (4 * C); if (d > 2 * C) d -= 4 * C; if (d < -2 * C) d += 4 * C; if (Math.abs(d) > .1) suena("piso_" + (n + 1), .8); p.va += d; ver(); if (n === 2) setTimeout(revisar, quieto ? 0 : 430); }, quieto ? 0 : 60 + n * 210)); }
  function directo(i) { // al volver a entrar: la agenda ya armada, sin animación
    cual = elegida = i; tocado = true; pisos.forEach(p => { p.a = p.va = -i * C; p.v = 0; }); pintarTapa(); hojaPropia(); dado.visible = false; libro.visible = true; libro.scale.setScalar(1); fase = "agenda"; foco = 1; yaw = yawVa = -.2; yawV = 0; J.dataset.fase = "agenda"; avisar("tapa", { i, clave: TAPAS[i].clave, ya: true }); ver(); }
  function cambiar(i) { // ya con la agenda en la mano: da una vuelta y aparece la otra tapa
    cual = elegida = i; const pinta = () => { pintarTapa(); hojaPropia(); avisar("tapa", { i, clave: TAPAS[i].clave }); ver(); }; abiertaVa = 0; suena("agenda", .5); if (quieto) return pinta(); yawVa -= 4 * C; setTimeout(pinta, 260); ver(); }
  function girar(k, s) { if (fase !== "mezcla") return; tocado = true; pisos[k].va += s * C; suena("piso_" + (k + 1), .85); navigator.vibrate?.(8); ver(); clearTimeout(girar.t); girar.t = setTimeout(revisar, quieto ? 0 : 380); }

  // ——— los dedos
  const rayo = new T.Raycaster(), dedo = new T.Vector2(); let tiene = null;
  const donde = e => { const b = lienzo.getBoundingClientRect(); dedo.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); rayo.setFromCamera(dedo, cam); };
  // si el dedo le erra por poco al borde, igual agarra el piso que tiene al lado
  const cerca = e => { const b = lienzo.getBoundingClientRect(), r = lugar.getBoundingClientRect(), y = e.clientY - b.top, ys = [0, 1, 2].map(k => window.cubo3d.centro(k)); if (Math.abs(e.clientX - r.left - r.width / 2) > unidad * 2.5 || y < ys[2] - unidad || y > ys[0] + unidad * .95) return -1; return ys.reduce((m, v, k) => Math.abs(v - y) < Math.abs(ys[m] - y) ? k : m, 0); };
  lienzo.addEventListener("pointerdown", e => { if (e.button) return; oir(); donde(e); lienzo.setPointerCapture?.(e.pointerId); tiene = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, ut: e.timeStamp, vel: 0, mov: 0 };
    if (fase === "mezcla") { const h = rayo.intersectObjects(blancos, false)[0], k = h ? h.object.userData.piso : cerca(e); if (k >= 0) { const p = pisos[k]; p.lleva = true; tiene.piso = p; tiene.a = p.a; J.classList.add("agarra"); } else { tiene.yaw = yawVa; } }
    else if (fase === "agenda") tiene.yaw = yawVa; });
  addEventListener("pointermove", e => {
    if (!tiene || e.pointerId !== tiene.id) { if (e.pointerType === "mouse" && visible && !quieto && fase !== "revienta") { gxVa = (e.clientX / innerWidth - .5) * (fase === "agenda" ? .5 : 0); incVa = (e.clientY / innerHeight - .5) * (fase === "agenda" ? .26 : .18); ver(); } return; }
    const dx = e.clientX - tiene.x, porPx = 1 / (1.6 * unidad); // el piso acompaña al dedo
    tiene.mov = Math.max(tiene.mov, Math.abs(dx)); const dt = Math.max(1, e.timeStamp - tiene.ut); tiene.vel += ((e.clientX - tiene.ux) / dt - tiene.vel) * .4; tiene.ux = e.clientX; tiene.ut = e.timeStamp;
    if (tiene.piso) { const p = tiene.piso, v = Math.round(p.a / C); p.a = tiene.a + dx * porPx; p.v = 0; if (Math.round(p.a / C) !== v) { suena("piso_" + (1 + pisos.indexOf(p)), .7); navigator.vibrate?.(6); } tocado = true; }
    else if (tiene.yaw != null) { yawVa = tiene.yaw + dx * porPx; if (fase === "agenda") incVa = lim(-.5, .5, (e.clientY - tiene.y) * .004); }
    ver(); });
  const suelta = e => { if (!tiene || e.pointerId !== tiene.id) return; const q = tiene; tiene = null; J.classList.remove("agarra"); if (q.piso) { const p = q.piso; p.lleva = false; const tiro = lim(-.7, .7, q.vel * .55); p.va = Math.round((p.a + (e.type === "pointercancel" ? 0 : tiro)) / C) * C; if (Math.abs(p.va - p.a) > .5) suena("piso_" + (1 + pisos.indexOf(p)), .7); ver(); clearTimeout(girar.t); girar.t = setTimeout(revisar, quieto ? 0 : 330); }
    else if (q.yaw != null) { if (fase === "agenda") { yawVa = Math.round((yawVa + q.vel * .6 + .2) / PI) * PI - .2; if (e.pointerType !== "mouse") incVa = 0; if (q.mov < 6) abrir(!abiertaVa); } else yawVa = base + Math.round((yawVa - base + q.vel * .5) / C) * C; ver(); } };
  addEventListener("pointerup", suelta); addEventListener("pointercancel", suelta);
  function abrir(si) { if (fase !== "agenda") return; abiertaVa = si ? 1 : 0; if (si) { yawVa = Math.round(yawVa / (2 * PI)) * 2 * PI - .06; hojaPropia(); } else yawVa = Math.round(yawVa / (2 * PI)) * 2 * PI - .2; if (quieto) { abierta = abiertaVa; yaw = yawVa; } suena("agenda", .8); avisar("abre", { si: !!si }); ver(); }

  // ——— sonido
  let AC, vol, ruido = true; const son = {};
  async function oir() { if (AC) { if (AC.state === "suspended") AC.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; AC = new X(); vol = AC.createGain(); vol.gain.value = ruido ? .7 : 0; vol.connect(AC.destination); for (const n of ["piso_1", "piso_2", "piso_3", "calza", "oro", "abre", "agenda"]) fetch(`a/${n}.mp3`).then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { son[n] = b; }).catch(() => {}); }
  function suena(n, g = 1) { if (!AC || !son[n]) return; const f = AC.createBufferSource(), v = AC.createGain(); f.buffer = son[n]; f.playbackRate.value = .96 + Math.random() * .08; v.gain.value = g; f.connect(v).connect(vol); f.start(); }

  // ——— arranque
  window.cubo3d = { armar, directo, mezclar, girar, abrir, oir, tapas: TAPAS.map(t => t.clave), estado: () => ({ fase, cual, elegida, abierta: abiertaVa, corre, vueltas: pisos.map(p => vuelta(p.va)), a: pisos.map(p => +p.a.toFixed(3)) }), callar(si) { ruido = !si; if (vol) vol.gain.value = ruido ? .7 : 0; }, nombre(n) { nombre = n; clearTimeout(this.t); this.t = setTimeout(() => { pintarTapa(); hojaPropia(); ver(); }, 40); }, sola(i) { cual = i; pintarTapa(); this.momento('vuelve', 0); fase = 'agenda'; foco = 1; dado.visible = false; libro.visible = true; libro.scale.setScalar(1); libro.rotation.set(0, -.2, 0); encuadre(); R.shadowMap.needsUpdate = true; R.render(E, cam); }, foto() { R.render(E, cam); return lienzo.toDataURL("image/png"); },
    momento(f, s) { fase = f; desde = s; pisos.forEach(p => { p.g.rotation.y = p.a; }); reventar(); mancha.scale.set(1, 1, 1); libro.rotation.set(inc, libroGira, 0); encuadre(); R.shadowMap.needsUpdate = true; R.render(E, cam); }, centro(k) { cam.updateMatrixWorld(); const v = new T.Vector3(0, k - 1, 1.5).project(cam); return (1 - v.y) / 2 * alto; } };
  window.cubo3d.listo = (async () => {
    const fs = ["ceibo", "rio", "patio", "siesta"], cs = await Promise.all(fs.map(k => baja(`a/t-${k}.webp`, true))), os = await Promise.all(fs.map(k => baja(`a/o-${k}.webp`))); await Promise.all(["168px Playball", "62px Caprasimo", "40px 'Instrument Sans'"].map(f => document.fonts.load(f)));
    cs.forEach((t, i) => caras.push(new T.MeshPhysicalMaterial({ map: t, roughnessMap: os[i], metalnessMap: os[i], metalness: 1, roughness: 1, clearcoat: .25, clearcoatRoughness: .3 }))); artes = cs.map(t => t.image); oros = os.map(t => t.image);
    hacerCubo(); hacerLibro(); [1, 0, 3].forEach((v, k) => { pisos[k].a = pisos[k].va = v * C; }); pintarTapa(); hojaPropia(); medir(); libro.visible = true; R.compile(E, cam); libro.visible = false; J.dataset.fase = "mezcla"; J.classList.add("vivo"); ver();
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) ver(); else corre = false; }).observe(J); document.addEventListener("visibilitychange", () => { corre = false; ver(); }); let r; addEventListener("resize", () => { clearTimeout(r); r = setTimeout(medir, 80); });
    if (!quieto) setInterval(() => { if (!tocado && visible && !document.hidden && fase === "mezcla") { invita = .9; ver(); } }, 3600);
  })();
})();
