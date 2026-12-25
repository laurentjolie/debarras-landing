// La page réécrite : la photo part seule et réduite, le prix dit ce qu'on touche, le code de la publicité
// survit à l'estimation et à la page équipe, le délai du courriel suit l'heure. Vrai script, faux DOM, aucun réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PAGE = path.join(ICI, '..', 'index.html');
const HTML = fs.readFileSync(PAGE, 'utf8');
// Interrupteur forcé éteint : ce fichier ne juge pas les étapes allumées (23902), seulement l'état éteint.
const SCRIPT = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1].replace(/var ETAPES_CONNUES_DU_SERVEUR = (true|false);/, 'var ETAPES_CONNUES_DU_SERVEUR = false;');
const JETON = 'a'.repeat(32);

async function ouvrir({ search = '', hash = '', heure = '2027-01-04T13:00:00Z', reponse = { ok: true, corps: { id: JETON, prix: 17, ligne: 'Pull.' } }, taille = [4000, 3000] } = {}) {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, value: '', attrs: {}, listeners: {}, files: [], disabled: false,
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, querySelector() { return null; }, appendChild() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  const ids = [...HTML.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const els = new Map(ids.map(i => [i, el(i)]));
  els.get('champ-provenance').hidden = false;
  const form = els.get('form-acces');
  form.elements = { email: { value: 'lea@exemple.fr' }, prenom: { value: 'Léa' }, conditions: { checked: true } };
  const posts = [];
  const toiles = [];
  class Img { set src(v) { this.naturalWidth = taille[0]; this.naturalHeight = taille[1]; setImmediate(() => (taille[0] ? this.onload() : this.onerror())); } }
  class D extends Date { constructor(...a) { super(...(a.length ? a : [heure])); } static now() { return Date.now(); } }
  const fenetre = { location: { hash, search, hostname: 'debarras.app' }, addEventListener(t, f) { (fenetre.l[t] = fenetre.l[t] || []).push(f); }, l: {}, scrollTo() {}, AbortController, get fetch() { return bac.fetch; } };
  const bac = {
    document: { body: el('body'), referrer: '', hidden: false, getElementById: i => els.get(i) || null,
      createElement: (t) => t === 'canvas' ? (() => { const c = { getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => 'data:image/jpeg;base64,AAAA' }; toiles.push(c); return c; })() : el('tmp') },
    window: fenetre, navigator: {}, console, setTimeout, clearTimeout, AbortController, Image: Img, URL: Object.assign(function () {}, { createObjectURL: () => 'blob:1', revokeObjectURL() {} }), Date: D, Intl,
    fetch(url, opts) {
      if (/conditions-version/.test(url)) return Promise.resolve({ ok: true, json: async () => ({ version: '1.2' }) });
      posts.push({ url, corps: JSON.parse(opts.body) });
      if (/api\/estimation/.test(url)) return Promise.resolve({ ok: reponse.ok, json: async () => reponse.corps });
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) });
    },
  };
  vm.runInContext(SCRIPT, vm.createContext(bac));
  await new Promise(r => setTimeout(r, 5));
  const choisir = async () => { const c = els.get('f-estimation-photo'); c.files = [{ size: 7e6, type: 'image/jpeg' }]; c.listeners.change[0](); await new Promise(r => setTimeout(r, 20)); };
  const formulaire = () => { fenetre.location.hash = '#acces'; fenetre.l.hashchange[0](); };
  const envoyer = async () => { form.listeners.submit[0]({ preventDefault() {} }); await new Promise(r => setTimeout(r, 10)); };
  return { els, posts, toiles, choisir, formulaire, envoyer };
}

test('une photo de 7 Mo part dès qu\'elle est choisie, réduite à 1600 px, et le prix dit ce qu\'on touche', async () => {
  const p = await ouvrir();
  await p.choisir();
  const envois = p.posts.filter(x => /api\/estimation/.test(x.url));
  assert.equal(envois.length, 1);
  assert.equal(envois[0].corps.photo, 'data:image/jpeg;base64,AAAA');
  assert.deepEqual([p.toiles[0].width, p.toiles[0].height], [1600, 1200]);
  assert.equal(p.els.get('estimation-prix').textContent, 'Autour de 17 €');
  assert.match(p.els.get('estimation-net').textContent, /tu touches 16,15 €\.$/);
  assert.equal(p.els.get('estimation-resultat').hidden, false);
});

test('le code de la publicité et la photo sont encore là à l\'envoi du formulaire', async () => {
  const p = await ouvrir({ search: '?c=meta&d=parents-v1&fbclid=xyz' });
  await p.choisir();
  assert.equal(p.els.get('estimation-deposer').attrs.href, '#acces');
  p.formulaire();
  assert.equal(p.els.get('merci-photo').hidden, false);
  await p.envoyer();
  const d = p.posts.find(x => /demande-acces/.test(x.url)).corps;
  assert.deepEqual([d.canal, d.code, d.estimation_id, d.conditions_acceptees], ['meta', 'parents-v1', JETON, true]);
  assert.equal(p.posts.find(x => x.corps.etape === 'formulaire').corps.code, 'parents-v1');
});

test('le code suit vers la page équipe, et la question « où as-tu entendu parler » disparaît', async () => {
  const p = await ouvrir({ search: '?c=meta&d=parents-v1' });
  assert.equal(p.els.get('lien-equipe-1').attrs.href, 'equipe.html?c=meta&d=parents-v1');
  assert.equal(p.els.get('champ-provenance').hidden, true);
  const sans = await ouvrir();
  assert.equal(sans.els.get('lien-equipe-1').attrs.href, undefined);
  assert.equal(sans.els.get('champ-provenance').hidden, false);
});

test('le délai annoncé suit l\'heure de Paris', async () => {
  for (const [heure, attendu] of [['2027-01-04T13:00:00Z', /5 minutes/], ['2027-01-04T20:45:00Z', /5 minutes/], ['2027-01-04T20:55:00Z', /8 h du matin/], ['2027-01-04T23:30:00Z', /8 h du matin/], ['2027-01-05T06:59:00Z', /8 h du matin/], ['2027-01-05T07:01:00Z', /5 minutes/]]) {
    const p = await ouvrir({ heure });
    p.formulaire();
    assert.match(p.els.get('delai-formulaire').textContent, attendu, heure);
    assert.match(p.els.get('delai-merci').textContent, attendu, heure);
  }
});

test('une photo illisible ou un refus du serveur se dit, sans prix ni blocage', async () => {
  const a = await ouvrir({ taille: [0, 0] });
  await a.choisir();
  assert.match(a.els.get('estimation-etat').textContent, /ne s’ouvre pas ici/);
  assert.equal(a.posts.filter(x => /api\/estimation/.test(x.url)).length, 0);
  const b = await ouvrir({ reponse: { ok: false, corps: { erreur: 'Reviens demain.' } } });
  await b.choisir(); await b.choisir();
  assert.equal(b.els.get('estimation-etat').textContent, 'Reviens demain.');
  assert.equal(b.els.get('estimation-resultat').hidden, true);
  assert.equal(b.posts.filter(x => /api\/estimation/.test(x.url)).length, 2);
});

test('aucune nouvelle étape ne part tant que le serveur ne la connaît pas', async () => {
  const p = await ouvrir({ search: '?d=parents-v1' });
  await p.choisir();
  assert.deepEqual(p.posts.filter(x => /visite-landing/.test(x.url)).map(x => x.corps.etape || 'page'), ['page']);
});
