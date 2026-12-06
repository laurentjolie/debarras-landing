// Ticket 19279 (04/12/2026), décision de Laurent idees-concurrence-1-2-3-5 :
// le bloc « Ce que ça coûte » dit la commission avec un exemple chiffré, et
// « 0 € si rien ne se vend ». Le 95 % porte sur ce que la plateforme verse
// (assiette-95-option-b-13231 = A) : l'exemple nomme des plateformes qui ne
// prennent rien au vendeur (RETENUE_PLATEFORME de l'application : vinted 0,
// leboncoin 0), pas eBay. Aucun avis inventé : la page ne porte ni note ni
// témoignage tant qu'aucun avis réel, nommé avec accord, n'existe.
//
//   node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const texte = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;| /g, ' ').replace(/\s+/g, ' ');
const bloc = (() => {
  const m = HTML.match(/<div class="prix-bloc">([\s\S]*?)<\/div>\s*<\/section>/);
  assert.ok(m, 'bloc prix-bloc introuvable');
  return texte(m[1]);
})();

test('19279.1 : l\'exemple chiffré tombe juste (95 % de 50 €) sur une plateforme sans frais vendeur', () => {
  assert.match(bloc, /se vend 50 €/);
  assert.match(bloc, /tu touches 47,50 €/);
  assert.equal(Math.round(50 * 0.95 * 100) / 100, 47.5);
  assert.match(bloc, /Vinted ou leboncoin, qui ne prennent rien au vendeur/);
  assert.doesNotMatch(bloc, /eBay/, 'eBay retient des frais vendeur : pas dans l\'exemple');
});

test('19279.2 : la comparaison et « 0 € si rien ne se vend »', () => {
  assert.match(bloc, /les services qui vendent pour toi prennent de 20 à 60 %/);
  assert.match(bloc, /0 € si rien ne se vend/);
});

test('19279.3 : ni note ni schéma d\'avis, ni hébergement au domicile', () => {
  const page = texte(HTML.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, ''));
  assert.doesNotMatch(HTML, /aggregateRating|"@type":\s*"Review"/);
  assert.doesNotMatch(page, /★|\d[,.]\d\s*\/\s*5/);
  assert.doesNotMatch(page, /domicile|chez (nous|moi|Laurent)/i);
});

// Ticket 19284 (06/12/2026) : un seul avis réel, nommé avec accord écrit
// (ligne avis-landing du registre des retours, 05/12/2026, Blaise). Texte
// exact, prénom seul, aucune note.
test('19284.1 : un seul avis, texte exact de Blaise, sans note', () => {
  const m = [...HTML.matchAll(/<blockquote>([\s\S]*?)<\/blockquote>/g)];
  assert.equal(m.length, 1);
  const t = texte(m[0][1]);
  assert.match(t, /« Une super application, efficace et très simple d'utilisation, étonnant que Debarras n'existe pas déjà ! »/);
  assert.match(t, /Blaise, déposant, 5 décembre 2026/);
});
