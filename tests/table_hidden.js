// What a table device shows that it must not: returns a list, empty when all is well. Runs in the page, on the board as it is,
// then opens everything that opens and reads that too.
const X = window.__BW; if (!X || !X.S || !X.G || X.playing) return [];
const S = X.S, E = X.E, out = [], bad = (what, where) => out.push(what + ' :: ' + where), roots = ['#g', '#pins', '#layer', '#fx'].map(q => document.querySelector(q));
// the cards only one player (or nobody) may know: hands, decks, face-down firewalls and site cards
const down = []; for (const k of E.servers(S)) { for (const I of E.iceOf(S, k)) if (!I.rez) down.push(I.u); const st = E.site(S, k); if (st && st.root && !st.root.rez) down.push(st.root.u); }
const open = S.run && S.run.acc ? S.run.acc[S.run.ai] : -1;      // the card being looked at: the log names it to both
const hid = [...S.A.hand, ...S.B.hand, ...S.A.deck, ...S.B.deck, ...down].filter(u => u !== open), ids = new Set(hid.map(String));
// names that may show anyway: another copy lies open, or the shared log names it
const name = u => E.cardOf(u).n, log = S.log.map(l => l.t).join(' | '), ok = new Set([...S.A.arch, ...S.B.heap, ...S.A.scored, ...S.B.scored, ...S.B.rig.map(x => x.u), ...(open >= 0 ? [open] : [])].map(name));
for (const k of E.servers(S)) { for (const I of E.iceOf(S, k)) if (I.rez) ok.add(name(I.u)); const st = E.site(S, k); if (st && st.root && st.root.rez) ok.add(name(st.root.u)); }
const secret = [...new Set(hid.map(name))].filter(n => !ok.has(n) && !log.includes(n));
// sentences that say a card's name to anyone, whatever is in the hands
const rules = /Broken by the [A-Z]\w+( \w+)? or the Skeleton Key|play Kill Switch|Kill Switch can be played|Coolant Rig adds 2|with Deep Probe or Data Dive|It wakes if it’s armed and they can pay|if the Syndicate armed it and can afford it|, arm it or wake it up|past a dormant firewall/g;
function scan(where) {
  for (const root of roots) for (const e of root.querySelectorAll('*')) for (const a of e.attributes) {
    if (/^data-(u|gate|root|rig|srt)$/.test(a.name) && ids.has(a.value)) bad('hidden card number ' + a.name + '=' + a.value + ' (' + name(+a.value) + ')', where);
    if (a.name !== 'd') for (const n of secret) if (a.value.includes(n)) bad(n + ' in ' + a.name, where);
    if (a.name === 'class') for (const u of hid) { const id = E.cardOf(u).id; if (!ok.has(name(u)) && !log.includes(name(u)) && a.value.split(' ').includes('a-' + id)) bad('the picture of ' + name(u), where); }
  }
  const text = (roots.map(r => r.innerText).join(' ') + ' ' + document.title).replace(/\s+/g, ' ').replace(rules, '');
  for (const n of secret) if (text.toLowerCase().includes(n.toLowerCase())) bad(n + ' in the text', where);
  document.querySelectorAll('#pins [data-at]').forEach(e => { if (/\bk-/.test(e.className) || !/^(\?|\d|\s)*$/.test(e.innerText) || !/^Face-down/.test(e.getAttribute('aria-label'))) bad('a face-down card says too much: ' + e.outerHTML.slice(0, 160), where); });
  const state = /.{0,40}(\barm(ed)?\b|\bhold\b|dormant|bluff).{0,30}/i.exec(text.replace(/holds? \d+ cards?/g, '')); if (state) bad('says "' + state[0] + '"', where);
  if (/Try:/.test(text)) bad('a coach hint', where);
  document.querySelectorAll('#hand .card, [data-act=playcard],[data-act=choose],[data-act=doinstall],[data-act=doevk],[data-act=dorez],[data-act=doarm],[data-act=tips],[data-act=hintgo]').forEach(e => bad('a button or card from a hand: ' + (e.dataset.act || e.className), where));
  document.querySelectorAll('.insp [data-act=doadv]').forEach(e => { const r = S.sites[+e.dataset.k] && S.sites[+e.dataset.k].root; if (!r || !r.prog) bad('Advance on a card without advances', where); });
}
scan('the board');
if (X.ui.sheet || X.ui.place) return out;
// everything that opens, too: each card, server, player strip, the log and the menu
const opens = [...document.querySelectorAll('#g [data-act=card], #g [data-act=srv], #g [data-act=stripinfo], #g [data-act=statinfo], #g [data-act=log], #g [data-act=menu], #pins [data-act=card], #pins [data-act=srv]')].map(e => Object.assign({}, e.dataset));
for (const d of opens) {
  const e = [...document.querySelectorAll('#g [data-act], #pins [data-act]')].find(x => Object.keys(d).every(k => x.dataset[k] === d[k])); if (!e) continue;
  e.click(); if (!X.ui.sheet) continue; const where = d.act + ' ' + (d.u || d.at || d.k || d.w || ''); scan(where);
  // a face-down card reads the same whatever it is
  if (d.at && !/Face-down (card|firewall)/.test(document.querySelector('.insp .where').innerText)) bad('the sheet of a face-down card: ' + document.querySelector('.insp').innerText.slice(0, 80), where);
  const c = document.querySelector('#layer [data-act=close]'); if (c) c.click(); X.ui.sheet = null;
}
document.querySelector('#acts [data-act=advpick]') && !document.querySelector('#acts [data-act=advpick]').disabled && (() => { const n = X.G.moves.length, may = E.legal(S).filter(a => a.t === 'adv' && X.tableMay(a)).length; if (may < 2) return;
  document.querySelector('#acts [data-act=advpick]').click(); scan('choosing what to advance'); const u = document.querySelector('[data-act=unplace]'); if (u) u.click(); if (X.G.moves.length !== n) bad('a move was made', 'advance'); })();
return [...new Set(out)];
