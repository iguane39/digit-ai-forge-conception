# Forge Conception

> Transformer un entrant flou en un **référentiel d'exigences vérifiable**, dont les forges
> aval dérivent leur travail sans re-traduction humaine.

Un corpus, quatre verbes, quatre oracles exécutés. Elle s'arrête au référentiel : ni maquette,
ni code, ni test, ni déploiement.

Cadrage complet : [CDC](<Digit-AI - CDC Forge - Conception & PRD - 20260804a.md>) ·
prompt d'origine : [prompt de cadrage](<Digit-AI - Prompt Forge - Conception & PRD Cadrage - 20260804a.md>)

## Utilisation

Cette forge ne se lance pas seule : la Factory la mobilise quand votre demande en a besoin.
Ouvrez une session Claude Code dans le dossier de votre projet et collez cette phrase, la même
pour tous les cas d'usage :

```
Utilise https://github.com/iguane39/digit-ai-factory pour ce projet
```

La Factory installe ce qui manque, cette forge comprise, puis vous demande ce que vous voulez
obtenir. Détail : [README de la Factory](https://github.com/iguane39/digit-ai-factory#utiliser-la-factory--une-seule-phrase).

## Catalogue de services

> Section proposée par la campagne « catalogues » du pilot (2026-08-13) — générée depuis
> la source unique `catalogues/catalogue.jsonl` du pilot (v1.6.0, challengée état de
> l'art le 12/08/2026). **prouvé** = preuve exécutée ; *déclaré* = méthode documentée seulement.

| Service | Intention (« je veux… ») | Point d'entrée | Statut |
|---|---|---|---|
| **Qualifier l'entrant** | qualifier mon idée, CDC ou produit existant en entrant exploitable | `skills\qualifie-l-entrant (méthode, mode degrade)` | prouvé (experimental) |
| **Énumérer la surface** | énumérer toute la surface fonctionnelle de mon produit | `skills\enumere-la-surface (méthode, mode degrade)` | prouvé (experimental) |
| **Rédiger les exigences** | obtenir un référentiel d'exigences scellé et traçable | `skills\redige-les-exigences (méthode, mode degrade)` | prouvé (experimental) |
| **Dériver les vues aval** | produire le cadrage consommable par le design et la mission | `skills\derive-les-vues (méthode, mode degrade — D-C2 soldée le 04/08)` | prouvé (experimental) |
| **Valider les exigences (oracles)** | vérifier mécaniquement mon référentiel d'exigences | `node oracles\oracle-{exigences,exigences-md,tracabilite,surface,claims,etat,ears,constitution,delta}.mjs <artefact>` | prouvé (production) |
| **Constitution projet** | séparer mes invariants non négociables du référentiel qui évolue | `node oracles\oracle-constitution.mjs <CONSTITUTION.md>` | prouvé (experimental) |
| **Cycle delta (évolution d'un référentiel scellé)** | faire évoluer EXIGENCES.json par deltas proposés, appliqués, archivés | `node oracles\oracle-delta.mjs <delta> --referentiel <exigences> · node scripts\delta.mjs appliquer|archiver` | prouvé (experimental) |

Le catalogue consolidé des dix forges vit chez le pilot :
[digit-ai-factory/catalogues/CATALOGUES.md](https://github.com/iguane39/digit-ai-factory/blob/main/catalogues/CATALOGUES.md).

## Le problème

Forge Tests exige que **chaque test porte l'identifiant de l'exigence qu'il couvre** — champ
obligatoire, seuil à 100 % (`Spec Forge - Noyau et contrat adaptateur`, §157).

Rien, dans la chaîne, ne fournit cet identifiant. La SaaS Forge produit déjà un PRD complet à
son étape C via BMAD, mais ses `Story.acceptance` sont une liste de chaînes **sans clé**
(`conductor/contracts.py:68`). Le seuil est donc inatteignable sur tout ce que la chaîne
construit.

Cette forge ne produit pas un PRD de plus. Elle produit **le référentiel d'exigences identifiées
que personne d'autre ne fabrique**.

## Structure

```
corpus/            pratiques sourcées, statuts ok/todo — une entrée todo n'est pas servie
oracles/           les 12 juges exécutés, leurs fixtures, le self-test et sa matrice attendue
skills/            les quatre verbes
scripts/           delta.mjs — cycle propose/apply/archive, seul endroit qui mute un référentiel
```

## Les quatre verbes

Quatre verbes, quatre artefacts : le tableau dit ce que chacun consomme et ce qu'il dépose.
Ce qui vient après lui explique pourquoi aucun ordre ne leur est imposé.

| Skill | Entrée | Sortie |
|---|---|---|
| [qualifie-l-entrant](skills/qualifie-l-entrant/) | idée, CDC, produit à reprendre, à faire évoluer, produit tiers, dossier d'appel d'offres | `ENTRANT.md`, ou des questions et un arrêt |
| [enumere-la-surface](skills/enumere-la-surface/) | `ENTRANT.md` | `SURFACE.md` : objets, rôles, parcours, points d'entrée, règles |
| [redige-les-exigences](skills/redige-les-exigences/) | `ENTRANT.md` + `SURFACE.md` | `EXIGENCES.json` + `EXIGENCES.md` |
| [derive-les-vues](skills/derive-les-vues/) | `EXIGENCES.json` (+ `cascade/CASCADE.json` s'il existe) | `CADRAGE-DESIGN.md`, `MISSION.md`, l'export pour Forge Tests, et `CASCADE.md`, la vue scellée de la cascade ISTO |

Ils sont **indépendants**. On peut énumérer une surface sans avoir qualifié d'entrant, dériver
une vue depuis un référentiel écrit à la main. Aucune séquence n'est imposée : c'est ce qui
distingue une forge d'un pipeline.

## Les oracles

```bash
node oracles/self-test.mjs        # 21 entrées d'oracle, 62 règles, fixtures verte et rouge
```

| Oracle | Règles | Domaine |
|---|---|---|
| `oracle-exigences` | E1–E14 | testabilité de l'énoncé : critère chiffré ou binaire, liste noire, atomicité, forme EARS (E7), absolus/pronoms (E8), caractéristiques d'ensemble (E9). Gardes lexicales à frontières de mot **Unicode** depuis TF-0799 : `\b` est ASCII, et un accent y valait frontière — « elle » se lisait dans « réelle ». **E10** : chacune des **quatre exigences socle candidates** (données de démonstration invisibles en production, données volatiles éditables/datées/sourcées, effet observable de tout élément interactif, **une seule porte humaine par environnement avec une identité par personne et les fonctions portées par des affectations**, TF-2611 : un référentiel antérieur y reçoit un FAIL qui nomme cette candidate tant qu'il ne la retient pas ou ne l'écarte pas) est **portée** par une exigence ou **écartée** dans `ecarts_exigences_socle`, motif d'au moins 20 caractères, daté et signé, par une décision humaine référencée (`D-N`, entrée de ledger, ou citation humaine datée ; jamais une session, un agent ou un build — TF-2132, comme S4 depuis TF-2119). Ni l'un ni l'autre : FAIL, la candidate nommée (TF-0814). **Un écart « sans objet »** (TF-2789) se pose sans décision humaine : quand l'objet n'existe pas dans le produit (un site sans authentification n'a aucune identité à rendre unique), l'entrée porte `sans_objet: { commande, constat }`, la commande rejouable qui le prouve (10 caractères au moins) et ce qu'elle a rendu (20 au moins) ; E10 juge la forme de la mesure, jamais sa vérité. **E12** (TF-2770) : un critère de réglage porte sur ce que le réglage change, pas sur son enregistrement — « enregistré et affiché » sans effet nommé (transmis, appliqué, pris en compte, identique au template…) est signalé en avertissement non bloquant (`SANS_OBJET`), jamais en FAIL ; contrôle lexical, l'effet réel relève de forge-tests. **E13** (D-263 (a)) : chaque remontée du porteur, clé racine `demandes_porteur`, porte sa tâche testable `{ geste, effet }` et ses exigences ; clé absente, avertissement non bloquant. **E14** (D-264 (a)) : une exigence rattachée qui restreint la demande (« sauf », « hormis », « gardent l'… ») échoue sans exception déclarée avec sa décision D-N |
| `oracle-tracabilite` | T1–T7 | orphelins des deux côtés, statut épistémique, vues régénérables. **T5** : la vue porte l'empreinte SHA-256 de **son propre corps** en plus de celle de sa source, et T5 la recalcule — T3 prouvait d'où vient la vue, jamais ce qu'elle contient, et une vue amputée d'un tiers gardait un en-tête valide (TF-0818). Une vue scellée avant ce contrôle n'est pas migrée : T5 y rend `SANS_OBJET` et le dit. **T6** (`--cascade <CASCADE.json>`) : chaque exigence remonte à une seule tactique active de la cascade ISTO du pilot (format `pilot/cascade-isto@1`), à une stratégie active, à une intention citée ; le champ facultatif `tactique` d'une exigence doit dire la même tactique que la cascade. Sans cascade ni champ : `SANS_OBJET`, aucune migration (TF-1680). Le lanceur `run-oracles-conception` passe `--cascade` de lui-même quand `cascade/CASCADE.json` est à côté du référentiel, et le dit dans son champ `cascade` ; sans fichier, rien ne change. **T3** juge aussi la vue de la cascade (`CASCADE.md`, `<!-- source: cascade/CASCADE.json -->`) : son `source-sha256` contre la cascade, son `referentiel-sha256` contre le référentiel (TF-1686). **T7** (TF-2660, avec `--cascade`) : chaque partie prenante de la cascade porte un `role` du référentiel et un parcours qui le sert (clé racine `parcours[].roles`, le format de `oracle-surface` S6), au moins une est marquée `utilisateur_final: true` (celle qui s'en sert chaque jour), et au moins une citation de l'intention vient d'une réponse humaine du ledger (`source` : « ledger seq N », sans session ni agent). Mesuré le 13/11/2026 : un produit conçu pour des programmes alors qu'il visait des personnes passait tous les oracles de conception. Un référentiel sans la clé `parcours` y reçoit un FAIL qui nomme le rôle, jamais un passage silencieux |
| `oracle-surface` | S1–S8 | chaque élément non couvert est **nommé**, jamais fondu dans un ratio ; **S4** : dès que le produit a une surface web, chacun des **dix-neuf candidats d'office** de la surface implicite (aide, onboarding, compte, favicon, états vides, erreurs visibles, mentions légales, responsive, accessibilité RGAA et ses livrables, 404 par langue — patron P-2 du pilot, TF-0804 — lien public partageable et comptes d'essai vides, TF-0874, traceurs et consentement, politique de confidentialité et aperçu de partage, conditionnels, TF-1908, aide contextuelle de champ, filtre et tri des listes de 8 éléments ou plus et garde de saisie, conditionnels, TF-2120) est **retenu** ou **écarté** dans `ecarts_surface_implicite`, motif d'au moins 20 caractères, daté et signé. Ni l'un ni l'autre : FAIL, le candidat nommé (TF-0811). **Un écart est une décision humaine référencée** (TF-2119) : `decide_par` nomme l'humain et sa décision (identifiant `D-N`, entrée de ledger, ou citation humaine datée) ; « la session de build », un agent ou un build, ou un nom d'humain sans référence, font échouer S4. Une « aide » réduite aux codes d'erreur ne compte plus comme présence du candidat aide (TF-2120). **S5** : dès qu'un `objet` énuméré est un registre, un inventaire ou un catalogue, chacun des trois candidats d'un registre (vue transverse, comparaison d'éléments, inventaire hiérarchique) est retenu ou écarté au même champ ; sinon un avertissement non bloquant le nomme (TF-1655) ; **S6** : chaque élément de surface de type `parcours` figure dans la clé racine `parcours` du référentiel (`{ id, nom, roles }`), et les rôles de la surface dans la clé racine `roles` : c'est le format que forge-tests lit pour exiger un e2e par parcours et par rôle. Clé absente : avertissement non bloquant (référentiel antérieur) ; clé présente et fausse (parcours sans entrée, entrée orpheline, `roles` absent ou hors surface, rôle déclaré nulle part) : FAIL qui nomme le parcours ou le rôle (TF-2253) ; **S7** : quand l'entrant nomme un outil de référence ou un usage à remplacer (« remplacer », « se passer de », « outil du marché »), chaque fonction de base de l'outil figure dans la clé racine `outils_de_reference` (`{ nom, source, fonctions }`), **retenue** (éléments de surface connus, chacun couvert par une exigence) ou **écartée** (motif d'au moins 20 caractères, décision humaine référencée, date). Clé absente alors qu'un besoin parle de remplacer un outil : avertissement non bloquant qui nomme le besoin (référentiels déjà scellés) ; clé présente et fausse (fonction sans statut, retenue sans exigence, écart sans décision, fonction écrite deux fois, outil à moins de trois fonctions) : FAIL qui nomme la fonction. Fait du 25/11/2026 (RT-48) : 14 exigences dérivées d'une décision visant les outils de conversation du marché, sans la liste des conversations passées, relevée par le porteur 12 jours plus tard. La complétude de l'inventaire n'est pas jugée (TF-2854) ; **S8** : dès qu'il y a une surface web ET un indice de comptes (un élément de surface dont le libellé dit compte, connexion, inscription, identifiant, espace client, profil ou authentification), le candidat **accès des agents (serveur MCP)**, clé `acces-agents`, est retenu ou écarté au même champ, par les mêmes quatre conditions d'écart que S4 ; sinon un avertissement non bloquant le nomme, jamais un FAIL, parce que sa preuve tient en un témoignage (D-256 (b) du 30/11/2026, étude 20261130k du pilot). Sans surface web ou sans indice de comptes : sans objet motivé. La sûreté réelle du serveur et ses cinq critères ne sont pas jugées |
| `oracle-claims` | A1–A2 | aucune donnée chiffrée non marquée |
| `oracle-etat` | EM1–EM4 | l'état « bloqué sous le seuil » est mécaniquement distinguable de « produit » (TF-0014, R-C3) ; **EM4** : le nom du fichier dit son verbe, `ETAT.json` (un seul verbe dans le dossier) ou `ETAT-<verbe>.json` (plusieurs), en avertissement non bloquant (TF-1619) |
| `oracle-ears` | EA1–EA5 | scoring EARS par patron strict (ubiquitous, event-driven, state-driven, optional, unwanted) et ambiguïté lexicale (TF-0101) ; **EA4/EA5** : les deux sujets qu un cahier laisse vides sans que rien ne le signale — traitement asynchrone et cycle de vie de session, quatre réponses dues chacun (TF-0376) |
| `oracle-constitution` | C1–C5 | existence (exit 2 sinon) et format de `CONSTITUTION.md`, les invariants non négociables séparés d'`EXIGENCES.json` (TF-0101) ; **C5** : la section « Invariants du métier » déclare, par invariant, source de vérité, fenêtre de validité, exceptions et contrôle exécutable, en avertissement non bloquant (TF-1564) |
| `oracle-cadrage-metier` | CM1–CM3 | format de `CADRAGE-METIER.md`, le modèle du métier : sections « Processus » et « Glossaire », processus décrits, glossaire à un sens par terme (TF-1564). Dû au niveau Complexe ; artefact absent = NON_JUGE, jamais FAIL. Gabarit : `skills/redige-les-exigences/references/cadrage-metier.md` |
| `oracle-delta` | D1–D5 | format d'un delta d'évolution de référentiel et sa cohérence avec la cible (TF-0101) ; **D5** : un delta issu d'un retour d'usage **en prose** porte, par opération, sa section de référentiel et sa cause racine en ensemble fermé — dont `evolution-de-doctrine`, pour que ce qui change soit un AVIS ne soit pas compté comme un défaut du code (TF-0374) |
| `oracle-exigences-md` | P1–P4 | **`EXIGENCES.md` est un artefact jugé**, comme `CONSTITUTION.md` : existence (exit 2 sinon), **P1** les sept sections du gabarit, **P2** les sections 4 (Hypothèses) et 7 (Ce que le référentiel ne dit pas) non vides. Et la **correspondance** d'un champ transcrit avec la prose dont il est transcrit : **P3** chaque entrée d'`ecarts_exigences_socle` figure en section 7 d'`EXIGENCES.md`, **P4** chaque entrée d'`ecarts_surface_implicite` en section 3 de `SURFACE.md` — clé **et** motif ; une entrée du JSON absente de la prose est un FAIL qui la nomme. Jusqu'au 06/09/2026, sur onze oracles, zéro ne lisait ces deux documents : un écart saisi dans le JSON sans avoir été décidé passait tout (TF-0822). Prose absente : `SANS_OBJET` motivé — aucune migration n'est due |

Node seul, aucune dépendance npm. JSON sur stdout, exit 0/1/2, `non_juge` déclaré.
Entrées prêtes pour le registre global : [oracles/registre-entrees.md](oracles/registre-entrees.md)
— **non injectées**, la décision appartient à l'utilisateur.

Le self-test vérifie les **deux sens** : la fixture verte passe, la rouge échoue *et déclenche
chacune de ses règles*. Un oracle dont une règle ne se déclenche jamais ne juge rien.

### La matrice des verdicts (TF-0823)

Ce couplage — une fixture verte, une fixture rouge, **un** oracle — ne dit rien des autres
verdicts qu'une fixture rend. Chaque règle neuve posée sur un oracle **partagé** peut donc faire
basculer une fixture voisine en silence. Mesuré le 05/09/2026 : l'entrée d'E10 dans
`oracle-exigences` a fait passer `fixtures/delta-rouge/EXIGENCES.json` de exit 0 à exit 1 sur cet
oracle — le self-test ne branche jamais `oracle-exigences` sur cette fixture, et il a fallu un
balayage **manuel** des douze fixtures pour le voir. Mesuré le 06/09/2026 : sur les 56 cellules
des quatorze fixtures portant un `EXIGENCES.json`, croisées avec les quatre oracles qui le
jugent, **douze** rendaient exit 1 sans qu'aucun cas ne les regarde.

Le self-test calcule désormais la **matrice complète** — chaque fixture × chaque oracle
applicable —, l'**imprime**, et la compare à `oracles/matrice-attendue.json` : une donnée
éditable, **versionnée et datée** dans le dépôt. Un verdict qui diffère est un **échec de
recette nommant la fixture et l'oracle** ; une cellule absente de la matrice attendue l'est
aussi, ce qui rend une fixture ou un oracle neufs impossibles à glisser sans le dire. Mettre la
matrice à jour est un **geste explicite, dans le commit qui change la règle** — jamais un effet
de bord :

```bash
node oracles/matrice.mjs        # imprime la matrice courante + le bloc JSON prêt à coller
```

Une cellule **non applicable** (l'oracle n'a pas son artefact dans cette fixture) reste vide :
elle ne s'écrit pas dans la matrice attendue, et ne se confond jamais avec un verdict. Les
bascules connues y sont consignées avec leur **date** et leur **cause** — celle du 05/09 en
premier lieu.

### Les tables closes du code, confrontées à leur prose (TF-0854)

Trois constantes de ce dépôt portent en commentaire qu'elles sont la « transcription exécutable »
d'un document de méthode et « ne l'étendent pas » : `SURFACE_IMPLICITE` (`oracle-surface`),
`EXIGENCES_SOCLE` (`oracle-exigences`) et `SECTIONS_EXIGENCES_MD` (`oracle-exigences-md`). Cette
affirmation n'était tenue par rien — l'oracle prouvait que la règle est **écrite**, jamais
qu'elle a été **décidée**. Mesuré le 06/09/2026 : un douzième candidat ajouté à dessein à la
table close **en prose** laissait `oracle-surface` à exit 0 sur sa fixture verte et le self-test
**vert**, la table du code restant à onze — et personne ne le disait. Les tables des clés d'un
registre (`SURFACE_REGISTRE`, S5) et de l'accès des agents (`SURFACE_AGENTS`, S8, D-256 (b)) sont
confrontées de la même façon.

La recette confronte désormais chaque table **dans les deux sens** — chaque entrée du code
cherchée dans la table en prose déclarée, chaque entrée de la prose cherchée dans le code — plus
leur **ordre**, qui fait partie de ce que la transcription promet. Un écart nomme la table,
l'entrée, et le côté qui l'a. Corollaire de doctrine : **une transcription est une transcription,
que la cible soit un champ JSON ou une constante de code.**

## La constitution du projet (TF-0101)

`EXIGENCES.json` change à chaque itération de palier. Certains invariants ne doivent, eux,
**jamais** changer avec le produit : conformité réglementaire non négociable, principes
d'architecture qui engagent toutes les forges avales, garde-fous transverses du type des « lois
qui traversent tout » ci-dessus. Sans support séparé, ces invariants finissent dilués dans les
énoncés d'exigence, où une reformulation de palier peut les faire disparaître sans que rien ne
le signale — l'équivalent du trou que comble `constitution.md` dans GitHub Spec Kit.

`CONSTITUTION.md`, à la racine du projet cadré, à côté d'`EXIGENCES.json` (jamais dedans) :

```markdown
---
projet: <nom>
version: 1.0.0
date_ratification: AAAA-MM-JJ
---

# Constitution — <projet>

## Principes non négociables

1. <invariant, une phrase, un fait vérifiable — pas un souhait>
```

`version` suit le semver **de la constitution elle-même**, pas celui du produit : elle ne bouge
que par ratification explicite, jamais par cycle de palier. Format complet, exemple travaillé :
[oracles/fixtures/constitution-verte/CONSTITUTION.md](oracles/fixtures/constitution-verte/CONSTITUTION.md).

```bash
node oracles/oracle-constitution.mjs <chemin/CONSTITUTION.md>
```

Contrôle **d'existence** (le fichier absent sort en 2 — ERREUR, comme tout artefact manquant
dans cette forge, jamais en FAIL) et **de format** (C1 frontmatter bien formé, C2 `version`
semver, C3 au moins un principe non vide et non placeholder). Ce que l'oracle ne juge pas : la
pertinence des principes, et leur respect effectif par le produit livré — un contrôle de forme,
pas un audit de conformité.

## Le cycle delta — faire évoluer un référentiel existant (TF-0101)

Les quatre verbes produisent un référentiel **de zéro**. Le run de version du pilot
(`RUN-VERSION.md`) doit au contraire faire évoluer un `EXIGENCES.json` **déjà scellé** — cas que
la forge n'outillait pas jusqu'ici : le socle se rattrapait à la main. Cycle repris d'OpenSpec
(propose / apply / archive), adapté au format JSON de cette forge :

| Étape | Qui | Effet |
|---|---|---|
| **propose** | humain ou skill | écrit un `DELTA.json` (`id`, `titre`, `motivation`, `statut: "propose"`, `operations[]`) |
| **apply** | `node scripts/delta.mjs appliquer <DELTA.json> <EXIGENCES.json>` | rejoue `oracle-delta` (jamais contourné), applique les opérations, `statut -> "applique"` |
| **archive** | `node scripts/delta.mjs archiver <DELTA.json> [--dossier deltas/archive]` | déplace le delta appliqué en archive, `statut -> "archive"` |

Une opération est `{ type: "ajoute"|"modifie"|"retire", cible: "besoins"|"exigences"|"surface", id?, valeur? }`.
Exemple travaillé : [oracles/fixtures/delta-verte/DELTA.json](oracles/fixtures/delta-verte/DELTA.json).

**Le garde-fou tient dans une phrase** : `scripts/delta.mjs` n'écrit jamais sur un référentiel
avant qu'`oracle-delta` ait rendu PASS sur ce delta précis, confronté à ce référentiel précis
(`--referentiel`) — un delta rouge ne mute jamais rien, l'échec est visible avant l'écriture, pas
après. Un `retire` sur `exigences` verse l'identifiant dans `identifiants_retires` : la règle
« un identifiant ne se réaffecte jamais » (E2) s'applique aussi aux deltas. Une double
application est refusée (`statut` déjà `"applique"`), de même qu'un archivage prématuré
(`statut` encore `"propose"`).

`oracle-delta` **juge le format**, il ne mute rien — c'est `scripts/delta.mjs`, un outil et non
un oracle, qui écrit. Recette fonctionnelle dédiée (pas dans `oracles/self-test.mjs`, qui ne
recette que des juges purs, sans effet de bord) :

```bash
node scripts/delta.self-test.mjs   # sur des copies en répertoire temporaire, jamais sur les fixtures
```

**La vue de la cascade** (TF-1686) se dérive par un second outil, `scripts/vue-cascade.mjs` : il lit
`cascade/CASCADE.json` et `EXIGENCES.json`, rejoue T6, et écrit `CASCADE.md` à côté du référentiel
dans la forme en six parties de la famille `gd-cascade-produit` du pilot, scellée comme les autres
vues (source, référentiel, corps). La forge n'importe rien du pilot : le test rétro de la vue porte
le verdict de T6, les mesures M1 à M4 restent celles d'`oracle-cascade-isto` du pilot. Exemple
travaillé : [oracles/fixtures/vue-cascade-verte](oracles/fixtures/vue-cascade-verte).

```bash
node scripts/vue-cascade.mjs <chemin/EXIGENCES.json>   # écrit CASCADE.md ; exit 2 sans cascade voisine
node scripts/vue-cascade.self-test.mjs                 # sur des copies en répertoire temporaire
```

## Invocation par un orchestrateur

Un orchestrateur (conducteur, script de run, agent pilote) qui invoque cette forge doit
connaître trois choses : quels artefacts attendre de chaque verbe, comment rejouer les oracles,
et ce que signifie un arrêt sous le seuil de suffisance.

**Les 4 verbes et leurs artefacts** — chaque verbe est indépendant, aucune séquence n'est
imposée :

| Verbe | Entrée | Sortie |
|---|---|---|
| `qualifie-l-entrant` | idée, CDC, produit à reprendre, à faire évoluer, produit tiers, dossier d'appel d'offres | `ENTRANT.md`, ou des questions et un arrêt |
| `enumere-la-surface` | `ENTRANT.md` | `SURFACE.md` |
| `redige-les-exigences` | `ENTRANT.md` + `SURFACE.md` | `EXIGENCES.json` + `EXIGENCES.md` |
| `derive-les-vues` | `EXIGENCES.json` (+ `cascade/CASCADE.json` s'il existe) | `CADRAGE-DESIGN.md`, `MISSION.md`, l'export pour Forge Tests, `CASCADE.md` |

**Rejouer les oracles + le self-test**, depuis la racine du dépôt :

```bash
node oracles/self-test.mjs                                   # fixtures verte/rouge, 62 règles
node oracles/oracle-exigences.mjs   <chemin/EXIGENCES.json>
node oracles/oracle-tracabilite.mjs <chemin/EXIGENCES.json> --vue <chemin/CADRAGE-DESIGN.md> [--cascade <chemin/cascade/CASCADE.json>]
node oracles/run-oracles-conception.mjs <chemin/EXIGENCES.json>   # tous les oracles ; cascade/CASCADE.json voisine passée d'office à T6
node oracles/oracle-surface.mjs     <chemin/EXIGENCES.json>
node oracles/oracle-claims.mjs      <chemin/EXIGENCES.json>
node oracles/oracle-etat.mjs        <chemin/ETAT.json>
node oracles/oracle-ears.mjs        <chemin/EXIGENCES.json>
node oracles/oracle-constitution.mjs <chemin/CONSTITUTION.md>
node oracles/oracle-delta.mjs       <chemin/DELTA.json> [--referentiel <chemin/EXIGENCES.json>]
node oracles/oracle-exigences-md.mjs <chemin/EXIGENCES.md>   # voisins EXIGENCES.json / SURFACE.md lus seuls
```

Sortie JSON sur stdout, exit 0 (PASS), 1 (FAIL — au moins un constat en échec, chacun localisé)
ou 2 (ERREUR — l'oracle n'a pas pu juger : référentiel illisible ou argument manquant). Un
orchestrateur doit distinguer 1 de 2 : le premier est un verdict, le second une incapacité à
juger.

**« Sous le seuil de suffisance » n'est pas un échec.** Quand `qualifie-l-entrant` (ou tout
autre verbe) constate que l'entrant ne porte pas assez d'information pour produire un artefact
opposable, la forge rend la main : elle pose des questions indicées `a/b/c`, chacune avec une
option recommandée et un défaut applicable, puis s'arrête. Un orchestrateur qui reçoit cet état
ne doit ni le traiter comme une erreur de pipeline ni relancer aveuglément — c'est un point de
décision humaine légitime. S'il choisit d'appliquer les défauts pour ne pas bloquer un run
automatisé, chaque défaut appliqué est marqué `hypothèse` dans le référentiel produit, jamais
`fait constaté`.

**Le marqueur machine `ETAT.json`** (TF-0014, R-C3). Jusqu'ici, l'état « bloqué sous le seuil »
n'était visible qu'à la lecture humaine du disque — rien ne le distinguait mécaniquement d'un
run qui a simplement produit peu. Chaque verbe qui se termine écrit, à côté de son artefact ou
de ses questions, un `ETAT.json` :

```json
{
  "verbe": "qualifie-l-entrant",
  "statut": "bloque_question",
  "artefacts": [],
  "questions": [
    { "id": "a", "question": "…", "recommande": "…", "defaut": "…" }
  ]
}
```

`statut` ∈ `produit` | `bloque_question` — ensemble fermé, rien d'autre n'est une sortie valide.
Un `statut: produit` porte toujours au moins un artefact et jamais de question ouverte ; un
`statut: bloque_question` porte toujours au moins une question (4 champs : `id`, `question`,
`recommande`, `defaut`) et jamais d'artefact. Les deux signaux ne cohabitent jamais dans le
même fichier — c'est précisément ce qu'`oracle-etat` (règles EM1–EM3) vérifie :

```bash
node oracles/oracle-etat.mjs <chemin/ETAT.json>
```

Un orchestrateur lit `ETAT.json` avant de lire quoi que ce soit d'autre sur le disque : c'est
la seule information dont la lecture ne nécessite pas de deviner ce que le verbe a voulu dire.

**Nommage quand plusieurs verbes écrivent dans le même dossier** (TF-1619, retour Produit-79 du
07/10/2026). Un `ETAT.json` ne porte qu'un verbe. Si un seul verbe écrit dans le dossier d'étape,
le fichier s'appelle `ETAT.json`. Si plusieurs y écrivent (les quatre verbes dans un même dossier),
chacun écrit `ETAT-<verbe>.json`, où `<verbe>` est la valeur de son champ `verbe`
(`ETAT-qualifie-l-entrant.json`, `ETAT-redige-les-exigences.json`…) ; `ETAT.json` n'est alors plus
écrit. `oracle-etat` **EM4** le vérifie, en avertissement non bloquant : règle neuve opposable à
tous les produits, elle n'échoue jamais. Limite : l'agrégateur `run-oracles-conception` ne cherche
que `ETAT.json` ; un `ETAT-<verbe>.json` se juge en appelant `oracle-etat` sur son chemin.

## Les trois interfaces aval

Aucune des trois forges n'a été modifiée pour recevoir ces artefacts. La Conception s'aligne
sur des contrats **constatés**, elle n'en impose aucun.

| Consommateur | Contrat constaté | Vue produite |
|---|---|---|
| Forge Design | fiche de cadrage 6 champs, `ameliore-le-design/references/ingestion.md` l.33-46 | `CADRAGE-DESIGN.md` |
| SaaS Forge | les 10 arguments de `cadrer()`, étape A du conducteur | `MISSION.md` |
| Forge Tests | champ `risque` du référentiel de tests, seuil 100 % | `EXIGENCES.json` |

**La dépendance est unidirectionnelle.** La Conception connaît les trois contrats ; aucune des
trois forges ne la connaît. Si elle disparaît, les trois continuent de fonctionner à
l'identique — c'est le test de non-couplage, et il est la raison pour laquelle ce projet n'est
pas un conducteur.

## Règles qui traversent tout

**Un identifiant ne se réaffecte jamais.** Une exigence supprimée laisse son identifiant mort.
Forge Tests a écrit des tests contre lui.

**Un fait sans source est une hypothèse.** Chaque exigence porte `fait constaté` + source, ou
`hypothèse` + mode de validation. `oracle-tracabilite` T4 le vérifie.

**Une vue est régénérable, jamais éditée.** Chaque vue porte **deux** empreintes SHA-256, parce
qu'elles ne prouvent pas la même chose : celle de sa **source** dit d'où elle vient (T3), celle
de son propre **corps** dit ce qu'elle contient (T5). La première seule laissait passer une vue
amputée d'un tiers, en-tête intact — mesuré le 05/09/2026, corrigé par TF-0818.

**Un candidat d'office est retenu ou écarté, jamais absent par omission.** La liste close de la
surface implicite (aide, onboarding, compte, favicon, états vides, erreurs visibles, mentions
légales, responsive, accessibilité RGAA et ses livrables, 404 par langue) est proposée dès que le
produit a une surface web. Ce qu'on n'en retient pas s'écrit — section 3 de `SURFACE.md`, puis le
champ `ecarts_surface_implicite` du référentiel, motif d'au moins 20 caractères, décidé par
quelqu'un, à une date. `oracle-surface` S4 refuse le reste : l'oubli et la décision cessent de se
ressembler (loi transverse n° 3, TF-0811).

**Une exigence socle candidate est retenue ou écartée, jamais absente par omission.** Quatre lois
transverses sont proposées d'office à tout référentiel : données de démonstration invisibles en
production, données volatiles éditables/datées/sourcées, effet observable de tout élément
interactif, une seule porte humaine par environnement avec une identité par personne (TF-2611 :
deux exigences avaient produit deux systèmes de comptes, sans qu'aucune candidate ne le demande).
Ce qu'on n'en retient pas s'écrit — section 7 d'`EXIGENCES.md`, puis le champ
`ecarts_exigences_socle` du référentiel, mêmes quatre contraintes que ci-dessus.
`oracle-exigences` E10 refuse le reste, et ne devine aucune condition d'applicabilité : le hors
périmètre s'écrit lui aussi (TF-0814).

**Un champ transcrit de la prose correspond à sa prose.** Deux champs racine du référentiel
sont transcrits d'un document et de nulle part ailleurs : `ecarts_surface_implicite` de la
section 3 de `SURFACE.md`, `ecarts_exigences_socle` de la section 7 d'`EXIGENCES.md`. Jusqu'au
06/09/2026 la règle était écrite et tenue par rien — aucun des onze oracles ne lisait ces deux
documents, et un écart saisi directement dans le JSON produisait un référentiel qui passe tout
et une décision que personne n'a prise. `oracle-exigences-md` juge désormais `EXIGENCES.md`
comme `CONSTITUTION.md` (P1, P2) et confronte chaque entrée à sa prose, clé et motif (P3, P4) :
une entrée sans prose est un FAIL qui la nomme (TF-0822). Une prose non encore écrite, elle,
n'est jamais accusée : `SANS_OBJET` motivé, aucune migration due.

**Sous le seuil de suffisance, on rend la main.** Questions indicées `a/b/c`, avec option
recommandée et défaut appliqué — et tout défaut appliqué est marqué comme hypothèse.

**Un critère rouge n'est jamais requalifié** pour obtenir un vert. Boucle bornée à 3 passes,
puis livraison avec les écarts résiduels nommés.

## Le patron de plateformes (TF-2010)

Un produit qui combine Cloudflare Workers (ou Pages), Supabase et GitHub Actions pose des questions
qu'aucune plateforme ne tranche seule : où vit chaque variable, quelle URL de prévisualisation l'auth
doit autoriser, Hyperdrive ou client Supabase, qui déploie le code et qui déploie le schéma.
[Le patron](skills/redige-les-exigences/references/patron-plateformes-workers-supabase-actions.md)
les range en 17 questions à trancher, chacune avec son défaut, le lieu du référentiel où sa réponse
se range, et le fait qui l'impose. Chaque fait renvoie à une page de documentation lue le 28/10/2026,
avec son adresse et sa date. `redige-les-exigences` l'appelle quand l'entrant nomme deux de ces
plateformes ; la branche TF-2010 de la recette refuse un patron dont une ligne n'a pas de source,
dont une source n'est pas datée, qui porte une valeur (clé, affectation, adresse de projet), ou que
ni `SKILL.md` ni ce README n'appellent. Le déploiement lui-même relève de forge-ops.

**Les réglages de sécurité de la plateforme (TF-2226).** Une plateforme livre des options de sécurité
dans leur état d'origine, et le produit en hérite si rien ne les change. Le pilot en tient la liste
dans `references/REGLAGES-SURS-PAR-DEFAUT.json`, datée et sourcée. `node scripts/reglages-plateforme.mjs
--plateformes Cloudflare,Supabase,GitHub` la lit (`$FORGE_ROOT/digit-ai-factory`, sinon le dépôt voisin,
sinon `--registre`) et rend un gabarit d'exigence vérifiable par réglage classé `defaut` et une question
de conception, avec ses options et son coût, par réglage classé `decision` ; registre introuvable : exit 2,
jamais « aucun réglage ». Le patron (section 7) dit quoi en faire et ne recopie aucune commande du
registre ; la branche TF-2010 de la recette y ajoute PP7 à PP9. L'outil a sa recette,
`node scripts/reglages-plateforme.self-test.mjs`, sur une copie du registre jamais sur le fichier du
pilot, et elle joue les exigences rendues contre les oracles de la forge.

## Ce que la forge ne fait pas

- Pas de PRD d'implémentation, d'epics, de stories, d'architecture — c'est l'étape C de la
  SaaS Forge, moteur BMAD.
- Pas de maquette, pas de code, pas de test exécuté, pas de déploiement.
- Pas de planning, de chiffrage, de TJM, de charge, de découpage commercial en lots.
- **Pas de conducteur** : elle n'invoque, ne séquence, ne pilote aucune forge aval.
- Pas de MEP — aucune des quatre forges ne la couvre, et le trou est déclaré plutôt que masqué.

## État au 04/08/2026

Où en est la forge, ligne à ligne — y compris là où la preuve manque : les deux dernières
lignes sont les écarts assumés, nommés juste après le tableau.

| | |
|---|---|
| Corpus | 11 pratiques — **8 `ok`, 3 `todo` non servies** (aucun accès réseau engagé) |
| Oracles | 5, 20 règles, self-test **vert** — rouge : 9/9, 4/4, 3/3, 1/1, 3/3 règles déclenchées (E7-E9 et `oracle-etat` ajoutés depuis, TF-0015/TF-0014) |
| Verbes | 4 — runners `write-a-skill` : structure 6/6, description 5/5, checklist 6/6, sur chacun |
| Bout en bout | 3 vues produites, `oracle-tracabilite` T3 vert sur les deux vues markdown |
| Contrôle d'interface S-11 | **100 % (7/7)** — mais en mode **dégradé** : référentiel de tests écrit à la main, Forge Tests n'a pas tourné |
| Confrontation réelle | **non faite** — dépend de Forge Tests, en construction non commencée |

Les trois entrées `todo` du corpus et la confrontation réelle sont les deux écarts résiduels
assumés. Ils sont nommés ici plutôt que passés sous silence.

---

*Digit-AI · 2026*
