// oracle-exigences — testabilité de l'énoncé d'exigence.
// Usage : node oracle-exigences.mjs <EXIGENCES.json>
// CDC §7.1 — règles E1 à E6. E7-E9 : étude P-10 d'organization (EARS · ISO/IEC/IEEE 29148 ·
// INCOSE GtWR v4), TF-0015 — 3 contrôles proposés à l'état d'étude, ici rendus exécutables.
// E13-E14 : demandes du porteur en tâches testables, exceptions décidées (D-263 (a), D-264 (a), 03/12/2026).

import {
  charger, constat, emettre, erreur, PASS, FAIL, SANS_OBJET, PALIERS, NATURES, AVANT, APRES, lexique,
  defautDEcart, defautDuDecideur, defautDeSansObjet
} from './_contrat.mjs'

const VERSION = '1.8.0'

// --- Checklist versionnée ---------------------------------------------------

const CHAMPS_OBLIGATOIRES = [
  'id', 'besoin', 'enonce', 'critere', 'palier', 'statut_epistemique', 'cotation'
]

// E3 — un critère chiffré porte une valeur ET son unité, ou un comparateur numérique.
const UNITES = '%|ms|s|min|h|j|jours?|semaines?|mois|Ko|Mo|Go|px|caract[eè]res?|' +
  '[eé]l[eé]ments?|lignes?|items?|€|fois|tentatives?|niveaux?|utilisateurs?|' +
  'requ[eê]tes?|champs?|clics?|[eé]crans?'
// TF-0799 — frontière de FIN Unicode (`APRES`) : avec `\b`, une unité qui n'est pas un
// caractère de mot ne fermait jamais le motif — « le coût est de 10 € » et « le taux atteint
// 80 % » étaient jugés NON chiffrés, donc E3 FAIL sur un critère parfaitement chiffré.
const CHIFFRE = new RegExp(
  `(^|[^\\w])(?:[<>≤≥=]\\s*)?\\d+(?:[.,]\\d+)?\\s*(?:${UNITES})${APRES}`, 'iu')
const COMPARATEUR = /[<>≤≥]\s*\d/

// E3 — un critère binaire porte un prédicat observable. Liste fermée, versionnée.
const PREDICATS_BINAIRES = [
  'est affiché', "n'est pas affiché", 'est présent', 'est absent', 'est visible',
  'est invisible', 'est créé', 'est supprimé', 'est enregistré', 'est rejeté',
  'est refusé', 'est accepté', 'est bloqué', 'est autorisé', 'est interdit',
  'est journalisé', 'est notifié', 'est envoyé', 'est reçu', 'est vrai', 'est faux',
  'retourne', 'renvoie', 'apparaît', 'disparaît', 'existe', "n'existe pas",
  'échoue', 'aboutit', 'est identique', 'est différent'
]

// R-C5 — les prédicats « est … » / « n'est pas … » acceptent aussi leurs formes accordées
// (féminin, pluriel : « est présente », « sont présentes », « ne sont pas créés »). La liste
// fermée ci-dessus ne change pas : chaque variante est DÉRIVÉE de son entrée, aucune n'est
// ajoutée à la main. Les prédicats verbaux (retourne, existe, échoue…) n'ont pas d'accord de
// genre et restent matchés tels quels — élargir à leur conjugaison plurielle sortirait du
// périmètre de ce correctif.
const ACCORD_IRREGULIER = { faux: ['fausse', 'fausses'] }

function formesAccordees (mot) {
  if (ACCORD_IRREGULIER[mot]) return [...ACCORD_IRREGULIER[mot], mot]
  const feminin = mot.endsWith('e') ? mot : mot + 'e'
  return [...new Set([feminin, mot + 's', feminin + 's'])]
}

function variantesPredicat (predicat) {
  let prefixeSingulier, prefixePluriel
  if (predicat.startsWith("n'est pas ")) {
    prefixeSingulier = "n'est pas "
    prefixePluriel = 'ne sont pas '
  } else if (predicat.startsWith('est ')) {
    prefixeSingulier = 'est '
    prefixePluriel = 'sont '
  } else {
    return [predicat] // prédicat verbal : forme unique, pas d'accord dérivé
  }
  const base = predicat.slice(prefixeSingulier.length)
  const variantes = new Set([predicat])
  for (const forme of formesAccordees(base)) {
    variantes.add(`${prefixeSingulier}${forme}`)
    variantes.add(`${prefixePluriel}${forme}`)
  }
  return [...variantes]
}

const PREDICATS_BINAIRES_ACCORDES = PREDICATS_BINAIRES.flatMap(variantesPredicat)

// E4 — liste noire. Un critère subjectif n'est pas un critère.
const LISTE_NOIRE = [
  'optimal', 'optimale', 'optimaux', 'optimales',
  'exhaustif', 'exhaustive', 'exhaustifs', 'exhaustives',
  'robuste', 'robustes', 'de qualité',
  'complet', 'complète', 'complets', 'complètes',
  'performant', 'performante', 'performants', 'performantes',
  'intuitif', 'intuitive', 'intuitifs', 'intuitives',
  'moderne', 'modernes', 'fluide', 'fluides',
  'ergonomique', 'ergonomiques', 'simple', 'simples',
  'rapide', 'rapides', 'convivial', 'conviviale', 'conviviaux', 'conviviales'
]
// TF-0799 — bornes Unicode : avec `\b`, « de qualité » (bord accentué) n'était JAMAIS trouvé.
const RE_NOIRE = new RegExp(`${AVANT}(${LISTE_NOIRE.join('|')})${APRES}`, 'giu')

// E6 — marqueurs d'énumération explicite. L'atomicité sémantique est `non_juge`.
const MARQUEURS_MULTIPLES = [';', ' puis ', ' ainsi que ', ' et/ou ', ' et également ', ' ou bien ']

// E7 — grammaire EARS transposée en français (étude P-10, §4). Toute exigence commençant par
// un mot-clé de condition doit porter sa partie principale complète après la virgule : une
// condition sans suite (« orpheline ») ne se vérifie pas. Les exigences sans mot-clé restent
// dans la forme « ubiquitaire » (sujet, prédicat, complément) — recevable telle quelle.
const MOTS_CONDITION = ['tant que', 'quand', 'lorsque', 'si']
// TF-0799 — borne Unicode : avec `\b`, un énoncé commençant par « Siège… » était lu comme une
// conditionnelle « si » (le `è` faisait frontière) et E7 y voyait une condition orpheline.
const RE_CONDITION = new RegExp(`^(${MOTS_CONDITION.join('|')})${APRES}`, 'iu')

