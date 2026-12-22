// Freunde (v2.43): Karte unter „Mehr“, Freunde-Fenster (Profil, Link, Anfragen, Freigaben) und Ansicht eines Freundes
import { S, save } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, ask, toast, chart, mountCharts, topSheet } from '../ui.js';
import { esc, fk, icon, fromKey, dk, longDate, monday, addDays } from '../util.js';
import { line, bars } from '../charts.js';
import { account, register, rename, deleteProfile, forget, loadState, cachedState, request, accept, decline, removeFriend, friendData, friendLink, takeFriendLink, publish, lastPublished, SHARE, socialReady, stateAge, lookup, validCode, unreadFrom, unreadCount, markRead, sendMsg, loadMsgs, rollStats, rollSum, ROLL, linkPush, loadUnread } from '../social.js';
import { isStandalone, pushId, pushSupported, enablePush } from '../push.js';

const ago = t => {
  if (!t) return 'noch nichts geteilt';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.round(m / 60)} h` : `vor ${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'Tag' : 'Tagen'}`;
};
let busy = false, err = '', gone = false;
async function refresh(rerender = refreshSheet) {
  if (!account()) return;
  const before = JSON.stringify(cachedState());
  try { await loadState(); err = ''; gone = false; if (rerender === render && JSON.stringify(cachedState()) === before) return; }
  catch (e) {
    if (e.code === 401) { gone = true; err = 'Der Server kennt dein Profil gerade nicht. Das kann nach einem Server-Update kurz vorkommen – versuch es später erneut. Wurde es gelöscht oder ist abgelaufen, kannst du ein neues anlegen.'; }
    else err = 'Server nicht erreichbar. Ist das Server-Update eingespielt?';
  }
  rerender();
}

/** Karte unter „Mehr“ */
export function friendsCard() {
  if (!socialReady()) return '';
  const a = account(), st = cachedState(), inc = st?.incoming?.length || 0, unr = unreadCount();
  if (a && (!st || stateAge() > 30000) && !busy) { busy = true; refresh(render).finally(() => { busy = false; }); }   // höchstens alle 30 s neu laden
  return `<div class="sec">Freunde</div>
    <button class="card li frcard" data-act="friendsOpen" style="width:100%;text-align:left">
      <span class="fr-ic">${icon('muscle')}</span>
      <div class="t"><b>${a ? `${st ? st.friends.length : '…'} ${st?.friends.length === 1 ? 'Freund' : 'Freunde'}` : 'Mit Freunden trainieren'}</b>
        <span>${a ? `Du bist „${esc(a.name)}“ · geteilt ${ago(lastPublished())}` : 'Freunde hinzufügen und gegenseitig Fortschritt, Bestwerte und Werte sehen'}</span></div>
      ${inc ? `<span class="pill frbadge">${inc} neu</span>` : unr ? `<span class="pill frbadge">${unr} ${unr === 1 ? 'Nachricht' : 'Nachrichten'}</span>` : `<span class="v">${icon('chevR')}</span>`}
    </button>`;
}

// ---------- Benachrichtigungen ----------
function notifyCard() {
  if (pushId()) return '';
  const body = !isStandalone() ? 'Öffne Lift über das Icon auf dem Home-Bildschirm, um Benachrichtigungen für neue Nachrichten einzuschalten (iOS 16.4 oder neuer).'
    : !pushSupported() ? 'Dieses Gerät unterstützt keine Benachrichtigungen für Web-Apps.' : '';
  return `<div class="card frnotify"><b>${icon('chat')} Benachrichtigung bei Nachrichten</b>
    <div class="mute small" style="margin:4px 0 10px">${body || 'Bekommst du eine Nachricht, erscheint sie auf dem Sperrbildschirm – auch wenn Lift geschlossen ist.'}</div>
    ${body ? '' : '<button class="btn primary sm" data-act="msgPushOn">Benachrichtigungen einschalten</button>'}</div>`;
}
A.msgPushOn = async () => {
  try { await enablePush(-1); await linkPush(true); toast('Benachrichtigungen für Nachrichten sind an'); refreshSheet(); render(); }
  catch (e) { toast(e.code === 'denied' ? 'Benachrichtigungen wurden nicht erlaubt – in den iPhone-Einstellungen bei Lift änderbar' : 'Einschalten hat nicht geklappt'); }
};

// ---------- Neue Nachrichten in der App ----------
// pro Freund die zuletzt gemeldete Nachrichtenzeit – bleibt über Neustarts (sonst käme der Hinweis bei jedem Öffnen erneut)
const SEEN = 'lift.social.seen';
const seenMap = () => { try { return JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; } catch (e) { return {}; } };
const setSeen = (id, t) => { const m = seenMap(); if (!(m[id] >= t)) { m[id] = t; try { localStorage.setItem(SEEN, JSON.stringify(m)); } catch (e) {} } };
let polling = false;
/** Nach neuen Nachrichten sehen: Zähler an der Tab-Leiste, Hinweis mit „Öffnen“. Zeichnet die Ansicht nur neu, wenn sich
 *  etwas geändert hat und gerade nichts eingegeben wird (sonst würde die Tastatur zuklappen). */
export async function pollMessages(full = false) {
  if (!account() || document.hidden || polling) return;
  polling = true;
  try {
    const before = unreadCount() + (cachedState()?.incoming?.length || 0);
    if (full || !cachedState()) await loadState();
    else { const u = await loadUnread().catch(() => null); if (u && u.stale) await loadState(); }
    updateBadge();
    const sm = seenMap(), fresh = (cachedState()?.friends || []).filter(f => unreadFrom(f) && (sm[f.id] || 0) < f.m);
    for (const f of fresh) setSeen(f.id, f.m);
    const inChat = topSheet()?.chat, show = fresh.filter(f => f.id !== inChat);
    if (show.length) { latest = show.sort((a, b) => b.m - a.m)[0].id; toast(show.length === 1 ? `Neue Nachricht von ${show[0].name}` : `${show.length} neue Nachrichten`, { label: 'Öffnen', act: 'chatLatest', ms: 7000 }); }
    const after = unreadCount() + (cachedState()?.incoming?.length || 0);
    const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if (after !== before && !typing && document.getElementById('modal').hidden) render();
  } catch (e) {} finally { polling = false; }
}
let latest = '';
A.chatLatest = () => { if (latest) A.chatOpen({ id: latest }); };
export function updateBadge() {
  const b = document.querySelector('nav [data-tab=more]'); if (!b) return;
  const n = unreadCount() + (cachedState()?.incoming?.length || 0);
  let el = b.querySelector('.navbadge');
  if (!n) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('span'); el.className = 'navbadge'; b.appendChild(el); }
  el.textContent = n > 9 ? '9+' : String(n); b.setAttribute('aria-label', `Mehr, ${n} neu`);
}
/** Aus einer Benachrichtigung geöffnet (?chat=<id>): Chat direkt öffnen */
export async function openChatFromUrl() {
  const id = new URLSearchParams(location.search).get('chat');
  if (!id || !/^[0-9a-f]{12}$/.test(id) || !account()) return;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  try { await loadState(); } catch (e) {}
  A.chatOpen({ id });
}

// ---------- Freunde-Fenster ----------
const fView = () => {
  const a = account(), st = cachedState();
  if (!a) return `${sheetHead('Freunde')}
    <div class="card"><b>So funktioniert's</b>
      <div class="mute small mt">Leg ein Profil mit deinem Namen an und schick deinen Freundes-Link weiter. Wer ihn öffnet, schickt dir eine Anfrage – erst wenn du sie bestätigst, seht ihr gegenseitig euren Stand. Was geteilt wird, stellst du selbst ein; Freunde kannst du jederzeit entfernen.</div></div>
    ${err ? `<div class="card" style="border-color:color-mix(in srgb,var(--warn) 50%,transparent);color:var(--warn)">${esc(err)}</div>` : ''}
    <label class="mute small" for="socName" style="display:block;margin:4px 4px 6px">Dein Name für Freunde</label>
    <input id="socName" class="field" type="text" maxlength="30" autocomplete="nickname" placeholder="z. B. Jonas">
    <button class="btn primary mt" data-act="socRegister">Profil anlegen</button>`;
  const row = (f, acts) => `<div class="li"><span class="fr-av">${esc((f.name || '?').slice(0, 1).toUpperCase())}</span><div class="t"><b>${esc(f.name)}</b>${f.t !== undefined ? `<span>geteilt ${ago(f.t)}</span>` : ''}</div>${acts}</div>`;
  return `${sheetHead('Freunde', `<button class="ic" data-act="socReload" aria-label="Aktualisieren">${icon('down')}</button>`)}
    ${err ? `<div class="card" style="border-color:color-mix(in srgb,var(--warn) 50%,transparent);color:var(--warn)">${esc(err)}${gone ? '<button class="btn sm mt" data-act="socForget">Neues Profil anlegen</button>' : ''}</div>` : ''}
    <div class="card"><div class="row between"><div><b>${esc(a.name)}</b><div class="mute small">Dein Stand wurde ${ago(lastPublished())} geteilt</div></div><button class="btn sm" style="width:auto" data-act="socRename">Name</button></div>
      <button class="btn primary mt" data-act="socShare">${icon('plus')} Freund einladen (Link teilen)</button>
      ${st?.friends?.length ? `<button class="btn mt" data-act="rankOpen">${icon('trophy')} Wochen-Ranking</button>` : ''}
      <div class="row between mt"><span class="mute small">Dein Freundescode</span><button class="pill frcode" data-act="socCopyCode">${esc(a.id)}</button></div></div>
    <div class="card"><b>Freundescode eingeben</b><div class="mute small" style="margin:2px 0 8px">Hat dir jemand einen Code geschickt? Hier einfügen – das klappt immer, auch wenn sich der Link im Browser statt in der App geöffnet hat.</div>
      <div class="searchrow"><input id="socCode" class="field" type="text" maxlength="14" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="12-stelliger Code"><button class="btn primary" style="width:auto" data-act="socAddCode">Senden</button></div></div>
    ${notifyCard()}
    ${st?.incoming?.length ? `<div class="sec">Anfragen</div><div class="card list" style="padding:2px 14px">${st.incoming.map(f => `<div class="frreq">${row(f, '')}<div class="grid2"><button class="btn sm primary" style="margin:0" data-act="socAccept" data-id="${esc(f.id)}">Annehmen</button><button class="btn sm" style="margin:0" data-act="socDecline" data-id="${esc(f.id)}">Ablehnen</button></div></div>`).join('')}</div>` : ''}
    <div class="sec">Deine Freunde</div>
    <div class="card list" style="padding:2px 14px">${!st ? '<div class="mute small" style="padding:12px 0">Lädt …</div>' : st.friends.length ? st.friends.map(f => `<div class="li frrow"><button class="frmain" data-act="friendView" data-id="${esc(f.id)}"><span class="fr-av">${esc(f.name.slice(0, 1).toUpperCase())}</span><div class="t"><b>${esc(f.name)}</b><span>${unreadFrom(f) ? '<b class="frnew">Neue Nachricht</b>' : `geteilt ${ago(f.t)}`}</span></div></button><button class="ic frchat ${unreadFrom(f) ? 'on' : ''}" data-act="chatOpen" data-id="${esc(f.id)}" aria-label="Nachricht an ${esc(f.name)}">${icon('chat')}</button><button class="ic frdel" data-act="friendDel" data-id="${esc(f.id)}" aria-label="${esc(f.name)} entfernen">${icon('x')}</button></div>`).join('')
      : '<div class="mute small" style="padding:12px 0">Noch keine Freunde. Teile deinen Link – sobald du eine Anfrage bestätigst, erscheint die Person hier.</div>'}</div>
    ${st?.outgoing?.length ? `<div class="sec">Gesendete Anfragen</div><div class="card list" style="padding:2px 14px">${st.outgoing.map(f => row(f, `<button class="btn sm" style="width:auto;margin:0" data-act="socDecline" data-id="${esc(f.id)}">Zurückziehen</button>`)).join('')}</div>` : ''}
    <div class="sec">Das sehen deine Freunde</div>
    <div class="card" style="padding:2px 16px">${SHARE.map(([k, l, h]) => `<div class="cfgrow"><span>${l}<small>${h}</small></span><button class="tgl ${S.share[k] ? 'on' : ''}" role="switch" aria-checked="${S.share[k]}" data-act="socShareSet" data-k="${k}"><i></i></button></div>`).join('')}</div>
    <div class="mute tiny" style="padding:4px 6px 10px">Dein Stand wird beim Öffnen und Verlassen der App aktualisiert, wenn sich etwas geändert hat. Zugangsdaten bleiben nur auf diesem Gerät (nicht im Backup) – auf einem neuen Gerät legst du ein neues Profil an. Geteilte Daten verfallen auf dem Server nach 90 Tagen ohne Aktualisierung, ungenutzte Profile nach gut einem Jahr.</div>
    <button class="btn ghost" data-act="socDelete" style="color:var(--warn)">Profil und geteilte Daten löschen</button>`;
};
A.friendsOpen = () => { err = ''; openSheet(fView); refresh(); };
A.socReload = () => { refresh(); publish().then(ok => ok && refreshSheet()).catch(() => {}); };
A.socRegister = async () => {
  const n = (document.getElementById('socName')?.value || '').trim();
  if (!n) return toast('Bitte einen Namen eingeben');
  try { await register(n); err = ''; await refresh(); toast('Profil angelegt – lade jetzt Freunde ein'); render(); }
  catch (e) { err = 'Profil konnte nicht angelegt werden. Ist das Server-Update eingespielt?'; refreshSheet(); }
};
A.socRename = () => openSheet(() => `${sheetHead('Name ändern')}<input id="socName2" class="field" type="text" maxlength="30" value="${esc(account()?.name || '')}"><button class="btn primary mt" data-act="socRenameOk">Speichern</button>`);
A.socRenameOk = async () => {
  const n = (document.getElementById('socName2')?.value || '').trim(); if (!n) return;
  try { await rename(n); closeSheet(); await refresh(); render(); } catch (e) { toast('Name konnte nicht geändert werden'); }
};
A.socShare = async () => {
  const url = friendLink(), text = `Lass uns in Lift unsere Trainings teilen! Öffne den Link – oder gib in Lift unter „Mehr → Freunde“ meinen Freundescode ${account()?.id || ''} ein:`;
  try { if (navigator.share) { await navigator.share({ title: 'Lift – Freundes-Link', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link kopiert – schick ihn per Nachricht weiter'); } catch (e) { toast(url, { long: true }); }
};
const act = (fn, msg) => async d => { try { await fn(d.id); toast(msg); } catch (e) { toast('Hat nicht geklappt – bitte später erneut versuchen'); } await refresh(); render(); };
A.socAccept = act(accept, 'Ihr seid jetzt Freunde');
A.socForget = async () => {
  if (!(await ask('Neues Profil anlegen? Das bisherige Profil wird auf diesem Gerät vergessen; Freunde musst du neu hinzufügen.', 'Neu anlegen', true))) return;
  forget(); err = ''; gone = false; refreshSheet(); render();
};
A.socCopyCode = async () => { const id = account()?.id || ''; try { await navigator.clipboard.writeText(id); toast('Freundescode kopiert'); } catch (e) { toast('Dein Code: ' + id, { ms: 6000 }); } };
A.socAddCode = async () => {
  const c = (document.getElementById('socCode')?.value || '').trim().toLowerCase();
  if (!validCode(c)) return toast('Der Code hat 12 Zeichen (0–9, a–f)');
  if (c === account()?.id) return toast('Das ist dein eigener Code');
  await confirmAndSend({ id: c, name: '' });
};
A.socDecline = act(decline, 'Erledigt');
A.socShareSet = d => { S.share[d.k] = !S.share[d.k]; save(); refreshSheet(); publish(true).catch(() => {}); };
A.socDelete = async () => {
  if (!(await ask('Profil löschen? Deine Freundschaften und alle geteilten Daten werden vom Server entfernt. Deine Trainingsdaten auf diesem Gerät bleiben.', 'Löschen', true))) return;
  try { await deleteProfile(); } catch (e) { if (e.code !== 401) return toast('Löschen hat nicht geklappt – bitte später erneut'); forget(); }
  closeSheet(); render(); toast('Profil gelöscht');
};

// ---------- Freundes-Link geöffnet ----------
export async function handleFriendLink() {
  const l = takeFriendLink(); if (!l) return;
  const a = account();
  if (a && l.id === a.id) return toast('Das ist dein eigener Freundes-Link');
  let name = ''; try { name = (await lookup(l.id)).name || ''; } catch (e) { if (e.code === 404) return toast('Diesen Freundes-Link gibt es nicht (mehr)'); }
  const who = name ? `„${name}“` : l.name ? `„${l.name}“ (Name laut Link)` : 'diese Person';
  // iPhone: Links öffnen Safari, nicht die App vom Home-Bildschirm – die hat einen eigenen Datenstand
  const hint = isStandalone() ? '' : ` Hinweis: Der Link wurde im Browser geöffnet. Nutzt du Lift über den Home-Bildschirm, öffne dort „Mehr → Freunde“ und gib den Freundescode ${l.id} ein – sonst landet die Freundschaft hier im Browser.`;
  if (!a) {
    if (!(await ask(`${who} möchte mit dir in Lift befreundet sein. Dafür legst du zuerst ein Profil mit deinem Namen an.${hint}`, 'Profil anlegen'))) return;
    pending = l; A.friendsOpen(); return;
  }
  if (!(await ask(`Freundschaftsanfrage an ${who} senden? Erst wenn bestätigt wird, seht ihr gegenseitig euren Stand.${hint}`, 'Anfrage senden'))) return;
  await sendRequest(l);
}
/** Code eingegeben: Namen nachschlagen, nachfragen, senden */
async function confirmAndSend(l) {
  let name = ''; try { name = (await lookup(l.id)).name || ''; } catch (e) { return toast(e.code === 404 ? 'Zu diesem Code gibt es kein Profil' : 'Server nicht erreichbar'); }
  if (!(await ask(`Freundschaftsanfrage an „${name}“ senden?`, 'Anfrage senden'))) return;
  await sendRequest(l);
}
let pending = null;
async function sendRequest(l) {
  try { const j = await request(l.id); toast(j.status === 'friends' ? `Ihr seid jetzt Freunde mit ${j.name}` : `Anfrage an ${j.name} gesendet`); }
  catch (e) { toast(e.code === 404 ? 'Diesen Freundes-Link gibt es nicht (mehr)' : 'Anfrage konnte nicht gesendet werden'); }
  await refresh(); render();
}
// Nach dem Anlegen des Profils eine wartende Anfrage aus einem Link senden
const _reg = A.socRegister;
A.socRegister = async () => { await _reg(); if (pending && account()) { const l = pending; pending = null; await sendRequest(l); } };

// ---------- Ansicht eines Freundes ----------
let fr = null;
A.friendView = async d => {
  fr = { id: d.id, loading: true };
  openSheet(frView, { mounted: sh => mountCharts(sh) });
  try { fr = { id: d.id, ...(await friendData(d.id)) }; } catch (e) { fr = { id: d.id, error: e.code === 403 ? 'Ihr seid nicht mehr befreundet.' : 'Konnte nicht geladen werden.' }; }
  refreshSheet();
};
/** Direkt aus der Liste entfernen (mit Rückfrage) */
A.friendDel = async d => {
  const f = (cachedState()?.friends || []).find(x => x.id === d.id), name = f ? f.name : 'Freund';
  if (!(await ask(`${name} entfernen? Ihr seht danach gegenseitig nichts mehr. Später könnt ihr euch wieder neu hinzufügen.`, 'Entfernen', true))) return;
  try { await removeFriend(d.id); } catch (e) { return toast('Entfernen hat nicht geklappt – bitte später erneut'); }
  await refresh(); render(); toast(`${name} entfernt`);
};
A.friendRemove = async () => {
  if (!(await ask(`${fr.name || 'Freund'} entfernen? Ihr seht danach gegenseitig nichts mehr.`, 'Entfernen', true))) return;
  try { await removeFriend(fr.id); } catch (e) { return toast('Entfernen hat nicht geklappt – bitte später erneut'); }
  closeSheet(); await refresh(); render(); toast('Freund entfernt');
};
const kpi = (v, l) => `<div class="kpi"><span>${l}</span><b>${v}</b></div>`;
const dshort = t => new Date(t).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
function frView() {
  try { return frViewInner(); } catch (e) { console.error(e); return `${sheetHead('Freund')}<div class="card empty">Die Daten konnten nicht angezeigt werden.</div>`; }
}
function frViewInner() {
  if (!fr || fr.loading) return `${sheetHead('Freund')}<div class="card empty">Lädt …</div>`;
  if (fr.error) return `${sheetHead('Freund')}<div class="card empty">${esc(fr.error)}</div>`;
  const s = fr.snap, name = fr.name || s?.name || 'Freund';
  const head = sheetHead(name);
  if (!s) return `${head}<div class="card empty">${esc(name)} hat noch nichts geteilt.</div><button class="btn ghost" data-act="friendRemove" style="color:var(--warn)">Freund entfernen</button>`;
  const out = [`${head}<div class="mute small" style="margin:-4px 4px 10px">Stand ${ago(fr.t)}${s.sickToday ? ' · heute krank' : ''}</div>`];
  const t = s.train;
  if (t) {
    out.push(`<div class="card"><div class="row between"><div><b style="font-size:20px">Level ${fk(t.level, 0)}</b><div class="mute small">${esc(t.title)} · Rang ${esc(t.rank)}</div></div><span class="pill">${fk(t.badges, 0)}/${fk(t.badgesMax, 0)} Abzeichen</span></div>
      <div class="kpis mt">${kpi(`${fk(t.streak, 0)} ${t.streak === 1 ? 'Tag' : 'Tage'}`, 'Serie')}${kpi(fk(t.total, 0), 'Trainings')}${kpi(`${fk(t.best, 0)} ${t.best === 1 ? 'Tag' : 'Tage'}`, 'Beste Serie')}</div></div>`);
    out.push(`<div class="card"><h3>Trainings pro Woche</h3>${chart('frw', w => bars(t.weeks.map(x => x.n), t.weeks.map(x => fromKey(x.d).getDate() + '.' + (fromKey(x.d).getMonth() + 1) + '.'), { w, h: 150, color: '#a3e635', fmt: v => fk(v, 0) }))}</div>`);
    if (t.last.length) out.push(`<div class="sec">Letzte Trainings</div>${t.last.map(w => `<details class="card"><summary class="row"><div class="grow"><b>${esc(w.plan)}</b> <span class="mute small">· ${dshort(w.d)}</span>
        <div class="mute small">${fk(w.min, 0)} min · ${fk(w.sets, 0)} Sätze · ${fk(w.vol, 0)} kg</div></div></summary>
        <div class="list mt">${w.ex.map(e => `<div class="li"><div class="t"><b>${esc(e.n)}</b><span>${fk(e.s, 0)} Sätze · bester Satz ${esc(e.top)}</span></div></div>`).join('')}</div></details>`).join('')}`);
  }
  if (s.pr?.length) out.push(`<div class="sec">Bestwerte</div><div class="card list" style="padding:2px 14px">${s.pr.map(p => `<div class="li"><div class="t"><b>${esc(p.n)}</b><span>${esc(p.top)} · ${dshort(p.d)}</span></div><span class="v" style="color:var(--text)">${fk(p.e1, 1)} kg <small class="mute">1RM</small></span></div>`).join('')}</div>`);
  if (s.body) {
    const pts = s.body.bw.map(([d, kg]) => ({ x: fromKey(d).getTime(), y: kg })), lastM = s.body.meas[s.body.meas.length - 1];
    out.push(`<div class="card"><h3>Körpergewicht${pts.length ? ` · ${fk(pts[pts.length - 1].y, 1)} kg` : ''}</h3>${pts.length >= 2 ? chart('frbw', w => line(pts, { w, h: 170, color: '#60a5fa', unit: 'kg' })) : '<div class="mute small">Noch zu wenige Einträge.</div>'}
      ${lastM ? `<div class="mute small mt">Maße vom ${fromKey(lastM.d).toLocaleDateString('de-DE')}: ${[['waist', 'Taille'], ['hip', 'Hüfte'], ['chest', 'Brust'], ['arm', 'Arm'], ['thigh', 'Oberschenkel']].filter(([k]) => lastM[k] != null).map(([k, l]) => `${l} ${fk(lastM[k], 1)} cm`).join(' · ')}</div>` : ''}</div>`);
  }
  if (s.food) {
    const f = s.food, logged = f.days.filter(d => d.kcal > 0), avg = k => logged.length ? Math.round(logged.reduce((a, d) => a + d[k], 0) / logged.length) : 0;
    out.push(`<div class="card"><h3>Ernährung · ${esc(f.mode)}</h3><div class="mute small" style="margin-top:-6px">Ziel ${fk(f.goal.kcal, 0)} kcal · ${fk(f.goal.p, 0)} g Protein</div>
      ${chart('frkc', w => bars(f.days.map(d => d.kcal), f.days.map(d => fromKey(d.d).getDate() + '.'), { w, h: 160, color: '#fbbf24', goal: f.goal.kcal }))}
      ${logged.length ? `<div class="kpis mt">${kpi(fk(avg('kcal'), 0), 'Ø kcal')}${kpi(fk(avg('p'), 0) + ' g', 'Ø Protein')}${kpi(`${fk(logged.length, 0)}/14`, 'Tage erfasst')}</div>` : '<div class="mute small mt">In den letzten 14 Tagen nichts erfasst.</div>'}</div>`);
  }
  if (!t && !s.pr && !s.body && !s.food) out.push(`<div class="card empty">${esc(name)} teilt gerade keine Werte.</div>`);
  out.splice(1, 0, `<button class="btn primary" style="margin:0 0 12px" data-act="chatOpen" data-id="${esc(fr.id)}">${icon('chat')} Nachricht schreiben</button>`);
  out.push(`<button class="btn ghost" data-act="friendRemove" style="color:var(--warn)">Freund entfernen</button>`);
  return out.join('');
}

// ---------- Nachrichten ----------
let chat = null, chatTimer = null;
const drafts = {};   // Entwürfe je Freund (bleiben beim Schließen des Chats erhalten)
const tfmt = t => { const d = new Date(t), today = dk(); return (dk(d) === today ? '' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' }) + ' ') + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); };
const chatListHtml = c => c.error ? `<div class="card empty">${esc(c.error)}</div>` : c.loading ? '<div class="card empty">Lädt …</div>'
  : c.msgs.length ? c.msgs.map(m => `<div class="msg ${m.me ? 'me' : ''}"><div class="bub">${esc(m.x)}</div><span>${m.pending ? 'wird gesendet …' : tfmt(m.t)}</span></div>`).join('')
  : `<div class="card empty">Noch keine Nachrichten. Schreib ${esc(c.name || 'deinem Freund')} etwas – z. B. zum nächsten Training.</div>`;
function chatView() {
  const c = chat; if (!c) return '';
  return `${sheetHead(c.name || 'Nachrichten')}<div class="mute tiny" style="padding:0 4px 6px">Nachrichten sehen nur ihr beide. Der Verlauf wird gelöscht, wenn einer die Freundschaft beendet.</div>
    <div class="chatlist" id="chatList">${chatListHtml(c)}</div>
    <div class="chatin"><textarea id="chatText" class="field" rows="2" maxlength="500" placeholder="Nachricht …" aria-label="Nachricht">${esc(drafts[c.id] || '')}</textarea>
      <button class="btn primary" style="width:auto" data-act="chatSend" ${c.error ? 'disabled' : ''} aria-label="Senden">${icon('up')}</button></div>`;
}
const sheetEl = () => document.getElementById('sheet');
const atBottom = () => { const sh = sheetEl(); return !sh || sh.scrollHeight - sh.scrollTop - sh.clientHeight < 80; };
const toBottom = () => { const sh = sheetEl(); if (sh) sh.scrollTop = sh.scrollHeight; };
/** Nur die Nachrichtenliste neu zeichnen – Eingabefeld, Fokus und Tastatur bleiben unberührt */
function paintChat(forceBottom) {
  const el = document.getElementById('chatList'); if (!el || !chat) return;
  const stick = forceBottom || atBottom(); el.innerHTML = chatListHtml(chat);
  const btn = sheetEl()?.querySelector('[data-act=chatSend]'); if (btn) btn.disabled = !!chat.error;
  if (stick) toBottom();
}
async function chatLoad(quiet) {
  const id = chat?.id; if (!id) return;
  try {
    const j = await loadMsgs(id); if (chat?.id !== id) return;
    const before = chat.msgs.filter(m => !m.pending).length, first = chat.loading;
    Object.assign(chat, { loading: false, error: '', name: j.name || chat.name, msgs: j.msgs });
    const last = j.msgs.filter(m => !m.me).pop(); if (last) { markRead(id, last.t); setSeen(id, last.t); updateBadge(); }
    if (first || j.msgs.length !== before) paintChat(first);
  } catch (e) { if (chat?.id !== id || quiet) return; chat.loading = false; chat.error = e.code === 403 ? 'Ihr seid nicht mehr befreundet.' : 'Nachrichten konnten nicht geladen werden.'; paintChat(true); }
}
A.chatOpen = d => {
  const f = (cachedState()?.friends || []).find(x => x.id === d.id);
  chat = { id: d.id, name: f?.name || fr?.name || '', loading: true, msgs: [] };
  openSheet(chatView, { chat: d.id, mounted: sh => { const ta = sh.querySelector('#chatText'); if (ta) ta.addEventListener('input', () => { drafts[d.id] = ta.value; }); setTimeout(toBottom, 0); } });
  chatLoad(false);
  clearInterval(chatTimer);
  chatTimer = setInterval(() => {   // solange der Chat offen ist, alle 8 s nachsehen
    const top = topSheet();
    if (!chat || !top) { clearInterval(chatTimer); chatTimer = null; render(); return; }
    if (top.chat !== chat.id || document.hidden) return;
    chatLoad(true);
  }, 8000);
};
A.chatSend = async () => {
  const ta = document.getElementById('chatText'), x = (ta?.value || '').trim(), id = chat?.id;
  if (!x || !id) return;
  ta.value = ''; drafts[id] = '';
  chat.msgs.push({ t: Date.now(), x, me: true, pending: true }); paintChat(true);
  try { await sendMsg(id, x); await chatLoad(true); paintChat(true); }
  catch (e) {
    if (chat?.id === id) { chat.msgs = chat.msgs.filter(m => !m.pending); paintChat(true); const f = document.getElementById('chatText'); if (f && !f.value) { f.value = x; drafts[id] = x; } }
    toast(e.code === 429 ? 'Tageslimit für Nachrichten erreicht (50 pro Tag)' : e.code === 403 ? 'Ihr seid nicht mehr befreundet' : 'Senden hat nicht geklappt');
  }
};

// ---------- Wochen-Ranking ----------
const RK = [
  ['total', 'Verbrannt', 'kcal Kraft + Cardio', v => fk(v, 0) + ' kcal'],
  ['str', 'Kraft', 'kcal im Krafttraining', v => fk(v, 0) + ' kcal'],
  ['cardio', 'Cardio', 'kcal im Cardio', v => fk(v, 0) + ' kcal'],
  ['steps', 'Schritte', 'Schritte in den letzten 7 Tagen', (v, w) => `${fk(v, 0)} <small class="mute">≈ ${fk(w.stepKcal || 0, 0)} kcal</small>`],
  ['goalDays', 'Ziel getroffen', 'Tage mit kcal im Ziel (±10 %)', (v, w) => `${fk(v, 0)} <small class="mute">von ${fk(w.ofDays || 0, 0)} Tagen</small>`],
  ['ex', 'Übungen', 'bester Satz je Übung (1RM-Schätzung)', null],
];
let rk = null, rkTimer = null;
/** Werte aller laden; eigene kommen direkt vom Gerät */
async function rankLoad() {
  const friends = (cachedState()?.friends || []).slice(0, 40), old = rk.people;
  const res = await Promise.all(friends.map(f => friendData(f.id).then(d => ({ id: f.id, name: d.name || f.name, roll: d.snap?.roll || null, week: d.snap?.week || null }))
    .catch(() => old.find(p => p.id === f.id) || { id: f.id, name: f.name })));   // kurz offline: letzten Stand behalten
  rk.people = [{ name: 'Du', me: true, roll: rollStats() }, ...res]; rk.loading = false;
}
A.rankOpen = async () => {
  rk = { cat: rk?.cat || 'total', loading: true, people: [] };
  openSheet(rankView, { rank: true });
  publish().catch(() => {});   // eigenen Stand für die anderen aktualisieren (nur bei Änderung, gedrosselt)
  await rankLoad(); if (topSheet()?.rank) refreshSheet();
  clearInterval(rkTimer);
  rkTimer = setInterval(async () => {   // solange das Ranking offen ist: jede Minute aktualisieren
    if (!topSheet()?.rank) { clearInterval(rkTimer); rkTimer = null; return; }
    if (document.hidden) return;
    const x = document.querySelector('.rkchips')?.scrollLeft || 0;
    await rankLoad(); if (!topSheet()?.rank) return;
    refreshSheet(); const c = document.querySelector('.rkchips'); if (c) c.scrollLeft = x;
  }, 60000);
};
A.rankCat = d => { rk.cat = d.v; refreshSheet(); document.querySelector('.rkchips .chip.on')?.scrollIntoView({ inline: 'center', block: 'nearest' }); };
function rankView() {
  const day = k => fromKey(k).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
  const head = `${sheetHead('Wochen-Ranking')}<div class="mute small" style="margin:-4px 4px 10px">Letzte 7 Tage · ${day(dk(addDays(new Date(), -(ROLL - 1))))} – ${day(dk())} · läuft jeden Tag mit</div>
    <div class="chips rkchips">${RK.map(([k, l]) => `<button class="chip ${rk.cat === k ? 'on' : ''}" data-act="rankCat" data-v="${k}">${l}</button>`).join('')}</div>`;
  if (rk.loading) return head + '<div class="card empty">Lädt die Werte deiner Freunde …</div>';
  // Freunde mit älterer Version teilen nur Werte seit Montag – bis zu deren Update so anzeigen und kennzeichnen
  const wk = dk(monday(new Date()));
  const people = rk.people.map(p => p.roll ? { ...p, w: rollSum(p.roll) } : { ...p, w: p.week && p.week.wk === wk ? p.week : null, old: true });
  // Gleichstand → gleicher Platz; Medaille nur bei einem Wert über 0 und mindestens zwei Personen
  const rows = (list, fmt, val) => { let place = 0, prev = null;
    return list.map((p, i) => { const v = val(p); if (v !== prev) { place = i + 1; prev = v; }
      const m = v > 0 && place <= 3 && list.length > 1 ? ` m${place - 1}` : '';
      return `<div class="li rkrow ${p.me ? 'me' : ''}"><span class="rkpos${m}">${place}</span><div class="t"><b>${esc(p.name)}</b>${p.old ? '<span>seit Montag (ältere App-Version)</span>' : ''}</div><span class="v">${fmt(p)}</span></div>`; }).join(''); };
  const missing = l => { const me = l.find(p => p.me), others = l.filter(p => !p.me);
    return (others.length ? `<div class="mute tiny" style="padding:8px 4px 0">Keine Werte in den letzten 7 Tagen: ${others.map(p => esc(p.name)).join(', ')} – teilt nichts in dieser Kategorie oder hat die App länger nicht geöffnet.</div>` : '')
      + (me ? '<div class="mute tiny" style="padding:6px 4px 0">Du bist hier nicht dabei, weil du diese Kategorie nicht teilst (Freunde → „Das sehen deine Freunde“).</div>' : ''); };
  if (rk.cat !== 'ex') {
    const [k, , desc, fmt] = RK.find(x => x[0] === rk.cat);
    const has = people.filter(p => p.w?.[k] != null).sort((a, b) => b.w[k] - a.w[k]), no = people.filter(p => p.w?.[k] == null);
    return head + `<div class="mute small" style="margin:0 4px 6px">${desc}</div><div class="card list" style="padding:2px 14px">${has.length ? rows(has, p => fmt(p.w[k], p.w), p => p.w[k]) : '<div class="mute small" style="padding:12px 0">Noch keine Werte in den letzten 7 Tagen.</div>'}</div>${missing(no)}`;
  }
  // Übungen: alle Übungen der letzten 7 Tage – zuerst die, die mehrere gemacht haben, dann die übrigen
  // Gruppierung unabhängig von Groß-/Kleinschreibung und Leerzeichen; je Person nur der beste Eintrag einer Übung
  const norm = n => n.toLocaleLowerCase('de-DE').replace(/\s+/g, ' ').trim(), by = {}, label = {};
  people.forEach((p, i) => { for (const e of p.w?.ex || []) {
    const k = norm(e.n); if (!k) continue; label[k] = label[k] || e.n.trim();
    const l = by[k] = by[k] || [], old = l.find(x => x.i === i);
    if (!old) l.push({ ...p, i, e }); else if (e.e1 > old.e.e1) old.e = e;
  } });
  const no = missing(people.filter(p => !p.w?.ex)), names = Object.keys(by).sort((a, b) => by[b].length - by[a].length || label[a].localeCompare(label[b], 'de'));
  if (!names.length) return head + `<div class="card empty">In den letzten 7 Tagen hat noch niemand eine Übung trainiert.</div>${no}`;
  const card = n => `<div class="card list rkexc" style="padding:10px 14px 2px"><b>${esc(label[n])}</b>${rows(by[n].sort((a, b) => b.e.e1 - a.e.e1), p => `${esc(p.e.top)} <small class="mute">${fk(p.e.e1, 1)} kg 1RM</small>`, p => p.e.e1)}</div>`;
  const both = names.filter(n => by[n].length > 1), one = names.filter(n => by[n].length === 1);
  return head + `<div class="mute small" style="margin:0 4px 6px">Bester Satz je Übung (Gewicht × Wiederholungen), sortiert nach geschätztem 1RM</div>
    ${both.length ? `<div class="sec">Von mehreren trainiert</div>${both.map(card).join('')}` : ''}
    ${one.length ? `<div class="sec">Nur von einer Person trainiert</div>${one.map(card).join('')}` : ''}${no}`;
}
