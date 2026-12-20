// Freunde (v2.43): Karte unter „Mehr“, Freunde-Fenster (Profil, Link, Anfragen, Freigaben) und Ansicht eines Freundes
import { S, save } from '../store.js';
import { A, render, openSheet, refreshSheet, closeSheet, sheetHead, ask, toast, chart, mountCharts } from '../ui.js';
import { esc, fk, icon, fromKey, dk, longDate } from '../util.js';
import { line, bars } from '../charts.js';
import { account, register, rename, deleteProfile, forget, loadState, cachedState, request, accept, decline, removeFriend, friendData, friendLink, takeFriendLink, publish, lastPublished, SHARE, socialReady, stateAge, lookup, validCode } from '../social.js';
import { isStandalone } from '../push.js';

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
  const a = account(), st = cachedState(), inc = st?.incoming?.length || 0;
  if (a && (!st || stateAge() > 30000) && !busy) { busy = true; refresh(render).finally(() => { busy = false; }); }   // höchstens alle 30 s neu laden
  return `<div class="sec">Freunde</div>
    <button class="card li frcard" data-act="friendsOpen" style="width:100%;text-align:left">
      <span class="fr-ic">${icon('muscle')}</span>
      <div class="t"><b>${a ? `${st ? st.friends.length : '…'} ${st?.friends.length === 1 ? 'Freund' : 'Freunde'}` : 'Mit Freunden trainieren'}</b>
        <span>${a ? `Du bist „${esc(a.name)}“ · geteilt ${ago(lastPublished())}` : 'Freunde hinzufügen und gegenseitig Fortschritt, Bestwerte und Werte sehen'}</span></div>
      ${inc ? `<span class="pill frbadge">${inc} neu</span>` : `<span class="v">${icon('chevR')}</span>`}
    </button>`;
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
      <div class="row between mt"><span class="mute small">Dein Freundescode</span><button class="pill frcode" data-act="socCopyCode">${esc(a.id)}</button></div></div>
    <div class="card"><b>Freundescode eingeben</b><div class="mute small" style="margin:2px 0 8px">Hat dir jemand einen Code geschickt? Hier einfügen – das klappt immer, auch wenn sich der Link im Browser statt in der App geöffnet hat.</div>
      <div class="searchrow"><input id="socCode" class="field" type="text" maxlength="14" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="12-stelliger Code"><button class="btn primary" style="width:auto" data-act="socAddCode">Senden</button></div></div>
    ${st?.incoming?.length ? `<div class="sec">Anfragen</div><div class="card list" style="padding:2px 14px">${st.incoming.map(f => `<div class="frreq">${row(f, '')}<div class="grid2"><button class="btn sm primary" style="margin:0" data-act="socAccept" data-id="${esc(f.id)}">Annehmen</button><button class="btn sm" style="margin:0" data-act="socDecline" data-id="${esc(f.id)}">Ablehnen</button></div></div>`).join('')}</div>` : ''}
    <div class="sec">Deine Freunde</div>
    <div class="card list" style="padding:2px 14px">${!st ? '<div class="mute small" style="padding:12px 0">Lädt …</div>' : st.friends.length ? st.friends.map(f => `<div class="li frrow"><button class="frmain" data-act="friendView" data-id="${esc(f.id)}"><span class="fr-av">${esc(f.name.slice(0, 1).toUpperCase())}</span><div class="t"><b>${esc(f.name)}</b><span>geteilt ${ago(f.t)}</span></div></button><button class="ic frdel" data-act="friendDel" data-id="${esc(f.id)}" aria-label="${esc(f.name)} entfernen">${icon('x')}</button></div>`).join('')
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
  out.push(`<button class="btn ghost" data-act="friendRemove" style="color:var(--warn)">Freund entfernen</button>`);
  return out.join('');
}
