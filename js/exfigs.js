// Bewegungen der ab v2.52 ergänzten Kraftübungen für js/anim.js (nur eigene Zeichnungen).
// Aufbau wie in js/anim.js: [Start, Ende] oder Funktion p → Wert, p läuft 0 → 1 → 0 (mit cycle: 0 → 1 und von vorn).
import { FIG } from './cardiofigs.js';

const { fn, ln, dot, poly, wheel, kf, dn, add, lerp, crossTo, onGround, gait, WALK, road, kettle, EQ, EQ2, DK, RIM } = FIG;
const TAU = 2 * Math.PI;
const ground = { k: 'line', a: [10, 186], b: [190, 186], w: 2, c: '#262c39' };
const line = (a, b, w = 6) => ({ k: 'line', a, b, w });
const mat = { k: 'line', a: [10, 187], b: [190, 187], w: 5, c: '#1d222d' };
const mixP = (a, b) => p => lerp(a, b, p);
/** Langhantel in der Frontansicht mit Scheiben außen */
const barF = (h = 20, ext = 34) => fn((p, J) => { const y = (J.WL[1] + J.WR[1]) / 2, x0 = J.WL[0] - ext, x1 = J.WR[0] + ext; return ln([x0 - 8, y], [x1 + 8, y], 3.4, EQ2) + [x0, x1].map(x => `<rect x="${(x - 4).toFixed(1)}" y="${(y - h).toFixed(1)}" width="8" height="${2 * h}" rx="2.4" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.2"/>`).join(''); });
/** Beine in der Frontansicht bei fester Fußstellung ax und Hüfthöhe y0 → y1 */
const legsF = (y0, y1, ax, ay = 181) => ({ hip: [[100, y0], [100, y1]], th: p => crossTo(lerp(y0, y1, p), ax, ay).th, sh: p => crossTo(lerp(y0, y1, p), ax, ay).sh });
const BENCH = [line([36, 149], [116, 149], 8), line([52, 153], [52, 186], 5), line([104, 153], [104, 186], 5)];
const PRONE = { hip: [84, 134], t: 50, ankle: [58, 180], ft: 60, back: [ground, line([92, 146], [134, 111], 8), line([112, 132], [112, 186], 5), line([96, 186], [130, 186], 5)] };   // bäuchlings auf der Schrägbank
const PI = Math.PI;
const SEAT = { hip: [80, 140], t: 32, a: 22, f: 82, th: 88, sh: 4, back: [ground, line([62, 147], [98, 147], 7), line([80, 150], [80, 186], 5)] };   // sitzend, Unterarme auf den Oberschenkeln
/** Hand mit Gewicht: an Winkel ang um das Handgelenk, Abstand d, Scheibenradius r */
const wristW = (J, ang, d, r) => { const P = add(J.W, dn(ang), d); return ln(J.W, P, 5, DK) + dot(P, r, 'url(#aMetal)', `stroke="${RIM}" stroke-width="1.2"`) + dot(P, r * .33, '#c3cad6'); };
/** Kurzhantel, die sich um den Unterarm dreht: k = 0 quer zur Blickrichtung (Scheibe), ±1 in der Bildebene entlang u */
const turnDb = (W, u, k) => { const a = Math.abs(k), an = (Math.atan2(u[1], u[0]) * 180 / PI).toFixed(1), h = [-1, 1].map(s => { const P = add(W, u, s * 12 * k); return `<ellipse cx="${P[0].toFixed(1)}" cy="${P[1].toFixed(1)}" rx="${(7.5 - 4 * a).toFixed(1)}" ry="7.5" transform="rotate(${an} ${P[0].toFixed(1)} ${P[1].toFixed(1)})" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.2"/>`; }); return ln(add(W, u, -12 * k), add(W, u, 12 * k), 3, '#b8c0cd') + h.join('') + dot(W, 2.6, '#c3cad6'); };
const knee = (k, a0, a1) => ({ hip: p => add(k, dn(180 - lerp(a0, a1, p)), 36), th: p => -lerp(a0, a1, p), sh: -90, ft: -78 });   // Knien: Drehung um das Knie
const PUSH = gait(32, 26, 26, 40);
const side = (hl, o) => ({ view: 'side', hl, ...o }), frontV = (hl, o) => ({ view: 'front', hl, ...o });
const T = (muscles, ...cue) => ({ muscles, cue });

