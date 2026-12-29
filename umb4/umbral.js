'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- 1. El paseo: cuadros dibujados según cuánto bajaste ---------- */
const N = 112, HOGAR = 62, tope = (v, a, b) => Math.min(b, Math.max(a, v));
const c = $('#c'), x = c.getContext('2d', { alpha: false }), paseo = $('.paseo'), dichos = $$('.dicho');
let ancho = innerWidth >= innerHeight, crudos = [], listos = new Map(), pidiendo = new Set(), s = 0, ultimo = -1, tam = '';

const url = i => `${ancho ? 'h' : 'm'}/${String(i).padStart(3, '0')}.avif`;
async function traer(i) {
  const lado = ancho, r = await fetch(url(i));
  if (!r.ok) throw 0;
  const b = await r.blob();
  if (lado === ancho) crudos[i] = b;
}
async function abrir(i) {                       // solo quedan abiertos los cuadros cercanos: el celular no se llena
  if (listos.has(i) || pidiendo.has(i) || !crudos[i]) return;
  pidiendo.add(i);
  const lado = ancho;
  try { const m = await createImageBitmap(crudos[i]); lado === ancho ? listos.set(i, m) : m.close(); ultimo = -1; } catch { }
  pidiendo.delete(i);
}
const cerca = f => { let m = null, d = 1e9; for (const [i, b] of listos) if (Math.abs(i - f) < d) { d = Math.abs(i - f); m = b; } return m; };
function pintar(b, a) {
  const e = Math.max(c.width / b.width, c.height / b.height), w = b.width * e, h = b.height * e;
  x.globalAlpha = a; x.drawImage(b, (c.width - w) / 2, (c.height - h) / 2, w, h);
}
function cuadro(f) {
  if (!f && !crudos.movido) return; crudos.movido = 1;      // hasta que bajan alcanza con la foto fija
  const i = Math.floor(f);
  for (let d = 0; d < 9; d++) { abrir(tope(i + d, 0, N - 1)); abrir(tope(i - d, 0, N - 1)); }
  const A = listos.get(i), B = listos.get(i + 1), k = f - i;
  if (A) { pintar(A, 1); if (B && k > .02) pintar(B, k); } else { const m = cerca(f); if (!m) return; pintar(m, 1); }
  x.globalAlpha = 1; c.style.opacity = 1;
  if (listos.size > 30) for (const [j, b] of listos) if (Math.abs(j - f) > 13) { b.close(); listos.delete(j); }
}
function medir() {
  const d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d);
  if (tam !== w + 'x' + h) { tam = w + 'x' + h; c.width = w; c.height = h; ultimo = -1; }
  const l = innerWidth >= innerHeight;
  if (l !== ancho) { ancho = l; crudos = []; listos.forEach(b => b.close()); listos.clear(); c.style.opacity = 0; crudos.movido = 1; cargar(); }
}
function hablar(p) {
  let hay = 0;
  for (const d of dichos) {
    const de = +d.dataset.de, a = +d.dataset.a, o = tope(Math.min((p - de) / .05, (a - p) / .05), 0, 1); hay = Math.max(hay, o);
    d.style.opacity = o; d.style.transform = quieto ? '' : `translateY(${(1 - o) * (p < de + .05 ? 22 : -22)}px)`;
    d.style.visibility = o ? 'visible' : 'hidden';
  }
  $('.velo').style.opacity = .3 + .7 * hay;
}
let antes = 0, corriendo = false;
function paso(t) {
  const d = Math.min(.05, (t - antes) / 1000 || .016); antes = t;
  const p = tope(scrollY / Math.max(1, paseo.offsetHeight - innerHeight), 0, 1);
  const q = Math.round(p * (N - 1)) / (N - 1);      // al frenar siempre queda un cuadro entero, sin doble imagen
  s = quieto ? p : s + (q - s) * Math.min(1, d * 8);
  if (Math.abs(q - s) < .0006) s = q;
  const f = quieto ? (p < .33 ? 0 : p < .72 ? HOGAR : N - 1) : s * (N - 1);
  if (f !== ultimo) { cuadro(f); if (listos.has(Math.floor(f)) && !(f % 1 && !listos.has(Math.floor(f) + 1))) ultimo = f; hablar(quieto ? [0, .5, 1][+(p >= .33) + +(p >= .72)] : s); }
  $('header').classList.toggle('lleno', scrollY > paseo.offsetHeight - 70);
  if (scrollY < paseo.offsetHeight + 40) requestAnimationFrame(paso); else corriendo = false;
}
const andar = () => { if (!corriendo) { corriendo = true; requestAnimationFrame(paso); } };
async function cargar() {
  // primero salteados, después el resto: se puede bajar enseguida y se va afinando
  const poco = navigator.connection?.saveData, orden = [], ya = new Set();
  for (const q of quieto ? [] : poco ? [6] : [12, 6, 3, 1]) for (let i = 0; i < N; i += q) if (!ya.has(i)) { ya.add(i); orden.push(i); }
  for (const i of [N - 1, HOGAR, 0]) if (!ya.has(i)) orden.unshift(i);
  const lado = ancho; let fallas = 0;
  const fila = async () => { while (orden.length && lado === ancho && fallas < 6) { const i = orden.shift(); try { await traer(i); if (crudos.movido && Math.abs(i - s * N) < 14) abrir(i); } catch { fallas++; } } };
  await Promise.all([fila(), fila(), fila(), fila()]);
}
addEventListener('scroll', andar, { passive: true });
addEventListener('resize', () => { medir(); andar(); });
const empezar = () => { medir(); andar(); cargar(); };
document.readyState === 'complete' ? setTimeout(empezar, 60) : addEventListener('load', () => setTimeout(empezar, 60));

