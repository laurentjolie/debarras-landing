// Ticket 15070 (07/11/2026), suite de l'audit 15015 (suggestion 2) et de l'audit
// 14289 (changements 1, 2 et 5) : la page dit la vérité sur le délai (le code
// arrive en 4 minutes en médiane, la nuit il attend 8 h), on « commence » au lieu
// de « demander un accès », et l'écran de fin a un bouton pour ouvrir Débarras.
// Lit le VRAI index.html, aucun réseau.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');
const entre = (a, b) => { const i = HTML.indexOf(a); assert.ok(i >= 0, a); return HTML.slice(i, HTML.indexOf(b, i)); };
test('15070.1 plus aucun « sous 24 h », ni « Demander un accès »', () => {
  // Le délai de l'accès, pas celui de l'effacement de la photo (ticket 24038).
  assert.doesNotMatch(HTML.replace('puis effacée dans les 24 heures', ''), /24\s?h/);
  assert.doesNotMatch(HTML, /Demander un accès/);
  assert.doesNotMatch(HTML, /Envoyer ma demande/);
});

test('15070.2 sous le bouton du formulaire, un délai ; le bouton annonce un lien', () => {
  assert.match(entre('<div class="form-actions">', '</div>'), />Recevoir mon lien</);
  assert.match(entre('<div class="form-actions">', '</div>'), /id="delai-formulaire">[^<]*5 minutes/);
});

test('15070.3 l\'écran de fin dit le délai, le nom du courriel, les indésirables et mène à l\'application', () => {
  const merci = entre('<div class="merci" id="merci">', '<!-- Demande retenue');
  assert.match(merci, /id="delai-merci">[^<]*5 minutes/);
  assert.match(merci, /« Ton accès à Débarras »/);
  assert.match(merci, /indésirables/);
  assert.match(merci, /<a href="https:\/\/app\.debarras\.app">J'ai mon code, je vais dans l'application<\/a>/);
  // L'écran « On vérifie ta demande. » (demande retenue) : ni délai ni code.
  const controle = entre('<div class="merci" id="controle">', '</div>');
  assert.match(controle, /On vérifie ta demande\./);
  assert.doesNotMatch(controle, /minutes|code/);
});

test('15070.4 on commence par la photo, en haut et en bas ; le formulaire reste ouvert sans photo', () => {
  assert.match(entre('<label class="depot"', '</label>'), /Commencer avec une photo/);
  assert.match(entre('<footer class="fin">', '</footer>'), /href="#estimation">Commencer avec une photo<\/a>/);
  assert.match(HTML, /id="estimation"/);
  assert.match(entre('<header class="ouverture', '</header>'), /<a href="#acces">Commencer sans photo<\/a>/);
  assert.match(HTML, /@media \(max-width: 640px\) \{[^}]*\.barre \{[^}]*position: sticky; top: 0;/);
});

test('15070.5 le premier écran dit ce que c\'est et ce que ça coûte ; la bêta est dite plus bas', () => {
  const haut = entre('<header class="ouverture', '</header>');
  assert.match(haut, /leboncoin, Vinted et eBay/);
  assert.match(haut, /0 € si rien ne se vend\./);
  assert.match(haut, /5 % de commission/);
  assert.match(HTML, /Débarras est en bêta\./);
  assert.doesNotMatch(HTML, /après leur validation|trente secondes|Tu gagnes plus|20 à 60 %/);
});

test('15070.8 la page dit que tout ne se vend pas (décision nouvelle-page-accueil-20261225)', () => {
  assert.match(HTML, /Moins d'un objet sur cinq se vend dans son premier mois/);
});

// Le libellé du bouton de fin (un peu plus de 39 caractères) dépasse un écran de
// téléphone tant que .bouton reste en nowrap : mesure du 07/11/2026, #merci à 394 px
// de large pour un écran de 375 (run 15092). Sur l'écran de fin, le bouton passe à la ligne.
test('15070.6 sur l\'écran de fin, le bouton peut passer à la ligne (pas de débordement à 375 px)', () => {
  assert.match(HTML, /\.merci \.bouton \{[^}]*white-space: normal;[^}]*\}/);
});

// Audit 14289, changement 4 (revu par le ticket 21934, 17/12/2026) : l'etal ne montre
// que des objets reellement vendus, au prix obtenu. Il n'est plus fait de quatre
// cartes a la main mais d'un carrousel ecrit depuis ventes-carrousel.json (tests 21934).
// Reste ici la regle de fond : pas d'objet « En vente », pas de prix « annonce ».
test('15070.7 l\'etal : que des objets vendus, au prix obtenu, jamais « En vente » ni « Annoncee »', () => {
  const etal = entre('<!-- CARROUSEL-DEBUT', '<!-- CARROUSEL-FIN -->');
  assert.ok(etal.split('<article class="vente"').length - 1 >= 5);
  assert.doesNotMatch(etal, /En vente|Annoncée/);
  assert.equal(etal.split('<p class="prix">Vendu <b>').length - 1, etal.split('<article class="vente"').length - 1);
  assert.match(entre('<p class="etal-note">', '</p>'), /vraies ventes, dont trois objets à nous\./);
});
