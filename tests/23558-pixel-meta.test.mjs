// Ticket 23558 (24/12/2026), decision pixel-meta-20261224 : traceur Meta derriere un
// interrupteur eteint et un bandeau Accepter / Refuser. Execute le VRAI module
// <script id="suivi-meta"> de index.html dans un faux DOM, aucun reseau.
//   node --test tests/23558-pixel-meta.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const MODULE = HTML.match(/<script id="suivi-meta">\n([\s\S]*?)\n<\/script>/)[1];
const PRINCIPAL = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];

function monter({ actif, search = '', stockage = {}, cookies = '' }) {
  const src = actif ? MODULE.replace('SUIVI_META_ACTIF = false', 'SUIVI_META_ACTIF = true') : MODULE;
  const journal = { creations: [], scripts: [], cookies: [], fbq: [], insere: [] };
  const mk = (tag) => {
    const el = { tag, children: [], style: {}, listeners: {}, attrs: {}, innerHTML: '', textContent: '', offsetHeight: 120,
      setAttribute(k, v) { el.attrs[k] = v; }, getAttribute(k) { return el.attrs[k]; },
      addEventListener(t, f) { el.listeners[t] = f; },
      appendChild(c) { el.children.push(c); if (c.tag === 'script') journal.scripts.push(c.src); return c; },
      removeChild(c) { el.children = el.children.filter((x) => x !== c); c.parentNode = null; },
      insertBefore(c) { el.children.unshift(c); c.parentNode = el; journal.insere.push(c); return c; } };
    return el;
  };
  const legal = mk('span');
  const body = mk('body'); const head = mk('head');
  const document = {
    body, head, referrer: '',
    createElement(t) { journal.creations.push(t); return mk(t); },
    createTextNode(t) { return { tag: '#text', t }; },
    querySelector(s) { return s === '.pied .legal' ? legal : null; },
    set cookie(v) { journal.cookies.push(v); }, get cookie() { return cookies; },
  };
  const mem = { ...stockage };
  const window = {
    location: { search, hostname: 'debarras.app' }, document,
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = v; } },
    addEventListener() {},
  };
  window.window = window;
  const ctx = vm.createContext({ window, document, Date, JSON, String, RegExp, Object, decodeURIComponent });
  // fbq : le module le fabrique lui-meme ; on lit sa file.
  vm.runInContext(src, ctx);
  return { ctx, window, legal, body, journal, mem, file: () => (window.fbq ? JSON.parse(JSON.stringify(window.fbq.queue.map((a) => Array.from(a)))) : []) };
}
const cliquer = (m, choix) => m.journal.insere[0].listeners.click({ target: { getAttribute: () => choix } });

test('23558.1 : interrupteur eteint, la page ne fait rien', () => {
  assert.match(MODULE, /var SUIVI_META_ACTIF = false;/);
  const m = monter({ actif: false });
  assert.deepEqual(m.journal.creations, []);
  assert.deepEqual(m.journal.insere, []);
  assert.deepEqual(m.journal.cookies, []);
  assert.equal(m.window.fbq, undefined);
  m.window.suiviDebarras('Lead', null, 'a@b.fr');
  assert.equal(m.window.fbq, undefined);
});

