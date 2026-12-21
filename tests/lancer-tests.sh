#!/bin/sh
# Lance tous les tests avec le moteur JavaScript intégré à macOS (aucune installation).
# Utilisation, depuis le dossier du projet :  sh tests/lancer-tests.sh
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
cd "$(dirname "$0")/.." || exit 1
statut=0
for f in tests/*.test.js; do
  sortie=$("$JSC" -m "$f" 2>&1) || statut=1
  echo "$sortie" | grep -v -e "test(s) en échec$" -e "^Could not open file"
done
echo
if [ $statut -eq 0 ]; then echo "Tous les tests sont réussis."; else echo "CERTAINS TESTS ONT ÉCHOUÉ."; fi
exit $statut
