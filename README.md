# Analyse du service ATP

Étude statistique du service sur 2 075 matchs du circuit ATP joués de janvier à août 2023 : ce qui distingue le vainqueur du perdant, et ce que la surface y change.

**Site de présentation : [dakarioo.github.io/Analyse_du_service_ATP](https://dakarioo.github.io/Analyse_du_service_ATP/)**

[![Court de tennis rempli d'un point par match : les points jaunes, où le vainqueur a fait mieux, dépassent largement le filet](site/images/partage.png)](https://dakarioo.github.io/Analyse_du_service_ATP/)

## Question étudiée

> Quels indicateurs de service différencient réellement les vainqueurs des perdants, et leur importance dépend-elle de la surface ?

Les statistiques de service n'ont pas la même échelle : environ 7 % pour les aces, environ 70 % pour les points gagnés sur première balle. Pour les comparer, l'étude mesure la part des matchs où le vainqueur fait strictement mieux que le perdant. À 50 %, l'indicateur ne distingue rien.

## Résultats principaux

| Indicateur | Vainqueur | Perdant | Le vainqueur fait mieux dans |
| --- | ---: | ---: | ---: |
| Points gagnés sur 1re balle | 76,6 % | 66,5 % | **81,8 %** des matchs |
| Points gagnés sur 2e balle | 56,5 % | 46,1 % | 76,6 % |
| Balles de break sauvées | 67,5 % | 52,0 % | 68,3 % |
| Taux d'aces | 8,7 % | 6,2 % | 63,0 % |
| Taux de doubles fautes | 3,2 % | 4,0 % | 56,7 % |
| 1res balles réussies | 63,1 % | 61,5 % | 56,2 % |

- **Le rendement compte plus que la réussite.** Gagner le point derrière sa première balle sépare nettement les deux joueurs. En passer davantage, presque pas.
- **La surface change le niveau, pas la hiérarchie.** Le taux d'aces va de 9,4 % sur gazon à 5,3 % sur terre battue, mais les quatre premiers indicateurs gardent le même ordre partout.
- **Les surprises se lisent peu au service.** Quand le moins bien classé gagne (36,5 % des matchs), l'écart sur première balle passe de 11,2 à 8,0 points.
- **Un score composite retrouve le vainqueur dans 88,0 % des matchs.** Le simple pourcentage de points gagnés au service fait mieux : 91,5 %.
- **La taille aide à faire des aces** : corrélation de 0,67 sur 118 joueurs ayant au moins dix matchs.

![Part des matchs où le vainqueur fait mieux que le perdant, par indicateur](images/winner_better_share.png)

![Serve Score du vainqueur et du perdant, un point par match](images/serve_score.png)

## Données

Source : [ATP Tennis Rankings, Results, and Stats](https://www.kaggle.com/datasets/warcoder/atp-tennis-rankings-results-and-stats1968-2023), publié sur Kaggle à partir de la base tennis_atp de Jeff Sackmann, sous licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr). Les fichiers de ce dépôt et les valeurs qui en dérivent restent soumis à cette licence.

| Fichier | Contenu |
| --- | --- |
| `data/atp_matches_2023.csv` | 2 242 matchs en simple : surface, classements, statistiques de service |
| `data/atp_players.csv` | Fiche des joueurs, utilisée pour la taille |

Le fichier 2023 s'arrête au tournoi de Winston-Salem, commencé le 21 août : l'US Open et l'automne n'y figurent pas. Quand le notebook parle de la saison 2023, il s'agit de cette période.

## Méthode

1. **Nettoyage.** 113 matchs sans statistiques de service (dont 96 en Coupe Davis) et 54 matchs interrompus sont écartés. Restent 2 075 matchs : 921 sur dur, 832 sur terre battue, 322 sur gazon.
2. **Indicateurs.** Six taux par joueur et par match, pour neutraliser la durée des rencontres.
3. **Comparaison** des vainqueurs et des perdants, au total puis par surface et selon le classement.
4. **Serve Score**, un indicateur propre à ce projet, calculé sur des taux standardisés :
   `0,4 × points gagnés sur 1re balle + 0,3 × points gagnés sur 2e balle + 0,2 × aces − 0,1 × doubles fautes`

L'étude est descriptive : elle n'utilise aucun modèle prédictif.

## Reproduire l'analyse

```bash
git clone https://github.com/Dakarioo/Analyse_du_service_ATP.git
cd Analyse_du_service_ATP
pip install -r requirements.txt
jupyter lab notebooks/analyse_atp.ipynb
```

Pour régénérer les données du site, lancer les tests et l'afficher en local :

```bash
python scripts/export_results.py
python -m unittest discover tests
python -m http.server --directory site
```

À chaque envoi sur `main`, GitHub Actions rejoue le notebook, compare ses sorties aux chiffres du site, puis publie le dossier `site/`.

## Structure

```text
data/                 Les deux fichiers CSV utilisés
notebooks/            Analyse complète, commentée
images/               Figures produites par le notebook
scripts/              Export des résultats vers le site
site/                 Site statique : HTML, CSS, JavaScript
tests/                Cohérence entre données, notebook et site
docs/                 Rapport de mise en ligne
```

Outils : Python, pandas, NumPy, Matplotlib et Jupyter pour l'analyse. Le site n'utilise aucune bibliothèque. Ses polices, Archivo et Source Serif 4, sont sous licence SIL Open Font.

## Limites et suites possibles

- Ces résultats décrivent des associations, pas des causes. Les points gagnés au service dépendent aussi du retour adverse.
- Huit mois et un seul niveau de compétition ne permettent pas de généraliser à d'autres saisons.
- Les poids du Serve Score sont choisis, et le score est évalué sur les matchs qui ont servi à le construire.
- Une disqualification codée `Def.` échappe au filtre des matchs interrompus. L'écarter déplacerait quelques pourcentages de 0,1 point au plus.

Pistes : ajouter des intervalles de confiance, surtout pour le gazon ; étendre l'étude à plusieurs saisons ; analyser le retour en regard du service.

## Auteur

Antonin Cavory-Dupuis, [@Dakarioo](https://github.com/Dakarioo) sur GitHub.