/* ---------- 2. Las noches ---------- */
const CAB = [
  { id: 'molle', n: 'La del Molle', cab: 2, dia: 98000, finde: 124000, de: 'Para dos, con una ventana redonda' },
  { id: 'galeria', n: 'La de la Galería', cab: 4, dia: 136000, finde: 168000, de: 'Hasta cuatro, con banco y galería' },
  { id: 'arroyo', n: 'La del Arroyo', cab: 6, dia: 174000, finde: 215000, de: 'Hasta seis, con el arroyo en la puerta' }
];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const $$$ = n => '$' + n.toLocaleString('es-AR'), f0 = (a, m, d) => new Date(a, m, d, 12), mas = (d, n) => f0(d.getFullYear(), d.getMonth(), d.getDate() + n), num = d => Math.round(d / 864e5), mismo = (a, b) => !!a && !!b && num(a) === num(b);
const hoy = (() => { const h = window.HOY ? new Date(window.HOY) : new Date(); return f0(h.getFullYear(), h.getMonth(), h.getDate()); })();
const e = { n: 2, perro: false, llega: null, sale: null, cab: null, mes: f0(hoy.getFullYear(), hoy.getMonth(), 1), duenio: false, tocadas: new Map() };

// Ocupación de ejemplo, igual para todos. Con un cliente sale del panel.
function ocupada(cab, d) {
  const k = cab.id + num(d); if (e.tocadas.has(k)) return e.tocadas.get(k);
  const sem = Math.floor((num(d) + 3) / 7), w = d.getDay(), i = CAB.indexOf(cab), r = (sem * 7 + i * 5 + sem * i) % 9;
  if (d.getMonth() === 11 && d.getDate() === 31) return i > 0;
  if (r < 3) return w === 5 || w === 6;
  if (r === 5) return w >= 1 && w <= 3;
  return false;
}
const noches = () => e.llega && e.sale ? Array.from({ length: num(e.sale) - num(e.llega) }, (_, i) => mas(e.llega, i)) : [];
const entran = () => CAB.filter(k => k.cab >= e.n), hay = d => entran().some(k => !ocupada(k, d)), pasada = d => num(d) < num(hoy);
const libre = k => k.cab >= e.n && noches().length > 0 && noches().every(d => !ocupada(k, d));
const precio = k => noches().reduce((t, d) => t + ([5, 6].includes(d.getDay()) ? k.finde : k.dia), 0);
const lindo = d => `${DIA[d.getDay()]} ${d.getDate()}`, conMes = d => `${lindo(d)} de ${MES[d.getMonth()]}`;
const tramo = () => e.llega.getMonth() === e.sale.getMonth() ? `del ${lindo(e.llega)} al ${conMes(e.sale)}` : `del ${conMes(e.llega)} al ${conMes(e.sale)}`;

function tocar(d) {
  if (e.duenio) { const k = CAB.find(q => q.id === e.cab) || CAB[0]; e.tocadas.set(k.id + num(d), !ocupada(k, d)); return ver(); }
  if (!e.llega || e.sale || num(d) <= num(e.llega)) { e.llega = d; e.sale = null; e.cab = null; }
  else {
    // la noche de salida no se duerme: alcanza con que estén libres las anteriores
    e.sale = d;
    if (!CAB.some(libre)) { e.sale = null; e.llega = d; e.aviso = 'Esas noches juntas no están libres en ninguna cabaña. Empezamos de nuevo desde acá.'; }
    else elegirSola();
  }
  ver();
}
function elegirSola() { const L = CAB.filter(libre); if (!L.some(k => k.id === e.cab)) e.cab = L[0]?.id || null; }

