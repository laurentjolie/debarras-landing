// Ticket 21934 (17/12/2026) : le site montre un carrousel de vraies ventes avec leurs
// photos, et la zone de depot de la photo a estimer. Lit le VRAI index.html, les vrais
// fichiers, et (si elle est lisible) la base de l'application en lecture seule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { photoFactice, REDUITE } from './photo-factice.mjs';
import { blocCarrousel, prixFr } from '../outils/generer-carrousel.mjs';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const DONNEES = JSON.parse(fs.readFileSync(path.join(DEPOT, 'ventes-carrousel.json'), 'utf8'));
const VENTES = DONNEES.ventes;
const BLOC = HTML.match(/<!-- CARROUSEL-DEBUT[\s\S]*?<!-- CARROUSEL-FIN -->/)[0];

test('21934.1 sept objets, chacun avec sa photo, sa plateforme, le prix payé et la somme versée', () => {
  const cartes = BLOC.split('<article class="vente"').slice(1);
  assert.equal(cartes.length, 7);
  assert.equal(cartes.length, VENTES.length);
  for (const v of VENTES) {
    const c = cartes.find((x) => x.startsWith(` data-vente="${v.vente_id}"`));
    assert.ok(c, 'carte de la vente ' + v.vente_id);
    assert.ok(c.includes(`src="${v.photo}"`));
    assert.ok(c.includes(`<span class="puce">${v.plateforme}</span>`));
    assert.ok(c.includes(`Vendu <b>${prixFr(v.prix_vendu_eur)}</b><br>Touché <b>${prixFr(v.touche_eur)}</b>`), 'prix de la vente ' + v.vente_id);
    assert.ok(fs.existsSync(path.join(DEPOT, v.photo)), v.photo);
  }
  assert.equal(new Set(VENTES.map((v) => v.vente_id)).size, VENTES.length, 'pas deux fois la meme vente');
  assert.equal(new Set(VENTES.map((v) => v.objet_id)).size, VENTES.length, 'pas deux fois le meme objet');
});

test('21934.2 la page est bien ce que le generateur ecrit depuis le fichier de donnees', () => {
  assert.equal(BLOC, blocCarrousel(VENTES));
});

test('21934.3 aucune donnee de deposant dans le fichier de donnees ni dans le bloc', () => {
  const cles = new Set(VENTES.flatMap((v) => Object.keys(v)));
  assert.deepEqual([...cles].sort(), ['objet_id', 'photo', 'plateforme', 'prix_vendu_eur', 'titre', 'touche_eur', 'vente_id']);
  assert.doesNotMatch(BLOC, /compte|acheteur|@|\+33|utilisateur/i);
});

test('21934.4 chaque vente existe dans la base de l\'application, finalisee, au prix et a la somme versee affiches', (t) => {
  const base = path.join(os.homedir(), 'Agentic/debarras/data/debarras2.sqlite');
  if (!fs.existsSync(base)) return t.skip('base absente');
  let sortie;
  try {
    sortie = execFileSync('sqlite3', ['-readonly', '-separator', '|', base,
      "select id, objet_id, canal, montant_cts, net_cts from ventes where etat='finalisée'"], { encoding: 'utf8' });
  } catch { return t.skip('base illisible depuis cette session'); }
  const reelles = new Map(sortie.trim().split('\n').map((l) => { const [id, o, c, m, n] = l.split('|'); return [Number(id), { o: Number(o), c, m: Number(m), n: Number(n) }]; }));
  const noms = { vinted: 'Vinted', leboncoin: 'leboncoin', ebay: 'eBay' };
  for (const v of VENTES) {
    const r = reelles.get(v.vente_id);
    assert.ok(r, 'vente finalisee ' + v.vente_id);
    assert.equal(r.o, v.objet_id);
    assert.equal(noms[r.c], v.plateforme, 'plateforme de ' + v.vente_id);
    assert.equal(r.m / 100, v.prix_vendu_eur, 'prix de ' + v.vente_id);
    assert.equal(r.n / 100, v.touche_eur, 'somme versee de ' + v.vente_id);
  }
});

test('21934.5 images legeres : toutes sous 1 Mo au total, chargement differe', () => {
  const total = VENTES.reduce((s, v) => s + fs.statSync(path.join(DEPOT, v.photo)).size, 0);
  assert.ok(total < 1024 * 1024, 'poids total : ' + total);
  const imgs = BLOC.match(/<img [^>]*>/g);
  assert.equal(imgs.length, VENTES.length);
  for (const i of imgs) assert.match(i, /loading="lazy"[^>]*decoding="async"|decoding="async"[^>]*loading="lazy"/);
  for (const i of imgs) assert.match(i, /width="400" height="500"/);
});