function raisonOrpheline (enonce) {
  const virgule = enonce.indexOf(',')
  if (virgule === -1) return 'aucune virgule : la partie principale ne se distingue pas de la condition'
  const reste = enonce.slice(virgule + 1).trim()
  if (reste === '') return 'virgule suivie de rien : condition orpheline'
  const mots = reste.split(/\s+/).filter(Boolean)
  if (mots.length < 2) return `partie principale trop courte (${mots.length} mot) pour porter sujet et prédicat`
  return null
}

// E8 — absolus/superlatifs (INCOSE R26) et pronoms personnels/indéfinis (INCOSE R24), étude
// P-10 §3.3 M3/M4. Distincte d'E4 : E4 attrape le ressenti subjectif, E8 attrape l'absence de
// sujet vérifiable (pronom sans antécédent mécanique) ou une portée non bornée (« toujours »,
// « tous », « 100 % »).
const LISTE_ABSOLUS = ['toujours', 'jamais', 'tous', 'toutes', 'systématiquement']
const RE_ABSOLUS = new RegExp(`${AVANT}(${LISTE_ABSOLUS.join('|')})${APRES}`, 'giu')
const RE_POURCENT_TOTAL = new RegExp(`${AVANT}100\\s?%`, 'gu')
const LISTE_PRONOMS = [
  'il', 'elle', 'ils', 'elles', 'cela', 'ça', 'on', 'lui', 'eux',
  'celui-ci', 'celle-ci', 'celui-là', 'celle-là'
]
// TF-0799 — les DEUX sens du défaut de frontière, sur cette seule garde : avec `\b`, « elle »
// était lu dans « réelle » (refus d'un critère juste) et « ça » comme « celle-là », dont un bord
// est accentué, n'étaient jamais atteints (garde muette là où elle devait parler).
const RE_PRONOMS = new RegExp(`${AVANT}(${LISTE_PRONOMS.join('|')})${APRES}`, 'giu')
// TF-2283 — un littéral CITÉ n'est pas du français : l'attendu Cloudflare `always_use_https = on`
// portait « on » comme valeur d'API, et E8 le refusait comme pronom indéfini. Un passage entre
// accents graves ou entre guillemets (droits ", typographiques “ ” ou français « ») est retiré du
// texte AVANT la lecture d'E8. Le pronom NU (« on vérifie que… ») reste refusé. Les apostrophes
// droites ne délimitent rien : elles sont l'élision du français (« l'utilisateur »).
// TF-2291 — l'exemption se BORNE aux littéraux : un passage entre guillemets ne l'est que s'il tient
// en MAX_MOTS_LITTERAL mots au plus et ne porte aucun pronom en position de sujet. Une phrase entière
// mise entre guillemets (« Elle est affichée », « Tous les champs sont vérifiés à la saisie ») reste
// lue par E8. Un pronom n'est pas sujet quand il est la valeur d'une affectation (`= on`, `: on`) ou
// le seul mot du passage (`"on"`) : c'est la valeur d'API de TF-2283.
// TF-2569 — la même borne vaut pour les accents graves : ils étaient exemptés sans borne, et une
// phrase entière entre accents graves (`Elle est affichée à la saisie`) échappait à E8. Seul le
// littéral COURT (identifiant, chemin, valeur d'API) est exempté, quelle que soit la forme citée.
const RE_LITTERAL_CITE = /`([^`\n]+)`|"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»/gu
const MAX_MOTS_LITTERAL = 4

function estLitteral (passage) {
  const mots = passage.trim().split(/\s+/).filter(Boolean)
  if (mots.length > MAX_MOTS_LITTERAL) return false
  if (mots.length === 1) return true
  return [...passage.matchAll(RE_PRONOMS)]
    .every(m => /[=:]$/.test(passage.slice(0, m.index).trimEnd()))
}

function retirerLitterauxCites (texte) {
  return texte.replace(RE_LITTERAL_CITE, (cite, g1, g2, g3, g4) => {
    const passage = g1 ?? g2 ?? g3 ?? g4
    return estLitteral(passage) ? ' ' : cite
  })
}

// E9 — caractéristiques d'ensemble (ISO/IEC/IEEE 29148 : *complete*, *consistent*), étude P-10
// §3.3 M2. Contrôle mécanique, pas sémantique : deux exigences du même besoin, partageant un
// élément de surface, dont les critères ne diffèrent que par un couple de prédicats antonymes
// de la liste fermée E3 sur un reste identique, sont réputées contradictoires. Le second volet
// (couverture d'ensemble) est une alarme grossière sur le jeu complet — le contrôle de
// référence, plus précis et paramétrable, reste `oracle-surface` S1/S2 ; le seuil ici reprend
// le raisonnement RC-1 (avertissement au-dessus d'un seuil large, jamais silencieux).
const PAIRES_ANTONYMES = [
  ['est autorisé', 'est interdit'],
  ['est autorisé', 'est bloqué'],
  ['est accepté', 'est refusé'],
  ['est accepté', 'est rejeté'],
  ['est présent', 'est absent'],
  ['est visible', 'est invisible'],
  ['est créé', 'est supprimé'],
  ['est vrai', 'est faux'],
  ['est identique', 'est différent'],
  ['aboutit', 'échoue'],
  ['existe', "n'existe pas"],
  ['est affiché', "n'est pas affiché"]
]
const SEUIL_E9 = 80

function normaliserReste (texte, predicat) {
  const echappe = predicat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const sansPredicat = texte.replace(new RegExp(echappe, 'i'), ' ')
  return sansPredicat.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

// E10 — les exigences socle candidates : chacune est RETENUE ou ÉCARTÉE explicitement.
//
// `redige-les-exigences/references/schema-referentiel.md`, section « Exigences socle
// candidates », propose d'office QUATRE exigences (trois à l'origine, la quatrième depuis
// TF-2611) à la rédaction de tout référentiel, parce que chacune porte une loi transverse constatée en production plutôt qu'une préférence : données
// de démonstration invisibles hors de leur environnement (frontières d'environnement
// explicites), données volatiles éditables/datées/sourcées (une donnée périssable est une
// donnée, pas du code), effet observable de tout élément interactif (une affordance est câblée
// ou n'existe pas).
//
// TF-0814 : jusqu'au 05/09/2026, ces trois candidates avaient exactement le trou que la surface
// implicite avait avant TF-0811. La règle « retenue ou écartée explicitement » était écrite,
// mais l'écart ne vivait qu'en prose, section 7 d'`EXIGENCES.md` (« Ce que le référentiel ne dit
// pas »), qu'AUCUN oracle de la forge ne prend en entrée : sur onze oracles, zéro ne lit le
// Markdown, et les huit qui jugent `EXIGENCES.json` n'avaient aucun champ à lire. Une candidate
// oubliée et une candidate écartée en connaissance de cause produisaient le même référentiel,
// ce que la loi transverse n° 3 (« l'oubli n'existe pas ») interdit. Le champ racine
// `ecarts_exigences_socle` comble ce trou, et E10 juge :
//
//   candidate portée par au moins une exigence          -> PASS
//   candidate absente + écart déclaré valide            -> PASS, message préfixé « [ÉCARTÉ] »
//   candidate absente + aucun écart, ou écart qui ne tient pas -> FAIL, la candidate NOMMÉE
//
// Il n'y a pas de quatrième état : contrairement à S4, aucune condition d'applicabilité n'est
// INFÉRÉE. Un produit sans donnée de production, sans référentiel périssable ou sans élément
// interactif écarte la ligne correspondante « d'un coup », avec cette seule raison — la doctrine
// le prévoit explicitement, et un écart écrit reste moins cher qu'une omission indiscernable.
//
// TF-2789 : l'écart d'une candidate dont l'OBJET n'existe pas dans le produit (aucun compte, aucune
// donnée de démonstration) n'est pas un arbitrage, donc pas une décision humaine : il se pose avec
// `sans_objet: { commande, constat }`, la mesure rejouable qui prouve l'absence, et E10 le tient
// sans `decide_par` humain. Le FAIL ci-dessus (écart absent, ou décideur machine sans mesure) ne
// bouge pas : sans `sans_objet`, l'objet est présumé exister et l'écart reste une décision humaine.
//
// Le champ est FACULTATIF à la lecture : absent = aucun écart déclaré. Un référentiel scellé
// avant ce champ n'est donc jamais accusé d'un défaut de FORMAT — il est jugé sur la seule
// présence de ses candidates, exactement comme il l'aurait été. Aucune migration n'est due.
//
// TF-0854 : cette table est la transcription exécutable de la liste close en prose, et cette
// correspondance est désormais VÉRIFIÉE par la recette — dans les deux sens, ordre compris.
// Jusqu'au 06/09/2026 elle n'était qu'AFFIRMÉE en commentaire : l'oracle prouvait que la règle
// est écrite, jamais qu'elle a été décidée.
const EXIGENCES_SOCLE = [
  {
    cle: 'donnees-demonstration',
    libelle: 'Données de démonstration invisibles en production',
    motifs: ['démonstration', 'démo', 'demo', 'données factices', 'données fictives',
      "jeu d'essai"]
  },
  {
    cle: 'donnees-volatiles',
    libelle: 'Données volatiles éditables, datées, sourcées',
    motifs: ['données volatiles', 'donnée volatile', 'données périssables',
      'donnée périssable', 'date de mise à jour', 'mise_a_jour_le', 'référentiel éditable',
      'catalogue', 'tarif', 'barème', 'taux de']
  },
  {
    cle: 'effet-observable',
    libelle: 'Effet observable de tout élément interactif',
    motifs: ['effet observable', 'effet visible', 'élément interactif', 'éléments interactifs',
      'retour visuel', "changement d'état visible", 'message de confirmation', 'affordance']
  },
  // TF-2611 : le 12/11/2026 un porteur a refusé l'architecture d'accès d'un produit, trois portes
  // humaines par environnement et deux systèmes de comptes issus de deux exigences, sans qu'aucune
  // exigence socle candidate demande une identité unique. Quatrième candidate, même mécanique.
  {
    cle: 'identite-unique',
    libelle: 'Une seule porte humaine par environnement, une identité par personne, les fonctions portées par des affectations',
    motifs: ['identité unique', 'identité par personne', 'une seule identité',
      'une seule porte', 'porte humaine', 'affectation de rôle', 'affectations de rôle',
      "affectation d'un rôle", 'compte unique par personne']
  }
]
for (const c of EXIGENCES_SOCLE) c.re = lexique(c.motifs)
const CLES_SOCLE = EXIGENCES_SOCLE.map(c => c.cle)

// --- Exécution --------------------------------------------------------------

const cible = process.argv[2]
const ref = charger(cible)
const exigences = ref.exigences
if (!Array.isArray(exigences)) erreur('champ `exigences` absent ou non tableau')

const constats = []
const vus = new Map()
const retires = new Set(ref.identifiants_retires ?? [])

for (const [i, e] of exigences.entries()) {
  const ou = e?.id ? `exigences[${i}] (${e.id})` : `exigences[${i}]`

  // E1 — les champs obligatoires sont présents et non vides.
  const manquants = CHAMPS_OBLIGATOIRES.filter(c => {
    const v = e?.[c]
    return v === undefined || v === null || (typeof v === 'string' && v.trim() === '')
  })
  // `surface` est obligatoire, sauf déclaration explicite de hors-surface.
  const aSurface = Array.isArray(e?.surface) && e.surface.length > 0
  const aHorsSurface = typeof e?.hors_surface === 'string' && e.hors_surface.trim() !== ''
  if (!aSurface && !aHorsSurface) manquants.push('surface|hors_surface')
  constats.push(manquants.length === 0
    ? constat('E1', PASS, ou, 'les 8 champs obligatoires sont renseignés')
    : constat('E1', FAIL, ou, `champs manquants ou vides : ${manquants.join(', ')}`))

  // E2 — identifiant unique, jamais réaffecté.
  if (!e?.id) {
    constats.push(constat('E2', FAIL, ou, 'identifiant absent : unicité invérifiable'))
  } else if (vus.has(e.id)) {
    constats.push(constat('E2', FAIL, ou, `identifiant déjà porté par ${vus.get(e.id)}`))
  } else if (retires.has(e.id)) {
    constats.push(constat('E2', FAIL, ou,
      `identifiant ${e.id} listé dans identifiants_retires : un identifiant mort ne revient pas`))
  } else {
    vus.set(e.id, ou)
    constats.push(constat('E2', PASS, ou, 'identifiant unique et non réaffecté'))
  }

  const critere = typeof e?.critere === 'string' ? e.critere : ''
  const enonce = typeof e?.enonce === 'string' ? e.enonce : ''

  // E3 — le critère est chiffré ou binaire.
  const chiffre = CHIFFRE.test(critere) || COMPARATEUR.test(critere)
  const binaire = PREDICATS_BINAIRES_ACCORDES.some(p => critere.toLowerCase().includes(p))
  constats.push(chiffre || binaire
    ? constat('E3', PASS, ou, chiffre ? 'critère chiffré avec unité' : 'critère binaire observable')
    : constat('E3', FAIL, ou,
      'critère ni chiffré (valeur + unité) ni binaire (prédicat observable de la liste fermée)'))

  // E4 — aucun terme de la liste noire, dans l'énoncé comme dans le critère.
  const trouves = [...`${enonce} ${critere}`.matchAll(RE_NOIRE)].map(m => m[0].toLowerCase())
  constats.push(trouves.length === 0
    ? constat('E4', PASS, ou, 'aucun terme subjectif')
    : constat('E4', FAIL, ou, `termes subjectifs : ${[...new Set(trouves)].join(', ')}`))

  // E5 — palier dans l'ensemble fermé.
  constats.push(PALIERS.includes(e?.palier)
    ? constat('E5', PASS, ou, `palier ${e.palier}`)
    : constat('E5', FAIL, ou, `palier invalide : ${JSON.stringify(e?.palier)} — attendu ${PALIERS.join(' | ')}`))

  // E6 — un énoncé, un comportement.
  const multiples = MARQUEURS_MULTIPLES.filter(m => enonce.toLowerCase().includes(m))
  constats.push(multiples.length === 0
    ? constat('E6', PASS, ou, 'aucun marqueur d\'énumération')
    : constat('E6', FAIL, ou,
      `énoncé non atomique — marqueurs : ${multiples.map(m => JSON.stringify(m)).join(', ')}`))

  // E7 — forme conditionnelle EARS (Tant que / Quand / Lorsque / Si) : partie principale non orpheline.
  if (RE_CONDITION.test(enonce.trim())) {
    const raison = raisonOrpheline(enonce.trim())
    constats.push(raison === null
      ? constat('E7', PASS, ou, 'forme conditionnelle reconnue, partie principale présente')
      : constat('E7', FAIL, ou, `condition orpheline — ${raison}`))
  } else {
    constats.push(constat('E7', PASS, ou, 'forme ubiquitaire (pas de condition en tête)'))
  }

  // E8 — absolus/superlatifs et pronoms personnels/indéfinis, énoncé et critère.
  const texteE8 = retirerLitterauxCites(`${enonce} ${critere}`)
  const trouvesE8 = [...new Set([
    ...[...texteE8.matchAll(RE_ABSOLUS)].map(m => m[0].toLowerCase()),
    ...[...texteE8.matchAll(RE_POURCENT_TOTAL)].map(m => m[0].trim()),
    ...[...texteE8.matchAll(RE_PRONOMS)].map(m => m[0].toLowerCase())
  ])]
  constats.push(trouvesE8.length === 0
    ? constat('E8', PASS, ou, 'aucun absolu ni pronom indéfini')
    : constat('E8', FAIL, ou, `absolus/pronoms non vérifiables : ${trouvesE8.join(', ')}`))

  // Contrôle de forme du statut épistémique (support de T4, non redondant : ici la nature seule).
  const nature = e?.statut_epistemique?.nature
  if (nature !== undefined && !NATURES.includes(nature)) {
    constats.push(constat('E1', FAIL, ou,
      `statut_epistemique.nature invalide : ${JSON.stringify(nature)} — attendu ${NATURES.join(' | ')}`))
  }
}

// --- E9 : caractéristiques d'ensemble ---------------------------------------

// Volet 1 — aucun couple d'exigences contradictoires sur le même besoin/surface.
const contradictionsVues = new Set()
for (let i = 0; i < exigences.length; i++) {
  const a = exigences[i]
  const critereA = typeof a?.critere === 'string' ? a.critere : ''
  for (let j = i + 1; j < exigences.length; j++) {
    const b = exigences[j]
    if (!a?.besoin || a.besoin !== b?.besoin) continue
    const surfA = new Set(a?.surface ?? [])
    const surfB = new Set(b?.surface ?? [])
    if (![...surfA].some(s => surfB.has(s))) continue
    const critereB = typeof b?.critere === 'string' ? b.critere : ''
    for (const [pA, pB] of PAIRES_ANTONYMES) {
      const aPorteA = critereA.toLowerCase().includes(pA)
      const aPorteB = critereA.toLowerCase().includes(pB)
      const bPorteA = critereB.toLowerCase().includes(pA)
      const bPorteB = critereB.toLowerCase().includes(pB)
      if (!((aPorteA && bPorteB) || (aPorteB && bPorteA))) continue
      const predA = aPorteA ? pA : pB
      const predB = bPorteA ? pA : pB
      if (normaliserReste(critereA, predA) !== normaliserReste(critereB, predB)) continue
      const cle = [a?.id, b?.id].sort().join('|')
      if (contradictionsVues.has(cle)) continue
      contradictionsVues.add(cle)
      constats.push(constat('E9', FAIL,
        `exigences[${i}] (${a?.id}) vs exigences[${j}] (${b?.id})`,
        `critères contradictoires sur le même besoin/surface : « ${predA} » vs « ${predB} »`))
    }
  }
}
if (contradictionsVues.size === 0) {
  constats.push(constat('E9', PASS, 'exigences[]',
    'aucun couple contradictoire détecté sur les paires antonymes surveillées'))
}

// Volet 2 — chaque élément du périmètre porte au moins une exigence (alarme d'ensemble,
// seuil large — le contrôle nominatif précis reste oracle-surface S1/S2).
const surfaceRefE9 = Array.isArray(ref.surface) ? ref.surface : []
if (surfaceRefE9.length === 0) {
  constats.push(constat('E9', PASS, 'surface[]', 'aucune surface énumérée : rien à borner'))
} else {
  const connusE9 = new Set(surfaceRefE9.map(s => s?.id))
  const couvertsE9 = new Set()
  for (const e of exigences) for (const s of e?.surface ?? []) if (connusE9.has(s)) couvertsE9.add(s)
  const ratioE9 = (couvertsE9.size / surfaceRefE9.length) * 100
  const arrondiE9 = Math.round(ratioE9 * 10) / 10
  const nonCouvertsE9 = surfaceRefE9.filter(s => !couvertsE9.has(s?.id)).map(s => s?.id)
  constats.push(ratioE9 >= SEUIL_E9
    ? constat('E9', PASS, 'surface[]',
      `ensemble jugé complet : ${arrondiE9} % ≥ ${SEUIL_E9} %` +
      (nonCouvertsE9.length ? ` (non couverts, cf. oracle-surface : ${nonCouvertsE9.join(', ')})` : ''))
    : constat('E9', FAIL, 'surface[]',
      `ensemble incomplet : ${arrondiE9} % < ${SEUIL_E9} % — non couverts : ${nonCouvertsE9.join(', ')}`))
}

// --- E10 : les exigences socle candidates, retenues ou écartées -------------

{
  // 10.1 — les écarts déclarés, indexés par candidate. Un écart qui ne désigne aucune des trois
  // ne protège rien : il est nommé pour lui-même, jamais silencieux.
  const brut = ref.ecarts_exigences_socle
  const ecarts = new Map()
  if (brut !== undefined && !Array.isArray(brut)) {
    constats.push(constat('E10', FAIL, 'ecarts_exigences_socle',
      'champ présent mais non tableau — attendu [{ element, motif, decide_par, date }]'))
  } else {
    for (const [i, e] of (brut ?? []).entries()) {
      const cle = typeof e?.element === 'string' ? e.element.trim() : ''
      // TF-2132 : le décideur d'un écart au socle est une décision humaine RÉFÉRENCÉE, comme pour
      // la surface implicite (TF-2119) : le contrat commun seul acceptait « la session de build ».
      // TF-2789 : un écart « sans objet » (`sans_objet: { commande, constat }`) remplace la décision
      // humaine par une MESURE : l'objet n'existe pas, il n'y a rien à arbitrer. Sans cette clé,
      // rien ne change : l'objet est présumé exister, l'écart reste une décision humaine référencée.
      const sansObjet = e?.sans_objet !== undefined
      const defaut = defautDEcart(e, CLES_SOCLE) || (sansObjet
        ? defautDeSansObjet(e.sans_objet)
        : defautDuDecideur(e?.decide_par, 'un écart d\'exigence socle'))
      if (!CLES_SOCLE.includes(cle)) {
        constats.push(constat('E10', FAIL, `ecarts_exigences_socle[${i}]`,
          `écart rattaché à aucune exigence socle candidate : ${defaut}`))
        continue
      }
      // Le premier écart valide d'une candidate gagne ; un doublon invalide ne l'annule pas.
      if (ecarts.get(cle)?.defaut !== '') ecarts.set(cle, { indice: i, ecart: e, defaut })
    }
  }

  // 10.2 — la candidate est-elle portée par une exigence ? Inférence lexicale sur l'énoncé et
  // le critère, volontairement permissive : elle peut taire une candidate, jamais en inventer.
  for (const c of EXIGENCES_SOCLE) {
    const porteuses = exigences.filter(e =>
      c.re.test(`${e?.enonce ?? ''} ${e?.critere ?? ''}`))
    const ecart = ecarts.get(c.cle)
    if (porteuses.length > 0) {
      constats.push(constat('E10', PASS, `exigences[] (${porteuses.map(e => e?.id).join(', ')})`,
        `« ${c.libelle} » est portée par le référentiel`))
    } else if (ecart && ecart.defaut === '') {
      const mesure = ecart.ecart.sans_objet
      constats.push(constat('E10', PASS, `ecarts_exigences_socle[${ecart.indice}] (${c.cle})`,
        `[ÉCARTÉ] « ${c.libelle} » — ${String(ecart.ecart.motif).trim()} ` +
        (mesure !== undefined
          ? `(sans objet, mesuré par « ${String(mesure.commande).trim()} » : ` +
            `${String(mesure.constat).trim()} ; consigné par ${String(ecart.ecart.decide_par).trim()}, `
          : `(décidé par ${String(ecart.ecart.decide_par).trim()}, `) +
        `le ${String(ecart.ecart.date).trim()})`))
    } else if (ecart) {
      constats.push(constat('E10', FAIL, `ecarts_exigences_socle[${ecart.indice}] (${c.cle})`,
        `« ${c.libelle} » n'est portée par aucune exigence, et son écart ne tient pas : ` +
        ecart.defaut))
    } else {
      constats.push(constat('E10', FAIL, `exigences[] (${c.cle})`,
        `« ${c.libelle} » : exigence socle candidate, portée par aucune exigence du référentiel ` +
        'et sans écart déclaré. À retenir (une exigence normale, avec son critère et son lien ' +
        'de surface), ou à écarter EXPLICITEMENT en section 7 d\'`EXIGENCES.md`, transcrite ' +
        'dans `ecarts_exigences_socle` { element, motif, decide_par, date } — `decide_par` nomme ' +
        'l\'humain ET sa décision référencée (identifiant D-N, entrée de ledger, ou citation ' +
        'humaine datée), jamais une session, un agent ou un build. Quand une mesure prouve que ' +
        'l\'objet n\'existe pas dans le produit (aucun compte, aucune donnée de démonstration…), ' +
        'aucune décision humaine n\'est due : l\'écart porte `sans_objet` { commande, constat } — ' +
        'la commande rejouable et ce qu\'elle a rendu (TF-2789). La loi transverse ' +
        'n° 3 ne connaît pas l\'absence par omission.'))
    }
  }
}

