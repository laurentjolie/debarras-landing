// Ticket 658 : aucun fichier publié ne porte un nom ou une adresse du réseau privé Tailscale,
// même en commentaire. Le dépôt étant public, ce test n'écrit pas le nom en cause.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
// Un hôte en .ts.net, ou une adresse 100.64.0.0/10 (celles que Tailscale attribue).
const PRIVE = /\b[a-z0-9-]+\.ts\.net\b|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b/i;

test('658.1 le motif reconnaît un nom et une adresse Tailscale, pas un domaine voisin', () => {
  assert.match('https://machine.exemple.ts.net/api', PRIVE);
  assert.match('100.100.1.2', PRIVE);
  assert.doesNotMatch('fast.fonts.net app.debarras.app 100.20.1.2', PRIVE);
});

test('658.2 aucun fichier texte publié ne porte de nom ni d\'adresse Tailscale', () => {
  const fichiers = execFileSync('git', ['ls-files', '-z'], { cwd: RACINE, encoding: 'utf8' })
    .split('\0').filter((f) => /\.(html|js|mjs|css|txt|xml|json|md|sh|svg|webmanifest)$/.test(f) && !f.startsWith('tests/'));
  assert.ok(fichiers.includes('index.html'), 'index.html doit être parmi les fichiers lus');
  const fautifs = fichiers.filter((f) => PRIVE.test(readFileSync(join(RACINE, f), 'utf8')));
  assert.deepEqual(fautifs, []);
});
