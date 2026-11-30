// oracle-surface — couverture de la surface énumérée.
// Usage : node oracle-surface.mjs <EXIGENCES.json> [--seuil 95]
// CDC §7.3 — règles S1 à S3 ; S4 surface implicite SaaS (TF-0811) ; S5 surface implicite d'un
// registre, en avertissement (TF-1655) ; S6 clé `parcours` du référentiel (TF-2253) ; S7 fonctions
// de base de l'outil de référence, retenues ou écartées (TF-2854) ; S8 accès des agents (serveur MCP)
// d'un produit à comptes, en avertissement (D-256 (b) du 30/11/2026). Écho amont du défaut fondateur de Forge Tests :
// tout élément inventorié et non couvert est NOMMÉ, jamais fondu dans un pourcentage.
//
// RC-1 (retour premier produit réel) : sous le seuil, un élément non couvert reste bloquant
// (FAIL). Au-dessus ou à l'égal du seuil, il reste NOMMÉ individuellement mais bascule en
// avertissement non bloquant (SANS_OBJET — seul statut non-PASS/FAIL du contrat, compté à
// part et toujours visible) : le seuil de S2 redevient opérant sans faire disparaître le nom
// de l'élément.

import {
  charger, constat, emettre, erreur, PASS, FAIL, SANS_OBJET, lexique, defautDEcart, defautDuDecideur, MOTIF_MINIMUM
} from './_contrat.mjs'

const VERSION = '1.9.0'
const SEUIL_DEFAUT = 95 // CDC question ouverte (d) : 95 % en MVP, 100 % en V1

// S4 — la surface implicite : chaque candidat d'office est RETENU ou ÉCARTÉ explicitement.
//
// TF-0804 (première moitié) : la 404 est la page que PERSONNE ne conçoit — aucun gabarit ne la
// génère, aucune revue ne la voit, et un site multilingue a servi en production le 404 nu de
// son serveur de fichiers du 25/08 au 01/09/2026. C'est le profil type de la loi transverse
// n° 3 (« l'oubli n'existe pas »), et ce profil vaut pour TOUTE la liste close de la surface
// implicite (`enumere-la-surface/references/typologie-surface.md`) : aide, onboarding, compte,
// favicon, états vides, erreurs visibles, mentions légales, responsive, accessibilité, ses
// livrables légaux, la 404 — et depuis TF-0874 le lien public partageable et les comptes
// d'essai, depuis TF-1908 les traceurs et le consentement, la politique de confidentialité et
// l'aperçu de partage, depuis TF-2120 l'aide contextuelle de champ, le filtre et tri des listes et
// la garde de saisie. La règle ne juge pas la page servie — cela relève de la MEP
// (contrôle M-9) et de forge-tests — mais l'ÉNUMÉRATION : le candidat est-il entré dans la
// surface, là où l'oubli est encore réparable ?
//
// TF-0811 (seconde moitié) : S4 était un avertissement que rien n'obligeait à lire, pour une
// seule raison — `EXIGENCES.json` n'offrait AUCUN champ où porter l'écart explicite d'un
// candidat d'office. Un FAIL aurait alors accusé un référentiel dont l'écart est légitime
// (produit interne, routeur possédant déjà sa page d'erreur, API répondant en JSON), et un
// référentiel qui oublie le candidat n'était accusé par rien : l'oubli restait indiscernable
// de la décision. Le champ racine `ecarts_surface_implicite` comble ce trou, et S4 juge :
//
//   surface web + candidat présent à la surface           -> PASS
//   surface web + candidat absent + écart déclaré valide  -> PASS, message préfixé « [ÉCARTÉ] »
//   surface web + candidat absent + aucun écart valide    -> FAIL, le candidat NOMMÉ
//   aucune surface web                                    -> PASS motivé, le bloc n'est pas dû
//
// Le champ est FACULTATIF à la lecture : absent = aucun écart déclaré. Un référentiel antérieur
// à ce champ n'est donc jamais accusé d'un défaut de format — il est jugé sur la seule présence
// de ses candidats, exactement comme il l'aurait été.
const MARQUEURS_WEB = ['page', 'écran', 'site', 'web', 'url', 'route', 'portail', 'navigateur']
// TF-0799 — bornes Unicode obligatoires ici (`lexique`, contrat commun) : avec `\b`, « écran » (bord accentué) précédé
// d'une espace n'aurait JAMAIS été trouvé, et « route » se serait lu dans « routeur ».
const RE_WEB = lexique(MARQUEURS_WEB)

