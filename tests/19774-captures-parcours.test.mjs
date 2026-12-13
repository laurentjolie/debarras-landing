// Ticket 19774 (13/12/2026) : les quatre étapes du parcours montrent la vraie app en thème clair.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const HTML = fs.readFileSync(path.join(DEPOT, 'index.html'), 'utf8');

test('19774.1 chaque étape porte sa capture, avec un texte alternatif', () => {
  for (const n of ['01', '02', '03', '04']) {
    const re = new RegExp(`<img class="etape-capture" src="captures/etape-${n}\\.webp"[^>]* alt="[^"]{20,}">\\s*<span class="rang">${n}</span>`);
    assert.match(HTML, re, `étape ${n}`);
    assert.ok(fs.statSync(path.join(DEPOT, `captures/etape-${n}.webp`)).size > 5000, `fichier ${n}`);
  }
});