const boton = (d, foco) => {
  const b = document.createElement('button'), k = e.duenio && (CAB.find(q => q.id === e.cab) || CAB[0]), p = pasada(d);
  const cerrada = !p && (k ? ocupada(k, d) : !hay(d)), luz = !k && noches().some(n => mismo(n, d)) || !k && mismo(d, e.llega), sale = !k && mismo(d, e.sale);
  b.type = 'button'; b.className = 'ventana' + (p ? ' paso' : cerrada && !sale ? ' cerrada' : '') + (luz ? ' luz' : '') + (sale ? ' sale' : '');
  // se puede salir un día ocupado: esa noche ya no la dormís
  const puedeSalir = e.llega && !e.sale && num(d) > num(e.llega) && !ocupadaEnMedio(d);
  b.disabled = p || (!k && cerrada && !sale && !puedeSalir);
  b.innerHTML = `<b>${d.getDate()}</b>`;
  b.setAttribute('aria-label', conMes(d) + (p ? ', ya pasó' : sale ? ', te vas' : luz ? ', tu noche' : cerrada ? ', ocupada' : ', libre'));
  if (!k) b.setAttribute('aria-pressed', !!(luz || sale));
  b.onclick = () => { const i = d.getDate(); tocar(d); $$('.ventana')[i - 1]?.focus({ preventScroll: true }); };
  return b;
};
function ocupadaEnMedio(d) { for (let q = e.llega; num(q) < num(d); q = mas(q, 1)) if (!hay(q)) return true; return false; }