// La liste CLOSE de la surface implicite. Ordre et libellés repris à l'identique de
// `enumere-la-surface/references/typologie-surface.md`, section « Surface implicite SaaS » :
// cette table en est la transcription exécutable, elle ne l'étend pas. L'élargir est une
// décision (delta du référentiel de la forge), jamais une commodité.
// TF-0854 : cette correspondance est désormais VÉRIFIÉE — la recette confronte, dans les deux
// sens, chaque clé de cette table à la table close en prose (« Les clés de la liste close »),
// ordre compris. Jusqu'au 06/09/2026 elle était seulement AFFIRMÉE ici : un candidat ajouté
// d'un seul côté laissait l'oracle vert et le self-test vert, et personne ne le disait.
const SURFACE_IMPLICITE = [
  {
    cle: 'aide-utilisateur',
    libelle: 'Aide utilisateur',
    motifs: ['aide', "centre d'aide", 'help'],
    // TF-2120 : une « aide » réduite aux codes d'erreur ne satisfait plus le candidat. Retour de
    // Produit-86 (lot du 03/11/2026) : une page d'aide qui ne listait que les codes de refus avait
    // suffi. Un élément dont le libellé dit « codes d'erreur » sans nommer une autre facette de
    // l'aide (page, encart, champ, guide, FAQ…) est écarté de la présence ; l'écart reste possible.
    reduite: lexique(["codes? d['’]erreur", "codes? de refus", "codes? d['’]échec",
      "codes? d['’]anomalie", "codes? de retour", 'codes? http']),
    facettes: lexique(['aide de page', 'aide de la page', 'encarts?', 'par champ', 'de champ',
      'contextuelle', 'guide', 'tutoriel', 'faq', 'prise en main', 'pas à pas', "rôle de l['’]écran",
      'centre d[\'’]aide'])
  },
  {
    cle: 'onboarding',
    libelle: 'Onboarding / premier lancement',
    motifs: ['onboarding', 'premier lancement', 'première connexion', 'prise en main']
  },
  {
    cle: 'compte-utilisateur',
    libelle: 'Compte utilisateur',
    motifs: ['compte', 'profil utilisateur', 'mon compte']
  },
  {
    cle: 'favicon',
    libelle: 'Favicon',
    motifs: ['favicon', "icône d'onglet"]
  },
  {
    cle: 'etats-vides',
    libelle: 'États vides guidés',
    motifs: ['état vide', 'états vides', 'empty state']
  },
  {
    cle: 'erreurs-visibles',
    libelle: 'Gestion des erreurs visible',
    motifs: ['erreur', "message d'erreur", "messages d'erreur"]
  },
  {
    cle: 'mentions-legales',
    libelle: 'Mentions légales / pied de page',
    motifs: ['mentions légales', 'pied de page', 'footer', 'cgu', 'cgv']
  },
  {
    cle: 'responsive-mobile',
    libelle: 'Responsive mobile',
    motifs: ['responsive', 'mobile', 'adaptatif']
  },
  {
    cle: 'accessibilite-rgaa',
    libelle: 'Accessibilité RGAA — site public français',
    motifs: ['accessibilité', 'rgaa', 'wcag']
  },
  {
    cle: 'livrables-accessibilite',
    libelle: "Livrables légaux d'accessibilité",
    motifs: ['schéma pluriannuel', "plan d'action annuel", 'mécanisme de signalement',
      'voie de recours', "déclaration d'accessibilité"]
  },
  {
    cle: 'page-404',
    libelle: 'Page 404 par langue',
    motifs: ['404']
  },
  // TF-0874 — les deux candidats que la liste close n'avait pas, constatés par DEUX retours
  // humains successifs sur un même produit (lots 20260906b et 20260906c) : une énumération de
  // 58 éléments et 73 exigences toutes PASS n'avait proposé ni le partage du lien client depuis
  // l'administration, ni des comptes d'essai vides pour le commanditaire. Deux exigences ont dû
  // entrer en RUN DE VERSION (E-074, E-075) — c'est-à-dire après la MEP, au prix fort, alors que
  // la place de cet arbitrage est l'énumération. Profil identique à celui de la 404 (TF-0804) :
  // personne ne les conçoit, aucune revue ne les voit, et l'oubli reste indiscernable de la
  // décision tant que la liste ne les porte pas.
  {
    cle: 'lien-public-partageable',
    libelle: 'Lien public partageable (copie, QR)',
    motifs: ['lien public', 'lien partageable', 'lien de partage', 'partage du lien',
      'partager le lien', 'qr', 'code qr']
  },
  {
    cle: 'comptes-essai',
    libelle: "Comptes d'essai vides",
    motifs: ["compte d'essai", "comptes d'essai", 'compte de test', 'comptes de test',
      "compte d'évaluation", "comptes d'évaluation", 'bac à sable']
  },
  // TF-1908 — les trois candidats CONDITIONNELS que la liste close n'avait pas. L'étude
  // d'opportunité 20261019j (check-list avant mise en ligne) a comparé 24 éléments d'un site prêt
  // à lancer à l'existant de la Factory : 5 n'étaient couverts par rien, dont trois que le droit
  // ou le partage rendent dus et qu'aucun CDC ne cite. Profil de la 404 (TF-0804) : personne ne
  // les conçoit, aucune revue ne les voit. Chacun porte une condition d'applicabilité que S4
  // n'infère PAS (déclarée en `non_juge`) : un traceur non exempté de consentement, une donnée
  // personnelle collectée, une page publique. Un produit qui ne la remplit pas l'écarte en une
  // ligne, avec sa raison ; il ne l'oublie pas.
  {
    cle: 'traceurs-consentement',
    libelle: "Traceurs et consentement (mesure d'audience comprise)",
    motifs: ['traceur', 'consentement', 'cookie', "mesure d'audience", "analyse d'audience"]
  },
  {
    cle: 'politique-confidentialite',
    libelle: 'Politique de confidentialité',
    motifs: ['politique de confidentialité', 'confidentialité', 'vie privée', 'rgpd']
  },
  {
    cle: 'apercu-partage',
    libelle: 'Aperçu de partage',
    motifs: ['aperçu de partage', 'aperçu de lien', 'aperçu social', 'open graph',
      'carte de partage', 'image de partage']
  },
  // TF-2120 — les trois candidats que la liste close n'avait pas, constatés sur Produit-86 (lot
  // du 03/11/2026) : une page d'aide réduite aux codes de refus avait satisfait le candidat
  // « aide », et le produit n'offrait ni aide au niveau du champ, ni filtre et tri sur ses
  // listes, ni garde de saisie. Profil de la 404 (TF-0804) : personne ne les conçoit. Chacun porte
  // une condition d'applicabilité que S4 n'infère PAS (déclarée en `non_juge`) : un champ de
  // saisie non trivial, une liste de 8 éléments ou plus (le seuil de L4, `check_html.py` du skill
  // `digit-ai-page-html` de forge-agents : « filtre, tri et recherche obligatoires dès 8
  // lignes »), un formulaire de saisie. Un produit qui ne la remplit pas l'écarte en une ligne.
  {
    cle: 'aide-champ',
    libelle: 'Aide contextuelle de champ',
    motifs: ['aide de champ', 'aide contextuelle', 'aide par champ', 'aide à la saisie',
      'aide au champ', 'exemple de saisie', 'infobulle de champ', 'texte d[\'’]aide']
  },
  {
    cle: 'filtre-tri-listes',
    libelle: 'Filtre et tri des listes',
    motifs: ['filtre', 'filtrer', 'filtrage', 'tri', 'trier', 'tri des listes']
  },
  {
    cle: 'garde-saisie',
    libelle: 'Garde de saisie',
    motifs: ['garde de saisie', 'garde-saisie', 'validation de saisie', 'validation des saisies',
      'validation avant envoi', 'validation de formulaire', 'validation des champs',
      'contrôle de saisie', 'contrôle des saisies']
  }
]
for (const c of SURFACE_IMPLICITE) c.re = lexique(c.motifs)
const CLES_IMPLICITES = SURFACE_IMPLICITE.map(c => c.cle)
const EST_CLE = new Set(CLES_IMPLICITES)

// S5 — TF-1655 : la surface implicite d'un REGISTRE.
//
// Mesure du 12/10/2026 sur un produit réel : sur 219 exigences d'un hub qui tient le registre
// des projets d'une organisation, AUCUNE ne couvrait la lecture d'une même information pour tous
// les projets, la comparaison de projets, ni l'inventaire hiérarchique des ressources d'un projet
// avec leur architecture. Le commanditaire les a demandés après coup, et un run de version a dû
// ajouter 13 exigences (DELTA-0002). Profil identique à celui de la surface implicite SaaS : un
// registre se CONSULTE élément par élément dans l'entrant, et les usages qui traversent les
// éléments ne sont écrits par personne — l'oubli reste indiscernable de la décision.
//
// Même mécanique que S4 — chaque candidat est RETENU (présent à la surface) ou ÉCARTÉ dans
// `ecarts_surface_implicite`, avec ses propres clés —, deux différences assumées :
//   — la condition d'applicabilité est INFÉRÉE d'un lexique fermé sur les libellés des éléments
//     de type `objet` (un objet qui EST un registre, un inventaire, un catalogue…) ;
//   — la règle est NEUVE et opposable à tous les produits déjà cadrés : elle AVERTIT (SANS_OBJET,
//     exit inchangé), elle ne bloque pas — même idiome que C5 (TF-1564) et E11 (TF-1625).
// Ordre et libellés repris à l'identique de `enumere-la-surface/references/typologie-surface.md`,
// section « Les clés de la liste close d'un registre » ; la recette (branche TF-0854) confronte
// les deux tables dans les deux sens.
const MARQUEURS_REGISTRE = ['registre', 'inventaire', 'catalogue', 'portefeuille', 'répertoire',
  'annuaire', 'cartographie', 'parc']
const RE_REGISTRE = lexique(MARQUEURS_REGISTRE)
const SURFACE_REGISTRE = [
  {
    cle: 'vue-transverse',
    libelle: 'Vue transverse',
    motifs: ['vue transverse', 'inventaire transverse', 'lecture transverse', 'vue consolidée',
      "vue d'ensemble", 'tous les projets', 'tous les éléments', 'multi-projets']
  },
  {
    cle: 'comparaison',
    libelle: "Comparaison d'éléments",
    motifs: ['comparaison', 'comparer', 'compare', 'comparatif', 'côte à côte']
  },
  {
    cle: 'inventaire-hierarchique',
    libelle: 'Inventaire hiérarchique',
    motifs: ['inventaire hiérarchique', 'hiérarchie', 'hiérarchique', 'arborescence',
      'architecture']
  }
]
for (const c of SURFACE_REGISTRE) c.re = lexique(c.motifs)
const CLES_REGISTRE = SURFACE_REGISTRE.map(c => c.cle)
const EST_CLE_REGISTRE = new Set(CLES_REGISTRE)

