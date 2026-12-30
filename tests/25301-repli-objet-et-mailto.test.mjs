// Ticket 25301 : la page de repli offre « Copier l'objet », « Copier le message »,
// un mailto prérempli et la phrase sur l'adresse d'envoi ; cibles d'au moins 40 px.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('25301.1 deux boutons de copie, un mailto, la phrase', () => {
  assert.match(h, /id="btn-copier-objet">Copier l'objet</);
  assert.match(h, /id="btn-copier">Copier le message</);
  assert.match(h, /id="repli-mailto" href="mailto:contact@debarras\.app"/);
  assert.match(h, /Envoie-le depuis l'adresse que tu as indiquée ; ton code arrive en réponse\./);
});
test('25301.2 le mailto est rempli avec objet et corps encodés', () => {
  assert.match(h, /'\?subject=' \+ encodeURIComponent\(sujet\) \+ '&body=' \+ encodeURIComponent\(corps\)/);
});
test('25301.3 les boutons ont une cible d\'au moins 40 px', () => {
  const m = h.match(/\.btn-copier \{ min-height: (\d+)px/);
  assert.ok(m && Number(m[1]) >= 40);
});
test('25301.4 le message copié est le corps, l\'objet est copié à part', () => {
  assert.match(h, /brancherCopie\('btn-copier', [^\n]*return repliCorps/);
  assert.match(h, /brancherCopie\('btn-copier-objet', [^\n]*return repliObjet/);
});
