// Ticket 11198 (24/10/2026), suite de l'aperçu 10710 (audit UI 10512, suggestion 2) :
// le haut de site porte l'accroche, le bouton d'accès, une preuve chiffrée datée et
// l'écran « Ce qu'on te doit » de l'application, à deux colonnes sur ordinateur et
// empilés sur téléphone. Ticket 13149 (28/10/2026) : cet écran est retiré, son image
// promettait un reversement (« à te virer aujourd'hui », D-2026-10-26-a) ; le haut de
// site ne garde que la colonne texte. Lit le VRAI index.html, aucun réseau.
//
//   node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');

function bloc() {
  const debut = HTML.indexOf('<header class="ouverture ouverture--preuve"');
  assert.ok(debut >= 0, 'header.ouverture.ouverture--preuve introuvable');
  return HTML.slice(debut, HTML.indexOf('</header>', debut));
}

test('11198 : un seul haut de site, et c\'est le nouveau', () => {
  assert.equal(HTML.split('<header class="ouverture').length - 1, 1);
  assert.ok(!HTML.includes('<header class="ouverture">'), 'l\'ancien header est encore là');
});

test('11198 : accroche et bouton d\'accès, dans cet ordre, dans la colonne texte', () => {
  const b = bloc();
  const texte = b.slice(b.indexOf('<div class="texte">'));
  const h1 = texte.indexOf('<h1 class="titrage">Prends une photo. <em>On s\'occupe de la vente.</em></h1>');
  // Le premier geste est la photo elle-même, pas le formulaire (24104).
  const bouton = texte.indexOf('<span class="bouton bouton--large" id="depot-titre">Commencer avec une photo</span>');
    assert.ok(h1 >= 0 && bouton > h1, 'titre, puis bouton');
  assert.ok(texte.indexOf('id="f-estimation-photo" type="file"') > bouton, 'le champ photo est dans le haut de site');
});

// Ticket 19771 (06/12/2026, décision landing-passe-2026-12-06) : la ligne de chiffres
// datée est retirée du haut de site ; la commission se dit sous le bouton photo et dans les questions.
test('19771 : plus de ligne de chiffres ni de date de relevé dans le haut de site', () => {
  const b = bloc();
  assert.ok(!b.includes('class="preuve"'));
  assert.doesNotMatch(HTML, /objets vendus depuis le 1er septembre|Chiffres relevés le/);
  assert.match(HTML, /commission habituelle de 5 %/); // 22120 : assiette précisée
});

test('19771 : une seule section de trois cartes, pas de « Pourquoi ça marche »', () => {
  assert.equal(HTML.split('<article class="promesse">').length - 1, 3);
  assert.ok(!HTML.includes('Pourquoi ça marche') && !HTML.includes('class="raison'));
});

test('13149 : le haut de site ne montre plus d\'écran de reversement, ni sa colonne', () => {
  const b = bloc();
  assert.ok(!b.includes('<figure'), 'une figure est revenue dans le haut de site');
  assert.deepEqual(b.match(/<img [^>]*>/g).map(i => i.match(/id="([^"]+)"/)[1]), ['depot-apercu'], 'seul l\'aperçu de la photo du visiteur');
  assert.ok(!/\.ouverture--preuve \{ grid-template-columns/.test(HTML), 'colonne vide de l\'ancien écran');
});
