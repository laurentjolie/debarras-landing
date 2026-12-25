// Ticket 24038 : la page dit, sous le bouton photo, ce que devient la photo du visiteur. La photo part dès
// qu'elle est choisie (24104) : la phrase doit être visible avant, donc hors du bloc de résultat caché.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HTML = fs.readFileSync(path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'index.html'), 'utf8');

test('24038 sous le bouton : lue par une IA, effacée dans les 24 heures, 30 jours avec une inscription', () => {
  const form = HTML.match(/<form class="estimation"[\s\S]*?<\/form>/)[0];
  const apres = form.slice(form.indexOf('id="f-estimation-photo"'), form.indexOf('id="estimation-resultat"'));
  assert.match(apres, /Ta photo est lue par une IA \(Anthropic, aux États-Unis\), puis effacée dans les 24 heures\./);
  assert.match(apres, /Si tu t’inscris pour déposer cet objet, on la garde 30 jours au plus\./);
});