function verMes() {
  const a = e.mes, v = $('#ventanas'), hueco = (a.getDay() + 6) % 7, dias = f0(a.getFullYear(), a.getMonth() + 1, 0).getDate();
  v.replaceChildren(...Array.from({ length: hueco }, () => document.createElement('span')), ...Array.from({ length: dias }, (_, i) => boton(mas(a, i))));
  $('#mes').textContent = MES[a.getMonth()][0].toUpperCase() + MES[a.getMonth()].slice(1) + ' ' + a.getFullYear();
  const dif = (a.getFullYear() - hoy.getFullYear()) * 12 + a.getMonth() - hoy.getMonth();
  $('#antes').disabled = dif <= 0; $('#despues').disabled = dif >= 6;
}
function verCabanas() {
  const q = noches().length, D = e.duenio;
  CAB.forEach((k, i) => {
    const b = $$('.cabana')[i], si = D ? (CAB.find(z => z.id === e.cab) || CAB[0]) === k : q ? libre(k) : false, chica = k.cab < e.n;
    b.className = 'cabana' + (si ? ' si' : '') + (!D && (chica || q && !si) ? ' nada' : '');
    b.disabled = !D && !si; b.setAttribute('aria-pressed', !!(D ? si : si && e.cab === k.id));
    b.querySelector('em').textContent = D ? '' : si ? $$$(precio(k)) : q || chica ? '' : 'desde ' + $$$(k.dia);
    b.querySelector('span').textContent = D ? (si ? 'Tocá sus noches en el calendario' : k.de) : chica ? `Entran ${k.cab}, y ustedes son ${e.n}` : q && !si ? 'Ocupada alguna de esas noches' : si ? `${k.de}. Libre` : k.de;
  });
}
function mensaje() {
  const k = CAB.find(q => q.id === e.cab), t = precio(k), q = noches().length;
  return `Hola, queremos reservar ${k.n}, ${tramo()} (${q} ${q === 1 ? 'noche' : 'noches'}).\nSomos ${e.n}${e.perro ? ' y va un perro' : ''}.\nTotal ${$$$(t)}, seña ${$$$(sena(t))}.\n¿Nos la guardan?`;
}
const sena = t => Math.round(t * .3 / 1000) * 1000;
function ver() {
  $('#n').textContent = e.n; $('#menos').disabled = e.n <= 1; $('#mas').disabled = e.n >= 6;
  document.body.classList.toggle('duenio-si', e.duenio);
  verMes(); verCabanas();
  const q = noches().length, k = CAB.find(z => z.id === e.cab), L = CAB.filter(libre).length, ok = !e.duenio && q && k;
  $('#pista').textContent = e.duenio ? `Estás como dueño de ${(k || CAB[0]).n}. Tocá una noche para cerrar o abrir el postigo.` : e.aviso ? e.aviso : !e.llega ? 'Tocá la noche que llegás.' : !e.sale ? `Llegás el ${conMes(e.llega)}. Ahora tocá el día que se van.` : `${q === 1 ? 'Una noche' : q + ' noches'}, ${tramo()}. ${L === 1 ? 'Hay una cabaña con la luz prendida.' : `Hay ${L} cabañas con la luz prendida.`}`;
  e.aviso = '';
  $('#cierre').hidden = !ok;
  if (ok) {
    const n = noches(), fi = n.filter(d => [5, 6].includes(d.getDay())).length, se = q - fi, t = precio(k), fila = (a, b, c = '') => `<dt class="${c}">${a}</dt><dd class="${c}">${b}</dd>`;
    $('#cuentas').innerHTML = (se ? fila(`${se} ${se === 1 ? 'noche' : 'noches'} de semana`, $$$(se * k.dia)) : '') + (fi ? fila(`${fi} ${fi === 1 ? 'noche' : 'noches'} de viernes o sábado`, $$$(fi * k.finde)) : '') + fila('Total', $$$(t), 't') + fila('Seña para guardarla', $$$(sena(t)));
    const m = mensaje(); $('#globo').textContent = m; $('#mandar').href = 'https://wa.me/?text=' + encodeURIComponent(m);
  }
  $('#amanece').textContent = e.llega ? `El ${lindo(mas(e.llega, 1))} te despierta la sierra.` : 'Te despierta la sierra.';
  $$('#rapidas button').forEach(b => b.setAttribute('aria-pressed', !e.duenio && mismo(b.de, e.llega) && mismo(b.a, e.sale)));
  $('#duenio').setAttribute('aria-pressed', e.duenio); $('#duenio').textContent = e.duenio ? 'Volver a reservar' : 'Probar como dueño';
}
function rapida(txt, de, a) {
  if (num(de) < num(hoy)) return;
  const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.de = de; b.a = a;
  b.onclick = () => { e.duenio = false; e.mes = f0(de.getFullYear(), de.getMonth(), 1); e.llega = de; e.sale = a; if (CAB.some(libre)) elegirSola(); else { e.sale = e.llega = e.cab = null; e.aviso = `${txt} está completo para ${e.n}. Las noches libres están con la ventana azul.`; } ver(); };
  $('#rapidas').append(b);
}
$('#cabanas').append(...CAB.map(k => {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'cabana';
  b.innerHTML = `<img src="a/${k.id}-0.webp" alt="" loading="lazy" width="800" height="600"><img class="prendida" src="a/${k.id}-1.webp" alt="" loading="lazy" width="800" height="600"><div><strong>${k.n}</strong><em></em><span></span></div>`;
  b.onclick = () => { e.cab = k.id; ver(); }; return b;
}));
const v = mas(hoy, (5 - hoy.getDay() + 7) % 7); rapida('Este finde', v, mas(v, 2));
rapida('Reyes', f0(2027, 0, 5), f0(2027, 0, 8)); rapida('Carnaval', f0(2027, 1, 6), f0(2027, 1, 9)); rapida('Semana Santa', f0(2027, 2, 25), f0(2027, 2, 28));
const gente = q => { e.n = tope(e.n + q, 1, 6); if (e.sale) { if (CAB.some(libre)) elegirSola(); else { e.sale = e.cab = null; e.aviso = `Para ${e.n} esas noches ya no quedan. Probá otras.`; e.llega = null; } } ver(); };
$('#menos').onclick = () => gente(-1); $('#mas').onclick = () => gente(1);
$('#perro').onchange = q => { e.perro = q.target.checked; ver(); };
const correr = q => { e.mes = f0(e.mes.getFullYear(), e.mes.getMonth() + q, 1); ver(); };
$('#antes').onclick = () => correr(-1); $('#despues').onclick = () => correr(1);
$('#duenio').onclick = () => { e.duenio = !e.duenio; e.llega = e.sale = null; e.cab = e.duenio ? 'molle' : null; ver(); if (e.duenio) $('.casa').scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'center' }); };
new IntersectionObserver(([q]) => $('#ir').classList.toggle('no', q.isIntersecting), { rootMargin: '-45% 0px -45% 0px' }).observe($('#reservar'));
if (hoy.getDate() > 24) e.mes = f0(hoy.getFullYear(), hoy.getMonth() + 1, 1);
ver();
window.demo = { e, CAB, ver, tocar, mensaje, ocupada, libre, f0, noches, precio, listos: () => listos.size, cuadros: () => crudos.filter(Boolean).length };
