// Ticket 24100 (25/12/2026) : le carrousel distingue un remboursement acte d'une demande ou d'un refus.
// (suite du 24084) Rejeu dans un dossier jetable : faux HOME, fausse
// base, faux registre ; le script copie est celui du depot, non modifie pour l'occasion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SCRIPT = fs.readFileSync(path.join(DEPOT, 'outils/extraire-ventes-carrousel.py'), 'utf8');
const SELECTION = SCRIPT.match(/SELECTION = \[([\s\S]*?)\]/)[1].split(',').map((x) => Number(x.trim()));
const PREPARE = `
import sqlite3, sys, os
from PIL import Image
home, ids = sys.argv[1], [int(x) for x in sys.argv[2].split(',')]
d = home + '/Agentic/debarras/data'
os.makedirs(d)
Image.new('RGB', (400, 500)).save(d + '/p.jpg')
db = sqlite3.connect(d + '/debarras2.sqlite')
db.executescript("create table ventes(id,canal,montant_cts,objet_id,etat,net_cts);create table objets(id,titre);"
                 "create table photos(objet_id,fichier,ecartee_le,rang);create table commissions_rendues(vente_id);")
for i in ids:
    db.execute("insert into ventes values(?,?,?,?,?,?)", (i + 100000, 'leboncoin', 1000, i, 'finalisée', 950))
    db.execute("insert into objets values(?,?)", (i, 'Essai'))
    db.execute("insert into photos values(?,?,?,?)", (i, 'p.jpg', None, 1))
db.commit()
`;

function rejouer(registre, commission = null) {
  const home = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), '24100-'));
  const depot = path.join(home, 'depot');
  fs.mkdirSync(path.join(depot, 'outils'), { recursive: true });
  fs.writeFileSync(path.join(depot, 'outils/extraire-ventes-carrousel.py'), SCRIPT);
  execFileSync('python3', ['-c', PREPARE, home, SELECTION.join(',')]);
  if (commission !== null) execFileSync('python3', ['-c', "import sqlite3,sys;d=sqlite3.connect(sys.argv[1]+'/Agentic/debarras/data/debarras2.sqlite');d.execute('insert into commissions_rendues values(?)',(int(sys.argv[2]),));d.commit()", home, String(commission)]);
  fs.mkdirSync(path.join(home, 'Co-work/retours'), { recursive: true });
  if (registre !== null) fs.writeFileSync(path.join(home, 'Co-work/retours/REGISTRE.md'), registre);
  const r = spawnSync('python3', [path.join(depot, 'outils/extraire-ventes-carrousel.py')],
    { env: { ...process.env, HOME: home }, encoding: 'utf8' });
  const ventes = fs.existsSync(path.join(depot, 'ventes-carrousel.json'))
    ? JSON.parse(fs.readFileSync(path.join(depot, 'ventes-carrousel.json'), 'utf8')).ventes : null;
  return { ...r, ventes };
}
const ligne = (txt) => '## Journal\n| 25/12 | Essai | vente 100136 | ' + txt + ' |\n';
const bloque = (r) => { assert.notEqual(r.status, 0, 'le carrousel ne doit pas sortir'); assert.equal(r.ventes, null); };
const sort = (r) => { assert.equal(r.status, 0, r.stderr); assert.equal(r.ventes.length, 7); };

test('24100.1 « Demande refusée, acheteur non remboursé. » laisse sortir les 7 cartes', () => sort(rejouer(ligne('Demande refusée, acheteur non remboursé.'))));
test('24100.2 « L’acheteur demande à être remboursé. » laisse sortir les 7 cartes', () => sort(rejouer(ligne('L’acheteur demande à être remboursé.'))));
test('24100.3 « Remboursement effectué. » bloque sans commission rendue', () => bloque(rejouer(ligne('Remboursement effectué.'))));
test('24100.4 « Prix intégralement remboursé. » bloque sans commission rendue', () => bloque(rejouer(ligne('Prix intégralement remboursé.'))));
test('24100.5 la commission rendue seule bloque toujours', () => bloque(rejouer("## Journal\n", 100136)));
test('24100.6 le mot « remboursé » après une phrase de refus dans la même ligne ne masque pas un remboursement acté', () =>
  bloque(rejouer(ligne('Première demande refusée. Remboursement effectué le 24/12.'))));
test('24100.7 le registre ne fuit pas dans la sortie', () => {
  const r = rejouer(ligne('Remboursement effectué. Secret-du-deposant'));
  bloque(r);
  assert.doesNotMatch(r.stdout + r.stderr, /Secret-du-deposant|effectué/);
});
