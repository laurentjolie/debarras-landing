// Ticket 23902 (25/12/2026) : les quatre etapes entre la visite et le formulaire
// (lecture, photo, photo-refusee, prix). Execute le VRAI script de index.html avec un
// faux DOM ; aucun reseau. L'interrupteur ETAPES_CONNUES_DU_SERVEUR est force ici a
// true ou a false : les tests ne dependent pas de sa valeur dans la page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const SCRIPT = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];
const INTERRUPTEUR = /var ETAPES_CONNUES_DU_SERVEUR = (true|false);/;
const PHOTO = { size: 1000, type: 'image/jpeg', name: 'a.jpg' };
const LOURDE = { ...PHOTO, size: 4 * 1024 * 1024 };

function page({ connues = true, search = '?c=meta&d=parents-v1', reponse = { status: 200, corps: { id: 'abc', prix: 45, ligne: '' } }, cachee = false } = {}) {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, listeners: {}, files: [],
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute() {}, removeAttribute() {}, querySelector() { return null; }, appendChild() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  const ids = ['repli', 'repli-texte', 'repli-motif', 'merci', 'controle', 'controle-titre', 'btn-envoyer', 'btn-copier', 'form-acces',
    'form-estimation', 'f-estimation-photo', 'btn-estimation', 'estimation-etat', 'estimation-resultat', 'estimation-prix', 'estimation-ligne', 'estimation-deposer',
    'depot', 'depot-apercu', 'depot-titre', 'depot-nom'];
  const els = new Map(ids.map(i => [i, el(i)]));
  els.get('form-acces').elements = {};
  const pings = [];
  const minuteries = [];
  const fenetre = {};
  class FR { readAsDataURL() { this.result = 'data:image/jpeg;base64,AAAA'; setImmediate(() => this.onload()); } }
  const URL_ = Object.assign(function (u) { return new URL(u); }, { createObjectURL: () => 'blob:x', revokeObjectURL() {} });
  const location = { hash: '', search, hostname: 'debarras.app' };
  const sandbox = { document: { hidden: cachee, referrer: '', body: el('body'), getElementById: (i) => els.get(i) || null, createElement: () => el('tmp') },
    window: { location, addEventListener(t, f) { (fenetre[t] = fenetre[t] || []).push(f); }, scrollTo() {}, FileReader: FR, URL: URL_, get fetch() { return sandbox.fetch; } },
    navigator: {}, console, clearTimeout() {}, FileReader: FR, URL: URL_,
    setTimeout(f, ms) { minuteries.push({ f, ms }); return 0; },
    fetch(url, opts) {
      if (/visite-landing/.test(url)) pings.push(JSON.parse(opts.body));
      if (/api\/estimation/.test(url)) return Promise.resolve({ ok: reponse.status === 200, status: reponse.status, json: async () => reponse.corps });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    } };
  assert.match(SCRIPT, INTERRUPTEUR);
  vm.runInContext(SCRIPT.replace(INTERRUPTEUR, `var ETAPES_CONNUES_DU_SERVEUR = ${connues};`), vm.createContext(sandbox));
  const champ = els.get('f-estimation-photo');
  return {
    pings, etapes: () => pings.map(p => p.etape),
    choisir(f) { champ.files = [f]; for (const g of champ.listeners.change) g({}); },
    async estimer() { els.get('form-estimation').listeners.submit[0]({ preventDefault() {} }); await new Promise(r => setTimeout(r, 20)); },
    dixSecondes() { for (const m of minuteries.filter(x => x.ms === 10000)) m.f(); },
    formulaire() { location.hash = '#acces'; for (const f of fenetre.hashchange) f({}); },
  };
}

test('23902.5 visite complete : une ligne page puis une ligne par etape, toutes avec le code, une fois chacune', async () => {
  const p = page();
  p.dixSecondes();
  p.choisir(LOURDE);
  p.choisir(PHOTO);
  await p.estimer();
  await p.estimer();
  p.formulaire();
  assert.deepEqual(p.etapes(), [undefined, 'lecture', 'photo', 'photo-refusee', 'prix', 'formulaire']);
  for (const c of p.pings) assert.deepEqual(Object.keys(c).filter(k => k !== 'etape'), ['code']);
  assert.ok(p.pings.every(c => c.code === 'parents-v1'));
});

test('23902.6 interrupteur a false : seuls la visite et le formulaire partent', async () => {
  const p = page({ connues: false });
  p.dixSecondes();
  p.choisir(LOURDE);
  p.choisir(PHOTO);
  await p.estimer();
  p.formulaire();
  assert.deepEqual(p.etapes(), [undefined, 'formulaire']);
});

test('23902.7 un refus de la photo par le serveur (400, 413, 422) compte, un quota ou une panne non', async () => {
  for (const [status, attendu] of [[400, true], [413, true], [422, true], [429, false], [503, false]]) {
    const p = page({ reponse: { status, corps: { erreur: 'non' } } });
    p.choisir(PHOTO);
    await p.estimer();
    assert.deepEqual(p.etapes(), attendu ? [undefined, 'photo', 'photo-refusee'] : [undefined, 'photo'], String(status));
  }
});

test('23902.8 a 10 s, un onglet cache n\'est pas une lecture ; sans code, l\'etape porte la source', () => {
  const cache = page({ cachee: true });
  cache.dixSecondes();
  assert.deepEqual(cache.etapes(), [undefined]);
  const nu = page({ search: '' });
  nu.dixSecondes();
  assert.deepEqual(nu.pings[1], { code: 'sans-code', source: 'direct', etape: 'lecture' });
});
