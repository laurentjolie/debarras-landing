// Ticket 19735 (07/12/2026), décision logo-debarras-variante-c (06/12/2026) :
// la landing reprend le logotype et les icônes tirés par le 19734 (« d » presque noir,
// étiquette crème, fond or) : en-tête, favicon, image de partage. Lit les VRAIS
// fichiers du dépôt, aucun réseau.
//
//   node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const lire = (f) => fs.readFileSync(path.join(DEPOT, f), 'utf8');

function taillePng(f) {
  const b = fs.readFileSync(path.join(DEPOT, f));
  assert.equal(b.subarray(1, 4).toString(), 'PNG', `${f} n'est pas un PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

const marques = (html) => [...html.matchAll(/<a class="marque"[^>]*>([\s\S]*?)<\/a>/g)].map(m => m[1]);

test('19735.1 chaque en-tête de la landing montre le logotype, plus le texte « débarras.app »', () => {
  for (const f of ['index.html', 'equipe.html']) {
    const m = marques(lire(f));
    assert.ok(m.length >= 1, `${f} : aucune marque`);
    for (const contenu of m) {
      assert.match(contenu, /<img src="logotype\.svg" alt="Débarras"/, `${f} : ${contenu}`);
      assert.doesNotMatch(contenu, /débarras<span>/, f);
    }
  }
});

test('19735.2 le logotype est celui de la variante C (trois couleurs, fond clair)', () => {
  const svg = lire('logotype.svg');
  assert.match(svg, /aria-label="Débarras"/);
  for (const c of ['#1D1B18', '#FAF7F2']) assert.ok(svg.includes(c), c);
});

test('19735.3 les pages annoncent le favicon variante C et les fichiers existent aux bonnes tailles', () => {
  for (const f of ['index.html', 'equipe.html']) {
    const html = lire(f);
    assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="favicon\.svg">/, f);
    assert.match(html, /<link rel="icon" type="image\/png" sizes="32x32" href="favicon-32\.png">/, f);
    assert.match(html, /<link rel="apple-touch-icon" href="apple-touch-icon\.png">/, f);
  }
  assert.match(lire('favicon.svg'), /#D9A441/);
  assert.deepEqual(taillePng('favicon-32.png'), [32, 32]);
  assert.deepEqual(taillePng('favicon-16.png'), [16, 16]);
  assert.deepEqual(taillePng('apple-touch-icon.png'), [180, 180]);
  const ico = fs.readFileSync(path.join(DEPOT, 'favicon.ico'));
  assert.deepEqual([...ico.subarray(0, 4)], [0, 0, 1, 0], 'favicon.ico n\'est pas une icône');
});

test('19735.4 l\'image de partage reste en 1200 × 630 et porte le logotype (or de la variante C)', () => {
  assert.deepEqual(taillePng('partage.png'), [1200, 630]);
  assert.match(lire('index.html'), /<meta property="og:image" content="https:\/\/debarras\.app\/partage\.png">/);
  // L'image est tirée de partage.html par outils/image-de-partage.mjs : la source porte le logotype.
  assert.match(lire('outils/partage.html'), /logotype\.svg/);
});