// --- E11 : la tête d'un énoncé ne se répète pas d'une ligne à l'autre ------

// TF-1625 (retour humain du 07/10/2026 sur Produit-79 : « La répétition sur "Le gestionnaire doit"
// doit être reformulée ») — neuf besoins répétaient le même sujet, et le même motif touchait 54
// exigences : le schéma ne disait rien de la forme d'un besoin, aucun contrôle ne voyait la
// colonne. E11 compare le DÉBUT (trois premiers mots) des énoncés d'une même colonne, besoins puis
// exigences : une tête portée par au moins QUATRE énoncés et au moins 40 % de la colonne est
// signalée. AVERTISSEMENT non bloquant (SANS_OBJET), règle neuve opposable à tous les produits :
// jamais un FAIL. Forme prescrite pour un besoin : un infinitif, sans sujet répété
// (`redige-les-exigences/references/schema-referentiel.md`, « Forme d'un besoin »).
const E11_MOTS = 3
const E11_MIN = 4
const E11_PART = 0.4
function teteRepetee (enonces) {
  const textes = enonces.filter(t => typeof t === 'string' && t.trim() !== '')
  if (textes.length < E11_MIN) return null
  const compte = new Map()
  for (const t of textes) {
    const mots = t.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean)
    if (mots.length < E11_MOTS) continue
    const tete = mots.slice(0, E11_MOTS).join(' ')
    compte.set(tete, (compte.get(tete) ?? 0) + 1)
  }
  const [tete, n] = [...compte.entries()].sort((a, b) => b[1] - a[1])[0] ?? [null, 0]
  return n >= E11_MIN && n / textes.length >= E11_PART
    ? { tete, n, total: textes.length, part: Math.round((n / textes.length) * 100) }
    : null
}
for (const [colonne, lignes] of [
  ['besoins[].enonce', Array.isArray(ref.besoins) ? ref.besoins.map(b => b?.enonce) : []],
  ['exigences[].enonce', exigences.map(e => e?.enonce)]
]) {
  const r = teteRepetee(lignes)
  constats.push(r
    ? constat('E11', SANS_OBJET, colonne,
      `avertissement non bloquant : la tête « ${r.tete} … » ouvre ${r.n} énoncés sur ${r.total} (${r.part} %) — ` +
      'reformuler (un besoin à l\'infinitif, sans sujet répété ; une exigence qui varie son ouverture)')
    : constat('E11', PASS, colonne, 'aucune tête d\'énoncé répétée au-delà du seuil'))
}