// S8 — D-256 (b) du 30/11/2026 : l'accès des agents (serveur MCP) d'un produit à comptes.
//
// Fait (étude 20261130k du pilot, mesures du 30/11/2026) : sur 19 dépôts à code lisible, 4 à 5 portent
// des comptes d'utilisateurs, aucun n'offre d'accès aux agents, et nulle part n'est écrit qu'on l'a
// décidé ainsi. Le témoignage qui a ouvert l'étude décrit une intention de conception (« ils n'ont
// jamais plus d'accès que ce que l'utilisateur propriétaire peut faire »), jamais un contrôle : la
// preuve tient en UN témoignage. Une vingtième clé bloquante dans S4 aurait donc fait échouer, sur ce
// seul témoignage, des référentiels déjà scellés (S4 n'infère pas la condition « comptes », tout
// produit web aurait écrit au moins un écart). L'option O2 retient un candidat CONDITIONNEL, hors des
// dix-neuf clés de S4, jugé en AVERTISSEMENT — même idiome que S5, S6 et S7 : un candidat ni retenu ni
// écarté est NOMMÉ en SANS_OBJET, l'exit ne change pas. S4 ne voit pas cette clé : son régime et ses
// dix-neuf clés sont inchangés.
//
// Mêmes quatre conditions d'écart que S4 (`defautDeLEcart` : clé connue, motif d'au moins 20
// caractères, `decide_par` qui nomme une décision humaine référencée — `defautDuDecideur` —, date
// AAAA-MM-JJ), mêmes champs (`ecarts_surface_implicite`). La condition d'applicabilité est INFÉRÉE
// d'un lexique fermé, et dite : une surface web (les points d'entrée de S4) ET un élément de surface,
// de n'importe quel type, dont le libellé relève de MARQUEURS_COMPTES. Sans l'un ou l'autre, la règle
// rend un SANS_OBJET motivé qui nomme ce qui manque. « Des données propres à chaque compte », seconde
// moitié de la condition, n'est PAS inférée : un produit à comptes sans donnée propre écarte le
// candidat en une ligne. Règle de sortie : retiré de la liste s'il est écarté sur 3 produits à
// comptes ; revue le 15/04/2027, ou au premier produit à comptes qui passe l'énumération avec lui.
// Ordre et libellé repris de `enumere-la-surface/references/typologie-surface.md`, section « Les clés
// de la liste close de l'accès des agents » ; la recette (branche TF-0854) confronte les deux tables.
const MARQUEURS_COMPTES = ['compte', 'connexion', 'inscription', 'identifiant', 'espace client',
  'profil', 'authentification']
const RE_COMPTES = lexique(MARQUEURS_COMPTES)
const SURFACE_AGENTS = [
  {
    cle: 'acces-agents',
    libelle: 'Accès des agents (serveur MCP)',
    motifs: ['serveur mcp', 'mcp', 'model context protocol', 'accès des agents', 'accès agents',
      'accès agent', 'agents ia', 'agent ia']
  }
]
for (const c of SURFACE_AGENTS) c.re = lexique(c.motifs)
const CLES_AGENTS = SURFACE_AGENTS.map(c => c.cle)
const EST_CLE_AGENTS = new Set(CLES_AGENTS)

// TF-2119 — QUI décide d'un écart de surface implicite : une décision humaine RÉFÉRENCÉE. Les deux
// conditions du décideur (aucune session, aucun agent, aucun build ; identifiant D-N, entrée de
// ledger ou citation humaine datée) vivent dans `_contrat.mjs` (`defautDuDecideur`) depuis
// TF-2132, qui les étend à `ecarts_exigences_socle` (E10).

/**
 * Ce qui manque à un écart pour tenir. Chaîne vide = l'écart tient — contrat commun, puis les
 * deux conditions du décideur (TF-2119). `cles` : la liste close visée (S4 ou S5).
 */
const defautDeLEcart = (e, cles = CLES_IMPLICITES) =>
  defautDEcart(e, cles) || defautDuDecideur(e?.decide_par)

const cible = process.argv[2]
let seuil = SEUIL_DEFAUT
const iSeuil = process.argv.indexOf('--seuil')
if (iSeuil !== -1) {
  const v = Number(process.argv[iSeuil + 1])
  if (!Number.isFinite(v) || v < 0 || v > 100) erreur('--seuil attend un nombre entre 0 et 100')
  seuil = v
}

const ref = charger(cible)
if (!Array.isArray(ref.exigences)) erreur('champ `exigences` absent ou non tableau')
const surface = Array.isArray(ref.surface) ? ref.surface : null

const constats = []

if (surface === null || surface.length === 0) {
  // Un entrant peut n'avoir aucune surface énumérable (idée pure). Déclaré, jamais PASS par défaut.
  constats.push(constat('S1', SANS_OBJET, 'surface[]',
    'aucune surface énumérée — S1 et S2 sans objet. Vérifier que l\'entrant le justifie ' +
    '(une idée pure n\'a pas de surface ; un dépôt existant en a toujours une)'))
  constats.push(constat('S2', SANS_OBJET, 'surface[]', 'ratio non calculable sans surface'))
} else {
  const connus = new Set(surface.map(s => s?.id))
  const couverts = new Set()
  for (const e of ref.exigences) {
    for (const s of e?.surface ?? []) if (connus.has(s)) couverts.add(s)
  }

  // Ratio calculé avant S1 : le statut de chaque élément non couvert en dépend (RC-1).
  const ratio = (couverts.size / surface.length) * 100
  const arrondi = Math.round(ratio * 10) / 10
  const seuilAtteint = ratio >= seuil
  const nonCouverts = surface.filter(s => !couverts.has(s?.id)).map(s => s?.id)

  // S1 — chaque élément non couvert est nommé, un constat par élément. Bloquant (FAIL) sous
  // le seuil ; avertissement non bloquant (SANS_OBJET) au-dessus ou à l'égal — jamais fondu
  // dans le ratio, jamais silencieux.
  for (const [i, s] of surface.entries()) {
    const ou = s?.id ? `surface[${i}] (${s.id})` : `surface[${i}]`
    const libelle = s?.libelle ? ` — ${s.libelle}` : ''
    if (couverts.has(s?.id)) {
      constats.push(constat('S1', PASS, ou, `couvert${libelle}`))
    } else if (seuilAtteint) {
      constats.push(constat('S1', SANS_OBJET, ou,
        `élément de surface sans aucune exigence${libelle} — avertissement non bloquant : ` +
        `couverture globale ${arrondi} % ≥ seuil ${seuil} %`))
    } else {
      constats.push(constat('S1', FAIL, ou, `élément de surface sans aucune exigence${libelle}`))
    }
  }

  // S2 — le ratio, publié avec la liste, jamais à sa place.
  constats.push(seuilAtteint
    ? constat('S2', PASS, 'surface[]',
      `couverture ${arrondi} % (${couverts.size}/${surface.length}), seuil ${seuil} %` +
      (nonCouverts.length ? ` — non couverts (avertissement) : ${nonCouverts.join(', ')}` : ''))
    : constat('S2', FAIL, 'surface[]',
      `couverture ${arrondi} % (${couverts.size}/${surface.length}) sous le seuil ${seuil} % ` +
      `— non couverts : ${nonCouverts.join(', ')}`))
}

// S3 — toute exigence pointe une surface valide, ou déclare pourquoi elle n'en a pas.
const connus = new Set((surface ?? []).map(s => s?.id))
for (const [i, e] of ref.exigences.entries()) {
  const ou = e?.id ? `exigences[${i}] (${e.id})` : `exigences[${i}]`
  const liens = Array.isArray(e?.surface) ? e.surface : []
  const horsSurface = typeof e?.hors_surface === 'string' && e.hors_surface.trim() !== ''
  if (liens.length === 0) {
    constats.push(horsSurface
      ? constat('S3', PASS, ou, `hors surface, raison déclarée : ${e.hors_surface}`)
      : constat('S3', FAIL, ou,
        'aucun lien de surface et aucune raison `hors_surface` : le trou est silencieux'))
    continue
  }
  const inconnus = liens.filter(s => !connus.has(s))
  constats.push(inconnus.length === 0
    ? constat('S3', PASS, ou, `${liens.length} lien(s) de surface valide(s)`)
    : constat('S3', FAIL, ou, `éléments de surface inconnus : ${inconnus.join(', ')}`))
}

