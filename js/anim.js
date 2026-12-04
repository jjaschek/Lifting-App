// Eigene animierte Übungs-Illustrationen (SVG, ohne fremde Bilder).
// Eine Figur wird aus Gelenkwinkeln berechnet (Vorwärtskinematik) und zwischen Start- und Endposition animiert.
// Winkel für Gliedmaßen: 0° = senkrecht nach unten, 90° = nach vorn (rechts), 180° = nach oben.
// Rumpfwinkel t: 0° = aufrecht, positiv = nach vorn geneigt, negativ = nach hinten gelehnt.

const R = Math.PI / 180;
const LEN = { torso: 50, neck: 6, head: 9, ua: 28, fa: 26, th: 36, sh: 36, foot: 12 };
const BODY = '#d4dbe7', BODY2 = '#7f8a9e', MUSCLE = '#ff4d5e', EQ = '#566074', EQ2 = '#a6afc0', RIM = '#0a0d13';
const v = (x, p) => Array.isArray(x) ? x[0] + (x[1] - x[0]) * p : x;
const dn = a => [Math.sin(a * R), Math.cos(a * R)];
const add = (P, d, l) => [P[0] + d[0] * l, P[1] + d[1] * l];
const f1 = n => n.toFixed(1);
const ln = (A, B, w, c, extra = '') => `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const dot = (P, r, c) => `<circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="${r}" fill="${c}"/>`;
const poly = (pts, c, extra = '') => `<polygon points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="${c}" ${extra}/>`;
const mix = (A, B, k) => [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k];
/** Punkt, der sich zwischen Start und Ende bewegt: [x,y] oder [[x,y],[x,y]] */
const vp = (P, p) => Array.isArray(P[0]) ? mix(P[0], P[1], p) : P;
/** Winkel eines Segments in der Gliedmaßen-Konvention (0° = nach unten, 90° = nach vorn) */
const angOf = (A, B) => Math.atan2(B[0] - A[0], B[1] - A[1]) / R;
/** Zwei-Gelenk-Kinematik: Gelenkpunkt zwischen P und Q (z. B. Knie zwischen Hüfte und Fuß).
 *  pick: 'maxX' | 'minX' | 'minY' | 'maxY' wählt eine der beiden Lösungen. */
function ik(P, Q, l1, l2, pick) {
  const dx = Q[0] - P[0], dy = Q[1] - P[1], D = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01) || 0.01;
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + D * D - l2 * l2) / (2 * l1 * D)))), b = Math.atan2(dy, dx);
  const j1 = [P[0] + l1 * Math.cos(b + a), P[1] + l1 * Math.sin(b + a)], j2 = [P[0] + l1 * Math.cos(b - a), P[1] + l1 * Math.sin(b - a)];
  const k = { maxX: j => j[0], minX: j => -j[0], maxY: j => j[1], minY: j => -j[1] }[pick] || (j => j[0]);
  return k(j1) >= k(j2) ? j1 : j2;
}

/** Hantel quer zur Blickrichtung (Seitenansicht: Scheibe; Frontansicht: Stange mit zwei Scheiben) */
function dumbbell(P, view) {
  if (view === 'side') return `<circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="7" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.2"/>` + dot(P, 2.6, '#c3cad6');
  return ln([P[0] - 8, P[1]], [P[0] + 8, P[1]], 3, '#b8c0cd') + `<rect x="${f1(P[0] - 12)}" y="${f1(P[1] - 6.5)}" width="5.5" height="13" rx="1.8" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1"/><rect x="${f1(P[0] + 6.5)}" y="${f1(P[1] - 6.5)}" width="5.5" height="13" rx="1.8" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1"/>`;
}
function equipment(list, J, view, p) {
  let s = '';
  for (const e of list || []) {
    if (e.k === 'line') s += ln(e.a, e.b, e.w || 6, e.c || EQ);
    else if (e.k === 'poly') s += poly(e.pts, e.c || EQ);
    else if (e.k === 'pulley') s += dot(e.at, 5, EQ) + dot(e.at, 2, '#0a0c10');
    else if (e.k === 'cable') { for (const h of e.hands || ['W']) s += ln(e.from, J[h], 1.6, EQ2); s += dot(e.from, 5, EQ) + dot(e.from, 2, '#0a0c10'); }
    else if (e.k === 'rope') { const W = J.W; s += ln(e.from, [W[0] - 2, W[1]], 1.6, EQ2) + ln(e.from, [W[0] + 2, W[1] + 2], 1.6, EQ2) + dot(e.from, 5, EQ) + dot(e.from, 2, '#0a0c10'); }
    else if (e.k === 'bar') { const A = J[e.h1 || 'WL'], B = J[e.h2 || 'WR']; s += ln([A[0] - (e.ext || 8), A[1]], [B[0] + (e.ext || 8), B[1]], 3.5, EQ); if (e.up) s += ln([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], e.up, 1.6, EQ2) + dot(e.up, 5, EQ); }
    else if (e.k === 'db') for (const h of e.hands || ['W']) s += dumbbell(J[h], view);
    else if (e.k === 'plate') { const P = J[e.at || 'W'], r = e.r || 12; s += `<circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="${r}" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.4"/><circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="${(r * .72).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="1"/>` + dot(P, r * .26, '#c3cad6'); }
    else if (e.k === 'grip') for (const h of e.hands || ['W']) s += dot(J[h], 4, EQ);
    else if (e.k === 'pad') { // Polster quer an einem Segment (z. B. Unterschenkel)
      const A = J[e.a], B = J[e.b], P = mix(A, B, e.at ?? .85), d = [B[0] - A[0], B[1] - A[1]], l = Math.hypot(...d) || 1, n = [-d[1] / l, d[0] / l], o = e.side || 1;
      const Q = add(P, n, 8 * o); s += ln(add(Q, [d[0] / l, d[1] / l], -6), add(Q, [d[0] / l, d[1] / l], 6), 8, EQ);
    }
    else if (e.k === 'sled') { const A = J.T, d = dn(e.dir), n = [d[1], -d[0]]; const P = add(A, d, 3); s += ln(add(P, n, -18), add(P, n, 14), 7, EQ) + ln(add(P, d, 4), add(add(P, d, 4), d, 30), 3, EQ2, 'opacity=".6"'); }
  }
  return s;
}