// --- E12 : un critère de réglage porte sur l'EFFET du réglage, pas sur son enregistrement ----

// TF-2770 (retour Produit-12 du 22/11/2026, RS-41). E-041 (« enregistré et affiché »), E-042
// (« journalisé ») et E-008 (« créé à partir du template ») étaient tenus par un code dont la
// configuration d'IA n'était jamais transmise au fournisseur, et l'oracle rendait 951/951 (chiffre du retour, non recompté) :
// le critère mesurait que le réglage est ÉCRIT, il aurait dû mesurer ce que le réglage CHANGE.
// Un critère de réglage qui ne dit que « enregistré », « journalisé », « stocké » ou « créé à partir
// de » sans nommer aucun effet est tenu par un produit dont le réglage ne sert à rien.
//
// Contrôle lexical, pas sémantique, et volontairement étroit : il ne lit que les exigences dont
// l'énoncé ou le critère nomme un réglage (RE_REGLAGE), ne retient qu'un prédicat d'ENREGISTREMENT
// (RE_ENREGISTREMENT : « affiché » seul n'en est pas un, l'affichage d'une valeur est déjà un effet
// sur l'écran), et se tait dès que le critère nomme un effet (RE_EFFET : transmis, appliqué, pris en
// compte, la requête, la réponse, le comportement, identique…). AVERTISSEMENT non bloquant
// (SANS_OBJET, exit inchangé), jamais FAIL : même idiome que E11 et C5, règle neuve opposable à tous
// les produits, et la liste d'effets ci-dessous n'est pas exhaustive — un effet cité n'est pas un
// effet tenu, et un effet nommé autrement que par ces mots déclenche l'avertissement à tort.
const RE_REGLAGE = lexique(['réglage', 'paramètre', 'paramétrage', 'paramétré', 'paramétrée',
  'configuration', 'configuré', 'configurée', 'configure', 'configurer', 'préférence', 'template',
  'option'])
