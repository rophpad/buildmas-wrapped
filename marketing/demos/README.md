# Exemples de Wrap : un par type

Chaque dossier contient les slides en 1080 × 1920 (`01.png`, `02.png`…), une planche `apercu.png` et le `wrap.json` du Wrap.
Les vidéos MP4 (avec musique) sont toutes dans `videos/`. `apercu-general.png` montre tous les types d'un coup.

| Dossier | Type | D'où viennent les données |
|---|---|---|
| `couple` | Couple WhatsApp | Discussion inventée (Arnaud & Nadège, 34 396 messages), lue par le vrai parseur |
| `groupe` | Groupe WhatsApp | Discussion inventée (« Les Builders du 229 », 7 personnes, 23 443 messages) |
| `github-solo` | GitHub, Mon année | Données publiques réelles du compte `rophpad` |
| `github-ia` | GitHub, Moi & l'IA | Données publiques réelles du compte `rophpad` |
| `github-duel` | GitHub, Duel | `rophpad` (réel) contre `kossi-dev` (inventé) |
| `github-depot` | GitHub, Dépôt d'équipe | Dépôt public réel `honojs/hono` |
| `basketteur` | Basketteur | Quiz rempli pour « Roph » (inventé) |
| `vibe-coder` | Mon année de vibe coding | Vrais dépôts de `rophpad`, avec des destins inventés |
| `mon-annee` | Mon année à moi | Inventé, avec la photo GitHub |
| `sur-mesure` | Sur mesure | « WrapCraft, les 48 premières heures » : historique git réel |
| `entreprise` | Mon entreprise | Buildmas, chiffres inventés mais réalistes |
| `notre-annee` | Notre 2026 | Inventé (Arnaud & Nadège) |
| `organisation` | Mon organisation | « Builders Bénin », inventé |

Pour régénérer : `npm run dev`, ouvrir `/demo-lab` (développement seulement). Les entrées sont dans `src/app/demo-lab/`.
