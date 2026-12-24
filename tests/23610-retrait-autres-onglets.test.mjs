// Ticket 23610 (24/12/2026), suite de 23558 : un retrait du consentement Meta fait dans
// un onglet coupe le suivi des autres onglets deja ouverts. Deux fenetres simulees
// partagent le meme stockage ; le VRAI module <script id="suivi-meta"> est execute.
//   node --test tests/23610-retrait-autres-onglets.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const MODULE = HTML.match(/<script id="suivi-meta">\n([\s\S]*?)\n<\/script>/)[1];

function onglet(mem, { stockageCasse = false } = {}) {
  const journal = { cookies: [], insere: [], scripts: [] };
  const mk = (tag) => {
    const el = { tag, children: [], style: {}, listeners: {}, attrs: {}, offsetHeight: 100,
      setAttribute(k, v) { el.attrs[k] = v; }, getAttribute(k) { return el.attrs[k]; },
      addEventListener(t, f) { el.listeners[t] = f; },
      appendChild(c) { el.children.push(c); if (c.tag === 'script') journal.scripts.push(c.src); return c; },
      removeChild(c) { el.children = el.children.filter((x) => x !== c); c.parentNode = null; },
      insertBefore(c) { el.children.unshift(c); c.parentNode = el; journal.insere.push(c); return c; } };
    return el;
  };
  const legal = mk('span'); const body = mk('body'); const head = mk('head');
  const document = { body, head, referrer: '', createElement: mk, createTextNode: (t) => ({ tag: '#text', t }),
    querySelector: (s) => (s === '.pied .legal' ? legal : null),
    set cookie(v) { journal.cookies.push(v); }, get cookie() { return ''; } };
  const handlers = {};
  const localStorage = stockageCasse
    ? { getItem() { throw new Error('ferme'); }, setItem() { throw new Error('ferme'); } }
    : { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } };
  const window = { location: { search: '', hostname: 'debarras.app' }, document, localStorage,
    addEventListener(t, f) { (handlers[t] ??= []).push(f); } };
  window.window = window;
  const ctx = vm.createContext({ window, document, Date, JSON, String, RegExp, Object, decodeURIComponent });
  vm.runInContext(MODULE.replace('SUIVI_META_ACTIF = false', 'SUIVI_META_ACTIF = true'), ctx);
  const file = () => (window.fbq ? JSON.parse(JSON.stringify(window.fbq.queue.map((a) => Array.from(a)))) : []);
  const choisir = (v) => {
    if (!journal.insere.length || !journal.insere.at(-1).parentNode) legal.children.at(-1).listeners.click();
    journal.insere.at(-1).listeners.click({ target: { getAttribute: () => v } });
  };
  const signaler = () => (handlers.storage || []).forEach((f) => f({ key: 'debarras_traceurs', newValue: mem.debarras_traceurs, storageArea: localStorage }));
  return { window, journal, file, choisir, signaler, mem };
}
const nbAppels = (o) => o.file().filter((a) => a[0] === 'track' || a[0] === 'trackCustom' || (a[0] === 'init' && a[2])).length;

function deuxOnglets() {
  const mem = {};
  const a = onglet(mem); a.choisir('oui');
  const b = onglet(mem);   // choix « oui » lu au demarrage
  return { mem, a, b };
}

test('23610.1 : retrait dans B, A recoit le mail et le Lead apres succes serveur : rien ne part', () => {
  const { a, b } = deuxOnglets();
  b.choisir('non');
  const avant = nbAppels(a);
  a.window.suiviDebarras('Lead', null, 'audit@example.invalid');
  assert.equal(nbAppels(a), avant, 'ni init avec em, ni Lead');
  assert.ok(a.file().some((x) => x[0] === 'consent' && x[1] === 'revoke'), 'A se revoque');
});

test('23610.2 : retrait signale par l\'evenement storage : A revoque, efface les cookies, plus rien ne part', () => {
  const { a, b } = deuxOnglets();
  b.choisir('non');
  const cookiesAvant = a.journal.cookies.length;
  a.signaler();
  assert.ok(a.file().some((x) => x[0] === 'consent' && x[1] === 'revoke'), 'consent revoke dans A');
  assert.ok(a.journal.cookies.length > cookiesAvant && a.journal.cookies.some((c) => c.startsWith('_fbp=')));
  const avant = nbAppels(a);
  a.window.suiviDebarras('Estimation');
  assert.equal(nbAppels(a), avant);
});

test('23610.3 : la reponse du serveur arrive apres le retrait : le choix est relu a l\'envoi', () => {
  const { a } = deuxOnglets();
  // le retrait se fait dans A lui-meme pendant que le fetch est en vol
  a.choisir('non');
  const avant = nbAppels(a);
  a.window.suiviDebarras('Lead', null, 'x@example.invalid');
  assert.equal(nbAppels(a), avant);
});

test('23610.4 : accord maintenu : un seul Lead, mail porte une fois', () => {
  const { a, b } = deuxOnglets();
  b.signaler();   // aucun changement de choix
  a.window.suiviDebarras('Lead', null, 'ok@example.invalid');
  a.window.suiviDebarras('Lead', null, 'ok@example.invalid');
  const f = a.file();
  assert.equal(f.filter((x) => x[1] === 'Lead').length, 1);
  assert.equal(f.filter((x) => x[0] === 'init' && x[2] && x[2].em).length, 1);
});

test('23610.5 : choix efface ou perime ailleurs : meme effet qu\'un refus', () => {
  const { a, mem } = deuxOnglets();
  delete mem.debarras_traceurs;
  const avant = nbAppels(a);
  a.window.suiviDebarras('Estimation');
  assert.equal(nbAppels(a), avant);
  const c = onglet({ debarras_traceurs: JSON.stringify({ v: 'oui', t: Date.now() - 200 * 24 * 3600 * 1000 }) });
  assert.equal(c.window.fbq, undefined, 'choix perime : pas de pixel');
});

test('23610.6 : stockage inaccessible : le choix de la fenetre fait foi, le suivi reste possible apres Accepter', () => {
  const a = onglet({}, { stockageCasse: true });
  a.choisir('oui');
  a.window.suiviDebarras('Estimation');
  assert.ok(a.file().some((x) => x[1] === 'Estimation'));
  a.choisir('non');
  const avant = nbAppels(a);
  a.window.suiviDebarras('FormulaireOuvert');
  assert.equal(nbAppels(a), avant);
});

test('23610.7 : interrupteur toujours eteint, compteur maison intact', () => {
  assert.match(MODULE, /var SUIVI_META_ACTIF = false;/);
  assert.match(HTML, /if \(window\.fetch\) envoyerMesure\(corpsDeMesure\(\)\);/);
});