const RE_ENREGISTREMENT = lexique(['enregistré', 'enregistrée', 'journalisé', 'journalisée',
  'stocké', 'stockée', 'sauvegardé', 'sauvegardée', 'mémorisé', 'mémorisée', 'consigné',
  'consignée', 'créé à partir', 'créée à partir'])
const RE_EFFET = lexique(['transmis', 'transmise', 'transmet', 'transmettent', 'envoyé à',
  'envoyée à', 'envoyé au', 'envoyée au', 'appliqué', 'appliquée', 'applique', 'appliquent',
  'pris en compte', 'prise en compte', 'respecté', 'respectée', 'utilisé par', 'utilisée par',
  'utilisé pour', 'utilisée pour', 'effet', 'comportement', 'modifie', 'modifient', 'change',
  'changent', 'la requête', 'la réponse', "l'appel", 'hérite', 'hérité', 'héritée', 'reprend',
  'reprennent', 'identique', 'les mêmes', 'le même'])
{
  let reglages = 0
  let avertis = 0
  for (const [i, e] of exigences.entries()) {
    const ou = e?.id ? `exigences[${i}] (${e.id})` : `exigences[${i}]`
    const enonce = typeof e?.enonce === 'string' ? e.enonce : ''
    const critere = typeof e?.critere === 'string' ? e.critere : ''
    if (!RE_REGLAGE.test(`${enonce} ${critere}`)) continue
    reglages++
    const enregistre = critere.match(RE_ENREGISTREMENT)
    if (!enregistre || RE_EFFET.test(critere)) continue
    avertis++
    constats.push(constat('E12', SANS_OBJET, ou,
      `avertissement non bloquant : le critère d'un réglage mesure son enregistrement (« ${enregistre[0].toLowerCase()} ») ` +
      'et ne nomme aucun effet — un produit qui n\'applique jamais le réglage le tient. Nommer ce que ' +
      'le réglage change, observable hors du réglage lui-même (la requête envoyée au fournisseur porte ' +
      'la valeur choisie, la sortie diffère, le comportement change)'))
  }
  if (avertis === 0) {
    constats.push(constat('E12', PASS, 'exigences[]', reglages === 0
      ? 'aucune exigence ne nomme un réglage'
      : `${reglages} exigence(s) de réglage jugée(s), aucun critère limité à l'enregistrement`))
  }
}