// S4 — la surface implicite, candidat par candidat.
{
  const tous = surface ?? []

  // 4.1 — les écarts déclarés, indexés par candidat. Un écart qui ne désigne aucun candidat de
  // la liste close ne protège rien : il est nommé pour lui-même, jamais silencieux.
  const brut = ref.ecarts_surface_implicite
  const ecarts = new Map()
  if (brut !== undefined && !Array.isArray(brut)) {
    constats.push(constat('S4', FAIL, 'ecarts_surface_implicite',
      'champ présent mais non tableau — attendu [{ element, motif, decide_par, date }]'))
  } else {
    for (const [i, e] of (brut ?? []).entries()) {
      const cle = typeof e?.element === 'string' ? e.element.trim() : ''
      // TF-1655 : un écart d'un candidat de registre est jugé par S5, jamais accusé ici.
      // D-256 (b) : de même, un écart `acces-agents` est jugé par S8, en avertissement.
      if (EST_CLE_REGISTRE.has(cle) || EST_CLE_AGENTS.has(cle)) continue
      const defaut = defautDeLEcart(e)
      if (!EST_CLE.has(cle)) {
        constats.push(constat('S4', FAIL, `ecarts_surface_implicite[${i}]`,
          `écart rattaché à aucun candidat de la surface implicite : ${defaut}`))
        continue
      }
      // Le premier écart valide d'un candidat gagne ; un doublon invalide ne l'annule pas.
      if (ecarts.get(cle)?.defaut !== '') ecarts.set(cle, { indice: i, ecart: e, defaut })
    }
  }

  // 4.2 — condition d'applicabilité : le bloc n'est dû que si le produit a une surface web
  // (typologie-surface.md, « dès que l'entrant vise une application web/SaaS à utilisateur
  // final » ; P-2 exclut lui-même l'application sans surface web).
  const pointsWeb = tous.filter(s =>
    s?.type === 'point-entree' && RE_WEB.test(`${s?.libelle ?? ''}`))

  if (pointsWeb.length === 0) {
    constats.push(constat('S4', PASS, 'surface[]',
      'aucun point d\'entrée web énuméré : la surface implicite (dont la 404 par langue) ' +
      'n\'est pas due — typologie-surface.md, « hors périmètre déclaré d\'un coup » ; P-2, ' +
      'exclusion « application sans surface web »'))
  } else {
    const contexte = `${pointsWeb.length} point(s) d'entrée web (${pointsWeb.map(s => s.id).join(', ')})`
    for (const c of SURFACE_IMPLICITE) {
      const lus = tous.filter(s => c.re.test(`${s?.libelle ?? ''}`))
      // TF-2120 : un élément qui ne dit que « codes d'erreur » ne tient pas lieu d'aide.
      const reduits = c.reduite
        ? lus.filter(s => c.reduite.test(`${s?.libelle ?? ''}`) && !c.facettes.test(`${s?.libelle ?? ''}`))
        : []
      const presents = lus.filter(s => !reduits.includes(s))
      const ecart = ecarts.get(c.cle)
      if (presents.length > 0) {
        constats.push(constat('S4', PASS, `surface[] (${presents.map(s => s.id).join(', ')})`,
          `« ${c.libelle} » figure à la surface énumérée — ${contexte}`))
      } else if (ecart && ecart.defaut === '') {
        constats.push(constat('S4', PASS, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
          `[ÉCARTÉ] « ${c.libelle} » — ${String(ecart.ecart.motif).trim()} ` +
          `(décidé par ${String(ecart.ecart.decide_par).trim()}, ` +
          `le ${String(ecart.ecart.date).trim()})`))
      } else if (ecart) {
        constats.push(constat('S4', FAIL, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
          `« ${c.libelle} » absent de la surface, et son écart ne tient pas : ${ecart.defaut}`))
      } else {
        const reduite = reduits.length > 0
          ? ` La seule aide énumérée (${reduits.map(s => s.id).join(', ')}) est réduite aux codes ` +
            "d'erreur : elle ne tient pas lieu d'aide utilisateur (page, encarts, aide par champ)."
          : ''
        constats.push(constat('S4', FAIL, `surface[] (${c.cle})`,
          `« ${c.libelle} » : candidat d'office de la surface implicite, absent de la surface ` +
          `énumérée et sans écart déclaré — ${contexte}.${reduite} À retenir (un élément de surface, ` +
          'puis une exigence qui le couvre), ou à écarter EXPLICITEMENT en section 3 de ' +
          '`SURFACE.md`, transcrite dans `ecarts_surface_implicite` ' +
          '{ element, motif, decide_par, date } — decide_par nomme l\'humain ET sa décision ' +
          'référencée (D-N, entrée de ledger, citation datée). La loi transverse n° 3 ne connaît pas ' +
          'l\'absence par omission.'))
      }
    }
  }
}

// S5 — la surface implicite d'un registre, candidat par candidat (TF-1655). Avertissement :
// un candidat ni retenu ni écarté est NOMMÉ en SANS_OBJET, l'exit ne change pas.
{
  const tous = surface ?? []
  const brut = Array.isArray(ref.ecarts_surface_implicite) ? ref.ecarts_surface_implicite : []
  const ecarts = new Map()
  for (const [i, e] of brut.entries()) {
    const cle = typeof e?.element === 'string' ? e.element.trim() : ''
    if (!EST_CLE_REGISTRE.has(cle)) continue
    const defaut = defautDeLEcart(e, CLES_REGISTRE)
    if (ecarts.get(cle)?.defaut !== '') ecarts.set(cle, { indice: i, ecart: e, defaut })
  }

  const registres = tous.filter(s => s?.type === 'objet' && RE_REGISTRE.test(`${s?.libelle ?? ''}`))
  if (registres.length === 0) {
    constats.push(constat('S5', PASS, 'surface[]',
      'aucun objet énuméré n\'est un registre, un inventaire ou un catalogue : la surface ' +
      'implicite d\'un registre (vue transverse, comparaison, inventaire hiérarchique) n\'est ' +
      'pas due — typologie-surface.md, « Surface implicite d\'un registre »'))
  } else {
    const contexte = `${registres.length} objet(s) registre (${registres.map(s => s.id).join(', ')})`
    for (const c of SURFACE_REGISTRE) {
      const presents = tous.filter(s => c.re.test(`${s?.libelle ?? ''}`))
      const ecart = ecarts.get(c.cle)
      if (presents.length > 0) {
        constats.push(constat('S5', PASS, `surface[] (${presents.map(s => s.id).join(', ')})`,
          `« ${c.libelle} » figure à la surface énumérée — ${contexte}`))
      } else if (ecart && ecart.defaut === '') {
        constats.push(constat('S5', PASS, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
          `[ÉCARTÉ] « ${c.libelle} » — ${String(ecart.ecart.motif).trim()} ` +
          `(décidé par ${String(ecart.ecart.decide_par).trim()}, ` +
          `le ${String(ecart.ecart.date).trim()})`))
      } else if (ecart) {
        constats.push(constat('S5', SANS_OBJET, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
          `avertissement non bloquant — « ${c.libelle} » absent de la surface, et son écart ne ` +
          `tient pas : ${ecart.defaut}`))
      } else {
        constats.push(constat('S5', SANS_OBJET, `surface[] (${c.cle})`,
          `avertissement non bloquant — « ${c.libelle} » : candidat d'office de la surface ` +
          `implicite d'un registre, absent de la surface énumérée et sans écart déclaré — ` +
          `${contexte}. À retenir (un élément de surface, puis une exigence qui le couvre), ou ` +
          'à écarter EXPLICITEMENT en section 3 de `SURFACE.md`, transcrite dans ' +
          '`ecarts_surface_implicite` { element, motif, decide_par, date }'))
      }
    }
  }
}

