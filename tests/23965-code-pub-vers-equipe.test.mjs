// Ticket 23965 : depuis l'accueil marqué (?c=meta&d=parents-v1), chacun des liens
// vers la page équipe, puis chacun des deux boutons d'accès de l'équipe, prépare
// canal meta et code parents-v1 dans la demande. Exécute les vrais scripts, faux DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const IDX = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const EQ = fs.readFileSync(new URL('../equipe.html', import.meta.url), 'utf8');
const SCRIPT = IDX.match(/<script>\n([\s\S]*?)\n<\/script>/)[1];
const IDS = [...IDX.matchAll(/<a id="(lien-equipe-\d)" href="equipe\.html"/g)].map(m => m[1]);

async function ouvrir(url) {
  const el = (id) => ({ id, style: {}, textContent: '', className: '', hidden: true, attrs: {}, listeners: {}, files: [],
    addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); },
    setAttribute(k, v) { this.attrs[k] = v; }, querySelector() { return null; }, appendChild() {}, scrollIntoView() {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  const ids = ['repli', 'repli-texte', 'repli-motif', 'merci', 'controle', 'controle-titre', 'btn-envoyer', 'btn-copier', 'bloc-provenance-qui', 'form-acces',
    'form-estimation', 'f-estimation-photo', 'btn-estimation', 'estimation-etat', 'estimation-resultat', 'estimation-prix', 'estimation-ligne', 'estimation-deposer', 'champ-provenance', 'depot', 'depot-apercu', 'depot-titre', ...IDS];
  const els = new Map(ids.map(i => [i, el(i)]));
  els.get('form-acces').elements = { email: { value: 'test@example.invalid' }, conditions: { checked: true } };
  const posts = [];
  const sandbox = { document: { body: el('body'), getElementById: (i) => els.get(i) || null, createElement: () => el('tmp') },
    window: { location: { hash: url.hash, search: url.search }, addEventListener() {}, scrollTo() {}, AbortController, get fetch() { return sandbox.fetch; } },
    navigator: {}, console, setTimeout, clearTimeout, AbortController,
    fetch(u, opts) {
      if (/conditions-version/.test(u)) return Promise.resolve({ ok: true, json: async () => ({ version: '2' }) });
      if (/demande-acces/.test(u)) posts.push(JSON.parse(opts.body));
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true }) });
    } };
  vm.runInContext(SCRIPT, vm.createContext(sandbox));
  await new Promise(r => setImmediate(r));
  return { els, posts };
}

function liensEquipe(url) {
  const liens = [...EQ.matchAll(/<a [^>]*href="(\.\/\?c=equipe[^"]*)"/g)].map(m => ({ href: m[1] }));
  for (const m of EQ.matchAll(/<script>([\s\S]*?)<\/script>/g))
    if (m[1].includes('location.search')) vm.runInNewContext(m[1], { location: url, document: { querySelectorAll: () => liens } });
  return liens;
}

async function envoyer(url) {
  const { els, posts } = await ouvrir(url);
  els.get('form-acces').listeners.submit[0]({ preventDefault() {} });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(posts.length, 1);
  return posts[0];
}

test('23965.1 accueil marqué : chacun des liens équipe puis chacun des deux boutons donne meta / parents-v1', async () => {
  const accueil = new URL('https://debarras.app/?c=meta&d=parents-v1');
  const { els } = await ouvrir(accueil);
  assert.equal(IDS.length, 2);
  assert.equal((IDX.match(/href="equipe\.html/g) || []).length, IDS.length, 'aucun lien équipe sans identifiant');
  for (const id of IDS) {
    const href = els.get(id).attrs.href;
    assert.equal(href, 'equipe.html?c=meta&d=parents-v1', id);
    const page = new URL(href, accueil);
    const liens = liensEquipe(page);
    assert.equal(liens.length, 2);
    for (const l of liens) {
      const p = await envoyer(new URL(l.href, page));
      assert.equal(p.canal, 'meta', id);
      assert.equal(p.code, 'parents-v1', id);
    }
  }
});

test('23965.2 le report encode c et d, et ignore tout autre paramètre', async () => {
  const { els } = await ouvrir(new URL('https://debarras.app/?c=meta&d=a%26b%20c&x=1'));
  assert.equal(els.get('lien-equipe-1').attrs.href, 'equipe.html?c=meta&d=a%26b%20c');
});

test('23965.3 sans code, les liens restent inchangés et la page équipe garde son canal', async () => {
  const { els } = await ouvrir(new URL('https://debarras.app/'));
  for (const id of IDS) assert.equal(els.get(id).attrs.href, undefined);
  const page = new URL('https://debarras.app/equipe.html');
  for (const l of liensEquipe(page)) assert.equal((await envoyer(new URL(l.href, page))).canal, 'equipe');
});
