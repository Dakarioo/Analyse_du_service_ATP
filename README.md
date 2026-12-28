# Analyse du service ATP

Étude statistique du service sur 2 075 matchs du circuit ATP, joués de janvier à août 2023.

**Site de présentation : [dakarioo.github.io/Analyse_du_service_ATP](https://dakarioo.github.io/Analyse_du_service_ATP/)**

[![Barre en deux segments. Points gagnés sur première balle : le vainqueur fait mieux dans 81,8 % des matchs, il ne fait pas mieux dans 18,2 %.](site/images/partage.png)](https://dakarioo.github.io/Analyse_du_service_ATP/)

## Contexte

Un match de tennis produit plusieurs statistiques de service : aces, doubles fautes, premières balles réussies, points gagnés, balles de break sauvées. Elles n'ont pas la même échelle, environ 7 % pour le taux d'aces et environ 70 % pour les points gagnés sur première balle. Comparer des écarts bruts ne suffit donc pas à identifier les indicateurs les plus déterminants.

## Problématique

> Quels indicateurs de service différencient réellement les vainqueurs des perdants, et leur importance dépend-elle de la surface ?

## Objectifs

- Classer six indicateurs de service selon leur capacité à distinguer le vainqueur du perdant.
- Vérifier si ce classement varie entre le gazon, le dur et la terre battue.
- Mesurer l'écart au service lorsque le joueur le moins bien classé l'emporte.
- Construire un score synthétique et le comparer à une mesure plus simple.

## Méthodologie

### Données

Source : [ATP Tennis Rankings, Results, and Stats](https://www.kaggle.com/datasets/warcoder/atp-tennis-rankings-results-and-stats1968-2023), publié sur Kaggle à partir de la base tennis_atp de Jeff Sackmann.

| Fichier | Contenu |
| --- | --- |
| `data/atp_matches_2023.csv` | 2 242 matchs en simple : surface, classements, statistiques de service |
| `data/atp_players.csv` | Fiche des joueurs, utilisée pour la taille |

Le fichier 2023 s'arrête au tournoi de Winston-Salem, commencé le 21 août : l'US Open et les tournois d'automne n'y figurent pas. Quand le notebook mentionne la saison 2023, il s'agit de cette période.

### Étapes

1. **Nettoyage.** 113 matchs sans statistiques de service (dont 96 en Coupe Davis) et 54 matchs interrompus sont écartés. L'analyse porte sur 2 075 matchs : 921 sur dur, 832 sur terre battue, 322 sur gazon.
2. **Calcul des taux.** Six taux par joueur et par match remplacent les valeurs brutes, qui dépendent de la durée de la rencontre.
3. **Comparaison.** Pour chaque indicateur, l'étude mesure la part des matchs où le vainqueur obtient une valeur strictement meilleure que le perdant. À 50 %, l'indicateur ne distingue pas les deux joueurs.
4. **Segmentation.** La comparaison est répétée par surface, puis selon le classement du vainqueur.
5. **Score synthétique.** Le Serve Score, propre à ce projet, combine quatre taux standardisés :
   `0,4 × points gagnés sur 1re balle + 0,3 × points gagnés sur 2e balle + 0,2 × aces − 0,1 × doubles fautes`

L'étude est descriptive et n'utilise aucun modèle prédictif.

## Aperçu des analyses

| Analyse | Question traitée |
| --- | --- |
| Vainqueurs et perdants | Quels indicateurs séparent le mieux les deux joueurs ? |
| Surfaces | Le classement des indicateurs change-t-il selon la surface ? |
| Classement ATP | Le service explique-t-il les victoires du moins bien classé ? |
| Serve Score | Un score unique permet-il de désigner le vainqueur ? |
| Taille des joueurs | Le taux d'aces dépend-il de la taille ? |

![Part des matchs où le vainqueur fait mieux que le perdant, par indicateur](images/winner_better_share.png)

![Serve Score du vainqueur et du perdant, un point par match](images/serve_score.png)

## Résultats et enseignements

| Indicateur | Vainqueur | Perdant | Le vainqueur fait mieux dans |
| --- | ---: | ---: | ---: |
| Points gagnés sur 1re balle | 76,6 % | 66,5 % | **81,8 %** des matchs |
| Points gagnés sur 2e balle | 56,5 % | 46,1 % | 76,6 % |
| Balles de break sauvées | 67,5 % | 52,0 % | 68,3 % |
| Taux d'aces | 8,7 % | 6,2 % | 63,0 % |
| Taux de doubles fautes | 3,2 % | 4,0 % | 56,7 % |
| 1res balles réussies | 63,1 % | 61,5 % | 56,2 % |

- **L'efficacité prime sur la régularité.** Le rendement sur première balle distingue nettement le vainqueur. La proportion de premières balles réussies le distingue très peu.
- **Le classement est stable selon la surface.** Le taux d'aces varie de 9,4 % sur gazon à 5,3 % sur terre battue, mais les quatre premiers indicateurs conservent le même ordre.
- **L'écart se réduit quand le moins bien classé gagne.** Ces matchs représentent 36,5 % du total. L'écart sur première balle y est de 8,0 points, contre 11,2 lorsque le favori l'emporte.
- **Le Serve Score désigne le vainqueur dans 88,0 % des matchs.** Le pourcentage de points gagnés au service, plus simple, atteint 91,5 %.
- **Le taux d'aces augmente avec la taille.** La corrélation est de 0,67 sur 118 joueurs ayant disputé au moins dix matchs.

### Limites

- L'étude mesure des associations, pas des relations de cause à effet. Les points gagnés au service dépendent aussi du retour adverse.
- Elle couvre huit mois et le circuit principal uniquement. Ses résultats ne se généralisent pas à d'autres saisons.
- Les poids du Serve Score sont fixés a priori, et le score est évalué sur les matchs qui ont servi à le construire.
- Une disqualification codée `Def.` n'est pas détectée par le filtre des matchs interrompus. La retirer modifierait quelques pourcentages de 0,1 point au plus.

Évolutions possibles : intervalles de confiance, notamment pour le gazon ; extension à plusieurs saisons ; analyse conjointe du service et du retour.

## Technologies utilisées

| Usage | Outils |
| --- | --- |
| Analyse | Python, pandas, NumPy, Matplotlib, Jupyter |
| Site | HTML, CSS et JavaScript, sans bibliothèque |
| Contrôle et publication | unittest, GitHub Actions, GitHub Pages |

## Reproduire l'analyse

```bash
git clone https://github.com/Dakarioo/Analyse_du_service_ATP.git
cd Analyse_du_service_ATP
pip install -r requirements.txt
jupyter lab notebooks/analyse_atp.ipynb
```

Pour régénérer les données du site, lancer les tests et afficher le site en local :

```bash
python scripts/export_results.py
python -m unittest discover tests
python -m http.server --directory site
```

À chaque envoi sur `main`, GitHub Actions réexécute le notebook, compare ses résultats aux chiffres du site, puis publie le dossier `site/`.

## Structure du dépôt

```text
data/                 Fichiers CSV utilisés par l'analyse
notebooks/            Notebook d'analyse commenté
images/               Figures produites par le notebook
scripts/              Export des résultats vers le site
site/                 Site statique publié sur GitHub Pages
tests/                Contrôles de cohérence entre données, notebook, site et README
docs/                 Rapport de mise en ligne
```

## Auteur

**Antonin CAVORY--DUPUIS**, [profil GitHub](https://github.com/Dakarioo)

## Licence des données

Les données et les valeurs qui en dérivent sont soumises à la licence [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr). Les polices du site, Archivo et Source Serif 4, sont sous licence SIL Open Font.