export const EX_FIGS = {
  // ---------- Brust ----------
  lowfly: frontV(['chest', 'delt'], { handR: [[152, 104], [108, 32]], back: [ground, line([22, 30], [22, 186]), line([178, 30], [178, 186])], front: [{ k: 'cable', from: [26, 172], hands: ['WL'] }, { k: 'cable', from: [174, 172], hands: ['WR'] }, { k: 'grip', hands: ['WL', 'WR'] }],
    ...T('Obere Brust, vordere Schulter', 'Rollen ganz unten, ein kleiner Schritt nach vorn', 'Arme leicht gebeugt im Bogen nach oben vor das Gesicht führen', 'Oben Brust anspannen, langsam zurück in die Dehnung') }),
  dbpullover: side(['chest', 'back'], { sc: [.84, 164, 186], hip: [104, 140], t: -90, a: [184, 258], f: [184, 268], th: 92, sh: 2, back: [ground, ...BENCH], front: [{ k: 'db' }],
    ...T('Brust, Latissimus, Trizeps', 'Hantel mit beiden Händen über der Brust halten', 'Mit fast gestreckten Armen hinter den Kopf absenken, bis du eine Dehnung spürst', 'Auf demselben Weg zurück, Rippen unten lassen') }),
  landmine: side(['delt', 'chest', 'triceps'], { hip: [78, 112], t: [4, 12], ankle: [92, 182], ankle2: [64, 181], hand: [[104, 72], [132, 44]], elbow: 'anat', back: [ground], front: [fn((p, J) => { const d = [J.W[0] - 182, J.W[1] - 182], l = Math.hypot(...d), u = [d[0] / l, d[1] / l], P = add(J.W, u, -16); return ln([182, 182], add(J.W, u, 6), 4, EQ2) + dot([182, 182], 5, EQ) + `<ellipse cx="${P[0].toFixed(1)}" cy="${P[1].toFixed(1)}" rx="5" ry="14" transform="rotate(${(Math.atan2(u[1], u[0]) * 180 / Math.PI).toFixed(1)} ${P[0].toFixed(1)} ${P[1].toFixed(1)})" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1.2"/>`; })],
    ...T('Vordere Schulter, obere Brust, Trizeps', 'Stangenende auf Schulterhöhe halten, Schrittstellung', 'Schräg nach vorn-oben drücken, Rumpf bleibt fest', 'Kontrolliert zurück zur Schulter') }),
  // ---------- Rücken ----------
  goodmorning: side(['hams', 'back', 'glutes'], { hip: [[98, 111], [78, 116]], t: [4, 68], ankle: [100, 182], a: p => -28 - lerp(4, 68, p), f: p => 148 - lerp(4, 68, p), back: [ground], front: [{ k: 'plate', at: 'S', r: 13 }],
    ...T('Beinbeuger, unterer Rücken, Gesäß', 'Stange auf dem oberen Rücken, Knie leicht gebeugt', 'Hüfte weit nach hinten schieben, Rücken bleibt gerade', 'Nur so tief, wie der Rücken gerade bleibt, dann Hüfte strecken') }),
  sumodl: frontV(['glutes', 'quads', 'adductors', 'traps'], { ...legsF(150, 121, 46), handR: [[109, 157], [109, 128]], back: [ground], front: [barF(24, 40)],
    ...T('Gesäß, Quadrizeps, Adduktoren, Rücken', 'Weiter Stand, Zehen nach außen, Griff innerhalb der Beine', 'Knie nach außen drücken, Brust hoch, Stange nah am Körper', 'Oben Hüfte strecken, kontrolliert absenken') }),
  chestrow: side(['back', 'reardelt'], { ...PRONE, a: [0, -58], f: [0, 8], front: [{ k: 'db' }],
    ...T('Oberer Rücken, Latissimus, hintere Schulter', 'Brust auf die Schrägbank legen, Arme hängen lassen', 'Ellbogen nach hinten-oben ziehen, Schulterblätter zusammen', 'Langsam ablassen, Brust bleibt am Polster') }),
  invrow: side(['back', 'biceps'], { hip: [[106, 161], [113, 143]], t: [-75, -60], hand: [72, 96], elbow: 'anat', th: [75, 60], sh: [74, 59], ft: 160, back: [ground, line([72, 96], [72, 186], 4)], front: [fn(() => dot([72, 96], 4.5, EQ2))],
    ...T('Oberer Rücken, Latissimus, Bizeps', 'Unter die Stange hängen, Körper gerade wie ein Brett', 'Brust zur Stange ziehen, Ellbogen etwa 45° zum Körper', 'Je flacher der Körper, desto schwerer') }),
  superman: side(['back', 'glutes', 'hams'], { sc: [.76, 92, 186], hip: [90, 177], t: [90, 74], th: [-91, -106], sh: [-92, -109], ft: -82, a: [92, 112], f: [92, 114], back: [mat],
    ...T('Unterer Rücken, Gesäß, hintere Schulter', 'Auf den Bauch legen, Arme nach vorn gestreckt', 'Arme, Brust und Beine gleichzeitig leicht anheben', 'Kurz halten, Blick zum Boden, langsam ablegen') }),
  rdl: side(['hams', 'glutes', 'back'], { hip: [[98, 111], [74, 117]], t: [2, 70], ankle: [98, 182], a: 0, f: 2, back: [ground], front: [{ k: 'plate', at: 'W', r: 13 }],
    ...T('Beinbeuger, Gesäß, unterer Rücken', 'Knie leicht gebeugt, Gewicht nah an den Beinen führen', 'Hüfte nach hinten schieben, bis du die Dehnung im Beinbeuger spürst', 'Hüfte strecken, Rücken bleibt die ganze Zeit gerade') }),
  deadhang: frontV(['forearm', 'lats'], { hip: [[100, 129], [100, 127]], handR: [128, 26], th: 5, sh: 2, back: [line([40, 26], [160, 26], 4), line([44, 26], [44, 8], 4), line([156, 26], [156, 8], 4)],
    ...T('Griffkraft, Unterarme, Schultern', 'Schulterbreit greifen und aushängen', 'Schultern leicht nach unten ziehen, ruhig atmen', 'Wiederholungen = Sekunden') }),
  powerclean: side(['glutes', 'hams', 'back', 'quads', 'delt'], { hip: kf([0, [78, 138]], [.45, [98, 110]], [.6, [100, 111]], [1, [90, 122]]), t: kf([0, 50], [.45, 8], [.6, -6], [1, 4]), ankle: kf([0, [100, 182]], [.45, [100, 182]], [.6, [100, 179]], [.8, [100, 182]], [1, [100, 182]]), ft: kf([0, 90], [.45, 90], [.6, 64], [.8, 90], [1, 90]), hand: kf([0, [106, 158]], [.45, [108, 116]], [.7, [112, 88]], [1, [108, 70]]), elbow: 'anat', back: [ground], front: [{ k: 'plate', at: 'W', r: 22 }],
    ...T('Gesäß, Beine, Rücken, Trapez, Schultern', 'Start wie beim Kreuzheben, Rücken gerade', 'Hüfte explosiv strecken, Stange nah am Körper hochziehen', 'Ellbogen schnell nach vorn drehen, Stange auf den Schultern abfangen – erst mit leichtem Gewicht lernen') }),
  // ---------- Schultern ----------
  pushpress: frontV(['delt', 'triceps', 'quads'], { sc: [.84, 100, 186], ...legsF(119, 110, 15), ua: [38, 160], fa: [176, 178], back: [ground], front: [barF(16, 26)],
    ...T('Schultern, Trizeps, Beine', 'Stange auf den vorderen Schultern, Rumpf fest', 'Kurz in die Knie gehen und mit Schwung aus den Beinen drücken', 'Oben Arme strecken, Stange weich auffangen') }),
  bentfly: side(['reardelt', 'back'], { hip: [80, 118], t: 64, ankle: [98, 182], a: [4, -72], f: [14, -56], back: [ground], front: [{ k: 'db' }],
    ...T('Hintere Schulter, oberer Rücken', 'Oberkörper weit vorbeugen, Rücken gerade', 'Arme leicht gebeugt seitlich anheben, bis auf Schulterhöhe', 'Leichtes Gewicht, kein Schwung') }),
  extrot: frontV(['delt'], { ua: 5, fa: [-62, 66], uaL: 6, faL: 6, back: [ground, line([26, 30], [26, 186])], front: [{ k: 'cable', from: [30, 92], hands: ['WR'] }, { k: 'grip', hands: ['WR'] }],
    ...T('Rotatorenmanschette, hintere Schulter', 'Seitlich zum Kabelzug, Rolle auf Ellbogenhöhe', 'Ellbogen 90° gebeugt fest am Körper, Unterarm nach außen drehen', 'Leichtes Gewicht, langsam zurück') }),
  // ---------- Arme ----------
  inclinecurl: side(['biceps'], { hip: [92, 146], t: -48, a: [-6, 2], f: [-6, 138], th: 82, sh: 8, back: [ground, line([98, 151], [48, 106], 8), line([80, 154], [80, 186], 5)], front: [{ k: 'db' }],
    ...T('Bizeps (v. a. langer Kopf)', 'Bank auf etwa 45–60°, Arme senkrecht hängen lassen', 'Hanteln hochcurlen, Oberarme bleiben hinten', 'Unten voll in die Dehnung gehen') }),
  spidercurl: side(['biceps'], { ...PRONE, a: [2, 8], f: [4, 142], front: [{ k: 'db' }],
    ...T('Bizeps (v. a. kurzer Kopf)', 'Bäuchlings auf die Schrägbank, Arme hängen senkrecht', 'Hochcurlen, ohne dass sich die Oberarme bewegen', 'Oben kurz anspannen, langsam strecken') }),
  benchdip: side(['triceps', 'chest', 'delt'], { hip: [[84, 137], [85, 160]], t: [-3, 0], hand: [66, 134], elbow: 'minX', ankle: [140, 178], ft: 150, back: [ground, line([28, 142], [72, 142], 8), line([36, 146], [36, 186], 5), line([64, 146], [64, 186], 5)],
    ...T('Trizeps, vordere Schulter', 'Hände auf der Bankkante, Beine nach vorn', 'Gesäß nah an der Bank absenken, bis die Oberarme etwa waagerecht sind', 'Nicht tiefer, wenn die Schulter zieht') }),
  wristcurl: side(['forearm'], { hip: [80, 140], t: 32, a: 22, f: 82, th: 88, sh: 4, back: [ground, line([62, 147], [98, 147], 7), line([80, 150], [80, 186], 5)], front: [fn((p, J) => { const P = add(J.W, dn(lerp(38, 142, p)), 9); return ln(J.W, P, 5, DK) + dot(P, 9, 'url(#aMetal)', `stroke="${RIM}" stroke-width="1.2"`) + dot(P, 3, '#c3cad6'); })],
    ...T('Unterarme', 'Unterarme auf den Oberschenkeln ablegen, Handgelenke frei', 'Nur die Handgelenke bewegen', 'Langsam ablassen, volle Bewegung nutzen') }),
  // ---------- Unterarme (v2.63) ----------
  revwrist: side(['forearm'], { ...SEAT, front: [fn((p, J) => wristW(J, lerp(40, 124, p), 9, 7.5))],
    ...T('Unterarmstrecker (Oberseite)', 'Unterarme auf den Oberschenkeln ablegen, Handrücken zeigt nach oben', 'Nur den Handrücken nach oben ziehen', 'Leichtes Gewicht, langsam ablassen') }),
  cablewrist: side(['forearm'], { ...SEAT, back: [...SEAT.back, line([186, 60], [186, 186])], front: [fn((p, J) => { const P = add(J.W, dn(lerp(46, 142, p)), 9); return ln([182, 176], P, 1.6, EQ2) + dot([182, 176], 5, EQ) + dot([182, 176], 2, '#0a0c10') + ln(J.W, P, 5, DK) + dot(P, 4.6, EQ); })],
    ...T('Unterarmbeuger (Innenseite)', 'Vor den unteren Kabelzug setzen, Unterarme auf den Oberschenkeln, Handflächen nach oben', 'Nur die Handgelenke einrollen', 'Das Kabel hält die Spannung auch unten, langsam ablassen') }),
  behindwrist: side(['forearm'], { hip: [98, 111], t: 3, a: -16, f: -8, th: 3, th2: -4, back: [ground], front: [fn((p, J) => wristW(J, lerp(2, -78, p), 9, 12))],
    ...T('Unterarmbeuger (Innenseite)', 'Stange hinter dem Gesäß halten, Handflächen zeigen nach hinten', 'Nur die Handgelenke nach hinten-oben einrollen', 'Arme bleiben gestreckt, langsam ablassen') }),
  fingercurl: side(['forearm'], { ...SEAT, front: [fn((p, J) => wristW(J, lerp(34, 112, p), lerp(16, 7, p), 10))],
    ...T('Fingerbeuger, Griffkraft', 'Unterarme auf den Oberschenkeln ablegen, Handflächen nach oben', 'Stange bis in die Fingerspitzen rollen lassen', 'Finger schließen und die Hand einrollen') }),
  cablerevcurl: side(['forearm', 'biceps'], { hip: [92, 111], t: 3, a: [4, -4], f: [10, 132], th: 4, th2: -4, back: [ground, line([174, 60], [174, 186])], front: [{ k: 'cable', from: [170, 176] }, fn((p, J) => dot(J.W, 4.6, EQ))],
    ...T('Oberarmspeichenmuskel, Unterarmstrecker, Bizeps', 'Gerade Stange am unteren Kabelzug, Handrücken nach oben', 'Ellbogen bleiben am Körper, Handgelenke gerade', 'Langsam bis zur Streckung ablassen') }),
  zottman: side(['forearm', 'biceps'], { cycle: .6, hip: [98, 111], t: 3, a: kf([0, 2], [.4, -8], [.6, -8], [1, 2]), f: kf([0, 4], [.4, 142], [.6, 142], [1, 4]), th: 4, th2: -4, back: [ground], front: [fn((p, J) => { const x = p < .7 ? (p - .4) / .2 : (p - .9) / .1, l = Math.hypot(J.W[0] - J.E[0], J.W[1] - J.E[1]); return turnDb(J.W, [(J.W[1] - J.E[1]) / l, (J.E[0] - J.W[0]) / l], x > 0 && x < 1 ? Math.sin(PI * x) : 0); })],
    ...T('Unterarme, Bizeps', 'Mit den Handflächen nach oben hochcurlen', 'Oben die Hände drehen, bis der Handrücken nach oben zeigt', 'So langsam ablassen, unten zurückdrehen') }),
  wristrot: side(['forearm'], { ...SEAT, front: [fn((p, J) => turnDb(J.W, [0, -1], Math.cos(lerp(-80, 80, p) * PI / 180)))],
    ...T('Ein- und Auswärtsdreher des Unterarms', 'Unterarm auf dem Oberschenkel ablegen, Hantel senkrecht halten', 'Langsam nach innen und nach außen drehen', 'Ellbogen bleibt liegen, leichtes Gewicht') }),
  radial: side(['forearm'], { hip: [98, 111], t: 3, a: 2, f: 6, th: 4, th2: -4, back: [ground], front: [fn((p, J) => { const u = dn(lerp(52, 118, p)), P = add(J.W, u, 19); return ln(add(J.W, u, -5), P, 3.4, '#b8c0cd') + dot(P, 7.5, 'url(#aMetal)', `stroke="${RIM}" stroke-width="1.2"`) + dot(P, 2.6, '#c3cad6'); })],
    ...T('Unterarm (Daumenseite)', 'Arm hängt, Hantel an einem Ende greifen, das Gewicht zeigt nach vorn', 'Nur aus dem Handgelenk Richtung Daumen anheben', 'Langsam senken, Arm bleibt still') }),
  wristroller: side(['forearm', 'delt'], { cycle: .4, hip: [94, 111], t: 0, a: 78, f: 88, th: 4, th2: -4, back: [ground], front: [fn((p, J) => { const q = p < .5 ? p * 2 : 2 - p * 2, y = lerp(168, 104, q), W = J.W; return ln(W, [W[0], y - 8], 1.6, EQ2) + dot([W[0], y], 10, 'url(#aMetal)', `stroke="${RIM}" stroke-width="1.2"`) + dot([W[0], y], 3, '#c3cad6') + wheel(W, 5.5, q * 4, 3); })],
    ...T('Unterarme, Griffkraft, Schultern', 'Rolle mit gestreckten Armen vor dem Körper halten', 'Das Gewicht durch abwechselndes Drehen der Hände aufrollen', 'Genauso langsam wieder abrollen. Eine Wiederholung = einmal hoch und runter') }),
  gripper: side(['forearm'], { hip: [96, 111], t: 2, a: 6, f: 92, th: 4, th2: -4, back: [ground], front: [fn((p, J) => { const d = lerp(22, 5, p), S = add(J.W, [0, 1], 9); return [-d, d].map(x => ln(S, add(S, dn(180 + x), 26), 3.6, x < 0 ? '#f472b6' : EQ2)).join('') + dot(S, 4, 'none', `stroke="${EQ2}" stroke-width="2.4"`); })],
    ...T('Griffkraft, Fingerbeuger', 'Griff tief in die Handfläche legen', 'Kraftvoll ganz schließen und kurz halten', 'Langsam öffnen, nicht aufschnappen lassen') }),
  pinch: side(['forearm'], { hip: [[98, 111], [98, 110.4]], t: 2, a: 2, f: 4, th: 4, th2: -4, back: [ground], front: [fn((p, J) => { const P = add(J.W, [0, 1], 13); return dot(P, 14, 'url(#aMetal)', `stroke="${RIM}" stroke-width="1.4"`) + dot(P, 10, 'none', 'stroke="rgba(255,255,255,.14)" stroke-width="1"') + dot(P, 3.4, '#0a0c10') + dot(J.W, 4, DK); })],
    ...T('Griffkraft, Daumen', 'Zwei glatte Scheiben nur mit Fingern und Daumen zusammenhalten', 'Aufrecht stehen, Schultern hinten', 'Wiederholungen = Sekunden') }),
  // ---------- Beine ----------
  sumosquat: frontV(['quads', 'adductors', 'glutes'], { ...legsF(121, 149, 44), handBoth: [[100, 125], [100, 152]], back: [ground], front: [fn((p, J) => { const W = J.WR; return ln([W[0], W[1]], [W[0], W[1] + 16], 4, EQ2) + [2, 14].map(d => `<rect x="${(W[0] - 9).toFixed(1)}" y="${(W[1] + d).toFixed(1)}" width="18" height="7" rx="2" fill="url(#aMetal)" stroke="${RIM}" stroke-width="1"/>`).join(''); })],
    ...T('Quadrizeps, Adduktoren, Gesäß', 'Weiter Stand, Zehen nach außen', 'Gerade nach unten, Knie folgen den Zehen', 'Über die ganze Sohle hochdrücken') }),
  bulgarian: side(['quads', 'glutes'], { hip: [[96, 115], [92, 143]], t: [6, 14], ankle: [118, 182], ankle2: [46, 150], ft2: -84, a: 0, f: 0, back: [ground, line([22, 160], [58, 160], 8), line([30, 164], [30, 186], 5), line([50, 164], [50, 186], 5)], front: [{ k: 'db' }],
    ...T('Quadrizeps, Gesäß', 'Hinterer Fuß auf der Bank, vorderer Fuß weit genug vorn', 'Hinteres Knie Richtung Boden senken', 'Über die vordere Ferse hochdrücken') }),
  stepup: side(['quads', 'glutes'], { sc: [.92, 100, 186], hip: [[92, 112], [118, 86]], t: [14, 4], ankle: [122, 156], ankle2: [[84, 181], [112, 156]], ft2: [66, 90], a: 0, f: 0, back: [ground, { k: 'poly', pts: [[104, 163], [156, 163], [156, 185], [104, 185]], c: DK }, line([104, 163], [156, 163], 3)], front: [{ k: 'db' }],
    ...T('Quadrizeps, Gesäß', 'Ganzen Fuß auf die Box stellen', 'Aus dem oberen Bein hochdrücken, nicht mit dem unteren abstoßen', 'Kontrolliert zurück nach unten') }),
  nordic: side(['hams', 'glutes'], { sc: [.92, 40, 186], ...knee([72, 180], 0, 56), t: [0, 58], a: p => 40 - 20 * p, f: p => 96 - 30 * p, back: [mat], front: [fn(() => ln([34, 172], [46, 172], 9, EQ) + ln([40, 172], [40, 186], 5, EQ))],
    ...T('Beinbeuger', 'Knien, Füße fest einhaken, Hüfte gestreckt', 'Den ganzen Körper so langsam wie möglich nach vorn sinken lassen', 'Unten mit den Händen abfangen und zurückdrücken') }),
  glutebridge: side(['glutes', 'hams'], { hip: [[102, 177], [98, 152]], t: [-90, -120], ankle: [134, 180], a: 90, f: 90, back: [mat],
    ...T('Gesäß, Beinbeuger', 'Rückenlage, Füße nah am Gesäß aufstellen', 'Hüfte anheben, bis Oberschenkel und Oberkörper eine Linie bilden', 'Oben Gesäß 1–2 Sekunden fest anspannen') }),
  cablekick: side(['glutes', 'hams'], { hip: [86, 111], t: [18, 26], hand: [146, 92], elbow: 'anat', th: [8, -40], sh: [-4, -54], ankle2: [90, 182], ft2: 90, back: [ground, line([160, 30], [160, 186])], front: [{ k: 'cable', from: [156, 176], hands: ['A'] }, { k: 'grip' }],
    ...T('Gesäß', 'Fußschlaufe am unteren Kabelzug, am Gerät festhalten', 'Bein aus der Hüfte nach hinten führen, Rücken bleibt ruhig', 'Hinten kurz anspannen, langsam zurück') }),
  pullthrough: side(['glutes', 'hams'], { hip: [[76, 120], [98, 111]], t: [60, 0], ankle: [100, 182], ankle2: [94, 182], a: [-34, 4], f: [-34, 6], back: [ground, line([22, 60], [22, 186])], front: [{ k: 'rope', from: [28, 172] }],
    ...T('Gesäß, Beinbeuger', 'Mit dem Rücken zum unteren Kabelzug, Seil zwischen den Beinen', 'Hüfte nach hinten schieben, Rücken gerade', 'Hüfte kraftvoll strecken, die Arme ziehen nicht mit') }),
  sissy: side(['quads'], { hip: [[95, 107], [106, 131]], t: [-2, -30], ankle: [92, 178], ft: [82, 48], a: [44, 78], f: [70, 86], back: [ground, line([146, 74], [146, 186], 5)],
    ...T('Quadrizeps', 'Festhalten, auf die Fußballen gehen', 'Knie nach vorn schieben, Oberkörper und Oberschenkel bleiben eine Linie', 'Nur so tief, wie es im Knie schmerzfrei ist') }),
  standcurl: side(['hams'], { hip: [94, 111], t: 8, hand: [132, 88], elbow: 'anat', th: 2, sh: [-4, -104], ankle2: [98, 182], ft2: 90, back: [ground, line([140, 60], [140, 186], 7), line([140, 86], [130, 88], 5), line([108, 128], [138, 128], 7)], mid: [{ k: 'pad', a: 'K', b: 'A', at: .86, side: 1 }],
    ...T('Beinbeuger', 'Knie an das Polster, Rolle über der Ferse', 'Ferse Richtung Gesäß ziehen, Hüfte bleibt vorn', 'Langsam strecken') }),
  revhyper: side(['glutes', 'back', 'hams'], { sc: [.94, 100, 186], hip: [92, 112], t: 90, th: [-6, -86], sh: [-10, -89], ft: p => lerp(70, -20, p), hand: [146, 136], elbow: 'anat', back: [ground, line([92, 123], [156, 123], 9), line([112, 128], [106, 186], 5), line([148, 128], [154, 186], 5)],
    ...T('Gesäß, unterer Rücken, Beinbeuger', 'Bauch auf die Bank, Hüfte an der Kante', 'Beine gestreckt bis auf Körperhöhe anheben', 'Kontrolliert ablassen, nicht schwingen') }),
  wallsit: side(['quads', 'glutes'], { hip: [[80, 146], [80, 147]], t: 0, ankle: [116, 182], a: 12, f: 70, back: [ground, { k: 'poly', pts: [[48, 40], [68, 40], [68, 186], [48, 186]], c: DK }, line([68, 40], [68, 186], 2)],
    ...T('Quadrizeps, Gesäß', 'Rücken flach an die Wand, Knie etwa 90°', 'Fersen fest in den Boden drücken, ruhig atmen', 'Wiederholungen = Sekunden') }),
  boxjump: side(['quads', 'glutes', 'calves'], { sc: [.84, 106, 186], hip: kf([0, [74, 138]], [.25, [82, 108]], [.6, [118, 78]], [.8, [132, 100]], [1, [136, 78]]), t: kf([0, 44], [.25, 10], [.6, 14], [.8, 34], [1, 2]), ankle: kf([0, [84, 182]], [.25, [84, 178]], [.6, [120, 132]], [.8, [140, 146]], [1, [140, 146]]), ft: kf([0, 90], [.25, 44], [.6, 84], [.8, 90], [1, 90]), a: kf([0, -50], [.25, 70], [.6, 90], [1, 4]), f: kf([0, -30], [.25, 100], [.6, 120], [1, 10]), back: [ground, { k: 'poly', pts: [[122, 153], [172, 153], [172, 185], [122, 185]], c: DK }, line([122, 153], [172, 153], 3)],
    ...T('Quadrizeps, Gesäß, Waden', 'Aus leichter Hocke mit Armschwung abspringen', 'Weich mit dem ganzen Fuß auf der Box landen', 'Heruntersteigen statt springen') }),
  tibialis: side(['calves'], { hip: [84, 113], t: -6, ankle: [102, 180], ft: [90, 134], a: 2, f: 8, back: [ground, { k: 'poly', pts: [[46, 40], [66, 40], [66, 186], [46, 186]], c: DK }, line([66, 40], [66, 186], 2)],
    ...T('Schienbeinmuskel (vorderer Unterschenkel)', 'Mit dem Rücken an die Wand lehnen, Füße etwas vor dem Körper', 'Zehen so weit wie möglich zum Schienbein ziehen', 'Langsam absenken') }),
  sledpush: side(['quads', 'glutes', 'calves'], { cycle: 1.5, sc: [.92, 100, 186], ...PUSH, hip: onGround(66, PUSH), t: 56, hand: [140, 112], elbow: 'anat', back: [road(1), fn(() => ln([132, 180], [196, 180], 7, EQ) + ln([142, 176], [142, 104], 5, EQ) + ln([176, 176], [176, 150], 5, EQ) + [164, 171, 181, 188].map(x => ln([x, 152], [x, 172], 5, EQ2)).join(''))],
    ...T('Beine, Gesäß, Waden, Ausdauer', 'Arme gestreckt oder gebeugt an die Holme, Körper weit vorgelehnt', 'Mit kurzen, kräftigen Schritten schieben', 'Rücken gerade, Rumpf fest') }),
  kbswing: side(['glutes', 'hams', 'back', 'delt'], { hip: [[72, 128], [90, 111]], t: [56, -4], a: [-34, 86], f: [-32, 90], ankle: [90, 182], ankle2: [82, 182], back: [ground], front: [kettle],
    ...T('Gesäß, Beinbeuger, unterer Rücken', 'Hüfte nach hinten, Kettlebell zwischen die Beine schwingen', 'Hüfte explosiv strecken – die Arme lenken nur', 'Oben Gesäß und Bauch anspannen, Rücken bleibt gerade') }),
  thruster: frontV(['quads', 'glutes', 'delt', 'triceps'], { sc: [.84, 100, 186], ...legsF(148, 110, 24), ua: [36, 160], fa: [176, 178], back: [ground], front: [barF(16, 26)],
    ...T('Beine, Gesäß, Schultern, Trizeps', 'Stange auf den vorderen Schultern, tief in die Kniebeuge', 'Kraftvoll aufstehen und die Stange in einem Zug über den Kopf drücken', 'Beim Absenken direkt in die nächste Kniebeuge') }),
  farmers: side(['forearm', 'back', 'calves', 'quads'], { cycle: 1.5, th: WALK.th, sh: WALK.sh, th2: WALK.th2, sh2: WALK.sh2, hip: onGround(98, WALK), t: 2, a: 2, f: 6, a2: -2, f2: 2, back: [road(1), { k: 'db', hands: ['W2'] }], front: [{ k: 'plate', at: 'W', r: 10 }],
    ...T('Griffkraft, Trapez, Rumpf, Beine', 'Schwere Gewichte seitlich halten, Schultern hinten', 'Aufrecht mit kurzen, zügigen Schritten gehen', 'Wiederholungen = Schritte oder Sekunden') }),
  // ---------- Core ----------
  abwheel: side(['abs', 'back'], { sc: [.84, 92, 186], ...knee([52, 180], 8, 54), t: [74, 98], hand: [[118, 174], [176, 174]], elbow: 'anat', back: [mat], front: [fn((p, J) => wheel(J.W, 10, p * .5, 4) + dot(J.W, 3.4, '#f472b6'))],
    ...T('Bauch, Latissimus', 'Knien, Rolle unter den Schultern', 'Langsam nach vorn rollen, Bauch fest, kein Hohlkreuz', 'Nur so weit, wie der Rücken gerade bleibt') }),
  kneeraise: side(['abs'], { hip: [100, 118], t: [0, -8], hand: [104, 16], elbow: 'maxX', th: [2, 104], sh: [-8, 6], back: [line([60, 15], [150, 15], 4)],
    ...T('Bauch, Hüftbeuger', 'An der Stange hängen, Schultern aktiv', 'Knie Richtung Brust ziehen, Becken einrollen', 'Langsam absenken, nicht pendeln') }),
  lyingleg: side(['abs'], { hip: [92, 177], t: -90, th: [97, 176], sh: [95, 174], ft: p => lerp(140, 230, p), a: 90, f: 90, back: [mat],
    ...T('Unterer Bauch, Hüftbeuger', 'Rückenlage, Hände neben oder unter das Gesäß', 'Beine fast gestreckt bis zur Senkrechten heben', 'Nur so tief absenken, wie der untere Rücken am Boden bleibt') }),
  deadbug: side(['abs'], { sc: [.84, 164, 186], hip: [100, 176], t: -90, a: [180, 256], f: [180, 262], a2: 180, f2: 180, th: [178, 104], sh: [92, 100], th2: 178, sh2: 92, back: [mat],
    ...T('Tiefe Bauchmuskeln, Rumpfstabilität', 'Rückenlage, Arme senkrecht, Knie über der Hüfte', 'Gegenüberliegenden Arm und Bein langsam strecken', 'Unterer Rücken bleibt fest am Boden, dann Seite wechseln') }),
  climber: side(['abs', 'delt', 'quads'], { sc: [.94, 180, 186], hip: [86, 146], t: 66, hand: [130, 180], elbow: 'anat', ankle: [[20, 176], [92, 172]], ankle2: [[92, 172], [20, 176]], ft: 30, back: [mat],
    ...T('Bauch, Hüftbeuger, Schultern, Ausdauer', 'Liegestützposition, Hände unter den Schultern', 'Knie abwechselnd zügig Richtung Brust ziehen', 'Hüfte bleibt tief und ruhig') }),
  bicycle: side(['abs'], { hip: [98, 175], t: -58, a: 118, f: 236, th: [172, 118], sh: [66, 114], th2: [118, 172], sh2: [114, 66], back: [mat],
    ...T('Gerade und seitliche Bauchmuskeln', 'Rückenlage, Schulterblätter leicht angehoben', 'Ellbogen und gegenüberliegendes Knie zueinander führen', 'Langsam und kontrolliert, nicht am Nacken ziehen') }),
  situp: side(['abs'], { hip: [98, 177], t: [-88, -8], a: [70, 40], f: [196, 164], th: 144, sh: 26, back: [mat],
    ...T('Bauch, Hüftbeuger', 'Rückenlage, Knie angewinkelt, Füße am Boden', 'Wirbel für Wirbel aufrollen bis zum Sitzen', 'Langsam wieder abrollen') }),
  hollow: side(['abs'], { sc: [.74, 150, 186], hip: [92, 177], t: [-74, -70], th: [101, 104], sh: [100, 103], ft: 112, a: [252, 248], f: [252, 248], back: [mat],
    ...T('Bauch, tiefe Rumpfmuskulatur', 'Rückenlage, unterer Rücken fest am Boden', 'Schultern und gestreckte Beine leicht anheben', 'Position halten – Wiederholungen = Sekunden') }),
  pallof: side(['abs'], { hip: [96, 111], t: 2, ankle: [102, 182], ankle2: [92, 182], a: [-22, 86], f: [104, 90], back: [ground, line([60, 30], [60, 186])], front: [{ k: 'cable', from: [64, 78] }, { k: 'grip' }],
    ...T('Seitliche und tiefe Bauchmuskeln', 'Seitlich zum Kabelzug, Griff mit beiden Händen vor der Brust', 'Arme gerade nach vorn strecken und der Drehung widerstehen', 'Kurz halten, langsam zurück') }),
  woodchop: frontV(['obliques', 'delt'], { ...legsF(110, 116, 26), handBoth: [[128, 56], [74, 122]], back: [ground, line([178, 20], [178, 186])], front: [{ k: 'cable', from: [174, 28], hands: ['WR'] }, { k: 'grip', hands: ['WR'] }],
    ...T('Seitliche Bauchmuskeln, Schultern', 'Seitlich zum oberen Kabelzug, Griff mit beiden Händen', 'Diagonal zur gegenüberliegenden Hüfte ziehen, Rumpf dreht mit', 'Langsam zurück, Arme bleiben fast gestreckt') }),
};
/** Übungsname → Animation; wird in js/anim.js vor die allgemeinen Regeln gestellt */
export const EX_MAP = [
  [/flys von unten|low.?to.?high/i, 'lowfly'], [/(kurzhantel|dumbbell).*pullover/i, 'dbpullover'], [/landmine/i, 'landmine'], [/schrägbankdrücken \(maschine/i, 'chestpress'],
  [/good ?morning/i, 'goodmorning'], [/rack pull/i, 'deadlift'], [/sumo.*(kreuzheben|deadlift)/i, 'sumodl'], [/rudern auf der schrägbank|chest.?supported/i, 'chestrow'], [/invertiertes rudern|inverted row/i, 'invrow'],
  [/superman/i, 'superman'], [/rumänisch|romanian|\brdl\b/i, 'rdl'], [/dead hang|aushängen/i, 'deadhang'], [/power clean|umsetzen/i, 'powerclean'],
  [/push press/i, 'pushpress'], [/reverse flys? vorgebeugt/i, 'bentfly'], [/außenrotation|external rotation/i, 'extrot'],
  [/schrägbank-?curl|incline.*curl/i, 'inclinecurl'], [/spider/i, 'spidercurl'], [/bizepsmaschine/i, 'preacher'], [/bank-?dips|bench dip/i, 'benchdip'], [/wrist ?roller|handgelenkroller/i, 'wristroller'], [/reverse.*(handgelenk|wrist)/i, 'revwrist'], [/(handgelenk|wrist).*(kabel|cable)/i, 'cablewrist'], [/(handgelenk|wrist).*(hinter dem rücken|behind)/i, 'behindwrist'], [/handgelenk seitlich|radialabduktion|radial deviation/i, 'radial'],
  [/finger-?curl/i, 'fingercurl'], [/reverse curls? \(kabel|cable reverse curl/i, 'cablerevcurl'], [/zottman/i, 'zottman'], [/unterarmrotation|pronation|supination/i, 'wristrot'], [/handtrainer|gripper/i, 'gripper'], [/pinch|scheiben halten/i, 'pinch'], [/handgelenk|wrist/i, 'wristcurl'],
  [/sumo.*(kniebeuge|squat)/i, 'sumosquat'], [/bulgarian/i, 'bulgarian'], [/step-?up/i, 'stepup'], [/nordic/i, 'nordic'], [/glute bridge/i, 'glutebridge'], [/kickback.*(gesäß|glute)|glute.*kickback/i, 'cablekick'],
  [/pull-?through/i, 'pullthrough'], [/sissy/i, 'sissy'], [/beinbeuger stehend|standing leg curl/i, 'standcurl'], [/reverse hyper/i, 'revhyper'], [/wandsitz|wall sit/i, 'wallsit'], [/box jump/i, 'boxjump'],
  [/tibialis/i, 'tibialis'], [/schlitten|sled/i, 'sledpush'], [/kettlebell swing/i, 'kbswing'], [/thruster/i, 'thruster'], [/farmer/i, 'farmers'],
  [/ab wheel|bauchroller/i, 'abwheel'], [/knieheben|knee raise/i, 'kneeraise'], [/beinheben liegend|lying leg raise/i, 'lyingleg'], [/dead bug/i, 'deadbug'], [/mountain climber/i, 'climber'],
  [/bicycle/i, 'bicycle'], [/sit-?up/i, 'situp'], [/hollow/i, 'hollow'], [/pallof/i, 'pallof'], [/holzhacker|wood ?chop/i, 'woodchop'],
];
/** Namen für die Bildauswahl */
export const EX_LABEL = {
  lowfly: 'Kabel-Fly von unten', dbpullover: 'Pullover KH', landmine: 'Landmine Press', goodmorning: 'Good Morning', sumodl: 'Sumo-Kreuzheben', chestrow: 'Rudern Schrägbank', invrow: 'Invertiertes Rudern', superman: 'Superman', rdl: 'Rumän. Kreuzheben', deadhang: 'Dead Hang', powerclean: 'Power Clean',
  pushpress: 'Push Press', bentfly: 'Reverse Fly vorgebeugt', extrot: 'Außenrotation', inclinecurl: 'Schrägbank-Curl', spidercurl: 'Spider Curl', benchdip: 'Bank-Dips', wristcurl: 'Handgelenkcurl', revwrist: 'Reverse Handgelenkcurl', cablewrist: 'Handgelenkcurl Kabel', behindwrist: 'Handgelenkcurl hinten', fingercurl: 'Fingercurl', cablerevcurl: 'Reverse Curl Kabel', zottman: 'Zottman-Curl', wristrot: 'Unterarmrotation', radial: 'Handgelenk seitlich', wristroller: 'Wrist Roller', gripper: 'Handtrainer', pinch: 'Plate Pinch', sumosquat: 'Sumo-Kniebeuge', bulgarian: 'Bulgarian Split Squat', stepup: 'Step-up', nordic: 'Nordic Curl', glutebridge: 'Glute Bridge',
  cablekick: 'Kabel-Kickback', pullthrough: 'Pull-Through', sissy: 'Sissy Squat', standcurl: 'Beinbeuger stehend', revhyper: 'Reverse Hyper', wallsit: 'Wandsitzen', boxjump: 'Box Jump', tibialis: 'Tibialis Raise', sledpush: 'Schlitten', kbswing: 'Kettlebell Swing', thruster: 'Thruster', farmers: 'Farmers Walk',
  abwheel: 'Ab Wheel', kneeraise: 'Knieheben', lyingleg: 'Beinheben liegend', deadbug: 'Dead Bug', climber: 'Mountain Climber', bicycle: 'Bicycle Crunch', situp: 'Sit-up', hollow: 'Hollow Hold', pallof: 'Pallof Press', woodchop: 'Holzhacker',
};