// --- E13 et E14 : une demande du porteur devient une tâche testable, et rien ne la réduit en silence ----

// Retours RT-119 et RT-120 de Produit-82 (lot du 02/12/2026), tranchés par le porteur le 03/12/2026 :
// D-263 (a) et D-264 (a). Fait : 56 écrans dits jugés, 3 défauts trouvés le lendemain par le porteur ;
// les tests suivaient les identifiants d'exigence, jamais la tâche décrite par le porteur. Et une
// demande « le consommé en euros » (27/11) est devenue une exigence qui gardait des tokens pour les
// clés anciennes, sans que le porteur l'ait demandé : il a dû redemander le 02/12.
//
// La clé racine `demandes_porteur` trace chaque remontée du porteur :
//   { id, date, citation, tache: { geste, effet }, exigences: [ids], exceptions?: [{ texte, decision }] }
//
// E13 (D-263 (a)) — chaque demande est reformulée en tâche testable AVANT l'exigence : un geste (ce que
// l'utilisateur fait) et un effet constaté (ce qu'il voit ensuite), puis rattachée à au moins une
// exigence connue. Clé absente : avertissement non bloquant (référentiel antérieur, même idiome que
// S6 et S7) ; `[]` dit qu'aucune remontée n'est entrée. Présente et fausse : FAIL, la demande nommée.
//
// E14 (D-264 (a)) — une exception qu'une exigence ajoute à une demande cite une décision D-N ; sinon
// la demande s'applique entière. Une exigence rattachée à une demande dont l'énoncé ou le critère
// porte un marqueur de restriction (« sauf », « hormis », « à l'exception », « gardent l'affichage »…)
// échoue tant que la demande ne déclare pas l'exception avec sa décision. Contrôle lexical, borné aux
// exigences rattachées à une demande : une restriction formulée hors du lexique passe (non_juge).
const E13_MIN = 10
const RE_DATE_ISO = /^\d{4}-\d{2}-\d{2}$/
const RE_DECISION_DN = new RegExp(`${AVANT}D-\\d+${APRES}`, 'u')
const MOTIFS_RESTRICTION = ['sauf', 'excepté', 'exceptée', 'à l\'exception', 'à l’exception',
  'hormis', 'à l\'exclusion', 'à l’exclusion', 'uniquement pour', 'seulement pour',
  'ne s\'applique pas', 'ne s’applique pas', 'garde l\'', 'garde l’', 'gardent l\'', 'gardent l’',
  'conserve l\'', 'conserve l’', 'conservent l\'', 'conservent l’', 'reste en', 'restent en',
  'continue d\'', 'continue d’', 'continuent d\'', 'continuent d’', 'continue de', 'continuent de']
