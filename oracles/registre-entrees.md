# Entrées pour le registre global `quality-oracles`

Prêtes à injecter. **Non injectées** — la décision appartient à l'utilisateur, conformément à
la pratique de Forge Design (`oracles/registre-entrees.md`).

Contrat commun aux quatre : Node seul, aucune dépendance npm, JSON sur stdout,
exit `0` PASS / `1` FAIL / `2` l'oracle n'a pas pu juger, `non_juge` déclaré.

---

## `oracle-exigences` v1.5.0

| | |
|---|---|
| **Domaine** | Testabilité d'un énoncé d'exigence, et exigences socle candidates retenues ou écartées |
| **Artefact jugé** | `EXIGENCES.json` |
| **Invocation** | `node oracles/oracle-exigences.mjs <EXIGENCES.json>` |
| **Règles** | E1 champs obligatoires · E2 identifiant unique et non réaffecté · E3 critère chiffré ou binaire · E4 liste noire de termes subjectifs · E5 palier valide · E6 énoncé atomique · E7 forme EARS non orpheline · E8 absolus/pronoms non vérifiables · E9 caractéristiques d'ensemble (contradiction, complétude) · E10 chacune des **quatre exigences socle candidates** (dont l'identité unique par personne, TF-2611) est portée par une exigence, ou écartée dans `ecarts_exigences_socle` avec un motif d'au moins 20 caractères, daté et signé, par une décision humaine référencée (D-N, entrée de ledger, citation datée ; jamais une session, un agent ou un build — TF-2132, la condition de TF-2119 étendue au socle) — ou, quand l'objet n'existe pas dans le produit, avec `sans_objet: { commande, constat }` (la mesure rejouable et ce qu'elle a rendu, sans décision humaine, TF-2789) — sinon FAIL, la candidate nommée (TF-0814) · E11 la tête de trois mots d'un énoncé n'ouvre pas au moins 4 énoncés et 40 % d'une colonne (`besoins[]`, `exigences[]`) : AVERTISSEMENT non bloquant (SANS_OBJET), jamais FAIL (TF-1625) · E12 le critère d'une exigence qui nomme un réglage ne se limite pas à un prédicat d'enregistrement (« enregistré », « journalisé », « créé à partir de ») : il nomme un effet (« transmis », « appliqué », « identique »…), sinon AVERTISSEMENT non bloquant (SANS_OBJET), jamais FAIL (TF-2770) · E13 chaque entrée de la clé racine `demandes_porteur` porte sa citation, sa date, sa tâche testable `tache: { geste, effet }` et au moins une exigence connue ; clé absente : AVERTISSEMENT non bloquant ; présente et fausse : FAIL, la demande nommée (D-263 (a)) · E14 une exigence rattachée à une demande qui porte un marqueur de restriction (« sauf », « hormis », « gardent l'… ») exige une exception déclarée avec sa décision D-N, sinon FAIL ; une exception sans D-N : FAIL (D-264 (a)) |
| **Fixtures** | `oracles/fixtures/verte` · `oracles/fixtures/rouge` pour E1-E9 · `oracles/fixtures/exigences-socle-verte` (avec sa vue `CADRAGE-DESIGN.md` scellée) · `oracles/fixtures/exigences-socle-rouge` pour E10 |
| **`non_juge`** | La pertinence produit de l'exigence · l'atomicité sémantique sans marqueur · la justesse d'une condition EARS reconnue · la contradiction hors du lexique antonyme surveillé · la présence d'une candidate socle, inférée d'un lexique fermé · la pertinence du motif d'un écart · l'existence et l'authenticité de la décision qu'un écart référence (la forme seule est jugée) · la vérité d'un écart « sans objet » (la forme de la mesure est jugée, la commande n'est pas rejouée) · l'effet réel d'un réglage (E12 lit des mots : un effet cité n'est pas un effet tenu) · la fidélité de la tâche d'E13 à la citation du porteur et le jeu du geste par les parcours · une restriction formulée hors du lexique d'E14, ou portée par une exigence non rattachée · le respect effectif d'une candidate retenue par le produit livré |