// S6 — la clé `parcours` du référentiel, parcours par parcours (TF-2253). forge-tests exige un e2e
// par case parcours x rôle (`parcours:<parcours>@<rôle>`, TF-2207) déclarée par la clé racine
// `parcours` d'EXIGENCES.json : « une entrée est un nom, ou { nom, roles } », `id` en alias
// (personas.parcours_declares de forge-tests, convention de cette forge-là). Sans la clé, ce pan
// n'exige rien de plus qu'avant, et l'oubli est invisible. Chaque élément de surface de type
// `parcours` doit donc y figurer, avec les rôles de la surface qui l'exécutent.
//   aucun élément `parcours`                          -> PASS motivé, la clé n'est pas due
//   éléments `parcours`, clé absente                  -> SANS_OBJET nommant chaque parcours
//                                                        (règle neuve, référentiels déjà scellés)
//   clé présente, entrée juste                        -> PASS, un constat par parcours
//   clé présente, fausse (non tableau, parcours sans entrée, `roles` absent alors que la surface
//   énumère des rôles, rôle hors surface, entrée orpheline, rôle de la surface absent des clés
//   racine `roles` et `personas` — sans persona, forge-tests rend NA) -> FAIL, l'élément NOMMÉ
// Les noms se comparent comme le fait forge-tests (`_cle` : sans accent, minuscules, tirets).
{
  const tous = surface ?? []
  const cleDe = (t) => String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const parcoursSurface = tous.filter(s => s?.type === 'parcours')
  const rolesSurface = tous.filter(s => s?.type === 'role')
  const rolesConnus = new Set(rolesSurface.map(s => cleDe(s?.libelle)))
  const brut = ref.parcours

  if (parcoursSurface.length === 0) {
    constats.push(constat('S6', PASS, 'surface[]',
      'aucun élément de surface de type `parcours` : la clé `parcours` (un e2e par rôle, ' +
      'forge-tests TF-2207) n\'est pas due'))
  } else if (brut === undefined) {
    for (const p of parcoursSurface) {
      constats.push(constat('S6', SANS_OBJET, `surface[] (${p.id})`,
        `avertissement non bloquant — « ${p.libelle} » : parcours énuméré sans la clé racine ` +
        '`parcours` d\'EXIGENCES.json, donc sans case parcours x rôle : forge-tests n\'exigera ' +
        'aucun e2e par rôle pour lui. À écrire : { "id": "' + p.id + '", "nom": "' + p.libelle +
        '", "roles": [libellés des rôles de la surface qui l\'exécutent] }, et la clé racine ' +
        '`roles` (libellés des rôles de la surface), sans laquelle le pan est sans objet'))
    }
  } else if (!Array.isArray(brut)) {
    constats.push(constat('S6', FAIL, 'parcours',
      'champ présent mais non tableau — attendu [{ id, nom, roles }] ou des noms de parcours'))
  } else {
    const entrees = brut.map((e, i) => {
      const nom = typeof e === 'string' ? e : (typeof e?.nom === 'string' ? e.nom : '')
      return { i, e, nom, cle: cleDe(nom), objet: e !== null && typeof e === 'object' && !Array.isArray(e) }
    })
    const cles = new Set(parcoursSurface.map(p => cleDe(p.libelle)))
    for (const x of entrees) {
      if (x.cle === '' || !cles.has(x.cle)) {
        constats.push(constat('S6', FAIL, `parcours[${x.i}]`,
          x.cle === ''
            ? 'entrée sans nom : attendu un nom de parcours, ou { nom, roles }'
            : `« ${x.nom} » : entrée qui ne désigne aucun élément de surface de type \`parcours\` ` +
              '— forge-tests exigerait des e2e pour un parcours que la surface ne porte pas'))
      }
    }
    // Sans persona déclaré, le pan `parcours-personas` de forge-tests est SANS OBJET (mesuré le
    // 06/11/2026 : verdict NA, aucune case parcours x rôle) : la clé `parcours` ne sert que si les
    // rôles sont déclarés aux clés racine `roles` ou `personas`, nom d'une chaîne ou d'un objet.
    const declares = new Set([...(Array.isArray(ref.roles) ? ref.roles : []),
      ...(Array.isArray(ref.personas) ? ref.personas : [])]
      .flatMap(r => typeof r === 'string' ? [r] : ['nom', 'libelle', 'role', 'persona', 'name', 'id'].map(c => r?.[c]))
      .map(cleDe).filter(Boolean))
    const sansPersona = rolesSurface.filter(s => !declares.has(cleDe(s.libelle)))
    if (sansPersona.length > 0) {
      constats.push(constat('S6', FAIL, 'roles',
        `rôle(s) de la surface absent(s) des clés racine \`roles\` et \`personas\` : ` +
        `${sansPersona.map(s => s.libelle).join(', ')} — sans persona déclaré, forge-tests ne ` +
        'forme aucune case parcours x rôle (pan sans objet). À écrire : `roles` : les libellés ' +
        'des rôles de la surface'))
    }
    for (const p of parcoursSurface) {
      const cle = cleDe(p.libelle)
      const x = entrees.find(y => y.cle === cle)
      const ou = x ? `parcours[${x.i}] (${p.id})` : `surface[] (${p.id})`
      if (!x) {
        constats.push(constat('S6', FAIL, ou,
          `« ${p.libelle} » : parcours énuméré sans entrée dans la clé \`parcours\` — aucun e2e par ` +
          'rôle ne sera exigé pour lui. À ajouter : { "id": "' + p.id + '", "nom": "' + p.libelle +
          '", "roles": [...] }'))
        continue
      }
      const roles = x.objet && Array.isArray(x.e.roles) ? x.e.roles : null
      const defauts = []
      if (x.objet && x.e.id !== undefined && x.e.id !== p.id) {
        defauts.push(`\`id\` ${JSON.stringify(x.e.id)} diffère de celui de la surface (${p.id})`)
      }
      if (rolesSurface.length > 0) {
        if (roles === null || roles.length === 0) {
          defauts.push('`roles` absent ou vide alors que la surface énumère des rôles (' +
            rolesSurface.map(s => s.libelle).join(', ') + ') : sans lui, forge-tests ne sait pas ' +
            'quelles cases parcours x rôle exiger')
        } else {
          const inconnus = roles.filter(r => !rolesConnus.has(cleDe(r)))
          if (inconnus.length > 0) {
            defauts.push(`rôle(s) absent(s) de la surface : ${inconnus.join(', ')}`)
          }
        }
      }
      constats.push(defauts.length === 0
        ? constat('S6', PASS, ou, `« ${p.libelle} » déclaré dans la clé \`parcours\`` +
          (roles && roles.length > 0 ? ` pour ${roles.join(', ')}` : ''))
        : constat('S6', FAIL, ou, `« ${p.libelle} » : ${defauts.join(' ; ')}`))
    }
  }
}

