// Le parcours tient en quatre étapes écrites, sans capture (24104) : celle de l'étape 1 montrait
// « Aucune caméra trouvée sur cet appareil ». Si une image y revient, elle doit exister et se dire.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const HTML = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('19774.1 quatre étapes numérotées, la première et la dernière au déposant, aucune capture', () => {
  const bloc = HTML.slice(HTML.indexOf('<div class="etapes">'), HTML.indexOf('Qui est derrière.'));
  assert.deepEqual([...bloc.matchAll(/<article class="(etape[^"]*)">\s*<span class="rang">(\d)<\/span>/g)].map(m => [m[2], m[1].includes('etape--toi')]),
    [['1', true], ['2', false], ['3', false], ['4', true]]);
  assert.doesNotMatch(HTML, /captures\/|etape-capture/);
});

test('19774.2 toute image citée par la page existe et porte un texte alternatif', () => {
  for (const [img] of HTML.matchAll(/<img [^>]*>/g)) {
    assert.match(img, / alt="[^"]+"/, img);
    const src = img.match(/ src="([^"]+)"/);
    if (src) assert.ok(fs.existsSync(new URL('../' + src[1], import.meta.url)), src[1]);
  }
});
