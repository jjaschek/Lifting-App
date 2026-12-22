// Bewegungen der Cardio-Sportarten für js/anim.js (nur eigene Zeichnungen, keine fremden Bilder).
// Jede Bewegung ist zyklisch: p läuft 0 → 1 und beginnt nahtlos von vorn; cycle = Wiederholungen je Takt (2,6 s).
const R = Math.PI / 180, TAU = 2 * Math.PI, { sin, cos, max, min, PI } = Math;
const EQ = '#566074', EQ2 = '#a6afc0', DK = '#262c39', DK2 = '#1d222d', RIM = '#0a0d13', GR = '#262c39', FLOOR = 186;
const f1 = n => n.toFixed(1), dn = a => [sin(a * R), cos(a * R)], add = (P, d, l = 1) => [P[0] + d[0] * l, P[1] + d[1] * l];
const ln = (A, B, w = 4, c = EQ, extra = '') => `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const dot = (P, r, c, x = '') => `<circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="${r}" fill="${c}" ${x}/>`;
const ring = (P, r, w, c) => `<circle cx="${f1(P[0])}" cy="${f1(P[1])}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const poly = (pts, c, x = '') => `<polygon points="${pts.map(q => f1(q[0]) + ',' + f1(q[1])).join(' ')}" fill="${c}" ${x}/>`;
const path = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const fn = draw => ({ k: 'fn', draw });
const lerp = (a, b, t) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t;
/** Stützstellen [p, Wert] weich verbinden (Zahl oder Punkt) */
const kf = (...k) => p => { let i = 1; while (i < k.length - 1 && p > k[i][0]) i++; const [a, A] = k[i - 1], [b, B] = k[i], t = max(0, min(1, (p - a) / (b - a))); return lerp(A, B, t * t * (3 - 2 * t)); };
const pulse = (p, a, b) => sin(PI * max(0, min(1, (p - a) / (b - a)))) ** 2;
/** Punkt auf einer Wurfbahn von A nach B mit Scheitelhöhe h */
const arc = (A, B, h, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 4 * h * t * (1 - t)];
const floor = fn(() => ln([22, FLOOR], [178, FLOOR], 2, GR));
/** Boden, der unter der Figur nach hinten läuft */
const road = (n = 1, slope = 0) => fn(p => { let s = ln([-140, FLOOR + 240 * slope], [340, FLOOR - 240 * slope], 2, '#343c4d'); const D = 30, o = (p * D * n) % D; for (let x = 325 - o; x > -130; x -= D) s += ln([x, FLOOR + 5 - (x - 100) * slope], [x - 11, FLOOR + 5 - (x - 111) * slope], 1.6, 'rgba(166,175,192,.4)'); return s; });

// ---------- Gehen und Laufen ----------
const gait = (mid, amp, base, lift) => { const th = o => p => mid + amp * sin(TAU * p + o), sh = o => p => th(o)(p) - (base + lift * max(0, cos(TAU * p + o + .6)) ** 1.5); return { th: th(0), sh: sh(0), th2: th(PI), sh2: sh(PI) }; };
/** Hüfthöhe so, dass der tiefere Fuß den (ggf. ansteigenden) Boden berührt */
const onGround = (x, g, slope = 0) => p => [x, min(...[[g.th, g.sh], [g.th2, g.sh2]].map(([a, b]) => { const A = a(p), B = b(p); return FLOOR - 4 - 36 * (cos(A * R) + cos(B * R)) - (x + 36 * (sin(A * R) + sin(B * R)) - 100) * slope; }))];
const swing = (amp, bend) => ({ a: p => -amp * sin(TAU * p), f: p => bend - amp * sin(TAU * p), a2: p => amp * sin(TAU * p), f2: p => bend + amp * sin(TAU * p) });
const RUN = gait(12, 32, 16, 76), WALK = gait(3, 21, 5, 42), HIKE = gait(14, 22, 14, 44);
const hills = fn(() => poly([[-140, 230], [-140, 140], [-92, 96], [-50, 138], [-18, 112], [8, 142], [42, 92], [70, 122], [112, 66], [156, 118], [200, 84], [246, 128], [290, 76], [340, 120], [340, 230]], '#141922') + poly([[100, 81], [112, 66], [123, 79], [115, 77], [110, 82]], '#343c4d'));
const HS = .14;

