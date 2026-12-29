# Atelier Atlas

Prototype PFE pour le tri des demandes dans un atelier de réparation et de réemploi. Il repère les objets sur une illustration, lit le numéro manuscrit du ticket et classe la description de la demande. Le tableau de bord retrouve également les descriptions voisines.

## Lancer la démo

Depuis le dossier Atelier Atlas, lancer `node serve.mjs` puis ouvrir [localhost sur le port 8765](http://localhost:8765) dans Chrome. Le serveur écoute uniquement sur cet appareil et sert l’application. Pour un autre port, lancer par exemple `node serve.mjs 8766`. Le parcours **Mes photos** exécute les modèles dans le navigateur. Prévoir une connexion au premier lancement pour télécharger Transformers.js et les poids du modèle choisi.

1. Pour une photo d’objets, cliquer sur **Choisir une photo**, puis **Détecter les objets**. Les boîtes, catégories et scores s’affichent sur l’image et dans la liste.
2. Pour un manuscrit, cadrer une seule ligne et cliquer sur **Choisir un manuscrit**, puis **Lire la ligne**. Corriger la transcription au besoin. **Orienter cette demande** utilise le texte corrigé pour proposer une filière et retrouver des demandes proches.
3. Utiliser des fichiers JPEG ou PNG de 15 Mo maximum. Le détecteur YOLOS-tiny couvre les catégories COCO. TrOCR a été adapté à des lignes manuscrites en anglais. La lecture du français demande une vérification, et celle de la darija reste à évaluer.

## Démo guidée hors ligne

Les modèles légers, les exemples et le benchmark fonctionnent hors ligne. On peut aussi ouvrir directement `atelier-atlas.html` pour cette démo guidée.

1. Choisir un dossier pour voir les objets détectés, le numéro lu et la filière proposée.
2. Essayer **Fixation à réparer**. Le modèle initial signale le distracteur rectangulaire comme une bouilloire. Examiner aussi **Objet à donner**, où une bouilloire peut être manquée avec le modèle initial.
3. Modifier la description, tracer trois chiffres dans **Écrire un numéro**, ou charger une image. Cliquer sur **Lancer l’analyse**. Pour l’OCR, utiliser un fond clair, un cadrage serré et des chiffres séparés.
4. Dans **Benchmark**, cliquer sur **Adapter les modèles**, puis sur **Mesurer les modèles**. Les deux boutons de sélection permettent ensuite de rejouer un même dossier avec chaque modèle.

## Implémentation

| Brique | Fonctionnement |
| --- | --- |
| Détection | Un masque de saturation et des composantes connexes proposent des boîtes. La régression logistique multinomiale classe les silhouettes normalisées, avec une classe « Autre » pour filtrer les distracteurs. Les pourcentages affichés sont des scores du modèle. |
| OCR manuscrit | Un seuillage de luminance isole l’encre. Les régions sont lues de gauche à droite et un classifieur prédit un chiffre par région. Les tickets de test proviennent de tracés vectoriels perturbés. |
| Classification NLP | Les descriptions sont normalisées et encodées dans un vecteur de dimension 384 à partir de mots et de trigrammes de caractères hachés. Un classifieur propose Électrique, Mécanique ou Réemploi. |
| Recherche | Les mêmes vecteurs lexicaux sont normalisés et comparés par cosinus. Le moteur retourne les trois dossiers les plus proches parmi 18 exemples. |
| Fine-tuning | Les trois classifieurs reprennent les poids appris au premier entraînement et poursuivent la descente de gradient sur un lot d’adaptation séparé. Les versions partagent le prétraitement. L’encodeur lexical est fixe. |

## Benchmark reproductible

Les graines de génération et les descriptions sont fixées. Le test comprend **42 scènes**, dont 14 avec masquage partiel et bruit coloré, **60 tickets de trois chiffres** et **9 descriptions fictives**. Les trois dossiers de démonstration sont distincts de ce jeu.

| Indicateur | Initial | Adapté |
| --- | ---: | ---: |
| Détection · mAP@0,50 | 84,7 % | 86,3 % |
| OCR · taux d’erreur caractère | 15,6 % | 1,1 % |
| OCR · tickets lus exactement | 60,0 % | 98,3 % |
| Classification · macro-F1 | 88,6 % | 100,0 % |
| Recherche · catégorie correcte au premier résultat | 88,9 % | 88,9 % |

La mAP moyenne les précisions par classe sur les prédictions triées par score. Une correspondance exige la même classe et un recouvrement IoU d’au moins 0,50. Le taux d’erreur OCR rapporte la distance d’édition à la longueur totale des références. La mesure de recherche utilise la catégorie du premier résultat comme indicateur de pertinence. Les détails affichent les résultats par classe, la matrice de confusion et des erreurs OCR. Les latences sont recalculées pendant l’exécution.

Les données synthétiques partagent les mêmes familles de silhouettes et de tracés entre partitions. Les résultats décrivent ce corpus contrôlé. Il faut des photos et manuscrits annotés pour mesurer la généralisation sur le terrain. L’OCR couvre les chiffres isolés. La recherche est sensible au vocabulaire. La classification est évaluée sur neuf phrases seulement.

## Sources et modification

Les algorithmes de la démo guidée sont implémentés en JavaScript avec Canvas. Les photos personnelles passent par [Transformers.js](https://huggingface.co/docs/transformers.js/index), avec [YOLOS-tiny](https://huggingface.co/Xenova/yolos-tiny) pour la détection et [TrOCR small handwritten](https://huggingface.co/Xenova/trocr-small-handwritten) pour l’OCR. Les résultats du benchmark ci-dessus concernent uniquement les modèles légers entraînés dans la page. Les références et licences étudiées sont dans [RECHERCHE.md](RECHERCHE.md).

Modifier les fichiers dans `src/`, puis lancer `node build.mjs` pour reconstruire le HTML.
