import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const DEPOT = path.resolve(import.meta.dirname, '..');

test('17973.1 : la note d\'hébergement n\'est pas un fichier publié', () => {
  const suivis = execFileSync('git', ['ls-files'], { cwd: DEPOT, encoding: 'utf8' }).split('\n');
  assert.equal(suivis.includes('HEBERGEMENT.md'), false);
});

test('17973.2 : aucune page publiée ne renvoie à HEBERGEMENT.md', () => {
  for (const f of ['index.html', 'equipe.html', 'llms.txt']) {
    assert.doesNotMatch(fs.readFileSync(path.join(DEPOT, f), 'utf8'), /HEBERGEMENT\.md/, f);
  }
});
