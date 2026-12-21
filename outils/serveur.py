#!/usr/bin/env python3
"""Serveur local pour essayer Gru sur l'ordinateur, comme sur GitHub Pages (sous-dossier /gru/).

Utilisation, dans le Terminal, depuis le dossier du projet :  python3 outils/serveur.py
puis ouvrir http://localhost:8080/gru/ dans Safari. Arrêt : ctrl + C.

Les fichiers sont envoyés avec « Cache-Control: no-cache » : le navigateur redemande toujours
la version à jour, ce qui évite de tester une ancienne copie après une modification.
"""
import functools
import http.server
import os
import sys
import tempfile

PROJET = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


class Gestionnaire(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    racine = tempfile.mkdtemp(prefix="gru-serveur-")
    os.symlink(PROJET, os.path.join(racine, "gru"))
    os.chdir(racine)
    serveur = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(Gestionnaire, directory=racine))
    print("Gru : http://localhost:%d/gru/   (arrêt : ctrl + C)" % port, flush=True)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
