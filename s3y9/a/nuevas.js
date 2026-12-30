/* Piezas nuevas de Fila FG: se arman acá mismo y usan la misma pintura (con las líneas de la impresión) que las demás.
   mt: 0 mate, 1 metalizado, 2 brillantina, 3 brillante */
window.PiezasNuevas = function (T) {
  'use strict';
  const une = (l) => { const P = [], N = [], C = [], D = [], c = new T.Color(); for (const [g0, col, mt = 0] of l) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; c.set(col); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); D.push(Math.min(1, .8 + Math.max(0, p.getY(i)) * .8), mt); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('dat', new T.Float32BufferAttribute(D, 2)); g.computeBoundingBox(); return g; };
  const V3 = (x, y, z) => new T.Vector3(x, y, z), bola = (r, x, y, z, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 20, 14).scale(sx, sy, sz).translate(x, y, z);
  const aro = (R, r, y) => new T.TorusGeometry(R, r, 10, 72).rotateX(Math.PI / 2).translate(0, y, 0);
  const tubo = (pts, r, cerrado = false, n = 64) => new T.TubeGeometry(new T.CatmullRomCurve3(pts, cerrado), n, r, 10, cerrado);
  const torno = (pts, n = 56) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
  // superficie a partir de una función (u,v) -> punto
  const malla = (nu, nv, f) => { const P = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; I.push(a, b, c, b, d, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const caja = (w, h, d, r) => window.Abrimos3D.caja(T, w, h, d, r, 4);
  const flor = (x, y, z, k) => { const l = []; for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; l.push([new T.SphereGeometry(1, 14, 10).scale(.052 * k, .021 * k, .012 * k).translate(.058 * k, 0, 0).rotateZ(a).translate(x, y, z), '#fdf8ee', 3]); } l.push([bola(.032 * k, x, y, z + .006 * k, 1, 1, .6), '#f0a020', 3]); return l; };

  function corona(base, filo, piedras, puntas = 6, R = .42, H = 1) {
    const h = (a) => { const t = 1 - Math.abs(((a / (Math.PI * 2) * puntas + .5) % 1) - .5) * 2; return (.25 + .36 * Math.pow(1 - t, 1.5)) * H; };
    const rad = (y, g) => R * (.9 + .2 * y / .6) + g, ang = (u) => u * Math.PI * 2;
    const cara = (g, dentro) => malla(180, 8, (u, v) => { const a = ang(dentro ? 1 - u : u), y = v * h(a), r = rad(y, g); return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    const borde = []; for (let i = 0; i < 180; i++) { const a = i / 180 * Math.PI * 2, y = h(a), r = rad(y, 0); borde.push(V3(Math.sin(a) * r, y, Math.cos(a) * r)); }
    const l = [[cara(.025, false), base[0], base[1]], [cara(-.025, true), base[0], base[1]], [tubo(borde, .032, true, 240), filo[0], filo[1]], [aro(rad(.02, .012), .042, .025), filo[0], filo[1]], [aro(rad(.14, .028), .017, .14), filo[0], filo[1]]];
    for (let i = 0; i < puntas; i++) { const a = i / puntas * Math.PI * 2, y = h(a), r = rad(y, 0); l.push([bola(.062, Math.sin(a) * r, y + .035, Math.cos(a) * r), filo[0], filo[1]]);
      const r2 = rad(.09, .034); l.push([new T.SphereGeometry(.05, 18, 12).scale(1, 1.15, .55).rotateY(a).translate(Math.sin(a) * r2, .085, Math.cos(a) * r2), piedras[i % piedras.length], 3]);
      const b = a + Math.PI / puntas, r3 = rad(.09, .034); l.push([bola(.02, Math.sin(b) * r3, .085, Math.cos(b) * r3), '#fdf8ee', 3]);
      const r4 = rad(.27, .03); l.push([new T.SphereGeometry(.033, 14, 10).scale(1, 1.5, .5).rotateY(a).translate(Math.sin(a) * r4, .265 * H, Math.cos(a) * r4), piedras[(i + 1) % piedras.length], 3]); }
    return une(l);
  }
  const lleno = (ys, rs) => ys.map((y, i) => [rs[i], y]);
  function cuerpoMate(color, k = 1, y0 = 0) {
    const g = torno([[0, 0], [.2, 0], [.25, .02], [.33, .1], [.375, .22], [.37, .34], [.33, .45], [.28, .53], [.272, .57]]);
    const yerba = torno([[0, .63], [.08, .622], [.17, .605], [.255, .575]]); const p = yerba.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 91) * Math.cos(p.getZ(i) * 83) * .014); yerba.computeVertexNormals();
    const l = [[g, color, 0], [torno([[.272, .55], [.3, .56], [.302, .62], [.285, .645], [.262, .635], [.255, .575]]), '#d5d8dc', 1], [aro(.3, .012, .56), '#d5d8dc', 1], [yerba, '#6f8b2e', 0]];
    for (let i = 0; i < 46; i++) { const r = .235 * Math.sqrt((i * .618) % 1), a = i * 2.39996; l.push([bola(.016, Math.sin(a) * r, .628 - r * r * .9, Math.cos(a) * r, 1.5, .6, 1), i % 3 ? '#7e9a36' : '#a3ad55', 0]); }
    const b = [V3(-.02, .5, 0), V3(.08, .7, .01), V3(.17, .86, .02), V3(.24, .92, .03), V3(.33, .925, .04)]; l.push([tubo(b, .022), '#d5d8dc', 1], [bola(.028, .33, .925, .04, 1.6, .7, 1), '#d5d8dc', 1], [bola(.036, .13, .79, .015, 1, .7, 1), '#f2c230', 1]);
    return l.map(([g, c, m]) => [g.scale(k, k, k).translate(0, y0, 0), c, m]);
  }
  const mate = () => une([...cuerpoMate('#1d3461'), ...flor(0, .27, .378, 2.1)]);
  function portamate() {
    const estria = (rb, color, y1, y2, dentro) => [malla(192, 24, (u, v) => { const a = (dentro ? 1 - u : u) * Math.PI * 2, y = y1 + (y2 - y1) * v, r = rb + (dentro ? 0 : .022 * Math.pow(Math.abs(Math.cos(a * 9 + v * 2.6)), .6)); return [Math.sin(a) * r, y, Math.cos(a) * r]; }), color, 0];
    const l = [estria(.37, '#e8702a', .03, .42, false), estria(.345, '#c85a1c', .08, .42, true), [torno([[0, 0], [.38, 0], [.41, .015], [.41, .06], [.38, .075], [0, .075]]), '#1d3461', 0], [aro(.37, .03, .42), '#1d3461', 0]];
    l.push([tubo([V3(-.37, .36, 0), V3(-.52, .35, 0), V3(-.57, .23, 0), V3(-.52, .12, 0), V3(-.37, .11, 0)], .036), '#1d3461', 0]);
    return une([...l, ...cuerpoMate('#f3e7ce', .88, .12), ...flor(0, .23, .4, 2)]);
  }
  function apoyacelular() {
    const s = new T.Shape(); s.moveTo(-.33, 0); s.lineTo(.33, 0); s.quadraticCurveTo(.39, .02, .39, .09); s.lineTo(.39, .56); s.quadraticCurveTo(.39, .66, .36, .72); s.quadraticCurveTo(.4, .93, .33, .94); s.quadraticCurveTo(.27, .93, .15, .8); s.quadraticCurveTo(0, .84, -.15, .8); s.quadraticCurveTo(-.27, .93, -.33, .94); s.quadraticCurveTo(-.4, .93, -.36, .72); s.quadraticCurveTo(-.39, .66, -.39, .56); s.lineTo(-.39, .09); s.quadraticCurveTo(-.39, .02, -.33, 0);
    const placa = new T.ExtrudeGeometry(s, { depth: .06, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 4, curveSegments: 20 }).translate(0, 0, -.06);
    const inclina = (g) => g.rotateX(-.22).translate(0, .06, -.07);
    const oreja = (x) => new T.SphereGeometry(.05, 16, 10).scale(.8, 1.2, .35).rotateZ(x > 0 ? -.45 : .45).translate(x, .83, .03);
    const l = [[inclina(placa), '#f0a020', 0], [inclina(oreja(.28)), '#f6b9b0', 0], [inclina(oreja(-.28)), '#f6b9b0', 0], [caja(.84, .09, .5, .04).translate(0, .045, .05), '#f0a020', 0], [caja(.84, .085, .07, .03).translate(0, .12, .265), '#f0a020', 0]];
    for (const x of [-.14, .14]) l.push([inclina(bola(.038, x, .66, .03, 1, 1.25, .6)), '#1d1a1c', 3], [inclina(bola(.01, x + .012, .677, .056)), '#ffffff', 3]);
    l.push([inclina(bola(.026, 0, .59, .035, 1.2, .8, .7)), '#e5727f', 3]);
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) l.push([inclina(tubo([V3(x * .2, .6 - i * .028, .03), V3(x * .345, .625 - i * .055, .03)], .006, false, 4)), '#1d1a1c', 0]);
    // celular acostado, apoyado en el gato
    const cel = (w, h, d, r, z, col, mt) => [inclina(caja(w, h, d, r).translate(0, .26, z)), col, mt];
    l.push(cel(.84, .43, .05, .024, .06, '#23262d', 3), cel(.79, .38, .006, .002, .087, '#35507e', 3));
    for (const [g, c] of flor(0, .26, .094, 1.7)) l.push([inclina(g), c, 3]);
    for (const x of [-.27, .27]) { l.push([bola(.07, x, .16, .29, 1.15, .85, .8), '#fdf6e8', 0]); for (const d of [-.028, .028]) l.push([bola(.007, x + d, .16, .346, 1, 2.6, 1), '#c98a2a', 0]); }
    return une(l);
  }
  const cartelBase = () => une([[caja(1.04, .15, .3, .05).translate(0, .075, 0), '#1d3461', 0], [caja(.98, .025, .25, .012).translate(0, .158, 0), '#f0a020', 0], ...flor(-.4, .075, .153, 1.2), ...flor(.4, .075, .153, 1.2)]);
  return {
    coronaoro: () => corona(['#e2a81d', 1], ['#f6cf55', 1], ['#c9283c', '#2455b8', '#1f8a55'], 6),
    coronaroja: () => corona(['#b81f34', 0], ['#e9b62a', 1], ['#fdf8ee', '#2455b8'], 5),
    coronaazul: () => corona(['#2350a8', 0], ['#d9dde3', 1], ['#c9283c', '#f2b62a'], 7, .42, .86),
    coronita: () => corona(['#e2a81d', 1], ['#f6cf55', 1], ['#c9283c', '#2455b8'], 5).scale(.43, .43, .43).translate(0, -.035, 0),
    mate, portamate, apoyacelular, cartel: cartelBase,
  };
};