**Le champ `ecarts_exigences_socle` est facultatif à la lecture** : absent, il vaut « aucun écart
déclaré ». Un référentiel scellé avant TF-0814 n'est donc jamais accusé d'un défaut de format —
il est jugé sur la seule présence de ses candidates. Aucune migration n'est due. Le format d'un
écart valide est le **même** que celui de `ecarts_surface_implicite` (S4) : un seul validateur,
partagé au contrat commun `oracles/_contrat.mjs`.

## `oracle-exigences-md` v1.0.0

| | |
|---|---|
| **Domaine** | Le gabarit d'`EXIGENCES.md`, et la CORRESPONDANCE entre un champ transcrit de la prose et cette prose |
| **Artefact jugé** | `EXIGENCES.md` (+ ses voisins `EXIGENCES.json` et `SURFACE.md`, lus seuls) |
| **Invocation** | `node oracles/oracle-exigences-md.mjs <EXIGENCES.md> [--referentiel <EXIGENCES.json>] [--surface <SURFACE.md>]` |
| **Règles** | P1 les sept sections du gabarit sont présentes · P2 les sections 4 (Hypothèses) et 7 (Ce que le référentiel ne dit pas) sont non vides · P3 chaque entrée d'`ecarts_exigences_socle` figure en section 7 d'`EXIGENCES.md`, clé **et** motif · P4 chaque entrée d'`ecarts_surface_implicite` figure en section 3 de `SURFACE.md`, clé **et** motif — une entrée du JSON absente de la prose est un FAIL qui la NOMME (TF-0822) |
| **Fixtures** | `oracles/fixtures/exigences-md-verte` · `oracles/fixtures/exigences-md-rouge` (le MÊME `EXIGENCES.json` des deux côtés, seule la prose change) ; douze états isolés en branche éphémère du self-test |
| **`non_juge`** | La pertinence du contenu d'une section · la validité d'un écart (E10 et S4 la jugent) · le sens INVERSE de la correspondance (prose sans JSON) · tout autre document de prose · l'orthographe exacte d'une transcription (diacritiques, apostrophes et tirets unifiés) |

**L'existence n'est pas une règle jugée** : un `EXIGENCES.md` introuvable sort en **2**
(ERREUR), comme `CONSTITUTION.md` et comme tout artefact absent de cette forge — jamais en FAIL.
**Aucune migration n'est due** : `--referentiel` absent, champ d'écart absent ou `SURFACE.md`
absent rendent un `SANS_OBJET` motivé. Ce qui est refusé, c'est l'entrée de JSON qui n'a pas de
prose — jamais la prose qui n'a pas encore été écrite.

## `oracle-tracabilite` v1.4.0

| | |
|---|---|
| **Domaine** | Bijection besoin ↔ exigence ↔ critère, et régénérabilité des vues |
| **Artefact jugé** | `EXIGENCES.json` + les vues dérivées |
| **Invocation** | `node oracles/oracle-tracabilite.mjs <EXIGENCES.json> [--vue <fichier>]… [--cascade <CASCADE.json>]` |
| **Règles** | T1 aucun orphelin des deux côtés · T2 exactement un critère · T3 vue alignée sur l'empreinte de sa **source** — pour la vue de la cascade (`CASCADE.md`), la cascade ET le référentiel (TF-1686) · T4 statut épistémique porteur de sa source ou de son mode de validation · T5 corps de la vue conforme à l'empreinte de **son propre corps** (TF-0818) · T6 chaque exigence remonte à une seule tactique active de la cascade ISTO, à une stratégie active et à une intention citée · T7 (avec `--cascade`) chaque partie prenante de la cascade a un rôle du référentiel et un parcours (`parcours[].roles`), une est l'utilisateur final (`utilisateur_final: true`), une citation de l'intention vient d'une réponse humaine du ledger (TF-2660) ; le champ facultatif `tactique` dit la même tactique que la cascade — sans cascade ni champ, SANS_OBJET (TF-1680) |
| **Fixtures** | idem, avec `CADRAGE-DESIGN.md` en vue ; `corps-de-vue-verte` / `corps-de-vue-rouge` pour T5 — même source, même en-tête, la rouge amputée de sa seule section « Exigences socle écartées » ; `cascade-verte` / `cascade-rouge` pour T6 — même référentiel, seule la cascade change ; `vue-cascade-verte` / `vue-cascade-rouge` pour T3 sur la vue de la cascade — même référentiel, même vue, la rouge porte une cascade modifiée après le scellement |
| **`non_juge`** | La justesse du rattachement · la véracité de la source citée · CE QUI a changé dans un corps altéré (la liste des sections attendues est citée, jamais vérifiée) · le contenu d'une vue sans `corps-sha256` · la fidélité du rendu de la vue de la cascade (prouvée par `scripts/vue-cascade.self-test.mjs`) · la pertinence d'un rattachement ISTO, et le reste de la cascade (jugé par `oracle-cascade-isto` du pilot) |

