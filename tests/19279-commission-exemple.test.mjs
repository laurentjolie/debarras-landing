// Ticket 19279 (04/12/2026), décision de Laurent idees-concurrence-1-2-3-5 :
// la question « Combien coûte le service ? » dit la commission avec un exemple chiffré, et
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
  const m = HTML.match(/<summary>Combien coûte le service \?<\/summary>([\s\S]*?)<\/details>/);
  assert.ok(m, 'question sur le prix introuvable');
  return texte(m[1]);
})();

test('19279.1 : l\'exemple chiffré tombe juste (95 % de 50 €) sur une plateforme sans frais vendeur', () => {
  assert.match(bloc, /vendu 50 €/);
  assert.match(bloc, /tu touches 47,50 €/);
  assert.equal(Math.round(50 * 0.95 * 100) / 100, 47.5);
  assert.match(bloc, /Vinted et leboncoin ne prennent rien au vendeur/);
  assert.doesNotMatch(bloc, /eBay/, 'eBay retient des frais vendeur : pas dans l\'exemple');
});

test('19279.2 : « 0 € si rien ne se vend », et plus de comparaison chiffrée aux concurrents', () => {
  assert.doesNotMatch(HTML, /20 à 60 %/);
  assert.match(bloc, /0 € si rien ne se vend/);
});

test('19279.3 : ni note ni schéma d\'avis, ni hébergement au domicile', () => {
  const page = texte(HTML.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, ''));
  assert.doesNotMatch(HTML, /aggregateRating|"@type":\s*"Review"/);
  assert.doesNotMatch(page, /★|\d[,.]\d\s*\/\s*5/);
  assert.doesNotMatch(page, /domicile|chez (nous|moi|Laurent)/i);
});

// Des avis réels, nommés avec accord écrit au registre des retours : Blaise (05/12/2026, texte exact)
// et Annick G. (06/12/2026, extrait continu du résumé qu'elle a accepté). Aucune note.
test('19284.1 : deux avis, textes acceptés, sans note', () => {
  const m = [...HTML.matchAll(/<blockquote>([\s\S]*?)<\/blockquote>/g)].map(x => texte(x[1]));
  assert.equal(m.length, 2);
  assert.match(m[0], /« En quelques jours, j'ai photographié presque tout ce qui m'encombrait, et tout est en ligne sur trois sites, avec des annonces claires et précises\. Maël me tient au courant et ne me pose une question que s'il ne peut pas y répondre lui-même\. »/);
  assert.match(m[0], /Annick G\., 6 décembre 2026 \(extrait\)/);
  assert.match(m[1], /« Une super application, efficace et très simple d'utilisation, étonnant que Debarras n'existe pas déjà ! »/);
  assert.match(m[1], /Blaise, déposant, 5 décembre 2026/);
});
