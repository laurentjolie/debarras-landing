// Ticket 22120 (18/12/2026), décision de Laurent assiette-95-option-b-13231 :
// la commission ordinaire (5 %) se calcule sur ce que la plateforme verse
// après ses frais vendeur, pas sur le prix affiché. Le site ne promet donc
// jamais « 95 % du prix de vente » ni des prix affichés déjà nets. Exemple
// 50 € sans frais vendeur = 47,50 €, rien si invendu, main propre sans commission.
//
//   node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const lire = (f) => fs.readFileSync(path.join(DEPOT, f), 'utf8');
const texte = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ');
const HTML = lire('index.html');
const LLMS = lire('llms.txt');
const EQUIPE = lire('equipe.html');
const JSONLD = HTML.match(/"@type":"Offer","description":"([^"]*)"/)[1];
const TARIF = texte(HTML.match(/<summary>Combien coûte le service \?<\/summary>([\s\S]*?)<\/details>/)[1]);
const BENOIT = texte(EQUIPE.match(/<h3>Benoît[\s\S]*?<\/div>\s*<\/li>/)[0]);

const ASSIETTE = /5 % de ce que la plateforme (nous )?verse après ses éventuels frais vendeur/;

test('22120.1 : JSON-LD et llms.txt calculent sur le versement de la plateforme, sans minimum', () => {
  for (const [nom, t] of [['JSON-LD', JSONLD], ['llms.txt', LLMS]]) {
    assert.match(t, ASSIETTE, nom);
    assert.match(t, /sans minimum/, nom);
    assert.doesNotMatch(t, /5 % (sur|du) (le )?prix de vente/, nom + ' : ancienne assiette');
    assert.match(t, /rien n'est dû|rien n'est du/i, nom + ' : invendu');
    assert.doesNotMatch(t, /minimum de 5 ?€|5 ?€ minimum/i, nom);
  }
});

test('22120.2 : le tarif visible garde 50 € → 47,50 € et dit la base et la main propre', () => {
  assert.match(TARIF, /50 €/);
  assert.match(TARIF, /tu touches 47,50 €/);
  assert.match(TARIF, ASSIETTE);
  assert.match(TARIF, /sans minimum/);
  assert.match(TARIF, /main propre/);
  assert.match(TARIF, /0 € si rien ne se vend/);
});

test('22120.3 : la page équipe distingue prix affiché et versement après frais vendeur', () => {
  assert.doesNotMatch(BENOIT, /prix qu'on t'affiche sont nets/);
  assert.doesNotMatch(BENOIT, /déjà déduite/);
  assert.match(BENOIT, ASSIETTE);
  assert.match(BENOIT, /prix affich/);
  assert.match(BENOIT, /Jamais de commission sur un objet qui ne s'est pas vendu/);
});
