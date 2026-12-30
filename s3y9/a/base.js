/* Base común de las muestras 3D de Abrimos: cámara que se gira con el dedo, luz, sombras, materiales con ruido y ajuste para celulares. */
(function () {
  'use strict';
  const RUIDO = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb3(vec3 p){return n3(p)*.52+n3(p*2.03+5.)*.27+n3(p*4.1+9.)*.14+n3(p*8.3+2.)*.07;}
// pecas redondas: una por celda, con tamaño y lugar al azar
float pecas(vec3 p,float r){vec3 i=floor(p),f=fract(p)-.5;vec3 o=vec3(h3(i+1.7),h3(i+5.3),h3(i+9.1))-.5;float k=h3(i+3.3);return smoothstep(r*k,r*k*.45,length(f-o*.55))*step(.55,k);}
// madera aserrada: anillos alrededor de un eje lejano, fibra fina y poros. x va a lo largo de la veta. Devuelve color y altura.
vec4 tabla(vec3 p,vec3 cl,vec3 os,float s){vec3 q=p+vec3(s*3.7,s*1.3,s*.71);float al=fb3(vec3(q.x*.7,q.y*1.6,q.z*1.6));float ra=length(vec2(q.y+.42+.10*sin(q.x*.9+s),q.z*.62+.06*al))+al*.10+.012*n3(vec3(q.x*3.,q.yz*14.));float an=fract(ra*17.);float ar=smoothstep(0.,.72,an)*(1.-smoothstep(.86,1.,an));
float fi=n3(vec3(q.x*6.,q.y*150.,q.z*150.)),po=smoothstep(.70,.86,n3(vec3(q.x*11.,q.y*95.,q.z*95.)));float to=fb3(vec3(q.x*.5,q.y*.9,q.z*.9)+7.);
vec3 c=mix(cl,os,ar*.55);c*=.80+.30*fi*.6+.34*(to-.2);c=mix(c,os*.55,po*.45);return vec4(c,ar*.35+fi*.35-po*.6);}
// piedra clara con venas finas
vec4 marmol(vec3 p){vec3 w=vec3(fb3(p*1.1),fb3(p*1.1+4.),fb3(p*1.1+8.))-.5;float a=abs(fb3(p*vec3(.9,1.,1.5)+w*1.5)-.5),b=abs(fb3(p*2.3+w*2.+3.)-.5);float v=(1.-smoothstep(0.,.030,a))*.55+(1.-smoothstep(0.,.014,b))*.22;return vec4(vec3(1.)-v*vec3(.30,.31,.30)-.07*fb3(p*.8+2.),v);}`;
  let nm = 0;
  /** Material estándar o físico con código propio: color (toca diffuseColor), normal (toca normal), rugoso (toca roughnessFactor), vertice (toca transformed y nv = normal del objeto). */
  function material(THREE, o, c) {
    const M = new (o.fisico ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(Object.assign({}, o.fisico, o.base)), clave = c.clave || 'ab' + (nm++);
    M.customProgramCacheKey = () => clave;
    M.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, c.u || {});
      const dec = RUIDO + (c.declara || '') + '\nvarying vec3 vP;varying vec3 vN0;varying vec3 vW;';
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + dec + (c.declaraV || ''))
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(normal);vec3 transformed=vec3(position);vP=position;' + (c.vertice || '') + '\nvN0=objectNormal;')
        .replace('#include <begin_vertex>', '')
        .replace('#include <project_vertex>', `#include <project_vertex>
{vec4 w=vec4(transformed,1.);
#ifdef USE_INSTANCING
w=instanceMatrix*w;
#endif
vW=(modelMatrix*w).xyz;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + dec + (c.declaraF || '') + `
uniform mat3 normalMatrix;
vec3 relieve(vec3 n,float h,float k){vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);vec3 r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-k*g);}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (c.color || ''))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (c.rugoso || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (c.normal || ''))
        .replace('#include <opaque_fragment>', (c.luz || '') + '\n#include <opaque_fragment>');
    };
    return M;
  }
  /** Caja con cantos redondeados. */
  function caja(THREE, w, h, d, r, n = 4) {
    const g = new THREE.BoxGeometry(1, 1, 1, n * 2 + 2, n * 2 + 2, n * 2 + 2), p = g.attributes.position, m = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), T = [w, h, d], P = n + 1;
    const abre = (v, L) => { const k = Math.round((v + .5) * 2 * P); return k <= n ? [-(L / 2 - r), -1 + k / n * 1] : k >= 2 * P - n ? [L / 2 - r, (k - 2 * P + n) / n] : [0, 0]; };
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], q = v.map((x, k) => abre(x, T[k]));
      a.set(q[0][0], q[1][0], q[2][0]); b.set(q[0][1], q[1][1], q[2][1]);
      const e = Math.max(Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)) || 1; b.x = Math.tan(b.x / e * .7854) ; b.y = Math.tan(b.y / e * .7854); b.z = Math.tan(b.z / e * .7854); b.normalize();
      p.setXYZ(i, a.x + b.x * r, a.y + b.y * r, a.z + b.z * r); m.setXYZ(i, b.x, b.y, b.z);
    }
    return g;
  }
  const torno = (THREE, pts, n = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
  /** Textura con dibujo 2D. */
  function lamina(THREE, w, h, f, color = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.pinta = (g) => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); (g || f)(x, w, h); t.needsUpdate = true; return t; }; if (f) t.pinta(); return t; }

  /** Une geometrías con un color cada una: [[geo, '#color'], ...] */
  function une(THREE, l) { const P = [], N = [], C = [], c = new THREE.Color(); for (const [g0, col] of l) { const g = g0.index ? g0.toNonIndexed() : g0; c.set(col); const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(c.r, c.g, c.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; }
  /** Ventana y hojas que no se ven pero hacen sombra: el sol entra recortado. */
  function ventana(V, q) { const T = V.T, dir = V.sol.position.clone().normalize(), g = new T.Group(), m = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide }), W = q.w || 2.4, H = q.h || 2.4, b = q.barra || .09; const pon = (a, c, x, y) => { const e = new T.Mesh(new T.PlaneGeometry(a, c), m); e.position.set(x, y, 0); e.castShadow = true; g.add(e); };
    if (q.marco !== false) { const nb = q.barras || 1; for (let i = 0; i < nb; i++) pon(b, H, W * ((i + 1) / (nb + 1) - .5), 0); pon(W, b, 0, H * .12); pon(3, H + 6, W / 2 + 1.5, 0); pon(3, H + 6, -W / 2 - 1.5, 0); pon(W, 3, 0, H / 2 + 1.5); pon(W, 2, 0, -H / 2 - 1); }
    if (q.hojas) { const f = new T.CircleGeometry(.5, 10).scale(.30, 1, 1), im = new T.InstancedMesh(f, m, q.hojas), o = new T.Object3D(); for (let i = 0; i < q.hojas; i++) { const r = Math.sin(i * 91.7) * 43758.5, u = r - Math.floor(r), r2 = Math.sin(i * 37.3) * 9631.7, v = r2 - Math.floor(r2); const ram = i % 5; o.position.set((q.hx || -W * .5) + ram * .16 + (u - .3) * .55, (q.hy || H * .3) - ram * .25 - v * .55, (u - .5) * .3); o.rotation.set(u * 1.2, v * 1.2, -.6 - v * 1.9); o.scale.setScalar(.16 + .17 * v); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = true; im.frustumCulled = false; g.add(im); }
    g.position.copy(dir.multiplyScalar(q.d || 1.6)).add(new T.Vector3(...(q.c || [0, 0, 0]))); g.lookAt(g.position.clone().add(V.sol.position)); V.S.add(g); return g; }

  function escena3D(o) {
    const cv = document.querySelector('#c'), T = window.THREE;
    let R;
    try { if (!document.createElement('canvas').getContext('webgl2')) throw new Error('sin 3D'); R = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); }
    catch (e) { cv.style.display = 'none'; const i = document.createElement('img'); i.id = 'sin3d'; i.alt = o.alt || ''; if (window.FOTO) i.src = window.FOTO; cv.parentNode.append(i); return null; }
    R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = o.exposicion || 1;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
    const S = new T.Scene(), C = new T.PerspectiveCamera(o.fov || 30, 1, .05, 60), quieto = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    // entorno: cuarto con ventanas de luz para los reflejos
    const sala = new T.Scene(), am = o.ambiente || ['#e9eef2', '#8d7a68'];
    sala.add(new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: new T.Color(am[0]) }, b: { value: new T.Color(am[1]) } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.35,.7,d.y))*.75,1.);}' })));
    for (const [x, y, z, w, h, k, c] of o.ventanas || [[-6, 4, 4, 3, 4, 9, '#fff4e2'], [5, 3, 5, 1.6, 5, 4, '#e6f0ff'], [0, 8, 0, 6, 2, 4, '#ffffff']]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide, toneMapped: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sala.add(m); }
    const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(sala, .02).texture; S.environmentIntensity = o.entorno || .6; pm.dispose();
    const sol = new T.DirectionalLight(o.sol ? o.sol[1] : '#fff1da', o.sol ? o.sol[2] : 3); sol.position.set(...(o.sol ? o.sol[0] : [-3, 5, 3])); sol.castShadow = true; sol.shadow.autoUpdate = false; sol.shadow.needsUpdate = true; { const q = (window.matchMedia && matchMedia('(pointer:coarse)').matches) ? 1024 : 2048; sol.shadow.mapSize.set(q, q); }
    { const k = sol.shadow.camera, L = o.sombra || 2; k.left = k.bottom = -L; k.right = k.top = L; k.near = .5; k.far = 16; sol.shadow.bias = -.0006; sol.shadow.normalBias = .012; } S.add(sol, sol.target);
    const cs = o.cielo || ['#dfe9f2', '#8a7a66', 1.1], hemi = new T.HemisphereLight(cs[0], cs[1], cs[2]), piso = new T.HemisphereLight('#000000', cs[1], 0); S.add(hemi, piso);
    const V = { R, S, hemi, C, T, sol, quieto, t: 0, giro: 0, alza: .3, vista: { x: 0, y: 0, z: 0, ancho: 2, alto: 1.6, giro: 0, alza: .3 }, lim: o.lim || [-.9, .9, .08, .9] };
    const A = { x: 0, y: 0, z: 0, d: 5, g: 0, a: .3 }; const justo = (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4), FINO = Math.min(window.devicePixelRatio || 1, justo ? 1.5 : 2), escalon = [1, .82, .68, .55], tactil = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); const placa = (() => { try { const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''); } catch (_) { return ''; } })(), lerda = /swiftshader|llvmpipe|basic render|software/i.test(placa) && !window.PASADAS; let sm = 0, nivel = lerda ? 3 : justo ? 1 : 0, fino = 0, W = 2, H = 2, og = 0, oa = 0, vel = 0, dedo = null, listo = false;
    const distancia = () => { const t = Math.tan(C.fov * Math.PI / 360); return Math.max(V.vista.alto / 2 / t, V.vista.ancho / 2 / (t * C.aspect)); };
    V.ver = (v) => { Object.assign(V.vista, v); og = oa = vel = 0; V.mover(); };
    V.medir = () => { const r = cv.parentNode.getBoundingClientRect(); W = Math.max(2, r.width); H = Math.max(2, r.height); fino = 0; C.aspect = W / H; C.updateProjectionMatrix(); V.mover(); };
    const nitido = (si) => { const tope = Math.sqrt((si ? 2.6e6 : 1.5e6) / Math.max(1, W * H)), q = window.PASADAS ? (si ? FINO : Math.min(FINO, 1.5)) : si ? Math.max(.75, Math.min(lerda ? .8 : FINO, tope)) : Math.max(.5, Math.min(FINO, tactil ? 1.3 : 1.5, tope) * escalon[nivel]); if (q !== fino) { fino = q; R.setPixelRatio(q); R.setSize(W, H, false); } };
    let hasta = 0, corre = false, mal = 16, van = 0; V.mover = () => {}; V.sombra = () => { if (!corre || sm++ % (1 + nivel * 2) === 0) sol.shadow.needsUpdate = true; };
    V.medir(); if (window.ResizeObserver) new ResizeObserver(V.medir).observe(cv.parentNode);
    const ray = new T.Raycaster(), v2 = new T.Vector2(); V.rayo = (e) => { const r = cv.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(v2, C); return ray; };
    cv.addEventListener('pointerdown', (e) => { dedo = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, m: 0, tomo: o.agarra ? o.agarra(V.rayo(e), e) : null, t: e.timeStamp }; vel = 0; V.mover(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ } });
    cv.addEventListener('pointermove', (e) => { if (!dedo) return; V.mover(); const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y, dt = Math.max(4, e.timeStamp - dedo.t) / 1000; dedo.t = e.timeStamp; dedo.x = e.clientX; dedo.y = e.clientY; dedo.m = Math.max(dedo.m, Math.hypot(e.clientX - dedo.x0, e.clientY - dedo.y0)); if (dedo.tomo) { dedo.tomo.mueve(dx, dy, e, dedo); return; } if (dedo.m > 7) { og -= dx * .0085; oa += dy * .006; vel = vel * .55 - Math.max(-6, Math.min(6, dx * .0085 / dt)) * .45; } });
    const suelta = (e) => { if (!dedo) return; const d = dedo; dedo = null; V.mover(); if (d.m > 7 && e.timeStamp - d.t > 90) vel = 0; if (d.tomo && d.tomo.suelta) d.tomo.suelta(d); if (d.m <= 7 && e.type === 'pointerup' && o.toca) o.toca(V.rayo(e), e); };
    cv.addEventListener('pointerup', suelta); cv.addEventListener('pointercancel', suelta); cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
    V.girar = (g) => { og = g; vel = 0; };
    V.avanza = (dt) => {
      V.t += dt; let vive = !!dedo; if (!dedo) { og += vel * dt; vel *= Math.exp(-dt * 3); if (Math.abs(vel) > .02) vive = true; }
      const L = V.lim, v = V.vista; if (L[1] - L[0] < 6.2) og = Math.max(L[0] - v.giro, Math.min(L[1] - v.giro, og)); oa = Math.max(L[2] - v.alza, Math.min(L[3] - v.alza, oa));
      const k = listo ? 1 - Math.exp(-dt * (V.rap || 4)) : 1, kg = listo ? 1 - Math.exp(-dt * 12) : 1; listo = true;
      const va = (n, m, q) => { const d = m - A[n]; if (Math.abs(d) > .0015) { A[n] += d * q; vive = true; } else A[n] = m; };
      va('x', v.x, k); va('y', v.y, k); va('z', v.z, k); va('d', distancia(), k); va('g', v.giro + og, kg); va('a', v.alza + oa, kg);
      const c = Math.cos(A.a); C.position.set(A.x + Math.sin(A.g) * c * A.d, A.y + Math.sin(A.a) * A.d, A.z + Math.cos(A.g) * c * A.d); C.lookAt(A.x, A.y, A.z);
      if (o.cuadro && o.cuadro(dt, V.t)) vive = true; return vive;
    };
    // Revelado: con todo quieto se suman muchas pasadas moviendo apenas el sol, el cielo y la lente. Da sombra blanda, rincones oscuros y foco de cámara, y después no se dibuja más.
    const N0 = window.PASADAS || (lerda ? 0 : justo ? 14 : tactil ? 24 : 32); let N = N0, paso = -1, base = null, uno = null, suma = null, quad = null, posSol = null, puede = !quieto || true, lento = 0;
    const colSol = sol.color.clone(), fSol = sol.intensity, tmp = new T.Vector3(), eje = new T.Vector3(), eje2 = new T.Vector3();
    const prepara = () => {
      const b = R.getDrawingBufferSize(new T.Vector2());
      if (!quad) {
        const vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', ge = new T.PlaneGeometry(2, 2);
        quad = { e: new T.Scene(), c: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), junta: new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(9.)),k);}' }), sale: new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 } }, vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=vec4(mix(texture2D(a,u).rgb,texture2D(b,u).rgb,k),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }) };
        quad.m = new T.Mesh(ge, quad.sale); quad.m.frustumCulled = false; quad.e.add(quad.m);
      }
      if (!uno || uno.width !== b.x || uno.height !== b.y) { [base, uno, suma].forEach((x) => x && x.dispose()); const q = { type: T.HalfFloatType, generateMipmaps: false }; base = new T.WebGLRenderTarget(b.x, b.y, Object.assign({ samples: 4 }, q)); uno = new T.WebGLRenderTarget(b.x, b.y, q); suma = new T.WebGLRenderTarget(b.x, b.y, Object.assign({ depthBuffer: false }, q)); }
      return b;
    };
    const muestra = (k) => { quad.sale.uniforms.a.value = base.texture; quad.sale.uniforms.b.value = suma.texture; quad.sale.uniforms.k.value = k; quad.m.material = quad.sale; R.setRenderTarget(null); R.render(quad.e, quad.c); };
    const vuelve = () => { if (!posSol) return; sol.position.copy(posSol); sol.color.copy(colSol).multiplyScalar(1); sol.intensity = fSol * (V.kSol || 1); hemi.intensity = cs[2] * kc(); piso.intensity = 0; C.clearViewOffset(); sol.shadow.needsUpdate = true; posSol = null; };
    var kc = () => (V.kCielo == null ? 1 : V.kCielo); const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    V.revela = () => { if (!N) { nitido(true); R.setRenderTarget(null); R.render(S, C); return false; } // una pasada; devuelve true si falta
      if (paso < 0) { nitido(true); const b = prepara(); V.bufer = b; R.setRenderTarget(base); R.render(S, C); paso = 0; muestra(0); return true; }
      if (!posSol) { posSol = sol.position.clone(); hemi.intensity = 0; piso.intensity = cs[2] * kc(); }
      const n = paso + 1, u1 = hal(n, 2), u2 = hal(n, 3), solar = n % 5 < 2, L = posSol.length(), fs = fSol * (V.kSol || 1);
      if (solar) { const m = Math.ceil(n * .4), a = hal(m, 2) * 6.2832, q = Math.sqrt(hal(m, 3)) * (o.penumbra || .5); eje.set(posSol.z, 0, -posSol.x).normalize(); eje2.crossVectors(posSol, eje).normalize(); sol.position.copy(posSol).addScaledVector(eje, Math.cos(a) * q).addScaledVector(eje2, Math.sin(a) * q); sol.color.copy(colSol); sol.intensity = fs * 2.5; }
      else { const m = n - Math.ceil(n * .4), y = .06 + .94 * hal(m, 2), a = hal(m, 3) * 6.2832, q = Math.sqrt(1 - y * y); sol.position.set(Math.cos(a) * q * L, y * L, Math.sin(a) * q * L); sol.color.set(cs[0]); sol.intensity = cs[2] * 2 / .6 * kc(); }
      sol.shadow.needsUpdate = true;
      const b = V.bufer; C.setViewOffset(b.x, b.y, u1 - .5, u2 - .5, b.x, b.y);
      const ap = (V.lente != null ? V.lente : o.lente || 0), pc = tmp.copy(C.position).clone(), qc = C.quaternion.clone();
      if (ap) { const a = hal(n, 5) * 6.2832, q = Math.sqrt(hal(n, 7)) * ap; eje.set(1, 0, 0).applyQuaternion(qc); eje2.set(0, 1, 0).applyQuaternion(qc); C.position.addScaledVector(eje, Math.cos(a) * q).addScaledVector(eje2, Math.sin(a) * q); const f = V.foco || V.vista; C.up.set(0, 1, 0); const dir = new T.Vector3(0, 0, -1).applyQuaternion(qc), dis = tmp.set(f.x, f.y, f.z).sub(pc).dot(dir); C.lookAt(pc.clone().addScaledVector(dir, dis)); }
      R.setRenderTarget(uno); R.render(S, C); C.position.copy(pc); C.quaternion.copy(qc); C.updateMatrixWorld();
      quad.junta.uniforms.t.value = uno.texture; quad.junta.uniforms.k.value = 1 / n; quad.m.material = quad.junta; const ac = R.autoClear; R.autoClear = false; R.setRenderTarget(suma); R.render(quad.e, quad.c); R.autoClear = ac;
      paso = n; const k = Math.min(1, n / (N * .6)); muestra(n >= N ? 1 : k * k * (3 - 2 * k)); if (n >= N) { vuelve(); return false; } return true;
    };
    V.corta = () => { paso = -1; N = N0; vuelve(); };
    V.foto = (si = true) => { if (si && puede) { V.corta(); while (V.revela()); paso = -1; } else { nitido(si); R.setRenderTarget(null); R.render(S, C); } };
    // se dibuja solo mientras algo se mueve; al quedar quieto, un último cuadro bien nítido
    let ant = 0;
    const ciclo = (t) => { const ms = Math.min(200, t - ant); ant = t; const vive = V.avanza(Math.min(.05, ms / 1000)); if (vive || performance.now() < hasta) { if (paso >= 0) V.corta(); V.foto(false); if (van++ > 4) { mal = mal * .9 + ms * .1; if (mal > 20 && nivel < 3 && van > 12) { nivel++; van = 0; mal = 16; } } requestAnimationFrame(ciclo); } else { try { if (V.revela()) { if (paso > 1) { lento = lento * .6 + ms * .4; if (paso > 3 && lento > 34) N = Math.min(N, Math.max(paso + 1, lento > 70 ? 5 : 10)); } requestAnimationFrame(ciclo); return; } } catch (_) { nitido(true); R.setRenderTarget(null); R.render(S, C); } paso = -1; lento = 0; corre = false; } };
    V.mover = () => { hasta = performance.now() + 120; if (corre || window.SINCICLO || document.hidden || !V.andando) return; corre = true; van = 0; mal = 16; requestAnimationFrame((t) => { ant = t - 16; ciclo(t); }); };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { corre = false; V.mover(); } });
    // se dibuja una vez todo, también lo escondido, en un lienzo mínimo: así ningún material se prepara recién cuando lo tocan
    V.calienta = () => { const l = []; S.traverse((q) => { l.push([q, q.visible, q.frustumCulled]); q.visible = true; q.frustumCulled = false; }); const m = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType }); R.setRenderTarget(m); R.render(S, C); R.setRenderTarget(null); R.render(S, C); m.dispose(); l.forEach(([q, a, b]) => { q.visible = a; q.frustumCulled = b; }); sol.shadow.needsUpdate = true; };
    V.arranca = () => { try { V.calienta(); } catch (_) { /* se prepara al usarlo */ }  window.MUESTRA = V; V.andando = true; V.corre = (s, n = 20) => { let v = false; for (let i = 0; i < s * n; i++) v = V.avanza(1 / n); return v; }; V.mover(); };
    return V;
  }
  window.Abrimos3D = { material, caja, torno, lamina, escena3D };
})();