// `lexique` borne la fin du motif par une non-lettre : un motif qui finit par une apostrophe
// (« gardent l'affichage ») ne passerait jamais. La fin d'un tel motif n'a pas de borne.
const RE_RESTRICTION = new RegExp(`${AVANT}(${MOTIFS_RESTRICTION.join('|')})(?:(?<=['’])|s?${APRES})`, 'iu')
const texteLong = (v, min) => typeof v === 'string' && v.trim().length >= min
{
  const brut = ref.demandes_porteur
  const connues = new Map(exigences.filter(e => e?.id).map(e => [e.id, e]))
  if (brut === undefined) {
    constats.push(constat('E13', SANS_OBJET, 'demandes_porteur',
      'avertissement non bloquant : clé racine `demandes_porteur` absente — les remontées du porteur ne ' +
      'sont pas tracées en tâches testables (D-263 (a)). Une entrée par remontée : { id, date, citation, ' +
      'tache: { geste, effet }, exigences: [ids] } ; `[]` si l\'entrant n\'en porte aucune'))
    constats.push(constat('E14', PASS, 'demandes_porteur', 'aucune demande déclarée : aucune exception à juger'))
  } else if (!Array.isArray(brut)) {
    constats.push(constat('E13', FAIL, 'demandes_porteur',
      'clé présente mais non tableau — attendu [{ id, date, citation, tache: { geste, effet }, exigences }]'))
  } else if (brut.length === 0) {
    constats.push(constat('E13', PASS, 'demandes_porteur', 'aucune remontée du porteur déclarée (`[]`)'))
    constats.push(constat('E14', PASS, 'demandes_porteur', 'aucune demande déclarée : aucune exception à juger'))
  } else {
    const ids = new Set()
    let restrictions = 0
    for (const [i, d] of brut.entries()) {
      const ou = d?.id ? `demandes_porteur[${i}] (${d.id})` : `demandes_porteur[${i}]`
      // E13 — la tâche testable, puis le rattachement.
      const defauts = []
      if (!texteLong(d?.id, 1)) defauts.push('`id` absent')
      else if (ids.has(d.id)) defauts.push(`\`id\` ${d.id} déjà porté par une autre demande`)
      else ids.add(d.id)
      if (!RE_DATE_ISO.test(String(d?.date ?? '').trim())) defauts.push('`date` absente ou hors AAAA-MM-JJ')
      if (!texteLong(d?.citation, E13_MIN)) defauts.push(`\`citation\` (les mots du porteur) absente ou de moins de ${E13_MIN} caractères`)
      if (!texteLong(d?.tache?.geste, E13_MIN)) defauts.push(`\`tache.geste\` (ce que l'utilisateur fait) absent ou de moins de ${E13_MIN} caractères`)
      if (!texteLong(d?.tache?.effet, E13_MIN)) defauts.push(`\`tache.effet\` (ce qu'il constate ensuite) absent ou de moins de ${E13_MIN} caractères`)
      const liees = Array.isArray(d?.exigences) ? d.exigences : []
      if (liees.length === 0) defauts.push('`exigences` vide : la tâche n\'est portée par aucune exigence')
      const inconnues = liees.filter(x => !connues.has(x))
      if (inconnues.length > 0) defauts.push(`exigence(s) inconnue(s) du référentiel : ${inconnues.join(', ')}`)
      constats.push(defauts.length === 0
        ? constat('E13', PASS, ou, `tâche testable (geste et effet) portée par ${liees.join(', ')}`)
        : constat('E13', FAIL, ou, `la remontée n'est pas reformulée en tâche testable rattachée (D-263 (a)) : ${defauts.join(' ; ')}`))

      // E14 — les exceptions déclarées, puis les restrictions non déclarées.
      const brutes = d?.exceptions
      const valides = []
      if (brutes !== undefined && !Array.isArray(brutes)) {
        constats.push(constat('E14', FAIL, ou, '`exceptions` présent mais non tableau — attendu [{ texte, decision }]'))
      } else {
        for (const [k, x] of (brutes ?? []).entries()) {
          const pb = []
          if (!texteLong(x?.texte, 20)) pb.push('`texte` absent ou de moins de 20 caractères')
          if (!RE_DECISION_DN.test(String(x?.decision ?? ''))) pb.push(`\`decision\` « ${String(x?.decision ?? '').trim()} » ne cite aucune décision D-N du porteur`)
          if (pb.length > 0) {
            constats.push(constat('E14', FAIL, `${ou}.exceptions[${k}]`,
              `exception non décidée (D-264 (a)) : ${pb.join(' ; ')} — sans décision, la demande s'applique entière`))
          } else valides.push(x)
        }
      }
      for (const id of liees.filter(x => connues.has(x))) {
        const e = connues.get(id)
        const m = `${e?.enonce ?? ''} ${e?.critere ?? ''}`.match(RE_RESTRICTION)
        if (!m) continue
        restrictions++
        constats.push(valides.length > 0
          ? constat('E14', PASS, `${ou} -> ${id}`,
            `[EXCEPTION DÉCIDÉE] « ${m[0].trim()} » couvert par ${valides.map(x => String(x.decision).trim()).join(', ')}`)
          : constat('E14', FAIL, `${ou} -> ${id}`,
            `l'exigence ${id} restreint la demande (« ${m[0].trim()} ») sans exception décidée : la demande ` +
            's\'applique entière, ou l\'exception s\'écrit dans `exceptions` { texte, decision } avec la ' +
            'décision D-N du porteur (D-264 (a))'))
      }
    }
    if (restrictions === 0 && !constats.some(c => c.regle === 'E14' && c.statut === FAIL)) {
      constats.push(constat('E14', PASS, 'demandes_porteur',
        `${brut.length} demande(s) jugée(s) : aucune exigence rattachée ne la restreint`))
    }
  }
}