## `oracle-surface` v1.9.0

| | |
|---|---|
| **Domaine** | Couverture de la surface fonctionnelle énumérée, et surface implicite retenue ou écartée |
| **Artefact jugé** | `EXIGENCES.json` |
| **Invocation** | `node oracles/oracle-surface.mjs <EXIGENCES.json> [--seuil 95]` |
| **Règles** | S1 chaque élément non couvert est **nommé** · S2 ratio publié avec sa liste · S3 lien de surface valide ou raison `hors_surface` · S4 chacun des **dix-neuf candidats d'office** de la surface implicite est retenu, ou écarté dans `ecarts_surface_implicite` avec un motif d'au moins 20 caractères, daté et signé, par une décision humaine référencée (D-N, entrée de ledger, citation datée ; jamais une session, un agent ou un build — TF-2119) — sinon FAIL, le candidat nommé (P-2 et TF-0804 pour la 404, TF-0811 pour le champ et le jugement, TF-0874 pour le lien public partageable et les comptes d'essai, TF-1908 pour les traceurs et le consentement, la politique de confidentialité et l'aperçu de partage, TF-2120 pour l'aide contextuelle de champ, le filtre et tri des listes et la garde de saisie ; une aide réduite aux codes d'erreur ne compte pas comme aide) · S5 dès qu'un `objet` est un registre, chacun des **trois candidats d'un registre** (vue transverse, comparaison, inventaire hiérarchique) est retenu ou écarté au même champ — sinon avertissement non bloquant qui le nomme (TF-1655) · S6 chaque élément de surface de type `parcours` figure dans la clé racine `parcours` (`{ id, nom, roles }`, format lu par forge-tests pour exiger un e2e par parcours et par rôle) et les rôles de la surface dans la clé racine `roles` ou `personas` — clé absente : avertissement non bloquant ; clé présente et fausse (parcours sans entrée, entrée orpheline, `roles` absent ou hors surface, rôle déclaré nulle part) : FAIL qui nomme le parcours ou le rôle (TF-2253) · S7 quand l'entrant nomme un outil de référence ou un usage à remplacer, chaque fonction de base de l'outil figure dans la clé racine `outils_de_reference` (`{ nom, source, fonctions }`), **retenue** (éléments de surface connus, chacun couvert par une exigence) ou **écartée** (motif d'au moins 20 caractères, décision humaine référencée, date) — clé absente alors qu'un besoin parle de remplacer un outil : avertissement non bloquant qui nomme le besoin ; clé présente et fausse (fonction sans statut, retenue sans exigence, écart sans décision, fonction écrite deux fois, outil à moins de trois fonctions) : FAIL qui nomme la fonction ou l'outil (TF-2854) · S8 dès qu'il y a une surface web ET un indice de comptes (libellé d'un élément de surface relevant d'un lexique fermé : compte, connexion, inscription, identifiant, espace client, profil, authentification), le candidat `acces-agents` (« Accès des agents (serveur MCP) ») est retenu à la surface ou écarté au même champ, aux quatre conditions d'écart de S4 et avec le même validateur de `decide_par` — sinon avertissement non bloquant qui nomme la clé, jamais un FAIL ; sans surface web ou sans indice de comptes : SANS_OBJET motivé (D-256 (b) du 30/11/2026, étude 20261130k du pilot) |
| **Fixtures** | `oracles/fixtures/verte` · `oracles/fixtures/rouge` pour S1-S3 · `oracles/fixtures/surface-implicite-verte` (avec sa vue `CADRAGE-DESIGN.md` scellée) · `oracles/fixtures/surface-implicite-rouge` pour S4 · S5 prouvée par la branche TF-1655 du self-test (fixtures éphémères) · S6 prouvée par la branche TF-2253 (fixtures éphémères : 11 états, remèdes joués) · `oracles/fixtures/outil-reference-verte` · `oracles/fixtures/outil-reference-rouge` pour S7 (le même référentiel, dont la seule fonction « Liste des conversations passées » est écartée sans motif suffisant) et la branche TF-2854 (fixtures éphémères : 17 cas, remèdes joués) · S8 prouvée par la branche D-256 (b) du self-test (fixtures éphémères : 13 cas, dont une verte, une rouge qui avertit sans changer le verdict, deux écarts qui ne tiennent pas, deux cas sans objet, un témoin du lexique et les remèdes joués) |
| **`non_juge`** | La complétude de l'inventaire de surface lui-même · le caractère web du produit et la présence d'un candidat, inférés d'un lexique fermé · la pertinence du motif d'un écart · l'existence de la décision humaine qu'un écart référence (seule sa forme est jugée) · les conditions d'applicabilité hors surface web (« site public français », champ de saisie non trivial, liste de 8 éléments ou plus, formulaire de saisie) · la nature de registre du produit, inférée d'un lexique fermé (S5) · les rôles qui exécutent réellement un parcours (S6) et la convention de forge-tests, lue chez lui et non importée · le contenu de la 404 servie (MEP M-9, forge-tests) · la complétude de l'inventaire des fonctions d'un outil de référence (plancher de forme de trois fonctions) et le fait que l'entrant nomme un outil, inféré d'un lexique fermé (S7) · la sûreté réelle d'un serveur d'accès des agents et ses cinq critères, la moitié « données propres à chaque compte » de la condition de S8, et les comptes nommés hors du lexique (S8) |

**Le champ `ecarts_surface_implicite` est facultatif à la lecture** : absent, il vaut « aucun
écart déclaré ». Un référentiel scellé avant TF-0811 n'est donc jamais accusé d'un défaut de
format — il est jugé sur la seule présence de ses candidats. Aucune migration n'est due.

## `oracle-claims` v1.0.0

| | |
|---|---|
| **Domaine** | Aucune donnée chiffrée non marquée |
| **Artefact jugé** | `EXIGENCES.json` |
| **Invocation** | `node oracles/oracle-claims.mjs <EXIGENCES.json>` |
| **Règles** | A1 tout chiffre d'un champ narratif est tracé à une source ou marqué « à vérifier » · A2 les critères chiffrés sont hors périmètre, déclaré |
| **Fixtures** | idem |
| **`non_juge`** | La véracité de la source · les affirmations non chiffrées |

## `oracle-etat` v1.1.0

| | |
|---|---|
| **Domaine** | Protocole machine de sortie des verbes — distinguer « bloqué sous le seuil » de « produit » (TF-0014, R-C3) |
| **Artefact jugé** | `ETAT.json` |
| **Invocation** | `node oracles/oracle-etat.mjs <ETAT.json>` |
| **Règles** | EM1 statut dans l'ensemble fermé `produit`\|`bloque_question` · EM2 aucun signal contradictoire (artefacts et questions ne cohabitent jamais) · EM3 verbe émetteur reconnu · EM4 le nom du fichier dit son verbe, `ETAT.json` (un seul verbe dans le dossier) ou `ETAT-<verbe>.json` : AVERTISSEMENT non bloquant, jamais FAIL (TF-1619) |
| **Fixtures** | `oracles/fixtures/verte` · `oracles/fixtures/rouge` |
| **`non_juge`** | La pertinence des questions posées · l'écriture effective du fichier par le verbe |

## `oracle-cadrage-metier` v1.0.0

| | |
|---|---|
| **Domaine** | Format de `CADRAGE-METIER.md`, le modèle du métier d'un produit : carte des processus et glossaire (TF-1564, RC-6 du lot Produit-12 du 01/10/2026) |
| **Artefact jugé** | `CADRAGE-METIER.md` |
| **Invocation** | `node oracles/oracle-cadrage-metier.mjs <CADRAGE-METIER.md>` |
| **Règles** | CM1 sections « Processus » et « Glossaire » présentes · CM2 au moins un processus « nom : description » · CM3 glossaire « Terme \| Définition » sans définition vide ni terme défini deux fois |
| **Fixtures** | `oracles/fixtures/cadrage-metier-verte` · `oracles/fixtures/cadrage-metier-rouge` (CM1, CM3) ; CM2 en branche éphémère du self-test |
| **`non_juge`** | La justesse du modèle vis-à-vis du métier réel · la complétude de la carte · les invariants du métier (jugés par `oracle-constitution` C5) · leur traduction en contrôle exécutable chez le produit |

Dû au niveau Complexe : artefact absent = exit 2 (NON_JUGE chez l'agrégateur), jamais FAIL.

## `oracle-ears` v1.1.0

| | |
|---|---|
| **Domaine** | Scoring EARS par patron strict (ubiquitous, event-driven, state-driven, optional, unwanted) et ambiguïté lexicale — TF-0101 |
| **Artefact jugé** | `EXIGENCES.json` |
| **Invocation** | `node oracles/oracle-ears.mjs <EXIGENCES.json>` |
| **Règles** | EA1 classification stricte (échec seulement quand « Si » ne peut être tranché entre optional/unwanted, faute de marqueur de polarité identifiable ou en présence des deux) · EA2 ambiguïté lexicale (quantificateurs/atténuateurs INCOSE R7, liste fermée distincte de la liste noire E4) · EA3 cohérence du `patron_ears` déclaré (facultatif) avec le patron calculé · EA4 traitement asynchrone sans ses quatre réponses observables (TF-0376) · EA5 authentification sans le cycle de vie de la session (TF-0376) · EA6 refus sans son message, son geste et sa cause distinguée (TF-0570) ; un passage de sens technique (plafond chiffré en monnaie ou qualifié de budget, code de refus HTTP) n'est pas lu comme un refus (TF-3121) · EA7 dépendance externe sans son indisponibilité ni le sort du geste (TF-0576) · EA8 identité déléguée sans sa contrepartie observable (TF-0592) · EA9 stratégie de tests sans ses périmètres, leur état, les refus et les chemins techniques (TF-0603) |
| **Fixtures** | `oracles/fixtures/ears-verte` · `oracles/fixtures/ears-rouge` (dédiées, pas les fixtures partagées) |
| **`non_juge`** | La justesse du déclencheur reconnu · la désambiguïsation optional/unwanted reste une heuristique lexicale, pas sémantique · l'ambiguïté lexicale hors liste fermée |

## `oracle-constitution` v1.1.0

| | |
|---|---|
| **Domaine** | Existence et format de `CONSTITUTION.md` — les invariants non négociables du projet, séparés d'`EXIGENCES.json` (TF-0101) |
| **Artefact jugé** | `CONSTITUTION.md` |
| **Invocation** | `node oracles/oracle-constitution.mjs <CONSTITUTION.md>` |
| **Règles** | C1 frontmatter bien formé (`--- clé: valeur ... ---`) · C2 `version` semver strict X.Y.Z · C3 au moins un principe non vide et non placeholder sous « Principes non négociables » · C4 promesse au client (une phrase) · C5 la section « Invariants du métier » déclare, par invariant, source de vérité, fenêtre de validité, exceptions et contrôle exécutable : AVERTISSEMENT non bloquant, jamais FAIL (TF-1564) |
| **Fixtures** | `oracles/fixtures/constitution-verte` · `oracles/fixtures/constitution-rouge` (dédiées) |
| **`non_juge`** | La pertinence des principes déclarés · la cohérence avec le contenu réel d'`EXIGENCES.json` · le respect effectif des principes par le produit livré · la justesse d'un invariant du métier et l'existence du contrôle qu'il nomme |

## `oracle-delta` v1.0.0

| | |
|---|---|
| **Domaine** | Format d'un delta d'évolution de référentiel (cycle propose/apply/archive façon OpenSpec) et sa cohérence avec la cible — TF-0101 |
| **Artefact jugé** | `DELTA.json`, confronté à `EXIGENCES.json` si `--referentiel` est fourni |
| **Invocation** | `node oracles/oracle-delta.mjs <DELTA.json> [--referentiel <EXIGENCES.json>]` |
| **Règles** | D1 champs obligatoires + `operations` non vide · D2 `statut` dans l'ensemble fermé `propose`\|`applique`\|`archive` · D3 chaque opération bien formée (`type`, `cible`, argument requis selon le type) · D4 (si `--referentiel`) `ajoute` ne réutilise pas un id vivant ou mort, `modifie`/`retire` désignent un id existant |
| **Fixtures** | `oracles/fixtures/delta-verte` · `oracles/fixtures/delta-rouge` (dédiées, avec référentiel cible) |
| **`non_juge`** | La pertinence de la `motivation` · le contenu métier d'une opération, jugé après application par les oracles habituels · l'ordre d'application de plusieurs deltas concurrents |

Le cycle complet (`scripts/delta.mjs`, mutation) n'est **pas** un oracle : il invoque
`oracle-delta` comme gate avant toute écriture. Sa recette fonctionnelle propre,
`scripts/delta.self-test.mjs`, n'entre pas dans ce registre — elle ne juge pas un artefact
livrable, elle teste un outil.

---

## Note de traçabilité

Le CDC de cadrage classait initialement `oracle-claims` comme **ÉTENDU** depuis un oracle
homonyme de Forge Design, cité par son `criteres-sortie.md` C6.

Le test d'existence exécuté avant construction l'a infirmé :
`C:\dev\digit-ai-forge-design\oracles\` contient `oracle-corpus`, `oracle-images`,
`oracle-mobile`, `oracle-slop`, `oracle-tokens` — **pas** `oracle-claims`. Le verdict a été
corrigé en **CRÉÉ** dans le CDC, §7.4.

*Effet de bord constaté et signalé, non traité* : le critère bloquant C6 de Forge Design
s'appuie sur un oracle absent de son dépôt, il ne peut donc pas être exécuté. Corriger un
dépôt de référence sort du périmètre de cette forge.

## Self-test

```
node oracles/self-test.mjs
```

Vérifie les **deux sens** pour chacun des 8 oracles : la fixture verte passe (exit 0), la
fixture rouge échoue (exit 1) **et déclenche chacune de ses règles**. Un oracle dont une règle
ne se déclenche jamais sur la fixture rouge ne juge rien : le self-test le refuse.

État au 12/08/2026 : **8 oracles, 30 règles** (`oracle-ears`, `oracle-constitution` et
`oracle-delta` ajoutés — TF-0101). Self-test rouge
au 12/08 pour une cause **étrangère à cet ajout** : `oracle-tracabilite` T3 échoue sur la
fixture verte partagée par dérive d'encodage de fin de ligne (`core.autocrlf=true` sur ce poste
Windows change le SHA-256 constaté de `EXIGENCES.json` entre le commit — LF — et le disque —
CRLF au checkout). Constaté, prouvé, non corrigé : hors périmètre TF-0101, à traiter à part.

État au 06/09/2026 : **15 entrées d'oracle, 55 règles**, self-test **vert**. Le self-test
calcule en outre la **matrice complète** des verdicts fixture × oracle applicable (23 fixtures,
11 oracles, 86 cellules), l'imprime, et la compare à `oracles/matrice-attendue.json` — donnée
éditable, versionnée et datée. Un verdict qui diffère est un échec de recette **nommant la
fixture et l'oracle** ; la mettre à jour est un geste explicite, dans le commit qui change la
règle (`node oracles/matrice.mjs`). Sans elle, une règle neuve sur un oracle partagé faisait
basculer une fixture voisine en silence — mesuré le 05/09 sur `delta-rouge` × `oracle-exigences`,
et le 06/09 sur douze cellules que rien ne regardait (TF-0823).