// ---------------- Körper-Zeichnung (geformte Körperteile statt Linien) ----------------
const LIGHT = [-0.55, -0.83];
const unit = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const dotp = (a, b) => a[0] * b[0] + a[1] * b[1];
const qb = (P0, C, P1, t) => [(1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P1[0], (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P1[1]];
const pth = pts => 'M' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join('L') + 'Z';
/** geglätteter geschlossener Pfad durch Punkte */
const smooth = pts => {
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = pts.length;
  let s = 'M' + f1(m(pts[n - 1], pts[0])[0]) + ',' + f1(m(pts[n - 1], pts[0])[1]);
  for (let i = 0; i < n; i++) { const q = m(pts[i], pts[(i + 1) % n]); s += `Q${f1(pts[i][0])},${f1(pts[i][1])} ${f1(q[0])},${f1(q[1])}`; }
  return s + 'Z';
};
let GU = 'a', GN = 0, GDEF = '';
/** Verlauf quer zum Körperteil: hell auf der Lichtseite, dunkel auf der Schattenseite */
function shade(M, n, w, dark) {
  const s = dotp(n, LIGHT) >= 0 ? 1 : -1, P = add(M, n, s * w / 2), Q = add(M, n, -s * w / 2), id = `${GU}g${GN++}`;
  const c = dark ? ['#a2acbd', '#737e93', '#454e5f'] : ['#ffffff', '#d3dae6', '#8a95a9'];
  GDEF += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f1(P[0])}" y1="${f1(P[1])}" x2="${f1(Q[0])}" y2="${f1(Q[1])}"><stop offset="0" stop-color="${c[0]}"/><stop offset=".42" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient>`;
  return `url(#${id})`;
}
const part = (shape, fill) => `<g fill="${RIM}" stroke="${RIM}" stroke-width="2.6" stroke-linejoin="round">${shape}</g><g fill="${fill}">${shape}</g>`;
/** Gliedmaße A→B mit Breiten w0/w1, Wölbung vorne (fb) und hinten (bb); mus: Muskelbereiche */
function limb(A, B, w0, w1, o = {}) {
  const d = unit([B[0] - A[0], B[1] - A[1]]);
  let f = o.f ? unit(o.f) : [-d[1], d[0]];
  const pr = dotp(f, d); f = unit([f[0] - pr * d[0], f[1] - pr * d[1]]);
  const at = o.at ?? .4, wm = w0 + (w1 - w0) * at, M = mix(A, B, at);
  const F0 = add(A, f, w0 / 2), F1 = add(B, f, w1 / 2), CF = add(M, f, wm / 2 + 2 * (o.fb || 0));
  const B0 = add(A, f, -w0 / 2), B1 = add(B, f, -w1 / 2), CB = add(M, f, -wm / 2 - 2 * (o.bb || 0));
  const ef = t => qb(F0, CF, F1, t), eb = t => qb(B0, CB, B1, t);
  const N = 10, pts = [];
  for (let i = 0; i <= N; i++) pts.push(ef(i / N));
  for (let i = N; i >= 0; i--) pts.push(eb(i / N));
  const shape = `<path d="${pth(pts)}"/><circle cx="${f1(A[0])}" cy="${f1(A[1])}" r="${f1(w0 / 2)}"/><circle cx="${f1(B[0])}" cy="${f1(B[1])}" r="${f1(w1 / 2)}"/>`;
  let s = part(shape, shade(mix(A, B, .5), f, (w0 + w1) / 2 + (o.fb || 0) + (o.bb || 0), o.dark));
  // Muskeln: Form, Definition (Trennlinie), Wölbungs-Glanz; rot, wenn beansprucht
  const em = t => mix(ef(t), eb(t), .5);
  for (const m of o.mus || []) {
    const K = 10, out = [], inn = [];
    for (let i = 0; i <= K; i++) {
      const t = m.t0 + (m.t1 - m.t0) * i / K, u = Math.sin(Math.PI * i / K);
      if (m.side === 'm') {   // Muskel in der Mitte der Gliedmaße
        const P = ef(t), Q = eb(t), h = m.c / 2 * (.25 + .75 * u);
        out.push(mix(P, Q, .5 - h)); inn.push(mix(P, Q, .5 + h));
      } else {
        const E1 = m.side === 'b' ? eb : ef, E2 = m.side === 'b' ? ef : eb, P = E1(t), Q = E2(t), k = m.c * (.3 + .7 * u);
        out.push(mix(P, add(P, unit([Q[0] - P[0], Q[1] - P[1]]), .6), 1)); inn.push([P[0] + (Q[0] - P[0]) * k, P[1] + (Q[1] - P[1]) * k]);
      }
    }
    const lens = out.concat(inn.slice().reverse());
    if (m.on) s += `<path d="${pth(lens)}" fill="${MUSCLE}"/>`;
    else if (m.lo) s += `<path d="${pth(lens)}" fill="rgba(10,13,19,.09)"/>`;
    if (o.dark || (m.nodef && !m.on)) continue;
    // Definition: Trennlinie entlang der Innenkante (bei Mittel-Muskeln beidseitig)
    const ln2 = arr => `<path d="M${arr.slice(1, -1).map(p => f1(p[0]) + ',' + f1(p[1])).join('L')}" fill="none" stroke="${m.on ? 'rgba(90,0,20,.55)' : 'rgba(10,13,19,.3)'}" stroke-width="${m.thin ? .7 : 1}" stroke-linecap="round"/>`;
    s += ln2(inn); if (m.side === 'm') s += ln2(out);
    // Glanz auf der Wölbung
    if (!m.lo && !m.thin) {
      const g = []; for (let i = 2; i <= 8; i++) { const a = out[i], b = inn[i]; g.push(mix(a, b, .35)); }
      s += `<path d="M${g.map(p => f1(p[0]) + ',' + f1(p[1])).join('L')}" fill="none" stroke="#fff" stroke-width="${f1(Math.max(.8, (w0 + w1) * .05))}" stroke-linecap="round" opacity="${m.on ? .3 : .18}"/>`;
    }
  }
  // Glanzlicht entlang der Lichtseite
  if (!o.dark) {
    const le = dotp(f, LIGHT) >= 0 ? ef : eb, hl = [];
    for (let i = 2; i <= 8; i++) { const t = i / 10, P = le(t), Cn = mix(A, B, t); hl.push([P[0] + (Cn[0] - P[0]) * .28, P[1] + (Cn[1] - P[1]) * .28]); }
    s += `<path d="M${hl.map(p => f1(p[0]) + ',' + f1(p[1])).join('L')}" fill="none" stroke="#fff" stroke-width="${f1(Math.max(1, (w0 + w1) * .07))}" stroke-linecap="round" opacity=".45"/>`;
  }
  return s;
}
/** Hand als Fäustling in Richtung des Unterarms */
function hand(E, W, dark) {
  const d = unit([W[0] - E[0], W[1] - E[1]]), C = add(W, d, 1.5), ang = Math.atan2(d[1], d[0]) / R;
  const sh = `<ellipse cx="${f1(C[0])}" cy="${f1(C[1])}" rx="5" ry="3.9" transform="rotate(${f1(ang)} ${f1(C[0])} ${f1(C[1])})"/>`;
  return part(sh, dark ? '#7b869a' : 'url(#aHead)');
}
/** Schuh von Knöchel A zur Spitze T */
function shoe(A, T, dark) {
  const d = unit([T[0] - A[0], T[1] - A[1]]); let n = [-d[1], d[0]]; if (n[1] < 0) n = [-n[0], -n[1]];
  const up = [-n[0], -n[1]];
  const pts = [add(add(A, d, -4), up, 3), add(add(A, d, -4.8), n, 2.4), add(add(T, d, 1.5), n, 2.4), add(add(T, d, 2), up, .6), add(mix(A, T, .55), up, 3.2), add(A, up, 4)];
  return part(`<path d="${smooth(pts)}"/>`, dark ? '#4a5263' : '#2f3644') + `<path d="M${f1(add(add(A, d, -4.4), n, 2.4)[0])},${f1(add(add(A, d, -4.4), n, 2.4)[1])}L${f1(add(add(T, d, 1.6), n, 2.4)[0])},${f1(add(add(T, d, 1.6), n, 2.4)[1])}" stroke="#e2e8f0" stroke-width="1.3" opacity="${dark ? .3 : .55}"/>`;
}
/** Kopf in der Seitenansicht: Schädel, Kinn, Ohr */
function headSide(HD, u, fw) {
  const chin = add(add(HD, fw, 4.6), u, -6.2), jaw = add(add(HD, fw, -1), u, -6.5);
  const sh = `<ellipse cx="${f1(HD[0])}" cy="${f1(HD[1])}" rx="8.6" ry="9.4" transform="rotate(${f1(Math.atan2(u[1], u[0]) / R + 90)} ${f1(HD[0])} ${f1(HD[1])})"/><path d="${smooth([add(HD, fw, 7.5), chin, jaw, add(HD, fw, -2)])}"/>`;
  return part(sh, 'url(#aHead)');
}

/** Seitenansicht (Blick nach rechts) */
function side(d, p) {
  const H = vp(d.hip, p), t = v(d.t ?? 0, p), u = [Math.sin(t * R), -Math.cos(t * R)], fw = [Math.cos(t * R), Math.sin(t * R)];
  const S = add(H, u, LEN.torso), N = add(S, u, LEN.neck), HD = add(N, u, LEN.head - 1);
  let a, E, W;
  if (d.hand) { W = vp(d.hand, p); E = ik(S, W, LEN.ua, LEN.fa, d.elbow || 'minX'); a = angOf(S, E); }
  else { a = v(d.a, p); const f = v(d.f ?? d.a, p); E = add(S, dn(a), LEN.ua); W = add(E, dn(f), LEN.fa); }
  const leg = (thD, shD, ank, toe, knee) => {
    let K, A, T;
    if (toe) { const P = vp(toe, p), dir = [(P[0] - H[0]), (P[1] - H[1])], l = Math.hypot(...dir) || 1; K = add(H, [dir[0] / l, dir[1] / l], LEN.th); A = add(H, [dir[0] / l, dir[1] / l], LEN.th + LEN.sh); T = add(A, dn(v(d.ft ?? 10, p)), 8); }
    else if (ank) { A = vp(ank, p); K = ik(H, A, LEN.th, LEN.sh, knee || 'maxX'); T = add(A, dn(d.ft !== undefined ? v(d.ft, p) : 90), LEN.foot); }
    else { const th = v(thD ?? 0, p), sh = v(shD ?? 0, p); K = add(H, dn(th), LEN.th); A = add(K, dn(sh), LEN.sh); T = add(A, dn(d.ft !== undefined ? v(d.ft, p) : sh + 90), LEN.foot); }
    return [K, A, T];
  };
  const [K, A, T] = leg(d.th, d.sh, d.ankle, d.toe, d.knee);
  const [K2, A2, T2] = leg(d.th2 ?? d.th, d.sh2 ?? d.sh, d.ankle2 ?? d.ankle, d.toe, d.knee2 ?? d.knee);
  const th = angOf(H, K), sh = angOf(K, A);
  const J = { H, S, E, W, K, A, T };
  const hl = new Set(d.hl || []);
  const th2 = angOf(H, K2), sh2 = angOf(K2, A2), fa = angOf(E, W);
  let s = equipment(d.back, J, 'side', p);
  // hinteres Bein
  s += limb(H, K2, 13.5, 9.5, { f: dn(th2 + 90), fb: 2.2, bb: 1.4, at: .38, dark: 1 }) + limb(K2, A2, 9, 6.2, { f: dn(sh2 + 90), fb: .3, bb: 2.4, at: .28, dark: 1 }) + shoe(A2, T2, 1);
  // Rumpf: Gesäß, geformter Oberkörper, Hals, Kopf
  const P = (k, o) => add(mix(H, S, k), fw, o);
  const glC = add(add(H, fw, -4.2), u, -1.5);
  s += part(`<circle cx="${f1(glC[0])}" cy="${f1(glC[1])}" r="8.6"/>`, shade(glC, fw, 17));
  if (hl.has('glutes')) s += `<circle cx="${f1(glC[0] - fw[0] * .8)}" cy="${f1(glC[1] - fw[1] * .8)}" r="6.8" fill="${MUSCLE}"/>`;
  const torso = [P(0, -9.4), P(.25, -8.6), P(.6, -10.6), P(.9, -9.4), P(1.03, -4), P(1.03, 3.5), P(.92, 8), P(.75, 10.8), P(.55, 8.4), P(.32, 7.4), P(.05, 8.4)];
  s += limb(add(S, u, -3), add(N, u, 2), 8.4, 7, { f: fw, dark: 0 });
  s += part(`<path d="${smooth(torso)}"/>`, shade(mix(H, S, .55), fw, 21));
  const TM = (pts, on) => on ? `<path d="${smooth(pts.map(([k, o]) => P(k, o)))}" fill="${MUSCLE}"/>` : `<path d="${smooth(pts.map(([k, o]) => P(k, o)))}" fill="none" stroke="rgba(10,13,19,.16)" stroke-width="1"/>`;
  s += TM([[.6, 3.6], [.68, 9], [.77, 9.8], [.88, 8.2], [.95, 5.4], [.86, 2.8]], hl.has('chest'));
  s += TM([[.08, 4], [.1, 7.4], [.3, 6.6], [.5, 7.4], [.58, 6.4], [.5, 3.4], [.28, 3]], hl.has('abs'));
  s += TM([[.3, -5], [.42, -8.6], [.6, -9.8], [.82, -8.8], [.94, -7], [.86, -4.6], [.6, -5.4]], hl.has('back'));
  const RL = (pts, a = .26) => `<path d="M${pts.map(([k, o]) => { const q = P(k, o); return f1(q[0]) + ',' + f1(q[1]); }).join('L')}" fill="none" stroke="${'rgba(10,13,19,' + a + ')'}" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += RL([[.47, 3.6], [.47, 7.4]]) + RL([[.33, 3.4], [.33, 7]]) + RL([[.19, 3.4], [.19, 7.2]]) + RL([[.56, 3.2], [.08, 3.4]], .16);           // Bauch
  s += RL([[.56, 7.6], [.6, 5.8], [.53, 6.6], [.57, 4.8], [.5, 5.6]], .22);                                                                  // Sägezahnmuskel
  s += RL([[.3, 7.2], [.12, 5.2], [.02, 3]], .2) + RL([[.05, -6.2], [.3, -6.4], [.5, -6]], .2) + RL([[.72, -4], [.84, -6.6], [.93, -5.8]], .22); // V-Linie, Rückenstrecker, Schulterblatt
  s += RL([[.99, -5], [.94, -8.2]], .22);
  s += headSide(HD, u, fw);
  // vorderes Bein
  const Q = hl.has('quads'), Hm = hl.has('hams'), Cv = hl.has('calves');
  s += limb(H, K, 15, 10.4, { f: dn(th + 90), fb: 2.8, bb: 2, at: .38, mus: [
    { side: 'f', t0: .08, t1: .9, c: .62, on: Q }, { side: 'f', t0: .55, t1: .97, c: .3, on: Q, thin: 1 },
    { side: 'b', t0: .12, t1: .9, c: .5, on: Hm }, { side: 'b', t0: .25, t1: .85, c: .24, on: Hm, thin: 1, nodef: 1 }] });
  s += limb(K, A, 10, 6.6, { f: dn(sh + 90), fb: .4, bb: 3, at: .28, mus: [
    { side: 'b', t0: .05, t1: .62, c: .66, on: Cv }, { side: 'b', t0: .1, t1: .5, c: .34, on: Cv, thin: 1 },
    { side: 'f', t0: .12, t1: .8, c: .28, lo: 1, thin: 1 }] });
  const kc = mix(K, add(K, dn(th + 90), 1), 1); s += `<ellipse cx="${f1(kc[0] + dn(th + 90)[0] * 3)}" cy="${f1(kc[1] + dn(th + 90)[1] * 3)}" rx="3" ry="3.6" fill="none" stroke="rgba(10,13,19,.22)" stroke-width=".9"/>`;
  s += shoe(A, T);
  s += equipment(d.mid, J, 'side', p);
  // Arm mit Deltamuskel
  const Bi = hl.has('biceps'), Tr = hl.has('triceps'), Fo = hl.has('forearm');
  s += limb(S, E, 10.6, 8.2, { f: dn(a + 90), fb: 2.4, bb: 2.6, at: .48, mus: [
    { side: 'f', t0: .2, t1: .9, c: .6, on: Bi }, { side: 'b', t0: .14, t1: .86, c: .58, on: Tr }, { side: 'b', t0: .2, t1: .62, c: .3, on: Tr, thin: 1 },
    { side: 'f', t0: .62, t1: .98, c: .22, lo: 1, thin: 1 }] });
  s += limb(E, W, 8.4, 5.4, { f: dn(fa + 90), fb: 1.8, bb: 1.2, at: .24, mus: [
    { side: 'f', t0: .03, t1: .62, c: .7, on: Fo }, { side: 'b', t0: .05, t1: .5, c: .42, on: Fo, thin: 1, nodef: 1 }] });
  s += hand(E, W);
  const dC = mix(S, E, .12), da = Math.atan2(E[1] - S[1], E[0] - S[0]) / R;
  s += part(`<ellipse cx="${f1(dC[0])}" cy="${f1(dC[1])}" rx="8.2" ry="6.6" transform="rotate(${f1(da)} ${f1(dC[0])} ${f1(dC[1])})"/>`, shade(dC, dn(a + 90), 13));
  { const n2 = dn(a + 90), q1 = add(dC, n2, 2.6), q2 = add(dC, n2, -2.4), e1 = add(mix(S, E, .28), n2, 1), tip = mix(S, E, .3);
    s += `<path d="M${f1(add(q1, unit([E[0] - S[0], E[1] - S[1]]), -5)[0])},${f1(add(q1, unit([E[0] - S[0], E[1] - S[1]]), -5)[1])} Q${f1(q1[0])},${f1(q1[1])} ${f1(tip[0])},${f1(tip[1])} M${f1(add(q2, unit([E[0] - S[0], E[1] - S[1]]), -5)[0])},${f1(add(q2, unit([E[0] - S[0], E[1] - S[1]]), -5)[1])} Q${f1(q2[0])},${f1(q2[1])} ${f1(e1[0])},${f1(e1[1])}" fill="none" stroke="rgba(10,13,19,.22)" stroke-width=".9"/>`; }
  if (hl.has('delt') || hl.has('reardelt')) {
    const off = hl.has('reardelt') && !hl.has('delt') ? -2.2 : hl.has('delt') && !hl.has('reardelt') ? 1.6 : 0, mc = add(dC, dn(a + 90), off);
    s += `<ellipse cx="${f1(mc[0])}" cy="${f1(mc[1])}" rx="6.6" ry="${off ? 4.4 : 5.4}" fill="${MUSCLE}" transform="rotate(${f1(da)} ${f1(mc[0])} ${f1(mc[1])})"/>`;
  }
  s += equipment(d.front, J, 'side', p);
  return s;
}

/** Frontansicht */
function front(d, p) {
  const C = d.hip ? vp(d.hip, p) : [100, 112], up = v(d.shrug ?? 0, p), sw = 17, hw = 9;
  const SL = [C[0] - sw, C[1] - LEN.torso + 4 - up], SR = [C[0] + sw, C[1] - LEN.torso + 4 - up];
  const NK = [C[0], C[1] - LEN.torso - 2], HD = [C[0], NK[1] - LEN.head - 3];
  const uaR = v(d.ua, p), faR = v(d.fa ?? d.ua, p), uaL = v(d.uaL ?? d.ua, p);
  const dl = a => [-Math.sin(a * R), Math.cos(a * R)];
  let ER, WR, EL, WL;
  if (d.handBoth) { // beide Hände zusammen an einem Punkt
    WR = WL = vp(d.handBoth, p);
    ER = ik(SR, WR, LEN.ua, LEN.fa, 'maxY'); EL = ik(SL, WL, LEN.ua, LEN.fa, 'maxY');
  } else if (d.handR) {   // Hände fest (z. B. an der Klimmzugstange), Ellbogen zeigen nach außen
    WR = vp(d.handR, p); WL = [2 * C[0] - WR[0], WR[1]];
    ER = ik(SR, WR, LEN.ua, LEN.fa, d.elbow || 'maxX'); EL = ik(SL, WL, LEN.ua, LEN.fa, d.elbow || 'minX');
  } else {
    ER = add(SR, dn(uaR), LEN.ua); WR = add(ER, dn(faR), LEN.fa);
    EL = add(SL, dl(uaL), LEN.ua); WL = add(EL, dl(d.uaL !== undefined ? v(d.faL ?? d.uaL, p) : faR), LEN.fa);
  }
  const HL = [C[0] - hw, C[1]], HR = [C[0] + hw, C[1]];
  const thg = v(d.th ?? 4, p), seated = !!d.seated, tl = seated ? 15 : LEN.th;
  const KR = add(HR, dn(thg), tl), KL = add(HL, dl(thg), tl);
  const AR = add(KR, dn(v(d.sh ?? (seated ? 0 : thg * .3), p)), LEN.sh), AL = add(KL, dl(v(d.sh ?? (seated ? 0 : thg * .3), p)), LEN.sh);
  const J = { WL, WR, EL, ER, SL, SR, KL, KR, AL, AR, C };
  const hl = new Set(d.hl || []);
  let s = equipment(d.back, J, 'front', p);
  // Beine
  for (const [H, K, A, side] of [[HL, KL, AL, -1], [HR, KR, AR, 1]]) {
    const out = [side, 0];
    const Qf = hl.has('quads');
    s += limb(H, K, seated ? 16 : 14.6, 10.4, { f: out, fb: 2.2, bb: 1.8, at: .36, mus: [
      { side: 'f', t0: .08, t1: .7, c: .42, on: hl.has('abductors'), nodef: 1 }, { side: 'b', t0: .06, t1: .6, c: .45, on: hl.has('adductors'), nodef: 1 },
      ...(seated ? [] : [{ side: 'm', t0: .14, t1: .84, c: .42, on: Qf }, { side: 'b', t0: .62, t1: .96, c: .5, on: Qf, thin: 1 }])] });
    s += `<ellipse cx="${f1(K[0])}" cy="${f1(K[1] + 1)}" rx="3.4" ry="3.8" fill="none" stroke="rgba(10,13,19,.22)" stroke-width=".9"/>`;
    s += limb(K, A, 10, 6.8, { f: out, fb: 1.6, bb: 1.4, at: .3, mus: [
      { side: 'f', t0: .06, t1: .55, c: .4, on: hl.has('calves'), thin: 1, nodef: 1 }, { side: 'b', t0: .06, t1: .5, c: .48, on: hl.has('calves'), thin: 1 }] });
    const T = [A[0] + side * 5, A[1] + 3];
    s += shoe(A, T);
  }
  // Rumpf (V-Form), Trapez, Hals, Kopf
  const tor = [[SL[0] - 5, SL[1] - 1], [SR[0] + 5, SR[1] - 1], [SR[0] + 2.5, SR[1] + 20], [C[0] + 12, C[1] - 13], [HR[0] + 6, C[1] + 4], [HL[0] - 6, C[1] + 4], [C[0] - 12, C[1] - 13], [SL[0] - 2.5, SL[1] + 20]];
  const neckB = [C[0], SL[1] - 1];
  s += part(`<path d="${smooth([[C[0] - 4.2, NK[1] - 3], [C[0] + 4.2, NK[1] - 3], [SR[0] - 2, SR[1] - .5], [SL[0] + 2, SL[1] - .5]])}"/>`, shade(neckB, [1, 0], 18));
  s += part(`<path d="${smooth(tor)}"/>`, shade([C[0], (SL[1] + C[1]) / 2], [1, 0], 40));
  // Brust, Bauch als Relief
  const pec = sgn => [[C[0] + sgn * 1.2, SL[1] + 4], [C[0] + sgn * 14, SL[1] + 3], [C[0] + sgn * 16.5, SL[1] + 9], [C[0] + sgn * 13, SL[1] + 17], [C[0] + sgn * 1.2, SL[1] + 18.5]];
  for (const sg of [-1, 1]) s += hl.has('chest') ? `<path d="${smooth(pec(sg))}" fill="${MUSCLE}"/>` : `<path d="${smooth(pec(sg))}" fill="none" stroke="rgba(10,13,19,.18)" stroke-width="1"/>`;
  for (const sg of [-1, 1]) {   // Brust-Unterkante, Sixpack-Blöcke, Sägezahn, V-Linie
    s += `<path d="M${f1(C[0] + sg * 2)},${f1(SL[1] + 18.6)} Q${f1(C[0] + sg * 10)},${f1(SL[1] + 20.5)} ${f1(C[0] + sg * 15.5)},${f1(SL[1] + 13)}" fill="none" stroke="rgba(10,13,19,.3)" stroke-width="1.2" stroke-linecap="round"/>`;
    for (const [y0, y1] of [[22, 28.5], [29.5, 36], [37, 44]]) { const x0 = C[0] + sg * 1.1, x1 = C[0] + sg * (y0 > 35 ? 6.4 : 7); s += `<rect x="${f1(Math.min(x0, x1))}" y="${f1(SL[1] + y0)}" width="${f1(Math.abs(x1 - x0))}" height="${f1(y1 - y0)}" rx="2.2" fill="rgba(255,255,255,.16)" stroke="${hl.has('obliques') || hl.has('abs') ? 'rgba(90,0,20,.5)' : 'rgba(10,13,19,.26)'}" stroke-width=".9"/>`; }
    s += `<path d="M${f1(C[0] + sg * 14)},${f1(SL[1] + 22)} l${f1(sg * -3)},1.6 M${f1(C[0] + sg * 14.4)},${f1(SL[1] + 26)} l${f1(sg * -3)},1.6 M${f1(C[0] + sg * 14.2)},${f1(SL[1] + 30)} l${f1(sg * -3)},1.6" stroke="rgba(10,13,19,.26)" stroke-width=".9" stroke-linecap="round"/>`;
    s += `<path d="M${f1(C[0] + sg * 11.5)},${f1(C[1] - 12)} Q${f1(C[0] + sg * 8)},${f1(C[1] - 2)} ${f1(C[0] + sg * 3.5)},${f1(C[1] + 3.5)}" fill="none" stroke="rgba(10,13,19,.26)" stroke-width="1" stroke-linecap="round"/>`;
    s += `<path d="M${f1(C[0] + sg * 3.4)},${f1(NK[1] - 2)} L${f1(C[0] + sg * 1.2)},${f1(SL[1])}" stroke="rgba(10,13,19,.22)" stroke-width=".9" stroke-linecap="round"/>`;
  }
  s += `<path d="M${f1(C[0])},${f1(SL[1] + 4)} L${f1(C[0])},${f1(C[1] - 2)}" stroke="rgba(10,13,19,.28)" stroke-width="1" stroke-linecap="round"/>`;
  if (hl.has('lats')) s += `<path d="${smooth([[SL[0] + 1, SL[1] + 11], [C[0] - 8, C[1] - 13], [SL[0] + 3.5, SL[1] + 31]])}" fill="${MUSCLE}"/><path d="${smooth([[SR[0] - 1, SR[1] + 11], [C[0] + 8, C[1] - 13], [SR[0] - 3.5, SR[1] + 31]])}" fill="${MUSCLE}"/>`;
  if (hl.has('obliques')) s += `<ellipse cx="${f1(C[0] - 11)}" cy="${f1(C[1] - 14)}" rx="4" ry="9" fill="${MUSCLE}"/><ellipse cx="${f1(C[0] + 11)}" cy="${f1(C[1] - 14)}" rx="4" ry="9" fill="${MUSCLE}"/><rect x="${f1(C[0] - 6)}" y="${f1(C[1] - 31)}" width="12" height="26" rx="3.5" fill="${MUSCLE}" opacity=".55"/>`;
  if (hl.has('traps')) s += `<path d="${smooth([[C[0] - 4, NK[1] - 1], [SL[0] + 3, SL[1] - .5], [C[0] - 3, SL[1] + 3]])}" fill="${MUSCLE}"/><path d="${smooth([[C[0] + 4, NK[1] - 1], [SR[0] - 3, SR[1] - .5], [C[0] + 3, SR[1] + 3]])}" fill="${MUSCLE}"/>`;
  s += part(`<ellipse cx="${f1(HD[0])}" cy="${f1(HD[1])}" rx="8.2" ry="10"/>`, 'url(#aHead)');
  s += `<ellipse cx="${f1(HD[0] - 8.2)}" cy="${f1(HD[1] + 1)}" rx="1.6" ry="2.6" fill="#9aa5b8"/><ellipse cx="${f1(HD[0] + 8.2)}" cy="${f1(HD[1] + 1)}" rx="1.6" ry="2.6" fill="#9aa5b8"/>`;
  s += equipment(d.mid, J, 'front', p);
  // Arme mit Schultern
  for (const [S, E, W, side] of [[SL, EL, WL, -1], [SR, ER, WR, 1]]) {
    const out = [side, 0];
    s += limb(S, E, 10.4, 8.2, { f: out, fb: 2, bb: 2, at: .45, mus: [{ side: 'm', t0: .22, t1: .9, c: .5, on: hl.has('biceps') }, { side: 'f', t0: .15, t1: .78, c: .32, on: hl.has('triceps'), thin: 1 }] });
    s += limb(E, W, 8.2, 5.4, { f: out, fb: 1.4, bb: 1.2, at: .25, mus: [{ side: 'f', t0: .03, t1: .6, c: .55, on: hl.has('forearm') }, { side: 'b', t0: .05, t1: .45, c: .4, on: hl.has('forearm'), thin: 1, nodef: 1 }] });
    s += hand(E, W);
    const dc = [S[0] + side * 1.5, S[1] + 1];
    s += part(`<circle cx="${f1(dc[0])}" cy="${f1(dc[1])}" r="7.6"/>`, shade(dc, [side, 0], 15));
    if (hl.has('delt')) s += `<circle cx="${f1(dc[0])}" cy="${f1(dc[1])}" r="6.2" fill="${MUSCLE}"/>`;
    s += `<path d="M${f1(dc[0] - side * 2.4)},${f1(dc[1] - 5.6)} Q${f1(dc[0] - side * .6)},${f1(dc[1])} ${f1(dc[0] - side * 1.6)},${f1(dc[1] + 6)} M${f1(dc[0] + side * 2.6)},${f1(dc[1] - 5.2)} Q${f1(dc[0] + side * 1.4)},${f1(dc[1] + .5)} ${f1(dc[0] + side * 2.4)},${f1(dc[1] + 6)}" fill="none" stroke="${hl.has('delt') ? 'rgba(90,0,20,.55)' : 'rgba(10,13,19,.26)'}" stroke-width=".9" stroke-linecap="round"/>`;
    s += `<path d="M${f1(dc[0] - 3.5)},${f1(dc[1] - 3.6)} Q${f1(dc[0])},${f1(dc[1] - 5.6)} ${f1(dc[0] + 3.5)},${f1(dc[1] - 3.6)}" fill="none" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity=".35"/>`;
  }
  s += equipment(d.front, J, 'front', p);
  return s;
}

// ---------------- Übungen ----------------
const STAND = [100, 110];
const ground = { k: 'line', a: [30, 186], b: [170, 186], w: 2, c: '#262c39' };
const seat = (x, y, w = 34) => ({ k: 'line', a: [x - w / 2, y + 7], b: [x + w / 2, y + 7], w: 7 });
export const ANIM = {
  bayesian: { view: 'side', hip: STAND, t: 6, a: -28, f: [-28, 128], th: 8, th2: -10, sh: 0, sh2: -10, hl: ['biceps'],
    back: [ground], front: [{ k: 'cable', from: [38, 176] }, { k: 'grip' }],
    cue: ['Mit dem Rücken zum Kabelzug stellen, Arm hinter dem Körper', 'Oberarm bleibt hinten fixiert – nur der Unterarm bewegt sich', 'Oben kurz anspannen, langsam in die volle Dehnung zurück'], muscles: 'Bizeps (v. a. langer Kopf)' },
  preacher: { view: 'side', hip: [86, 140], t: 18, a: 48, f: [52, 160], th: 92, sh: 2, th2: 92, sh2: 2, hl: ['biceps'],
    back: [ground, seat(84, 140), { k: 'line', a: [80, 147], b: [80, 186], w: 5 }],
    mid: [{ k: 'poly', pts: [[104, 106], [128, 128], [124, 134], [100, 112]] }], front: [{ k: 'db' }],
    cue: ['Achseln eng an die Polsterkante, Oberarme liegen vollständig auf', 'Gewicht kontrolliert hochcurlen, Handgelenke gerade', 'Unten nicht ganz durchstrecken – Spannung halten'], muscles: 'Bizeps, Brachialis' },
  hammercable: { view: 'side', hip: STAND, t: 4, a: [2, -6], f: [4, 140], th: 4, th2: -4, hl: ['biceps', 'forearm'],
    back: [ground], front: [{ k: 'rope', from: [150, 178] }],
    cue: ['Seil am unteren Kabelzug, Daumen zeigen nach oben', 'Ellbogen bleiben eng am Körper', 'Oben die Seilenden leicht auseinanderziehen'], muscles: 'Brachialis, Brachioradialis, Bizeps' },
  tricepsoverhead: { view: 'side', hip: [96, 112], t: 28, a: 168, f: [350, 172], th: 18, th2: -16, sh: 0, sh2: -14, hl: ['triceps'],
    back: [ground], front: [{ k: 'rope', from: [36, 30] }],
    cue: ['Rücken zum Kabelzug, Schrittstellung, Oberkörper leicht vor', 'Ellbogen zeigen nach vorn und bleiben ruhig', 'Arme vollständig strecken, langsam tief in die Dehnung'], muscles: 'Trizeps (v. a. langer Kopf)' },
  pushdown: { view: 'side', hip: STAND, t: 10, a: -6, f: [108, 2], th: 6, th2: -6, hl: ['triceps'],
    back: [ground], front: [{ k: 'cable', from: [150, 22] }, { k: 'grip' }],
    cue: ['V-Griff am oberen Kabelzug, Ellbogen fest an den Seiten', 'Nur die Unterarme bewegen, unten komplett strecken', 'Kontrolliert bis etwa Brusthöhe zurück'], muscles: 'Trizeps' },
  lateraldb: { view: 'front', ua: [10, 86], fa: [12, 80], hl: ['delt'], back: [ground], front: [{ k: 'db', hands: ['WL', 'WR'] }],
    cue: ['Leichte Beugung im Ellbogen, Schultern unten lassen', 'Arme seitlich bis Schulterhöhe heben – führt mit den Ellbogen', 'Langsam absenken, nicht schwingen'], muscles: 'Seitliche Schulter' },
  lateralcable: { view: 'front', ua: [12, 88], fa: [10, 84], uaL: 6, faL: 6, hl: ['delt'],
    back: [ground, { k: 'line', a: [52, 40], b: [52, 186], w: 6 }], front: [{ k: 'cable', from: [56, 176], hands: ['WR'] }, { k: 'grip', hands: ['WR'] }],
    cue: ['Seitlich zum unteren Kabelzug, Griff mit dem äußeren Arm', 'Arm bis Schulterhöhe ziehen, Oberkörper bleibt ruhig', 'Konstante Spannung – unten nicht ablegen'], muscles: 'Seitliche Schulter' },
  shoulderpress: { view: 'front', hip: [100, 130], seated: true, ua: [96, 162], fa: [178, 178], hl: ['delt', 'triceps'],
    back: [ground, { k: 'poly', pts: [[78, 60], [122, 60], [122, 136], [78, 136]], c: '#1d222d' }, seat(100, 134, 56)], front: [{ k: 'grip', hands: ['WL', 'WR'] }],
    cue: ['Sitz so einstellen, dass die Griffe auf Schulterhöhe sind', 'Nach oben drücken ohne die Ellbogen ganz durchzudrücken', 'Rücken bleibt am Polster, kontrolliert absenken'], muscles: 'Vordere & seitliche Schulter, Trizeps' },
  widerow: { view: 'side', hip: [84, 140], t: 2, a: [88, -24], f: [88, 92], th: 88, sh: 8, th2: 88, sh2: 8, hl: ['back', 'reardelt'],
    back: [ground, seat(84, 140), { k: 'line', a: [84, 147], b: [84, 186], w: 5 }, { k: 'line', a: [148, 60], b: [148, 186], w: 7 }, { k: 'line', a: [118, 100], b: [118, 128], w: 8 }],
    front: [{ k: 'grip' }],
    cue: ['Brust ans Polster, breiter Griff', 'Ellbogen weit nach hinten-außen ziehen, Schulterblätter zusammen', 'Arme kontrolliert nach vorn strecken, Schultern dabei lang lassen'], muscles: 'Oberer Rücken, Latissimus, hintere Schulter' },
  pullover: { view: 'side', hip: [96, 112], t: 30, a: [150, 12], f: [150, 12], th: 12, th2: -6, sh: -6, sh2: -6, hl: ['back'],
    back: [ground], front: [{ k: 'cable', from: [172, 28] }, { k: 'grip' }],
    cue: ['Vor dem oberen Kabelzug, Hüfte leicht gebeugt', 'Arme fast gestreckt in einem Bogen bis zu den Oberschenkeln ziehen', 'Oben in die Dehnung des Lats gehen, Rumpf stabil'], muscles: 'Latissimus' },
  shrugs: { view: 'front', ua: 6, fa: 6, shrug: [0, 12], hl: ['traps'], back: [ground], front: [{ k: 'db', hands: ['WL', 'WR'] }],
    cue: ['Kurzhanteln seitlich, Arme gestreckt', 'Schultern gerade nach oben ziehen – Richtung Ohren', 'Oben kurz halten, nicht kreisen'], muscles: 'Oberer Trapezmuskel' },
  pulldown: { view: 'front', hip: [100, 130], seated: true, ua: [160, 38], fa: [168, 160], hl: ['lats'],
    back: [ground, seat(100, 134, 56), { k: 'line', a: [70, 140], b: [130, 140], w: 6, c: '#1d222d' }], front: [{ k: 'bar', up: [100, 12], ext: 14 }],
    cue: ['Breiter Griff, Oberschenkel unter dem Polster fixieren', 'Stange zur oberen Brust ziehen, Brust raus', 'Arme oben vollständig strecken'], muscles: 'Latissimus, Bizeps' },
  inclinepress: { view: 'side', hip: [92, 146], t: -56, a: [14, 146], f: [128, 146], th: 82, sh: 8, th2: 82, sh2: 8, hl: ['chest', 'delt'],
    back: [ground, { k: 'line', a: [98, 150], b: [44, 112], w: 8 }, { k: 'line', a: [80, 154], b: [80, 186], w: 5 }], front: [{ k: 'db' }],
    cue: ['Bank auf ca. 30–45°, Schulterblätter zusammen', 'Hanteln über der oberen Brust nach oben drücken', 'Langsam bis auf Brusthöhe absenken'], muscles: 'Obere Brust, vordere Schulter, Trizeps' },
  cablefly: { view: 'front', ua: [96, 30], fa: [98, 38], hl: ['chest'],
    back: [ground, { k: 'line', a: [22, 30], b: [22, 186], w: 6 }, { k: 'line', a: [178, 30], b: [178, 186], w: 6 }],
    front: [{ k: 'cable', from: [26, 40], hands: ['WL'] }, { k: 'cable', from: [174, 40], hands: ['WR'] }, { k: 'grip', hands: ['WL', 'WR'] }],
    cue: ['Zwischen den Kabelzügen, leichte Schrittstellung', 'Arme leicht gebeugt in einem Bogen vor dem Körper zusammenführen', 'Langsam öffnen bis zur Dehnung in der Brust'], muscles: 'Brust' },
  chestpress: { view: 'side', hip: [84, 140], t: -6, a: [-14, 88], f: [84, 88], th: 88, sh: 6, th2: 88, sh2: 6, hl: ['chest', 'triceps'],
    back: [ground, seat(84, 140), { k: 'line', a: [72, 90], b: [72, 146], w: 8 }, { k: 'line', a: [84, 147], b: [84, 186], w: 5 }], front: [{ k: 'grip' }],
    cue: ['Griffe auf Brusthöhe einstellen, Rücken am Polster', 'Nach vorn drücken, Ellbogen nicht ganz durchstrecken', 'Kontrolliert zurück, bis die Brust gedehnt ist'], muscles: 'Brust, vordere Schulter, Trizeps' },
  legext: { view: 'side', hip: [88, 138], t: -10, a: 14, f: 70, th: 90, sh: [-4, 84], th2: 90, sh2: [-4, 84], hl: ['quads'],
    back: [ground, seat(88, 138, 42), { k: 'line', a: [74, 88], b: [74, 144], w: 8 }, { k: 'line', a: [88, 146], b: [88, 186], w: 5 }],
    mid: [{ k: 'pad', a: 'K', b: 'A', at: .88, side: -1 }],
    cue: ['Kniegelenk auf Höhe der Drehachse, Polster über dem Sprunggelenk', 'Beine vollständig strecken und oben kurz anspannen', 'Langsam absenken, Gewicht nicht aufsetzen'], muscles: 'Quadrizeps (Oberschenkelvorderseite)' },
  legcurl: { view: 'side', hip: [88, 138], t: -10, a: 14, f: 70, th: 90, sh: [84, -8], th2: 90, sh2: [84, -8], hl: ['hams'],
    back: [ground, seat(88, 138, 42), { k: 'line', a: [74, 88], b: [74, 144], w: 8 }, { k: 'line', a: [88, 146], b: [88, 186], w: 5 }],
    mid: [{ k: 'pad', a: 'K', b: 'A', at: .88, side: 1 }],
    cue: ['Knie auf Höhe der Drehachse, Polster hinter den Fersen', 'Fersen kraftvoll Richtung Gesäß ziehen', 'Langsam zurück in die Streckung'], muscles: 'Beinbeuger (Oberschenkelrückseite)' },
  abductor: { view: 'front', hip: [100, 130], seated: true, ua: 20, fa: 10, th: [6, 40], sh: [0, 14], hl: ['abductors', 'glutes'],
    back: [ground, seat(100, 134, 64), { k: 'poly', pts: [[80, 66], [120, 66], [120, 136], [80, 136]], c: '#1d222d' }],
    cue: ['Aufrecht sitzen, Polster an der Außenseite der Knie', 'Beine kontrolliert nach außen drücken', 'Langsam zurück, Gewicht nicht aufsetzen'], muscles: 'Abduktoren, Gesäßmuskel (seitlich)' },
  adductor: { view: 'front', hip: [100, 130], seated: true, ua: 20, fa: 10, th: [40, 6], sh: [14, 0], hl: ['adductors'],
    back: [ground, seat(100, 134, 64), { k: 'poly', pts: [[80, 66], [120, 66], [120, 136], [80, 136]], c: '#1d222d' }],
    cue: ['Aufrecht sitzen, Polster an der Innenseite der Knie', 'Beine kontrolliert zusammendrücken', 'Langsam öffnen bis zu einer angenehmen Dehnung'], muscles: 'Adduktoren (Oberschenkelinnenseite)' },
  squat: { view: 'side', hip: [[98, 110], [80, 143]], t: [6, 42], ankle: [104, 182], hand: [[92, 54], [104, 92]], elbow: 'minX', hl: ['quads', 'glutes'],
    back: [ground], front: [{ k: 'plate', at: 'S', r: 13 }],
    cue: ['Stange auf dem oberen Rücken, Füße schulterbreit, Zehen leicht nach außen', 'Hüfte nach hinten-unten, Knie folgen den Zehen, Rücken gerade', 'Mindestens bis Parallel, dann kraftvoll über die ganze Sohle hochdrücken'], muscles: 'Quadrizeps, Gesäß, Adduktoren, unterer Rücken' },
  deadlift: { view: 'side', hip: [[80, 134], [100, 110]], t: [50, 2], ankle: [104, 182], a: 0, f: 0, hl: ['back', 'glutes', 'hams'],
    back: [ground], front: [{ k: 'plate', at: 'W', r: 16 }],
    cue: ['Stange über der Fußmitte, schulterbreiter Griff, Rücken neutral', 'Aus den Beinen drücken, Stange nah am Körper führen', 'Oben Hüfte strecken, nicht ins Hohlkreuz – kontrolliert absenken'], muscles: 'Gesäß, Beinbeuger, Rückenstrecker, oberer Rücken' },
  lunge: { view: 'side', hip: [[98, 112], [94, 144]], t: [4, 8], ankle: [128, 182], ankle2: [[70, 182], [60, 180]], knee2: 'maxY', a: 0, f: 0, ft: 90, hl: ['quads', 'glutes'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Großer Schritt nach vorn, Oberkörper aufrecht', 'Hinteres Knie Richtung Boden senken, vorderes Knie über dem Fuß', 'Über die vordere Ferse zurück nach oben drücken'], muscles: 'Quadrizeps, Gesäß' },
  hipthrust: { view: 'side', hip: [[95, 168], [104, 134]], t: [-53, -95], ankle: [130, 182], hand: [[103, 162], [106, 128]], elbow: 'minY', hl: ['glutes'],
    back: [ground, { k: 'line', a: [26, 146], b: [64, 146], w: 9 }, { k: 'line', a: [40, 150], b: [40, 186], w: 5 }], front: [{ k: 'plate', at: 'H', r: 14 }],
    cue: ['Schulterblätter an der Bankkante, Stange gepolstert auf der Hüfte', 'Hüfte hochdrücken, bis Oberkörper und Oberschenkel eine Linie bilden', 'Oben Gesäß fest anspannen, Kinn leicht zur Brust'], muscles: 'Gesäß, Beinbeuger' },
  pullup: { view: 'front', hip: [[100, 128], [100, 98]], handR: [134, 26], th: 8, sh: -18, hl: ['lats'],
    back: [{ k: 'line', a: [40, 26], b: [160, 26], w: 4 }, { k: 'line', a: [44, 26], b: [44, 8], w: 4 }, { k: 'line', a: [156, 26], b: [156, 8], w: 4 }],
    cue: ['Etwas breiter als schulterbreit greifen, aus dem toten Hang starten', 'Schulterblätter nach unten ziehen, Brust zur Stange', 'Kontrolliert ablassen, unten Arme strecken'], muscles: 'Latissimus, Bizeps, oberer Rücken' },
  dips: { view: 'side', hip: [[100, 120], [100, 142]], t: [10, 18], hand: [110, 124], elbow: 'minX', th: 30, sh: -70, th2: 30, sh2: -70, hl: ['chest', 'triceps'],
    back: [{ k: 'line', a: [90, 127], b: [150, 127], w: 6 }, { k: 'line', a: [142, 127], b: [142, 186], w: 5 }, ground],
    cue: ['Arme gestreckt am Barren, Schultern unten', 'Leicht vorgelehnt absenken, bis die Oberarme etwa parallel sind', 'Kraftvoll hochdrücken – Oberkörper vor = mehr Brust, aufrecht = mehr Trizeps'], muscles: 'Brust, Trizeps, vordere Schulter' },
  plank: { view: 'side', hip: [[70, 150], [70, 147]], t: 90, a: 0, f: 90, toe: [6, 182], ft: 0, hl: ['abs'],
    back: [ground],
    cue: ['Unterarme unter den Schultern, Körper bildet eine gerade Linie', 'Bauch und Gesäß fest anspannen, nicht durchhängen', 'Ruhig weiteratmen – Wiederholungen = Sekunden'], muscles: 'Bauch, tiefe Rumpfmuskulatur' },
  pushup: { view: 'side', hip: [[84, 150], [90, 167]], t: [63, 78], hand: [128, 182], elbow: 'minY', toe: [20, 182], ft: 0, hl: ['chest', 'triceps'],
    back: [ground],
    cue: ['Hände etwas breiter als schulterbreit, Körper gerade wie ein Brett', 'Brust kontrolliert Richtung Boden senken, Ellbogen ca. 45°', 'Kraftvoll hochdrücken, Rumpf bleibt fest'], muscles: 'Brust, Trizeps, vordere Schulter' },
  curl: { view: 'side', hip: STAND, t: 3, a: [2, -10], f: [4, 150], th: 4, th2: -4, hl: ['biceps'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Aufrecht, Ellbogen eng am Körper', 'Gewicht ohne Schwung hochcurlen, oben kurz anspannen', 'Langsam bis zur vollen Streckung absenken'], muscles: 'Bizeps, Brachialis' },
  bentrow: { view: 'side', hip: [86, 116], t: 58, ankle: [104, 182], a: [6, -48], f: [6, 22], hl: ['back', 'reardelt'],
    back: [ground], front: [{ k: 'plate', at: 'W', r: 12 }],
    cue: ['Oberkörper ca. 45° vorgebeugt, Rücken gerade, Knie leicht gebeugt', 'Gewicht zum Bauchnabel ziehen, Ellbogen nah am Körper', 'Schulterblätter zusammen, kontrolliert absenken'], muscles: 'Oberer Rücken, Latissimus, hintere Schulter' },
  arnold: { view: 'front', hip: [100, 130], seated: true, ua: [-24, 164], fa: [178, 178], hl: ['delt', 'triceps'],
    back: [ground, { k: 'poly', pts: [[80, 62], [120, 62], [120, 136], [80, 136]], c: '#1d222d' }, seat(100, 134, 56)], front: [{ k: 'db', hands: ['WL', 'WR'] }],
    cue: ['Start: Kurzhanteln vor dem Gesicht, Handflächen zu dir, Ellbogen vorn', 'Beim Hochdrücken die Arme nach außen öffnen und die Hände drehen', 'Oben Handflächen nach vorn – auf demselben Weg zurück'], muscles: 'Vordere & seitliche Schulter, Trizeps' },
  frontraise: { view: 'side', hip: STAND, t: 2, a: [4, 92], f: [6, 94], th: 4, th2: -4, hl: ['delt'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Aufrecht stehen, Gewicht vor den Oberschenkeln', 'Arme fast gestreckt nach vorn bis Schulterhöhe heben', 'Langsam absenken, kein Schwung aus dem Rücken'], muscles: 'Vordere Schulter' },
  facepull: { view: 'side', hip: STAND, t: [3, -3], hand: [[150, 56], [112, 46]], elbow: 'minY', th: 6, th2: -6, hl: ['reardelt', 'back'],
    back: [ground, { k: 'line', a: [184, 20], b: [184, 186], w: 6 }], front: [{ k: 'rope', from: [180, 56] }],
    cue: ['Seil am Kabelzug auf Kopfhöhe, Daumen zeigen nach hinten', 'Seil Richtung Stirn ziehen, Ellbogen hoch und weit nach außen', 'Hinten kurz halten, Schulterblätter zusammen'], muscles: 'Hintere Schulter, oberer Rücken, Rotatorenmanschette' },
  revfly: { view: 'front', ua: [30, 92], fa: [34, 92], hl: ['delt', 'traps'],
    back: [ground, { k: 'poly', pts: [[84, 58], [116, 58], [116, 120], [84, 120]], c: '#1d222d' }], front: [{ k: 'grip', hands: ['WL', 'WR'] }],
    cue: ['Brust ans Polster, Griffe auf Schulterhöhe', 'Arme leicht gebeugt in einem Bogen weit nach hinten-außen führen', 'Schulterblätter zusammen, langsam zurück'], muscles: 'Hintere Schulter, oberer Rücken' },
  uprightrow: { view: 'front', handR: [[123, 116], [119, 60]], elbow: 'minY', hl: ['delt', 'traps'],
    back: [ground], front: [{ k: 'bar', ext: 10 }],
    cue: ['Stange schulterbreit greifen, aufrecht stehen', 'Stange nah am Körper bis unter die Brust ziehen, Ellbogen führen', 'Ellbogen nicht über Schulterhöhe, langsam absenken'], muscles: 'Seitliche Schulter, Trapez' },
  frenchpress: { view: 'side', hip: [104, 140], t: -90, a: 196, f: [196, 284], th: 92, sh: 2, th2: 92, sh2: 2, hl: ['triceps'],
    back: [ground, { k: 'line', a: [36, 149], b: [116, 149], w: 8 }, { k: 'line', a: [52, 153], b: [52, 186], w: 5 }, { k: 'line', a: [104, 153], b: [104, 186], w: 5 }],
    front: [{ k: 'plate', at: 'W', r: 6 }],
    cue: ['Auf der Bank liegen, SZ-Stange mit gestreckten Armen über der Brust', 'Nur die Unterarme beugen – Stange Richtung Stirn senken', 'Oberarme bleiben ruhig, kraftvoll zurück strecken'], muscles: 'Trizeps' },
  kickback: { view: 'side', hip: [86, 116], t: 58, ankle: [104, 182], a: -68, f: [6, -66], hl: ['triceps'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Oberkörper vorgebeugt, Oberarm eng am Körper und parallel zum Boden', 'Unterarm nach hinten strecken, bis der Arm gerade ist', 'Kurz halten, langsam zurück – Oberarm bleibt ruhig'], muscles: 'Trizeps' },
  ohdb: { view: 'side', hip: [100, 113], t: 2, a: 172, f: [345, 182], th: 4, th2: -4, hl: ['triceps'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Kurzhantel mit beiden Händen über dem Kopf, Rumpf fest', 'Unterarme hinter den Kopf absenken, Ellbogen zeigen nach vorn', 'Arme wieder vollständig strecken'], muscles: 'Trizeps (v. a. langer Kopf)' },
  legraise: { view: 'side', hip: [100, 118], t: [0, -10], hand: [104, 16], elbow: 'maxX', th: [2, 90], sh: [2, 90], th2: [2, 90], sh2: [2, 90], ft: [92, 180], hl: ['abs'],
    back: [{ k: 'line', a: [60, 15], b: [150, 15], w: 4 }],
    cue: ['An der Stange hängen, Schultern aktiv nach unten', 'Beine ohne Schwung nach vorn-oben heben, Becken einrollen', 'Langsam absenken, nicht pendeln'], muscles: 'Bauch, Hüftbeuger' },
  hyperext: { view: 'side', hip: [104, 118], t: [140, 40], a: [-110, -10], f: [10, 110], toe: [52, 182], ft: -70, hl: ['back', 'glutes'],
    back: [ground, { k: 'line', a: [113, 113], b: [104, 130], w: 8 }, { k: 'line', a: [102, 128], b: [86, 186], w: 5 }, { k: 'line', a: [70, 160], b: [56, 178], w: 6 }],
    cue: ['Hüfte knapp über dem Polster, Füße fest eingehakt', 'Oberkörper mit geradem Rücken nach unten senken', 'Bis Oberkörper und Beine eine Linie bilden hochkommen – nicht überstrecken'], muscles: 'Unterer Rücken, Gesäß, Beinbeuger' },
  russiantwist: { view: 'front', hip: [100, 140], seated: true, handBoth: [[66, 118], [134, 118]], hl: ['obliques'],
    back: [ground], front: [{ k: 'plate', at: 'WR', r: 8 }],
    cue: ['Sitzen, Oberkörper leicht zurückgelehnt, Füße angehoben', 'Hände zusammen und den Oberkörper abwechselnd nach links und rechts drehen', 'Rücken gerade, die Bewegung kommt aus der Taille'], muscles: 'Seitliche Bauchmuskeln, Bauch' },
  calfstand: { view: 'side', hip: [[100, 110], [100, 103]], t: 0, a: 0, f: 0, th: 0, sh: 0, th2: 0, sh2: 0, ft: [86, 52], hl: ['calves'],
    back: [ground], front: [{ k: 'db' }],
    cue: ['Fußballen auf einer Erhöhung, Fersen frei', 'So hoch wie möglich auf die Zehenspitzen drücken', 'Langsam tief absenken bis zur Dehnung'], muscles: 'Waden' },
  calfseat: { view: 'side', hip: [84, 140], t: 0, a: 20, f: 70, ankle: [[122, 178], [122, 171]], knee: 'minY', ft: [86, 50], hl: ['calves'],
    back: [ground, seat(84, 140), { k: 'line', a: [84, 147], b: [84, 186], w: 5 }],
    front: [{ k: 'pad', a: 'H', b: 'K', at: .85, side: -1 }],
    cue: ['Polster auf den Oberschenkeln knapp über den Knien', 'Fersen so weit wie möglich anheben', 'Langsam absenken bis zur Dehnung'], muscles: 'Waden (v. a. Schollenmuskel)' },
  benchpress: { view: 'side', hip: [104, 140], t: -90, a: [-84, 180], f: [178, 180], th: 92, sh: 2, th2: 92, sh2: 2, hl: ['chest', 'triceps'],
    back: [ground, { k: 'line', a: [36, 149], b: [116, 149], w: 8 }, { k: 'line', a: [52, 153], b: [52, 186], w: 5 }, { k: 'line', a: [104, 153], b: [104, 186], w: 5 }],
    front: [{ k: 'db' }],
    cue: ['Flach auf die Bank, Augen unter der Stange, Füße fest am Boden', 'Schulterblätter zusammen, Stange kontrolliert zur unteren Brust senken', 'Explosiv nach oben drücken, Ellbogen etwa 45° vom Körper'], muscles: 'Brust, vordere Schulter, Trizeps' },
  crunches: { view: 'side', hip: [104, 178], t: [-82, -42], a: [112, 72], f: [232, 192], th: 148, sh: 22, th2: 148, sh2: 22, hl: ['abs'],
    back: [ground, { k: 'line', a: [20, 186], b: [180, 186], w: 6, c: '#1d222d' }],
    cue: ['Auf den Rücken legen, Beine angewinkelt, Füße am Boden', 'Oberkörper einrollen, bis die Schulterblätter abheben', 'Oben kurz anspannen, langsam zurück – Nacken locker lassen'], muscles: 'Gerader Bauchmuskel' },
  legpress: { view: 'side', hip: [70, 150], t: -62, a: 60, f: 100, th: [176, 136], sh: [96, 134], hl: ['quads', 'glutes'],
    back: [ground, { k: 'line', a: [76, 156], b: [30, 128], w: 8 }, { k: 'line', a: [62, 160], b: [62, 186], w: 5 }],
    front: [{ k: 'sled', dir: 135 }],
    cue: ['Füße schulterbreit mittig auf der Platte, Rücken flach am Polster', 'Platte wegdrücken, Knie nicht ganz durchstrecken', 'Kontrolliert absenken, Knie zeigen in Fußrichtung'], muscles: 'Quadrizeps, Gesäß, Adduktoren' },
  calfpress: { view: 'side', hip: [70, 150], t: -62, a: 60, f: 100, th: 136, sh: 134, ft: [214, 252], hl: ['calves'],
    back: [ground, { k: 'line', a: [76, 156], b: [30, 128], w: 8 }, { k: 'line', a: [62, 160], b: [62, 186], w: 5 }],
    front: [{ k: 'sled', dir: 135 }],
    cue: ['Fußballen auf der unteren Kante der Platte, Beine fast gestreckt', 'Platte nur mit den Fußgelenken wegdrücken', 'Langsam tief in die Dehnung der Waden'], muscles: 'Waden' },
};
// Zuordnung Übungsname → Animation (auch für eigene Übungen mit ähnlichem Namen)
const MAP = [
  [/arnold/i, 'arnold'], [/frontheben|front raise/i, 'frontraise'], [/face pull/i, 'facepull'], [/reverse (butterfly|fly)/i, 'revfly'],
  [/aufrechtes rudern|upright/i, 'uprightrow'], [/french press|skull/i, 'frenchpress'], [/kickback/i, 'kickback'],
  [/(trizeps|triceps).*(kurzhantel)|überkopf.*kurzhantel/i, 'ohdb'], [/beinheben|leg raise/i, 'legraise'], [/hyperext/i, 'hyperext'],
  [/russian twist/i, 'russiantwist'], [/wadenheben stehend|standing calf/i, 'calfstand'], [/wadenheben sitzend|seated calf/i, 'calfseat'],
  [/hammercurls? \(kurzhantel\)|kurzhantel.*hammer/i, 'curl'],
  [/crunch|bauchmaschine/i, 'crunches'], [/plank|unterarmstütz|seitstütz/i, 'plank'], [/liegestütz|push-?up/i, 'pushup'],
  [/klimmz|chin-?up|pull-?up/i, 'pullup'], [/dips/i, 'dips'], [/hip thrust|glute bridge/i, 'hipthrust'],
  [/kreuzheben|deadlift/i, 'deadlift'], [/ausfall|split squat|step-?up|lunge/i, 'lunge'], [/kniebeuge|squat/i, 'squat'],
  [/kabelrudern|seated.*row|rudern.*maschine/i, 'widerow'], [/rudern|row/i, 'bentrow'],
  [/schrägbank|incline/i, 'inclinepress'], [/bankdr|bench press|negativbank/i, 'benchpress'],
  [/bayes/i, 'bayesian'], [/preacher|scott/i, 'preacher'], [/hammer/i, 'hammercable'], [/(überkopf|overhead).*(trizeps|triceps)|(trizeps|triceps).*(überkopf|overhead)/i, 'tricepsoverhead'],
  [/trizeps|triceps|pushdown/i, 'pushdown'], [/seitheben.*kabel|lateral.*cable|cable.*lateral/i, 'lateralcable'], [/seitheben|lateral raise/i, 'lateraldb'],
  [/schulterdr|shoulder press|military/i, 'shoulderpress'], [/rudern|row/i, 'widerow'], [/pullover/i, 'pullover'], [/shrug/i, 'shrugs'], [/pulldown|latzug|lat cable/i, 'pulldown'],
  [/incline|schrägbank/i, 'inclinepress'], [/fly|butterfly|flys/i, 'cablefly'], [/brustpresse|chest press/i, 'chestpress'], [/beinstrecker|leg ext/i, 'legext'],
  [/beinbeuger|leg curl/i, 'legcurl'], [/abdukt/i, 'abductor'], [/addukt|adukt/i, 'adductor'], [/calf|wade/i, 'calfpress'], [/beinpresse|leg press/i, 'legpress'],
  [/beinbeuger|leg curl/i, 'legcurl'], [/kabelcurl/i, 'hammercable'], [/curl/i, 'curl'],
];
export function animFor(ex) {
  if (!ex) return null;
  if (ex.anim && ANIM[ex.anim]) return ex.anim;
  for (const [rx, k] of MAP) if (rx.test(ex.name)) return k;
  return null;
}
const DEFS = `<defs>
  <linearGradient id="aMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9aa4b6"/><stop offset=".45" stop-color="#5b6578"/><stop offset="1" stop-color="#2c3340"/></linearGradient>
  <radialGradient id="aHead" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="${BODY}"/><stop offset="1" stop-color="#9ea8ba"/></radialGradient>
  <radialGradient id="aSpot" cx="50%" cy="42%" r="50%"><stop offset="0" stop-color="#2c3650" stop-opacity=".7"/><stop offset=".6" stop-color="#2c3650" stop-opacity=".25"/><stop offset="1" stop-color="#2c3650" stop-opacity="0"/></radialGradient>
  <radialGradient id="aShadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
  <filter id="aGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4.2"/></filter>
</defs>`;
const RE_LINE = /<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)" stroke="([^"]+)" stroke-width="([\d.]+)" stroke-linecap="round" ([^>]*)\/>/g;
const RE_MUS = /<(line|circle|polygon|ellipse|rect|path)\b[^>]*#ff4d5e[^>]*\/>/g;
/** Gliedmaßen als Röhren mit Kontur und Glanzlicht, Muskeln mit leuchtendem Kern */
function stylize(s, p, big) {
  const glow = big ? (s.match(RE_MUS) || []).join('') : '';
  const heat = `rgb(255,${Math.round(92 - 40 * p)},${Math.round(104 - 14 * p)})`;
  s = s.replace(RE_LINE, (m, x1, y1, x2, y2, c, w, extra) => {
    w = +w;
    const L = (cc, ww, ex = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${cc}" stroke-width="${ww.toFixed(1)}" stroke-linecap="round" ${ex}/>`;
    if (c === BODY || c === BODY2) {
      const o = (w * .17).toFixed(1), hi = c === BODY ? '#ffffff' : '#b7c0cf';
      return L(RIM, w + 2.4) + L(c, w) + `<line x1="${(x1 - o).toFixed(1)}" y1="${(y1 - o).toFixed(1)}" x2="${(x2 - o).toFixed(1)}" y2="${(y2 - o).toFixed(1)}" stroke="${hi}" stroke-width="${(w * .3).toFixed(1)}" stroke-linecap="round" opacity="${c === BODY ? .45 : .25}"/>`;
    }
    if (c === MUSCLE) return L(heat, w) + L('#ffb3bd', w * .3, 'opacity=".55"');
    if (c === EQ || c === EQ2) return L(RIM, w + 2, extra) + L(c, w, extra) + (w >= 3 ? L('rgba(255,255,255,.22)', w * .3, extra) : '');
    return m;
  });
  s = s.replace(/fill="#ff4d5e"/g, `fill="${heat}"`);
  // Kopf & Hände
  s = s.replace(new RegExp(`<circle cx="([\\d.-]+)" cy="([\\d.-]+)" r="([\\d.]+)" fill="${BODY}"/>`, 'g'), (m, cx, cy, r) =>
    `<circle cx="${cx}" cy="${cy}" r="${(+r + 1.2).toFixed(1)}" fill="${RIM}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#aHead)"/>`);
  // Flächen (Rumpf vorne, Geräte)
  s = s.replace(new RegExp(`<polygon points="([^"]+)" fill="${BODY}" stroke="${BODY}"`, 'g'), (m, pts) => `<polygon points="${pts}" fill="none" stroke="${RIM}" stroke-width="9" stroke-linejoin="round"/><polygon points="${pts}" fill="${BODY}" stroke="${BODY}"`);
  if (glow) s += `<g filter="url(#aGlow)" opacity="${(.45 + .55 * p).toFixed(2)}" style="mix-blend-mode:screen">${glow.replace(/#ff4d5e/g, '#ff2d55')}</g>`;
  return s;
}
export function frame(key, p, big = false, uid = 'a') {
  const d = ANIM[key]; if (!d) return '';
  GU = uid; GN = 0; GDEF = '';
  const raw = d.view === 'front' ? front(d, p) : side(d, p);
  const hx = d.view === 'front' ? (d.hip ? vp(d.hip, p)[0] : 100) : vp(d.hip, p)[0];
  const stage = `<ellipse cx="100" cy="96" rx="125" ry="118" fill="url(#aSpot)"/><ellipse cx="${f1(hx)}" cy="187" rx="38" ry="5" fill="url(#aShadow)"/>`;
  return DEFS + `<defs>${GDEF}</defs>` + stage + stylize(raw, p, big);
}
/** SVG-Platzhalter; der globale Takt zeichnet die Bewegung */
let UIDN = 0;
export const animSvg = (key, size = 64, cls = '') => { if (!key) return ''; const uid = 'a' + (++UIDN).toString(36); return `<svg class="anim ${cls}" data-anim="${key}" data-uid="${uid}"${size >= 120 ? ' data-big="1"' : ''} width="${size}" height="${size}" viewBox="20 8 160 182" aria-hidden="true">${frame(key, 0, size >= 120, uid)}</svg>`; };

// Globaler Animationstakt (~30 fps), Bewegung mit sanftem Ein- und Auslaufen und kurzer Pause an den Endpunkten
let last = 0;
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(ts) {
  requestAnimationFrame(loop);
  if (ts - last < 33) return; last = ts;
  const els = document.querySelectorAll('svg[data-anim]'); if (!els.length) return;
  const T = 2600, x = (ts % T) / T;
  const tri = x < .5 ? x * 2 : 2 - x * 2;                 // 0 → 1 → 0
  const hold = Math.min(1, Math.max(0, (tri - .08) / .84));  // kurze Pausen an Start/Ende
  const p = reduce ? .5 : hold * hold * (3 - 2 * hold);
  const vh = window.innerHeight;
  els.forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || !r.width) return;   // nur sichtbare Animationen zeichnen
    el.innerHTML = frame(el.dataset.anim, p, !!el.dataset.big, el.dataset.uid || 'a');
  });
}
requestAnimationFrame(loop);