// ---------- Fahrräder ----------
const crank = (B, r, o = 0) => p => [B[0] + r * cos(TAU * p + o), B[1] + r * sin(TAU * p + o) - 4];
const wheel = (C, r, p, n = 8) => { let s = ring(C, r, 3.4, EQ) + ring(C, r - 2.6, .8, EQ2); for (let i = 0; i < n; i++) { const a = (i + 2 * p) * TAU / n; s += `<line x1="${f1(C[0])}" y1="${f1(C[1])}" x2="${f1(C[0] + (r - 3) * cos(a))}" y2="${f1(C[1] + (r - 3) * sin(a))}" stroke="rgba(166,175,192,.45)" stroke-width=".8"/>`; } return s + dot(C, 2.6, EQ2); };
const pedal = (B, r, p, o, c) => { const P = [B[0] + r * cos(TAU * p + o), B[1] + r * sin(TAU * p + o)]; return ln(B, P, 3, c) + ln([P[0] - 4, P[1]], [P[0] + 7, P[1]], 3, c); };
const BB = [96, 157], RC = 12;
const bicycle = (sad, bar, col) => fn(p => { const rw = [60, 161], fw = [150, 161], hd = [136, 112];
  return pedal(BB, RC, p, PI, '#343c4d') + wheel(rw, 25, p) + wheel(fw, 25, p) + ln(BB, rw, 3.4, col) + ln(rw, [82, 116], 2.6, col) + ln(BB, [80, 110], 3.6, col) + ln([82, 116], hd, 3.8, col) + ln(BB, [138, 120], 4, col) + ln(hd, fw, 3.6, col) + ln(hd, [bar[0] - 3, bar[1] + 3], 3.4, EQ) + ln([80, 110], [sad[0] + 1, sad[1] + 11], 3, EQ) + ln([sad[0] - 10, sad[1] + 10], [sad[0] + 9, sad[1] + 11], 5, EQ) + ring(BB, 7, 2.2, EQ2); });
const crankFront = fn(p => pedal(BB, RC, p, 0, EQ2));
const legs = { ankle: crank(BB, RC), ankle2: crank(BB, RC, PI) };
const indoor = (sad, bar, fly) => fn(p => pedal(BB, RC, p, PI, '#343c4d') + ln([48, 184], [160, 184], 5, EQ) + ln([62, 184], [96, 157], 5, EQ) + ln([146, 184], [138, 128], 5, EQ) + wheel([138, 154], fly, p, 6) + dot([138, 154], fly - 6, 'rgba(86,96,116,.35)') + ln(BB, [138, 154], 4, EQ) + ln(BB, [sad[0] + 1, sad[1] + 11], 5, EQ) + ln([sad[0] - 10, sad[1] + 10], [sad[0] + 9, sad[1] + 11], 5.5, EQ) + ln([138, 128], [bar[0] - 2, bar[1] + 3], 5, EQ));
const BUMP = x => 3 * sin(x / 60 * TAU) + 2 * sin(x / 30 * TAU);

