// Ticket 25181 : bon.html renvoie le bon ouvert depuis l'application Android vers app.debarras.app, et rien d'autre.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const page = fs.readFileSync(new URL('../bon.html', import.meta.url), 'utf8');
const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
const J = 'tq6hny.' + 'a1'.repeat(16);
function ouvrir(hash) {
  let vers = null; const etat = { textContent: '' };
  vm.runInNewContext(script, { location: { hash, replace: u => { vers = u; } }, document: { getElementById: () => etat } });
  return { vers, etat };
}

test('25181.1 chaque geste mène à sa page du bon', () => {
  const b = 'https://app.debarras.app/etiquette/abc123';
  assert.equal(ouvrir(`#abc123/${J}/imprimer`).vers, `${b}/page?j=${J}#imprimer`);
  assert.equal(ouvrir(`#abc123/${J}/telecharger`).vers, `${b}/telecharger?j=${J}`);
  assert.equal(ouvrir(`#abc123/${J}/ouvrir`).vers, `${b}?j=${J}`);
});

test('25181.2 tout autre lien ne redirige pas et le dit', () => {
  for (const h of ['', '#', '#https://ailleurs.example/', `#../x/${J}/ouvrir`, `#abc/${J}/autre`, '#abc/faux/ouvrir']) {
    const r = ouvrir(h);
    assert.equal(r.vers, null, h);
    assert.match(r.etat.textContent, /Rouvre ton bon d'envoi/);
  }
});
