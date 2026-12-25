// Ticket 21453 (15/12/2026) : le jeton de la photo d'estimation part avec la demande d'acces.
// Execute le VRAI script de index.html avec un faux DOM ; envoi simule, aucun reseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { photoFactice, IDS_PHOTO } from './photo-factice.mjs';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const SCRIPT = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];
const JETON = '0123456789abcdef0123456789abcdef';

async function essai({ search = '', estimer = null } = {}) {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, attrs: {}, listeners: {}, files: [],
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute(k, v) { this.attrs[k] = v; }, querySelector() { return null; }, appendChild() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  const ids = ['repli', 'repli-texte', 'repli-motif', 'merci', 'controle', 'controle-titre', 'btn-envoyer', 'btn-copier', 'bloc-provenance-qui', 'form-acces',
    'form-estimation', 'f-estimation-photo', 'btn-estimation', 'estimation-etat', 'estimation-resultat', 'estimation-prix', 'estimation-ligne', 'estimation-deposer', ...IDS_PHOTO];
  const els = new Map(ids.map(i => [i, el(i)]));
  const form = els.get('form-acces');
  form.querySelector = () => ({ classList: { toggle() {} }, querySelector() { return null; }, appendChild() {} });
  form.elements = { email: { value: 'jo@exemple.fr' }, conditions: { checked: true } };
  for (const n of ['prenom', 'volume', 'quoi', 'provenance', 'provenance_qui', 'champ_b7']) form.elements[n] = { value: '' };
  els.get('f-estimation-photo').files = [{ size: 1000 }];
  const appels = [];
  const ph = photoFactice();
  const sandbox = { document: { body: el('body'), getElementById: (i) => els.get(i) || null, createElement: (t) => t === 'canvas' ? ph.canvas() : el('tmp') },
    window: { location: { hash: '#acces', search }, addEventListener() {}, scrollTo() {}, AbortController, get fetch() { return sandbox.fetch; } },
    navigator: {}, console, setTimeout, clearTimeout, AbortController, Image: ph.Image, URL: ph.URL,
    fetch(url, opts) {
      if (/conditions-version/.test(url)) return Promise.resolve({ ok: true, json: async () => ({ version: '2' }) });
      if (/api\/estimation/.test(url)) return Promise.resolve({ ok: true, json: async () => ({ id: estimer, prix: 45, ligne: 'Lampe.' }) });
      if (/demande-acces/.test(url)) appels.push({ url, opts });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) });
    } };
  vm.runInContext(SCRIPT, vm.createContext(sandbox));
  await new Promise(r => setImmediate(r));
  if (estimer) {
    els.get('form-estimation').listeners.submit[0]({ preventDefault() {} });
    await new Promise(r => setTimeout(r, 20));
  }
  form.listeners.submit[0]({ preventDefault() {} });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(appels.length, 1);
  return JSON.parse(appels[0].opts.body);
}

test('21453.1 clic sur la meme page : le corps porte estimation_id = le jeton', async () => {
  const corps = await essai({ estimer: JETON });
  assert.equal(corps.estimation_id, JETON);
  assert.equal(corps.email, 'jo@exemple.fr');
});

test('21453.2 arrivee directe /?id=<jeton>#acces : le corps porte estimation_id', async () => {
  const corps = await essai({ search: '?id=' + JETON });
  assert.equal(corps.estimation_id, JETON);
});

test('21453.3 sans jeton ou jeton invalide : le champ est omis, le formulaire reste entier', async () => {
  for (const search of ['', '?id=abc123', '?id=' + JETON + 'zz', '?id=<script>']) {
    const corps = await essai({ search });
    assert.equal('estimation_id' in corps, false, search);
    assert.equal(corps.conditions_acceptees, true);
    assert.equal(corps.email, 'jo@exemple.fr');
  }
  const apres = await essai({ estimer: 'abc123def456' });
  assert.equal('estimation_id' in apres, false);
});
