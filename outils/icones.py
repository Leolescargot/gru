#!/usr/bin/env python3
"""Génère les icônes PNG de Gru à partir de icons/icon.svg (dessin décidé, à ne pas modifier).

Utilisation, depuis le dossier du projet :  python3 outils/icones.py

Outils déjà présents sur le Mac : qlmanage (aperçu rapide de macOS, qui dessine le SVG avec WebKit)
et Python 3 sans bibliothèque externe. Le script :
  1. fait dessiner le SVG par qlmanage en 512, 192 et 180 pixels ;
  2. retire la couche de transparence (iOS remplirait la transparence en noir) ;
  3. vérifie que le mot « Gru » est bien dessiné (pixels blancs sur la bande rouge) ;
  4. vérifie que le texte reste dans la zone sûre d'une icône maskable
     (disque central de 80 % du diamètre, soit un rayon de 40 % du côté).
"""
import math
import os
import struct
import subprocess
import sys
import tempfile
import zlib

PROJET = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
SVG = os.path.join(PROJET, "icons", "icon.svg")
SORTIES = [("icon-512.png", 512), ("icon-192.png", 192), ("icon-180.png", 180)]


def lire_png(chemin):
    with open(chemin, "rb") as f:
        donnees = f.read()
    assert donnees[:8] == b"\x89PNG\r\n\x1a\n", "pas un PNG"
    pos, idat = 8, b""
    while pos < len(donnees):
        longueur, = struct.unpack(">I", donnees[pos:pos + 4])
        type_ = donnees[pos + 4:pos + 8]
        contenu = donnees[pos + 8:pos + 8 + longueur]
        if type_ == b"IHDR":
            largeur, hauteur, profondeur, couleur = struct.unpack(">IIBB", contenu[:10])
        elif type_ == b"IDAT":
            idat += contenu
        pos += 12 + longueur
    assert profondeur == 8 and couleur in (2, 6), "format PNG inattendu"
    canaux = 4 if couleur == 6 else 3
    brut = zlib.decompress(idat)
    pas = largeur * canaux
    lignes, precedente, i = [], bytearray(pas), 0
    for _ in range(hauteur):
        filtre = brut[i]
        ligne = bytearray(brut[i + 1:i + 1 + pas])
        i += 1 + pas
        for x in range(pas):
            a = ligne[x - canaux] if x >= canaux else 0
            b = precedente[x]
            c = precedente[x - canaux] if x >= canaux else 0
            if filtre == 1:
                ligne[x] = (ligne[x] + a) & 255
            elif filtre == 2:
                ligne[x] = (ligne[x] + b) & 255
            elif filtre == 3:
                ligne[x] = (ligne[x] + (a + b) // 2) & 255
            elif filtre == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                ligne[x] = (ligne[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        lignes.append(ligne)
        precedente = ligne
    pixels = [[tuple(l[x * canaux:(x + 1) * canaux]) for x in range(largeur)] for l in lignes]
    return largeur, hauteur, pixels


def ecrire_png_rvb(chemin, largeur, hauteur, pixels):
    def bloc(type_, contenu):
        return struct.pack(">I", len(contenu)) + type_ + contenu + struct.pack(">I", zlib.crc32(type_ + contenu) & 0xFFFFFFFF)
    brut = b"".join(b"\x00" + bytes(v for p in ligne for v in p[:3]) for ligne in pixels)
    with open(chemin, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(bloc(b"IHDR", struct.pack(">IIBBBBB", largeur, hauteur, 8, 2, 0, 0, 0)))
        f.write(bloc(b"IDAT", zlib.compress(brut, 9)))
        f.write(bloc(b"IEND", b""))


def dessiner(taille, dossier):
    subprocess.run(["qlmanage", "-t", "-s", str(taille), "-o", dossier, SVG], check=True, capture_output=True)
    return lire_png(os.path.join(dossier, "icon.svg.png"))


def main():
    erreurs = []
    with tempfile.TemporaryDirectory() as tmp:
        for nom, taille in SORTIES:
            largeur, hauteur, px = dessiner(taille, tmp)
            if (largeur, hauteur) != (taille, taille):
                erreurs.append("%s : taille %dx%d au lieu de %d" % (nom, largeur, hauteur, taille))
                continue
            if len(px[0][0]) == 4 and any(p[3] < 255 for ligne in px for p in ligne):
                erreurs.append(nom + " : pixels transparents")
            # Texte « Gru » : pixels presque blancs.
            blancs = [(x, y) for y, ligne in enumerate(px) for x, p in enumerate(ligne) if min(p[:3]) > 235]
            part = len(blancs) / (taille * taille)
            if part < 0.05:
                erreurs.append("%s : texte « Gru » absent ou trop petit (%.1f %% de blanc)" % (nom, part * 100))
            centre = taille / 2
            rayon_max = max(math.hypot(x + 0.5 - centre, y + 0.5 - centre) for x, y in blancs) if blancs else 0
            limite = 0.4 * taille
            xs = [x for x, _ in blancs]
            ys = [y for _, y in blancs]
            print("%-13s %dx%d, texte blanc : %.1f %% de l'image, de x=%d à %d et de y=%d à %d ; "
                  "point de texte le plus éloigné du centre : %.0f px (zone sûre maskable : %.0f px)"
                  % (nom, taille, taille, part * 100, min(xs), max(xs), min(ys), max(ys), rayon_max, limite))
            if rayon_max > limite:
                erreurs.append("%s : le texte sort de la zone sûre maskable" % nom)
            ecrire_png_rvb(os.path.join(PROJET, "icons", nom), taille, taille, px)
    if erreurs:
        print("\nPROBLÈMES :\n  " + "\n  ".join(erreurs))
        sys.exit(1)
    print("\nIcônes écrites dans icons/ et vérifiées.")


if __name__ == "__main__":
    main()
