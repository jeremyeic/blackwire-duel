// What one player's screen shows that it must not, in a game with the Gateway decks. who: 'A', 'B', or 'T' for the table.
// Returns a list, empty when all is well. Reads the board as it is, then opens everything that opens and reads that too.
const X = window.__BW; if (!X || !X.S || !X.G || X.playing || X.ui.gate) return [];
const S = X.S, E = X.E, out = [], bad = (what, where) => out.push(what + ' :: ' + where), roots = ['#g', '#pins', '#layer', '#fx'].map(q => document.querySelector(q)).filter(Boolean);
const name = u => E.cardOf(u).n, R = S.run, acc = R && R.acc ? R.acc[R.ai] : -1, deckLook = acc >= 0 && S.A.deck.includes(acc);
const spots = []; for (const k of E.servers(S)) { for (const I of E.iceOf(S, k)) spots.push(I); const st = E.site(S, k); if (st && st.root) spots.push(st.root); for (const x of E.upsOf(S, k)) spots.push(x); }
const down = spots.filter(o => !o.rez).map(o => o.u), up = spots.filter(o => o.rez).map(o => o.u), pd = S.pend[0], fd = S.A.fd;
const mineChoice = pd && pd.who === who ? E.opts(S, pd).map(o => o.u).filter(u => u != null) : [];
let hid = who === 'A' ? [...S.B.hand, ...S.B.deck, ...S.A.deck] : who === 'B' ? [...S.A.hand, ...S.A.deck, ...S.B.deck, ...down, ...fd] : [...S.A.hand, ...S.A.deck, ...S.B.hand, ...S.B.deck, ...down, ...fd];
hid = hid.filter(u => !(u === acc && !(deckLook && who !== 'B')) && !(who === 'B' && S.kn.includes(u)) && !(mineChoice.includes(u) && (who === 'A' || !S.A.hand.includes(u) && !down.includes(u) && !fd.includes(u))));
const ids = new Set(hid.map(String)), log = S.log.map(l => l.t + (l.x && l.xs === who ? ' ' + l.x : '')).join(' | ');
// names that may show anyway: another copy lies open, or it's one of your own, or this player's log names it
const ok = new Set([...S.A.arch.filter(u => !fd.includes(u)), ...S.B.heap, ...S.A.scored, ...S.B.scored, ...(S.gone || []), ...S.B.rig.map(x => x.u), ...up, ...(acc >= 0 && !hid.includes(acc) ? [acc] : []), ...mineChoice.filter(u => !hid.includes(u)),
  ...(who === 'A' ? [...S.A.hand, ...down, ...fd] : who === 'B' ? [...S.B.hand, ...S.kn] : [])].map(name));
const secret = [...new Set(hid.map(name))].filter(n => !ok.has(n) && !log.includes(n));
const says = (t, n) => new RegExp('(^|[^\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(t);
// sentences that name a card to anyone, whatever is where
const rules = /They couldn’t pay for it, or put it on hold, so the Ghost walked right past\.|[Ii]t wakes up if it’s armed and they can afford it|if it’s armed and they can pay, it wakes up|If the Syndicate armed it and can pay, it wakes up|If it’s an Urtica Cipher, that’s \d+ damage|Broken by [^.]*\.|It wakes if it’s armed and they can pay/g;
function scan(where) {
  for (const root of roots) for (const e of root.querySelectorAll('*')) if (!e.closest('.gone')) for (const a of e.attributes) {      // (.gone: a card on its way out of this player's hand)
    if (e.dataset.act === 'cardref' && !e.closest('.big')) { if (a.name === 'data-u' && secret.includes(name(+a.value))) bad('a link to ' + name(+a.value), where); }      // a name in a text leads to the page of that kind of card, not to one card in the game
    else if (/^data-(u|gate|root|rig|srt)$/.test(a.name) && ids.has(a.value) && (who === 'T' || !/^Face-down/.test(e.getAttribute('aria-label') || ''))) bad('hidden card number ' + a.name + '=' + a.value + ' (' + name(+a.value) + ')', where);
    if (a.name !== 'd') for (const n of secret) if (says(a.value, n)) bad(n + ' in ' + a.name, where);
    if (a.name === 'class') for (const u of hid) if (!ok.has(name(u)) && !log.includes(name(u)) && a.value.split(' ').includes('a-' + E.cardOf(u).id)) bad('the picture of ' + name(u), where);
  }
  const text = (roots.map(r => { const g = [...r.querySelectorAll('.gone')], v = g.map(e => e.style.display); g.forEach(e => e.style.display = 'none'); const t = r.innerText; g.forEach((e, i) => e.style.display = v[i]); return t; }).join(' ') + ' ' + document.title).replace(/\s+/g, ' ').replace(rules, '');
  for (const n of secret) if (says(text, n)) { const at = [...document.querySelectorAll('#g *, #pins *, #layer *, #fx *')].filter(e => says(e.innerText || '', n)).pop(); bad(n + ' in the text (' + text.slice(Math.max(0, text.indexOf(n) - 70), text.indexOf(n) + n.length + 50) + ')' + (at ? ' [' + at.tagName + '.' + at.className + ' in ' + ((at.closest('[id]') || {}).id || '') + ']' : ''), where); }
  if (who !== 'A') { document.querySelectorAll('#pins [data-at]').forEach(e => { if (!/^Face-down/.test(e.getAttribute('aria-label') || '')) bad('a face-down card says too much: ' + e.outerHTML.slice(0, 160), where); });
    const state = /.{0,40}(\barmed\b|\bon hold\b|bluff).{0,30}/i.exec(text.replace(/it wakes up if the Syndicate armed it/g, '')); if (state && !log.includes(state[0].trim())) bad('says "' + state[0] + '"', where); }
}
scan('the board' + (pd ? ' (' + pd.k + ')' : R ? ' (run)' : ''));
if (X.ui.sheet || X.ui.place || !deep) return out;
const opens = [...document.querySelectorAll('#g [data-act=card], #g [data-act=srv], #g [data-act=stripinfo], #g [data-act=statinfo], #g [data-act=log], #g [data-act=menu], #g [data-act=deepmore], #g [data-act=deepall], #pins [data-act=card], #pins [data-act=srv]')].map(e => Object.assign({}, e.dataset));
for (const d of opens) {
  const e = [...document.querySelectorAll('#g [data-act], #pins [data-act]')].find(x => Object.keys(d).every(k => x.dataset[k] === d[k])); if (!e) continue;
  e.click(); if (!X.ui.sheet) continue; const where = d.act + ' ' + (d.u || d.at || d.k || d.w || ''); scan(where);
  const c = document.querySelector('#layer [data-act=close]'); if (c) c.click(); X.ui.sheet = null;
}
return out;
