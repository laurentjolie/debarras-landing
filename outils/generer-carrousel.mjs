#!/usr/bin/env node
// Ticket 21934 : ecrit les cartes du carrousel « De vrais objets, de vrais prix »
// dans index.html, entre <!-- CARROUSEL-DEBUT --> et <!-- CARROUSEL-FIN -->, a partir
// de ventes-carrousel.json (lui-meme produit par extraire-ventes-carrousel.py).
// Usage : node outils/generer-carrousel.mjs   (idempotent)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEPOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const echappe = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const prixFr = (eur) => (Number.isInteger(eur) ? String(eur) : eur.toFixed(2).replace('.', ',')) + ' €';

export function blocCarrousel(ventes) {
  const cartes = ventes.map((v) => `        <article class="vente" data-vente="${v.vente_id}">
          <img src="${v.photo}" width="400" height="500" loading="lazy" decoding="async" alt="${echappe(v.titre)}">
          <div class="vente-corps">
            <span class="puce">${echappe(v.plateforme)}</span>
            <h3>${echappe(v.titre)}</h3>
            <p class="prix mono">Vendu <b>${prixFr(v.prix_vendu_eur)}</b></p>
          </div>
        </article>`).join('\n');
  return `<!-- CARROUSEL-DEBUT : écrit par outils/generer-carrousel.mjs depuis ventes-carrousel.json (ventes finalisées, prix réellement obtenus) -->
    <div class="carrousel">
      <button type="button" id="carrousel-prec" class="carrousel-fleche carrousel-fleche--prec" aria-label="Objets précédents">‹</button>
      <div class="carrousel-piste" id="carrousel-piste" role="region" aria-label="Objets vendus" tabindex="0">
${cartes}
      </div>
      <button type="button" id="carrousel-suiv" class="carrousel-fleche carrousel-fleche--suiv" aria-label="Objets suivants">›</button>
    </div>
    <p class="etal-note">
      ${ventes.length} objets réellement vendus grâce à l'application. Les prix sont ceux
      réellement obtenus, pas des exemples.
    </p>
    <!-- CARROUSEL-FIN -->`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = path.join(DEPOT, 'index.html');
  const html = fs.readFileSync(f, 'utf8');
  const donnees = JSON.parse(fs.readFileSync(path.join(DEPOT, 'ventes-carrousel.json'), 'utf8'));
  const re = /<!-- CARROUSEL-DEBUT[\s\S]*?<!-- CARROUSEL-FIN -->/;
  if (!re.test(html)) { console.error('marqueurs absents'); process.exit(1); }
  fs.writeFileSync(f, html.replace(re, () => blocCarrousel(donnees.ventes)));
  console.log(donnees.ventes.length + ' cartes ecrites');
}