emettre({
  oracle: 'oracle-exigences',
  version: VERSION,
  cible,
  constats,
  non_juge: [
    'La pertinence produit de l\'exigence — E4 attrape les mots subjectifs, pas le vide de sens.',
    'L\'atomicité sémantique — E6 détecte les marqueurs d\'énumération, pas deux comportements ' +
      'fondus dans une seule phrase sans marqueur.',
    'La justesse d\'une condition EARS reconnue par E7 — la forme est vérifiée, pas que le ' +
      'déclencheur décrit corresponde à un état réel du système.',
    'La contradiction sémantique hors du lexique antonyme surveillé par E9 — deux exigences ' +
      'peuvent se contredire sans jamais employer un couple de prédicats de la liste fermée.',
    'La PRÉSENCE d\'une exigence socle candidate, que E10 INFÈRE d\'un lexique fermé sur ' +
      'l\'énoncé et le critère : une exigence qui parle du « catalogue » des formations ' +
      'satisfait la candidate « données volatiles » sans qu\'aucune date de mise à jour ne soit ' +
      'due. L\'inférence est volontairement permissive — elle peut taire une candidate, jamais ' +
      'en inventer une.',
    'La PERTINENCE du motif d\'un écart. E10 exige qu\'il soit écrit, daté et signé ; il ne juge ' +
      'ni sa véracité ni sa suffisance — un écart est opposable parce qu\'écrit, pas parce que ' +
      'vrai.',
    'L\'EXISTENCE et l\'AUTHENTICITÉ de la décision humaine qu\'un écart au socle référence ' +
      '(TF-2132). E10 juge la FORME de `decide_par` : aucune désignation d\'une session, d\'un ' +
      'agent ou d\'un build, et une décision référencée (identifiant D-N, entrée de ledger, ' +
      'citation humaine datée). Une référence de la bonne forme mais inventée passe.',
    'La VÉRITÉ d\'un écart « sans objet » (TF-2789). E10 juge la FORME de `sans_objet` : une ' +
      'commande d\'au moins 10 caractères et un constat d\'au moins 20. Il ne rejoue pas la commande ' +
      'et ne juge pas que son résultat prouve l\'absence de l\'objet : un constat inventé passe, ' +
      'comme une référence de décision inventée.',
    'La REFORMULATION qui convient à E11 : il compte les têtes de trois mots répétées, il ne juge ' +
      'ni que le sujet est superflu (une exigence EARS peut légitimement ouvrir par le même sujet) ' +
      'ni que l\'infinitif choisi est le bon. Avertissement, jamais un FAIL.',
    'L\'EFFET réel d\'un réglage (TF-2770). E12 lit un lexique fermé sur le critère : il avertit qu\'un ' +
      'critère de réglage ne dit qu\'« enregistré » sans nommer d\'effet, il ne juge ni que l\'effet ' +
      'nommé est le bon, ni que le produit livré l\'applique — un critère qui cite « transmis » ' +
      'passe E12 même si le code ne transmet rien. Cela relève de forge-tests, qui doit observer l\'effet.',
    'La JUSTESSE de la tâche qu\'E13 exige (D-263 (a)) : il juge qu\'un geste et un effet sont écrits ' +
      'et rattachés à une exigence connue, ni qu\'ils rendent fidèlement la citation du porteur, ni que ' +
      'les parcours du produit jouent ce geste — cela relève du pan `controles` de forge-tests.',
    'Une restriction formulée HORS du lexique d\'E14 (D-264 (a)) : « sauf », « hormis », « gardent ' +
      'l\'… » et leurs voisins sont lus sur les seules exigences rattachées à une demande ; une ' +
      'réduction écrite autrement, ou portée par une exigence non rattachée, passe. L\'existence de la ' +
      'décision D-N citée n\'est pas vérifiée, sa forme seule l\'est.',
    'Le RESPECT effectif d\'une candidate retenue par le produit livré : E10 juge que le ' +
      'référentiel la porte, jamais que le code la tient. Cela relève de forge-tests et de la ' +
      'MEP, jamais d\'un référentiel d\'exigences.'
  ]
})