// ---------- Weitere Geräte ----------
const STEP = [26, 18], LAND = [112, 146];
const stairFoot = o => p => { const q = (p + o) % 1, up = .62, E = [LAND[0] - 2 * STEP[0] * up, LAND[1] + 2 * STEP[1] * up]; if (q < up) return [LAND[0] - 2 * STEP[0] * q, LAND[1] + 2 * STEP[1] * q]; const t = (q - up) / (1 - up), e = t * t * (3 - 2 * t); return [E[0] + (LAND[0] - E[0]) * e, E[1] + (LAND[1] - E[1]) * e - 13 * sin(PI * t)]; };
const oval = o => p => [90 + 20 * cos(TAU * p + o), 165 + 8 * sin(TAU * p + o)];
const lever = o => p => [122 + 11 * cos(TAU * p + o), 86 + 2 * sin(TAU * p + o)];
const VC = 44, climbY = (y0, o) => p => { const q = (p + o) % 1, st = .74; if (q < st) return y0 + VC * q; const t = (q - st) / (1 - st); return y0 + VC * st * (1 - t * t * (3 - 2 * t)); };
const climbP = (x, y0, o) => p => [x - 9 * pulse((p + o) % 1, .74, 1), climbY(y0, o)(p)];
const racket = (dir, len, c) => fn((p, J) => { const d = dn(dir(p)), W = J.W, N = add(W, d, len), C = add(N, d, 11), a = f1(90 - dir(p)); let g = ''; for (let i = -2; i <= 2; i++) g += `<path d="M${f1(C[0] - 9)},${f1(C[1] + i * 3)}h18M${f1(C[0] + i * 4)},${f1(C[1] - 7)}v14" stroke="rgba(220,228,240,.4)" stroke-width=".6"/>`; return ln(add(W, d, -4), N, 2.6, c) + `<g transform="rotate(${a} ${f1(C[0])} ${f1(C[1])})">${g}<ellipse cx="${f1(C[0])}" cy="${f1(C[1])}" rx="12" ry="8.6" fill="rgba(166,175,192,.08)" stroke="${c}" stroke-width="2.2"/></g>`; });
const net = (x, top) => fn(() => { let s = ln([x, FLOOR], [x, top], 4, EQ); for (let y = top + 6; y < top + 44; y += 7) s += ln([x + 1, y], [x + 40, y], .7, 'rgba(166,175,192,.4)'); for (let k = 7; k < 42; k += 7) s += ln([x + k, top + 2], [x + k, top + 42], .7, 'rgba(166,175,192,.4)'); return s + ln([x, top], [x + 42, top], 3, '#dbe2ee'); });
const football = (P, a) => `<g transform="translate(${f1(P[0])} ${f1(P[1])}) rotate(${f1(a)})"><circle r="8" fill="#e6ebf3" stroke="${RIM}" stroke-width="1"/><polygon points="0,-3.4 3.2,-1 2,2.8 -2,2.8 -3.2,-1" fill="#2b313d"/><path d="M0,-3.4V-8M3.2,-1L7.6,-2.4M2,2.8L4.7,6.4M-2,2.8L-4.7,6.4M-3.2,-1L-7.6,-2.4" stroke="#2b313d" stroke-width="1.1"/></g>`;
const bball = (P, a) => `<g transform="translate(${f1(P[0])} ${f1(P[1])}) rotate(${f1(a)})"><circle r="10" fill="#f08a3c" stroke="${RIM}" stroke-width="1"/><path d="M-10,0H10M0,-10V10M-7,-7Q-1,0 -7,7M7,-7Q1,0 7,7" fill="none" stroke="#5a2c0c" stroke-width="1.1"/></g>`;
const vball = (P, a) => `<g transform="translate(${f1(P[0])} ${f1(P[1])}) rotate(${f1(a)})"><circle r="10" fill="#f4d95b" stroke="${RIM}" stroke-width="1"/><path d="M-9.5,-3Q0,-7 9.5,-3M-9.8,2Q-2,-1 2,9.8M9.8,2Q4,-2 2,-9.8" fill="none" stroke="#2f5fa8" stroke-width="1.5"/></g>`;
const kettle = fn((p, J) => { const a = f1(90 - 0), d = add(J.W, [J.W[0] - J.E[0], J.W[1] - J.E[1]], .5), an = Math.atan2(J.W[1] - J.E[1], J.W[0] - J.E[0]) / R - 90; return `<g transform="translate(${f1(J.W[0])} ${f1(J.W[1])}) rotate(${f1(an)})">` + path('M-6,12Q-8,0 0,0Q8,0 6,12', EQ2, 3) + `<circle cy="17" r="10.5" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.3"/><circle cy="17" r="4.4" fill="#f472b6"/></g>`; });
const bag = sway => ({ k: 'bag', at: [156], sway });
const wob = (p, t0, A, w) => { const q = (p - t0 + 1) % 1; return A * Math.exp(-q * 8) * sin(q * w); };
const JAB = p => pulse(p, .04, .3), CROSS = p => pulse(p, .3, .62), LEGS4 = ['quads', 'hams', 'calves', 'glutes'];
const SQ = p => 1 - cos(TAU * p);   // 0 → 2 → 0
// Würfe und Bälle
const bbHand = kf([0, [118, 92]], [.2, [112, 84]], [.42, [112, 10]], [.55, [122, 14]], [.75, [118, 84]], [1, [118, 92]]);
const bbBall = p => { const H = bbHand(p); if (p <= .42) return add(H, [7, -8]); const rel = add(bbHand(.42), [7, -8]), hoop = [196, 12]; if (p < .7) return arc(rel, hoop, 34, (p - .42) / .28); if (p < .82) return [196, 12 + 162 * ((p - .7) / .12) ** 2]; return arc([196, 174], add(bbHand(0), [7, -8]), 12, (p - .82) / .18); };
const tnA = kf([0, -40], [.22, -78], [.45, 72], [.62, 128], [.8, 60], [1, -40]), tnF = kf([0, 0], [.22, -66], [.45, 80], [.62, 196], [.8, 110], [1, 0]);
const tnBall = p => p < .45 ? arc([232, 96], [172, 70], 6, p / .45) : arc([172, 70], [236, 60], 5, min(1, (p - .45) / .22));
const bdA = kf([0, 62], [.3, 196], [.5, 162], [.68, 48], [1, 62]), bdF = kf([0, 128], [.3, 262], [.5, 166], [.68, 24], [1, 128]), bdR = kf([0, 140], [.3, 300], [.5, 160], [.68, 10], [1, 140]);
const bdS = p => p < .5 ? arc([226, 30], [124, -22], 22, p / .5) : lerp([124, -22], [240, 92], min(1, (p - .5) / .2));
const shuttle = fn(p => { if (p > .72) return ''; const P = bdS(p), Q = bdS(p + .01), a = Math.atan2(Q[1] - P[1], Q[0] - P[0]) / R; return `<g transform="translate(${f1(P[0])} ${f1(P[1])}) rotate(${f1(a)})"><polygon points="0,-2.4 -13,-7 -13,7 0,2.4" fill="rgba(235,240,248,.85)"/><path d="M-1,0H-13M-1,-1L-13,-3.6M-1,1L-13,3.6" stroke="#7f8a9e" stroke-width=".7"/><circle r="3.4" fill="#f4f7fb"/></g>`; });
const vbHand = kf([0, [106, 20]], [.14, [112, 9]], [.35, [110, 34]], [.7, [106, 34]], [1, [106, 20]]);
const vbBall = p => p < .14 ? add(vbHand(p), [8, -11]) : arc(add(vbHand(.14), [8, -11]), add(vbHand(0), [8, -11]), 34, (p - .14) / .86);
const scKick = kf([0, 4], [.2, -48], [.42, 48], [.55, 66], [.78, 4], [1, 4]), scShin = kf([0, 0], [.2, -118], [.42, 38], [.55, 62], [.78, -8], [1, 0]);
const scBall = p => p < .4 ? [132, 178] : p < .62 ? lerp([132, 178], [218, 116], (p - .4) / .22) : p < .72 ? [230, 178] : lerp([230, 178], [132, 178], 1 - (1 - (p - .72) / .28) ** 2);
// Burpee: Stand → Hocke → Stütz → Hocke → Strecksprung
const buHip = kf([0, [84, 110]], [.14, [78, 154]], [.3, [74, 148]], [.46, [74, 148]], [.6, [78, 154]], [.76, [84, 88]], [.9, [84, 118]], [1, [84, 110]]);
const buT = kf([0, 2], [.14, 62], [.3, 72], [.46, 72], [.6, 62], [.76, -2], [.9, 14], [1, 2]);
const buHand = kf([0, [94, 110]], [.14, [126, 181]], [.6, [126, 181]], [.68, [134, 84]], [.76, [98, -10]], [.9, [128, 86]], [1, [94, 110]]);
const buFoot = kf([0, [86, 182]], [.14, [86, 182]], [.3, [8, 177]], [.46, [8, 177]], [.6, [86, 182]], [.66, [86, 180]], [.76, [84, 159]], [.86, [86, 182]], [1, [86, 182]]);
const buToe = kf([0, 90], [.14, 90], [.3, 28], [.46, 28], [.6, 90], [.76, 40], [.86, 90], [1, 90]);
const yoHip = kf([0, [86, 125]], [.2, [86, 125]], [.38, [86, 125]], [.52, [86, 125]], [.68, [105, 145]], [.84, [105, 145]], [1, [86, 125]]);
const yoT = kf([0, 126], [.52, 126], [.68, 77], [.84, 77], [1, 126]);
const mat = fn(() => ln([16, 187], [184, 187], 5, '#4c3a78'));
const roQ = kf([0, 0], [.42, 1], [.52, 1], [1, 0]);   // 0 = Auslage, 1 = Endzug
const roHand = kf([0, [160, 112]], [.26, [118, 114]], [.42, [76, 120]], [.52, [76, 120]], [.68, [112, 115]], [1, [160, 112]]);
const crawl = o => p => 90 - 360 * p + o, WATER = 109;
const ropeMid = p => -cos(TAU * p);   // -1 über dem Kopf, +1 unter den Füßen
const ropeLine = (p, J) => { const m = ropeMid(p), L = J.WL, Q = J.WR, cy = (L[1] + Q[1]) / 2 + m * (m > 0 ? 112 : 122); return path(`M${f1(L[0])},${f1(L[1])}C${f1(L[0] - 26)},${f1(cy)} ${f1(Q[0] + 26)},${f1(cy)} ${f1(Q[0])},${f1(Q[1])}`, '#f472b6', 2.4); };
const hop = p => { const x = pulse(p, .24, .78); return 9 * x; };

