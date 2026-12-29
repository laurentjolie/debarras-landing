// Ticket 24824 : « Il faut installer une application ? » nomme Google Play pour Android,
// même texte dans la page et dans les données FAQPage, sans promettre de notifications.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const TEXTE = "Non. Débarras s'ouvre dans le navigateur de ton téléphone. Sur Android, l'application est aussi sur Google Play. Sur iPhone, tu peux l'ajouter à ton écran d'accueil.";
test('24824.1 la page et les données FAQPage portent le même texte, avec Google Play', () => {
  const m = h.match(/<summary>Il faut installer une application \?<\/summary>\s*<p>([^<]*)<\/p>/);
  assert.ok(m, 'réponse de la page introuvable');
  const ld = h.match(/<script type="application\/ld\+json">(\{"@context".*?)<\/script>/s);
  const q = JSON.parse(ld[1]).mainEntity.find((x) => x.name === 'Il faut installer une application ?');
  assert.equal(m[1], TEXTE);
  assert.equal(q.acceptedAnswer.text, TEXTE);
  assert.match(m[1], /Google Play/);
});
test('24824.2 la réponse ne promet pas de notifications', () => {
  const m = h.match(/<summary>Il faut installer une application \?<\/summary>\s*<p>([^<]*)<\/p>/);
  assert.doesNotMatch(m[1], /notification/i);
});
