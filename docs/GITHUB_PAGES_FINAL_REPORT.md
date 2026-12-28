# Rapport de mise en ligne

Refonte du dépôt et publication du site, le 28 décembre 2026. Les sections suivantes décrivent la première publication. La révision qui l'a suivie est résumée ici.

## Révision du 28 décembre 2026

- **Nom de l'auteur** : Antonin CAVORY--DUPUIS, corrigé dans le README, la balise `author`, la section Auteur et ce rapport, puis ajouté au pied de page. Un test contrôle cette graphie.
- **Visuel principal** : le nuage de 2 075 points est remplacé par une barre horizontale à deux segments, avec la question, l'indicateur, le chiffre clé, les effectifs et une légende. Le contraste entre les deux groupes passe de 1,7 à 3,6. L'état initial est lisible sans JavaScript.
- **Textes** : titres de section descriptifs et formulations plus précises, sur le site comme dans le README.
- **Données du site** : `matches.json` passe de 192 à 54 Ko, les champs propres à l'ancien visuel étant supprimés.
- **Tests** : 20 contrôles, contre 17 auparavant.

## Première publication

| Élément | État vérifié |
| --- | --- |
| Site public | Accessible : <https://dakarioo.github.io/Analyse_du_service_ATP/> |
| Branche | `main`, poussée sans `--force` |
| Workflow | Réussi : [exécution 52303516712](https://github.com/Dakarioo/Analyse_du_service_ATP/actions/runs/52303516712) |
| Tests | 17 sur 17 |

## État initial

- Le dépôt distant contenait deux commits : le notebook, sept figures, deux fichiers CSV et un README avec emojis. Il n'avait ni site, ni workflow, ni topics.
- Le dossier local `Tennis_Service` était un dépôt Git sans commit ni remote, avec environ 290 Mo d'archives CSV dans l'index.
- Le sous-dossier local `ATP-Serve-Impact-Analysis` était une copie du dépôt distant. Seul un lien du README différait, avec un fichier `.gitignore` en plus.
- Aucune identité Git n'était configurée, ni pour ce dépôt ni pour la machine.

## Constats sur l'analyse

L'analyse n'a pas été modifiée. Les points suivants sont signalés dans le README ou sur le site.

1. **Période.** L'ancien README annonçait la saison 2023. Le fichier s'arrête au tournoi commencé le 21 août : l'US Open et l'automne manquent.
2. **Filtre des matchs interrompus.** Le notebook cherche `DEF` en majuscules. Une disqualification codée `Def.` (Lyon) reste donc dans les 2 075 matchs. L'écarter déplace quelques pourcentages de 0,1 point au plus.
3. **Source.** Le dépôt GitHub `JeffSackmann/tennis_atp` ne répond plus (erreur 404 le 28 décembre 2026). Le lien Kaggle fonctionne et confirme la licence CC BY-NC-SA 4.0.
4. **Hypothèse.** Le notebook attribue les surprises au retour et aux points importants. Aucune donnée du projet ne le teste : le site le présente comme une hypothèse.

## Modifications

| Fichier | Nature |
| --- | --- |
| `README.md` | Réécrit : question, résultats, données, méthode, reproduction, limites |
| `notebooks/analyse_atp.ipynb` | Emoji retiré du titre, seule modification |
| `.gitignore` | Créé, exclut les archives CSV non utilisées |
| `scripts/export_results.py` | Créé, calcule les valeurs du site avec les règles du notebook |
| `site/` | Créé : page, styles, script, données, polices, images |
| `tests/test_site.py` | Créé, compare données, notebook, page et README |
| `.github/workflows/pages.yml` | Créé, unique workflow du dépôt |
| `docs/GITHUB_PAGES_FINAL_REPORT.md` | Ce rapport |

Sur GitHub : description, adresse du site et huit topics renseignés, GitHub Pages activé avec GitHub Actions comme source.

Les 13 fichiers de la copie locale `ATP-Serve-Impact-Analysis`, le plan de travail et les archives CSV sont restés intacts sur le disque et ne sont pas publiés.

## Choix techniques

- **Site** : HTML, CSS et JavaScript, sans bibliothèque ni étape de construction. Une page unique ne justifiait pas React.
- **Graphiques** : dessinés à partir de `site/data`, généré depuis les CSV. Chaque graphique a son tableau de valeurs, lisible sans JavaScript.
- **Polices** : Archivo et Source Serif 4, hébergées avec le site, sous licence SIL Open Font.
- **Vie privée** : aucune ressource externe, aucun cookie, aucune mesure d'audience.

## Vérifications

| Contrôle | Résultat |
| --- | --- |
| Notebook rejoué en local, dans un environnement neuf | 34 sorties sur 34 identiques |
| Notebook rejoué dans GitHub Actions | Réussi, sorties conformes au site |
| Valeurs du site comparées aux données et au notebook | Conformes |
| Chiffre faussé volontairement dans une copie | Détecté par les tests |
| Fichiers publiés et liens externes | Tous répondent (code 200) |
| Accessibilité, axe-core à 1440 et 390 px | Aucune violation |
| Largeurs de 320 à 1440 px | Aucun débordement horizontal |
| Clavier, mouvement réduit, données indisponibles | Conformes |
| Poids de la page publique | 150 Ko transférés |
| Secrets, chemins personnels, emojis | Aucun trouvé |

L'audit axe-core est automatique. Il ne remplace pas un essai avec un lecteur d'écran, qui n'a pas été fait. Le rendu a été contrôlé dans Chrome, pas dans Safari ni Firefox.

## Commits

Un seul auteur et committer, Antonin CAVORY--DUPUIS, avec l'adresse noreply GitHub du compte Dakarioo. Aucun trailer. Les commits listés ci-dessous portent une ancienne graphie du nom, à un seul tiret : l'historique publié n'est pas réécrit.

| Commit | Message |
| --- | --- |
| `98f3564` | chore: ignore the full dataset archives and local files |
| `06b0ee1` | feat(data): export the notebook results for the website |
| `d31830a` | feat(site): add the single-page presentation website |
| `0279a59` | ci: check the results against the notebook and deploy to GitHub Pages |
| `7f3cd1b` | docs: rewrite the README and state the period covered by the data |

Ce rapport est ajouté par un commit suivant. L'historique antérieur est inchangé.

L'identité est celle des autres dépôts du propriétaire. Elle a été passée à chaque commande : la configuration Git n'a pas été modifiée.

## Reste à décider

- **Licence du code.** Le dépôt n'en a pas. Sans licence, le code est consultable mais pas réutilisable. Le choix revient au propriétaire.
- **Identité Git locale.** Pour les prochains commits depuis ce dossier, renseigner `user.name` et `user.email`.
- **Notebook.** Corriger, si souhaité, le filtre `DEF` et la mention de la saison 2023, puis lancer `scripts/export_results.py`. Les tests signaleront chaque chiffre à mettre à jour.
