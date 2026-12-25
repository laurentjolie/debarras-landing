// Ticket 24084 (25/12/2026) : le carrousel ne montre pas une vente que le registre des retours
// dit remboursee, meme sans commission rendue. Rejeu dans un dossier jetable : faux HOME, fausse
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

function rejouer(registre) {
  const home = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), '24084-'));
  const depot = path.join(home, 'depot');
  fs.mkdirSync(path.join(depot, 'outils'), { recursive: true });
  fs.writeFileSync(path.join(depot, 'outils/extraire-ventes-carrousel.py'), SCRIPT);
  execFileSync('python3', ['-c', PREPARE, home, SELECTION.join(',')]);
  fs.mkdirSync(path.join(home, 'Co-work/retours'), { recursive: true });
  if (registre !== null) fs.writeFileSync(path.join(home, 'Co-work/retours/REGISTRE.md'), registre);
  const r = spawnSync('python3', [path.join(depot, 'outils/extraire-ventes-carrousel.py')],
    { env: { ...process.env, HOME: home }, encoding: 'utf8' });
  const ventes = fs.existsSync(path.join(depot, 'ventes-carrousel.json'))
    ? JSON.parse(fs.readFileSync(path.join(depot, 'ventes-carrousel.json'), 'utf8')).ventes : null;
  return { ...r, ventes };
}
const ligne = (txt) => '## Journal\n| 25/12 | Essai | ' + txt + ' |\n';

test('24084.1 registre sans remboursement : les 7 cartes sortent', () => {
  const r = rejouer('## Journal\n');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.ventes.length, 7);
});

test('24084.2 une entree actee « remboursé » sur une vente retenue, sans commission rendue, bloque', () => {
  const r = rejouer(ligne('objet 136, vente 100136 | Prix intégralement remboursé à l’acheteur. Secret-du-deposant'));
  assert.notEqual(r.status, 0, 'le carrousel ne doit pas sortir');
  assert.equal(r.ventes, null, 'aucun fichier de ventes ecrit');
  assert.match(r.stderr, /100136/);
  assert.doesNotMatch(r.stdout + r.stderr, /Secret-du-deposant|intégralement/, 'aucun texte du registre repris');
});

test('24084.3 meme chose reperee par l\'objet seul', () => {
  const r = rejouer(ligne('objet 197 | Remboursé à l’acheteur.'));
  assert.notEqual(r.status, 0);
});

test('24084.4 une phrase qui nie un remboursement, ou un autre numero, ne bloque pas', () => {
  const r = rejouer(ligne('vente 100136 | Aucun remboursement promis.') + ligne('vente 999 | Remboursé.'));
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.ventes.length, 7);
});

test('24084.5 registre introuvable : on ne publie pas sans avoir pu verifier', () => {
  const r = rejouer(null);
  assert.notEqual(r.status, 0);
  assert.equal(r.ventes, null);
});
