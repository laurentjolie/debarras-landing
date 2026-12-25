import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const EQ = readFileSync(new URL('../equipe.html', import.meta.url), 'utf8');
const LLM = readFileSync(new URL('../llms.txt', import.meta.url), 'utf8');
test('23904.1 equipe : plus de « jamais sans ton feu vert » (publication à 24 h, REGLES.md:105)', () => {
  assert.doesNotMatch(EQ, /Jamais<\/b> il ne publie sans ton feu vert/);
  assert.match(EQ, /ou le lendemain si tu n'as rien dit/);
});
test('23904.2 llms.txt : plus de « Envoi postal uniquement », la main propre est dite', () => {
  assert.doesNotMatch(LLM, /Envoi postal uniquement/);
  assert.match(LLM, /main propre possible, objet par objet, sans commission/);
});