const side = (o, hl = LEGS4) => ({ view: 'side', cardio: 1, hl, ...o });
export const CARDIO_FIGS = {
  run: side({ wide: 1, cycle: 4, ...RUN, ...swing(38, 84), t: 10, hip: p => [92, 105 + 2.6 * cos(2 * TAU * p)], back: [road(3)] }),
  walk: side({ wide: 1, cycle: 2, ...WALK, ...swing(24, 18), t: 3, hip: onGround(98, WALK), back: [road(2)] }),
  hike: side({ wide: 1, cycle: 2, ...HIKE, a: p => 34 - 16 * sin(TAU * p), f: p => 84 - 16 * sin(TAU * p), a2: p => 34 + 16 * sin(TAU * p), f2: p => 84 + 16 * sin(TAU * p), t: 13, hip: onGround(92, HIKE, HS),
    back: [hills, road(2, HS), fn((p, J) => { const o = a => { const G = [a[0] + 5, 0]; G[1] = FLOOR - (G[0] - 100) * HS; return ln([a[0] - 1, a[1] - 5], G, 2, '#7f8a9e'); }; const u = [J.S[0] - J.H[0], J.S[1] - J.H[1]].map(x => x / 50), b = [u[1], -u[0]], P = (k, w) => add(add(J.H, u, k), b, w); return o(J.W2) + poly([P(8, 6), P(12, 25), P(40, 26), P(52, 17), P(50, 6)], '#b4532a', `stroke="${RIM}" stroke-width="1.4" stroke-linejoin="round"`) + poly([P(14, 19), P(16, 27), P(30, 28), P(30, 19)], '#8f3f1f') + ln(P(54, 6), P(54, 22), 7, '#3f7d6b'); })],
    front: [fn((p, J) => ln([J.W[0] - 1, J.W[1] - 6], [J.W[0] + 6, FLOOR - (J.W[0] + 6 - 100) * HS], 2.2, EQ2))] }),
  bike: side({ wide: 1, cycle: 2, hip: [74, 96], t: 42, hand: [140, 98], hand2: [141, 98], elbow: 'maxY', elbow2: 'maxY', ...legs, back: [road(3), bicycle([74, 96], [140, 98], '#22a6c4')], mid: [crankFront] }),
  mtb: side({ wide: 1, cycle: 2, rot: -9, sc: [.92, 104, 130], hip: p => [66, 86 + 2 * sin(2 * TAU * p)], t: 52, hand: [138, 96], hand2: [139, 96], elbow: 'maxY', elbow2: 'maxY', ...legs,
    back: [fn(p => { let d = 'M-160,300'; for (let x = -160; x <= 360; x += 5) d += `L${x},${f1(188 + BUMP(x + 60 * p))}`; let s = `<path d="${d}L360,300Z" fill="#1b2029" stroke="#46505f" stroke-width="2"/>`; for (let i = 0; i < 9; i++) { const x = i * 60 - 60 * p - 140; s += dot([x, 196 + BUMP(x + 60 * p)], 3, '#343c4d'); } return s; }), bicycle([74, 104], [138, 96], '#65a30d')], mid: [crankFront] }),
  ergo: side({ cycle: 2, hip: [74, 96], t: 16, hand: [128, 88], hand2: [129, 88], elbow: 'maxY', elbow2: 'maxY', ...legs, back: [floor, indoor([74, 96], [128, 88], 18), fn(() => ln([138, 128], [146, 78], 5, EQ) + poly([[138, 62], [156, 66], [153, 80], [135, 76]], DK) + ln([141, 70], [146, 71], 1.6, '#4ade80') + ln([141, 74], [150, 76], 1.2, '#22d3ee'))], mid: [crankFront] }),
  spin: side({ cycle: 3, hip: p => [84 + 1.5 * sin(TAU * p), 87 + 2 * cos(2 * TAU * p)], t: p => 40 + 3 * sin(2 * TAU * p), hand: [140, 92], hand2: [142, 92], elbow: 'maxY', elbow2: 'maxY', ...legs, back: [floor, indoor([70, 98], [140, 92], 23)], mid: [crankFront] }, [...LEGS4, 'abs']),
  cross: side({ cycle: 2, hip: p => [88, 101 + 1.5 * cos(2 * TAU * p)], t: 4, ankle: oval(0), ankle2: oval(PI), hand: lever(PI), hand2: lever(0), elbow: 'maxY', elbow2: 'maxY',
    back: [floor, fn((p, J) => ln([40, 184], [156, 184], 5, EQ) + wheel([48, 164], 17, p, 6) + ln([140, 184], [134, 62], 5, EQ) + poly([[124, 52], [142, 56], [140, 68], [122, 64]], DK) + dot([132, 60], 1.8, '#4ade80') + ln(J.W2, [136, 142], 3.4, '#46505f') + ln([136, 142], [J.A2[0] + 12, J.A2[1] + 7], 3.4, '#46505f') + ln([J.A2[0] - 9, J.A2[1] + 6], [J.A2[0] + 16, J.A2[1] + 6], 4.5, '#46505f') + ln([J.A2[0] - 6, J.A2[1] + 7], [48 + 10 * cos(TAU * p + PI), 164 + 10 * sin(TAU * p + PI)], 3, '#46505f'))],
    mid: [fn((p, J) => ln(J.W, [137, 142], 4, EQ) + ln([137, 142], [J.A[0] + 12, J.A[1] + 7], 4, EQ) + ln([J.A[0] - 9, J.A[1] + 6], [J.A[0] + 16, J.A[1] + 6], 5, EQ) + ln([J.A[0] - 6, J.A[1] + 7], [48 + 10 * cos(TAU * p), 164 + 10 * sin(TAU * p)], 3.4, EQ))] }, [...LEGS4, 'back', 'triceps']),
  stairs: side({ cycle: 1, hip: p => [90, 97 + 1.6 * cos(2 * TAU * p)], t: 10, ankle: stairFoot(0), ankle2: stairFoot(.5), hand: [130, 88], hand2: [132, 88], elbow: 'maxY', elbow2: 'maxY',
    back: [floor, fn(p => { let s = ''; for (let k = -3; k <= 2; k++) { const x = LAND[0] - 7 + STEP[0] * (k - 2 * p + 2 * 0), y = LAND[1] + 5 - STEP[1] * (k - 2 * p); for (const j of [0, 2]) { const X = x + j * STEP[0], Y = y - j * STEP[1]; if (j && k < 1) continue; if (X < 34 || X > 142 || Y > 184) continue; s += poly([[X, Y], [X + STEP[0], Y], [X + STEP[0], 185], [X, 185]], DK) + ln([X, Y], [X + STEP[0] - 1, Y], 2.6, EQ2) + ln([X, Y + 1], [X, min(184, Y + STEP[1])], 1.2, EQ); } } return s + ln([150, 184], [150, 60], 6, EQ) + poly([[136, 50], [158, 54], [156, 68], [134, 64]], DK) + dot([146, 59], 1.8, '#4ade80') + ln([150, 84], [92, 112], 4, EQ) + ln([92, 112], [66, 150], 4, EQ); })] }),
  row: side({ cycle: 1, sc: [.9, 100, 186], hip: p => [100 - 38 * kf([0, 0], [.32, 1], [.6, 1], [1, 0])(p), 152], t: kf([0, 28], [.24, 20], [.42, -20], [.52, -20], [.68, 24], [1, 28]), ankle: [134, 156], ft: 128, knee: 'minY', hand: roHand, elbow: 'maxY',
    back: [floor, fn((p, J) => ln([24, 166], [150, 166], 5, EQ) + ln([34, 168], [30, 184], 5, EQ) + ln([146, 168], [152, 184], 5, EQ) + ln([J.H[0] - 10, 162], [J.H[0] + 10, 162], 6, '#7f8a9e') + wheel([172, 140], 19, p * 2, 8) + dot([172, 140], 12, 'rgba(86,96,116,.4)') + ln([130, 150], [146, 170], 5, EQ))],
    front: [fn((p, J) => ln(J.W, [160, 128], 1.6, EQ2) + ln([J.W[0], J.W[1] - 6], [J.W[0], J.W[1] + 6], 4.5, EQ2))] }, ['back', 'quads', 'hams', 'glutes', 'biceps']),
  swim: side({ wide: 1, cycle: 1, flat: 1, sc: [.98, 100, 96], hip: p => [90, 105 + 1.5 * sin(TAU * p)], t: 86, a: crawl(0), f: p => crawl(0)(p) + 62 * pulse(p, .06, .46) * .7 - 70 * pulse(p, .5, .98), a2: crawl(180), f2: p => { const q = (p + .5) % 1; return crawl(180)(p) + 43 * pulse(q, .06, .46) - 70 * pulse(q, .5, .98); },
    th: p => -88 + 13 * sin(3 * TAU * p), sh: p => -92 + 13 * sin(3 * TAU * p - .9), th2: p => -88 - 13 * sin(3 * TAU * p), sh2: p => -92 - 13 * sin(3 * TAU * p - .9), ft: -74,
    back: [fn(() => `<rect x="-160" y="${WATER}" width="530" height="140" fill="#0b2c3d"/>`)],
    front: [fn(p => { const w = (y, a, o, c, lw) => { let d = ''; for (let x = -160; x <= 370; x += 6) d += `${d ? 'L' : 'M'}${x},${f1(y + a * sin((x + 70 * p * o) / 70 * TAU))}`; return [d, path(d, c, lw)]; }; const [d, l] = w(WATER, 2.6, 2, '#67d5ee', 2.4); let b = ''; for (let i = 0; i < 6; i++) { const q = (p * 2 + i / 6) % 1; b += dot([4 - i * 5 - 12 * q, 112 - 14 * q + (i % 3) * 5], 2.4 - 1.6 * q, 'rgba(190,240,252,.7)'); } return `<path d="${d}L370,240L-160,240Z" fill="rgba(34,166,196,.16)"/>` + l + w(126, 2, 1, 'rgba(103,213,238,.28)', 1.6)[1] + w(146, 2, -1, 'rgba(103,213,238,.18)', 1.6)[1] + b; })] }, ['back', 'delt', 'triceps', 'abs']),
  rope: { view: 'front', cardio: 1, cycle: 4, sc: [.92, 100, 186], hl: ['calves', 'quads', 'delt', 'forearm'], hip: p => [100, 111 - hop(p)], ua: p => 20 + 3 * sin(TAU * p), fa: p => 62 + 7 * sin(TAU * p), th: 3,
    back: [floor, fn((p, J) => p < .5 ? '' : ropeLine(p, J))], front: [fn((p, J) => (p < .5 ? ropeLine(p, J) : '') + ln(J.WL, [J.WL[0] - 7, J.WL[1] + 3], 4, EQ2) + ln(J.WR, [J.WR[0] + 7, J.WR[1] + 3], 4, EQ2))] },
  hiit: side({ cycle: .75, sc: [.78, 92, 186], hip: buHip, t: buT, hand: buHand, elbow: 'minX', ankle: buFoot, ft: buToe, back: [fn(() => ln([-10, FLOOR], [196, FLOOR], 2, GR))] }, ['chest', 'delt', 'abs', 'quads', 'glutes']),
  circuit: side({ cycle: 1, hip: p => lerp([72, 128], [90, 111], SQ(p) / 2), t: p => lerp(56, -4, SQ(p) / 2), a: p => lerp(-34, 86, SQ(p) / 2), f: p => lerp(-32, 90, SQ(p) / 2), ankle: [90, 182], ankle2: [82, 182], back: [floor], front: [kettle] }, ['glutes', 'hams', 'back', 'delt', 'abs']),
  yoga: side({ cycle: .5, sc: [.94, 100, 186], hip: yoHip, t: yoT, hand: [160, 181], elbow: 'maxX', ankle: [44, 180], ft: 40, ft2: kf([0, 40], [.2, 215], [.38, 215], [.52, 40], [1, 40]), ankle2: kf([0, [48, 180]], [.2, [38, 74]], [.38, [38, 74]], [.52, [48, 180]], [1, [48, 180]]), knee2: 'minY', back: [mat] }, ['delt', 'back', 'abs', 'hams', 'glutes']),
  soccer: side({ cycle: 1, sc: [.9, 100, 186], hip: p => [94 + 6 * pulse(p, .2, .7), 111], t: kf([0, 4], [.2, 12], [.5, -10], [.78, 4], [1, 4]), th: scKick, sh: scShin, ankle2: [92, 182], a: kf([0, 10], [.2, 52], [.5, -48], [.78, 10], [1, 10]), f: kf([0, 40], [.2, 80], [.5, -20], [.78, 40], [1, 40]), a2: kf([0, 0], [.2, -52], [.5, 58], [.78, 0], [1, 0]), f2: kf([0, 30], [.2, -24], [.5, 88], [.78, 30], [1, 30]),
    back: [fn(() => ln([-10, FLOOR], [210, FLOOR], 3, '#2f6b3c') + [14, 40, 66, 148, 176].map(x => path(`M${x},185l-2,-5M${x + 3},185l1,-6M${x + 6},185l3,-4`, '#3c8a4c', 1.2)).join(''))], front: [fn(p => football(scBall(p), 900 * p))] }, ['quads', 'glutes', 'hams', 'abs']),
  basket: side({ cycle: .75, sc: [.74, 88, 186], hip: kf([0, [90, 112]], [.2, [84, 128]], [.42, [92, 92]], [.6, [90, 116]], [.75, [90, 112]], [1, [90, 112]]), t: kf([0, 8], [.2, 16], [.42, 0], [.6, 8], [1, 8]), ankle: kf([0, [94, 182]], [.26, [94, 182]], [.42, [92, 163]], [.58, [94, 182]], [1, [94, 182]]), ankle2: kf([0, [84, 182]], [.26, [84, 182]], [.42, [84, 163]], [.58, [84, 182]], [1, [84, 182]]), ft: kf([0, 90], [.26, 90], [.42, 45], [.58, 90], [1, 90]), hand: bbHand, elbow: 'maxX', hand2: p => add(bbHand(p), [3, 4]), elbow2: 'maxX',
    back: [fn(() => ln([-30, FLOOR], [230, FLOOR], 2.4, GR) + ln([222, FLOOR], [222, 0], 5, EQ) + ln([212, -28], [212, 20], 5, '#dbe2ee') + path('M184,14L189,36H203L208,14M190,14L200,36M202,14L192,36', 'rgba(220,228,240,.6)', 1.2))],
    front: [fn(p => bball(bbBall(p), 500 * p) + ln([183, 14], [210, 14], 3.4, '#f0562f'))] }, ['delt', 'triceps', 'quads', 'calves']),
  badminton: side({ cycle: 1, sc: [.74, 88, 186], hip: kf([0, [88, 114]], [.3, [82, 118]], [.5, [90, 108]], [.68, [96, 116]], [1, [88, 114]]), t: kf([0, 8], [.3, -14], [.5, 2], [.68, 26], [1, 8]), ankle: kf([0, [76, 182]], [.3, [72, 182]], [.68, [112, 182]], [1, [76, 182]]), ankle2: kf([0, [104, 182]], [.3, [102, 182]], [.68, [74, 181]], [1, [104, 182]]), a: bdA, f: bdF, a2: kf([0, 50], [.3, 132], [.5, 60], [.68, -20], [1, 50]), f2: kf([0, 100], [.3, 150], [.5, 100], [.68, 10], [1, 100]),
    back: [fn(() => ln([-30, FLOOR], [230, FLOOR], 2.4, GR)), net(184, 74)], front: [racket(bdR, 22, '#f472b6'), shuttle] }, ['delt', 'triceps', 'abs', 'quads', 'calves']),
  tennis: side({ cycle: 1, sc: [.8, 92, 186], hip: kf([0, [84, 116]], [.22, [78, 118]], [.45, [92, 114]], [.62, [96, 114]], [1, [84, 116]]), t: kf([0, 8], [.22, 4], [.45, 10], [.62, 14], [1, 8]), ankle: [72, 182], ankle2: kf([0, [100, 182]], [.22, [104, 182]], [.45, [116, 182]], [.7, [114, 182]], [1, [100, 182]]), a: tnA, f: tnF, a2: kf([0, 50], [.22, 82], [.45, 10], [.62, -26], [1, 50]), f2: kf([0, 90], [.22, 96], [.45, 60], [.62, 40], [1, 90]),
    back: [fn(() => ln([-30, FLOOR], [230, FLOOR], 3, '#a04c2a')), net(186, 142)], front: [racket(p => tnF(p) + 4, 14, '#22d3ee'), fn(p => p > .68 ? '' : dot(tnBall(p), 5, '#d9f03c', `stroke="${RIM}" stroke-width=".8"`))] }, ['delt', 'chest', 'forearm', 'abs', 'quads']),
  volley: side({ cycle: 1, sc: [.74, 92, 186], hip: kf([0, [86, 118]], [.14, [90, 110]], [.4, [86, 118]], [.7, [84, 124]], [1, [86, 118]]), t: kf([0, 2], [.14, 0], [.7, 6], [1, 2]), ankle: [94, 182], ankle2: [78, 182], hand: vbHand, hand2: p => add(vbHand(p), [5, 2]), elbow: 'maxX', elbow2: 'maxX',
    back: [fn(() => ln([-30, FLOOR], [230, FLOOR], 2.4, '#8a7448')), net(178, 26)], front: [fn(p => vball(vbBall(p), 360 * p))] }, ['delt', 'triceps', 'quads', 'calves']),
  climb: side({ cycle: .75, flat: 1, hip: p => [104, 106 + 2 * cos(2 * TAU * p)], t: 6, hand: climbP(137, 22, 0), hand2: climbP(137, 22, .5), elbow: 'maxY', elbow2: 'maxY', ankle: climbP(129, 132, .5), ankle2: climbP(129, 132, 0), ft: 82,
    back: [fn(p => { const C = ['#f472b6', '#22d3ee']; let s = poly([[142, -10], [190, -10], [190, 200], [142, 200]], '#232833') + ln([142, -10], [142, 200], 2, '#566074'); for (let i = -2; i < 9; i++) { const y = 22 + VC * p + i * VC / 2, c = C[((i % 2) + 2) % 2]; s += `<path d="M143,${f1(y - 5)}Q133,${f1(y - 4)} 134,${f1(y + 3)}Q137,${f1(y + 7)} 143,${f1(y + 6)}Z" fill="${c}" stroke="${RIM}" stroke-width="1"/>` + dot([158 + (((i % 4) + 4) % 4 % 3) * 8, y + 8], 2, '#46505f'); } return s; })],
    front: [fn((p, J) => ln([J.H[0] + 7, J.H[1] - 5], [128, -10], 1.8, '#fbbf24') + ln([J.H[0] - 9, J.H[1] - 4], [J.H[0] + 9, J.H[1] - 3], 3.4, '#fbbf24'))] }, ['back', 'forearm', 'biceps', 'quads', 'calves']),
  box: side({ cycle: 2, hip: p => [90 + 3 * JAB(p) + 5 * CROSS(p), 115 - 1.5 * cos(2 * TAU * p)], t: p => 5 + 7 * JAB(p) + 11 * CROSS(p), a: p => 34 + 55 * CROSS(p), f: p => 166 - 76 * CROSS(p), a2: p => 30 + 58 * JAB(p), f2: p => 158 - 68 * JAB(p), ankle: [74, 182], ankle2: [112, 182],
    back: [floor, bag(p => wob(p, .17, 6, 30) + wob(p, .46, 10, 26))], front: [{ k: 'glove', hands: ['W2', 'W'] }] }, ['delt', 'triceps', 'chest', 'abs']),
};
