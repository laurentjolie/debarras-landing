#!/usr/bin/env python3
"""Ticket 21934 : fabrique ventes-carrousel.json et ventes/*.webp.

Lit en LECTURE SEULE la base de l'application (~/Agentic/debarras/data/debarras2.sqlite,
table ventes + objets + photos) et les photos d'annonces. N'ecrit que dans ce depot.
Le choix des objets est a la main (photo nette, bien cadree, pas de vetement en boule,
pas de photo sombre, pas de filigrane) et n'est pas recalcule : SELECTION ci-dessous.
Une vente n'est retenue que si elle est « finalisee », hors vente directe.
Aucune donnee de deposant n'est lue : ni acheteur, ni compte, ni lieu.
"""
import json, os, re, sqlite3, sys
from PIL import Image

APP = os.path.expanduser('~/Agentic/debarras/data')
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# objet_id retenus (le cliche principal non ecarte de chacun) : des ventes ordinaires, deja versees
SELECTION = [310, 136, 129, 270, 126, 304, 197]
# Titres courts : celui de l'annonce ne tient pas sur une carte de telephone.
TITRES = {310: 'Siège vélo enfant Urban Iki', 136: 'Tente de jeu Moulin Roty', 129: 'Jeu HABA, complet',
          270: 'Pull Asphalte en laine mérinos', 126: 'Boîte à déjeuner Monbento',
          304: 'Montre Casio Edifice', 197: 'Caméscope Panasonic'}
# Ticket 24036 : ventes finalisees dont le prix a ete rendu a l'acheteur. Le tri « finalisee » ne
# les ecarte pas (la base garde l'etat). Le registre des retours est du texte (~/Co-work/retours/REGISTRE.md) :
# la liste se tient ici, a la main, avec la preuve. Une vente a commission rendue est aussi ecartee.
REMBOURSEES = {137: 'flash Pentax, lot 80502972 : 50 EUR rendus a l\'acheteur, accord de la deposante le 14/11 (ticket 16851)'}
REGISTRE = os.path.expanduser('~/Co-work/retours/REGISTRE.md')
PLATEFORMES = {'vinted': 'Vinted', 'leboncoin': 'leboncoin', 'ebay': 'eBay'}
L, H = 400, 500

def remboursements_du_registre():
    # Ticket 24084 : une ligne du registre qui dit « rembours(e) » et nomme une vente ou un objet
    # (« vente 120000 », « objet 120 ») acte le remboursement, avec ou sans commission rendue. On ne
    # garde que les numeros : rien du texte du registre (donnees de deposants) n'est repris ni affiche.
    # Registre illisible : on s'arrete, on ne publie pas sans avoir pu verifier.
    try:
        lignes = open(REGISTRE, encoding='utf-8').read().splitlines()
    except OSError:
        sys.exit('registre des retours illisible : impossible de verifier les remboursements')
    # Ticket 24100 : une demande, un refus ou une negation n'est pas un remboursement. On lit phrase par
    # phrase : une phrase acte si elle dit « remboursement effectue/acte » ou « rembourse(e) », sans mot
    # de demande, de refus ou de negation. Indication structuree, sans ambiguite : « rembourse=oui ».
    ventes, objets = set(), set()
    for l in lignes:
        acte = False
        for ph in re.split(r'(?<=[.!?;])\s+', l):
            if re.search(r'\brembourse\s*[=:]\s*oui\b', ph, re.I):
                acte = True
            elif re.search(r'\brembours(?:é|e|ée|és|ées|ement)\b', ph, re.I) and not re.search(
                    r'\b(?:non|pas|aucun|aucune|jamais|refus\w*|demand\w*|souhait\w*|voudr\w*|veut|attend\w*|à être|a être|si|ni)\b',
                    ph, re.I):
                acte = True
        if not acte: continue
        for mot, n in re.findall(r'\b(vente|objet)\s*(?:n°\s*)?(\d+)\b', l, re.I):
            (ventes if mot.lower() == 'vente' else objets).add(int(n))
    return ventes, objets

def prix_seulement():
    # Ne relit que le prix et la part versee, ne touche ni photos ni selection.
    f = ICI + '/ventes-carrousel.json'
    d = json.load(open(f, encoding='utf-8'))
    db = sqlite3.connect('file:' + APP + '/debarras2.sqlite?mode=ro', uri=True)
    for v in d['ventes']:
        r = db.execute("select montant_cts, net_cts from ventes where id=? and etat='finalisée'", (v['vente_id'],)).fetchone()
        if r: v['prix_vendu_eur'], v['touche_eur'] = r[0] / 100, r[1] / 100
    with open(f, 'w', encoding='utf-8') as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1)
        fh.write('\n')

def main():
    db = sqlite3.connect('file:' + APP + '/debarras2.sqlite?mode=ro', uri=True)
    v_reg, o_reg = remboursements_du_registre()
    os.makedirs(ICI + '/ventes', exist_ok=True)
    sortie = []
    for oid in SELECTION:
        v = db.execute("select v.id, v.canal, v.montant_cts, o.titre, v.net_cts from ventes v join objets o on o.id=v.objet_id "
                       "where o.id=? and v.etat='finalisée' and v.canal<>'direct'", (oid,)).fetchone()
        if not v: sys.exit('objet %d : pas de vente finalisee sur une plateforme' % oid)
        if oid in REMBOURSEES or db.execute("select 1 from commissions_rendues where vente_id=?", (v[0],)).fetchone():
            sys.exit('objet %d : vente remboursee, ne va pas au carrousel' % oid)
        if v[0] in v_reg or oid in o_reg:
            sys.exit('objet %d, vente %d : remboursement acte au registre, ne va pas au carrousel' % (oid, v[0]))
        f = db.execute("select fichier from photos where objet_id=? and ecartee_le is null order by rang limit 1", (oid,)).fetchone()[0]
        im = Image.open(APP + '/' + f).convert('RGB')
        r = max(L / im.width, H / im.height)
        im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
        x, y = (im.width - L) // 2, (im.height - H) // 2
        im.crop((x, y, x + L, y + H)).save('%s/ventes/%d.webp' % (ICI, oid), 'WEBP', quality=72, method=6)
        sortie.append({'vente_id': v[0], 'objet_id': oid, 'plateforme': PLATEFORMES[v[1]],
                       'prix_vendu_eur': v[2] / 100, 'touche_eur': v[4] / 100,
                       'titre': TITRES.get(oid, v[3]), 'photo': 'ventes/%d.webp' % oid})
    with open(ICI + '/ventes-carrousel.json', 'w', encoding='utf-8') as fh:
        json.dump({'source': 'debarras2.sqlite, tables ventes/objets/photos, ventes finalisees', 'ventes': sortie},
                  fh, ensure_ascii=False, indent=1)
        fh.write('\n')
    print(len(sortie), 'objets')

if '--prix-seulement' in sys.argv: prix_seulement()
else: main()