test('21934.6 le carrousel se defile aux fleches (souris) et au clavier, piste au focus', () => {
  assert.match(BLOC, /id="carrousel-piste" role="region" aria-label="Objets vendus" tabindex="0"/);
  assert.match(BLOC, /id="carrousel-prec"[^>]*aria-label="Objets précédents"/);
  assert.match(BLOC, /id="carrousel-suiv"[^>]*aria-label="Objets suivants"/);
  assert.match(HTML, /scroll-snap-type: x mandatory/);
  assert.match(HTML, /e\.key === 'ArrowRight'/);
  assert.match(HTML, /e\.key === 'ArrowLeft'/);
});

// ── La zone de depot ────────────────────────────────────────────────────────
const SCRIPT = HTML.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];

test('21934.7 la zone de depot garde le champ fichier et dit quoi faire', () => {
  assert.match(HTML, /<input id="f-estimation-photo" type="file" accept="image\/\*">/);
  assert.match(HTML, /<label class="depot" id="depot" for="f-estimation-photo">/);
  assert.match(HTML, /Tu vois tout de suite combien ton objet peut valoir\. Sans compte, gratuit\./);
});

function banc() {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, src: '', files: [], value: 'x', listeners: {},
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute() {}, removeAttribute() {}, appendChild() {}, querySelector() { return null; }, scrollIntoView() {},
    classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, toggle() {}, contains(c) { return this.s.has(c); } } });
  const ids = [...HTML.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const els = new Map(ids.map((i) => [i, el(i)]));
  els.get('form-acces').elements = { email: { value: '' }, conditions: { checked: false } };
  const ph = photoFactice();
  const envois = [];
  const sandbox = { document: { body: el('body'), getElementById: (i) => els.get(i) || null, createElement: (t) => (t === 'canvas' ? ph.canvas() : el('tmp')) },
    window: { location: { hash: '', search: '' }, addEventListener() {}, scrollTo() {}, get fetch() { return sandbox.fetch; } },
    navigator: {}, console, setTimeout, clearTimeout, Image: ph.Image, URL: ph.URL,
    fetch: (url, opts) => {
      if (/api\/estimation/.test(url)) envois.push(JSON.parse(opts.body).photo);
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ id: 'a'.repeat(32), prix: 45, ligne: '' }) });
    } };
  vm.runInContext(SCRIPT, vm.createContext(sandbox));
  return { els, envois };
}
const souffler = () => new Promise((r) => setTimeout(r, 20));

test('21934.8 une photo choisie s\'affiche en apercu et part ; la meme peut etre rechoisie', async () => {
  const { els, envois } = banc();
  const champ = els.get('f-estimation-photo');
  champ.files = [{ name: 'tente.jpg', type: 'image/jpeg', size: 9e6 }];
  champ.listeners.change[0]();
  await souffler();
  assert.equal(els.get('depot-apercu').hidden, false);
  assert.deepEqual(envois, [REDUITE]);
  assert.equal(champ.value, '', 'sans cela le navigateur ne signale pas un second choix de la meme photo');
});

test('21934.9 glisser-deposer : survol marque, la photo deposee part et s\'affiche', async () => {
  const { els, envois } = banc();
  const zone = els.get('depot');
  const ev = (extra) => Object.assign({ preventDefault() {} }, extra);
  zone.listeners.dragover[0](ev());
  assert.ok(zone.classList.contains('depot--survol'));
  zone.listeners.dragleave[0](ev());
  assert.ok(!zone.classList.contains('depot--survol'));
  zone.listeners.drop[0](ev({ dataTransfer: { files: [{ name: 'montre.webp', type: 'image/webp', size: 2000 }] } }));
  await souffler();
  assert.equal(envois.length, 1);
  assert.equal(els.get('depot-apercu').hidden, false);
});

// Ticket 24036 : le flash Pentax (objet 137, lot 80502972) a ete rembourse, il ne se vante pas.
test('24036.1 aucune vente remboursee au carrousel : ni objet 137, ni sa photo', () => {
  assert.ok(!VENTES.some((v) => v.objet_id === 137 || v.vente_id === 137000));
  assert.ok(!BLOC.includes('data-vente="137000"') && !BLOC.includes('ventes/137.webp'));
  assert.match(BLOC, /Sept vraies ventes, dont trois objets à nous\./);
  assert.ok(!fs.existsSync(path.join(DEPOT, 'ventes/137.webp')));
});

test('24036.2 le script d\'extraction ecarte les ventes remboursees de sa selection', () => {
  const py = fs.readFileSync(path.join(DEPOT, 'outils/extraire-ventes-carrousel.py'), 'utf8');
  const sel = py.match(/SELECTION = \[([^\]]*)\]/)[1].split(',').map((x) => Number(x.trim()));
  assert.ok(!sel.includes(137));
  assert.match(py, /REMBOURSEES = \{137:/);
  assert.match(py, /commissions_rendues/);
});
