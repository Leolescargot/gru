#!/usr/bin/env python3
"""Vérification automatique du hors ligne et de la mise à jour de Gru, avec Firefox sans fenêtre.

Utilisation, depuis le dossier du projet :  python3 outils/verif-hors-ligne.py
Nécessite Firefox (/Applications/Firefox.app). Python 3 seul, sans bibliothèque externe.

Le script travaille sur une COPIE temporaire du projet (le projet n'est jamais modifié) :
  1. sert la copie sur http://127.0.0.1:8765/gru/ (sous-dossier, comme GitHub Pages) ;
  2. premier lancement avec réseau : le service worker met tout en cache ; on enregistre
     une progression et un réglage, comme le ferait un joueur ;
  3. ARRÊTE le serveur et recharge : l'app doit s'ouvrir et fonctionner hors ligne ;
  4. publie une version 2 et relance l'app : ce lancement affiche encore la version 1, mais le
     bandeau « Recharger » apparaît sans rechargement ; le lancement suivant affiche la version 2 ;
  5. publie une version 3 PENDANT une session de jeu : le bandeau attend la fin de la session,
     l'app ne se recharge jamais d'elle-même ; « Recharger » donne la version 3 ;
  6. vérifie que la progression et les réglages ont traversé toutes les mises à jour.
"""
import base64
import json
import os
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time

FIREFOX = "/Applications/Firefox.app/Contents/MacOS/firefox"
PORT_APP = 8765
PORT_BIDI = 9334
URL = "http://127.0.0.1:%d/gru/" % PORT_APP
PROJET = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))


# ---------- Client WebSocket minimal (RFC 6455) ----------