// S7 — les fonctions de base de l'outil de référence, fonction par fonction (TF-2854).
//
// Fait (lot de Produit-82 du 25/11/2026, RT-48) : la décision D-29 (a) visait des personnes qui se
// passent d'un abonnement aux outils de conversation du marché. La dérivation a produit 14
// exigences sans la liste des conversations passées, fonction de base de ces outils, et le porteur
// l'a relevée 12 jours plus tard. Profil de la 404 (TF-0804) : personne ne conçoit ce qu'un outil
// connu fait déjà, parce que l'entrant le tient pour acquis. L'énumération de la surface part de
// ce que l'entrant DIT ; elle ne voit jamais ce que l'outil à remplacer offre sans qu'on le dise.
//
// Le référentiel porte donc, quand l'entrant nomme un outil de référence ou un usage à remplacer,
// la clé racine `outils_de_reference` : un tableau `{ nom, source, fonctions }`, chaque fonction de
// base de l'outil rendue
//   — `retenue` : `{ fonction, statut, surface: [S-nn…] }`, chaque élément cité existe à la surface
//     et une exigence au moins le couvre (une retenue sans exigence est un voeu) ;
//   — `ecartee` : `{ fonction, statut, motif, decide_par, date }`, au même format qu'un écart de
//     surface implicite : motif d'au moins 20 caractères, décision humaine RÉFÉRENCÉE (TF-2119).
//
// Même mécanique que S5 et S6, parce que la règle est neuve et opposable à des référentiels déjà
// scellés :
//   clé absente, aucun besoin ne parle de remplacer un outil -> PASS motivé, la clé n'est pas due
//   clé absente, un besoin ou l'entrant le dit              -> SANS_OBJET (avertissement non
//                                                              bloquant) qui nomme où
//   clé présente, juste                                     -> un PASS par fonction
//   clé présente, fausse                                    -> FAIL qui nomme l'outil ou la fonction
// La condition d'applicabilité est INFÉRÉE d'un lexique fermé (déclaré en `non_juge`) : l'oracle ne
// sait pas ce que fait un outil, il vérifie qu'une liste a été écrite et que chaque ligne est
// tranchée. Un entrant qui parle de « remplacer » autre chose qu'un outil du marché solde
// l'avertissement par `outils_de_reference: []` accompagné de `outils_de_reference_constat`.
{
  const FONCTIONS_MINIMUM = 3 // un inventaire, pas une mention : trois fonctions au moins par outil
  const MARQUEURS_REMPLACEMENT = ['remplac(?:er|e|ement|ant)', 'se pass(?:er|e|ent) (?:de|du|des|d[\'’])',
    'abonnements? (?:à|au|aux)', 'sans abonnement', 'alternatives? (?:à|au|aux)',
    'équivalents? (?:de|du|des|d[\'’])', 'à la place (?:de|du|des|d[\'’])', 'outils? de référence',
    'outils? du marché', 'outils? existants?', 'solutions? du marché']
  const RE_REMPLACEMENT = lexique(MARQUEURS_REMPLACEMENT)
  const texte = (v) => (typeof v === 'string' ? v.trim() : '')
  const cleDe = (t) => texte(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()

  const brut = ref.outils_de_reference
  const tous = surface ?? []
  const connus = new Set(tous.map(s => s?.id))
  const couvertPar = new Map() // élément de surface -> identifiants des exigences qui le couvrent
  for (const e of ref.exigences) {
    for (const s of Array.isArray(e?.surface) ? e.surface : []) {
      couvertPar.set(s, [...(couvertPar.get(s) ?? []), e?.id ?? '(sans id)'])
    }
  }

  if (brut === undefined) {
    const lieux = []
    const cherche = (ou, t) => { const m = RE_REMPLACEMENT.exec(texte(t)); if (m) lieux.push(`${ou} (« ${m[0]} »)`) }
    for (const [i, b] of (Array.isArray(ref.besoins) ? ref.besoins : []).entries()) {
      cherche(`besoins[${i}]${b?.id ? ` (${b.id})` : ''}`, b?.enonce)
      cherche(`besoins[${i}].source`, b?.source)
    }
    cherche('entrant.libelle', ref.entrant?.libelle)
    constats.push(lieux.length === 0
      ? constat('S7', PASS, 'besoins[]',
        'aucun besoin ni l\'entrant ne nomme un outil de référence ni un usage à remplacer : la clé ' +
        '`outils_de_reference` (fonctions de base de l\'outil) n\'est pas due — typologie-surface.md, ' +
        '« Les fonctions de base d\'un outil de référence »')
      : constat('S7', SANS_OBJET, lieux.join(' ; '),
        'avertissement non bloquant — l\'entrant semble nommer un outil de référence ou un usage à ' +
        'remplacer, et le référentiel n\'a pas la clé racine `outils_de_reference`. À écrire : ' +
        '{ nom, source, fonctions: [{ fonction, statut: "retenue", surface: [S-nn] } ou { fonction, ' +
        'statut: "ecartee", motif, decide_par, date }] } — chaque fonction de base de l\'outil retenue ' +
        '(un élément de surface couvert par une exigence) ou écartée par une décision humaine ' +
        'référencée. Si l\'entrant ne nomme aucun outil du marché : `outils_de_reference: []` et ' +
        '`outils_de_reference_constat` (ce qui a été relu)'))
  } else if (!Array.isArray(brut)) {
    constats.push(constat('S7', FAIL, 'outils_de_reference',
      'champ présent mais non tableau — attendu [{ nom, source, fonctions }]'))
  } else if (brut.length === 0) {
    const constatLu = texte(ref.outils_de_reference_constat)
    constats.push(constatLu.length >= MOTIF_MINIMUM
      ? constat('S7', PASS, 'outils_de_reference',
        `aucun outil de référence déclaré, constat écrit : ${constatLu}`)
      : constat('S7', FAIL, 'outils_de_reference',
        'tableau vide sans `outils_de_reference_constat` d\'au moins ' + MOTIF_MINIMUM + ' caractères : ' +
        'un tableau vide qui ne dit pas ce qui a été relu est un oubli indiscernable de la décision'))
  } else {
    for (const [i, o] of brut.entries()) {
      const ouOutil = `outils_de_reference[${i}]`
      if (!o || typeof o !== 'object' || Array.isArray(o)) {
        constats.push(constat('S7', FAIL, ouOutil, 'entrée non objet — attendu { nom, source, fonctions }'))
        continue
      }
      const nom = texte(o.nom)
      const defautsOutil = []
      if (nom === '') defautsOutil.push('`nom` absent ou vide')
      if (texte(o.source) === '') defautsOutil.push('`source` absente ou vide (où l\'entrant nomme l\'outil)')
      if (!Array.isArray(o.fonctions)) defautsOutil.push('`fonctions` absent ou non tableau')
      else if (o.fonctions.length < FONCTIONS_MINIMUM) {
        defautsOutil.push(`inventaire de ${o.fonctions.length} fonction(s), minimum ${FONCTIONS_MINIMUM} : ` +
          'une mention n\'est pas un inventaire des fonctions de base')
      }
      if (defautsOutil.length > 0) {
        constats.push(constat('S7', FAIL, ouOutil, `« ${nom || '(sans nom)'} » : ${defautsOutil.join(' ; ')}`))
      }
      if (!Array.isArray(o.fonctions)) continue

      const vues = new Map() // clé normalisée de la fonction -> { indice, libelle }
      for (const [j, f] of o.fonctions.entries()) {
        const ou = `${ouOutil}.fonctions[${j}]`
        const libelle = texte(f?.fonction)
        if (libelle === '') {
          constats.push(constat('S7', FAIL, ou, 'entrée sans `fonction` : attendu le nom de la fonction de base de l\'outil'))
          continue
        }
        const cle = cleDe(libelle)
        if (vues.has(cle)) {
          const premiere = vues.get(cle)
          constats.push(constat('S7', FAIL, ou,
            `« ${premiere.libelle} » est écrite deux fois (fonctions[${premiere.indice}] et fonctions[${j}]) : ` +
            'une fonction se tranche une fois, retenue ou écartée'))
          continue
        }
        vues.set(cle, { indice: j, libelle })
        const statut = cleDe(f.statut)
        if (statut === 'retenue') {
          const liens = Array.isArray(f.surface) ? f.surface.map(texte).filter(Boolean) : []
          const inconnus = liens.filter(s => !connus.has(s))
          const sansExigence = liens.filter(s => connus.has(s) && !couvertPar.has(s))
          if (liens.length === 0) {
            constats.push(constat('S7', FAIL, ou,
              `« ${libelle} » retenue sans \`surface\` : une fonction retenue cite l'élément de surface qui la porte`))
          } else if (inconnus.length > 0) {
            constats.push(constat('S7', FAIL, ou,
              `« ${libelle} » retenue, éléments de surface inconnus : ${inconnus.join(', ')}`))
          } else if (sansExigence.length > 0) {
            constats.push(constat('S7', FAIL, ou,
              `« ${libelle} » retenue, mais aucune exigence ne couvre ${sansExigence.join(', ')} : ` +
              'retenir une fonction, c\'est la couvrir par une exigence'))
          } else {
            constats.push(constat('S7', PASS, ou,
              `« ${libelle} » retenue — ${liens.map(s => `${s} (${couvertPar.get(s).join(', ')})`).join(', ')}`))
          }
        } else if (statut === 'ecartee') {
          const defaut = defautDEcart({ element: libelle, motif: f.motif, decide_par: f.decide_par, date: f.date }, [libelle]) ||
            defautDuDecideur(f.decide_par, 'l\'écart d\'une fonction de l\'outil de référence')
          constats.push(defaut === ''
            ? constat('S7', PASS, ou,
              `[ÉCARTÉE] « ${libelle} » — ${texte(f.motif)} (décidé par ${texte(f.decide_par)}, le ${texte(f.date)})`)
            : constat('S7', FAIL, ou, `« ${libelle} » écartée, et son écart ne tient pas : ${defaut}`))
        } else {
          constats.push(constat('S7', FAIL, ou,
            `« ${libelle} » : \`statut\` ${texte(f.statut) === '' ? 'absent' : `« ${texte(f.statut)} » inconnu`} — ` +
            'attendu `retenue` ou `ecartee`, jamais une fonction laissée sans réponse'))
        }
      }
    }
  }
}

// S8 — l'accès des agents (serveur MCP), en avertissement (D-256 (b) du 30/11/2026). Voir la table
// SURFACE_AGENTS plus haut pour le fait et le régime.
//   pas de surface web, ou aucun indice de comptes          -> SANS_OBJET motivé, qui nomme ce qui manque
//   comptes + candidat présent à la surface                 -> PASS
//   comptes + candidat absent + écart qui tient             -> PASS, message préfixé « [ÉCARTÉ] »
//   comptes + candidat absent + écart qui ne tient pas      -> SANS_OBJET, avertissement qui dit ce qui manque
//   comptes + candidat absent + aucun écart                 -> SANS_OBJET, avertissement qui nomme la clé
// Le seul statut non-PASS/FAIL du contrat sert les deux cas ; ils se distinguent par le début du
// message (« sans objet — » ou « avertissement non bloquant — »). Aucune de ces branches ne rend FAIL.
{
  const tous = surface ?? []
  const c = SURFACE_AGENTS[0]
  const brut = Array.isArray(ref.ecarts_surface_implicite) ? ref.ecarts_surface_implicite : []
  let ecart = null
  for (const [i, e] of brut.entries()) {
    const cle = typeof e?.element === 'string' ? e.element.trim() : ''
    if (!EST_CLE_AGENTS.has(cle)) continue
    const defaut = defautDeLEcart(e, CLES_AGENTS)
    // Le premier écart valide gagne ; un doublon invalide ne l'annule pas (même idiome que S4 et S5).
    if (ecart?.defaut !== '') ecart = { indice: i, ecart: e, defaut }
  }

  const pointsWeb = tous.filter(s => s?.type === 'point-entree' && RE_WEB.test(`${s?.libelle ?? ''}`))
  const indices = tous.filter(s => RE_COMPTES.test(`${s?.libelle ?? ''}`))
  const manques = []
  if (pointsWeb.length === 0) manques.push('aucun point d\'entrée web énuméré')
  if (indices.length === 0) {
    manques.push('aucun indice de comptes (aucun élément de surface dont le libellé dise : ' +
      `${MARQUEURS_COMPTES.join(', ')})`)
  }

  if (manques.length > 0) {
    constats.push(constat('S8', SANS_OBJET, 'surface[]',
      `sans objet — ${manques.join(' ; ')} : l'accès des agents (serveur MCP) n'est proposé que ` +
      'pour un produit à surface web ET à comptes utilisateurs — typologie-surface.md, « Accès des ' +
      'agents (serveur MCP) » ; D-256 (b) du 30/11/2026'))
  } else {
    const contexte = `${pointsWeb.length} point(s) d'entrée web (${pointsWeb.map(s => s.id).join(', ')}) ` +
      `et ${indices.length} indice(s) de comptes (${indices.map(s => s.id).join(', ')})`
    const presents = tous.filter(s => c.re.test(`${s?.libelle ?? ''}`))
    if (presents.length > 0) {
      constats.push(constat('S8', PASS, `surface[] (${presents.map(s => s.id).join(', ')})`,
        `« ${c.libelle} » figure à la surface énumérée — ${contexte}`))
    } else if (ecart && ecart.defaut === '') {
      constats.push(constat('S8', PASS, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
        `[ÉCARTÉ] « ${c.libelle} » — ${String(ecart.ecart.motif).trim()} ` +
        `(décidé par ${String(ecart.ecart.decide_par).trim()}, le ${String(ecart.ecart.date).trim()})`))
    } else if (ecart) {
      constats.push(constat('S8', SANS_OBJET, `ecarts_surface_implicite[${ecart.indice}] (${c.cle})`,
        `avertissement non bloquant — « ${c.libelle} » absent de la surface, et son écart ne tient ` +
        `pas : ${ecart.defaut}`))
    } else {
      constats.push(constat('S8', SANS_OBJET, `surface[] (${c.cle})`,
        `avertissement non bloquant — « ${c.libelle} » : candidat conditionnel de la surface ` +
        'implicite d\'un produit à comptes, absent de la surface énumérée et sans écart déclaré — ' +
        `${contexte}. À retenir (un élément de surface, puis une exigence qui le couvre avec les ` +
        'cinq critères de `typologie-surface.md`), ou à écarter EXPLICITEMENT en section 3 de ' +
        '`SURFACE.md`, transcrit dans `ecarts_surface_implicite` ' +
        `{ element: "${c.cle}", motif, decide_par, date } — decide_par nomme l'humain ET sa décision ` +
        'référencée (D-N, entrée de ledger, citation datée). Raisons d\'écart attendues : données ' +
        'publiques, utilisateur unique, document autoportant, aucun outil sûr à exposer'))
    }
  }
}

emettre({
  oracle: 'oracle-surface',
  version: VERSION,
  cible,
  constats,
  non_juge: [
    'La complétude de l\'inventaire de surface lui-même. On ne peut pas prouver mécaniquement ' +
      'qu\'un inventaire tiré d\'un entrant textuel n\'a rien oublié. Le ratio mesure la ' +
      'couverture de ce qui a été énuméré, jamais de ce qui existe.',
    'Le caractère web du produit, que S4 INFÈRE d\'un lexique fermé sur les libellés de type ' +
      '`point-entree` : une surface web énumérée sans aucun de ces mots reste invisible pour ' +
      'S4, et un point d\'entrée non web qui les emploie réveille le bloc pour rien. Le second ' +
      'cas se solde par des écarts déclarés, jamais par un refus sans issue.',
    'La PRÉSENCE d\'un candidat de la surface implicite, elle aussi inférée d\'un lexique fermé ' +
      'sur les libellés : un élément nommé « Compte rendu » satisfait le candidat « Compte ' +
      'utilisateur » sans qu\'aucun compte n\'existe. L\'inférence est volontairement ' +
      'permissive — elle peut taire un candidat, jamais en inventer un.',
    'La PERTINENCE du motif d\'un écart. S4 exige qu\'il soit écrit, daté et signé ; il ne juge ' +
      'ni sa véracité ni sa suffisance — un écart est opposable parce qu\'écrit, pas parce ' +
      'que vrai.',
    'L\'EXISTENCE et l\'AUTHENTICITÉ de la décision humaine qu\'un écart référence (TF-2119). S4 ' +
      'juge la FORME de `decide_par` : aucune désignation d\'une session, d\'un agent ou d\'un ' +
      'build (lexique fermé : une machine nommée autrement, un agent déguisé en prénom, passe), ' +
      'et une référence de forme valide — D-N, « ledger » suivi d\'un numéro, citation entre ' +
      'guillemets avec une date. Un D-N inventé, une entrée de ledger qui n\'existe pas, une ' +
      'citation que l\'humain n\'a jamais écrite passent ; seule une relecture contre le ' +
      'registre des décisions du pilot les attrape. Un écart qui nomme l\'humain ET une machine ' +
      '(« décidé par le porteur, appliqué par la session ») est refusé : le nom de la machine ' +
      'sort de `decide_par`.',
    'La condition d\'applicabilité des trois candidats de TF-2120 : « un champ de saisie non ' +
      'trivial » (aide contextuelle de champ), « une liste de 8 éléments ou plus » (filtre et ' +
      'tri des listes — le seuil de L4, `check_html.py` du skill `digit-ai-page-html`), « un ' +
      'formulaire de saisie » (garde de saisie). S4 ne les infère pas : un produit qui ne la ' +
      'remplit pas écarte le candidat en une ligne, avec sa raison. Le critère vérifiable de ' +
      'chacun vit dans l\'exigence qui retient le candidat (`typologie-surface.md`), jamais dans ' +
      'ce juge. De même, la REDUCTION d\'une aide aux codes d\'erreur est inférée du libellé ' +
      '(lexique fermé sur « codes d\'erreur », « codes de refus »…, levée par une autre facette ' +
      'nommée : page, encart, champ, guide, FAQ) : une page d\'aide à l\'intitulé neutre qui ne ' +
      'contiendrait que ces codes reste invisible.',
    'Les conditions d\'applicabilité qu\'un candidat porte au-delà de la surface web — ' +
      '« site public français » pour l\'accessibilité RGAA et ses livrables légaux, ' +
      '« produit multi-tenant » pour le lien public partageable et les comptes d\'essai ' +
      '(TF-0874). S4 ne les infère pas : le candidat est retenu ou écarté avec son motif, ' +
      'comme les autres — un produit mono-tenant écarte les deux en deux lignes, et c\'est ' +
      'moins cher que de rendre l\'omission indiscernable de la décision. De même (TF-1908) ' +
      'pour « le produit pose un traceur non exempté de consentement » (traceurs et ' +
      'consentement), « le produit collecte une donnée personnelle » (politique de ' +
      'confidentialité) et « le produit a une page publique » (aperçu de partage) : un produit ' +
      'qui ne remplit pas la condition écarte le candidat en une ligne avec sa raison. La base ' +
      'légale de la politique de confidentialité n\'a pas été relue à Légifrance par l\'étude ' +
      'qui fonde ces candidats ; seul le consentement est sourcé (CNIL, 12/12/2024).',
    'Le contenu de la 404 elle-même — gabarit, statut HTTP conservé, `noindex`, préfixe de ' +
      'langue : les cinq critères de P-2 se vérifient sur la page servie (MEP, contrôle M-9 ; ' +
      'contrôle exécutable chez forge-tests), jamais sur un référentiel d\'exigences.',
    'Les RÔLES qui exécutent chaque parcours (S6, TF-2253) : S6 vérifie que la clé `parcours` ' +
      'existe, que chaque parcours de la surface y figure et que ses rôles sont des rôles de la ' +
      'surface. Que ces rôles soient les bons relève de l\'entrant et du commanditaire. Une clé ' +
      'ABSENTE avertit sans bloquer (règle neuve, opposable à des référentiels déjà scellés). ' +
      'Le format est celui de forge-tests, lu chez lui et non importé : un changement de sa ' +
      'convention n\'est pas vu ici.',
    'La nature de REGISTRE du produit (S5, TF-1655), inférée d\'un lexique fermé sur les ' +
      'libellés de type `objet` (registre, inventaire, catalogue, portefeuille, répertoire, ' +
      'annuaire, cartographie, parc) : un registre nommé autrement reste invisible pour S5, et ' +
      'un objet qui emploie ces mots sans être un registre réveille le bloc pour rien — ce ' +
      'second cas se solde par trois écarts déclarés. S5 avertit sans bloquer : règle neuve, ' +
      'opposable à des référentiels déjà scellés.',
    'La COMPLÉTUDE de l\'inventaire des fonctions de base d\'un outil de référence (S7, TF-2854) : ' +
      'l\'oracle ignore ce que fait l\'outil nommé, il juge qu\'une liste d\'au moins trois ' +
      'fonctions a été écrite et que chacune est tranchée. Qu\'elle soit exhaustive relève de ' +
      'l\'observation datée de l\'outil (ENTRANT.md section 7) et du commanditaire. Le plancher de ' +
      'trois fonctions est un seuil de forme, pas une mesure de complétude.',
    'Le fait que l\'entrant NOMME un outil de référence ou un usage à remplacer (S7), inféré d\'un ' +
      'lexique fermé sur les besoins et le libellé de l\'entrant (remplacer, se passer de, ' +
      'alternative à, équivalent de, outil du marché…) : un entrant qui le dit autrement reste ' +
      'invisible, et un besoin qui emploie ces mots pour autre chose réveille l\'avertissement pour ' +
      'rien, soldé par `outils_de_reference: []` et son constat. L\'EXISTENCE de la décision humaine ' +
      'qu\'une fonction écartée référence, et la vérité d\'un constat de tableau vide, ne sont pas ' +
      'jugées : seule la forme l\'est. Une fonction retenue l\'est par sa couverture en exigence, ' +
      'jamais par sa présence effective dans le produit livré (forge-tests et la MEP).',
    'La SÛRETÉ RÉELLE du serveur d\'accès des agents et ses CINQ CRITÈRES d\'acceptation (S8, D-256 (b)) : ' +
      'jeton propre au serveur à audience vérifiée, droits identiques à ceux de l\'interface avec une fuite ' +
      'entre comptes de 0, lecture seule par défaut, approbation humaine avant toute action destructrice, ' +
      'journal par appel et révocation par l\'utilisateur. S8 juge qu\'une décision est écrite (candidat ' +
      'retenu à la surface, ou écarté par un écart qui tient), jamais qu\'un serveur sûr existe : ces critères ' +
      'se mesurent sur un serveur construit (option O4 de l\'étude 20261130k, non jouée), jamais sur un ' +
      'référentiel. Un écart ou une retenue ne dit rien de la sûreté.',
    'La condition d\'applicabilité de S8, que S8 INFÈRE à moitié : une surface web et un indice de comptes, ' +
      'lus sur les libellés des éléments de surface par un lexique fermé (compte, connexion, inscription, ' +
      'identifiant, espace client, profil, authentification). Un produit à comptes nommés autrement reste ' +
      'invisible, et un libellé qui emploie ces mots sans comptes (« Compte rendu ») réveille l\'avertissement ' +
      'pour rien, soldé par un écart. « Des données propres à chaque compte » n\'est pas inféré. La PRÉSENCE ' +
      'du candidat se lit aussi d\'un lexique fermé (serveur MCP, accès des agents, agents IA…). S8 avertit ' +
      'sans bloquer : le témoignage qui la fonde est unique et des référentiels scellés ne doivent pas échouer ' +
      'sur elle ; elle ne change jamais le verdict global.'
  ]
})
