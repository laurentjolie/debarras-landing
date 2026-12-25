import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const EQ = readFileSync(new URL('../equipe.html', import.meta.url), 'utf8');
const IDX = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('23901.1 index : le lien après estimation ne réécrit pas l\'adresse (?id=)', () => {
  assert.doesNotMatch(IDX, /setAttribute\('href', '\?id='/);
});
test('23901.2 equipe : avec ?c=meta&d=parents-v1, les liens d\'accès portent le code', () => {
  const m = EQ.match(/<script>(\(function\(\)\{var q=location\.search;[\s\S]*?)<\/script>/);
  assert.ok(m, 'script absent');
  const liens = [{ href: './?c=equipe#acces' }, { href: './?c=equipe#acces' }];
  const ctx = { location: { search: '?c=meta&d=parents-v1' }, document: { querySelectorAll: () => ({ forEach: f => liens.forEach(f) }) } };
  vm.runInNewContext(m[1], ctx);
  for (const a of liens) assert.equal(a.href, './?c=meta&d=parents-v1#acces');
  assert.equal((EQ.match(/href="\.\/\?c=equipe#acces"/g) || []).length, 2);
});