class WebSocket:
    def __init__(self, hote, port, chemin):
        self.s = socket.create_connection((hote, port), timeout=60)
        cle = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(("GET %s HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        "Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n" % (chemin, hote, port, cle)).encode())
        reponse = b""
        while b"\r\n\r\n" not in reponse:
            reponse += self.s.recv(1)
        if b" 101 " not in reponse.split(b"\r\n")[0]:
            raise RuntimeError("Connexion WebSocket refusée : " + reponse.decode(errors="replace"))

    def envoyer(self, texte):
        donnees = texte.encode()
        masque = os.urandom(4)
        entete = bytes([0x81])
        n = len(donnees)
        if n < 126:
            entete += bytes([0x80 | n])
        elif n < 65536:
            entete += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            entete += bytes([0x80 | 127]) + struct.pack(">Q", n)
        self.s.sendall(entete + masque + bytes(b ^ masque[i % 4] for i, b in enumerate(donnees)))

    def _lire(self, n):
        out = b""
        while len(out) < n:
            morceau = self.s.recv(n - len(out))
            if not morceau:
                raise RuntimeError("WebSocket fermée")
            out += morceau
        return out

    def recevoir(self):
        message = b""
        while True:
            b1, b2 = self._lire(2)
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._lire(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._lire(8))[0]
            masque = self._lire(4) if b2 & 0x80 else None
            donnees = self._lire(n)
            if masque:
                donnees = bytes(b ^ masque[i % 4] for i, b in enumerate(donnees))
            message += donnees
            if b1 & 0x80:
                return message.decode()


class Navigateur:
    """Pilotage de Firefox par WebDriver BiDi."""

    def __init__(self):
        self.profil = tempfile.mkdtemp(prefix="gru-profil-")
        with open(os.path.join(self.profil, "user.js"), "w") as f:
            f.write('user_pref("browser.shell.checkDefaultBrowser", false);\n'
                    'user_pref("datareporting.policy.dataSubmissionEnabled", false);\n'
                    'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);\n'
                    'user_pref("browser.aboutwelcome.enabled", false);\n')
        self.proc = subprocess.Popen([FIREFOX, "--headless", "--no-remote", "--profile", self.profil,
                                      "--remote-debugging-port", str(PORT_BIDI), "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                self.ws = WebSocket("127.0.0.1", PORT_BIDI, "/session")
                break
            except OSError:
                time.sleep(0.3)
        else:
            raise RuntimeError("Firefox ne répond pas")
        self.n = 0
        self.commande("session.new", {"capabilities": {}})
        arbre = self.commande("browsingContext.getTree", {})
        self.contexte = arbre["contexts"][0]["context"]

    def commande(self, methode, params):
        self.n += 1
        self.ws.envoyer(json.dumps({"id": self.n, "method": methode, "params": params}))
        while True:
            m = json.loads(self.ws.recevoir())
            if m.get("id") == self.n:
                if m.get("type") == "error":
                    raise RuntimeError(methode + " : " + m.get("error", "") + " " + m.get("message", ""))
                return m["result"]

    def aller(self, url):
        self.commande("browsingContext.navigate", {"context": self.contexte, "url": url, "wait": "complete"})

    def recharger(self):
        self.commande("browsingContext.reload", {"context": self.contexte, "wait": "complete"})

    def js(self, corps):
        """Exécute le corps d'une fonction async (return accepté) et renvoie sa valeur JSON."""
        r = self.commande("script.evaluate", {
            "expression": "(async () => JSON.stringify(await (async () => { %s })()))()" % corps,
            "target": {"context": self.contexte}, "awaitPromise": True})
        if r.get("type") == "exception":
            raise RuntimeError("Erreur JavaScript : " + json.dumps(r.get("exceptionDetails", {}))[:500])
        return json.loads(r["result"]["value"])

    def fermer(self):
        try:
            self.proc.terminate()
            self.proc.wait(10)
        except Exception:
            self.proc.kill()
        # Firefox peut laisser un processus derrière lui : on l'arrête par son profil temporaire.
        subprocess.run(["pkill", "-f", self.profil], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        shutil.rmtree(self.profil, ignore_errors=True)


# ---------- Serveur de la copie ----------

class Serveur:
    def __init__(self, racine):
        self.racine = racine
        self.proc = None

    def demarrer(self):
        try:
            socket.create_connection(("127.0.0.1", PORT_APP), timeout=1).close()
            raise RuntimeError("le port %d est déjà occupé par un autre programme" % PORT_APP)
        except OSError:
            pass  # port libre
        self.proc = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT_APP), "--bind", "127.0.0.1",
                                      "--directory", self.racine], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                     cwd=self.racine)
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", PORT_APP), timeout=1).close()
                return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("le serveur ne démarre pas")

    def arreter(self):
        if self.proc:
            self.proc.terminate()
            self.proc.wait(10)
            self.proc = None


def changer_version(copie, version):
    """Publie une « nouvelle version » dans la copie : même numéro dans sw.js et js/version.js."""
    for fichier, motif, remplacement in [("sw.js", r"const VERSION = \d+;", "const VERSION = %d;"),
                                         ("js/version.js", r"export const VERSION = \d+;", "export const VERSION = %d;")]:
        chemin = os.path.join(copie, fichier)
        with open(chemin, encoding="utf-8") as f:
            texte = f.read()
        texte, n = re.subn(motif, remplacement % version, texte)
        assert n == 1, "numéro de version introuvable dans " + fichier
        with open(chemin, "w", encoding="utf-8") as f:
            f.write(texte)


def nombre_fichiers_sw(copie):
    with open(os.path.join(copie, "sw.js"), encoding="utf-8") as f:
        texte = f.read()
    return len(re.findall(r'^\s*"\./[^"]*",?\s*$', texte.split("const FICHIERS = [")[1].split("];")[0], re.M))


# ---------- Le scénario ----------

ETAT = """
  const v = await import('./js/version.js');
  const bandeau = document.getElementById('bandeau');
  return {
    marque: window.__marque || null,
    version: v.VERSION,
    caches: await caches.keys(),
    controle: !!navigator.serviceWorker.controller,
    bandeau: !!bandeau && !bandeau.hidden,
    accueil: document.getElementById('ecran').textContent.includes('Willkommen')
  };
"""

LIRE_DONNEES = """
  const db = await new Promise((ok, ko) => { const q = indexedDB.open('gru'); q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
  const p = await new Promise((ok) => { const q = db.transaction('progression').objectStore('progression').get('carte:mot:hund|n|der'); q.onsuccess = () => ok(q.result); });
  db.close();
  return { boite: p ? p.boite : null, theme: JSON.parse(localStorage.getItem('gru.reglages') || '{}').theme };
"""


def attendre(nav, condition, description, delai=20):
    fin = time.time() + delai
    etat = None
    while time.time() < fin:
        try:
            etat = nav.js(ETAT)
            if condition(etat):
                return etat
        except RuntimeError:
            pass  # page en cours de chargement
        time.sleep(0.3)
    raise AssertionError("Délai dépassé : %s (dernier état : %s)" % (description, etat))


def verifier(condition, message):
    if not condition:
        raise AssertionError(message)
    print("  ok    " + message)


def main():
    if not os.path.exists(FIREFOX):
        print("Firefox est introuvable : cette vérification est impossible sur ce Mac.")
        return 2
    racine = tempfile.mkdtemp(prefix="gru-site-")
    copie = os.path.join(racine, "gru")
    shutil.copytree(PROJET, copie, ignore=shutil.ignore_patterns(".git", ".claude", "tests", "outils", "prive", "exemples", "*.md"))
    changer_version(copie, 1)
    attendus = nombre_fichiers_sw(copie)
    serveur = Serveur(racine)
    nav = None
    try:
        print("\nVérification du hors ligne et de la mise à jour (Firefox sans fenêtre)")
        serveur.demarrer()
        nav = Navigateur()

        # 1. Premier lancement, avec réseau
        nav.aller(URL)
        attendre(nav, lambda e: e["controle"] and e["caches"] == ["gru-v1"] and e["accueil"], "installation du service worker")
        nb = nav.js("const c = await caches.open('gru-v1'); return (await c.keys()).length;")
        verifier(nb == attendus, "premier lancement : les %d fichiers de l'app sont en cache (gru-v1)" % attendus)
        nav.js("""
          const db = await new Promise((ok) => { const q = indexedDB.open('gru'); q.onsuccess = () => ok(q.result); });
          await new Promise((ok) => { const tx = db.transaction('progression', 'readwrite');
            tx.objectStore('progression').put({ cle: 'carte:mot:hund|n|der', boite: 4, echeance: '2026-12-29', majLe: 1 });
            tx.oncomplete = ok; });
          db.close();
          localStorage.setItem('gru.reglages', JSON.stringify({ theme: 'sombre' }));
          return true;""")

        # 2. Hors ligne
        serveur.arreter()
        nav.recharger()
        e = attendre(nav, lambda e: e["accueil"], "ouverture hors ligne")
        verifier(e["version"] == 1, "hors ligne : l'app s'ouvre (accueil affiché, version 1)")
        r = nav.js("""
          location.hash = '#reglages';
          await new Promise((ok) => setTimeout(ok, 400));
          const icone = await fetch('icons/icon-192.png');
          return { reglages: document.getElementById('ecran').textContent.includes('Exporter ma sauvegarde'),
                   theme: document.documentElement.dataset.theme || null, icone: icone.status };""")
        verifier(r["reglages"], "hors ligne : l'écran Réglages s'affiche")
        verifier(r["theme"] == "sombre", "hors ligne : le thème choisi est appliqué")
        verifier(r["icone"] == 200, "hors ligne : les icônes sont servies par le cache")
        v = nav.js("""
          location.hash = '#verbes';
          for (let i = 0; i < 30 && !document.querySelector('.infinitif'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const inf = document.querySelector('.infinitif').textContent;
          const val = { sein: ['ist', 'war', 'gewesen*'] }[inf] || ['?', '?', '?'];
          ['pres3', 'pret3', 'part2'].forEach((f, i) => { document.getElementById('f-' + f).value = val[i]; });
          document.getElementById('verifier').click();
          await new Promise((ok) => setTimeout(ok, 200));
          const bien = document.querySelector('[data-note="bien"]');
          if (bien) bien.click();
          await new Promise((ok) => setTimeout(ok, 400));
          const db = await new Promise((ok) => { const q = indexedDB.open('gru'); q.onsuccess = () => ok(q.result); });
          const p = await new Promise((ok) => { const q = db.transaction('progression').objectStore('progression').get('verbe:verbe:sein'); q.onsuccess = () => ok(q.result); });
          db.close();
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          return { inf, juste: !!bien, boite: p ? p.boite : null };""")
        verifier(v["inf"] == "sein" and v["juste"] and v["boite"] == 2,
                 "hors ligne : l'entraîneur de verbes charge data/verbes.csv, corrige et enregistre (sein en boîte 2)")
        c = nav.js("""
          location.hash = '#cartes';
          for (let i = 0; i < 30 && !document.getElementById('retourner'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const recto = document.querySelector('.carte-recto') ? document.querySelector('.carte-recto .carte-mot').textContent : null;
          document.getElementById('retourner').click();
          await new Promise((ok) => setTimeout(ok, 200));
          const verso = document.querySelector('.carte-verso .carte-mot') ? document.querySelector('.carte-verso .carte-mot').textContent : null;
          document.querySelector('[data-note="facile"]').click();
          await new Promise((ok) => setTimeout(ok, 400));
          const db = await new Promise((ok) => { const q = indexedDB.open('gru'); q.onsuccess = () => ok(q.result); });
          const ps = await new Promise((ok) => { const q = db.transaction('progression').objectStore('progression').getAll(); q.onsuccess = () => ok(q.result); });
          db.close();
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          const p = ps.find((x) => x.cle === 'carte:mot:schlüssel|n|der');
          return { recto, verso, boites: p ? [p.boite] : [] };""")
        verifier(c["recto"] and c["verso"] and c["boites"] == [3],
                 "hors ligne : une carte se retourne et « Facile » l'envoie en boîte 3 (%s → %s, boîte %s)" % (c["recto"], c["verso"], c["boites"]))
        t = nav.js("""
          location.hash = '#trous';
          for (let i = 0; i < 30 && !document.getElementById('saisie-trou'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const phrase = document.querySelector('.phrase-trou').textContent;
          document.getElementById('saisie-trou').value = 'Schluessel';
          document.getElementById('verifier').click();
          await new Promise((ok) => setTimeout(ok, 200));
          const bien = document.querySelector('[data-note="bien"]');
          if (bien) bien.click();
          await new Promise((ok) => setTimeout(ok, 400));
          const db = await new Promise((ok) => { const q = indexedDB.open('gru'); q.onsuccess = () => ok(q.result); });
          const p = await new Promise((ok) => { const q = db.transaction('progression').objectStore('progression').get('trou:mot:schlüssel|n|der'); q.onsuccess = () => ok(q.result); });
          db.close();
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          return { phrase, juste: !!bien, boite: p ? p.boite : null };""")
        verifier(t["juste"] and t["boite"] == 2 and "Büro" in t["phrase"],
                 "hors ligne : une phrase à trous s'affiche, « Schluessel » est accepté et la fiche passe en boîte 2")
        x = nav.js("""
          location.hash = '#mixte';
          for (let i = 0; i < 30 && !document.getElementById('lancer'); i++) await new Promise((ok) => setTimeout(ok, 100));
          document.getElementById('lancer').click();
          await new Promise((ok) => setTimeout(ok, 300));
          let n = 0;
          for (; n < 20 && document.getElementById('passer'); n++) {
            document.getElementById('passer').click();
            await new Promise((ok) => setTimeout(ok, 100));
            document.getElementById('suivant').click();
            await new Promise((ok) => setTimeout(ok, 150));
          }
          const fin = document.querySelector('.fin') ? document.querySelector('.fin').textContent : '';
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          return { n, fin };""")
        verifier(x["n"] == 20 and "Série terminée" in x["fin"],
                 "hors ligne : une série du mode mixte se joue jusqu'au bout (20 questions)")
        f = nav.js("""
          location.hash = '#familles/kommen/exercice';
          for (let i = 0; i < 30 && !document.getElementById('saisie-famille'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const attendus = { 'ankommen': 'ist angekommen', 'mitkommen': 'ist mitgekommen', 'zurückkommen': 'ist zurückgekommen', 'bekommen': 'hat bekommen' };
          let n = 0, justes = 0;
          for (; n < 10 && document.getElementById('saisie-famille'); n++) {
            const cible = document.querySelector('.cible-famille').textContent.replace(' → ?', '');
            document.getElementById('saisie-famille').value = attendus[cible] || '?';
            document.querySelector('.reponse-famille').requestSubmit();
            await new Promise((ok) => setTimeout(ok, 100));
            if (document.querySelector('.verdict-trou.juste')) justes++;
            document.getElementById('suivant').click();
            await new Promise((ok) => setTimeout(ok, 150));
          }
          const fin = document.querySelector('.fin') ? document.querySelector('.fin').textContent : '';
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          return { n, justes, fin };""")
        verifier(f["n"] == 4 and f["justes"] == 4 and "Exercice terminé" in f["fin"],
                 "hors ligne : l'exercice de la famille de kommen se joue jusqu'au bout (4 verbes justes)")
        st = nav.js("""
          location.hash = '#stats';
          for (let i = 0; i < 30 && !document.querySelector('.serie-chiffre'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const serie = document.querySelector('.serie-chiffre') ? document.querySelector('.serie-chiffre strong').textContent : null;
          const blocs = document.querySelectorAll('.stats-mode').length;
          const trous = [...document.querySelectorAll('.stats-mode')].find((b) => b.querySelector('h2').textContent === 'Phrases à trous');
          const vues = trous && trous.querySelector('.chiffres strong') ? trous.querySelector('.chiffres strong').textContent : null;
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 400));
          const accueil = document.querySelector('.serie-accueil') ? document.querySelector('.serie-accueil').textContent : '';
          return { serie, blocs, vues, accueil };""")
        verifier(st["serie"] == "1" and st["blocs"] == 4 and int(st["vues"] or 0) >= 1 and "1 jour" in st["accueil"],
                 "hors ligne : Stats affiche la série (1 jour), les 4 blocs et les phrases vues ; l'accueil affiche la série (%s)" % st)
        b = nav.js("""
          location.hash = '#bibliotheque';
          for (let i = 0; i < 30 && !document.getElementById('compte'); i++) await new Promise((ok) => setTimeout(ok, 100));
          const compte = document.getElementById('compte') ? document.getElementById('compte').textContent : null;
          location.hash = '#accueil';
          await new Promise((ok) => setTimeout(ok, 300));
          return { compte };""")
        verifier(b["compte"] == "1060 fiches", "hors ligne : la bibliothèque affiche les 260 verbes et les 800 mots (%s)" % b["compte"])

        # 3. Version 2 publiée : 1er lancement en ligne = bandeau, 2e lancement = version 2
        changer_version(copie, 2)
        serveur.demarrer()
        nav.aller(URL)
        nav.js("window.__marque = 'lancement-1'; return true;")
        e = attendre(nav, lambda e: e["bandeau"] and e["caches"] == ["gru-v2"], "bandeau de la version 2")
        verifier(e["marque"] == "lancement-1" and e["version"] == 1,
                 "version 2 publiée : ce lancement garde la version 1 en mémoire, sans se recharger")
        verifier(True, "bandeau « Nouvelle version disponible : Recharger » affiché, ancien cache supprimé")
        nav.aller(URL)
        e = attendre(nav, lambda e: e["accueil"], "lancement suivant")
        verifier(e["version"] == 2 and not e["bandeau"], "lancement suivant : version 2, sans bandeau")

        # 4. Version 3 publiée pendant une session de jeu
        nav.js("""window.__marque = 'session';
          const m = await import('./js/mise-a-jour.js'); m.debutSession(); return true;""")
        changer_version(copie, 3)
        # Comme un retour de l'app au premier plan : recherche de mise à jour (répétée, car le navigateur
        # ignore une demande faite pendant qu'il en traite déjà une).
        fin = time.time() + 20
        while time.time() < fin and nav.js("return await caches.keys();") != ["gru-v3"]:
            nav.js("const r = await navigator.serviceWorker.getRegistration(); await r.update(); return true;")
            time.sleep(1)
        attendre(nav, lambda e: e["caches"] == ["gru-v3"], "téléchargement de la version 3")
        time.sleep(1.0)
        e = nav.js(ETAT)
        verifier(e["marque"] == "session" and not e["bandeau"],
                 "version 3 prête pendant une session : pas de bandeau, pas de rechargement")
        nav.js("const m = await import('./js/mise-a-jour.js'); m.finSession(); return true;")
        e = nav.js(ETAT)
        verifier(e["bandeau"] and e["marque"] == "session", "fin de la session : le bandeau apparaît, toujours sans rechargement")
        nav.js("document.getElementById('bandeau-recharger').click(); return true;")
        e = attendre(nav, lambda e: e["marque"] is None and e["accueil"], "rechargement demandé")
        verifier(e["version"] == 3, "« Recharger » : la version 3 est affichée")

        # 5. Données conservées
        d = nav.js(LIRE_DONNEES)
        verifier(d["boite"] == 4 and d["theme"] == "sombre",
                 "après trois versions : progression (boîte 4) et réglages (thème sombre) conservés")

        # 6. Hors ligne avec la nouvelle version
        serveur.arreter()
        nav.recharger()
        e = attendre(nav, lambda e: e["accueil"], "ouverture hors ligne (version 3)")
        verifier(e["version"] == 3, "hors ligne après mise à jour : la version 3 s'ouvre")
        print("\nVérification réussie.")
        return 0
    except AssertionError as ex:
        print("  ÉCHEC " + str(ex))
        return 1
    finally:
        if nav:
            nav.fermer()
        serveur.arreter()
        shutil.rmtree(racine, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