test('23558.2 : aucune reference a Meta hors du module, ni noscript ni prechargement', () => {
  const sansModule = HTML.replace(/<script id="suivi-meta">[\s\S]*?<\/script>/, '');
  assert.ok(!/facebook\.(net|com)\/tr|fbevents|fbq\(/i.test(sansModule));
  for (const b of HTML.match(/<noscript[\s\S]*?<\/noscript>/gi) || []) assert.ok(!/facebook|fbevents/i.test(b));
  assert.ok(!/<link[^>]*(facebook|fbevents)/i.test(HTML));
  assert.ok(!/<script[^>]*src=/i.test(HTML), 'aucun script externe en dur');
});

test('23558.3 : allume, sans choix : bandeau, rien vers Meta, deux boutons, aucune case', () => {
  const m = monter({ actif: true });
  assert.equal(m.journal.insere.length, 1);
  const h = m.journal.insere[0].innerHTML;
  assert.match(h, /data-choix="oui">Accepter</);
  assert.match(h, /data-choix="non">Refuser</);
  assert.ok(!/checkbox|checked/.test(h));
  assert.match(h, /un traceur de Meta \(Facebook, Instagram\) nous sert à deux choses : mesurer nos publicités, et choisir à qui les montrer\. Tu peux refuser, le site marche pareil\./);
  assert.match(h, /href="https:\/\/app\.debarras\.app\/confidentialite#article-8"/);
  assert.equal(m.window.fbq, undefined);
  assert.ok(!m.journal.scripts.some((s) => /facebook/.test(s)));
  assert.equal(m.legal.children.at(-1).textContent, 'Gérer les traceurs');
});

test('23558.4 : Refuser : aucun script Meta, choix gardé, _fbp et _fbc effaces', () => {
  const m = monter({ actif: true });
  cliquer(m, 'non');
  assert.equal(m.window.fbq, undefined);
  assert.ok(!m.journal.scripts.some((s) => /facebook/.test(s)));
  assert.equal(JSON.parse(m.mem.debarras_traceurs).v, 'non');
  assert.ok(m.journal.cookies.some((c) => /^_fbp=; expires=Thu, 01 Jan 1970/.test(c)));
  assert.ok(m.journal.cookies.some((c) => /^_fbc=; expires=Thu, 01 Jan 1970/.test(c)));
  m.window.suiviDebarras('PageView');
  assert.equal(m.window.fbq, undefined);
});

test('23558.5 : Accepter : fbevents.js charge, autoConfig coupe, PageView avec canal et code seulement', () => {
  const m = monter({ actif: true, search: '?c=tract&d=issy1&nom=Paul' });
  cliquer(m, 'oui');
  assert.ok(m.journal.scripts.includes('https://connect.facebook.net/en_US/fbevents.js'));
  const f = m.file();
  assert.deepEqual(f[0], ['set', 'autoConfig', false, '1074613242578688']);
  assert.deepEqual(f[1], ['init', '1074613242578688']);
  assert.deepEqual(f[2], ['track', 'PageView', { canal: 'tract', code: 'issy1' }]);
});

test('23558.6 : chaque evenement une fois, les personnalises en trackCustom, Lead porte le mail', () => {
  const m = monter({ actif: true });
  cliquer(m, 'oui');
  for (const n of ['ViewContent', 'ViewContent', 'Estimation', 'FormulaireOuvert', 'FormulaireOuvert']) m.window.suiviDebarras(n);
  m.window.suiviDebarras('Lead', null, ' Moi@Exemple.FR ');
  m.window.suiviDebarras('Lead', null, 'x@y.fr');
  const noms = m.file().filter((a) => a[0] === 'track' || a[0] === 'trackCustom').map((a) => a[0] + ':' + a[1]);
  assert.deepEqual(noms, ['track:PageView', 'track:ViewContent', 'trackCustom:Estimation', 'trackCustom:FormulaireOuvert', 'track:Lead']);
  const f = m.file();
  const i = f.findIndex((a) => a[0] === 'track' && a[1] === 'Lead');
  assert.deepEqual(f[i - 1], ['init', '1074613242578688', { em: 'moi@exemple.fr' }]);
  assert.ok(!JSON.stringify(f).includes('x@y.fr'));
});

test('23558.7 : choix « oui » deja gardé : pas de bandeau, pixel charge ; choix perime apres 6 mois : bandeau', () => {
  const frais = JSON.stringify({ v: 'oui', t: Date.now() - 100 * 864e5 });
  const m = monter({ actif: true, stockage: { debarras_traceurs: frais } });
  assert.equal(m.journal.insere.length, 0);
  assert.ok(m.journal.scripts.some((s) => /fbevents/.test(s)));
  const vieux = JSON.stringify({ v: 'oui', t: Date.now() - 190 * 864e5 });
  const n = monter({ actif: true, stockage: { debarras_traceurs: vieux } });
  assert.equal(n.journal.insere.length, 1);
  assert.equal(n.window.fbq, undefined);
});

test('23558.8 : retrait par « Gérer les traceurs » : le pixel se coupe et les cookies partent', () => {
  const m = monter({ actif: true });
  cliquer(m, 'oui');
  m.legal.children.at(-1).listeners.click();
  assert.equal(m.journal.insere.length, 2);
  m.journal.insere[1].listeners.click({ target: { getAttribute: () => 'non' } });
  const avant = m.file().length;
  m.window.suiviDebarras('Estimation');
  assert.equal(m.file().length, avant, 'plus aucun evenement apres le retrait');
  assert.ok(m.journal.cookies.some((c) => c.startsWith('_fbp=')));
});

test('23558.9 : le script principal appelle le suivi aux bons endroits, Lead apres le serveur', () => {
  assert.match(PRINCIPAL, /suivi\('ViewContent'\)/);
  assert.match(PRINCIPAL, /suivi\('Estimation'\)/);
  assert.match(PRINCIPAL, /suivi\('FormulaireOuvert'\)/);
  const reussi = PRINCIPAL.match(/function reussi\(\) \{[\s\S]*?\n  \}/)[0];
  assert.match(reussi, /suivi\('Lead'/);
  assert.ok(!/suivi\('Lead'/.test(PRINCIPAL.replace(reussi, '')), 'Lead ne part que de reussi()');
});

test('23558.10 : le compteur maison reste appele sans condition de consentement', () => {
  assert.match(PRINCIPAL, /if \(window\.fetch\) envoyerMesure\(corpsDeMesure\(\)\);/);
});
