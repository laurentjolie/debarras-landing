// Ticket 22117 : chaque page servie porte les liens mentions légales, CGU, confidentialité.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const racine = new URL('../', import.meta.url);
for (const page of ['index.html', 'equipe.html', 'maintenance.html']) {
  test(`22117.1 ${page} porte les trois liens`, () => {
    const h = readFileSync(new URL(page, racine), 'utf8');
    for (const c of ['mentions-legales', 'cgu', 'confidentialite'])
      assert.match(h, new RegExp(`href="https://app\\.debarras\\.app/${c}"`));
  });
}
