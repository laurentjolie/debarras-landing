// Ticket 20376 (11/12/2026) : la page du site qui donne une estimation sans compte
// (decision idees-concurrence-1-2-3-5). Execute le VRAI script de index.html avec un
// faux DOM ; aucun reseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { photoFactice, IDS_PHOTO, REDUITE } from './photo-factice.mjs';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const SCRIPT = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];

test('20376.1 la page porte le formulaire, le resultat et « Le mettre en vente »', () => {
  assert.match(HTML, /<form class="estimation" id="form-estimation"/);
  assert.match(HTML, /<input id="f-estimation-photo" type="file" accept="image\/\*">/);
  assert.match(HTML, /id="estimation-deposer"[^>]*>Le mettre en vente<\/a>/);
  assert.match(HTML, /https:\/\/app\.debarras\.app\/api\/estimation/);
});

async function essai(reponse) {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, attrs: {}, listeners: {}, files: [],
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute(k, v) { this.attrs[k] = v; }, querySelector() { return null; }, appendChild() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  const ids = ['repli', 'repli-texte', 'repli-motif', 'merci', 'controle', 'controle-titre', 'btn-envoyer', 'btn-copier', 'bloc-provenance-qui', 'form-acces',
    'form-estimation', 'f-estimation-photo', 'btn-estimation', 'estimation-etat', 'estimation-resultat', 'estimation-prix', 'estimation-ligne', 'estimation-deposer', ...IDS_PHOTO];
  const els = new Map(ids.map(i => [i, el(i)]));
  const form = els.get('form-acces');
  form.elements = { email: { value: '' }, conditions: { checked: false } };
  const photo = els.get('f-estimation-photo');
  photo.files = [{ size: 1000 }];
  const appels = [];
  const ph = photoFactice();
  const sandbox = { document: { body: el('body'), getElementById: (i) => els.get(i) || null, createElement: (t) => t === 'canvas' ? ph.canvas() : el('tmp') },
    window: { location: { hash: '', search: '' }, addEventListener() {}, scrollTo() {}, AbortController, get fetch() { return sandbox.fetch; } },
    navigator: {}, console, setTimeout, clearTimeout, AbortController, Image: ph.Image, URL: ph.URL,
    fetch(url, opts) {
      if (/conditions-version/.test(url)) return Promise.resolve({ ok: true, json: async () => ({ version: '2' }) });
      if (/estimation/.test(url)) { appels.push({ url, opts }); return Promise.resolve({ ok: reponse.ok, json: async () => reponse.corps }); }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) });
    } };
  vm.runInContext(SCRIPT, vm.createContext(sandbox));
  await new Promise(r => setImmediate(r));
  els.get('form-estimation').listeners.submit[0]({ preventDefault() {} });
  await new Promise(r => setTimeout(r, 20));
  return { els, appels };
}

test('20376.2 une photo d\'essai rend le prix, sa ligne, et le bouton ouvre le formulaire sans changer l\'adresse', async () => {
  const { els, appels } = await essai({ ok: true, corps: { id: 'abc123def456', prix: 45, ligne: 'Lampe en bon état.' } });
  assert.equal(appels.length, 1);
  assert.equal(JSON.parse(appels[0].opts.body).photo, REDUITE);
  assert.equal(els.get('estimation-prix').textContent, 'Autour de 45 €');
  assert.equal(els.get('estimation-ligne').textContent, 'Lampe en bon état.');
  assert.equal(els.get('estimation-resultat').hidden, false);
  assert.equal(els.get('estimation-deposer').attrs.href, '#acces'); // 23901 : l'adresse ne change plus, ?c= et ?d= restent
});

test('20376.3 un refus du serveur montre son message et ne montre ni prix ni bouton', async () => {
  const { els } = await essai({ ok: false, corps: { erreur: 'Reviens demain.' } });
  assert.equal(els.get('estimation-etat').textContent, 'Reviens demain.');
  assert.equal(els.get('estimation-resultat').hidden, true);
  assert.equal(els.get('depot-titre').textContent, 'Essayer une autre photo');
});
