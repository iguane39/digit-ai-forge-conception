// self-test — recette des oracles de la Forge Conception.
// Usage : node oracles/self-test.mjs
//
// Un oracle n'est admis que s'il prouve les deux sens :
//   la fixture verte PASSE (exit 0) et la fixture rouge ECHOUE (exit 1) sur CHAQUE regle.
// Un oracle qui ne fait jamais echouer sa fixture rouge ne juge rien.
//
// Sortie volontairement en ASCII : ce script tourne dans des consoles dont l'encodage
// n'est pas garanti (cf. journal Forge Tests du 04/08/2026, decodage cp1252).

import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
// TF-2226 : les cles du registre des reglages surs, telles que l'outil de lecture les exige ; le patron
// ne peut nommer qu'une cle que l'outil connait (regle PP7).
import { CLES as CLES_REGISTRE_REGLAGES } from '../scripts/reglages-plateforme.mjs'
// TF-0823 : le calcul de la matrice complete vit a part (`matrice.mjs`), pour qu'un humain
// puisse l'imprimer sans jouer toute la recette -- `node oracles/matrice.mjs`. Ce module
// CALCULE ; le jugement est ici, dans la branche TF-0823.
import {
  calculer as calculerMatrice, comparer as comparerMatrice, imprimer as imprimerMatrice,
  CHEMIN_MATRICE_ATTENDUE
} from './matrice.mjs'

const ICI = dirname(fileURLToPath(import.meta.url))
const VERTE = join(ICI, 'fixtures', 'verte')
const ROUGE = join(ICI, 'fixtures', 'rouge')
const EARS_VERTE = join(ICI, 'fixtures', 'ears-verte', 'EXIGENCES.json')
const EARS_ROUGE = join(ICI, 'fixtures', 'ears-rouge', 'EXIGENCES.json')
const CONSTIT_VERTE = join(ICI, 'fixtures', 'constitution-verte', 'CONSTITUTION.md')
const CONSTIT_ROUGE = join(ICI, 'fixtures', 'constitution-rouge', 'CONSTITUTION.md')
// TF-0577 : fixture ISOLANTE — le MEME document que la verte, prive de sa SEULE section
// « Promesse ». La rouge generale declenche C1 a C4 ensemble et ne prouve pas que C4 discrimine.
const CONSTIT_SANS_PROMESSE = join(ICI, 'fixtures', 'constitution-sans-promesse', 'CONSTITUTION.md')
const DELTA_VERTE = join(ICI, 'fixtures', 'delta-verte')
const DELTA_ROUGE = join(ICI, 'fixtures', 'delta-rouge')
const RETROM_VERTE = join(ICI, 'fixtures', 'retro-modele-verte', 'RETRO-MODELE.md')
const RETROM_ROUGE = join(ICI, 'fixtures', 'retro-modele-rouge', 'RETRO-MODELE.md')
const VUESP_VERTE = join(ICI, 'fixtures', 'vues-profil-verte')
const VUESP_ROUGE = join(ICI, 'fixtures', 'vues-profil-rouge')
// TF-0811 : fixtures DEDIEES de S4 devenue jugeante. La rouge est le MEME referentiel que la
// verte, prive de sa seule 404 et de son champ d'ecarts -- fixture isolante, meme idiome que
// CONSTIT_SANS_PROMESSE : un seul FAIL possible, celui que la regle doit prouver.
const SURFIMP_VERTE = join(ICI, 'fixtures', 'surface-implicite-verte')
const SURFIMP_ROUGE = join(ICI, 'fixtures', 'surface-implicite-rouge')
// TF-2119 : un ecart de surface implicite porte une decision humaine REFERENCEE (D-N, ledger ou
// citation datee) -- le nom d'un humain seul ne suffit plus. Les branches ephemeres d'oracle-surface
// s'ecrivent toutes avec ce decideur ; le cas rouge qui le retire est dans la branche TF-2119.
const DECIDEUR_REF = 'le commanditaire du produit (décision D-7)'
// TF-2120 : les trois candidats neufs de la liste close (aide de champ, filtre et tri, garde de
// saisie). Ils entrent dans la BASE des branches S4 anterieures, pour que chacune continue de
// mesurer ses candidats SEULS ; la branche TF-2120 les met en jeu.
const NEUFS_TF2120 = [
  { id: 'S-91', type: 'regle', libelle: 'Aide contextuelle de champ' },
  { id: 'S-92', type: 'regle', libelle: 'Filtre et tri des listes' },
  { id: 'S-93', type: 'regle', libelle: 'Garde de saisie' }
]
// TF-0814 : fixtures DEDIEES d'E10. Meme idiome que SURFIMP ci-dessus -- la rouge est le MEME
// referentiel que la verte, prive de son seul champ d'ecarts : un seul FAIL possible, celui que
// la regle doit prouver.
const SOCLE_VERTE = join(ICI, 'fixtures', 'exigences-socle-verte')
const SOCLE_ROUGE = join(ICI, 'fixtures', 'exigences-socle-rouge')
// TF-0818 : fixtures DEDIEES de T5. Le MEME EXIGENCES.json et le MEME en-tete de sceau des
// deux cotes ; seule la vue change -- la rouge est la verte AMPUTEE de sa seule section
// « Exigences socle ecartees » (862 caracteres sur 2 649, un tiers du corps). T1 a T4 y
// restent verts, T3 compris : le seul FAIL possible est celui du corps altere. C'est la
// mesure du 05/09 rejouee, cette fois avec un juge.
const CORPS_VERTE = join(ICI, 'fixtures', 'corps-de-vue-verte')
const CORPS_ROUGE = join(ICI, 'fixtures', 'corps-de-vue-rouge')
// TF-0822 : fixtures DEDIEES d'oracle-exigences-md. Le MEME EXIGENCES.json des deux cotes, au
// caractere pres ; seule la PROSE change -- la rouge perd sa section 6, vide sa section 4, et
// n'ecrit en section 7 (ni en section 3 de SURFACE.md) aucun des ecarts que le referentiel
// porte. C'est le defaut fondateur rejoue : l'ecart saisi dans le JSON que personne n'a decide.
const EXMD_VERTE = join(ICI, 'fixtures', 'exigences-md-verte')
const EXMD_ROUGE = join(ICI, 'fixtures', 'exigences-md-rouge')
// TF-0827 : fixtures DEDIEES de VP5, jumelles de CORPS_VERTE/CORPS_ROUGE sur la SECONDE famille
// de vues. Le MEME RETRO-MODELE.md et le MEME frontmatter des deux cotes -- source_sha256 ET
// corps_sha256 identiques ; seul le corps change. La rouge est la verte dont la section
// « Regles de gestion » est VIDEE de son contenu, LE TITRE LAISSE EN PLACE : VP1 a VP4 y
// restent verts, VP4 compris, et le seul FAIL possible est celui du corps altere. C'est la
// mesure du 05/09 sur les vues par profil, cette fois avec un juge.
const CORPS_PROFIL_VERTE = join(ICI, 'fixtures', 'corps-de-vue-profil-verte')
const CORPS_PROFIL_ROUGE = join(ICI, 'fixtures', 'corps-de-vue-profil-rouge')
// TF-1680 : fixtures DEDIEES de T6. Le MEME EXIGENCES.json des deux cotes (celui de la verte) ;
// seule la cascade change -- la rouge cite E-002 sous TAC-2 alors que le champ `tactique` de
// l'exigence dit TAC-1, et ne cite plus E-006 nulle part. T1 a T4 y restent verts.
const CASCADE_VERTE = join(ICI, 'fixtures', 'cascade-verte')
const CASCADE_ROUGE = join(ICI, 'fixtures', 'cascade-rouge')
// TF-2660 : fixture DEDIEE de T7 -- la cascade verte sans utilisateur final ni citation du ledger.
const CASCADE_USAGER_ROUGE = join(ICI, 'fixtures', 'cascade-utilisateur-rouge')
// TF-1686 : fixtures DEDIEES de la vue de la cascade, rangees comme chez un produit
// (EXIGENCES.json, cascade/CASCADE.json, CASCADE.md cote a cote). La verte est la sortie de
// `scripts/vue-cascade.mjs` ; la rouge ne porte que sa cascade, modifiee APRES le scellement
// (le moyen de TAC-1 change) : meme referentiel, meme vue, la remontee T6 reste verte, T5 aussi --
// le seul FAIL possible est celui d'une vue en retard sur sa cascade.
const VUE_CASCADE_VERTE = join(ICI, 'fixtures', 'vue-cascade-verte')
const VUE_CASCADE_ROUGE = join(ICI, 'fixtures', 'vue-cascade-rouge')

const ORACLES = [
  {
    fichier: 'oracle-exigences.mjs',
    regles: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9'],
    args: (dossier) => [join(dossier, 'EXIGENCES.json')]
  },
  {
    // TF-0814 : E10 SEULE, sur ses fixtures dediees. La rouge est le MEME referentiel que la
    // verte, prive de son SEUL champ `ecarts_exigences_socle` : E1 a E9 y restent verts, et le
    // seul FAIL possible est celui d'une exigence socle candidate ni retenue ni ecartee.
    // Elle n'est pas dans l'entree E1-E9 ci-dessus parce que les fixtures VERTE/ROUGE partagees
    // ne portent aucune des trois candidates : E10 y jugerait sur trois ecarts declares, pas
    // sur la presence d'une exigence.
    fichier: 'oracle-exigences.mjs',
    regles: ['E10'],
    args: (dossier) => [join(dossier === VERTE ? SOCLE_VERTE : SOCLE_ROUGE, 'EXIGENCES.json')]
  },
  {
    fichier: 'oracle-tracabilite.mjs',
    regles: ['T1', 'T2', 'T3', 'T4'],
    args: (dossier) => [join(dossier, 'EXIGENCES.json'), '--vue', join(dossier, 'CADRAGE-DESIGN.md')]
  },
  {
    // TF-0818 : T5 SEULE, sur ses fixtures dediees. T5 n'est pas dans l'entree T1-T4 ci-dessus,
    // et ce n'est pas un oubli : les vues des fixtures VERTE/ROUGE partagees ont ete scellees
    // avant TF-0818, aucune n'a ete migree, T5 y rend donc un SANS_OBJET motive et n'y jugerait
    // rien. Ici la verte et la rouge portent le MEME en-tete de sceau et le MEME referentiel ;
    // seul le corps de la vue differe. Une fixture rouge qui echouerait aussi sur T3 ne
    // prouverait pas que T5 attrape ce que T3 laisse passer.
    fichier: 'oracle-tracabilite.mjs',
    regles: ['T5'],
    args: (dossier) => [join(CORPS_VERTE, 'EXIGENCES.json'), '--vue',
      join(dossier === VERTE ? CORPS_VERTE : CORPS_ROUGE, 'CADRAGE-DESIGN.md')]
  },
  {
    // TF-1680 : T6 SEULE, sur ses fixtures dediees. Sans --cascade, T6 rend un SANS_OBJET motive
    // sur toutes les autres fixtures : aucun referentiel existant n'est accuse. Ici la verte et la
    // rouge jugent le MEME referentiel ; seule la cascade differe.
    fichier: 'oracle-tracabilite.mjs',
    regles: ['T6'],
    args: (dossier) => [join(CASCADE_VERTE, 'EXIGENCES.json'), '--cascade',
      join(dossier === VERTE ? CASCADE_VERTE : CASCADE_ROUGE, 'CASCADE.json')]
  },
  {
    // TF-2660 : T7 SEULE, sur ses fixtures dediees. Meme referentiel des deux cotes ; la rouge est
    // la cascade verte privee de son utilisateur final et de sa citation du ledger -- T6 y reste
    // vert, le seul FAIL possible est celui d'une cascade qui ne sert personne chaque jour.
    fichier: 'oracle-tracabilite.mjs',
    regles: ['T7'],
    args: (dossier) => [join(CASCADE_VERTE, 'EXIGENCES.json'), '--cascade',
      join(dossier === VERTE ? CASCADE_VERTE : CASCADE_USAGER_ROUGE, 'CASCADE.json')]
  },
  {
    // TF-1686 : T3 sur la vue de la cascade, dont la source est la cascade et non le referentiel.
    // Meme referentiel, meme vue des deux cotes ; seule la cascade differe -- la rouge a change
    // apres le scellement. Les autres etats (sans --cascade, referentiel modifie, corps retouche)
    // sont joues dans la branche TF-1686.
    fichier: 'oracle-tracabilite.mjs',
    regles: ['T3'],
    args: (dossier) => [join(VUE_CASCADE_VERTE, 'EXIGENCES.json'), '--cascade',
      join(dossier === VERTE ? VUE_CASCADE_VERTE : VUE_CASCADE_ROUGE, 'cascade', 'CASCADE.json'),
      '--vue', join(VUE_CASCADE_VERTE, 'CASCADE.md')]
  },
  {
    // TF-0070 : la verte passe au seuil PAR DEFAUT (S-06 couvert par E-008, palier V2) —
    // un operateur qui la joue via le registre central lit desormais le meme verdict que
    // ce self-test. La branche « ratio >= seuil -> avertissement nomme » (RC-1) est prouvee
    // a part, sur la fixture dediee seuil-rc1 (voir bloc apres la boucle).
    // TF-0811 : S4 (la surface implicite, candidat par candidat) n'est pas dans CETTE liste,
    // et ce n'est pas un oubli -- les fixtures VERTE/ROUGE partagees n'enumerent aucun point
    // d'entree web, donc S4 y rend un PASS motive et n'y jugerait rien. Elle a ses fixtures
    // DEDIEES (entree suivante) et ses six etats en branche : voir la branche TF-0811.
    fichier: 'oracle-surface.mjs',
    regles: ['S1', 'S2', 'S3'],
    args: (dossier) => [join(dossier, 'EXIGENCES.json')]
  },
  {
    // TF-0811 : S4 SEULE, sur ses fixtures dediees. La rouge est le MEME referentiel que la
    // verte, prive de sa seule page 404 et de son champ d'ecarts : S1, S2 et S3 y restent
    // verts, et le seul FAIL possible est celui d'un candidat d'office ni retenu ni ecarte.
    // Une fixture rouge qui echouerait partout ne prouverait pas que S4 discrimine.
    fichier: 'oracle-surface.mjs',
    regles: ['S4'],
    args: (dossier) => [join(dossier === VERTE ? SURFIMP_VERTE : SURFIMP_ROUGE, 'EXIGENCES.json')]
  },
  {
    // TF-2854 : S7 SEULE, sur ses fixtures dediees. La rouge est le MEME referentiel que la
    // verte, dont la seule fonction « Liste des conversations passees » est ecartee sans motif
    // suffisant ni decision humaine : S1 a S6 y restent verts, et le seul FAIL possible est celui
    // d'une fonction de l'outil de reference ni retenue ni ecartee pour de bon.
    fichier: 'oracle-surface.mjs',
    regles: ['S7'],
    args: (dossier) => [join(ICI, 'fixtures', dossier === VERTE ? 'outil-reference-verte' : 'outil-reference-rouge', 'EXIGENCES.json')]
  },
  {
    fichier: 'oracle-claims.mjs',
    regles: ['A1'],
    args: (dossier) => [join(dossier, 'EXIGENCES.json')]
  },
  {
    // TF-0014 (R-C3) : distingue mécaniquement l'état « bloqué sous le seuil » de « produit ».
    fichier: 'oracle-etat.mjs',
    regles: ['EM1', 'EM2', 'EM3'],
    args: (dossier) => [join(dossier, 'ETAT.json')]
  },
  {
    // TF-0101 (1/3) : scoring EARS par patron strict + ambiguïté lexicale. Fixtures dédiées
    // (pas VERTE/ROUGE partagées) : dossier reçu en paramètre mais ignoré au profit du fichier
    // propre à cet oracle, distingué par égalité de référence sur la constante VERTE/ROUGE.
    fichier: 'oracle-ears.mjs',
    // TF-0376 (18/08) : EA4/EA5 — deux SUJETS que le rédacteur oublie, pas deux règles de
    // forme. Les fixtures portent les DEUX sens : la verte répond aux quatre questions de
    // chaque sujet (sans quoi EA4/EA5 n'y rendraient que des SANS_OBJET et la branche PASS ne
    // serait jouée par rien), la rouge porte les énoncés du cahier Approval mot pour mot.
    // TF-0570 (24/08) : EA6 — MÊME PATRON, appliqué aux REFUS. La verte porte la
    // contrepartie observable d'un rejet (message, geste, cause distinguée) ; la rouge porte
    // les quatre refus du cahier Approval §09 mot pour mot, muets sur ce que l'écran montre.
    // TF-0576 (24/08) : EA7 — troisieme instance du meme patron, appliquee a une DEPENDANCE
    // EXTERNE. La verte declare l'indisponibilite ET le sort du geste ; la rouge porte le contrat
    // a deux issues qui n'avait nulle part ou ranger « l'analyse n'a pas eu lieu ».
    // TF-0592 (24/08) : EA8 — QUATRIEME instance, appliquee a l'identite DELEGUEE. La contrepartie
    // manquante y est la TESTABILITE : comment teste-t-on ce que ce choix rend intestable ? La
    // rouge est l'exigence EA-907 elle-meme — une seule phrase de cahier (« SSO via Microsoft
    // Entra ID / OIDC ») qui plante EA5 ET EA8, comme c'est arrive. La verte a du GRANDIR : son
    // exigence d'authentification nommait OIDC, donc EA8 s'y reveille aussi, et sans les quatre
    // reponses la verte aurait mis en echec une exigence CONFORME.
    // TF-0603 (24/08) : EA9 — CINQUIEME instance, appliquee a une demande de STRATEGIE DE TESTS.
    // La contrepartie manquante y est le PERIMETRE et le critere de completude : « sur quoi, et a
    // quoi reconnait-on que c'est fait ? ». La rouge porte la demande telle qu'elle a ete recue,
    // tenue pour honoree alors que la moitie du produit n'etait pas testee. La verte a du etre
    // ecrite de toutes pieces — aucune exigence du jeu ne parlait de tests — et sa REDACTION est
    // contrainte : le mot « refus » reveille EA6, l'interaction est declaree au non_juge.
    regles: ['EA1', 'EA2', 'EA3', 'EA4', 'EA5', 'EA6', 'EA7', 'EA8', 'EA9'],
    args: (dossier) => [dossier === VERTE ? EARS_VERTE : EARS_ROUGE]
  },
  {
    // TF-0101 (2/3) : contrôle d'existence (exit 2 s'il est absent, comme tout autre oracle de
    // cette forge) et de format de CONSTITUTION.md. Fixtures dédiées, comme oracle-ears.
    fichier: 'oracle-constitution.mjs',
    regles: ['C1', 'C2', 'C3', 'C4'],
    args: (dossier) => [dossier === VERTE ? CONSTIT_VERTE : CONSTIT_ROUGE]
  },
  {
    // TF-0577 (25/08) : C4 SEULE. La fixture rouge generale declenche C1, C2, C3 et C4
    // ensemble et ne prouve donc pas que C4 discrimine ; celle-ci est le MEME document que la
    // verte, prive de sa seule section « Promesse ».
    fichier: 'oracle-constitution.mjs',
    regles: ['C4'],
    args: (dossier) => [dossier === VERTE ? CONSTIT_VERTE : CONSTIT_SANS_PROMESSE]
  },
  {
    // TF-1564 (13/10/2026) : le modele du metier (processus + glossaire) de CADRAGE-METIER.md.
    // Fixtures dediees ; la rouge plante CM1 et CM3, CM2 est prouvee par la branche TF-1564 plus bas.
    fichier: 'oracle-cadrage-metier.mjs',
    regles: ['CM1', 'CM3'],
    args: (dossier) => [join(ICI, 'fixtures', dossier === VERTE ? 'cadrage-metier-verte' : 'cadrage-metier-rouge', 'CADRAGE-METIER.md')]
  },
  {
    // TF-0101 (3/3) : format d'un delta de référentiel (cycle propose/apply/archive façon
    // OpenSpec), confronté à un référentiel cible via --referentiel. Fixtures dédiées.
    fichier: 'oracle-delta.mjs',
    regles: ['D1', 'D2', 'D3', 'D4', 'D5'],
    args: (dossier) => {
      const d = dossier === VERTE ? DELTA_VERTE : DELTA_ROUGE
      return [join(d, 'DELTA.json'), '--referentiel', join(d, 'EXIGENCES.json')]
    }
  },
  {
    // GO du 19/08 (etude 20260819a du pilot) : mode retro-modele du verbe 1 — un modele
    // d'un projet existant sans ancres ni confrontation rejouee est une paraphrase.
    // Fixtures dediees, comme oracle-ears.
    fichier: 'oracle-retro-modele.mjs',
    regles: ['RM1', 'RM2', 'RM3', 'RM4', 'RM5'],
    args: (dossier) => [dossier === VERTE ? RETROM_VERTE : RETROM_ROUGE]
  },
  {
    // TF-0822 : `EXIGENCES.md` devient un artefact JUGE, et la CORRESPONDANCE entre un champ
    // transcrit de la prose et cette prose est verifiee. Fixtures dediees : les fixtures
    // VERTE/ROUGE partagees ne portent aucun document de prose, et n'en recevront pas -- une
    // fixture anterieure se juge sur la PRESENCE de la prose seulement, jamais accusee de son
    // absence (l'oracle sort alors en 2, comme oracle-constitution). Aucune migration n'est due.
    fichier: 'oracle-exigences-md.mjs',
    regles: ['P1', 'P2', 'P3', 'P4'],
    args: (dossier) => {
      const d = dossier === VERTE ? EXMD_VERTE : EXMD_ROUGE
      return [join(d, 'EXIGENCES.md'), '--referentiel', join(d, 'EXIGENCES.json'),
        '--surface', join(d, 'SURFACE.md')]
    }
  },
  {
    // GO du 19/08 (etude 20260819b du pilot) : vues par profil derivees du retro-modele —
    // scellees par empreinte (peremption), chaque affirmation ancree [RM-xxx]. Fixtures dediees.
    fichier: 'oracle-vues-profil.mjs',
    regles: ['VP1', 'VP2', 'VP3', 'VP4'],
    args: (dossier) => {
      const d = dossier === VERTE ? VUESP_VERTE : VUESP_ROUGE
      return [join(d, 'VUE-PO.md'), '--modele', join(d, 'RETRO-MODELE.md')]
    }
  },
  {
    // TF-0827 : VP5 SEULE, sur ses fixtures dediees. Elle n'est pas dans l'entree VP1-VP4
    // ci-dessus, et ce n'est pas un oubli : les vues des fixtures vues-profil ont ete scellees
    // avant TF-0827, aucune n'a ete migree, VP5 y rend donc un SANS_OBJET motive et n'y
    // jugerait rien. Ici la verte et la rouge portent le MEME frontmatter -- corps_sha256
    // compris -- et le MEME modele ; seul le corps de la vue differe. Une fixture rouge qui
    // echouerait aussi sur VP2 ou VP4 ne prouverait pas que VP5 attrape ce qu'elles laissent
    // passer : la section y est VIDEE, son titre laisse en place.
    fichier: 'oracle-vues-profil.mjs',
    regles: ['VP5'],
    args: (dossier) => {
      const d = dossier === VERTE ? CORPS_PROFIL_VERTE : CORPS_PROFIL_ROUGE
      return [join(d, 'VUE-PO.md'), '--modele', join(d, 'RETRO-MODELE.md')]
    }
  }
]

function lancer (fichier, args) {
  const r = spawnSync(process.execPath, [join(ICI, fichier), ...args], {
    encoding: 'utf8', // jamais de decodage par defaut de la plateforme
    windowsHide: true
  })
  if (r.error) return { code: 2, rapport: null, brut: String(r.error) }
  let rapport = null
  try { rapport = JSON.parse(r.stdout) } catch { /* laisse a null */ }
  return { code: r.status, rapport, brut: r.stdout + r.stderr }
}

const NL = String.fromCharCode(10)

let echecs = 0
const lignes = []

for (const o of ORACLES) {
  // --- sens 1 : la fixture verte passe ---
  const v = lancer(o.fichier, o.args(VERTE))
  if (v.code === 0) {
    lignes.push(`  [OK]   verte  exit 0`)
  } else {
    echecs++
    const fails = (v.rapport?.constats ?? []).filter(c => c.statut === 'FAIL')
    lignes.push(`  [FAIL] verte  exit ${v.code} -- attendu 0`)
    for (const f of fails.slice(0, 8)) lignes.push(`         ${f.regle} @ ${f.ou} : ${f.message}`)
    if (!v.rapport) lignes.push(`         sortie brute : ${v.brut.slice(0, 400)}`)
  }

  // --- sens 2 : la fixture rouge echoue, et sur chaque regle ---
  const r = lancer(o.fichier, o.args(ROUGE))
  if (r.code !== 1) {
    echecs++
    lignes.push(`  [FAIL] rouge  exit ${r.code} -- attendu 1`)
    if (!r.rapport) lignes.push(`         sortie brute : ${r.brut.slice(0, 400)}`)
  } else {
    const enEchec = new Set((r.rapport?.constats ?? [])
      .filter(c => c.statut === 'FAIL').map(c => c.regle))
    const muettes = o.regles.filter(x => !enEchec.has(x))
    if (muettes.length === 0) {
      lignes.push(`  [OK]   rouge  exit 1, ${o.regles.length}/${o.regles.length} regles en echec`)
    } else {
      echecs++
      lignes.push(`  [FAIL] rouge  regles jamais declenchees : ${muettes.join(', ')}`)
    }
  }

  // --- non_juge declare : exigence du standard quality-oracles ---
  const nj = v.rapport?.non_juge ?? r.rapport?.non_juge
  if (!Array.isArray(nj) || nj.length === 0) {
    echecs++
    lignes.push(`  [FAIL] non_juge absent ou vide`)
  }

  lignes.unshift('') // separation, remise en ordre juste apres
  const bloc = lignes.splice(0)
  console.log(`${o.fichier}${bloc.join('\n')}`)
}

// --- branche D5 d'oracle-delta : un lot de retour d'usage ENTIÈREMENT instruit (TF-0374) ---
// La fixture verte partagée est un delta ORDINAIRE : D5 y vaut SANS_OBJET, ce qui est juste et
// déjà couvert. Le sens PASS de D5 a donc besoin de son propre banc — sans lui, la règle ne
// serait jouée qu'à l'échec, et un D5 qui échouerait TOUJOURS passerait ce self-test. C'est le
// défaut trouvé trois fois le 18/08 (R-11 bis, I2 du pilot, et ici) : un contrôle neuf, vert,
// joué par personne. On exige aussi que les QUATRE causes racines soient représentées : la
// quatrième (`evolution-de-doctrine`) est la raison d'être de l'ensemble fermé.
{
  const d = join(ICI, 'fixtures', 'delta-prose-verte')
  const prose = lancer('oracle-delta.mjs',
    [join(d, 'DELTA.json'), '--referentiel', join(d, 'EXIGENCES.json')])
  const d5 = (prose.rapport?.constats ?? []).filter(c => c.regle === 'D5')
  const causes = new Set(
    (JSON.parse(readFileSync(join(d, 'DELTA.json'), 'utf8')).operations ?? [])
      .map(o => o.cause_racine))
  const tousPass = d5.length > 0 && d5.every(c => c.statut === 'PASS')
  if (prose.code === 0 && tousPass && causes.size === 4) {
    console.log(`oracle-delta.mjs (branche D5, fixture delta-prose-verte)${NL}  [OK]   exit 0, ` +
      `${d5.length} constats D5 PASS, les 4 causes racines représentées`)
  } else {
    echecs++
    console.log(`oracle-delta.mjs (branche D5)${NL}  [FAIL] exit ${prose.code} (attendu 0), ` +
      `D5 tous PASS : ${tousPass}, causes distinctes : ${causes.size} (attendu 4)`)
  }
}

// --- branche RC-1 d'oracle-surface : au-dessus du seuil, S1 avertit sans bloquer ---
// Fixture dediee seuil-rc1 (4/5 = 80 %, --seuil 80) : exit 0 exige, ET l'element non
// couvert doit rester NOMME en SANS_OBJET — un avertissement fondu dans la masse ne
// prouverait rien.
{
  const rc1 = lancer('oracle-surface.mjs',
    [join(ICI, 'fixtures', 'seuil-rc1', 'EXIGENCES.json'), '--seuil', '80'])
  const nomme = (rc1.rapport?.constats ?? [])
    .some(c => c.regle === 'S1' && c.statut === 'SANS_OBJET' && String(c.ou).includes('S-05'))
  if (rc1.code === 0 && nomme) {
    console.log('oracle-surface.mjs (branche RC-1, fixture seuil-rc1)\n  [OK]   80 % >= seuil 80 : exit 0, S-05 nomme en SANS_OBJET')
  } else {
    echecs++
    console.log(`oracle-surface.mjs (branche RC-1)\n  [FAIL] exit ${rc1.code} (attendu 0), S-05 nomme : ${nomme}`)
  }
}

// --- branche TF-0114 : T3 ignore un CRLF/LF a contenu identique, mais juge toujours un
// contenu reellement different. Fixture ephemere (comme scripts/delta.self-test.mjs) :
// prouve la normalisation sans dependre du core.autocrlf du poste qui execute ce test.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0114-'))
  try {
    const objetFixture = {
      projet: 'Fixture TF-0114 (CRLF/LF)',
      besoins: [{ id: 'B-01', enonce: 'Besoin factice pour le self-test T3.' }],
      exigences: [{
        id: 'E-001',
        besoin: 'B-01',
        enonce: 'Exigence factice pour le self-test T3.',
        critere: 'Critere non vide.',
        statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-0114' }
      }]
    }
    const contenuLF = JSON.stringify(objetFixture, null, 2) + '\n'
    const contenuCRLF = contenuLF.replace(/\n/g, '\r\n') // meme contenu, autres octets

    const exigencesLF = join(tmp, 'EXIGENCES-lf.json')
    const exigencesCRLF = join(tmp, 'EXIGENCES-crlf.json')
    writeFileSync(exigencesLF, contenuLF)
    writeFileSync(exigencesCRLF, contenuCRLF)

    // empreinte calculee comme l'oracle desormais la calcule : sur le contenu normalise LF
    const empreinte = createHash('sha256').update(contenuLF, 'utf8').digest('hex')
    const vueAlignee = join(tmp, 'VUE-alignee.md')
    writeFileSync(vueAlignee,
      `<!-- source: EXIGENCES.json -->\n<!-- source-sha256: ${empreinte} -->\n\n# Vue fixture TF-0114\n`)

    // empreinte volontairement fausse : un contenu REELLEMENT different, pas une variante d'EOL
    const vueDivergente = join(tmp, 'VUE-divergente.md')
    writeFileSync(vueDivergente,
      `<!-- source: EXIGENCES.json -->\n<!-- source-sha256: ${'0'.repeat(64)} -->\n\n# Vue fixture TF-0114\n`)

    const surLF = lancer('oracle-tracabilite.mjs', [exigencesLF, '--vue', vueAlignee])
    const surCRLF = lancer('oracle-tracabilite.mjs', [exigencesCRLF, '--vue', vueAlignee])
    const surDivergent = lancer('oracle-tracabilite.mjs', [exigencesLF, '--vue', vueDivergente])

    const t3 = (r, statut) => (r.rapport?.constats ?? []).some(c => c.regle === 'T3' && c.statut === statut)
    const ok = surLF.code === 0 && t3(surLF, 'PASS') &&
      surCRLF.code === 0 && t3(surCRLF, 'PASS') &&
      surDivergent.code === 1 && t3(surDivergent, 'FAIL')

    if (ok) {
      console.log('oracle-tracabilite.mjs (branche TF-0114, fixture CRLF/LF ephemere)\n' +
        '  [OK]   LF exit 0 et CRLF (meme contenu) exit 0 -- meme empreinte, T3 ne voit pas de difference\n' +
        '  [OK]   contenu reellement different -- T3 FAIL (la regle juge toujours)')
    } else {
      echecs++
      console.log('oracle-tracabilite.mjs (branche TF-0114)\n' +
        `  [FAIL] LF exit ${surLF.code} (attendu 0) | CRLF exit ${surCRLF.code} (attendu 0) | ` +
        `divergent exit ${surDivergent.code} (attendu 1)`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0255 : le runner agrege route CONSTITUTION.md/DELTA.json/ETAT.json vers leurs
// VRAIS voisins (pas EXIGENCES.json) -- juste apres le seul verbe "rediger les exigences", ces
// trois fichiers n'existent pas encore et doivent sortir NON_JUGE (motif : voisin absent),
// jamais FAIL. Fixture ephemere : dossier ne contenant QUE EXIGENCES.json, comme un run reel
// qui vient de terminer ce seul verbe. --seulement exclut oracle-ears (fixtures dediees, non
// partagees avec VERTE/ROUGE -- cf. commentaire plus haut) pour ne mesurer que le defaut vise.
{
  const SEULEMENT = 'exigences,tracabilite,surface,claims,constitution,delta,etat'
  const RUNNER = join(ICI, 'run-oracles-conception.mjs')
  const lancerRunner = (exigences) => {
    const r = spawnSync(process.execPath,
      [RUNNER, exigences, `--seulement=${SEULEMENT}`],
      { encoding: 'utf8', windowsHide: true })
    let rapport = null
    try { rapport = JSON.parse(r.stdout) } catch { /* laisse a null */ }
    return { code: r.status, rapport, brut: r.stdout + r.stderr }
  }
  const verdictDe = (rapport, nom) => rapport?.oracles?.find(o => o.oracle === nom)?.verdict

  const tmpVert = mkdtempSync(join(tmpdir(), 'forge-conception-tf0255-vert-'))
  const tmpRouge = mkdtempSync(join(tmpdir(), 'forge-conception-tf0255-rouge-'))
  try {
    // Seul EXIGENCES.json est depose -- CONSTITUTION.md, DELTA.json, ETAT.json n'existent pas.
    writeFileSync(join(tmpVert, 'EXIGENCES.json'),
      readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    writeFileSync(join(tmpRouge, 'EXIGENCES.json'),
      readFileSync(join(ROUGE, 'EXIGENCES.json'), 'utf8'))

    // VERT attendu : les oracles applicables a EXIGENCES.json sont tous PASS -> agrege PASS
    // (exit 0), et les 3 transverses sont NON_JUGE motive (voisin absent), jamais FAIL.
    const v = lancerRunner(join(tmpVert, 'EXIGENCES.json'))
    const vertOk = v.code === 0 && v.rapport?.verdict === 'PASS' &&
      ['oracle-constitution', 'oracle-delta', 'oracle-etat', 'oracle-exigences-md'].every(n => verdictDe(v.rapport, n) === 'NON_JUGE')

    // ROUGE attendu : un vrai defaut d'un oracle applicable (fixture ROUGE partagee) reste
    // un FAIL agrege -- les transverses NON_JUGE ne masquent jamais un echec reel.
    const r = lancerRunner(join(tmpRouge, 'EXIGENCES.json'))
    const rougeOk = r.code === 1 && r.rapport?.verdict === 'FAIL' &&
      ['oracle-constitution', 'oracle-delta', 'oracle-etat', 'oracle-exigences-md'].every(n => verdictDe(r.rapport, n) === 'NON_JUGE')

    if (vertOk && rougeOk) {
      console.log('run-oracles-conception.mjs (branche TF-0255, fixtures ephemeres)\n' +
        '  [OK]   vert  -- 4 voisins absents : NON_JUGE motive, applicables PASS -> agrege PASS (exit 0)\n' +
        '  [OK]   rouge -- 4 voisins absents : NON_JUGE motive, un applicable FAIL -> agrege FAIL (exit 1)')
    } else {
      echecs++
      console.log('run-oracles-conception.mjs (branche TF-0255)\n' +
        `  [FAIL] vert exit ${v.code} verdict ${v.rapport?.verdict} (attendu 0/PASS) | ` +
        `rouge exit ${r.code} verdict ${r.rapport?.verdict} (attendu 1/FAIL)`)
      if (!vertOk) console.log(`         verte brute : ${v.brut.slice(0, 300)}`)
      if (!rougeOk) console.log(`         rouge brute : ${r.brut.slice(0, 300)}`)
    }
  } finally {
    rmSync(tmpVert, { recursive: true, force: true })
    rmSync(tmpRouge, { recursive: true, force: true })
  }
}

// --- branche TF-0885 / TF-0831 : le POINT D'ENTREE declare au manifeste rend un verdict ----
// `manifeste.json` designe `run-oracles-conception.mjs <EXIGENCES.json>` comme point d'entree
// de la forge. Mesure du 05/09/2026, des deux cotes (RC-9 du lot de la forge, TF-0831 sur un
// produit) : sept des dix oracles ne jugent pas EXIGENCES.json ; six le disaient proprement en
// exit 2, `oracle-retro-modele` le lisait comme du Markdown et rendait FAIL -- donc l'agrege
// valait FAIL sur TOUTE cible, y compris entierement verte. Un produit qui joue le point
// d'entree de la forge ne pouvait obtenir AUCUN verdict, et le contournement (`--seulement`)
// n'est lisible que dans le code du lanceur.
// La recette joue donc ce que la demande exige, litteralement : une cible VERTE, exit 0.
//   1. cible verte, SANS --seulement -> exit 0 et verdict PASS (la demande de TF-0885)
//   2. `oracle-retro-modele` y est NON_JUGE (exit 2), jamais FAIL -- hors domaine, il le DIT
//   3. la mesure d'avant, rejouee a nu : l'oracle appele DIRECTEMENT sur EXIGENCES.json
//      sort en 2, plus jamais en 1 (temoin du garde de domaine, TF-0831)
//   4. temoin de non-emoussage : la fixture ROUGE du retro-modele echoue toujours (exit 1),
//      la verte passe toujours (exit 0) -- le garde ecarte un artefact, jamais une regle
//   5. temoin d'agregation : une cible ROUGE reste FAIL (exit 1) -- les NON_JUGE ne masquent rien
{
  const RUNNER = join(ICI, 'run-oracles-conception.mjs')
  const lancerRunner = (exigences) => {
    const r = spawnSync(process.execPath, [RUNNER, exigences, '--json-only'],
      { encoding: 'utf8', windowsHide: true })
    let rapport = null
    try { rapport = JSON.parse(r.stdout) } catch { /* laisse a null */ }
    return { code: r.status, rapport, brut: r.stdout + r.stderr }
  }
  const verdictDe = (rapport, nom) => rapport?.oracles?.find(o => o.oracle === nom)?.verdict

  // La cible verte est `exigences-md-verte` : c'est la seule fixture versionnee dont TOUS les
  // oracles applicables sont verts, prose comprise -- donc la seule qui prouve un exit 0 du
  // point d'entree sans rien retrancher.
  const vert = lancerRunner(join(EXMD_VERTE, 'EXIGENCES.json'))
  const rouge = lancerRunner(join(ROUGE, 'EXIGENCES.json'))
  const nu = lancer('oracle-retro-modele.mjs', [join(EXMD_VERTE, 'EXIGENCES.json')])
  const rtmRouge = lancer('oracle-retro-modele.mjs', [RETROM_ROUGE])
  const rtmVerte = lancer('oracle-retro-modele.mjs', [RETROM_VERTE])

  const cas = [
    ['1. cible verte, sans --seulement -> exit 0 et verdict PASS',
      vert.code === 0 && vert.rapport?.verdict === 'PASS'],
    ['2. `oracle-retro-modele` y est NON_JUGE (exit 2), jamais FAIL',
      verdictDe(vert.rapport, 'oracle-retro-modele') === 'NON_JUGE'],
    ['3. la mesure d\'avant : l\'oracle appele a nu sur EXIGENCES.json sort en 2, plus en 1',
      nu.code === 2 && String(nu.rapport?.message ?? '').includes('hors du domaine')],
    ['4. temoin : la fixture rouge du retro-modele echoue toujours, la verte passe toujours',
      rtmRouge.code === 1 && rtmVerte.code === 0],
    ['5. temoin d\'agregation : une cible rouge reste FAIL (exit 1)',
      rouge.code === 1 && rouge.rapport?.verdict === 'FAIL']
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log('run-oracles-conception.mjs (branche TF-0885/TF-0831, fixtures versionnees, 3 etats + 2 temoins)')
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
  if (ko.length > 0) {
    echecs++
    console.log(`         exits obtenus : vert=${vert.code} (${vert.rapport?.verdict}) ` +
      `rouge=${rouge.code} nu=${nu.code} rtm-rouge=${rtmRouge.code} rtm-verte=${rtmVerte.code}`)
    if (vert.code !== 0) console.log(`         verte brute : ${vert.brut.slice(0, 400)}`)
  }
}

// --- branche TF-0799 : frontieres de mot Unicode dans les gardes lexicales ---------------
// `\b` est ASCII dans le moteur de Node : un accent y vaut frontiere de mot. Le defaut a DEUX
// sens, et une fixture ne prouve jamais que le sien -- les deux sont donc joues ici :
//   (a) FAUX POSITIF -- la garde se declenchait a l'INTERIEUR d'un mot accentue (« elle » lu
//       dans « reelle ») : le critere juste doit desormais PASSER, et le pronom NU doit
//       continuer d'echouer (sans quoi on aurait juste eteint la regle) ;
//   (b) FAUX NEGATIF -- un motif au bord accentue n'atteignait jamais sa forme accentuee
//       (« ca », « celle-la », « de qualite », « 10 EUR », « Siege… ») : la garde doit
//       desormais parler la ou elle etait muette.
// Fixtures ephemeres derivees de la VERTE partagee (comme TF-0114) : une seule exigence
// change, tout le reste du referentiel est celui qui passe deja -- ce qui isole la mesure.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0799-'))
  try {
    const base = JSON.parse(readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    const juger = (nom, { enonce, critere }) => {
      const ref = JSON.parse(JSON.stringify(base))
      const cible = ref.exigences.find(e => e.id === 'E-001')
      if (enonce !== undefined) cible.enonce = enonce
      if (critere !== undefined) cible.critere = critere
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + '\n')
      const r = lancer('oracle-exigences.mjs', [chemin])
      const surE001 = (r.rapport?.constats ?? []).filter(c => String(c.ou).includes('E-001'))
      return {
        code: r.code,
        statut: (regle) => surE001.find(c => c.regle === regle)?.statut,
        message: (regle) => surE001.find(c => c.regle === regle)?.message ?? '',
        brut: r.brut
      }
    }

    // (a) le mot accentue n'est plus decoupe : « reelle » ne contient plus le pronom « elle »
    const sensA = juger('sens-a-vrai-negatif', {
      enonce: "Le salarié consulte les exemples issus de l'arborescence réelle.",
      critere: "La liste des exemples issus de l'arborescence réelle est affichée."
    })
    // (a bis) temoin : le pronom NU echoue toujours -- la garde n'a pas ete eteinte
    const sensATemoin = juger('sens-a-temoin', {
      critere: 'Elle est affichée dans la liste des demandes.'
    })
    // (b1) E8 : les pronoms au bord accentue sont enfin atteints
    const sensB1 = juger('sens-b-pronoms-accentues', {
      critere: 'Ça est enregistré, et celle-là est enregistrée aussi.'
    })
    // (b2) E4 : le terme subjectif au bord accentue est enfin attrape
    const sensB2 = juger('sens-b-liste-noire-accentuee', {
      critere: 'La demande enregistrée est de qualité.'
    })
    // (b3) E3 : une unite qui n'est pas un caractere de mot ferme enfin le motif chiffre
    const sensB3 = juger('sens-b-unite-symbole', {
      critere: 'Le montant retenu vaut 10 €.'
    })
    // (b4) E7 : « Siege… » n'est plus lu comme la conditionnelle « si »
    const sensB4 = juger('sens-b-tete-accentuee', {
      enonce: 'Siège du salarié affiché à côté du nom dans la liste.'
    })

    const cas = [
      ['(a) E8 -- le mot accentue n\'est plus decoupe : PASS sur « r[e]elle »',
        sensA.code === 0 && sensA.statut('E8') === 'PASS'],
      ['(a) E8 -- temoin : le pronom NU echoue toujours (FAIL nommant le pronom)',
        sensATemoin.code === 1 && sensATemoin.statut('E8') === 'FAIL' &&
        sensATemoin.message('E8').includes('elle')],
      ['(b) E8 -- pronoms au bord accentue enfin atteints (« [c]a », « celle-l[a] »)',
        sensB1.statut('E8') === 'FAIL' && sensB1.message('E8').includes('ça') &&
        sensB1.message('E8').includes('celle-là')],
      ['(b) E4 -- terme subjectif au bord accentue enfin attrape (« de qualit[e] »)',
        sensB2.statut('E4') === 'FAIL' && sensB2.message('E4').includes('de qualité')],
      ['(b) E3 -- unite symbole enfin reconnue comme chiffre (« 10 EUR »)',
        sensB3.code === 0 && sensB3.statut('E3') === 'PASS' &&
        sensB3.message('E3').includes('chiffré')],
      ['(b) E7 -- « Si[e]ge… » n\'est plus lu comme la conditionnelle « si »',
        sensB4.code === 0 && sensB4.statut('E7') === 'PASS']
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-0799, fixtures ephemeres, 2 sens)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-3121 : EA6 admet les termes de SENS TECHNIQUE, jamais un refus metier ----
// Constat du retour Produit-82 (06/12/2026), recidive du 10/11/2026 sur ENF-10 : EA6 se
// declenchait sur « plafond » (borne BUDGETAIRE) et sur « refus » (CODE de reponse) dans trois
// exigences, et le redacteur les reformulait pour faire taire la regle. La decision (R-58,
// 07/12/2026) : EA6 admet des exceptions de sens technique -- le terme employe comme grandeur
// ou comme code de reponse --, pas comme refus metier sans contrepartie. Deux sens, sur la
// verte EARS : une exigence ajoutee par cas, EA6 lu sur elle seule.
//   ROUGE avant correctif / VERT apres -- grandeur budgetaire et code de reponse : SANS_OBJET ;
//   VERT avant ET apres -- le refus metier nu, la borne de QUANTITE (« plafond de 10
//   documents », le cas Approval de la fixture rouge), un vrai refus a cote d'un plafond
//   budgetaire : FAIL ; et le meme refus pourvu de sa contrepartie : PASS.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf3121-'))
  try {
    const base = JSON.parse(readFileSync(EARS_VERTE, 'utf8'))
    const juger = (nom, { enonce, critere }) => {
      const ref = JSON.parse(JSON.stringify(base))
      ref.exigences.push({ ...ref.exigences[0], id: 'EA-T21', enonce, critere })
      delete ref.exigences[ref.exigences.length - 1].patron_ears
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + '\n')
      const r = lancer('oracle-ears.mjs', [chemin])
      const ea6 = (r.rapport?.constats ?? []).find(c => c.regle === 'EA6' && String(c.ou).includes('EA-T21'))
      return { statut: ea6?.statut, message: ea6?.message ?? '', brut: r.brut }
    }

    const grandeur = juger('grandeur-euros', {
      enonce: 'Le plafond mensuel est de 50 €.',
      critere: 'La configuration du projet porte la valeur 50 € pour ce montant mensuel.'
    })
    const budgetaire = juger('plafond-budgetaire', {
      enonce: 'Le plafond budgétaire annuel est porté dans la configuration du projet.',
      critere: 'La configuration du projet contient le plafond budgétaire annuel.'
    })
    const codeReponse = juger('code-de-refus', {
      enonce: "L'API répond avec le code de refus HTTP 403 lorsque le jeton est absent.",
      critere: 'La réponse porte le statut 403.'
    })
    const refusNu = juger('refus-metier-nu', {
      enonce: 'Le système refuse tout document de plus de 100 Mo.',
      critere: 'Un document de plus de 100 Mo est refusé.'
    })
    const plafondQuantite = juger('plafond-de-quantite', {
      enonce: 'Le plafond est de 10 documents par demande.',
      critere: 'Un onzième document de la demande est écarté.'
    })
    const melange = juger('plafond-budgetaire-et-refus', {
      enonce: 'Le plafond mensuel est de 50 €, et le système refuse toute commande au-delà.',
      critere: 'Une commande au-delà du plafond mensuel est refusée.'
    })
    const pourvu = juger('refus-pourvu', {
      enonce: 'Le plafond mensuel est de 50 €, et le système refuse toute commande au-delà.',
      critere: "Le refus affiche le message « plafond atteint » avec le geste indiqué : demander un relèvement, sous un code de motif propre à cette cause."
    })

    const cas = [
      ['ROUGE->VERT : « plafond mensuel de 50 EUR » (grandeur) ne declenche plus EA6',
        grandeur.statut === 'SANS_OBJET'],
      ['ROUGE->VERT : « plafond budgetaire » (qualifie) ne declenche plus EA6',
        budgetaire.statut === 'SANS_OBJET'],
      ['ROUGE->VERT : « code de refus HTTP 403 » (code de reponse) ne declenche plus EA6',
        codeReponse.statut === 'SANS_OBJET'],
      ['VERT : un refus metier sans contrepartie echoue toujours (FAIL, reponses nommees)',
        refusNu.statut === 'FAIL' && refusNu.message.includes("message vu par l'utilisateur")],
      ['VERT : la borne de QUANTITE « plafond de 10 documents » echoue toujours',
        plafondQuantite.statut === 'FAIL'],
      ['VERT : un vrai refus a cote d\'un plafond budgetaire echoue toujours',
        melange.statut === 'FAIL'],
      ['VERT : le meme refus pourvu de son message, son geste et sa cause PASSE',
        pourvu.statut === 'PASS']
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-ears.mjs (branche TF-3121, fixtures ephemeres, 2 sens)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      for (const [nom, j] of Object.entries({ grandeur, budgetaire, codeReponse, refusNu, plafondQuantite, melange, pourvu })) {
        console.log(`         ${nom} : ${j.statut} ${j.message.slice(0, 120)}`)
      }
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2283 : E8 exempte un litteral CITE, jamais le pronom nu -----------------
// Constat de TF-2226 : un critere qui cite l'attendu Cloudflare `always_use_https = on` etait
// refuse (« absolus/pronoms non vérifiables : on »), la valeur d'API etant lue comme le pronom
// indefini. La regle retire desormais un passage cite (accents graves, guillemets droits,
// typographiques « “ ” » ou francais « « » ») AVANT lecture. Deux sens, sur la VERTE partagee :
//   VERT  -- le litteral cite passe, sous chacune des quatre formes de citation ;
//   ROUGE -- le pronom nu (« On verifie que… »), l'absolu nu et le litteral NON ferme echouent
//            toujours : sans eux, on aurait eteint la regle au lieu de l'exempter.
// Fixtures ephemeres derivees de la VERTE (une seule exigence change), comme TF-0799.
// TF-2291 borne l'exemption aux LITTERAUX : une phrase entiere mise entre guillemets (plus de
// 4 mots, ou un pronom en position de sujet) est lue par E8, la valeur d'API citee reste exemptee.
//   VERT  -- la valeur d'API seule (« "on" »), et un passage de 4 mots sans pronom sujet ;
//   ROUGE -- « Elle est affichee » (pronom sujet, 3 mots), « Si on clique » (pronom non initial),
//            et un passage de 5 mots a absolu, sous les guillemets droits, typographiques et francais.
// TF-2569 etend la borne aux accents graves, qui etaient exemptes sans borne : une phrase entiere
// entre accents graves est lue par E8, l'identifiant et le chemin restent exemptes.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2283-'))
  try {
    const base = JSON.parse(readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    const juger = (nom, critere) => {
      const ref = JSON.parse(JSON.stringify(base))
      ref.exigences.find(e => e.id === 'E-001').critere = critere
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + '\n')
      const r = lancer('oracle-exigences.mjs', [chemin])
      const surE001 = (r.rapport?.constats ?? []).filter(c => String(c.ou).includes('E-001'))
      return {
        code: r.code,
        statut: (regle) => surE001.find(c => c.regle === regle)?.statut,
        message: (regle) => surE001.find(c => c.regle === regle)?.message ?? ''
      }
    }
    const verts = {
      'accents-graves': 'Le réglage `always_use_https = on` est présent dans la zone.',
      'guillemets-droits': 'Le réglage "always_use_https = on" est présent dans la zone.',
      'guillemets-typographiques': 'Le réglage “always_use_https = on” est présent dans la zone.',
      'guillemets-francais': 'Le réglage « always_use_https = on » est présent dans la zone.'
    }
    const jugesVerts = Object.entries(verts).map(([nom, c]) => [nom, juger(`vert-${nom}`, c)])
    const pronomNu = juger('rouge-pronom-nu', 'On vérifie que le réglage est présent dans la zone.')
    const pronomAuxCotes = juger('rouge-pronom-aux-cotes',
      'On vérifie que `always_use_https = on` est présent dans la zone.')
    const absoluNu = juger('rouge-absolu-nu',
      'Le réglage `always_use_https = on` est toujours présent dans la zone.')
    const nonFerme = juger('rouge-non-ferme',
      'Le réglage `always_use_https = on est présent dans la zone.')
    // TF-2291 : l'exemption se borne aux litteraux.
    const valeurSeule = juger('vert-valeur-seule', 'Le réglage "on" est présent dans la zone.')
    const borneHaute = juger('vert-quatre-mots', 'Le réglage « est toujours actif ici » est présent dans la zone.')
    const phrasesRouges = Object.entries({
      'guillemets-droits': 'Le message "Elle est affichée" est présent dans la zone.',
      'guillemets-typographiques': 'Le message “Elle est affichée” est présent dans la zone.',
      'guillemets-francais': 'Le message « Elle est affichée » est présent dans la zone.'
    }).map(([nom, c]) => [nom, juger(`rouge-phrase-${nom}`, c)])
    const pronomNonInitial = juger('rouge-pronom-non-initial',
      'Le message « Si on clique » est présent dans la zone.')
    const phraseLongue = juger('rouge-phrase-longue',
      'Le message « Le réglage est toujours actif » est présent dans la zone.')
    // TF-2569 : la meme borne vaut sous les accents graves (litteral court exempte, phrase lue).
    const backtickIdentifiant = juger('vert-backtick-identifiant',
      'Le champ `ON_DELETE` est présent dans la zone.')
    const backtickChemin = juger('vert-backtick-chemin',
      'Le fichier `src/on/elle.mjs` est présent dans la zone.')
    const backtickPhrasesRouges = Object.entries({
      'pronom-sujet': ['Le message `Elle est affichée` est présent dans la zone.', /: elle$/],
      'absolu-7-mots': ['Le message `Tous les champs sont vérifiés à la saisie` est présent dans la zone.', /: tous$/],
      'pronom-nu-long': ['Le message `On vérifie que le champ est présent à la saisie` est présent dans la zone.', /: on$/]
    }).map(([nom, [c, motif]]) => [nom, juger(`rouge-backtick-${nom}`, c), motif])

    const cas = [
      ['VERT -- TF-2291 : la valeur d\'API citee seule (« "on" ») reste exemptee',
        valeurSeule.code === 0 && valeurSeule.statut('E8') === 'PASS'],
      ['VERT -- TF-2291 : un passage de 4 mots sans pronom sujet reste un litteral (borne haute)',
        borneHaute.code === 0 && borneHaute.statut('E8') === 'PASS'],
      ['VERT -- TF-2569 : un identifiant entre accents graves (`ON_DELETE`) reste exempte',
        backtickIdentifiant.code === 0 && backtickIdentifiant.statut('E8') === 'PASS'],
      ['VERT -- TF-2569 : un chemin entre accents graves (`src/on/elle.mjs`) reste exempte',
        backtickChemin.code === 0 && backtickChemin.statut('E8') === 'PASS'],
      ...backtickPhrasesRouges.map(([nom, r, motif]) => [
        `ROUGE -- TF-2569 : une phrase entiere entre accents graves echoue (${nom}, FAIL nommant le mot refuse)`,
        r.code === 1 && r.statut('E8') === 'FAIL' && motif.test(r.message('E8'))]),
      ...phrasesRouges.map(([nom, r]) => [
        `ROUGE -- TF-2291 : la phrase « Elle est affichee » entre guillemets echoue (${nom}, FAIL nommant « elle »)`,
        r.code === 1 && r.statut('E8') === 'FAIL' && /: elle$/.test(r.message('E8'))]),
      ['ROUGE -- TF-2291 : un pronom non initial (« Si on clique ») n\'est pas une valeur d\'affectation',
        pronomNonInitial.code === 1 && pronomNonInitial.statut('E8') === 'FAIL' &&
        /: on$/.test(pronomNonInitial.message('E8'))],
      ['ROUGE -- TF-2291 : un passage de 5 mots depasse la borne (FAIL nommant « toujours »)',
        phraseLongue.code === 1 && phraseLongue.statut('E8') === 'FAIL' &&
        phraseLongue.message('E8').includes('toujours')],
      ...jugesVerts.map(([nom, r]) => [
        `VERT -- E8 admet le litteral cite (${nom}) : PASS et recette entiere verte`,
        r.code === 0 && r.statut('E8') === 'PASS']),
      ['ROUGE -- le pronom NU « On verifie que… » echoue toujours (FAIL nommant « on »)',
        pronomNu.code === 1 && pronomNu.statut('E8') === 'FAIL' &&
        /: on$/.test(pronomNu.message('E8'))],
      ['ROUGE -- le litteral cite n\'abrite pas le pronom nu a ses cotes (FAIL nommant « on »)',
        pronomAuxCotes.code === 1 && pronomAuxCotes.statut('E8') === 'FAIL' &&
        /: on$/.test(pronomAuxCotes.message('E8'))],
      ['ROUGE -- l\'absolu NU « toujours » echoue toujours a cote d\'un litteral cite',
        absoluNu.code === 1 && absoluNu.statut('E8') === 'FAIL' &&
        absoluNu.message('E8').includes('toujours')],
      ['ROUGE -- un accent grave NON ferme n\'exempte rien (le « on » reste refuse)',
        nonFerme.code === 1 && nonFerme.statut('E8') === 'FAIL' &&
        /: on$/.test(nonFerme.message('E8'))]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-2283, fixtures ephemeres, 2 sens)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0811 : S4 juge, et l'ecart explicite a un lieu ou s'ecrire ---------------
// TF-0804 avait pose S4 en avertissement NON BLOQUANT, pour une seule raison : EXIGENCES.json
// n'offrait aucun champ ou porter l'ecart explicite d'un candidat d'office -- un FAIL aurait
// accuse un referentiel dont l'ecart est legitime, et l'oubli restait indiscernable de la
// decision. Le champ racine `ecarts_surface_implicite` comble ce trou ; la regle devient
// jugeante, ce qui oblige a prouver QUATRE etats plus les DEUX facons dont un ecart ne tient
// pas. Sans ces temoins, S4 redeviendrait une regle qui ne discrimine rien :
//   1. surface web + candidat present, AUCUN champ d'ecart   -> PASS (referentiel anterieur)
//   2. surface web + candidat absent + ecart valide          -> PASS, message « [ECARTE] »
//   3. surface web + candidat absent + aucun ecart           -> FAIL, le candidat NOMME
//   4. aucune surface web                                    -> PASS motive, un seul constat
//   5. ecart au motif trop court (< 20 caracteres)           -> FAIL (temoin : le motif est lu)
//   6. ecart designant un element hors de la liste close     -> FAIL (temoin : la cle est lue)
// Le candidat mis en jeu est la 404 : tous les autres candidats de la liste close sont
// enumeres dans la fixture, ce qui ISOLE la mesure sur un seul d'entre eux.
// Fixtures ephemeres, comme TF-0114 et TF-0799.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0811-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-03', type: 'parcours', libelle: 'Onboarding de première connexion' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      // TF-0874 : les deux candidats entres apres coup dans la liste close. Ils sont dans la
      // BASE, et non en jeu, pour la meme raison que les neuf autres -- la mesure de CETTE
      // branche porte sur la 404 SEULE, et un candidat absent de la base la brouillerait.
      { id: 'S-12', type: 'point-entree', libelle: 'Lien public partageable du compte client' },
      { id: 'S-13', type: 'objet', libelle: "Compte d'essai vide" },
      // TF-1908 : les trois candidats conditionnels, dans la BASE pour la meme raison.
      { id: 'S-14', type: 'regle', libelle: 'Consentement aux traceurs' },
      { id: 'S-15', type: 'point-entree', libelle: 'Politique de confidentialité' },
      { id: 'S-16', type: 'objet', libelle: 'Aperçu de partage des pages publiques' },
      // TF-2120 : les trois candidats neufs, dans la BASE pour la meme raison.
      ...NEUFS_TF2120
    ]
    const PAGE_404 = { id: 'S-17', type: 'point-entree', libelle: 'Page 404 par langue' }
    const LOT_NUIT = { id: 'S-01', type: 'point-entree', libelle: 'Import de nuit du fichier fournisseur' }
    const ECART_VALIDE = {
      element: 'page-404',
      motif: 'le routeur de la plateforme possede deja sa page d\'erreur par langue : c\'est lui qui la sert, pas le produit',
      decide_par: DECIDEUR_REF,
      date: '2026-09-05'
    }

    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-0811 (surface implicite : l\'ecart explicite)',
        besoins: [{ id: 'B-01', enonce: 'Un visiteur doit atteindre le produit depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-0811' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }

    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s4 = (r.rapport?.constats ?? []).filter(c => c.regle === 'S4')
      return {
        code: r.code,
        s4,
        fails: s4.filter(c => c.statut === 'FAIL'),
        sur: (fragment) => s4.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const complet = jouer('1-candidat-present', referentiel([...BASE, PAGE_404]))
    const ecarte = jouer('2-ecart-valide', referentiel(BASE, [ECART_VALIDE]))
    const oubli = jouer('3-aucun-ecart', referentiel(BASE))
    const sansWeb = jouer('4-sans-surface-web', referentiel([LOT_NUIT]))
    const motifCourt = jouer('5-motif-trop-court',
      referentiel(BASE, [{ ...ECART_VALIDE, motif: 'pas utile' }]))
    const cleInconnue = jouer('6-element-hors-liste',
      referentiel(BASE, [{ ...ECART_VALIDE, element: 'page-quatre-cent-quatre' }]))

    // Le sceau de la vue derivee : la fixture VERTE dediee porte son CADRAGE-DESIGN.md
    // regenere, champ `ecarts_surface_implicite` compris. Une vue qui ne porterait pas le
    // champ neuf serait indetectable ici -- c'est T3, sur l'empreinte de la source, qui le dit.
    const sceau = lancer('oracle-tracabilite.mjs',
      [join(SURFIMP_VERTE, 'EXIGENCES.json'), '--vue', join(SURFIMP_VERTE, 'CADRAGE-DESIGN.md')])
    const t3 = (sceau.rapport?.constats ?? []).find(c => c.regle === 'T3')
    const vueCadrage = readFileSync(join(SURFIMP_VERTE, 'CADRAGE-DESIGN.md'), 'utf8')

    const cas = [
      ['1. candidat present, aucun champ d\'ecart -> PASS (referentiel anterieur au champ)',
        complet.code === 0 && complet.fails.length === 0 && complet.s4.length === 19],
      ['2. candidat absent + ecart valide -> PASS imprime « [ECARTE] »',
        ecarte.code === 0 && ecarte.fails.length === 0 &&
        (ecarte.sur('page-404')?.message ?? '').includes('[ÉCARTÉ]')],
      ['3. candidat absent + aucun ecart -> FAIL, le candidat NOMME',
        oubli.code === 1 && oubli.fails.length === 1 &&
        oubli.fails[0].message.includes('Page 404 par langue')],
      ['4. aucune surface web -> PASS motive, un seul constat S4',
        sansWeb.code === 0 && sansWeb.s4.length === 1 &&
        sansWeb.s4[0].message.includes('n\'est pas due')],
      ['5. ecart au motif trop court -> FAIL nommant `motif`',
        motifCourt.code === 1 && motifCourt.fails.length === 1 &&
        motifCourt.fails[0].message.includes('motif')],
      ['6. ecart hors liste close -> FAIL sur l\'ecart ET sur le candidat reste nu',
        cleInconnue.code === 1 && cleInconnue.fails.length === 2],
      ['7. vue derivee regeneree sur la fixture verte : T3 PASS et le champ y figure',
        sceau.code === 0 && t3?.statut === 'PASS' &&
        vueCadrage.includes('ecarts_surface_implicite') &&
        vueCadrage.includes('accessibilite-rgaa')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-0811, fixtures ephemeres, 4 etats + 2 temoins)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${complet.code} 2=${ecarte.code} 3=${oubli.code} ` +
        `4=${sansWeb.code} 5=${motifCourt.code} 6=${cleInconnue.code} 7=${sceau.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}


// --- branche TF-0874 : les deux candidats que la liste close n'avait pas ------------------
// Mesure du 06/09/2026, sur un produit reel : une enumeration de 58 elements et 73 exigences
// TOUTES PASS n'avait propose ni le partage du lien client depuis l'administration, ni des
// comptes d'essai vides pour le commanditaire. Deux retours humains successifs (lots 20260906b
// et 20260906c) ont du les faire entrer en RUN DE VERSION -- E-074 et E-075, apres la MEP. Le
// profil est celui de la 404 (TF-0804) : l'oubli reste indiscernable de la decision tant que la
// liste close ne porte pas le candidat. Quatre etats, la 404 et les neuf autres candidats
// restant PRESENTS dans la base pour que la mesure porte sur ces deux-la SEULS :
//   1. les deux candidats presents                    -> PASS, 19 constats S4 (13 avant TF-1908, 16 avant TF-2120)
//   2. les deux absents, aucun ecart                  -> FAIL, les DEUX candidats NOMMES
//                                                        (la mesure du 06/09, cette fois jugee)
//   3. les deux absents + ecarts mono-tenant valides  -> PASS, deux messages « [ECARTE] »
//   4. UN SEUL absent (temoin d'isolation)            -> FAIL nommant le seul absent, pas l'autre
// Fixtures ephemeres, comme la branche TF-0811 dont celle-ci reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0874-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-03', type: 'parcours', libelle: 'Onboarding de première connexion' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      { id: 'S-12', type: 'point-entree', libelle: 'Page 404 par langue' },
      // TF-1908 : les trois candidats conditionnels, dans la BASE pour que la mesure de cette
      // branche porte sur le lien public partageable et les comptes d'essai SEULS.
      { id: 'S-15', type: 'regle', libelle: 'Consentement aux traceurs' },
      { id: 'S-16', type: 'point-entree', libelle: 'Politique de confidentialité' },
      { id: 'S-17', type: 'objet', libelle: 'Aperçu de partage des pages publiques' },
      ...NEUFS_TF2120
    ]
    const LIEN = { id: 'S-13', type: 'point-entree', libelle: "Lien public partageable de l'espace client" }
    const ESSAI = { id: 'S-14', type: 'objet', libelle: "Compte d'essai vide du commanditaire" }
    const ECART = (element, motif) => ({
      element,
      motif,
      decide_par: DECIDEUR_REF,
      date: '2026-09-08'
    })
    const ECARTS_MONO_TENANT = [
      ECART('lien-public-partageable',
        'produit mono-tenant : une seule instance pour un seul client, aucun espace client a partager'),
      ECART('comptes-essai',
        'produit mono-tenant livre peuple des donnees du client : aucun espace vide n\'est creable')
    ]

    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-0874 (lien public partageable, comptes d\'essai)',
        besoins: [{ id: 'B-01', enonce: 'Un visiteur doit atteindre le produit depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-0874' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }

    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s4 = (r.rapport?.constats ?? []).filter(c => c.regle === 'S4')
      return {
        code: r.code,
        s4,
        fails: s4.filter(c => c.statut === 'FAIL'),
        sur: (fragment) => s4.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const presents = jouer('1-deux-candidats-presents', referentiel([...BASE, LIEN, ESSAI]))
    const oubli = jouer('2-la-mesure-du-06-09', referentiel(BASE))
    const ecartes = jouer('3-ecarts-mono-tenant', referentiel(BASE, ECARTS_MONO_TENANT))
    const unSeul = jouer('4-temoin-isolation', referentiel([...BASE, LIEN]))

    const cas = [
      ['1. les deux candidats presents -> PASS, 19 constats S4 (la liste close en compte 19)',
        presents.code === 0 && presents.fails.length === 0 && presents.s4.length === 19],
      ['2. la mesure du 06/09 : les deux absents, aucun ecart -> FAIL, les DEUX candidats NOMMES',
        oubli.code === 1 && oubli.fails.length === 2 &&
        oubli.fails.some(c => c.message.includes('Lien public partageable')) &&
        oubli.fails.some(c => c.message.includes('Comptes d\'essai vides'))],
      ['3. les deux absents + ecarts mono-tenant valides -> PASS, deux « [ECARTE] »',
        ecartes.code === 0 && ecartes.fails.length === 0 &&
        (ecartes.sur('lien-public-partageable')?.message ?? '').includes('[ÉCARTÉ]') &&
        (ecartes.sur('comptes-essai')?.message ?? '').includes('[ÉCARTÉ]')],
      ['4. temoin d\'isolation : un seul absent -> FAIL nommant CE candidat, pas l\'autre',
        unSeul.code === 1 && unSeul.fails.length === 1 &&
        unSeul.fails[0].message.includes('Comptes d\'essai vides')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-0874, fixtures ephemeres, 3 etats + 1 temoin)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${presents.code} 2=${oubli.code} ` +
        `3=${ecartes.code} 4=${unSeul.code} ; fails : 2=${oubli.fails.length} 4=${unSeul.fails.length}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1908 : les trois candidats CONDITIONNELS de la liste close ----------------
// Mesure du 19/10/2026 (etude d'opportunite 20261019j, check-list avant mise en ligne) : sur 24
// elements d'un site pret a lancer compares a l'existant, 5 n'etaient couverts par rien, dont le
// consentement aux traceurs, la politique de confidentialite et l'apercu de partage. Aucune des
// treize cles de S4 ne les portait : l'oubli etait indiscernable de la decision. Profil de la 404
// (TF-0804) et du lien public partageable (TF-0874). Les treize autres candidats restent PRESENTS
// dans la base pour que la mesure porte sur ces trois-la SEULS :
//   1. les trois candidats presents                    -> PASS, 19 constats S4
//   2. les trois absents, aucun ecart                  -> FAIL, les TROIS candidats NOMMES
//   3. les trois absents + ecarts d'un produit interne -> PASS, trois « [ECARTE] » -- c'est le
//                                                         REMEDE que le message du FAIL propose
//                                                         (TF-1013), joue et tenu
//   4. UN SEUL absent (temoin d'isolation)             -> FAIL nommant le seul absent, pas les autres
//   5. ecart d'une cle neuve au motif trop court       -> FAIL nommant `motif` (temoin : la cle
//                                                         neuve est lue par le contrat commun)
// Fixtures ephemeres, comme les branches TF-0811 et TF-0874 dont celle-ci reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf1908-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-03', type: 'parcours', libelle: 'Onboarding de première connexion' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      { id: 'S-12', type: 'point-entree', libelle: 'Page 404 par langue' },
      { id: 'S-13', type: 'point-entree', libelle: "Lien public partageable de l'espace client" },
      { id: 'S-14', type: 'objet', libelle: "Compte d'essai vide du commanditaire" },
      ...NEUFS_TF2120
    ]
    const TRACEURS = { id: 'S-15', type: 'regle', libelle: "Consentement aux traceurs et mesure d'audience" }
    const CONFIDENTIALITE = { id: 'S-16', type: 'point-entree', libelle: 'Politique de confidentialité' }
    const APERCU = { id: 'S-17', type: 'objet', libelle: 'Aperçu de partage : titre, description et image' }
    const ECART = (element, motif) => ({
      element,
      motif,
      decide_par: DECIDEUR_REF,
      date: '2026-10-19'
    })
    const ECARTS_PRODUIT_INTERNE = [
      ECART('traceurs-consentement',
        'produit interne sans mesure d\'audience ni traceur tiers : seuls des temoins de session necessaires'),
      ECART('politique-confidentialite',
        'produit interne : l\'information des collaborateurs releve de la notice de l\'entreprise'),
      ECART('apercu-partage',
        'produit interne derriere authentification : aucune page publique, donc aucun apercu a produire')
    ]

    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-1908 (traceurs et consentement, confidentialite, apercu de partage)',
        besoins: [{ id: 'B-01', enonce: 'Un visiteur doit atteindre le produit depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-1908' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }

    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s4 = (r.rapport?.constats ?? []).filter(c => c.regle === 'S4')
      return {
        code: r.code,
        s4,
        fails: s4.filter(c => c.statut === 'FAIL'),
        sur: (fragment) => s4.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const presents = jouer('1-trois-presents', referentiel([...BASE, TRACEURS, CONFIDENTIALITE, APERCU]))
    const oubli = jouer('2-la-mesure-du-19-10', referentiel(BASE))
    const ecartes = jouer('3-ecarts-produit-interne', referentiel(BASE, ECARTS_PRODUIT_INTERNE))
    const unSeul = jouer('4-temoin-isolation', referentiel([...BASE, TRACEURS, CONFIDENTIALITE]))
    const motifCourt = jouer('5-motif-court', referentiel([...BASE, TRACEURS, CONFIDENTIALITE],
      [ECART('apercu-partage', 'pas de page')]))

    const cas = [
      ['1. les trois candidats presents -> PASS, 19 constats S4 (la liste close en compte 19)',
        presents.code === 0 && presents.fails.length === 0 && presents.s4.length === 19],
      ['2. la mesure du 19/10 : les trois absents, aucun ecart -> FAIL, les TROIS candidats NOMMES',
        oubli.code === 1 && oubli.fails.length === 3 &&
        oubli.fails.some(c => c.message.includes('Traceurs et consentement')) &&
        oubli.fails.some(c => c.message.includes('Politique de confidentialité')) &&
        oubli.fails.some(c => c.message.includes('Aperçu de partage'))],
      ['3. remede du FAIL joue : trois ecarts d\'un produit interne -> PASS, trois « [ECARTE] »',
        ecartes.code === 0 && ecartes.fails.length === 0 &&
        ['traceurs-consentement', 'politique-confidentialite', 'apercu-partage']
          .every(cle => (ecartes.sur(cle)?.message ?? '').includes('[ÉCARTÉ]'))],
      ['4. temoin d\'isolation : un seul absent -> FAIL nommant CE candidat, pas les deux autres',
        unSeul.code === 1 && unSeul.fails.length === 1 &&
        unSeul.fails[0].message.includes('Aperçu de partage')],
      ['5. ecart d\'une cle neuve au motif trop court -> FAIL nommant `motif`',
        motifCourt.code === 1 && motifCourt.fails.length === 1 &&
        motifCourt.fails[0].message.includes('motif')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-1908, trois candidats conditionnels, fixtures ephemeres, 3 etats + 2 temoins)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${presents.code} 2=${oubli.code} 3=${ecartes.code} ` +
        `4=${unSeul.code} 5=${motifCourt.code} ; fails : 2=${oubli.fails.length} ` +
        `4=${unSeul.fails.length} 5=${motifCourt.fails.length}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1655 : S5, la surface implicite d'un REGISTRE -----------------------------
// Mesure du 12/10/2026 sur un produit reel : un hub tenant le registre des projets, 219
// exigences, aucune pour la vue transverse, la comparaison ni l'inventaire hierarchique. Le
// commanditaire les a demandees apres coup : 13 exigences en run de version. S5 propose ces trois
// candidats d'office des qu'un `objet` est un registre. Regle NEUVE opposable a des referentiels
// deja scelles : elle AVERTIT (SANS_OBJET, exit inchange), meme idiome que C5 et E11. Aucune
// surface web dans la base, pour que S4 rende son seul PASS motive et ne brouille rien :
//   1. registre + les trois candidats presents          -> 3 PASS, exit 0
//   2. registre + aucun candidat (la mesure du 12/10)   -> 3 avertissements NOMMES, exit 0
//   3. registre + trois ecarts valides                  -> 3 PASS « [ECARTE] », S4 n'accuse rien
//   4. ecart au motif trop court                        -> avertissement nommant `motif`
//   5. aucun objet registre (« catalogue » en parcours) -> 1 PASS motive, le bloc n'est pas du
//   6. temoin d'isolation : un seul absent              -> 1 avertissement, ce candidat-la
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf1655-'))
  try {
    const REGISTRE = { id: 'S-01', type: 'objet', libelle: 'Registre des projets' }
    const FICHE = { id: 'S-02', type: 'point-entree', libelle: "Fiche d'un projet" }
    const TRANSVERSE = { id: 'S-03', type: 'point-entree', libelle: 'Vue transverse : un attribut pour tous les projets' }
    const COMPARER = { id: 'S-04', type: 'parcours', libelle: 'Comparer deux projets ou plus' }
    const ARBRE = { id: 'S-05', type: 'point-entree', libelle: "Arborescence des ressources d'un projet et leur architecture" }
    const ECART = (element, motif) => ({ element, motif, decide_par: DECIDEUR_REF, date: '2026-10-14' })
    const ECARTS = [
      ECART('vue-transverse', 'le registre ne porte que dix projets, tous lus depuis leur fiche'),
      ECART('comparaison', 'les projets ne partagent aucun attribut comparable entre eux'),
      ECART('inventaire-hierarchique', 'un projet ne porte aucune ressource : le registre est plat')
    ]
    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-1655 (surface implicite d\'un registre)',
        besoins: [{ id: 'B-01', enonce: 'Retrouver un projet du registre.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-1655' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const c = r.rapport?.constats ?? []
      const s5 = c.filter(x => x.regle === 'S5')
      return {
        code: r.code,
        s5,
        avert: s5.filter(x => x.statut === 'SANS_OBJET'),
        fails: c.filter(x => x.statut === 'FAIL'),
        sur: (fragment) => s5.find(x => `${x.ou} ${x.message}`.includes(fragment))
      }
    }

    const presents = jouer('1-trois-presents', referentiel([REGISTRE, FICHE, TRANSVERSE, COMPARER, ARBRE]))
    const oubli = jouer('2-la-mesure-du-12-10', referentiel([REGISTRE, FICHE]))
    const ecartes = jouer('3-trois-ecarts', referentiel([REGISTRE, FICHE], ECARTS))
    const motifCourt = jouer('4-motif-court', referentiel([REGISTRE, FICHE, TRANSVERSE, COMPARER],
      [ECART('inventaire-hierarchique', 'registre plat')]))
    const sansRegistre = jouer('5-sans-registre', referentiel([
      { id: 'S-01', type: 'parcours', libelle: 'Gestion du catalogue' }, FICHE]))
    const unSeul = jouer('6-temoin-isolation', referentiel([REGISTRE, FICHE, TRANSVERSE, ARBRE]))

    const cas = [
      ['1. registre + trois candidats presents -> 3 PASS, exit 0',
        presents.code === 0 && presents.s5.length === 3 && presents.s5.every(x => x.statut === 'PASS')],
      ['2. la mesure du 12/10 : registre sans aucun candidat -> 3 avertissements NOMMES, exit 0 (non bloquant)',
        oubli.code === 0 && oubli.avert.length === 3 &&
        ['Vue transverse', 'Comparaison', 'Inventaire hi'].every(n => oubli.avert.some(x => x.message.includes(n)))],
      ['3. trois ecarts valides -> 3 PASS « [ECARTE] », et S4 n\'accuse aucun de ces ecarts',
        ecartes.code === 0 && ecartes.fails.length === 0 &&
        ecartes.s5.every(x => x.statut === 'PASS' && x.message.includes('[ÉCARTÉ]'))],
      ['4. ecart au motif trop court -> avertissement nommant `motif`, exit 0',
        motifCourt.code === 0 && motifCourt.avert.length === 1 &&
        motifCourt.avert[0].message.includes('motif')],
      ['5. aucun objet registre (« catalogue » en parcours) -> 1 PASS motive',
        sansRegistre.code === 0 && sansRegistre.s5.length === 1 && sansRegistre.s5[0].statut === 'PASS' &&
        sansRegistre.s5[0].message.includes('n\'est pas due')],
      ['6. temoin d\'isolation : un seul absent -> 1 avertissement, CE candidat',
        unSeul.code === 0 && unSeul.avert.length === 1 && unSeul.avert[0].message.includes('Comparaison')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-1655, S5 registre, fixtures ephemeres, 2 sens + temoins)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${presents.code} 2=${oubli.code} 3=${ecartes.code} ` +
        `4=${motifCourt.code} 5=${sansRegistre.code} 6=${unSeul.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2253 : S6, la cle `parcours` d'EXIGENCES.json (parcours x role) ------------
// Fait (campagne du 06/11/2026, TF-2207 de forge-tests) : forge-tests exige un e2e par case
// parcours x role declaree par la cle `parcours` du referentiel. Aucune etape de la conception
// ne l'ecrivait : sans elle, le pan « n'exige rien de plus qu'avant » et la case manquante est
// invisible. S6 confronte les elements de surface de type `parcours` a cette cle. Regle NEUVE
// opposable a des referentiels deja scelles : une cle ABSENTE avertit (SANS_OBJET, exit inchange,
// meme idiome que S5, C5 et T6) ; une cle PRESENTE mais fausse echoue, parce que le referentiel a
// alors choisi de la declarer. Convention lue chez forge-tests (personas.parcours_declares) :
// une entree est un nom, ou { nom, roles } ; `id` en alias. Etats joues :
//   1. cle complete, roles tous connus                  -> 2 PASS, exit 0
//   2. cle absente (l'etat d'avant TF-2253)             -> 2 avertissements NOMMES, exit 0
//   3. un parcours sans entree                          -> FAIL qui le nomme, exit 1
//   4. entree sans `roles` alors que la surface en a    -> FAIL qui le nomme, exit 1
//   5. role qui n'est pas de la surface                 -> FAIL qui nomme le role, exit 1
//   6. entree qui ne designe aucun parcours de surface  -> FAIL qui la nomme, exit 1
//   7. cle non tableau                                  -> FAIL, exit 1
//   8. surface sans role : une entree sans `roles` tient -> PASS, exit 0
//   9. aucun parcours en surface                        -> 1 PASS motive, exit 0
//  10. remedes joues : cle ecrite (2) et entree ajoutee (3) -> PASS, exit 0
//  11. cle juste, roles de la surface declares nulle part  -> FAIL (forge-tests rendrait NA), puis remede
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2253-'))
  try {
    const OPERATEUR = { id: 'S-01', type: 'role', libelle: 'Opérateur' }
    const APPROBATEUR = { id: 'S-02', type: 'role', libelle: 'Approbateur' }
    const DEMANDE = { id: 'S-03', type: 'parcours', libelle: 'Demande de congé' }
    const VALIDATION = { id: 'S-04', type: 'parcours', libelle: 'Validation de congé' }
    const E_DEMANDE = { id: 'S-03', nom: 'Demande de congé', roles: ['Opérateur', 'Approbateur'] }
    const E_VALIDATION = { id: 'S-04', nom: 'Validation de congé', roles: ['Approbateur'] }
    // `roles` : la cle racine que forge-tests lit pour former des personas (sans elle, son pan
    // parcours-personas rend NA, mesure du 06/11/2026) ; posee d'office, retiree par le cas 11.
    const referentiel = (surface, parcours, { sansRoles = false } = {}) => {
      const ref = {
        projet: 'Fixture TF-2253 (cle parcours)',
        ...(sansRoles ? {} : { roles: surface.filter(s => s.type === 'role').map(s => s.libelle) }),
        besoins: [{ id: 'B-01', enonce: 'Poser et valider un conge.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2253' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (parcours !== undefined) ref.parcours = parcours
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s6 = (r.rapport?.constats ?? []).filter(x => x.regle === 'S6')
      return {
        code: r.code,
        s6,
        avert: s6.filter(x => x.statut === 'SANS_OBJET'),
        fails: s6.filter(x => x.statut === 'FAIL'),
        dit: (x, ...fragments) => fragments.every(f => `${x.ou} ${x.message}`.includes(f))
      }
    }
    const S = [OPERATEUR, APPROBATEUR, DEMANDE, VALIDATION]

    const complet = jouer('1-complet', referentiel(S, [E_DEMANDE, E_VALIDATION]))
    const absente = jouer('2-cle-absente', referentiel(S))
    const manquant = jouer('3-un-parcours-sans-entree', referentiel(S, [E_DEMANDE]))
    const sansRoles = jouer('4-sans-roles', referentiel(S, [E_DEMANDE, { id: 'S-04', nom: 'Validation de congé' }]))
    const roleInconnu = jouer('5-role-inconnu', referentiel(S, [E_DEMANDE, { ...E_VALIDATION, roles: ['Directeur'] }]))
    const orphelin = jouer('6-orphelin', referentiel(S, [E_DEMANDE, E_VALIDATION, { nom: 'Parcours fantôme', roles: ['Opérateur'] }]))
    const nonTableau = jouer('7-non-tableau', referentiel(S, { 'Demande de congé': ['Opérateur'] }))
    const sansRole = jouer('8-sans-role', referentiel([DEMANDE, VALIDATION], ['Demande de congé', { nom: 'Validation de congé' }]))
    const sansParcours = jouer('9-sans-parcours', referentiel([OPERATEUR, APPROBATEUR]))
    const sansPersona = jouer('11-sans-persona', referentiel(S, [E_DEMANDE, E_VALIDATION], { sansRoles: true }))
    const refSansPersona = referentiel(S, [E_DEMANDE, E_VALIDATION], { sansRoles: true })
    refSansPersona.personas = ['Opérateur', { nom: 'Approbateur' }]
    const remedePersona = jouer('11b-remede-personas', refSansPersona)
    // Les remedes sont appliques AUX referentiels en defaut (cas 2 et 3), tels que le message les prescrit.
    const refAbsente = referentiel(S)
    refAbsente.parcours = S.filter(s => s.type === 'parcours').map(s => ({ id: s.id, nom: s.libelle, roles: ['Opérateur', 'Approbateur'] }))
    const refManquant = referentiel(S, [E_DEMANDE])
    refManquant.parcours.push(E_VALIDATION)
    const remedeCle = jouer('10a-remede-cle-ecrite', refAbsente)
    const remedeEntree = jouer('10b-remede-entree-ajoutee', refManquant)

    const cas = [
      ['1. cle complete, roles tous connus -> 2 PASS (un par parcours), exit 0',
        complet.code === 0 && complet.s6.length === 2 && complet.s6.every(x => x.statut === 'PASS')],
      ['2. cle absente -> 2 avertissements qui NOMMENT les parcours, exit 0 (non bloquant)',
        absente.code === 0 && absente.avert.length === 2 &&
        absente.avert.some(x => absente.dit(x, 'Demande de congé')) &&
        absente.avert.some(x => absente.dit(x, 'Validation de congé'))],
      ['3. un parcours sans entree -> FAIL qui le nomme, exit 1',
        manquant.code === 1 && manquant.fails.length === 1 && manquant.dit(manquant.fails[0], 'Validation de congé')],
      ['4. entree sans `roles` alors que la surface en a -> FAIL qui nomme le parcours, exit 1',
        sansRoles.code === 1 && sansRoles.fails.length === 1 && sansRoles.dit(sansRoles.fails[0], 'Validation de congé', 'roles')],
      ['5. role absent de la surface -> FAIL qui nomme le role, exit 1',
        roleInconnu.code === 1 && roleInconnu.fails.length === 1 && roleInconnu.dit(roleInconnu.fails[0], 'Directeur')],
      ['6. entree qui ne designe aucun parcours de surface -> FAIL qui la nomme, exit 1',
        orphelin.code === 1 && orphelin.fails.length === 1 && orphelin.dit(orphelin.fails[0], 'Parcours fantôme')],
      ['7. cle non tableau -> FAIL, exit 1',
        nonTableau.code === 1 && nonTableau.fails.length === 1 && nonTableau.dit(nonTableau.fails[0], 'tableau')],
      ['8. surface sans role : une entree sans `roles` tient -> 2 PASS, exit 0',
        sansRole.code === 0 && sansRole.s6.length === 2 && sansRole.s6.every(x => x.statut === 'PASS')],
      ['9. aucun parcours en surface -> 1 PASS motive, exit 0',
        sansParcours.code === 0 && sansParcours.s6.length === 1 && sansParcours.s6[0].statut === 'PASS' &&
        sansParcours.s6[0].message.includes("n'est pas due")],
      ['10a. remede de 2 joue : la cle ecrite -> plus aucun avertissement, exit 0',
        remedeCle.code === 0 && remedeCle.avert.length === 0 && remedeCle.s6.every(x => x.statut === 'PASS')],
      ['10b. remede de 3 joue : l\'entree ajoutee -> plus aucun FAIL, exit 0',
        remedeEntree.code === 0 && remedeEntree.fails.length === 0],
      ['11. cle `parcours` juste mais roles de la surface declares nulle part -> FAIL qui les nomme, exit 1',
        sansPersona.code === 1 && sansPersona.fails.length === 1 &&
        sansPersona.dit(sansPersona.fails[0], 'Opérateur', 'Approbateur', 'sans objet')],
      ['11b. remede de 11 joue : les roles declares a la cle `personas` (chaine ou objet) -> exit 0',
        remedePersona.code === 0 && remedePersona.fails.length === 0]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-2253, S6 cle parcours, fixtures ephemeres, 2 sens + remedes)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${complet.code} 2=${absente.code} 3=${manquant.code} ` +
        `4=${sansRoles.code} 5=${roleInconnu.code} 6=${orphelin.code} 7=${nonTableau.code} ` +
        `8=${sansRole.code} 9=${sansParcours.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2854 : S7, les fonctions de base de l'outil de reference ----------------------
// Fait (lot Produit-82 du 25/11/2026, RT-48) : la decision D-29 (a) visait des personnes qui se
// passent d'un abonnement aux outils de conversation du marche. La derivation a produit 14
// exigences sans la liste des conversations passees, fonction de base de ces outils ; le porteur
// l'a relevee 12 jours plus tard. Aucune etape n'inventoriait l'outil nomme par l'entrant. S7
// juge la cle racine `outils_de_reference` : chaque fonction de base est RETENUE (un element de
// surface couvert par une exigence) ou ECARTEE (motif, decision humaine referencee, date). Regle
// NEUVE opposable a des referentiels deja scelles : cle absente alors que les besoins parlent de
// remplacer un outil -> avertissement (SANS_OBJET, exit inchange) ; cle presente et fausse -> FAIL
// qui nomme la fonction. Etats joues :
//   1. inventaire complet (4 retenues, 1 ecartee valide)   -> 5 PASS, exit 0
//   2. cle absente, un besoin dit « remplacer … du marche » -> 1 avertissement qui nomme B-01, exit 0
//   3. cle absente, aucun outil nomme                       -> 1 PASS motive, exit 0
//   4. fonction sans statut valide                          -> FAIL qui la nomme, exit 1
//   5. retenue sans lien de surface                         -> FAIL, exit 1
//   6. retenue vers un element de surface inconnu           -> FAIL qui nomme l'element, exit 1
//   7. retenue vers un element qu'aucune exigence ne couvre -> FAIL qui nomme l'element, exit 1
//   8. ecartee, motif trop court                            -> FAIL, exit 1
//   9. ecartee, decidee par « la session de build »         -> FAIL, exit 1
//  10. outil a deux fonctions seulement                     -> FAIL (un inventaire, pas une mention), exit 1
//  11. cle non tableau                                      -> FAIL, exit 1
//  12. tableau vide sans constat                            -> FAIL ; avec `outils_de_reference_constat` -> PASS motive
//  13. une fonction ecrite deux fois                        -> FAIL qui la nomme, exit 1
//  14. remedes joues : la cle ecrite (2), le statut pose (4), la decision referencee (9) -> exit 0
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2854-'))
  try {
    const BESOIN_REMPLACE = 'Une personne doit pouvoir remplacer son abonnement à un outil de conversation du marché par l\'assistant interne.'
    const BESOIN_NEUTRE = 'Une personne doit pouvoir converser avec l\'assistant interne.'
    const SURFACE = [
      { id: 'S-01', type: 'objet', libelle: 'Conversation avec l\'assistant' },
      { id: 'S-02', type: 'point-entree', libelle: 'Zone de saisie du message' },
      { id: 'S-03', type: 'point-entree', libelle: 'Liste des conversations passées' },
      { id: 'S-04', type: 'regle', libelle: 'Une conversation reste lisible après sa fermeture' }
    ]
    // S-05 : l'element que nulle exigence ne couvre, ajoute a la surface du seul cas 7 (il fait
    // chuter le ratio de S2 : ce cas attend de toute facon exit 1, les autres l'excluent de leur surface).
    const S05 = { id: 'S-05', type: 'regle', libelle: 'Élément que nulle exigence ne couvre' }
    const referentiel = (besoin, outils, extra = {}, surface = SURFACE) => {
      const ref = {
        projet: 'Fixture TF-2854 (fonctions de base de l\'outil de référence)',
        besoins: [{ id: 'B-01', enonce: besoin }],
        surface,
        exigences: SURFACE.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichée.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2854' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        })),
        ...extra
      }
      if (outils !== undefined) ref.outils_de_reference = outils
      return ref
    }
    const retenue = (fonction, ...surface) => ({ fonction, statut: 'retenue', surface })
    const ecartee = (fonction, plus = {}) => ({
      fonction, statut: 'ecartee',
      motif: 'produit interne : une conversation n\'a pas de lecteur hors de l\'organisation',
      decide_par: DECIDEUR_REF, date: '2026-11-25', ...plus
    })
    const BASE = [
      retenue('Nouvelle conversation', 'S-01'),
      retenue('Envoi d\'un message et lecture de la réponse', 'S-02'),
      retenue('Liste des conversations passées', 'S-03', 'S-04'),
      retenue('Reprise d\'une conversation passée', 'S-03'),
      ecartee('Partage d\'une conversation par lien public')
    ]
    const outil = (fonctions) => [{ nom: 'Outils de conversation par IA du marché', source: 'besoin B-01, décision D-29 (a)', fonctions }]
    const avec = (i, remplacement) => BASE.map((f, j) => (j === i ? remplacement : f))
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s7 = (r.rapport?.constats ?? []).filter(x => x.regle === 'S7')
      return {
        code: r.code,
        s7,
        avert: s7.filter(x => x.statut === 'SANS_OBJET'),
        fails: s7.filter(x => x.statut === 'FAIL'),
        dit: (x, ...fragments) => fragments.every(f => `${x.ou} ${x.message}`.includes(f))
      }
    }

    const complet = jouer('1-complet', referentiel(BESOIN_REMPLACE, outil(BASE)))
    const absente = jouer('2-cle-absente', referentiel(BESOIN_REMPLACE))
    const neutre = jouer('3-sans-outil', referentiel(BESOIN_NEUTRE))
    const sansStatut = jouer('4-sans-statut', referentiel(BESOIN_REMPLACE, outil(avec(2, { fonction: 'Liste des conversations passées' }))))
    const sansLien = jouer('5-retenue-sans-lien', referentiel(BESOIN_REMPLACE, outil(avec(2, { fonction: 'Liste des conversations passées', statut: 'retenue' }))))
    const inconnu = jouer('6-element-inconnu', referentiel(BESOIN_REMPLACE, outil(avec(2, retenue('Liste des conversations passées', 'S-99')))))
    const nonCouvert = jouer('7-sans-exigence', referentiel(BESOIN_REMPLACE, outil(avec(2, retenue('Liste des conversations passées', 'S-05'))), {}, [...SURFACE, S05]))
    const motifCourt = jouer('8-motif-court', referentiel(BESOIN_REMPLACE, outil(avec(4, ecartee('Partage d\'une conversation par lien public', { motif: 'inutile' })))))
    const parLaSession = jouer('9-session', referentiel(BESOIN_REMPLACE, outil(avec(4, ecartee('Partage d\'une conversation par lien public', { decide_par: 'la session de build' })))))
    const deuxFonctions = jouer('10-deux-fonctions', referentiel(BESOIN_REMPLACE, outil(BASE.slice(0, 2))))
    const nonTableau = jouer('11-non-tableau', referentiel(BESOIN_REMPLACE, { 'Outils du marché': BASE }))
    const videSansConstat = jouer('12a-vide-sans-constat', referentiel(BESOIN_REMPLACE, []))
    const videAvecConstat = jouer('12b-vide-avec-constat', referentiel(BESOIN_REMPLACE, [], {
      outils_de_reference_constat: 'ENTRANT.md section 3 relue le 2026-11-25 : « remplacer » vise un tableur interne, aucun outil du marché n\'est nommé'
    }))
    const doublon = jouer('13-doublon', referentiel(BESOIN_REMPLACE, outil([...BASE, ecartee('liste des conversations passées')])))
    // Les remedes sont appliques AUX referentiels en defaut, tels que le message les prescrit.
    const remedeCle = jouer('14a-remede-cle-ecrite', referentiel(BESOIN_REMPLACE, outil(BASE)))
    const remedeStatut = jouer('14b-remede-statut-pose', referentiel(BESOIN_REMPLACE, outil(avec(2, retenue('Liste des conversations passées', 'S-03')))))
    const remedeDecision = jouer('14c-remede-decision-referencee', referentiel(BESOIN_REMPLACE, outil(avec(4, ecartee('Partage d\'une conversation par lien public', { decide_par: 'le commanditaire du produit (décision D-5)' })))))

    const cas = [
      ['1. inventaire complet -> 5 PASS (un par fonction), exit 0',
        complet.code === 0 && complet.s7.length === 5 && complet.s7.every(x => x.statut === 'PASS')],
      ['2. cle absente, un besoin dit « remplacer » un outil du marche -> 1 avertissement qui nomme B-01, exit 0 (non bloquant)',
        absente.code === 0 && absente.s7.length === 1 && absente.avert.length === 1 &&
        absente.dit(absente.avert[0], 'B-01', 'outils_de_reference')],
      ['3. cle absente, aucun outil nomme -> 1 PASS motive, exit 0',
        neutre.code === 0 && neutre.s7.length === 1 && neutre.s7[0].statut === 'PASS' &&
        neutre.s7[0].message.includes("n'est pas due")],
      ['4. fonction sans statut valide -> FAIL qui la nomme, exit 1',
        sansStatut.code === 1 && sansStatut.fails.length === 1 && sansStatut.dit(sansStatut.fails[0], 'Liste des conversations passées', 'statut')],
      ['5. retenue sans lien de surface -> FAIL qui la nomme, exit 1',
        sansLien.code === 1 && sansLien.fails.length === 1 && sansLien.dit(sansLien.fails[0], 'Liste des conversations passées', 'surface')],
      ['6. retenue vers un element de surface inconnu -> FAIL qui nomme l\'element, exit 1',
        inconnu.code === 1 && inconnu.fails.length === 1 && inconnu.dit(inconnu.fails[0], 'S-99')],
      ['7. retenue vers un element qu\'aucune exigence ne couvre -> FAIL qui nomme l\'element, exit 1',
        nonCouvert.code === 1 && nonCouvert.fails.length === 1 && nonCouvert.dit(nonCouvert.fails[0], 'S-05', 'exigence')],
      ['8. ecartee avec un motif trop court -> FAIL, exit 1',
        motifCourt.code === 1 && motifCourt.fails.length === 1 && motifCourt.dit(motifCourt.fails[0], 'Partage', 'motif')],
      ['9. ecartee, decidee par « la session de build » -> FAIL, exit 1',
        parLaSession.code === 1 && parLaSession.fails.length === 1 && parLaSession.dit(parLaSession.fails[0], 'Partage', 'decide_par')],
      ['10. outil a deux fonctions -> FAIL (un inventaire, pas une mention), exit 1',
        deuxFonctions.code === 1 && deuxFonctions.fails.length === 1 && deuxFonctions.dit(deuxFonctions.fails[0], 'Outils de conversation par IA du marché', '2 fonction')],
      ['11. cle non tableau -> FAIL, exit 1',
        nonTableau.code === 1 && nonTableau.fails.length === 1 && nonTableau.dit(nonTableau.fails[0], 'tableau')],
      ['12a. tableau vide sans constat -> FAIL, exit 1',
        videSansConstat.code === 1 && videSansConstat.fails.length === 1 && videSansConstat.dit(videSansConstat.fails[0], 'outils_de_reference_constat')],
      ['12b. remede : tableau vide avec son constat -> 1 PASS motive, exit 0',
        videAvecConstat.code === 0 && videAvecConstat.s7.length === 1 && videAvecConstat.s7[0].statut === 'PASS'],
      ['13. une fonction ecrite deux fois -> FAIL qui la nomme, exit 1',
        doublon.code === 1 && doublon.fails.length === 1 && doublon.dit(doublon.fails[0], 'Liste des conversations passées', 'deux fois')],
      ['14a. remede de 2 joue : la cle ecrite -> plus aucun avertissement, exit 0',
        remedeCle.code === 0 && remedeCle.avert.length === 0 && remedeCle.s7.every(x => x.statut === 'PASS')],
      ['14b. remede de 4 joue : le statut pose -> plus aucun FAIL, exit 0',
        remedeStatut.code === 0 && remedeStatut.fails.length === 0],
      ['14c. remede de 9 joue : la decision humaine referencee -> plus aucun FAIL, exit 0',
        remedeDecision.code === 0 && remedeDecision.fails.length === 0]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-2854, S7 fonctions de base de l\'outil de reference, fixtures ephemeres, 2 sens + remedes)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${complet.code} 2=${absente.code} 3=${neutre.code} 4=${sansStatut.code} ` +
        `5=${sansLien.code} 6=${inconnu.code} 7=${nonCouvert.code} 8=${motifCourt.code} 9=${parLaSession.code} ` +
        `10=${deuxFonctions.code} 11=${nonTableau.code} 12a=${videSansConstat.code} 12b=${videAvecConstat.code} 13=${doublon.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche D-256 (b) : S8, l'acces des agents (serveur MCP) d'un produit a comptes ---------
// Fait (etude 20261130k du pilot, mesures du 30/11/2026) : sur 19 depots a code lisible, 4 a 5
// portent des comptes d'utilisateurs, aucun n'offre d'acces aux agents, et nulle part n'est ecrit
// qu'on l'a decide ainsi. Un seul temoignage fonde le candidat, qui decrit une intention, jamais un
// controle : la decision D-256 (b) du 30/11/2026 retient l'option O2, un candidat CONDITIONNEL juge
// en AVERTISSEMENT, hors des dix-neuf cles bloquantes de S4. Regle NEUVE opposable a des
// referentiels deja scelles : un candidat ni retenu ni ecarte est NOMME en SANS_OBJET, l'exit et le
// verdict global ne changent pas -- meme idiome que S5, S6 et S7. Fixtures ephemeres, comme S5 : la
// fixture « rouge » d'une regle qui avertit rend exit 0, elle ne peut donc pas entrer dans la boucle
// verte/rouge de ORACLES (qui exige exit 1). Les dix-neuf candidats de S4 restent PRESENTS dans la
// base, pour que la mesure porte sur S8 SEUL et que S4 prouve qu'il n'a pas bouge :
//   1. VERTE  : comptes + candidat retenu a la surface           -> S8 PASS, S4 19 PASS, exit 0
//   2. ROUGE  : comptes + candidat ni retenu ni ecarte           -> 1 avertissement qui nomme la cle,
//                                                                  exit 0, verdict PASS, S4 identique a 1
//   3. VERTE  : comptes + ecart qui tient                        -> S8 PASS « [ECARTE] », S4 n'accuse
//                                                                  pas la cle, exit 0
//   4. ecart au motif trop court                                  -> avertissement nommant `motif`
//   5. ecart decide par « la session de build »                   -> avertissement nommant `decide_par`
//   6. un ecart invalide puis un valide                           -> PASS (le premier valide gagne)
//   7. surface web sans aucun indice de comptes                   -> SANS_OBJET motive, exit 0
//   8. temoin : le meme produit + un element « Espace client »    -> S8 due, avertissement
//   9. comptes sans surface web                                   -> SANS_OBJET motive, exit 0
//  10. remedes du message joues : retenir (1), ecarter (3)        -> plus aucun avertissement
//  11. non_juge declare la surete reelle et les cinq criteres, et que S8 infere a moitie sa condition
//  12. la methode ecrit la cle (typologie, SKILL.md, schema) : le skill ne reste pas en retard
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-d256b-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-03', type: 'parcours', libelle: 'Onboarding de première connexion' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      { id: 'S-12', type: 'point-entree', libelle: 'Lien public partageable du compte client' },
      { id: 'S-13', type: 'objet', libelle: "Compte d'essai vide" },
      { id: 'S-14', type: 'regle', libelle: 'Consentement aux traceurs' },
      { id: 'S-15', type: 'point-entree', libelle: 'Politique de confidentialité' },
      { id: 'S-16', type: 'objet', libelle: 'Aperçu de partage des pages publiques' },
      { id: 'S-17', type: 'point-entree', libelle: 'Page 404 par langue' },
      ...NEUFS_TF2120
    ]
    const ACCES = { id: 'S-18', type: 'point-entree', libelle: 'Accès des agents (serveur MCP) en HTTP, à adresse stable' }
    const ECART = (plus = {}) => ({
      element: 'acces-agents',
      motif: 'les données du produit sont publiques : aucun compte n\'a de donnée propre à protéger',
      decide_par: DECIDEUR_REF, date: '2026-11-30', ...plus
    })
    // Le meme produit SANS aucun indice de comptes : les elements dont le libelle dit « compte » ou
    // « connexion » sont retires ou reformules, et leurs trois candidats de S4 sont ecartes (valides).
    const SANS_COMPTES = BASE
      .filter(s => !['S-04', 'S-12', 'S-13'].includes(s.id))
      .map(s => (s.id === 'S-03' ? { ...s, libelle: 'Onboarding de premier lancement' } : s))
    const ECARTS_SANS_COMPTES = [
      { element: 'compte-utilisateur', motif: 'produit sans identification : tout est public, aucun compte n\'existe' },
      { element: 'lien-public-partageable', motif: 'produit mono-tenant : aucune adresse publique par client' },
      { element: 'comptes-essai', motif: 'produit mono-tenant : aucun espace client à essayer' }
    ].map(e => ({ ...e, decide_par: DECIDEUR_REF, date: '2026-11-30' }))
    const LOT_NUIT = [
      { id: 'S-01', type: 'point-entree', libelle: 'Import de nuit du fichier fournisseur' },
      { id: 'S-02', type: 'objet', libelle: 'Compte fournisseur' }
    ]

    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture D-256 (b) (acces des agents, serveur MCP)',
        besoins: [{ id: 'B-01', enonce: 'Un utilisateur doit atteindre ses données depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture D-256 (b)' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const c = r.rapport?.constats ?? []
      const s8 = c.filter(x => x.regle === 'S8')
      const s4 = c.filter(x => x.regle === 'S4')
      return {
        code: r.code,
        verdict: r.rapport?.verdict,
        non_juge: r.rapport?.non_juge ?? [],
        s8,
        s4,
        avert: s8.filter(x => x.statut === 'SANS_OBJET' && x.message.startsWith('avertissement non bloquant')),
        fails: c.filter(x => x.statut === 'FAIL'),
        // Les constats de S4, tels que rendus : « S4 n'a pas bouge » se mesure par leur egalite.
        s4Rendu: JSON.stringify(s4.map(x => [x.statut, x.ou]))
      }
    }

    const retenu = jouer('1-retenu', referentiel([...BASE, ACCES]))
    const oubli = jouer('2-ni-retenu-ni-ecarte', referentiel(BASE))
    const ecarte = jouer('3-ecart-qui-tient', referentiel(BASE, [ECART()]))
    const motifCourt = jouer('4-motif-court', referentiel(BASE, [ECART({ motif: 'public' })]))
    const parLaSession = jouer('5-session', referentiel(BASE, [ECART({ decide_par: 'la session de build' })]))
    const invalidePuisValide = jouer('6-invalide-puis-valide', referentiel(BASE, [ECART({ motif: 'public' }), ECART()]))
    const sansComptes = jouer('7-sans-comptes', referentiel(SANS_COMPTES, ECARTS_SANS_COMPTES))
    const temoinComptes = jouer('8-temoin-espace-client', referentiel(
      [...SANS_COMPTES, { id: 'S-19', type: 'point-entree', libelle: 'Espace client' }], ECARTS_SANS_COMPTES))
    const sansWeb = jouer('9-sans-surface-web', referentiel(LOT_NUIT))

    const lire = (...chemin) => readFileSync(join(ICI, '..', ...chemin), 'utf8')
    const typologie = lire('skills', 'enumere-la-surface', 'references', 'typologie-surface.md')
    const skill = lire('skills', 'enumere-la-surface', 'SKILL.md')
    const schema = lire('skills', 'redige-les-exigences', 'references', 'schema-referentiel.md')

    const cas = [
      ['1. VERTE : produit a comptes, candidat retenu -> 1 PASS S8, 19 PASS S4, exit 0',
        retenu.code === 0 && retenu.s8.length === 1 && retenu.s8[0].statut === 'PASS' &&
        retenu.s4.length === 19 && retenu.s4.every(x => x.statut === 'PASS')],
      ['2. ROUGE : produit a comptes, candidat ni retenu ni ecarte -> 1 avertissement qui NOMME la cle et le candidat, exit 0, verdict PASS',
        oubli.code === 0 && oubli.verdict === 'PASS' && oubli.fails.length === 0 &&
        oubli.s8.length === 1 && oubli.avert.length === 1 &&
        oubli.avert[0].ou.includes('acces-agents') && oubli.avert[0].message.includes('Accès des agents (serveur MCP)')],
      ['2b. verdict global inchange : meme exit, meme verdict, S4 identique a la verte, aucun FAIL de plus',
        oubli.code === retenu.code && oubli.verdict === retenu.verdict && oubli.s4Rendu === retenu.s4Rendu &&
        oubli.s4.length === 19 && oubli.s4.every(x => x.statut === 'PASS') &&
        oubli.fails.length === retenu.fails.length],
      ['3. VERTE : candidat ecarte par un ecart qui tient -> S8 PASS « [ECARTE] », S4 n\'accuse pas la cle, exit 0',
        ecarte.code === 0 && ecarte.fails.length === 0 && ecarte.s8.length === 1 &&
        ecarte.s8[0].statut === 'PASS' && ecarte.s8[0].message.includes('[ÉCARTÉ]') &&
        ecarte.s4Rendu === retenu.s4Rendu],
      ['4. ecart au motif trop court -> avertissement nommant `motif`, exit 0 (jamais un FAIL)',
        motifCourt.code === 0 && motifCourt.fails.length === 0 && motifCourt.avert.length === 1 &&
        motifCourt.avert[0].message.includes('motif')],
      ['5. ecart decide par « la session de build » -> avertissement nommant `decide_par`, exit 0 (meme validateur de forme que S4)',
        parLaSession.code === 0 && parLaSession.fails.length === 0 && parLaSession.avert.length === 1 &&
        parLaSession.avert[0].message.includes('decide_par')],
      ['6. un ecart invalide puis un valide -> PASS « [ECARTE] » (le premier valide gagne)',
        invalidePuisValide.code === 0 && invalidePuisValide.s8.length === 1 &&
        invalidePuisValide.s8[0].statut === 'PASS' && invalidePuisValide.s8[0].message.includes('[ÉCARTÉ]')],
      ['7. surface web sans aucun indice de comptes -> SANS_OBJET motive (ce qui manque est dit), pas un avertissement, exit 0',
        sansComptes.code === 0 && sansComptes.s8.length === 1 && sansComptes.s8[0].statut === 'SANS_OBJET' &&
        sansComptes.avert.length === 0 && sansComptes.s8[0].message.startsWith('sans objet') &&
        sansComptes.s8[0].message.includes('aucun indice de comptes') &&
        !sansComptes.s8[0].message.includes('aucun point d\'entrée web')],
      ['8. temoin : le meme produit + un element « Espace client » -> S8 devient due, 1 avertissement (le lexique est lu)',
        temoinComptes.code === 0 && temoinComptes.avert.length === 1 && temoinComptes.s8.length === 1],
      ['9. indice de comptes sans surface web -> SANS_OBJET motive qui dit « aucun point d\'entree web », exit 0',
        sansWeb.code === 0 && sansWeb.s8.length === 1 && sansWeb.s8[0].statut === 'SANS_OBJET' &&
        sansWeb.avert.length === 0 && sansWeb.s8[0].message.includes('aucun point d\'entrée web') &&
        !sansWeb.s8[0].message.includes('aucun indice de comptes')],
      ['10. remedes du message joues : retenir (1) et ecarter (3) -> plus aucun avertissement, plus aucun FAIL',
        retenu.avert.length === 0 && ecarte.avert.length === 0 &&
        retenu.fails.length === 0 && ecarte.fails.length === 0],
      ['11. non_juge declare la surete reelle et les cinq criteres, et la moitie inferee de la condition',
        oubli.non_juge.some(t => t.includes('SÛRETÉ RÉELLE') && t.includes('CINQ CRITÈRES')) &&
        oubli.non_juge.some(t => t.includes('condition d\'applicabilité de S8'))],
      ['12. la methode ecrit la cle : typologie (cle, S8, avertissement), SKILL.md et schema du referentiel',
        typologie.includes('`acces-agents`') && typologie.includes('S8') &&
        typologie.includes('avertissement') && skill.includes('`acces-agents`') &&
        schema.includes('`acces-agents`')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche D-256 (b), S8 acces des agents, fixtures ephemeres, verte + rouge + sans objet + remedes)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${retenu.code} 2=${oubli.code} 3=${ecarte.code} 4=${motifCourt.code} ` +
        `5=${parLaSession.code} 6=${invalidePuisValide.code} 7=${sansComptes.code} 8=${temoinComptes.code} 9=${sansWeb.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2119 : un ecart de surface implicite est une DECISION HUMAINE REFERENCEE -----
// Fait (lot de Produit-86 du 03/11/2026) : l'onboarding a ete ecarte avec `decide_par` « la
// session de build », S4 a rendu PASS, et le porteur juge cet ecart contraire a la loi n° 3
// (« l'oubli n'existe pas » : la surface implicite s'ecarte explicitement, par decision humaine).
// Le contrat commun n'exigeait qu'un `decide_par` non vide. Deux conditions s'ajoutent a S4 et S5 :
// aucune designation d'une session, d'un agent ou d'un build ; une decision humaine referencee
// (identifiant D-N, entree de ledger, ou citation humaine datee). Le candidat mis en jeu est
// l'onboarding, tous les autres restant PRESENTS dans la base, pour isoler la mesure :
//   1. le cas reel -- « la session de build »            -> FAIL nommant `decide_par` et la session
//   2. « un agent de campagne »                          -> FAIL (temoin : toute machine est lue)
//   3. un humain NOMME sans reference                    -> FAIL « aucune decision humaine referencee »
//   4. la machine reste nommee a cote de l'humain        -> FAIL (documente : le nom sort de decide_par)
//   5. citation humaine sans date                        -> FAIL
//   6. remede joue, forme D-N                            -> PASS « [ECARTE] »
//   7. remede joue, forme entree de ledger               -> PASS « [ECARTE] »
//   8. remede joue, forme citation humaine datee         -> PASS « [ECARTE] »
//   9. S5 (registre) lit la meme condition               -> avertissement nommant la session, exit 0
//  10. le FAIL d'un candidat sans ecart enonce la condition (le message propose le remede, TF-1013)
// Fixtures ephemeres, comme les branches TF-0811 et TF-1908 dont celle-ci reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2119-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      { id: 'S-12', type: 'point-entree', libelle: 'Page 404 par langue' },
      { id: 'S-13', type: 'point-entree', libelle: "Lien public partageable de l'espace client" },
      { id: 'S-14', type: 'objet', libelle: "Compte d'essai vide du commanditaire" },
      { id: 'S-15', type: 'regle', libelle: "Consentement aux traceurs et mesure d'audience" },
      { id: 'S-16', type: 'point-entree', libelle: 'Politique de confidentialité' },
      { id: 'S-17', type: 'objet', libelle: 'Aperçu de partage : titre, description et image' },
      ...NEUFS_TF2120
    ]
    const MOTIF = "outil interne de dix collaborateurs : la premiere connexion se fait avec l'accompagnement du service qui l'a deploye"
    const ECART = (decidePar) => ({
      element: 'onboarding', motif: MOTIF, decide_par: decidePar, date: '2026-11-03'
    })
    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-2119 (decision humaine referencee)',
        besoins: [{ id: 'B-01', enonce: 'Un visiteur doit atteindre le produit depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2119' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const c = r.rapport?.constats ?? []
      const s4 = c.filter(x => x.regle === 'S4')
      const s5 = c.filter(x => x.regle === 'S5')
      return {
        code: r.code,
        s4,
        fails: s4.filter(x => x.statut === 'FAIL'),
        avert5: s5.filter(x => x.statut === 'SANS_OBJET'),
        sur: (fragment) => s4.find(x => `${x.ou} ${x.message}`.includes(fragment))
      }
    }

    const session = jouer('1-session-de-build', referentiel(BASE, [ECART('la session de build')]))
    const agent = jouer('2-agent', referentiel(BASE, [ECART("un agent de campagne")]))
    const nomSeul = jouer('3-humain-sans-reference', referentiel(BASE, [ECART('le commanditaire du produit')]))
    const mixte = jouer('4-humain-et-machine',
      referentiel(BASE, [ECART('le porteur (décision D-12), appliquée par la session')]))
    const citationNue = jouer('5-citation-sans-date',
      referentiel(BASE, [ECART("le porteur : « un outil interne n'a pas besoin d'onboarding »")]))
    const parId = jouer('6-identifiant', referentiel(BASE, [ECART('le porteur (décision D-12 (a))')]))
    const parLedger = jouer('7-ledger', referentiel(BASE, [ECART('le porteur, entrée de ledger seq 412')]))
    const parCitation = jouer('8-citation-datee', referentiel(BASE, [ECART(
      "le porteur : « un outil interne n'a pas besoin d'onboarding », 2026-11-03")]))
    const sansEcart = jouer('10-aucun-ecart', referentiel(BASE))
    const REGISTRE = [
      { id: 'S-01', type: 'objet', libelle: 'Registre des projets' },
      { id: 'S-02', type: 'point-entree', libelle: "Fiche d'un projet" }
    ]
    const ecartRegistre = jouer('9-registre-session', referentiel(REGISTRE, [{
      element: 'vue-transverse', motif: 'le registre ne porte que dix projets, tous lus depuis leur fiche',
      decide_par: 'la session de build', date: '2026-11-03'
    }]))

    const cas = [
      ['1. le cas reel -- « la session de build » -> FAIL nommant `decide_par` et la session',
        session.code === 1 && session.fails.length === 1 &&
        session.fails[0].message.includes('decide_par') &&
        session.fails[0].message.includes('désigne une session, un agent ou un build')],
      ['2. « un agent de campagne » -> FAIL (temoin : toute machine nommee est lue)',
        agent.code === 1 && agent.fails.length === 1 &&
        agent.fails[0].message.includes('désigne une session, un agent ou un build')],
      ['3. un humain nomme sans reference -> FAIL « aucune décision humaine référencée »',
        nomSeul.code === 1 && nomSeul.fails.length === 1 &&
        nomSeul.fails[0].message.includes('aucune décision humaine référencée')],
      ['4. l\'humain ET la machine nommes -> FAIL (le nom de la machine sort de `decide_par`)',
        mixte.code === 1 && mixte.fails.length === 1 &&
        mixte.fails[0].message.includes('désigne une session')],
      ['5. citation humaine sans date -> FAIL « aucune décision humaine référencée »',
        citationNue.code === 1 && citationNue.fails.length === 1 &&
        citationNue.fails[0].message.includes('aucune décision humaine référencée')],
      ['6. remede joue, identifiant de decision D-12 -> PASS « [ECARTE] »',
        parId.code === 0 && parId.fails.length === 0 &&
        (parId.sur('onboarding')?.message ?? '').includes('[ÉCARTÉ]')],
      ['7. remede joue, entree de ledger seq 412 -> PASS « [ECARTE] »',
        parLedger.code === 0 && parLedger.fails.length === 0 &&
        (parLedger.sur('onboarding')?.message ?? '').includes('[ÉCARTÉ]')],
      ['8. remede joue, citation humaine datee -> PASS « [ECARTE] »',
        parCitation.code === 0 && parCitation.fails.length === 0 &&
        (parCitation.sur('onboarding')?.message ?? '').includes('[ÉCARTÉ]')],
      ['9. S5 (registre) lit la meme condition -> avertissement nommant la session, exit 0',
        ecartRegistre.code === 0 && ecartRegistre.avert5.length >= 1 &&
        ecartRegistre.avert5.some(x => x.message.includes('désigne une session'))],
      ['10. le FAIL d\'un candidat sans ecart enonce la condition (decision referencee : D-N, ledger, citation)',
        sansEcart.code === 1 && sansEcart.fails.length === 1 &&
        sansEcart.fails[0].message.includes('décision référencée') &&
        sansEcart.fails[0].message.includes('D-N')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-2119, decision humaine referencee, fixtures ephemeres, 5 rouges + 3 remedes + S5)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${session.code} 2=${agent.code} 3=${nomSeul.code} ` +
        `4=${mixte.code} 5=${citationNue.code} 6=${parId.code} 7=${parLedger.code} ` +
        `8=${parCitation.code} 9=${ecartRegistre.code} 10=${sansEcart.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2120 : aide de champ, filtre et tri des listes, garde de saisie ---------------
// Fait (Produit-86, lot du 03/11/2026) : une page d'aide reduite aux codes de refus a satisfait le
// candidat « aide » ; le produit n'avait ni aide au niveau du champ, ni filtre et tri sur ses
// listes, ni garde de saisie. Trois candidats entrent dans la liste close (19 cles), et une aide
// reduite aux codes d'erreur ne tient plus lieu d'aide. Les seize autres candidats restent
// PRESENTS dans la base, pour que la mesure porte sur ces trois-la SEULS :
//   1. les trois candidats presents                    -> PASS, 19 constats S4
//   2. les trois absents, aucun ecart                  -> FAIL, les TROIS candidats NOMMES
//   3. les trois absents + trois ecarts references     -> PASS, trois « [ECARTE] » (le remede)
//   4. UN SEUL absent (temoin d'isolation)             -> FAIL nommant la garde de saisie seule
//   5. le cas reel : l'aide ne liste que des codes     -> FAIL nommant l'aide reduite aux codes
//   6. remede : une page d'aide de page a cote         -> PASS
//   7. libelle mixte (codes ET aide par champ)         -> PASS (la facette leve la reduction)
//   8. remede : ecart de l'aide, decision referencee   -> PASS « [ECARTE] »
// Fixtures ephemeres, comme les branches TF-0811 et TF-1908 dont celle-ci reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2120-'))
  try {
    const BASE = [
      { id: 'S-01', type: 'point-entree', libelle: "Page d'accueil du site" },
      { id: 'S-02', type: 'point-entree', libelle: 'Aide utilisateur' },
      { id: 'S-03', type: 'parcours', libelle: 'Onboarding de première connexion' },
      { id: 'S-04', type: 'objet', libelle: 'Compte utilisateur' },
      { id: 'S-05', type: 'objet', libelle: 'Favicon' },
      { id: 'S-06', type: 'parcours', libelle: 'États vides guidés' },
      { id: 'S-07', type: 'regle', libelle: 'Gestion des erreurs visible' },
      { id: 'S-08', type: 'point-entree', libelle: 'Mentions légales' },
      { id: 'S-09', type: 'regle', libelle: 'Responsive mobile' },
      { id: 'S-10', type: 'regle', libelle: 'Accessibilité RGAA' },
      { id: 'S-11', type: 'objet', libelle: "Déclaration d'accessibilité" },
      { id: 'S-12', type: 'point-entree', libelle: 'Page 404 par langue' },
      { id: 'S-13', type: 'point-entree', libelle: "Lien public partageable de l'espace client" },
      { id: 'S-14', type: 'objet', libelle: "Compte d'essai vide du commanditaire" },
      { id: 'S-15', type: 'regle', libelle: "Consentement aux traceurs et mesure d'audience" },
      { id: 'S-16', type: 'point-entree', libelle: 'Politique de confidentialité' },
      { id: 'S-17', type: 'objet', libelle: 'Aperçu de partage : titre, description et image' }
    ]
    const SANS_AIDE = BASE.filter(s => s.id !== 'S-02')
    const AIDE_CHAMP = { id: 'S-91', type: 'regle', libelle: 'Aide contextuelle de champ' }
    const FILTRE_TRI = { id: 'S-92', type: 'regle', libelle: 'Filtre et tri des listes de huit éléments ou plus' }
    const GARDE = { id: 'S-93', type: 'regle', libelle: 'Garde de saisie : validation avant envoi' }
    // Un exemple sous chaque champ satisfait « aide de champ » SANS contenir le mot « aide » :
    // il ne tient donc pas lieu d'aide utilisateur (isole le cas reel).
    const EXEMPLE = { id: 'S-91', type: 'regle', libelle: 'Exemple de saisie sous chaque champ' }
    const ECART = (element, motif) => ({
      element, motif, decide_par: DECIDEUR_REF, date: '2026-11-04'
    })
    const ECARTS_TROIS = [
      ECART('aide-champ', 'outil de consultation sans champ de saisie libre : aucune valeur attendue ne demande une aide'),
      ECART('filtre-tri-listes', 'aucune liste du produit ne depasse sept elements : le seuil de huit n\'est jamais atteint'),
      ECART('garde-saisie', 'aucun champ de saisie libre : chaque valeur se choisit dans une liste fermee')
    ]
    const referentiel = (surface, ecarts) => {
      const ref = {
        projet: 'Fixture TF-2120 (aide de champ, filtre et tri, garde de saisie)',
        besoins: [{ id: 'B-01', enonce: 'Un visiteur doit atteindre le produit depuis le web.' }],
        surface,
        exigences: surface.map((s, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: `Le produit sert ${s.libelle}.`,
          critere: 'La ressource est affichee.',
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2120' },
          surface: [s.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_surface_implicite = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-surface.mjs', [chemin])
      const s4 = (r.rapport?.constats ?? []).filter(c => c.regle === 'S4')
      return {
        code: r.code,
        s4,
        fails: s4.filter(c => c.statut === 'FAIL'),
        sur: (fragment) => s4.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const presents = jouer('1-trois-presents', referentiel([...BASE, AIDE_CHAMP, FILTRE_TRI, GARDE]))
    const oubli = jouer('2-trois-absents', referentiel(BASE))
    const ecartes = jouer('3-trois-ecarts', referentiel(BASE, ECARTS_TROIS))
    const unSeul = jouer('4-temoin-isolation', referentiel([...BASE, AIDE_CHAMP, FILTRE_TRI]))
    const codesSeuls = jouer('5-aide-reduite-aux-codes', referentiel(
      [...SANS_AIDE, { id: 'S-02', type: 'point-entree', libelle: "Page d'aide : les codes de refus" },
        EXEMPLE, FILTRE_TRI, GARDE]))
    const avecPage = jouer('6-aide-de-page-a-cote', referentiel(
      [...SANS_AIDE, { id: 'S-02', type: 'point-entree', libelle: "Page d'aide : les codes de refus" },
        { id: 'S-03b', type: 'point-entree', libelle: "Aide de page : rôle de l'écran et circuit" },
        EXEMPLE, FILTRE_TRI, GARDE]))
    const mixte = jouer('7-libelle-mixte', referentiel(
      [...SANS_AIDE, { id: 'S-02', type: 'point-entree', libelle: "Aide : codes d'erreur et aide par champ" },
        EXEMPLE, FILTRE_TRI, GARDE]))
    const ecartAide = jouer('8-ecart-de-l-aide', referentiel(
      [...SANS_AIDE, { id: 'S-02', type: 'point-entree', libelle: "Page d'aide : les codes de refus" },
        EXEMPLE, FILTRE_TRI, GARDE],
      [{ element: 'aide-utilisateur', motif: 'outil interne a usage unique : la notice papier du service tient lieu d\'aide',
        decide_par: DECIDEUR_REF, date: '2026-11-04' }]))

    const cas = [
      ['1. les trois candidats presents -> PASS, 19 constats S4 (la liste close en compte 19)',
        presents.code === 0 && presents.fails.length === 0 && presents.s4.length === 19],
      ['2. les trois absents, aucun ecart -> FAIL, les TROIS candidats NOMMES',
        oubli.code === 1 && oubli.fails.length === 3 &&
        oubli.fails.some(c => c.message.includes('Aide contextuelle de champ')) &&
        oubli.fails.some(c => c.message.includes('Filtre et tri des listes')) &&
        oubli.fails.some(c => c.message.includes('Garde de saisie'))],
      ['3. remede du FAIL joue : trois ecarts references -> PASS, trois « [ECARTE] »',
        ecartes.code === 0 && ecartes.fails.length === 0 &&
        ['aide-champ', 'filtre-tri-listes', 'garde-saisie']
          .every(cle => (ecartes.sur(cle)?.message ?? '').includes('[ÉCARTÉ]'))],
      ['4. temoin d\'isolation : un seul absent -> FAIL nommant la garde de saisie seule',
        unSeul.code === 1 && unSeul.fails.length === 1 &&
        unSeul.fails[0].message.includes('Garde de saisie')],
      ['5. le cas reel : une aide qui ne liste que des codes de refus -> FAIL nommant l\'aide reduite',
        codesSeuls.code === 1 && codesSeuls.fails.length === 1 &&
        codesSeuls.fails[0].message.includes('Aide utilisateur') &&
        codesSeuls.fails[0].message.includes('réduite aux codes d\'erreur')],
      ['6. remede : une aide de page a cote de la page des codes -> PASS',
        avecPage.code === 0 && avecPage.fails.length === 0],
      ['7. libelle mixte (codes d\'erreur ET aide par champ) -> PASS : la facette leve la reduction',
        mixte.code === 0 && mixte.fails.length === 0],
      ['8. remede : l\'aide reduite ecartee par une decision referencee -> PASS « [ECARTE] »',
        ecartAide.code === 0 && ecartAide.fails.length === 0 &&
        (ecartAide.sur('aide-utilisateur')?.message ?? '').includes('[ÉCARTÉ]')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-surface.mjs (branche TF-2120, trois candidats neufs et aide reduite, fixtures ephemeres, 8 etats)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${presents.code} 2=${oubli.code} 3=${ecartes.code} ` +
        `4=${unSeul.code} 5=${codesSeuls.code} 6=${avecPage.code} 7=${mixte.code} 8=${ecartAide.code} ; ` +
        `fails : 2=${oubli.fails.length} 4=${unSeul.fails.length} 5=${codesSeuls.fails.length}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1680 : T6, la remontee ISTO exigence -> tactique -> strategie -> intention ---
// Retour du 02/10/2026 sur un produit reel : le referentiel ne remontait qu'a des besoins, et le
// rattachement aux tactiques a du vivre hors de lui. La cascade ISTO du pilot (INTENTION.md 2.0.0,
// format pilot/cascade-isto@1) est l'artefact compagnon ; l'exigence porte un champ FACULTATIF
// `tactique`. La verte et la rouge dediees jouent les deux sens dans la boucle ; ici, les etats
// que ni l'une ni l'autre ne portent, plus le remede du message de divergence, joue.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf1680-'))
  try {
    const refVerte = JSON.parse(readFileSync(join(CASCADE_VERTE, 'EXIGENCES.json'), 'utf8'))
    const casVerte = JSON.parse(readFileSync(join(CASCADE_VERTE, 'CASCADE.json'), 'utf8'))
    const casRouge = JSON.parse(readFileSync(join(CASCADE_ROUGE, 'CASCADE.json'), 'utf8'))
    const copie = (o) => JSON.parse(JSON.stringify(o))
    const ecrire = (nom, objet) => {
      const chemin = join(tmp, nom)
      writeFileSync(chemin, typeof objet === 'string' ? objet : JSON.stringify(objet, null, 2) + NL)
      return chemin
    }
    const jouer = (nom, ref, cascade) => {
      const args = [ecrire(`EXIGENCES-${nom}.json`, ref)]
      if (cascade !== undefined) args.push('--cascade', ecrire(`CASCADE-${nom}.json`, cascade))
      const r = lancer('oracle-tracabilite.mjs', args)
      const t6 = (r.rapport?.constats ?? []).filter(c => c.regle === 'T6')
      return { code: r.code, t6, fails: t6.filter(c => c.statut === 'FAIL'), brut: r.brut }
    }
    const avec = (modifier) => { const c = copie(casVerte); modifier(c); return c }
    const tac = (c, id) => c.tactiques.find(t => t.id === id)

    const anterieur = (() => {
      const r = lancer('oracle-tracabilite.mjs', [join(VERTE, 'EXIGENCES.json')])
      const t6 = (r.rapport?.constats ?? []).filter(c => c.regle === 'T6')
      return { code: r.code, t6 }
    })()
    const sansCascade = jouer('2-champ-sans-cascade', refVerte)
    const champVide = jouer('3-champ-vide', (() => { const r = copie(refVerte); r.exigences[0].tactique = ' '; return r })(), casVerte)
    const inconnue = jouer('4-tactique-inconnue', (() => { const r = copie(refVerte); r.exigences[0].tactique = 'TAC-9'; return r })(), casVerte)
    const deuxTactiques = jouer('5-deux-tactiques', refVerte, avec(c => tac(c, 'TAC-3').exigences.push('E-007')))
    const strategieRetiree = jouer('6-strategie-retiree', refVerte, avec(c => {
      Object.assign(c.strategies.find(s => s.id === 'STR-3'), { statut: 'retiree', motif_retrait: 'fixture' })
    }))
    const sansFormat = jouer('7-format-absent', refVerte, avec(c => { delete c.format }))
    const sansIntention = jouer('8-intention-absente', refVerte, avec(c => { c.intention = {} }))
    const citeRetiree = jouer('9-cite-une-retiree', refVerte, avec(c => tac(c, 'TAC-2').exigences.push('E-003')))
    const remede = jouer('10-remede', (() => {
      const r = copie(refVerte); r.exigences.find(e => e.id === 'E-002').tactique = 'TAC-2'; return r
    })(), (() => { const c = copie(casRouge); tac(c, 'TAC-3').exigences.push('E-006'); return c })())
    const illisible = jouer('11-cascade-illisible', refVerte, '{ pas du json')

    const cas = [
      ['1. referentiel anterieur (fixture verte), sans --cascade -> exit 0, un T6 SANS_OBJET « aucune migration »',
        anterieur.code === 0 && anterieur.t6.length === 1 && anterieur.t6[0].statut === 'SANS_OBJET' &&
        anterieur.t6[0].message.includes('aucune migration')],
      ['2. champ `tactique` porte, sans --cascade -> exit 0, SANS_OBJET qui compte les 3 exigences',
        sansCascade.code === 0 && sansCascade.fails.length === 0 &&
        sansCascade.t6.some(c => c.statut === 'SANS_OBJET' && c.message.startsWith('3 exigence(s)'))],
      ['3. champ `tactique` vide -> FAIL sur cette exigence',
        champVide.code === 1 && champVide.fails.length === 1 && champVide.fails[0].ou.includes('E-001')],
      ['4. tactique inconnue de la cascade -> FAIL qui la nomme',
        inconnue.code === 1 && inconnue.fails.length === 1 && inconnue.fails[0].message.includes('TAC-9')],
      ['5. exigence citee par deux tactiques -> FAIL « une seule »',
        deuxTactiques.code === 1 && deuxTactiques.fails.length === 1 &&
        deuxTactiques.fails[0].message.includes('TAC-2, TAC-3')],
      ['6. strategie retiree sous une tactique active -> FAIL rupture',
        strategieRetiree.code === 1 && strategieRetiree.fails.length === 1 &&
        strategieRetiree.fails[0].message.includes('STR-3 retirée')],
      ['7. cascade hors format pilot/cascade-isto@1 -> FAIL format',
        sansFormat.code === 1 && sansFormat.fails.length === 1 && sansFormat.fails[0].message.includes('format')],
      ['8. cascade sans intention citee -> FAIL intention',
        sansIntention.code === 1 && sansIntention.fails.some(c => c.message.includes('intention'))],
      ['9. la cascade cite un identifiant retire -> FAIL qui le dit',
        citeRetiree.code === 1 && citeRetiree.fails.length === 1 && citeRetiree.fails[0].message.includes('RETIRÉ')],
      ['10. remede joue : champ aligne sur la cascade et E-006 rattachee -> T6 PASS, exit 0',
        remede.code === 0 && remede.fails.length === 0 && remede.t6.length === 7],
      ['11. cascade illisible -> exit 2 (non juge), jamais FAIL',
        illisible.code === 2]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-tracabilite.mjs (branche TF-1680, T6 remontee ISTO, fixtures ephemeres, etats + remede)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2660 : T7, chaque partie prenante a un role et un parcours, un utilisateur final ---
// Retour du 13/11/2026 (Produit-82, RT-42) : apres deux runs, le produit etait concu pour des
// programmes alors qu'il visait des personnes ; les roles du referentiel et la partie prenante
// client ne nommaient aucun utilisateur final, l'intention etait reconstruite sans une phrase du
// porteur sur l'usage, et tous les oracles de conception rendaient PASS. T7 juge, sur la cascade :
// un role du referentiel et un parcours par partie prenante, un utilisateur final nomme, une
// citation d'intention venue d'une reponse humaine du ledger. La verte (cascade-verte) et la rouge
// (cascade-utilisateur-rouge) jouent les deux sens dans la boucle ; ici, un FAIL par defaut isole,
// et le remede du message, joue.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2660-'))
  try {
    const refVerte = JSON.parse(readFileSync(join(CASCADE_VERTE, 'EXIGENCES.json'), 'utf8'))
    const casVerte = JSON.parse(readFileSync(join(CASCADE_VERTE, 'CASCADE.json'), 'utf8'))
    const copie = (o) => JSON.parse(JSON.stringify(o))
    const jouer = (nom, ref, cascade) => {
      const eChemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(eChemin, JSON.stringify(ref, null, 2) + NL)
      const args = [eChemin]
      if (cascade !== undefined) {
        const cChemin = join(tmp, `CASCADE-${nom}.json`)
        writeFileSync(cChemin, JSON.stringify(cascade, null, 2) + NL)
        args.push('--cascade', cChemin)
      }
      const r = lancer('oracle-tracabilite.mjs', args)
      const t7 = (r.rapport?.constats ?? []).filter(c => c.regle === 'T7')
      return {
        code: r.code, t7, fails: t7.filter(c => c.statut === 'FAIL'),
        autres: (r.rapport?.constats ?? []).filter(c => c.statut === 'FAIL' && c.regle !== 'T7')
      }
    }
    const avec = (modifier) => { const c = copie(casVerte); modifier(c); return c }
    const sansPartie = jouer('1-sans-partie', refVerte, avec(c => { c.parties_prenantes = [] }))
    const sansFinal = jouer('2-sans-utilisateur-final', refVerte,
      avec(c => { c.parties_prenantes = c.parties_prenantes.filter(p => p.id === 'PP-1') }))
    const citationSession = jouer('3-citation-de-la-session', refVerte, avec(c => {
      c.intention.citations = [{ texte: 'Reconstruite depuis une fiche de comparaison.', source: 'reconstruite par la session de build, ledger seq 3' }]
    }))
    const citationSansLedger = jouer('4-citation-sans-ledger', refVerte, avec(c => {
      c.intention.citations = [{ texte: 'Je veux que mes salariés déclarent leurs absences.', source: 'Cahier des charges client, section 1' }]
    }))
    const roleInconnu = jouer('5-role-inconnu', refVerte, avec(c => { c.parties_prenantes[1].role = 'programme partenaire' }))
    const sansParcours = jouer('6-role-sans-parcours', (() => {
      const r = copie(refVerte); r.parcours = r.parcours.map(p => ({ ...p, roles: ['Responsable'] })); return r
    })(), casVerte)
    const refAnterieur = jouer('7-referentiel-sans-cle-parcours', (() => {
      const r = copie(refVerte); delete r.parcours; delete r.roles; return r
    })(), casVerte)
    const remede = jouer('8-remede', refVerte, avec(c => {
      c.parties_prenantes = c.parties_prenantes.filter(p => p.id === 'PP-1')
      c.intention.citations = c.intention.citations.filter(x => !x.source.includes('ledger'))
      c.parties_prenantes.push({ id: 'PP-2', role: 'salarié', intention: 'déclarer seul', utilisateur_final: true })
      c.intention.citations.push({ texte: "Mes salariés s'en servent chaque semaine.", source: 'Réponse du porteur, ledger seq 12' })
    }))
    const sansCascade = jouer('9-sans-cascade', refVerte)
    const verte = jouer('10-fixture-verte', refVerte, casVerte)

    const cas = [
      ['1. aucune partie prenante -> FAIL qui pose la question fermee de l\'ouverture',
        sansPartie.code === 1 && sansPartie.fails.some(c => c.message.includes('aucune partie prenante') && c.message.includes('qui s\'en sert chaque jour'))],
      ['2. parties prenantes sans utilisateur final -> un seul FAIL, qui le nomme (le rouge de TF-2660)',
        sansFinal.code === 1 && sansFinal.fails.length === 1 && sansFinal.autres.length === 0 &&
        sansFinal.fails[0].message.includes('utilisateur_final: true')],
      ['3. citation de la session, meme avec « ledger seq » -> FAIL citation (une session n\'est pas le porteur)',
        citationSession.code === 1 && citationSession.fails.length === 1 &&
        citationSession.fails[0].message.includes('réponse humaine du ledger')],
      ['4. citation sans entree de ledger -> FAIL citation',
        citationSansLedger.code === 1 && citationSansLedger.fails.length === 1 &&
        citationSansLedger.fails[0].message.includes('réponse humaine du ledger')],
      ['5. role absent du referentiel -> FAIL qui le nomme et liste les roles',
        roleInconnu.code === 1 && roleInconnu.fails.length === 1 &&
        roleInconnu.fails[0].message.includes('programme partenaire') && roleInconnu.fails[0].message.includes('Salarié')],
      ['6. role sans parcours -> FAIL « n\'a aucun parcours » sur ce role seul',
        sansParcours.code === 1 && sansParcours.fails.length === 1 &&
        sansParcours.fails[0].message.includes('Salarié') && sansParcours.fails[0].message.includes('aucun parcours')],
      ['7. referentiel sans cle `parcours` -> FAIL par partie prenante, cle S6 nommee (aucune migration silencieuse)',
        refAnterieur.code === 1 && refAnterieur.fails.length >= 2 &&
        refAnterieur.fails.every(c => c.message.includes('ne correspond à aucun rôle') || c.message.includes('parcours'))],
      ['8. remede joue : utilisateur final nomme et citation du ledger -> T7 PASS, exit 0',
        remede.code === 0 && remede.fails.length === 0 && remede.t7.length === 4],
      ['9. sans --cascade -> aucun constat T7, exit 0 : rien ne change pour un referentiel sans cascade',
        sansCascade.code === 0 && sansCascade.t7.length === 0],
      ['10. fixture verte de la cascade -> T7 PASS sur 4 constats (2 parties, utilisateur final, citation)',
        verte.code === 0 && verte.fails.length === 0 && verte.t7.length === 4]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-tracabilite.mjs (branche TF-2660, T7 parties prenantes de la cascade, fixtures ephemeres, un FAIL isole par cas + remede)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : ${[sansPartie, sansFinal, citationSession, citationSansLedger, roleInconnu, sansParcours, refAnterieur, remede, sansCascade, verte].map((x, i) => `${i + 1}=${x.code}`).join(' ')}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1686 : T6 sur le chemin par defaut, et la vue de la cascade sous double sceau ---
// Reste de TF-1680 : T6 ne se jouait que si oracle-tracabilite recevait --cascade, que le lanceur
// ne passait jamais ; et la vue de la cascade n'avait pas de sceau que T3 sache lire. Ici :
//   A. le lanceur, sur trois dossiers ephemeres ranges comme chez un produit -- cascade saine
//      (T6 juge, PASS), cascade en rupture (T6 juge, FAIL), pas de cascade (rien ne change) ;
//   B. la vue de la cascade, etats que la paire verte/rouge de la boucle ne porte pas, remede joue.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf1686-'))
  try {
    const RUNNER = join(ICI, 'run-oracles-conception.mjs')
    const exigencesVerte = readFileSync(join(VUE_CASCADE_VERTE, 'EXIGENCES.json'), 'utf8')
    const produit = (nom, cascade) => {
      const d = join(tmp, nom)
      mkdirSync(join(d, 'cascade'), { recursive: true })
      writeFileSync(join(d, 'EXIGENCES.json'), exigencesVerte)
      if (cascade !== null) writeFileSync(join(d, 'cascade', 'CASCADE.json'), cascade)
      return join(d, 'EXIGENCES.json')
    }
    const lancerRunner = (exigences) => {
      const r = spawnSync(process.execPath, [RUNNER, exigences, '--seulement=tracabilite', '--json-only'],
        { encoding: 'utf8', windowsHide: true })
      let rapport = null
      try { rapport = JSON.parse(r.stdout) } catch { /* laisse a null */ }
      const tra = rapport?.oracles?.find(o => o.oracle === 'oracle-tracabilite')
      return { code: r.status, rapport, tra, brut: r.stdout + r.stderr }
    }
    const saine = lancerRunner(produit('A1-saine', readFileSync(join(VUE_CASCADE_VERTE, 'cascade', 'CASCADE.json'), 'utf8')))
    const rompue = lancerRunner(produit('A2-rompue', readFileSync(join(CASCADE_ROUGE, 'CASCADE.json'), 'utf8')))
    const absente = lancerRunner(produit('A3-absente', null))

    // B. La vue : copies ephemeres de la fixture verte, une alteration par cas.
    const vueVerte = readFileSync(join(VUE_CASCADE_VERTE, 'CASCADE.md'), 'utf8')
    const cascadeVerte = join(VUE_CASCADE_VERTE, 'cascade', 'CASCADE.json')
    const jugerVue = (nom, { vue = vueVerte, exigences = join(VUE_CASCADE_VERTE, 'EXIGENCES.json'), cascade = cascadeVerte } = {}) => {
      const chemin = join(tmp, `${nom}-CASCADE.md`)
      writeFileSync(chemin, vue)
      const r = lancer('oracle-tracabilite.mjs', [exigences, ...(cascade ? ['--cascade', cascade] : []), '--vue', chemin])
      const de = (regle) => (r.rapport?.constats ?? []).filter(c => c.regle === regle)
      return { code: r.code, t3: de('T3'), t5: de('T5') }
    }
    const seul = (constats, statut) => constats.length === 1 && constats[0].statut === statut
    const sansCascade = jugerVue('B1-sans-cascade', { cascade: null })
    const remede = jugerVue('B2-remede')
    const refModifie = (() => {
      const chemin = join(tmp, 'B3-EXIGENCES.json')
      const ref = JSON.parse(exigencesVerte)
      ref.exigences[0].critere = ref.exigences[0].critere + ' '
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      return jugerVue('B3-referentiel-modifie', { exigences: chemin })
    })()
    const sansRef = jugerVue('B4-sans-referentiel-sha', { vue: vueVerte.replace(/<!-- referentiel-sha256: [0-9a-f]{64} -->\r?\n/, '') })
    const retouchee = jugerVue('B5-corps-retouche', { vue: vueVerte.replace('## Tactique', '## Tactique\n\nAjout ecrit a la main.') })
    const vueOrdinaire = lancer('oracle-tracabilite.mjs', [join(CORPS_VERTE, 'EXIGENCES.json'), '--vue',
      join(CORPS_VERTE, 'CADRAGE-DESIGN.md'), '--cascade', cascadeVerte])

    const cas = [
      ['A1. lanceur, cascade/CASCADE.json a cote du referentiel -> passee d\'office (champ `cascade`), tracabilite PASS',
        saine.code === 0 && String(saine.rapport?.cascade ?? '').endsWith('CASCADE.json') && saine.tra?.verdict === 'PASS'],
      ['A2. lanceur, cascade en rupture -> T6 juge par defaut, tracabilite FAIL qui nomme la tactique',
        rompue.code === 1 && rompue.tra?.verdict === 'FAIL' && String(rompue.tra?.resume).includes('TAC-')],
      ['A3. lanceur, aucune cascade -> `cascade` null, tracabilite PASS : rien ne change',
        absente.code === 0 && absente.rapport?.cascade === null && absente.tra?.verdict === 'PASS'],
      ['B1. vue de la cascade sans --cascade -> T3 FAIL qui donne le remede (--cascade)',
        sansCascade.code === 1 && seul(sansCascade.t3, 'FAIL') && sansCascade.t3[0].message.includes('--cascade')],
      ['B2. remede joue : meme vue, --cascade fourni -> T3 PASS, T5 PASS, exit 0',
        remede.code === 0 && seul(remede.t3, 'PASS') && seul(remede.t5, 'PASS')],
      ['B3. referentiel modifie apres scellement -> T3 FAIL « autre referentiel », T5 reste PASS',
        refModifie.code === 1 && seul(refModifie.t3, 'FAIL') && refModifie.t3[0].message.includes('autre référentiel') &&
        seul(refModifie.t5, 'PASS')],
      ['B4. ligne referentiel-sha256 retiree -> T3 FAIL, T5 reste PASS (la ligne est hors du corps)',
        sansRef.code === 1 && seul(sansRef.t3, 'FAIL') && sansRef.t3[0].message.includes('referentiel-sha256') &&
        seul(sansRef.t5, 'PASS')],
      ['B5. corps retouche a la main -> T5 FAIL, T3 reste PASS',
        retouchee.code === 1 && seul(retouchee.t5, 'FAIL') && seul(retouchee.t3, 'PASS')],
      // T6 y echoue (cette cascade ne cite pas ce referentiel) : seul T3 est regarde ici.
      ['B6. temoin : une vue ordinaire (CADRAGE-DESIGN.md) jugee avec --cascade reste jugee sur le referentiel',
        seul((vueOrdinaire.rapport?.constats ?? []).filter(c => c.regle === 'T3'), 'PASS') &&
        (vueOrdinaire.rapport?.constats ?? []).find(c => c.regle === 'T3').message === 'vue alignée sur la source']
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('run-oracles-conception.mjs + oracle-tracabilite.mjs (branche TF-1686, cascade par defaut et vue scellee, fixtures ephemeres)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         lanceur : saine=${saine.code} rompue=${rompue.code} absente=${absente.code} | ` +
        `vue : B1=${sansCascade.code} B2=${remede.code} B3=${refModifie.code} B4=${sansRef.code} B5=${retouchee.code} B6=${vueOrdinaire.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0814 : E10 juge, et l'ecart d'une exigence socle a un lieu ou s'ecrire -----
// Le schema du referentiel propose d'office TROIS exigences socle candidates -- donnees de
// demonstration invisibles en production, donnees volatiles editables/datees/sourcees, effet
// observable de tout element interactif -- avec la meme regle que la surface implicite : chacune
// est RETENUE ou ECARTEE explicitement. L'ecart ne vivait qu'en prose, section 7 d'EXIGENCES.md,
// qu'aucun des onze oracles ne prend en entree : une candidate oubliee et une candidate ecartee
// en connaissance de cause produisaient le MEME referentiel. Le champ racine
// `ecarts_exigences_socle` comble ce trou ; E10 juge, ce qui oblige a prouver TROIS etats plus
// les TROIS facons dont un ecart ne tient pas :
//   1. les trois candidates portees, AUCUN champ d'ecart    -> PASS (referentiel anterieur)
//   2. candidate absente + ecart valide                     -> PASS, message « [ECARTE] »
//   3. candidate absente + aucun ecart                      -> FAIL, la candidate NOMMEE
//   4. ecart au motif trop court (< 20 caracteres)          -> FAIL (temoin : le motif est lu)
//   5. ecart designant une cle hors de la liste close       -> FAIL (temoin : la cle est lue)
//   6. ecart a la date hors format AAAA-MM-JJ               -> FAIL (temoin : la date est lue)
// Il n'y a pas de quatrieme ETAT : contrairement a S4, aucune condition d'applicabilite n'est
// inferee -- un produit sans donnee de production ou sans element interactif ECRIT son ecart.
// La candidate mise en jeu est celle des donnees de demonstration : les deux autres restent
// portees par une exigence, ce qui ISOLE la mesure sur une seule d'entre elles.
// Fixtures ephemeres, comme TF-0114, TF-0799 et TF-0811.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0814-'))
  try {
    const CANDIDATES = {
      demonstration: {
        surface: { id: 'S-01', type: 'regle', libelle: 'Jeu de demonstration' },
        enonce: 'Le jeu de démonstration reste invisible hors de son environnement dédié.',
        critere: "En l'absence du drapeau d'environnement dédié, aucune donnée de démonstration n'est affichée."
      },
      volatiles: {
        surface: { id: 'S-02', type: 'objet', libelle: 'Catalogue des formations' },
        enonce: 'Le catalogue des formations est édité en base, sans livraison de code.',
        critere: 'La date de mise à jour et la source de chaque fiche du catalogue sont présentes, chacune non vide.'
      },
      effet: {
        surface: { id: 'S-03', type: 'parcours', libelle: 'Inscription a une session' },
        enonce: 'Chaque élément interactif du produit produit un effet observable.',
        critere: "Un message de confirmation est affiché après l'envoi du formulaire d'inscription."
      },
      // TF-2611 : la quatrieme candidate, l'identite unique (une porte humaine par environnement,
      // une identite par personne, les fonctions portees par des affectations).
      identite: {
        surface: { id: 'S-04', type: 'regle', libelle: 'Identite unique par personne' },
        enonce: "Le produit n'ouvre qu'une seule porte humaine par environnement, avec une identité par personne.",
        critere: 'Un second compte créé pour la même personne est rejeté.'
      }
    }
    const ECART_VALIDE = {
      element: 'donnees-demonstration',
      motif: "le produit n'embarque aucun jeu de demonstration : la recette se fait sur un extrait anonymise depose hors du binaire livre",
      // TF-2132 : la decision humaine est referencee (D-N), comme l'ecart de surface (TF-2119)
      decide_par: 'le commanditaire du produit (décision D-1)',
      date: '2026-09-05'
    }

    // Le referentiel se construit DEPUIS les candidates retenues : retirer une candidate retire
    // aussi son element de surface, sans quoi E9 (couverture d'ensemble) echouerait pour une
    // raison etrangere a ce qu'on mesure.
    const referentiel = (cles, ecarts) => {
      const retenues = cles.map(c => CANDIDATES[c])
      const ref = {
        projet: 'Fixture TF-0814 (exigences socle candidates)',
        besoins: [{ id: 'B-01', enonce: 'Le produit doit tenir les trois lois transverses du socle.' }],
        surface: retenues.map(c => c.surface),
        exigences: retenues.map((c, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: c.enonce,
          critere: c.critere,
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-0814' },
          surface: [c.surface.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_exigences_socle = ecarts
      return ref
    }

    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-exigences.mjs', [chemin])
      const constats = r.rapport?.constats ?? []
      const e10 = constats.filter(c => c.regle === 'E10')
      return {
        code: r.code,
        e10,
        fails: e10.filter(c => c.statut === 'FAIL'),
        autresFails: constats.filter(c => c.statut === 'FAIL' && c.regle !== 'E10'),
        sur: (fragment) => e10.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const TOUTES = ['demonstration', 'volatiles', 'effet', 'identite']
    const SANS_DEMO = ['volatiles', 'effet', 'identite']
    const SANS_IDENTITE = ['demonstration', 'volatiles', 'effet']
    // TF-2611 : l'ecart de la quatrieme candidate, motif d'au moins 20 caracteres, decision referencee.
    const ECART_IDENTITE = {
      element: 'identite-unique',
      motif: "produit interne sans compte propre : l'acces se regle dans l'annuaire de l'entreprise, hors du produit",
      decide_par: 'le commanditaire du produit (décision D-2)',
      date: '2026-11-16'
    }
    const completes = jouer('1-quatre-candidates', referentiel(TOUTES))
    const identiteNue = jouer('8-identite-sans-retenue-ni-ecart', referentiel(SANS_IDENTITE))
    const identiteEcartee = jouer('9-identite-ecartee', referentiel(SANS_IDENTITE, [ECART_IDENTITE]))
    const identiteMotifCourt = jouer('10-identite-motif-court',
      referentiel(SANS_IDENTITE, [{ ...ECART_IDENTITE, motif: 'pas utile' }]))
    const ecartee = jouer('2-ecart-valide', referentiel(SANS_DEMO, [ECART_VALIDE]))
    const oubli = jouer('3-aucun-ecart', referentiel(SANS_DEMO))
    const motifCourt = jouer('4-motif-trop-court',
      referentiel(SANS_DEMO, [{ ...ECART_VALIDE, motif: 'pas utile' }]))
    const cleInconnue = jouer('5-cle-hors-liste',
      referentiel(SANS_DEMO, [{ ...ECART_VALIDE, element: 'donnees-de-demo' }]))
    const dateInvalide = jouer('6-date-hors-format',
      referentiel(SANS_DEMO, [{ ...ECART_VALIDE, date: '05/09/2026' }]))

    // Le sceau de la vue derivee : la fixture VERTE dediee porte son CADRAGE-DESIGN.md
    // regenere, section « Exigences socle ecartees » comprise. Une vue qui ne porterait pas le
    // champ neuf serait indetectable ici -- c'est T3, sur l'empreinte de la source, qui le dit.
    const sceau = lancer('oracle-tracabilite.mjs',
      [join(SOCLE_VERTE, 'EXIGENCES.json'), '--vue', join(SOCLE_VERTE, 'CADRAGE-DESIGN.md')])
    const t3 = (sceau.rapport?.constats ?? []).find(c => c.regle === 'T3')
    const vueCadrage = readFileSync(join(SOCLE_VERTE, 'CADRAGE-DESIGN.md'), 'utf8')

    const cas = [
      ["1. les quatre candidates portees, aucun champ d'ecart -> PASS (referentiel anterieur)",
        completes.code === 0 && completes.fails.length === 0 && completes.e10.length === 4],
      ['2. candidate absente + ecart valide -> PASS imprime « [ECARTE] »',
        ecartee.code === 0 && ecartee.fails.length === 0 &&
        (ecartee.sur('donnees-demonstration')?.message ?? '').includes('[ÉCARTÉ]')],
      ['3. candidate absente + aucun ecart -> FAIL, la candidate NOMMEE',
        oubli.code === 1 && oubli.fails.length === 1 && oubli.autresFails.length === 0 &&
        oubli.fails[0].message.includes('Données de démonstration invisibles en production')],
      ['4. ecart au motif trop court -> FAIL nommant `motif`',
        motifCourt.code === 1 && motifCourt.fails.length === 1 &&
        motifCourt.fails[0].message.includes('motif')],
      ["5. ecart hors liste close -> FAIL sur l'ecart ET sur la candidate restee nue",
        cleInconnue.code === 1 && cleInconnue.fails.length === 2],
      ['6. ecart a la date hors format -> FAIL nommant `date`',
        dateInvalide.code === 1 && dateInvalide.fails.length === 1 &&
        dateInvalide.fails[0].message.includes('date')],
      ['7. vue derivee regeneree sur la fixture verte : T3 PASS et le champ y figure',
        sceau.code === 0 && t3?.statut === 'PASS' &&
        vueCadrage.includes('ecarts_exigences_socle') &&
        vueCadrage.includes('donnees-demonstration')],
      // TF-2611 : la quatrieme candidate. Rouge, vert, et le temoin du motif lu.
      ["8. identite unique ni retenue ni ecartee -> FAIL, la candidate NOMMEE (rouge de TF-2611)",
        identiteNue.code === 1 && identiteNue.fails.length === 1 && identiteNue.autresFails.length === 0 &&
        identiteNue.fails[0].message.includes('Une seule porte humaine par environnement, une identité par personne')],
      ['9. identite unique ecartee, motif et decision referencee -> PASS « [ECARTE] » (le vert)',
        identiteEcartee.code === 0 && identiteEcartee.fails.length === 0 &&
        (identiteEcartee.sur('identite-unique')?.message ?? '').includes('[ÉCARTÉ]')],
      ["10. ecart d'identite au motif trop court -> FAIL nommant `motif` (temoin : le motif est lu)",
        identiteMotifCourt.code === 1 && identiteMotifCourt.fails.length === 1 &&
        identiteMotifCourt.fails[0].message.includes('motif')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-0814 et TF-2611, fixtures ephemeres, 3 etats + 3 temoins + la quatrieme candidate)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${completes.code} 2=${ecartee.code} 3=${oubli.code} ` +
        `4=${motifCourt.code} 5=${cleInconnue.code} 6=${dateInvalide.code} 7=${sceau.code} ` +
        `8=${identiteNue.code} 9=${identiteEcartee.code} 10=${identiteMotifCourt.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2132 : un ecart d'exigence socle (E10) est une DECISION HUMAINE REFERENCEE -----
// Fait : TF-2119 a pose, pour l'ecart de surface implicite (S4, S5), la condition d'une decision
// humaine referencee (aucune session, aucun agent, aucun build ; identifiant D-N, entree de
// ledger ou citation humaine datee). E10 partageait le contrat commun `defautDEcart` mais pas
// cette condition : un ecart au socle acceptait encore « la session de build » ou un nom seul. La
// loi n° 3 vaut pour l'exigence socle comme pour la surface. Les deux sens, la candidate des
// donnees de demonstration etant seule mise en jeu (volatiles et effet restent portees) :
//   1. « la session de build »                        -> FAIL nommant `decide_par` et la session
//   2. « un agent de campagne »                       -> FAIL (temoin : toute machine est lue)
//   3. un humain nomme sans reference                 -> FAIL « aucune decision humaine referencee »
//   4. l'humain ET la machine                         -> FAIL (documente : le nom sort de decide_par)
//   5. citation humaine sans date                     -> FAIL
//   6. remede joue, forme D-N                         -> PASS « [ECARTE] »
//   7. remede joue, forme entree de ledger            -> PASS « [ECARTE] »
//   8. remede joue, forme citation humaine datee      -> PASS « [ECARTE] »
//   9. le FAIL d'une candidate sans ecart enonce la condition (le message propose le remede)
//  10. le message d'un decideur refuse parle de l'exigence socle, pas de la surface implicite
// Fixtures ephemeres, comme TF-0814 dont la branche reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2132-'))
  try {
    const RETENUES = [
      {
        surface: { id: 'S-02', type: 'objet', libelle: 'Catalogue des formations' },
        enonce: 'Le catalogue des formations est édité en base, sans livraison de code.',
        critere: 'La date de mise à jour et la source de chaque fiche du catalogue sont présentes, chacune non vide.'
      },
      {
        surface: { id: 'S-03', type: 'parcours', libelle: 'Inscription a une session' },
        enonce: 'Chaque élément interactif du produit produit un effet observable.',
        critere: "Un message de confirmation est affiché après l'envoi du formulaire d'inscription."
      },
      // TF-2611 : la quatrieme candidate reste portee, pour isoler la mesure sur les donnees de demonstration.
      {
        surface: { id: 'S-04', type: 'regle', libelle: 'Identite unique par personne' },
        enonce: "Le produit n'ouvre qu'une seule porte humaine par environnement, avec une identité par personne.",
        critere: 'Un second compte créé pour la même personne est rejeté.'
      }
    ]
    const ECART = (decidePar) => ({
      element: 'donnees-demonstration',
      motif: "le produit n'embarque aucun jeu de demonstration : la recette se fait sur un extrait anonymise depose hors du binaire livre",
      decide_par: decidePar,
      date: '2026-11-04'
    })
    const referentiel = (ecarts) => {
      const ref = {
        projet: 'Fixture TF-2132 (decision humaine referencee, exigences socle)',
        besoins: [{ id: 'B-01', enonce: 'Le produit doit tenir les trois lois transverses du socle.' }],
        surface: RETENUES.map(c => c.surface),
        exigences: RETENUES.map((c, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: c.enonce,
          critere: c.critere,
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2132' },
          surface: [c.surface.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_exigences_socle = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-exigences.mjs', [chemin])
      const constats = r.rapport?.constats ?? []
      const e10 = constats.filter(c => c.regle === 'E10')
      return {
        code: r.code,
        e10,
        fails: e10.filter(c => c.statut === 'FAIL'),
        autresFails: constats.filter(c => c.statut === 'FAIL' && c.regle !== 'E10'),
        sur: (fragment) => e10.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const session = jouer('1-session-de-build', referentiel([ECART('la session de build')]))
    const agent = jouer('2-agent', referentiel([ECART('un agent de campagne')]))
    const nomSeul = jouer('3-humain-sans-reference', referentiel([ECART('le commanditaire du produit')]))
    const mixte = jouer('4-humain-et-machine',
      referentiel([ECART('le porteur (décision D-12), appliquée par la session')]))
    const citationNue = jouer('5-citation-sans-date',
      referentiel([ECART("le porteur : « pas de donnees de demonstration dans ce produit »")]))
    const parId = jouer('6-identifiant', referentiel([ECART('le porteur (décision D-12 (a))')]))
    const parLedger = jouer('7-ledger', referentiel([ECART('le porteur, entrée de ledger seq 412')]))
    const parCitation = jouer('8-citation-datee', referentiel([ECART(
      'le porteur : « pas de donnees de demonstration dans ce produit », 2026-11-04')]))
    const sansEcart = jouer('9-aucun-ecart', referentiel())

    const cas = [
      ['1. le cas reel -- « la session de build » -> FAIL nommant `decide_par` et la session',
        session.code === 1 && session.fails.length === 1 && session.autresFails.length === 0 &&
        session.fails[0].message.includes('decide_par') &&
        session.fails[0].message.includes('désigne une session, un agent ou un build')],
      ['2. « un agent de campagne » -> FAIL (temoin : toute machine nommee est lue)',
        agent.code === 1 && agent.fails.length === 1 &&
        agent.fails[0].message.includes('désigne une session, un agent ou un build')],
      ['3. un humain nomme sans reference -> FAIL « aucune décision humaine référencée »',
        nomSeul.code === 1 && nomSeul.fails.length === 1 &&
        nomSeul.fails[0].message.includes('aucune décision humaine référencée')],
      ['4. l\'humain ET la machine nommes -> FAIL (le nom de la machine sort de `decide_par`)',
        mixte.code === 1 && mixte.fails.length === 1 &&
        mixte.fails[0].message.includes('désigne une session')],
      ['5. citation humaine sans date -> FAIL « aucune décision humaine référencée »',
        citationNue.code === 1 && citationNue.fails.length === 1 &&
        citationNue.fails[0].message.includes('aucune décision humaine référencée')],
      ['6. remede joue, identifiant de decision D-12 -> PASS « [ECARTE] »',
        parId.code === 0 && parId.fails.length === 0 &&
        (parId.sur('donnees-demonstration')?.message ?? '').includes('[ÉCARTÉ]')],
      ['7. remede joue, entree de ledger seq 412 -> PASS « [ECARTE] »',
        parLedger.code === 0 && parLedger.fails.length === 0 &&
        (parLedger.sur('donnees-demonstration')?.message ?? '').includes('[ÉCARTÉ]')],
      ['8. remede joue, citation humaine datee -> PASS « [ECARTE] »',
        parCitation.code === 0 && parCitation.fails.length === 0 &&
        (parCitation.sur('donnees-demonstration')?.message ?? '').includes('[ÉCARTÉ]')],
      ['9. le FAIL d\'une candidate sans ecart enonce la condition (decision referencee : D-N, ledger, citation)',
        sansEcart.code === 1 && sansEcart.fails.length === 1 &&
        sansEcart.fails[0].message.includes('décision référencée') &&
        sansEcart.fails[0].message.includes('D-N')],
      ['10. le decideur refuse parle de l\'exigence socle, pas de la surface implicite',
        nomSeul.fails.length === 1 &&
        nomSeul.fails[0].message.includes('exigence socle') &&
        !nomSeul.fails[0].message.includes('surface implicite')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-2132, decision humaine referencee pour E10, fixtures ephemeres, 5 rouges + 3 remedes + 2 messages)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${session.code} 2=${agent.code} 3=${nomSeul.code} ` +
        `4=${mixte.code} 5=${citationNue.code} 6=${parId.code} 7=${parLedger.code} ` +
        `8=${parCitation.code} 9=${sansEcart.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2789 : un ecart d'exigence socle SANS OBJET se pose par une MESURE ----------
// Fait (run du 16/11/2026) : un site sans authentification, dont le seul envoi est le formulaire de
// contact, a du poser une decision humaine pour ecarter « identite unique par personne » (E10) ;
// reponse du createur : « on se demande meme pourquoi tu me poses la question ». Quand l'objet de la
// candidate n'existe pas, il n'y a rien a arbitrer : l'ecart porte `sans_objet: { commande, constat }`
// et tient sans decideur humain. La decision humaine reste due quand l'objet existe (sans la cle).
// La candidate de l'identite unique est seule mise en jeu (les trois autres restent portees).
//   1. LE CAS REEL, avant : la session ecarte sans mesure       -> FAIL (inchange : sans mesure, rien ne change)
//   2. le remede : meme ecart + `sans_objet` valide              -> PASS « [ECARTE] », la commande citee
//   3. `sans_objet` sans commande                                -> FAIL nommant `sans_objet.commande`
//   4. commande trop courte (« grep »)                           -> FAIL (temoin : la commande est lue)
//   5. constat trop court (« 0 »)                                -> FAIL nommant `sans_objet.constat`
//   6. `sans_objet` qui n'est pas un objet (« oui »)             -> FAIL
//   7. mesure valide, motif trop court                           -> FAIL nommant `motif` (le contrat commun reste lu)
//   8. mesure valide, `decide_par` vide                          -> FAIL nommant `decide_par` (qui consigne reste dit)
//   9. mesure valide, cle hors de la liste close                 -> FAIL (la candidate reste nue)
//  10. le decideur humain reference SANS mesure reste accepte    -> PASS « decide par » (la voie humaine est intacte)
//  11. le FAIL d'une candidate sans ecart propose `sans_objet` (le remede propose est joue en 2)
//  12. la prose declare la forme (SKILL.md et schema-referentiel.md) : une regle de l'oracle que le
//      skill qui le mobilise ne decrit pas est le defaut de TF-2785, rejoue ici pour cette regle-ci
// Fixtures ephemeres, comme TF-0814 et TF-2132 dont la branche reprend l'idiome.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf2789-'))
  try {
    const RETENUES = [
      {
        surface: { id: 'S-01', type: 'regle', libelle: 'Jeu de demonstration' },
        enonce: 'Le jeu de démonstration reste invisible hors de son environnement dédié.',
        critere: "En l'absence du drapeau d'environnement dédié, aucune donnée de démonstration n'est affichée."
      },
      {
        surface: { id: 'S-02', type: 'objet', libelle: 'Catalogue des formations' },
        enonce: 'Le catalogue des formations est édité en base, sans livraison de code.',
        critere: 'La date de mise à jour et la source de chaque fiche du catalogue sont présentes, chacune non vide.'
      },
      {
        surface: { id: 'S-03', type: 'parcours', libelle: 'Envoi du formulaire de contact' },
        enonce: 'Chaque élément interactif du produit produit un effet observable.',
        critere: "Un message de confirmation est affiché après l'envoi du formulaire de contact."
      }
    ]
    const MESURE = {
      commande: 'git grep -il -E "mot de passe|connexion|authentification" -- src',
      constat: "0 fichier : aucun écran, aucune route et aucune table de comptes dans le dépôt"
    }
    const ECART = (extra) => ({
      element: 'identite-unique',
      motif: "site sans authentification : le seul envoi est le formulaire de contact, aucun compte n'existe",
      decide_par: 'la session de conception',
      date: '2026-11-16',
      ...extra
    })
    const referentiel = (ecarts) => {
      const ref = {
        projet: 'Fixture TF-2789 (ecart sans objet, exigences socle)',
        besoins: [{ id: 'B-01', enonce: 'Le produit doit tenir les lois transverses du socle.' }],
        surface: RETENUES.map(c => c.surface),
        exigences: RETENUES.map((c, i) => ({
          id: `E-${String(i + 1).padStart(3, '0')}`,
          besoin: 'B-01',
          enonce: c.enonce,
          critere: c.critere,
          palier: 'MVP',
          statut_epistemique: { nature: 'fait constaté', source: 'fixture TF-2789' },
          surface: [c.surface.id],
          cotation: { impact: 3, confiance: 3, effort: 2 }
        }))
      }
      if (ecarts !== undefined) ref.ecarts_exigences_socle = ecarts
      return ref
    }
    const jouer = (nom, ref) => {
      const chemin = join(tmp, `EXIGENCES-${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref, null, 2) + NL)
      const r = lancer('oracle-exigences.mjs', [chemin])
      const constats = r.rapport?.constats ?? []
      const e10 = constats.filter(c => c.regle === 'E10')
      return {
        code: r.code,
        e10,
        fails: e10.filter(c => c.statut === 'FAIL'),
        autresFails: constats.filter(c => c.statut === 'FAIL' && c.regle !== 'E10'),
        sur: (fragment) => e10.find(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const sessionSansMesure = jouer('1-session-sans-mesure', referentiel([ECART()]))
    const sansObjet = jouer('2-sans-objet', referentiel([ECART({ sans_objet: MESURE })]))
    const sansCommande = jouer('3-sans-commande',
      referentiel([ECART({ sans_objet: { constat: MESURE.constat } })]))
    const commandeCourte = jouer('4-commande-courte',
      referentiel([ECART({ sans_objet: { ...MESURE, commande: 'grep' } })]))
    const constatCourt = jouer('5-constat-court',
      referentiel([ECART({ sans_objet: { ...MESURE, constat: '0' } })]))
    const pasUnObjet = jouer('6-pas-un-objet', referentiel([ECART({ sans_objet: 'oui' })]))
    const motifCourt = jouer('7-motif-court',
      referentiel([ECART({ sans_objet: MESURE, motif: 'pas de compte' })]))
    const sansSigne = jouer('8-decide-par-vide',
      referentiel([ECART({ sans_objet: MESURE, decide_par: '' })]))
    const cleInconnue = jouer('9-cle-hors-liste',
      referentiel([ECART({ sans_objet: MESURE, element: 'identite' })]))
    const humainSansMesure = jouer('10-humain-sans-mesure',
      referentiel([ECART({ decide_par: 'le commanditaire du produit (décision D-3)' })]))
    const sansEcart = jouer('11-aucun-ecart', referentiel())

    const lire = (chemin) => readFileSync(join(ICI, '..', ...chemin.split('/')), 'utf8')
    const skillTexte = lire('skills/redige-les-exigences/SKILL.md')
    const schemaTexte = lire('skills/redige-les-exigences/references/schema-referentiel.md')

    const cas = [
      ['1. le cas reel -- la session ecarte sans mesure -> FAIL nommant `decide_par` (rien ne change sans `sans_objet`)',
        sessionSansMesure.code === 1 && sessionSansMesure.fails.length === 1 &&
        sessionSansMesure.autresFails.length === 0 &&
        sessionSansMesure.fails[0].message.includes('désigne une session, un agent ou un build')],
      ['2. remede joue -- meme ecart, `sans_objet` valide -> PASS « [ECARTE] », la commande et le constat cites',
        sansObjet.code === 0 && sansObjet.fails.length === 0 &&
        (sansObjet.sur('identite-unique')?.message ?? '').includes('[ÉCARTÉ]') &&
        (sansObjet.sur('identite-unique')?.message ?? '').includes('sans objet') &&
        (sansObjet.sur('identite-unique')?.message ?? '').includes(MESURE.commande)],
      ['3. `sans_objet` sans commande -> FAIL nommant `sans_objet.commande`',
        sansCommande.code === 1 && sansCommande.fails.length === 1 &&
        sansCommande.fails[0].message.includes('sans_objet.commande')],
      ['4. commande trop courte (« grep ») -> FAIL nommant `sans_objet.commande` (temoin : la commande est lue)',
        commandeCourte.code === 1 && commandeCourte.fails.length === 1 &&
        commandeCourte.fails[0].message.includes('sans_objet.commande')],
      ['5. constat trop court (« 0 ») -> FAIL nommant `sans_objet.constat`',
        constatCourt.code === 1 && constatCourt.fails.length === 1 &&
        constatCourt.fails[0].message.includes('sans_objet.constat')],
      ['6. `sans_objet` qui n\'est pas un objet -> FAIL',
        pasUnObjet.code === 1 && pasUnObjet.fails.length === 1 &&
        pasUnObjet.fails[0].message.includes('n\'est pas un objet')],
      ['7. mesure valide, motif trop court -> FAIL nommant `motif` (le contrat commun reste lu)',
        motifCourt.code === 1 && motifCourt.fails.length === 1 &&
        motifCourt.fails[0].message.includes('motif')],
      ['8. mesure valide, `decide_par` vide -> FAIL nommant `decide_par` (celui qui consigne reste dit)',
        sansSigne.code === 1 && sansSigne.fails.length === 1 &&
        sansSigne.fails[0].message.includes('decide_par')],
      ['9. mesure valide, cle hors liste close -> FAIL sur l\'ecart ET sur la candidate restee nue',
        cleInconnue.code === 1 && cleInconnue.fails.length === 2],
      ['10. decideur humain reference SANS mesure -> PASS « decide par » (la voie humaine est intacte)',
        humainSansMesure.code === 0 && humainSansMesure.fails.length === 0 &&
        (humainSansMesure.sur('identite-unique')?.message ?? '').includes('décidé par') &&
        !(humainSansMesure.sur('identite-unique')?.message ?? '').includes('sans objet')],
      ['11. le FAIL d\'une candidate sans ecart propose `sans_objet { commande, constat }` (remede joue en 2)',
        sansEcart.code === 1 && sansEcart.fails.length === 1 &&
        sansEcart.fails[0].message.includes('sans_objet') &&
        sansEcart.fails[0].message.includes('commande, constat')],
      ['12. SKILL.md et schema-referentiel.md decrivent `sans_objet` (le skill ne reste pas en retard sur son oracle)',
        skillTexte.includes('sans_objet') && schemaTexte.includes('sans_objet') &&
        schemaTexte.includes('sans_objet.commande') && schemaTexte.includes('sans_objet.constat')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-2789, ecart sans objet pour E10, fixtures ephemeres, 8 rouges + remede + voie humaine intacte + prose)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${sessionSansMesure.code} 2=${sansObjet.code} 3=${sansCommande.code} ` +
        `4=${commandeCourte.code} 5=${constatCourt.code} 6=${pasUnObjet.code} 7=${motifCourt.code} ` +
        `8=${sansSigne.code} 9=${cleInconnue.code} 10=${humainSansMesure.code} 11=${sansEcart.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0818 : le sceau prouvait la provenance, jamais le contenu -----------------
// T3 compare l'empreinte que la vue PORTE a celle de sa SOURCE : elle dit d'ou vient la vue,
// jamais ce qu'elle contient. Mesure du 05/09/2026 : la section « Surface implicite ecartee »
// retiree d'un CADRAGE-DESIGN.md -- en-tete laisse intact -- et T3 rendait PASS, verdict
// global PASS, exit 0 ; deux ecarts opposables disparaissaient sans juge. La vue porte donc
// desormais AUSSI l'empreinte de son propre corps, et T5 la recalcule. Six etats a prouver :
//   1. vue intacte                                        -> PASS (T3 et T5)
//   2. vue amputee, en-tete intact                        -> FAIL « corps de la vue altere »,
//                                                            T3 restant PASS (T5 seule voit)
//   3. LA MESURE D'AVANT : amputee ET sans corps-sha256   -> PASS, mais T5 le DIT en SANS_OBJET
//   4. un seul mot change dans le corps                   -> FAIL (temoin : pas que l'amputation)
//   5. la meme vue amputee, RESCELLEE sur son corps       -> PASS (le controle est calculable,
//                                                            le sceau ne se hache pas lui-meme)
//   6. la phrase citee de `vues.md` y est encore, mot pour mot (une citation qui derive de sa
//      source est une transcription sans correspondance -- le defaut que ce lot ne doit pas creer)
// Fixtures ephemeres pour 3, 4 et 5 ; fixtures dediees versionnees pour 1 et 2.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0818-'))
  try {
    const CIBLE = join(CORPS_VERTE, 'EXIGENCES.json')
    const RE_SCEAU = /<!--\s*corps-sha256:\s*[0-9a-f]{64}\s*-->[^\S\r\n]*\r?\n/i
    const vueIntacte = readFileSync(join(CORPS_VERTE, 'CADRAGE-DESIGN.md'), 'utf8')
      .replace(/\r\n/g, NL)
    const vueAmputee = readFileSync(join(CORPS_ROUGE, 'CADRAGE-DESIGN.md'), 'utf8')
      .replace(/\r\n/g, NL)

    // Chaque cas dans son propre dossier, la vue gardant son NOM reel : le rappel des sections
    // attendues est indexe sur le nom de fichier de la vue, et un `2-amputee.md` ne le
    // declencherait pas -- le self-test jugerait alors un message que personne ne recoit.
    const jouer = (nom, texte) => {
      const dossier = join(tmp, nom)
      mkdirSync(dossier)
      const chemin = join(dossier, 'CADRAGE-DESIGN.md')
      writeFileSync(chemin, texte)
      const r = lancer('oracle-tracabilite.mjs', [CIBLE, '--vue', chemin])
      const de = (regle) => (r.rapport?.constats ?? []).find(c => c.regle === regle)
      return { code: r.code, t3: de('T3'), t5: de('T5') }
    }

    const intacte = jouer('1-intacte', vueIntacte)
    const amputee = jouer('2-amputee', vueAmputee)
    // 3. la mesure d'avant correctif, rejouee : meme amputation, mais vue NON MIGREE
    const avant = jouer('3-avant-correctif', vueAmputee.replace(RE_SCEAU, ''))
    // 4. un seul mot du corps change -- l'amputation n'est pas le seul cas
    const unMot = jouer('4-un-mot-change',
      vueIntacte.replace('le commanditaire du produit', 'le commanditaire du produiT'))
    // 5. la vue amputee RESCELLEE sur son propre corps : le controle est calculable
    const corpsAmpute = vueAmputee.slice(vueAmputee.match(RE_SCEAU)[0].length +
      vueAmputee.match(RE_SCEAU).index)
    const rescellee = jouer('5-rescellee', vueAmputee.replace(RE_SCEAU,
      `<!-- corps-sha256: ${createHash('sha256').update(corpsAmpute, 'utf8').digest('hex')} -->${NL}`))

    // 6. la citation embarquee dans le message d'echec est-elle encore celle du contrat ?
    const citee = (amputee.t5?.message ?? '').match(/: "([^"]+)"/)?.[1] ?? ''
    const contrat = readFileSync(
      join(ICI, '..', 'skills', 'derive-les-vues', 'references', 'vues.md'), 'utf8')
      .replace(/\*/g, '').replace(/\s+/g, ' ')
    const citationTenue = citee.length > 60 && contrat.includes(citee.replace(/\s+/g, ' '))

    const cas = [
      ['1. vue intacte -> PASS, T3 et T5 verts',
        intacte.code === 0 && intacte.t3?.statut === 'PASS' && intacte.t5?.statut === 'PASS'],
      ['2. vue amputee, en-tete intact -> FAIL « corps de la vue altere », T3 restant PASS',
        amputee.code === 1 && amputee.t3?.statut === 'PASS' &&
        amputee.t5?.statut === 'FAIL' && amputee.t5.message.includes('corps de la vue altéré')],
      ['3. la mesure d\'avant : amputee sans corps-sha256 -> PASS, mais T5 le DIT (SANS_OBJET)',
        avant.code === 0 && avant.t3?.statut === 'PASS' &&
        avant.t5?.statut === 'SANS_OBJET' && avant.t5.message.includes('corps-sha256')],
      ['4. un seul mot change dans le corps -> FAIL (temoin : pas que l\'amputation)',
        unMot.code === 1 && unMot.t5?.statut === 'FAIL'],
      ['5. la meme vue amputee, RESCELLEE sur son corps -> PASS (le sceau ne se hache pas lui-meme)',
        rescellee.code === 0 && rescellee.t5?.statut === 'PASS'],
      ['6. la phrase citee dans le FAIL est encore celle de `vues.md`, mot pour mot',
        citationTenue]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-tracabilite.mjs (branche TF-0818, fixtures dediees + ephemeres, 5 etats + 1 temoin)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${intacte.code} 2=${amputee.code} 3=${avant.code} ` +
        `4=${unMot.code} 5=${rescellee.code} ; citation retrouvee : ${citationTenue}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0827 : la SECONDE famille de vues gardait le sceau de la source seul --------
// TF-0818 a donne aux vues derivees d'EXIGENCES.json l'empreinte de leur propre corps. Les vues
// par PROFIL, derivees d'un RETRO-MODELE.md, restaient scellees par source_sha256 seul --
// exactement l'etat corrige la veille sur la premiere famille. Et l'oracle portait DEJA la
// seconde variante que le lot avait laissee de cote : VP4 verifie une liste CLOSE de sections
// imposees par profil. Elle ne voit pas l'amputation qui compte. Mesure du 05/09/2026 sur
// fixtures/vues-profil-verte : la section « Regles de gestion » VIDEE de son contenu, le TITRE
// LAISSE EN PLACE (161 caracteres de corps sur 598, plus du quart de la vue), rendait VP1, VP2,
// VP3 et VP4 tous PASS, exit 0 -- la decision disparue etait indetectable. Contre-mesure du meme
// banc : la meme section retiree AVEC son titre fait bien echouer VP4, et c'est la SEULE
// amputation que la liste close attrape.
// Ce qui est prouve ici, dans les deux sens, sur le patron eprouve de TF-0818 :
//   1. vue intacte                                          -> PASS (VP2 et VP5)
//   2. section VIDEE, titre garde                           -> FAIL VP5, VP2 ET VP4 restant PASS
//                                                              (la mesure du 05/09, cette fois jugee)
//   3. LA MESURE D'AVANT : videe ET sans corps_sha256       -> PASS, mais VP5 le DIT (SANS_OBJET)
//   4. CONTRE-MESURE : section retiree AVEC son titre       -> VP4 FAIL (ce que la liste close
//                                                              attrape) ET VP5 FAIL
//   5. un seul mot change dans le corps                     -> FAIL (temoin : pas que l'amputation)
//   6. la meme vue videe, RESCELLEE sur son corps           -> PASS (le sceau ne se hache pas
//                                                              lui-meme : il vit dans le frontmatter)
//   7. corps_sha256 present mais illisible (pas 64 hex)     -> FAIL, jamais SANS_OBJET
// Fixtures ephemeres pour 3 a 7 ; fixtures dediees versionnees pour 1 et 2.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0827-'))
  try {
    const MODELE = readFileSync(join(CORPS_PROFIL_VERTE, 'RETRO-MODELE.md'), 'utf8')
    const vueIntacte = readFileSync(join(CORPS_PROFIL_VERTE, 'VUE-PO.md'), 'utf8')
      .replace(/\r\n/g, NL)
    const vueVidee = readFileSync(join(CORPS_PROFIL_ROUGE, 'VUE-PO.md'), 'utf8')
      .replace(/\r\n/g, NL)
    const RE_SCEAU_CORPS = /^corps_sha256:.*\r?\n/m
    const corpsDe = (texte) => {
      const lignes = texte.split(NL)
      return lignes.slice(lignes.indexOf('---', 1) + 1).join(NL)
    }

    const jouer = (nom, texte) => {
      const dossier = join(tmp, nom)
      mkdirSync(dossier)
      const chemin = join(dossier, 'VUE-PO.md')
      const modele = join(dossier, 'RETRO-MODELE.md')
      writeFileSync(chemin, texte)
      writeFileSync(modele, MODELE)
      const r = lancer('oracle-vues-profil.mjs', [chemin, '--modele', modele])
      const de = (regle) => (r.rapport?.constats ?? []).find(c => c.regle === regle)
      return { code: r.code, vp2: de('VP2'), vp4: de('VP4'), vp5: de('VP5') }
    }

    const intacte = jouer('1-intacte', vueIntacte)
    const videe = jouer('2-section-videe', vueVidee)
    // 3. la mesure d'avant correctif, rejouee : meme amputation, mais vue NON MIGREE
    const avant = jouer('3-avant-correctif', vueVidee.replace(RE_SCEAU_CORPS, ''))
    // 4. la contre-mesure du meme banc : la section retiree AVEC son titre
    const sansTitre = jouer('4-titre-retire', vueVidee.replace(`## Règles de gestion${NL}`, ''))
    // 5. un seul mot du corps change -- l'amputation n'est pas le seul cas
    const unMot = jouer('5-un-mot-change', vueIntacte.replace('panier unique', 'panier uniquE'))
    // 6. la vue videe RESCELLEE sur son propre corps : le controle est calculable
    const rescellee = jouer('6-rescellee', vueVidee.replace(RE_SCEAU_CORPS,
      `corps_sha256: ${createHash('sha256').update(corpsDe(vueVidee), 'utf8').digest('hex')}${NL}`))
    // 7. un sceau illisible n'est pas un sceau absent
    const sceauIllisible = jouer('7-sceau-illisible',
      vueIntacte.replace(RE_SCEAU_CORPS, `corps_sha256: pas-une-empreinte${NL}`))

    const cas = [
      ['1. vue intacte -> PASS, VP2 et VP5 verts',
        intacte.code === 0 && intacte.vp2?.statut === 'PASS' && intacte.vp5?.statut === 'PASS'],
      ['2. section VIDEE, titre garde -> FAIL VP5, VP2 ET VP4 restant PASS',
        videe.code === 1 && videe.vp2?.statut === 'PASS' && videe.vp4?.statut === 'PASS' &&
        videe.vp5?.statut === 'FAIL' && videe.vp5.message.includes('corps de la vue altéré')],
      ['3. la mesure d\'avant : videe sans corps_sha256 -> PASS, mais VP5 le DIT (SANS_OBJET)',
        avant.code === 0 && avant.vp4?.statut === 'PASS' &&
        avant.vp5?.statut === 'SANS_OBJET' && avant.vp5.message.includes('corps_sha256')],
      ['4. contre-mesure : section retiree AVEC son titre -> VP4 FAIL (et VP5 aussi)',
        sansTitre.code === 1 && sansTitre.vp4?.statut === 'FAIL' &&
        sansTitre.vp5?.statut === 'FAIL'],
      ['5. un seul mot change dans le corps -> FAIL VP5 (temoin : pas que l\'amputation)',
        unMot.code === 1 && unMot.vp5?.statut === 'FAIL'],
      ['6. la meme vue videe, RESCELLEE sur son corps -> PASS (le sceau ne se hache pas lui-meme)',
        rescellee.code === 0 && rescellee.vp5?.statut === 'PASS'],
      ['7. corps_sha256 present mais illisible -> FAIL, jamais SANS_OBJET',
        sceauIllisible.code === 1 && sceauIllisible.vp5?.statut === 'FAIL' &&
        sceauIllisible.vp5.message.includes('64 hex')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-vues-profil.mjs (branche TF-0827, fixtures dediees + ephemeres, 4 etats + 3 temoins)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${intacte.code} 2=${videe.code} 3=${avant.code} ` +
        `4=${sansTitre.code} 5=${unMot.code} 6=${rescellee.code} 7=${sceauIllisible.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0832 : la doctrine prescrit-elle le sceau que l'oracle exige ? --------------
// Constat d'un produit (lot 20260905a) : `derive-les-vues` prescrivait l'en-tete source-sha256,
// T5 attendait AUSSI corps-sha256 -- la vue produite selon la doctrine sortait SANS_OBJET sur
// T5. Un artefact conforme au mode d'emploi qui echoue au controle est un defaut du mode
// d'emploi, pas de l'artefact. Ce que cette branche tient, pour les DEUX familles de vues :
// le nom du champ que l'oracle CHERCHE se trouve dans le document qui dit comment produire la
// vue. Ce n'est pas une reformulation du texte, c'est le nom exact, lu dans le code de l'oracle
// et cherche dans la prose -- meme patron que la branche TF-0854, applique a un champ.
{
  const contenu = (chemin) => readFileSync(join(ICI, '..', ...chemin.split('/')), 'utf8')
  const srcTracabilite = readFileSync(join(ICI, 'oracle-tracabilite.mjs'), 'utf8')
  const srcVuesProfil = readFileSync(join(ICI, 'oracle-vues-profil.mjs'), 'utf8')

  // Les noms tels que les oracles les cherchent, LUS dans leur code -- jamais recopies ici :
  // un champ renomme d'un cote ferait alors echouer cette recette, ce qui est le but.
  const ligneDe = (src, nom) => src.split(NL).find(l => l.includes(nom)) ?? ''
  const champT5 = ligneDe(srcTracabilite, 'const EN_TETE_CORPS')
    .match(/([a-z0-9]+-sha256)/)?.[1] ?? null
  const champVP5 = ligneDe(srcVuesProfil, 'const sceau = (champs.')
    .match(/champs\.([a-z0-9_]+)/)?.[1] ?? null

  const doctrines = [
    { famille: 'vues derivees d\'EXIGENCES.json', champ: champT5,
      documents: ['skills/derive-les-vues/references/vues.md', 'skills/derive-les-vues/SKILL.md'] },
    { famille: 'vues par profil', champ: champVP5,
      documents: ['skills/derive-les-vues/references/vues-par-profil.md',
        'skills/derive-les-vues/SKILL.md'] }
  ]
  const mesures = doctrines.map(d => ({
    ...d,
    manquants: d.champ === null ? d.documents : d.documents.filter(f => !contenu(f).includes(d.champ))
  }))

  // Temoin : la meme confrontation sur un document PRIVE de la mention, en memoire. Sans lui,
  // une recherche qui trouverait toujours (chaine vide, champ nul) passerait pour un controle.
  const temoinDocument = contenu('skills/derive-les-vues/references/vues-par-profil.md')
    .split(champVP5 ?? '@@@').join('')
  const temoinVoit = champVP5 !== null && !temoinDocument.includes(champVP5)

  const cas = [
    ['1. le nom du champ cherche par T5 et par VP5 est LU dans le code des oracles',
      champT5 === 'corps-sha256' && champVP5 === 'corps_sha256'],
    ['2. chaque famille de vues : le champ est PRESCRIT par les documents qui la produisent',
      mesures.every(m => m.manquants.length === 0)],
    ['3. temoin : un document prive de la mention est vu (la recherche discrimine)', temoinVoit]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log('doctrine vs sceau attendu (branche TF-0832, 2 familles de vues, 1 temoin)')
  for (const m of mesures) {
    console.log(`  ${m.famille} : champ « ${m.champ} », ${m.documents.length} document(s) ` +
      `de doctrine, ${m.manquants.length} sans la mention`)
  }
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
  if (ko.length > 0) {
    echecs++
    for (const m of mesures) {
      for (const f of m.manquants) {
        console.log(`         DOCTRINE MUETTE : ${f} ne prescrit pas « ${m.champ} », que ` +
          `l'oracle exige pour ${m.famille} — une vue produite selon ce document sortirait ` +
          'SANS_OBJET sur la regle du sceau de corps')
      }
    }
  }
}

// --- branche TF-0822 : le champ transcrit de la prose a enfin une correspondance verifiee ---
// Deux champs racine sont declares « transcrits de la prose et de nulle part ailleurs » :
// `ecarts_surface_implicite` <- section 3 de SURFACE.md, `ecarts_exigences_socle` <- section 7
// d'EXIGENCES.md. Mesure du 06/09/2026, AVANT cet oracle : un referentiel portant un ecart
// socle complet, pose a cote d'un EXIGENCES.md d'une seule section, rendait oracle-exigences,
// oracle-surface, oracle-claims, oracle-ears et oracle-tracabilite tous PASS, agrege PASS,
// exit 0. Onze oracles, zero ne lisait le Markdown.
// L'entree ci-dessus prouve les deux sens sur des fixtures versionnees ; cette branche isole
// chaque etat, parce qu'une rouge qui echoue partout ne prouve pas qu'une regle discrimine :
//   1. gabarit complet, sections 4 et 7 non vides            -> PASS (P1 et P2)
//   2. une section du gabarit absente                        -> FAIL P1, la section NOMMEE
//   3. section 7 presente mais VIDE                          -> FAIL P2 sur la section 7
//   4. section 4 presente mais VIDE                          -> FAIL P2 sur la section 4
//   5. ecart socle transcrit (cle ET motif)                  -> PASS P3
//   6. ecart socle absent de la prose                        -> FAIL P3, l'entree NOMMEE
//   7. cle en prose, motif DIVERGENT                         -> FAIL P3 (temoin : le motif est lu)
//   8. ecart surface transcrit en section 3 de SURFACE.md    -> PASS P4
//   9. ecart surface absent de la section 3                  -> FAIL P4, l'entree NOMMEE
//  10. aucun champ d'ecart (referentiel anterieur)           -> PASS, P3/P4 SANS_OBJET motive
//  11. SURFACE.md absent                                     -> P4 SANS_OBJET, jamais FAIL
//  12. EXIGENCES.md absent                                   -> exit 2, jamais FAIL
// Les cas 10, 11 et 12 sont la contrepartie de « pas de migration » : ce qui est refuse, c'est
// l'entree de JSON qui n'a pas de prose, jamais la prose qui n'a pas encore ete ecrite.
// Fixtures ephemeres, comme TF-0114, TF-0799, TF-0811 et TF-0814.
{
  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-tf0822-'))
  try {
    const CLE_SOCLE = 'donnees-demonstration'
    const MOTIF_SOCLE = "le produit n'embarque aucun jeu de demonstration : la recette se fait " +
      'sur un extrait anonymise depose hors du binaire livre'
    const CLE_SURFACE = 'accessibilite-rgaa'
    const MOTIF_SURFACE = "produit interne a l'entreprise : il n'entre pas dans le champ du " +
      'site public francais ou le RGAA 4.1 est une obligation legale'
    const ECART = (element, motif) => ({
      element, motif, decide_par: 'le commanditaire du produit', date: '2026-09-05'
    })

    // Le gabarit des sept sections, sous forme de donnee : un cas se decrit en retirant une
    // section (`sans`) ou en la vidant (`vides`), jamais en recopiant tout le document.
    const GABARIT = [
      [1, 'Origine', "`ENTRANT.md` et `SURFACE.md` du 2026-09-05."],
      [2, 'Besoins', '| id | enonce |\n|---|---|\n| B-01 | Un collaborateur reserve une salle. |'],
      [3, 'Exigences par palier', 'MVP : E-001 a E-003.'],
      [4, 'Hypotheses', 'Aucune exigence au statut hypothese a ce jour.'],
      [5, 'Couverture de surface', 'Trois elements enumeres, trois couverts : 100 %.'],
      [6, 'Releve des oracles', '`oracle-exigences` PASS, `oracle-surface` PASS.'],
      [7, 'Ce que le referentiel ne dit pas', null] // corps fourni par chaque cas
    ]
    const documentMd = ({ sans = [], vides = [], section7 = '' } = {}) =>
      '# Referentiel d\'exigences — fixture TF-0822' + NL + NL +
      GABARIT.filter(([r]) => !sans.includes(r))
        .map(([r, titre, corps]) => {
          const texte = vides.includes(r) ? '' : (r === 7 ? section7 : corps)
          return `## ${r}. ${titre}${NL}${NL}${texte}${NL}`
        }).join(NL)

    const documentSurface = (corpsSection3) =>
      '# Surface fonctionnelle — fixture TF-0822' + NL + NL +
      `## 1. Origine${NL}${NL}\`ENTRANT.md\` du 2026-09-05.${NL}${NL}` +
      `## 2. Tableau${NL}${NL}| id | type | libelle |${NL}|---|---|---|${NL}` +
      `| S-01 | point-entree | Page d'accueil |${NL}${NL}` +
      `## 3. Ecartes${NL}${NL}${corpsSection3}${NL}${NL}` +
      `## 4. Non enumerable${NL}${NL}Le parc reel de salles.${NL}`

    const PROSE_SOCLE = `| cle | motif | decide par | date |${NL}|---|---|---|---|${NL}` +
      `| \`${CLE_SOCLE}\` | ${MOTIF_SOCLE} | le commanditaire du produit | 2026-09-05 |`
    const PROSE_SURFACE = `| cle | motif | decide par | date |${NL}|---|---|---|---|${NL}` +
      `| \`${CLE_SURFACE}\` | ${MOTIF_SURFACE} | le commanditaire du produit | 2026-09-05 |`

    // Le referentiel n'est lu QUE pour ses deux champs d'ecart : sa validite propre reste
    // jugee par oracle-exigences E10 et oracle-surface S4, jamais ici (declare en non_juge).
    const referentiel = ({ socle, surface } = {}) => {
      const ref = { projet: 'Fixture TF-0822', besoins: [], surface: [], exigences: [] }
      if (socle !== undefined) ref.ecarts_exigences_socle = socle
      if (surface !== undefined) ref.ecarts_surface_implicite = surface
      return ref
    }

    let nCas = 0
    const jouer = (nom, { md, ref, surfaceMd }) => {
      const dossier = join(tmp, `${++nCas}-${nom}`)
      mkdirSync(dossier)
      if (md !== null) writeFileSync(join(dossier, 'EXIGENCES.md'), md)
      writeFileSync(join(dossier, 'EXIGENCES.json'), JSON.stringify(ref, null, 2) + NL)
      if (surfaceMd !== null) writeFileSync(join(dossier, 'SURFACE.md'), surfaceMd)
      const r = lancer('oracle-exigences-md.mjs', [join(dossier, 'EXIGENCES.md')])
      const constats = r.rapport?.constats ?? []
      // NB : les libelles cites par l'oracle sont ACCENTUES, ce fichier s'ecrit en ASCII —
      // les fragments cherches par `dit` sont des sous-chaines sans accent, discriminantes.
      const de = (regle) => constats.filter(c => c.regle === regle)
      return {
        code: r.code,
        de,
        fails: (regle) => de(regle).filter(c => c.statut === 'FAIL'),
        dit: (regle, fragment) =>
          de(regle).some(c => `${c.ou} ${c.message}`.includes(fragment))
      }
    }

    const COMPLET = { socle: [ECART(CLE_SOCLE, MOTIF_SOCLE)], surface: [ECART(CLE_SURFACE, MOTIF_SURFACE)] }
    const proseComplete = { section7: PROSE_SOCLE }
    const surfaceComplete = documentSurface(PROSE_SURFACE)

    const complet = jouer('gabarit-complet', {
      md: documentMd(proseComplete), ref: referentiel(COMPLET), surfaceMd: surfaceComplete
    })
    const sansSection6 = jouer('section-6-absente', {
      md: documentMd({ ...proseComplete, sans: [6] }), ref: referentiel(COMPLET), surfaceMd: surfaceComplete
    })
    const section7Vide = jouer('section-7-vide', {
      md: documentMd({ section7: '' }), ref: referentiel({ surface: COMPLET.surface }), surfaceMd: surfaceComplete
    })
    const section4Vide = jouer('section-4-vide', {
      md: documentMd({ ...proseComplete, vides: [4] }), ref: referentiel(COMPLET), surfaceMd: surfaceComplete
    })
    const socleSansProse = jouer('ecart-socle-sans-prose', {
      md: documentMd({ section7: 'Rien de ce que le referentiel ecarte n\'est ecrit ici.' }),
      ref: referentiel(COMPLET), surfaceMd: surfaceComplete
    })
    const motifDivergent = jouer('motif-divergent', {
      md: documentMd({ section7: PROSE_SOCLE }),
      ref: referentiel({ ...COMPLET, socle: [ECART(CLE_SOCLE, 'un tout autre motif, reecrit dans le JSON apres coup')] }),
      surfaceMd: surfaceComplete
    })
    const surfaceSansProse = jouer('ecart-surface-sans-prose', {
      md: documentMd(proseComplete), ref: referentiel(COMPLET),
      surfaceMd: documentSurface("L'export tableur a ete vu et exclu du palier MVP.")
    })
    const anterieur = jouer('referentiel-anterieur', {
      md: documentMd({ section7: 'Rien n\'est ecarte a ce jour.' }), ref: referentiel(),
      surfaceMd: surfaceComplete
    })
    const sansSurfaceMd = jouer('surface-md-absente', {
      md: documentMd(proseComplete), ref: referentiel(COMPLET), surfaceMd: null
    })
    const sansMd = jouer('exigences-md-absent', {
      md: null, ref: referentiel(COMPLET), surfaceMd: surfaceComplete
    })

    const cas = [
      ['1. gabarit complet, sections 4 et 7 non vides -> PASS (P1 et P2)',
        complet.code === 0 && complet.fails('P1').length === 0 &&
        complet.fails('P2').length === 0 && complet.de('P2').length === 2],
      ['2. section 6 absente -> FAIL P1, la section NOMMEE',
        sansSection6.code === 1 && sansSection6.fails('P1').length === 1 &&
        sansSection6.dit('P1', '6. Relev')],
      ['3. section 7 presente mais VIDE -> FAIL P2 sur la section 7',
        section7Vide.code === 1 && section7Vide.fails('P2').length === 1 &&
        section7Vide.dit('P2', 'ne dit pas')],
      ['4. section 4 presente mais VIDE -> FAIL P2 sur la section 4',
        section4Vide.code === 1 && section4Vide.fails('P2').length === 1 &&
        section4Vide.dit('P2', 'Hypoth')],
      ['5. ecart socle transcrit (cle ET motif) -> PASS P3',
        complet.de('P3').length === 1 && complet.fails('P3').length === 0],
      ['6. ecart socle absent de la prose -> FAIL P3, l\'entree NOMMEE',
        socleSansProse.code === 1 && socleSansProse.fails('P3').length === 1 &&
        socleSansProse.dit('P3', `ecarts_exigences_socle[0] (${CLE_SOCLE})`)],
      ['7. cle en prose, motif DIVERGENT -> FAIL P3 nommant le seul `motif`',
        motifDivergent.code === 1 && motifDivergent.fails('P3').length === 1 &&
        motifDivergent.dit('P3', 'son `motif` ne s\'y trouve pas')],
      ['8. ecart surface transcrit en section 3 de SURFACE.md -> PASS P4',
        complet.de('P4').length === 1 && complet.fails('P4').length === 0],
      ['9. ecart surface absent de la section 3 -> FAIL P4, l\'entree NOMMEE',
        surfaceSansProse.code === 1 && surfaceSansProse.fails('P4').length === 1 &&
        surfaceSansProse.dit('P4', `ecarts_surface_implicite[0] (${CLE_SURFACE})`)],
      ['10. aucun champ d\'ecart (referentiel anterieur) -> PASS, P3/P4 SANS_OBJET motive',
        anterieur.code === 0 &&
        anterieur.de('P3').every(c => c.statut === 'SANS_OBJET') &&
        anterieur.de('P4').every(c => c.statut === 'SANS_OBJET') &&
        anterieur.dit('P3', 'rieur au champ')],
      ['11. SURFACE.md absent -> P4 SANS_OBJET motive, jamais FAIL (aucune migration due)',
        sansSurfaceMd.code === 0 && sansSurfaceMd.fails('P4').length === 0 &&
        sansSurfaceMd.de('P4').every(c => c.statut === 'SANS_OBJET')],
      ['12. EXIGENCES.md absent -> exit 2 (l\'oracle n\'a pas juge), jamais FAIL',
        sansMd.code === 2]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences-md.mjs (branche TF-0822, fixtures ephemeres, 12 etats, 2 sens par regle)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) {
      echecs++
      console.log(`         exits obtenus : 1=${complet.code} 2=${sansSection6.code} ` +
        `3=${section7Vide.code} 4=${section4Vide.code} 6=${socleSansProse.code} ` +
        `7=${motifDivergent.code} 9=${surfaceSansProse.code} 10=${anterieur.code} ` +
        `11=${sansSurfaceMd.code} 12=${sansMd.code}`)
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-0854 : les TABLES CLOSES du code sont des transcriptions de prose ----------
// TF-0822 a rendu verifiable la transcription d'un CHAMP de referentiel depuis la prose
// (ecarts_exigences_socle <- section 7 d'EXIGENCES.md, ecarts_surface_implicite <- section 3 de
// SURFACE.md). La MEME transcription existe dans la meme forge, du document de methode vers la
// CONSTANTE DE CODE, et rien ne la verifiait. Trois tables portent en commentaire qu'elles sont
// la « transcription executable » d'un document en prose et « ne l'etendent pas » :
//   SURFACE_IMPLICITE      dans oracle-surface      <- typologie-surface.md, « Les cles de la liste close »
//   EXIGENCES_SOCLE        dans oracle-exigences    <- schema-referentiel.md, « Les cles de la liste close »
//   SECTIONS_EXIGENCES_MD  dans oracle-exigences-md <- schema-referentiel.md, « Gabarit de EXIGENCES.md »
// La troisieme a ete ECRITE PAR LE LOT QUI REFERME LA PREMIERE INSTANCE : l'oracle prouvait que
// la regle est ecrite, jamais qu'elle a ete decidee. Mesure du 06/09/2026 : un douzieme candidat
// ajoute a dessein a la table close EN PROSE laissait oracle-surface a exit 0 sur sa fixture
// verte et le self-test VERT — la table du code restait a onze, personne ne le disait.
// Le patron a suivre existait deja et etait joue : le cas 6 de la branche TF-0818 extrait la
// phrase citee dans un message d'echec et la confronte a `vues.md`, mot pour mot. Generalise
// ici en une confrontation par table, DANS LES DEUX SENS -- chaque entree du code cherchee dans
// la prose declaree, et chaque entree de la prose cherchee dans le code.
// Corollaire porte a la doctrine : une transcription est une transcription, que la cible soit un
// champ JSON ou une constante de code.
// Les deux sens de la recette elle-meme sont joues en 4 et 5 : une derive introduite a dessein,
// d'un cote puis de l'autre, DOIT etre vue et NOMMEE -- sans quoi cette branche serait
// exactement le controle neuf, vert, joue par personne qu'elle denonce.
{
  // Meme normalisation que celle d'oracle-exigences-md pour ses titres de section : apostrophes,
  // tirets, espaces, diacritiques. Une transcription se juge sur ce qu'elle DIT, pas sur la
  // touche qui a produit l'accent -- et l'oracle qui lit ces titres normalise deja de meme.
  const NORMALISER = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’ʼ`]/g, "'").replace(/[‐-―−]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase()

  /** Les entrees d'une table CLOSE du code : le bloc `const <NOM> = [ ... ]`, champ par champ. */
  const tableDuCode = (fichier, nom, champ) => {
    const src = readFileSync(join(ICI, fichier), 'utf8')
    const debut = src.indexOf(`const ${nom} = [`)
    if (debut === -1) return null
    const fin = src.indexOf('\n]', debut)
    const bloc = src.slice(debut, fin === -1 ? undefined : fin)
    const re = new RegExp(`${champ}:\\s*(?:'([^']*)'|"([^"]*)")`, 'g')
    return [...bloc.matchAll(re)].map(m => m[1] ?? m[2])
  }

  /**
   * La table close d'une SECTION nommee : premiere colonne du PREMIER tableau markdown de la
   * section, backticks, gras et numerotation de rang otes. « Premier tableau » et non « toutes
   * les lignes de tableau » : ces sections en portent deux — la table close, puis la table des
   * verdicts que la regle rend. Les confondre ferait entrer « Surface web + candidat present »
   * dans une liste de cles, et la recette accuserait une derive qui n'existe pas.
   */
  const tableDeLaProse = (fichier, titreSection) => {
    const src = readFileSync(join(ICI, '..', ...fichier.split('/')), 'utf8').replace(/\r\n/g, NL)
    const morceaux = src.split(new RegExp(`${NL}(?=#{2,3} )`))
    const bloc = morceaux.find(m => NORMALISER(m.split(NL)[0]).includes(NORMALISER(titreSection)))
    if (bloc === undefined) return null
    const lignes = bloc.split(NL)
    const debut = lignes.findIndex(l => /^\|/.test(l.trim()))
    if (debut === -1) return null
    let fin = debut
    while (fin < lignes.length && /^\|/.test(lignes[fin].trim())) fin++
    return lignes.slice(debut, fin)
      .filter(l => !/^\|[\s:|-]+\|?\s*$/.test(l.trim()))
      .slice(1) // en-tete du tableau
      .map(l => l.split('|')[1] ?? '')
      // Le rang ecrit dans la prose (« 1. Origine ») n'est pas exige du code : oracle-exigences-md
      // le dit noir sur blanc (« ce qui est du est la section, pas sa decoration »). Il est ote
      // ici, et l'ORDRE des entrees est confronte a part -- ce qui le verifie mieux qu'un numero.
      .map(c => c.replace(/`/g, '').replace(/\*\*/g, '').trim().replace(/^\d+\.\s*/, '').trim())
      .filter(c => c !== '')
  }

  /** Les deux sens, d'un coup : ce que le code a en trop, ce que la prose a en trop. */
  const confronter = (code, prose) => {
    const p = new Set((prose ?? []).map(NORMALISER))
    const c = new Set((code ?? []).map(NORMALISER))
    return {
      absentesDeLaProse: (code ?? []).filter(x => !p.has(NORMALISER(x))),
      absentesDuCode: (prose ?? []).filter(x => !c.has(NORMALISER(x)))
    }
  }

  const TABLES = [
    {
      nom: 'SURFACE_IMPLICITE',
      code: ['oracle-surface.mjs', 'SURFACE_IMPLICITE', 'cle'],
      prose: ['skills/enumere-la-surface/references/typologie-surface.md',
        'Les cles de la liste close']
    },
    {
      // TF-1655 : la seconde liste close de la meme section de methode, celle d'un registre.
      nom: 'SURFACE_REGISTRE',
      code: ['oracle-surface.mjs', 'SURFACE_REGISTRE', 'cle'],
      prose: ['skills/enumere-la-surface/references/typologie-surface.md',
        "Les cles de la liste close d'un registre"]
    },
    {
      // D-256 (b) : la liste close de l'acces des agents (S8), une seule cle, en avertissement.
      nom: 'SURFACE_AGENTS',
      code: ['oracle-surface.mjs', 'SURFACE_AGENTS', 'cle'],
      prose: ['skills/enumere-la-surface/references/typologie-surface.md',
        "Les cles de la liste close de l'acces des agents"]
    },
    {
      nom: 'EXIGENCES_SOCLE',
      code: ['oracle-exigences.mjs', 'EXIGENCES_SOCLE', 'cle'],
      prose: ['skills/redige-les-exigences/references/schema-referentiel.md',
        'Les cles de la liste close']
    },
    {
      nom: 'SECTIONS_EXIGENCES_MD',
      code: ['oracle-exigences-md.mjs', 'SECTIONS_EXIGENCES_MD', 'titre'],
      prose: ['skills/redige-les-exigences/references/schema-referentiel.md',
        'Gabarit de `EXIGENCES.md`']
    }
  ]

  const mesures = TABLES.map(t => {
    const code = tableDuCode(...t.code)
    const prose = tableDeLaProse(...t.prose)
    return {
      nom: t.nom,
      ouCode: `${t.code[0]}`,
      ouProse: `${t.prose[0]}, section « ${t.prose[1]} »`,
      code,
      prose,
      ecart: confronter(code, prose)
    }
  })

  // Temoins de la recette elle-meme : une derive introduite a dessein, d'un cote puis de
  // l'autre. En memoire, sur des COPIES -- aucun fichier du depot n'est touche, exactement
  // comme les temoins 2 et 3 de la branche TF-0823 alterent la matrice attendue en memoire.
  const reference = mesures[0]
  const deriveProse = confronter(reference.code, [...(reference.prose ?? []), 'bandeau-cookies'])
  const deriveCode = confronter([...(reference.code ?? []), 'bandeau-cookies'], reference.prose)

  const lues = mesures.filter(m => m.code !== null && m.prose !== null)
  const alignees = lues.filter(m =>
    m.ecart.absentesDeLaProse.length === 0 && m.ecart.absentesDuCode.length === 0)

  const cas = [
    [`1. les ${TABLES.length} tables closes sont LUES, dans le code comme dans la prose declaree`,
      lues.length === TABLES.length && lues.every(m => m.code.length > 0 && m.prose.length > 0)],
    ['2. chaque entree du CODE figure dans la table en prose dont elle est transcrite',
      lues.every(m => m.ecart.absentesDeLaProse.length === 0)],
    ['3. chaque entree de la PROSE figure dans la table du code (le sens que rien ne tenait)',
      lues.every(m => m.ecart.absentesDuCode.length === 0)],
    ['4. temoin : une entree ajoutee a la PROSE seule est vue, et NOMMEE',
      deriveProse.absentesDuCode.length === 1 &&
      deriveProse.absentesDuCode[0] === 'bandeau-cookies' &&
      deriveProse.absentesDeLaProse.length === 0],
    ['5. temoin : une entree ajoutee au CODE seul est vue, et NOMMEE',
      deriveCode.absentesDeLaProse.length === 1 &&
      deriveCode.absentesDeLaProse[0] === 'bandeau-cookies' &&
      deriveCode.absentesDuCode.length === 0],
    // « Ordre et libelles repris a l'identique » est ecrit dans la table du code : une
    // transcription qui reordonne sa source cesse d'etre une transcription.
    ['6. l\'ORDRE des entrees est le meme des deux cotes, table par table',
      lues.every(m => m.code.map(NORMALISER).join('|') === m.prose.map(NORMALISER).join('|'))]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log(`tables closes vs prose (branche TF-0854, ${TABLES.length} tables, 2 sens + 2 temoins)`)
  for (const m of mesures) {
    const nb = (v, quoi) => v === null ? `${quoi} INTROUVABLE` : `${v.length} entree(s)`
    console.log(`  ${m.nom} : ${nb(m.code, 'TABLE')} dans ${m.ouCode}, ` +
      `${nb(m.prose, 'SECTION')} dans ${m.ouProse}`)
  }
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec, ` +
    `${alignees.length}/${TABLES.length} tables alignees`)
  if (ko.length > 0) {
    echecs++
    for (const m of mesures) {
      if (m.code === null) console.log(`         ${m.nom} : table introuvable dans ${m.ouCode}`)
      if (m.prose === null) console.log(`         ${m.nom} : source introuvable — ${m.ouProse}`)
      for (const x of m.ecart.absentesDeLaProse) {
        console.log(`         TRANSCRIPTION SANS SOURCE : ${m.nom} porte « ${x} », absent de sa table en prose`)
      }
      for (const x of m.ecart.absentesDuCode) {
        console.log(`         SOURCE SANS TRANSCRIPTION : la prose porte « ${x} », absent de ${m.nom}`)
      }
    }
    console.log('         une table close est une TRANSCRIPTION : la changer d\'un cote seulement ' +
      'fait mentir l\'autre. Les deux se modifient dans le meme commit.')
  }
}

// --- branche TF-0823 : la matrice COMPLETE des verdicts, comparee a une matrice attendue ---
// Tout ce qui precede associe un COUPLE (fixture verte, fixture rouge) a un oracle, et ne dit
// rien des AUTRES verdicts qu'une fixture rend. Le defaut est structurel : chaque regle neuve
// posee sur un oracle PARTAGE peut faire basculer une fixture voisine en silence.
//   Mesure du 05/09/2026 : l'entree de E10 (TF-0814) dans oracle-exigences a fait passer
//   fixtures/delta-rouge/EXIGENCES.json de exit 0 a exit 1 sur cet oracle. Le self-test ne
//   branche jamais oracle-exigences sur cette fixture : il a fallu un balayage MANUEL des douze
//   fixtures pour le voir. La bascule est portee dans matrice-attendue.json AVEC sa date.
//   Mesure du 06/09/2026, avant cette branche : sur les 56 cellules des quatorze fixtures
//   portant un EXIGENCES.json croisees avec les quatre oracles qui le jugent, DOUZE rendaient
//   exit 1 sans qu'aucun cas du self-test ne les regarde.
// Ce qui est prouve ici, dans les DEUX sens :
//   1. la matrice courante est CONFORME a la matrice attendue -> PASS
//   2. la matrice attendue ALTEREE d'une cellule -> un ecart, et un seul, NOMMANT la fixture et
//      l'oracle (temoin : la comparaison discrimine, elle ne se contente pas de compter)
//   3. une cellule RETIREE de la matrice attendue -> l'ecart dit qu'elle y est absente (c'est
//      ce qui force le geste explicite quand une fixture ou un oracle neuf arrive)
//   4. la bascule du 05/09 est portee, avec sa date, et la matrice attendue lui donne raison
//   5. aucun `oracle-*.mjs` du dossier n'est hors de la table de la matrice
// La matrice courante est IMPRIMEE, conformement au lot : un lecteur voit ce que chaque
// fixture rend, pas seulement ce que la recette en dit.
{
  const RE_DATE = /^\d{4}-\d{2}-\d{2}$/
  let attendue = null
  let lecture = ''
  try {
    attendue = JSON.parse(readFileSync(CHEMIN_MATRICE_ATTENDUE, 'utf8'))
  } catch (e) {
    lecture = String(e.message ?? e)
  }

  const { matrice, horsTable, absentsDuDisque } = calculerMatrice()
  console.log('matrice des verdicts fixture x oracle applicable (TF-0823)')
  console.log(imprimerMatrice(matrice))

  const cellules = attendue?.cellules ?? {}
  const ecarts = attendue === null ? [] : comparerMatrice(matrice, cellules)

  // (2) et (3) temoins d'alteration. Ils partent de la matrice REELLE, pas de la matrice
  // attendue, et ce n'est pas un raccourci : une matrice attendue deja perimee produirait des
  // ecarts etrangers a l'alteration, et le temoin cesserait de prouver que la comparaison
  // DISCRIMINE -- exactement le defaut qu'une fixture rouge qui echoue partout ne prouve rien.
  // Le cas 1, lui, juge bien la donnee versionnee.
  const cible = Object.entries(matrice)
    .flatMap(([f, l]) => Object.keys(l).map(o => ({ f, o })))
    .find(({ f, o }) => matrice[f][o] === 'FAIL') ?? null
  let temoinAltere = null
  let temoinRetire = null
  if (cible) {
    const altere = JSON.parse(JSON.stringify(matrice))
    altere[cible.f][cible.o] = altere[cible.f][cible.o] === 'FAIL' ? 'PASS' : 'FAIL'
    temoinAltere = comparerMatrice(matrice, altere)
    const ampute = JSON.parse(JSON.stringify(matrice))
    delete ampute[cible.f][cible.o]
    temoinRetire = comparerMatrice(matrice, ampute)
  }
  const nomme = (liste) => liste?.length === 1 &&
    liste[0].fixture === cible.f && liste[0].oracle === cible.o

  // (4) la bascule du 05/09 : portee, datee, et la matrice attendue lui donne raison.
  const bascules = Array.isArray(attendue?.bascules) ? attendue.bascules : []
  const basculeValide = (b) =>
    RE_DATE.test(String(b?.date ?? '')) &&
    typeof b?.cause === 'string' && b.cause.trim() !== '' &&
    cellules?.[b?.fixture]?.[b?.oracle] === b?.vers
  const bascule0509 = bascules.find(b =>
    b?.fixture === 'delta-rouge' && b?.oracle === 'oracle-exigences' && b?.date === '2026-09-05')

  const cas = [
    ['1. la matrice courante est conforme a la matrice attendue (versionnee, datee)',
      attendue !== null && ecarts.length === 0],
    ['2. matrice attendue ALTEREE d\'une cellule -> un ecart, NOMMANT fixture et oracle',
      cible !== null && nomme(temoinAltere)],
    ['3. cellule RETIREE de la matrice attendue -> l\'ecart dit qu\'elle y est absente',
      cible !== null && nomme(temoinRetire) &&
      String(temoinRetire[0].attendu).includes('absente de la matrice attendue')],
    ['4. bascule du 05/09 (delta-rouge x oracle-exigences) portee AVEC sa date et sa cause',
      bascule0509 !== undefined && basculeValide(bascule0509) &&
      bascule0509.de === 'PASS' && bascule0509.vers === 'FAIL'],
    ['5. toutes les bascules declarees sont datees, motivees et conformes a la matrice',
      bascules.length > 0 && bascules.every(basculeValide)],
    ['6. aucun oracle-*.mjs du dossier hors de la table de la matrice, ni l\'inverse',
      horsTable.length === 0 && absentsDuDisque.length === 0],
    ['7. la matrice attendue porte sa version et sa date (donnee editable, pas un cache)',
      typeof attendue?.version === 'string' && RE_DATE.test(String(attendue?.date ?? ''))]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log('  --- recette de la matrice (branche TF-0823, 2 sens) ---')
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
  if (ko.length > 0) {
    echecs++
    if (attendue === null) {
      console.log(`         matrice attendue illisible (${CHEMIN_MATRICE_ATTENDUE}) : ${lecture}`)
    }
    for (const e of ecarts) {
      console.log(`         ECART DE RECETTE : ${e.fixture} x ${e.oracle} -- attendu ` +
        `${e.attendu}, obtenu ${e.obtenu}`)
    }
    if (horsTable.length > 0) console.log(`         oracles hors table : ${horsTable.join(', ')}`)
    if (absentsDuDisque.length > 0) console.log(`         oracles absents du disque : ${absentsDuDisque.join(', ')}`)
    console.log('         mettre la matrice a jour est un GESTE EXPLICITE, dans le commit qui ' +
      'change la regle : node oracles/matrice.mjs')
  }
}

// --- branche TF-1026 : la typologie des entrants, ecrite DEUX fois, se lit une seule ---
// `qualifie-l-entrant` porte sa typologie dans SKILL.md (table courte) et dans
// references/entrants.md (table normative), et l'annonce en toutes lettres (« six entrants »,
// « table des 6 entrants », « Un des six »). Le 21/09/2026, l'entree du sixieme type (dossier
// d'appel d'offres) a demande SEPT retouches de prose sur trois fichiers, et aucune recette ne
// regardait qu'elles se tiennent : une ligne ajoutee d'un seul cote aurait ete verte.
// Ce qui est prouve ici, dans les DEUX sens :
//   1. les deux tables nomment les MEMES entrants, dans le meme ordre
//   2. chaque nombre annonce (SKILL.md x3, gabarit x1) est le nombre de lignes des tables
//   3. temoin rouge : une ligne retiree de la table courte -> l'ecart NOMME l'entrant absent
//   4. temoin rouge : un nombre annonce reste a « cinq » -> l'ecart NOMME le fichier
{
  const SKILL_ENTRANT = join(ICI, '..', 'skills', 'qualifie-l-entrant')
  const EN_LETTRES = { un: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10 }
  const lire = (...p) => readFileSync(join(SKILL_ENTRANT, ...p), 'utf8')
  const nu = (s) => s.replace(/\*\*/g, '').trim().toLowerCase()
  // Premiere colonne des lignes de la PREMIERE table dont l'en-tete commence par « Entrant ».
  const entrantsDe = (texte) => {
    const lignes = texte.split(/\r?\n/)
    const debut = lignes.findIndex(l => /^\|\s*Entrant\s*\|/.test(l))
    if (debut < 0) return []
    const sortie = []
    for (const l of lignes.slice(debut + 2)) {
      if (!l.startsWith('|')) break
      sortie.push(nu(l.split('|')[1]))
    }
    return sortie
  }
  const nombre = (s) => /^\d+$/.test(s) ? Number(s) : (EN_LETTRES[s.toLowerCase()] ?? NaN)
  const annonces = (skill, gabarit) => [
    ['SKILL.md « typologie a N entrants »', skill.match(/typologie à (\S+) entrants/)?.[1]],
    ['SKILL.md « table des N entrants »', skill.match(/table des (\S+) entrants/)?.[1]],
    ['SKILL.md « ## Les N entrants »', skill.match(/^## Les (\S+) entrants/m)?.[1]],
    ['gabarit-entrant.md « Un des N »', gabarit.match(/^Un des (\S+)\./m)?.[1]]
  ].map(([ou, brut]) => ({ ou, n: brut === undefined ? NaN : nombre(brut) }))
  const juger = (skill, normatif, gabarit) => {
    const court = entrantsDe(skill)
    const long = entrantsDe(normatif)
    const ecarts = []
    for (const e of long) if (!court.includes(e)) ecarts.push(`absent de SKILL.md : « ${e} »`)
    for (const e of court) if (!long.includes(e)) ecarts.push(`absent de entrants.md : « ${e} »`)
    if (ecarts.length === 0 && court.join('|') !== long.join('|')) ecarts.push('ordre different entre les deux tables')
    for (const a of annonces(skill, gabarit)) {
      if (a.n !== long.length) ecarts.push(`${a.ou} annonce ${a.n}, la table normative en porte ${long.length}`)
    }
    return { court, long, ecarts }
  }

  const skill = lire('SKILL.md')
  const normatif = lire('references', 'entrants.md')
  const gabarit = lire('references', 'gabarit-entrant.md')
  const reel = juger(skill, normatif, gabarit)
  const derniere = reel.long[reel.long.length - 1] ?? ''
  const skillAmpute = skill.split(/\r?\n/)
    .filter(l => !(l.startsWith('|') && nu(l.split('|')[1] ?? '') === derniere)).join(NL)
  const temoinLigne = juger(skillAmpute, normatif, gabarit)
  const temoinNombre = juger(skill, normatif, gabarit.replace(/^Un des \S+\./m, 'Un des cinq.'))

  const cas = [
    ['1. SKILL.md et entrants.md nomment les memes entrants, dans le meme ordre',
      reel.long.length > 0 && !reel.ecarts.some(e => e.startsWith('absent') || e.startsWith('ordre'))],
    ['2. chaque nombre annonce est le nombre de lignes de la table normative',
      reel.long.length > 0 && !reel.ecarts.some(e => e.includes('annonce'))],
    ['3. temoin : ligne retiree de la table courte -> l\'ecart NOMME l\'entrant absent',
      derniere !== '' && temoinLigne.ecarts.length === 1 && temoinLigne.ecarts[0].includes(derniere)],
    ['4. temoin : nombre reste a « cinq » au gabarit -> l\'ecart NOMME le fichier',
      reel.long.length !== 5 && temoinNombre.ecarts.length === 1 && temoinNombre.ecarts[0].includes('gabarit-entrant.md')]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log(`typologie des entrants de qualifie-l-entrant (branche TF-1026, 2 sens) -- ${reel.long.length} entrants`)
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
  if (ko.length > 0) {
    echecs++
    for (const e of reel.ecarts) console.log(`         ECART : ${e}`)
  }
}

// ---- TF-1319 : la decouverte des oracles LIT LE DISQUE, et c'est la liste que le lanceur JOUE ----
// Le juge d'enclenchement du pilot confronte ce que cette forge DECOUVRE aux verdicts consignes au
// ledger d'un run. Deux sens : un oracle pose est decouvert, un script qui n'en est pas un ne l'est
// jamais. Et une propriete propre a cette forge : la liste decouverte est EXACTEMENT celle que
// run-oracles-conception.mjs lance -- le lanceur importe la regle, et ce cas le verifie en le
// jouant, pas en relisant son code.
{
  const DECOUVRIR = join(ICI, 'decouvrir-oracles.mjs')
  const decouvre = (racine) => {
    const r = spawnSync(process.execPath, [DECOUVRIR, ...(racine ? ['--racine', racine] : [])], { encoding: 'utf8' })
    let j = null
    try { j = JSON.parse(r.stdout) } catch { /* sortie illisible : les cas ci-dessous la disent */ }
    return { code: r.status, j }
  }
  const reel = decouvre(null)
  const noms = (reel.j?.oracles || []).map(o => o.nom)
  const lance = spawnSync(process.execPath, [join(ICI, 'run-oracles-conception.mjs'), join(VERTE, 'EXIGENCES.json'), '--json-only'], { encoding: 'utf8' })
  let joues = []
  try { joues = JSON.parse(lance.stdout).oracles.map(o => o.oracle) } catch { joues = [] }

  const tmp = mkdtempSync(join(tmpdir(), 'forge-conception-decouverte-'))
  const poser = (rel) => {
    const p = join(tmp, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, '// fixture de decouverte\n')
  }
  const leurres = ['oracles/oracle-alpha.test.mjs', 'oracles/controle-s11.mjs', 'oracles/self-test.mjs',
    'oracles/_contrat.mjs', 'oracles/sous-dossier/oracle-profond.mjs', 'oracles/fixtures/oracle-faux.mjs']
  let vert, apres, absente
  try {
    ;['oracles/oracle-alpha.mjs', 'oracles/oracle-beta.mjs'].forEach(poser)
    leurres.forEach(poser)
    // TF-1335 : manifeste FICTIF, dans le seul arbre jetable -- l'ecart « declare hors regle » se
    // prouve sur une fixture qu'on controle, jamais plus sur le manifeste REEL de cette forge (le
    // 26/09/2026, controle-s11.mjs y etait a tort range en oracles_transverses ; corrige, ce cas
    // aurait perdu son temoin s'il etait reste adosse au disque reel).
    writeFileSync(join(tmp, 'oracles', 'manifeste.json'), JSON.stringify({ oracles_transverses: ['controle-s11.mjs'] }))
    vert = decouvre(tmp)
    poser('oracles/oracle-gamma.mjs')
    apres = decouvre(tmp)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
  absente = decouvre(join(tmpdir(), 'forge-conception-racine-qui-n-existe-pas'))
  const nomsVert = (vert.j?.oracles || []).map(o => o.nom)

  const cas = [
    ['1. vert : la forge decouvre ses oracles sur son propre disque, contrat digit-ai/decouverte-oracles@1, chaque chemin existe',
      reel.code === 0 && reel.j?.contrat === 'digit-ai/decouverte-oracles@1' && reel.j?.forge === 'digit-ai-forge-conception' &&
      noms.length > 0 && reel.j.oracles.every(o => existsSync(join(ICI, '..', o.chemin)))],
    [`2. la liste decouverte (${noms.length}) est EXACTEMENT celle que run-oracles-conception.mjs lance (${joues.length})`,
      noms.length > 0 && JSON.stringify([...noms].sort()) === JSON.stringify([...joues].sort())],
    ['3. fixture : un manifeste qui range controle-s11.mjs en oracles_transverses est DIT hors regle, pas decouvert, et le non_juge le nomme',
      !nomsVert.includes('controle-s11') && (vert.j?.non_juge || []).some(n => n.includes('controle-s11.mjs'))],
    [`4. vert : un oracle pose sur un arbre jetable est decouvert (obtenu ${JSON.stringify(nomsVert)})`,
      vert.code === 0 && JSON.stringify(nomsVert) === JSON.stringify(['oracle-alpha', 'oracle-beta'])],
    [`5. rouge : recette, controle, lanceur, contrat, sous-dossier et fixture ne sont JAMAIS pris pour des oracles (${leurres.length} leurres)`,
      vert.code === 0 && !(vert.j?.oracles || []).some(o => leurres.includes(o.chemin))],
    ['6. un oracle AJOUTE est decouvert au passage suivant, sans liste a tenir',
      (apres.j?.oracles || []).some(o => o.chemin === 'oracles/oracle-gamma.mjs')],
    [`7. rouge : une racine sans dossier oracles/ sort en 2 avec son motif, jamais en liste vide muette (obtenu exit ${absente.code})`,
      absente.code === 2 && absente.j?.oracles?.length === 0 && /introuvable/.test(absente.j?.motif || '')]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log('')
  console.log(`decouverte des oracles (branche TF-1319, 2 sens) -- ${noms.length} oracles decouverts`)
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
  if (ko.length > 0) echecs++
}

// --- branche TF-1619 : EM4, le nom d'un ETAT dit son verbe (avertissement non bloquant) --------
// Retour Produit-79 du 07/10/2026 : quatre verbes ecrivent dans le meme dossier d'etape, ETAT.json
// ne porte qu'un verbe, le nommage etait improvise. Regle NEUVE opposable a tous les produits :
// AVERTISSEMENT (SANS_OBJET, exit 0), jamais FAIL. Fixtures ephemeres, deux sens + le remede joue.
{
  const tmp = mkdtempSync(join(tmpdir(), 'em4-'))
  try {
    const ecrire = (dossier, nom, verbe) => {
      mkdirSync(join(tmp, dossier), { recursive: true })
      writeFileSync(join(tmp, dossier, nom), JSON.stringify({
        verbe, statut: 'produit', artefacts: ['ENTRANT.md'], questions: []
      }), 'utf8')
      return join(tmp, dossier, nom)
    }
    const em4 = (chemin) => {
      const r = lancer('oracle-etat.mjs', [chemin])
      return { code: r.code, c: (r.rapport?.constats ?? []).find(x => x.regle === 'EM4') }
    }
    const seul = em4(ecrire('seul', 'ETAT.json', 'qualifie-l-entrant'))
    const nomme = em4(ecrire('nomme', 'ETAT-qualifie-l-entrant.json', 'qualifie-l-entrant'))
    const faux = em4(ecrire('faux', 'ETAT-derive-les-vues.json', 'qualifie-l-entrant'))
    ecrire('mixte', 'ETAT-enumere-la-surface.json', 'enumere-la-surface')
    const mixte = em4(ecrire('mixte', 'ETAT.json', 'qualifie-l-entrant'))
    const libre = em4(ecrire('libre', 'mon-etat.json', 'qualifie-l-entrant'))
    const remede = em4(ecrire('faux', 'ETAT-qualifie-l-entrant.json', 'qualifie-l-entrant'))
    const cas = [
      ['1. vert : ETAT.json seul dans son dossier -> EM4 PASS', seul.code === 0 && seul.c?.statut === 'PASS'],
      ['2. vert : ETAT-<verbe>.json dont le verbe correspond -> EM4 PASS', nomme.code === 0 && nomme.c?.statut === 'PASS'],
      ['3. rouge : ETAT-<autre verbe>.json -> avertissement SANS_OBJET, exit 0 (jamais FAIL)',
        faux.code === 0 && faux.c?.statut === 'SANS_OBJET' && /non bloquant/.test(faux.c.message)],
      ['4. rouge : ETAT.json qui coexiste avec ETAT-<verbe>.json -> avertissement, exit 0',
        mixte.code === 0 && mixte.c?.statut === 'SANS_OBJET' && /coexiste/.test(mixte.c.message)],
      ['5. rouge : nom hors convention -> avertissement, exit 0',
        libre.code === 0 && libre.c?.statut === 'SANS_OBJET' && /hors convention/.test(libre.c.message)],
      ['6. remede joue : le nom corrige propose par l\'avertissement du cas 3 -> EM4 PASS',
        remede.code === 0 && remede.c?.statut === 'PASS']
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-etat.mjs (branche TF-1619, EM4 : nommage ETAT-<verbe>.json, fixtures ephemeres, 2 sens + remede)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1625 : E11, la tete d'un enonce ne se repete pas (avertissement non bloquant) ----
// Retour humain du 07/10/2026 : « Le gestionnaire doit » ouvrait 9 besoins sur 9. Regle NEUVE
// opposable a tous les produits : AVERTISSEMENT (SANS_OBJET, exit inchange), jamais FAIL.
// Le referentiel de depart est la fixture verte ; la rouge ne change QUE les enonces des besoins.
{
  const tmp = mkdtempSync(join(tmpdir(), 'e11-'))
  try {
    const base = JSON.parse(readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    const juger = (nom, maj) => {
      const ref = JSON.parse(JSON.stringify(base))
      maj(ref)
      const chemin = join(tmp, `${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref), 'utf8')
      const r = lancer('oracle-exigences.mjs', [chemin])
      return { code: r.code, c: (r.rapport?.constats ?? []).filter(x => x.regle === 'E11') }
    }
    const besoinsDe = (enonces) => (ref) => {
      ref.besoins = enonces.map((enonce, i) => ({ id: `B-${i + 1}`, enonce }))
    }
    const temoin = lancer('oracle-exigences.mjs', [join(VERTE, 'EXIGENCES.json')])
    const verte = juger('verte', () => {})
    const repete = juger('repete', besoinsDe(Array.from({ length: 9 }, (_, i) => `Le gestionnaire doit traiter le cas ${i + 1}`)))
    const varie = juger('varie', besoinsDe([
      'Déclarer une absence sans passer par le responsable', 'Savoir qui est absent à une date donnée',
      'Conserver les données pendant 60 mois', 'Notifier le responsable des demandes de son équipe',
      'Exporter le récapitulatif mensuel', 'Consulter le solde de congés', 'Annuler une demande en attente',
      'Valider ou refuser une demande', 'Retrouver l\'historique d\'une demande']))
    const sousSeuil = juger('sous-seuil', besoinsDe(['Le gestionnaire doit saisir A', 'Le gestionnaire doit saisir B', 'Le gestionnaire doit saisir C']))
    const cas = [
      ['1. vert : la fixture verte ne declenche aucun avertissement E11 (et son exit reste celui de la recette)',
        verte.c.length === 2 && verte.c.every(x => x.statut === 'PASS') && verte.code === temoin.code],
      ['2. rouge : 9 besoins ouverts par « Le gestionnaire doit » -> avertissement SANS_OBJET qui nomme la tete, exit inchange',
        repete.c.some(x => x.statut === 'SANS_OBJET' && /le gestionnaire doit/.test(x.message) && x.ou === 'besoins[].enonce') &&
        repete.code === temoin.code],
      ['3. remede joue : les memes 9 besoins reformules a l\'infinitif -> E11 PASS',
        varie.c.length === 2 && varie.c.every(x => x.statut === 'PASS') && varie.code === temoin.code],
      ['4. limite declaree : sous 4 enonces la tete n\'est pas jugee (3 besoins identiques -> PASS)',
        sousSeuil.c.every(x => x.statut === 'PASS')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-1625, E11 : tete d\'enonce repetee, fixtures ephemeres, 2 sens + remede)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-2770 : E12, un critere de reglage porte sur son EFFET (avertissement non bloquant) ----
// Retour Produit-12 du 22/11/2026 (RS-41) : E-041 (« enregistre et affiche »), E-042 (« journalise »)
// et E-008 (« cree a partir du template ») etaient tenus par un code dont la configuration d'IA n'etait
// jamais transmise au fournisseur, et oracle-exigences rendait 951 sur 951. Regle NEUVE opposable a tous
// les produits : AVERTISSEMENT (SANS_OBJET, exit inchange), jamais FAIL. Le referentiel de depart est
// la fixture verte ; chaque cas lui ajoute UNE exigence de reglage (hors surface, pour ne rien changer
// a E9) et ne juge que E12. Les trois criteres reels du retour sont les trois rouges ; le remede est
// joue dans les deux sens (un effet nomme, puis « identique au template »), et les deux limites
// declarees sont prouvees : sans reglage nomme la regle se tait, et un effet CITE n'est pas un effet
// TENU (la regle est lexicale, le non_juge le dit).
{
  const tmp = mkdtempSync(join(tmpdir(), 'e12-'))
  try {
    const base = JSON.parse(readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    const reglage = (id, enonce, critere) => ({
      id, besoin: base.exigences[0].besoin, enonce, critere, palier: 'MVP',
      statut_epistemique: { nature: 'hypothèse', validation: 'fixture TF-2770' },
      surface: [], hors_surface: 'réglage transverse du produit',
      cotation: { impact: 3, confiance: 3, effort: 2 }
    })
    const juger = (nom, exigence) => {
      const ref = JSON.parse(JSON.stringify(base))
      if (exigence !== undefined) ref.exigences.push(exigence)
      const chemin = join(tmp, `${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref), 'utf8')
      const r = lancer('oracle-exigences.mjs', [chemin])
      const constats = r.rapport?.constats ?? []
      return {
        code: r.code,
        c: constats.filter(x => x.regle === 'E12'),
        autres: constats.filter(x => x.statut === 'FAIL' && x.regle !== 'E10')
      }
    }
    const temoin = lancer('oracle-exigences.mjs', [join(VERTE, 'EXIGENCES.json')])
    const verte = juger('verte')
    const ENONCE_IA = "L'administrateur choisit le modèle d'IA dans la configuration de l'agent."
    const e041 = juger('e041', reglage('E-041', ENONCE_IA, "Le modèle choisi est enregistré et affiché dans la fiche de l'agent."))
    const e042 = juger('e042', reglage('E-042', 'Le changement de réglage de température est tracé.', 'Le réglage de température modifié est journalisé.'))
    const e008 = juger('e008', reglage('E-090', "L'administrateur crée un agent depuis un template.", "L'agent est créé à partir du template choisi."))
    const remede1 = juger('remede-effet', reglage('E-041', ENONCE_IA,
      "Le modèle choisi est enregistré, et la requête envoyée au fournisseur porte l'identifiant de ce modèle."))
    const remede2 = juger('remede-template', reglage('E-090', "L'administrateur crée un agent depuis un template.",
      "Les réglages de l'agent créé sont identiques à ceux du template choisi."))
    const sansReglage = juger('sans-reglage', reglage('E-045', "Le salarié enregistre une demande d'absence.", 'La demande est enregistrée avec un identifiant propre.'))
    const effetCite = juger('effet-cite', reglage('E-041', ENONCE_IA, 'Le modèle choisi est enregistré et transmis au fournisseur.'))
    const lire = (chemin) => readFileSync(join(ICI, '..', ...chemin.split('/')), 'utf8')
    const formulation = lire('skills/redige-les-exigences/references/formulation.md')
    const skill = lire('skills/redige-les-exigences/SKILL.md')
    const avert = (r, id) => r.c.some(x => x.statut === 'SANS_OBJET' && x.ou.includes(id))
    const cas = [
      ['1. vert : la fixture verte ne declenche aucun avertissement E12 (et son exit reste celui de la recette)',
        verte.c.length === 1 && verte.c[0].statut === 'PASS' && verte.code === temoin.code],
      ['2. rouge E-041 « enregistre et affiche » -> avertissement SANS_OBJET qui nomme E-041, exit inchange',
        avert(e041, 'E-041') && e041.c.length === 1 && e041.code === temoin.code && e041.autres.length === 0],
      ['3. rouge E-042 « journalise » -> avertissement SANS_OBJET qui nomme E-042, exit inchange',
        avert(e042, 'E-042') && e042.code === temoin.code && e042.autres.length === 0],
      ['4. rouge « cree a partir du template » (E-008 du retour, E-090 ici : E-008 existe deja dans la verte) -> avertissement SANS_OBJET qui nomme E-090, exit inchange',
        avert(e008, 'E-090') && e008.code === temoin.code && e008.autres.length === 0],
      ['5. remede joue : le critere nomme son effet (la requete envoyee porte le modele) -> E12 PASS',
        remede1.c.length === 1 && remede1.c[0].statut === 'PASS' && remede1.code === temoin.code],
      ['6. remede joue : « identiques a ceux du template » -> E12 PASS',
        remede2.c.length === 1 && remede2.c[0].statut === 'PASS' && remede2.code === temoin.code],
      ['7. limite declaree : sans reglage nomme la regle se tait (« enregistree » seul reste admis)',
        sansReglage.c.length === 1 && sansReglage.c[0].statut === 'PASS'],
      ['8. limite declaree : un effet CITE (« transmis ») passe, E12 est lexicale -- c\'est dit en non_juge',
        effetCite.c.length === 1 && effetCite.c[0].statut === 'PASS'],
      ['9. formulation.md et SKILL.md decrivent E12 (le skill ne reste pas en retard sur son oracle)',
        formulation.includes('E12') && skill.includes('E12')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche TF-2770, E12 : critere de reglage sans effet nomme, fixtures ephemeres, 3 rouges reels + 2 remedes + 2 limites)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche D-263 (a) et D-264 (a) : E13 et E14, demandes du porteur ------------------------------
// Retours RT-119 et RT-120 de Produit-82 (02/12/2026), tranches par le porteur le 03/12/2026. Le
// referentiel de depart est la fixture verte (sans cle `demandes_porteur`). Chaque cas ajoute la cle et
// ne juge que E13 et E14. Le rouge reel de RT-120 est rejoue : la demande « en euros » rattachee a une
// exigence qui garde les tokens pour les cles anciennes, sans exception decidee.
{
  const tmp = mkdtempSync(join(tmpdir(), 'e13-'))
  try {
    const base = JSON.parse(readFileSync(join(VERTE, 'EXIGENCES.json'), 'utf8'))
    const idConnu = base.exigences[0].id
    const euros = {
      id: 'E-931', besoin: base.exigences[0].besoin, palier: 'MVP',
      enonce: "L'opérateur lit le consommé de chaque clé dans la liste des identités.",
      critere: 'Le montant en euros est affiché dans la colonne Consommé ; les clés anciennes gardent l\'affichage en tokens.',
      statut_epistemique: { nature: 'hypothèse', validation: 'fixture D-264' },
      surface: [], hors_surface: 'affichage transverse du produit',
      cotation: { impact: 3, confiance: 3, effort: 2 }
    }
    const demande = (extra = {}) => ({
      id: 'DP-1', date: '2026-11-27', citation: '« affiche le consommé en euros »',
      tache: { geste: "l'opérateur ouvre la liste des identités", effet: 'la colonne Consommé affiche un montant en euros' },
      exigences: [idConnu], ...extra
    })
    const juger = (nom, demandes, exigenceEnPlus) => {
      const ref = JSON.parse(JSON.stringify(base))
      if (demandes !== undefined) ref.demandes_porteur = demandes
      if (exigenceEnPlus) ref.exigences.push(exigenceEnPlus)
      const chemin = join(tmp, `${nom}.json`)
      writeFileSync(chemin, JSON.stringify(ref), 'utf8')
      const r = lancer('oracle-exigences.mjs', [chemin])
      const constats = r.rapport?.constats ?? []
      return {
        code: r.code,
        e13: constats.filter(x => x.regle === 'E13'),
        e14: constats.filter(x => x.regle === 'E14'),
        autres: constats.filter(x => x.statut === 'FAIL' && !['E13', 'E14'].includes(x.regle))
      }
    }
    const temoin = lancer('oracle-exigences.mjs', [join(VERTE, 'EXIGENCES.json')])
    const absente = juger('absente')
    const vide = juger('vide', [])
    const tenue = juger('tenue', [demande()])
    const sansTache = juger('sans-tache', [demande({ tache: { geste: 'ouvrir' } })])
    const inconnue = juger('inconnue', [demande({ exigences: ['E-999'] })])
    const rt120 = juger('rt120', [demande({ exigences: ['E-931'] })], euros)
    const decidee = juger('decidee', [demande({ exigences: ['E-931'], exceptions: [{ texte: 'les clés créées avant le 01/11 gardent les tokens', decision: 'D-12 (a) du porteur, 2026-11-28' }] })], euros)
    const sansDN = juger('sans-dn', [demande({ exigences: ['E-931'], exceptions: [{ texte: 'les clés créées avant le 01/11 gardent les tokens', decision: 'choix de la session de build' }] })], euros)
    const entiere = juger('entiere', [demande({ exigences: ['E-931'] })], { ...euros, critere: 'Le montant en euros est affiché dans la colonne Consommé pour chaque clé.' })
    const lire = (chemin) => readFileSync(join(ICI, '..', ...chemin.split('/')), 'utf8')
    const skill = lire('skills/redige-les-exigences/SKILL.md')
    const schema = lire('skills/redige-les-exigences/references/schema-referentiel.md')
    const seul = (l, statut) => l.length >= 1 && l.every(x => x.statut === statut)
    const cas = [
      ['1. cle absente -> E13 avertissement SANS_OBJET, exit inchange', seul(absente.e13, 'SANS_OBJET') && absente.code === temoin.code],
      ['2. cle vide [] -> E13 PASS', seul(vide.e13, 'PASS') && seul(vide.e14, 'PASS')],
      ['3. demande avec tache et exigence connue -> E13 PASS, E14 PASS, exit inchange', seul(tenue.e13, 'PASS') && seul(tenue.e14, 'PASS') && tenue.code === temoin.code],
      ['4. rouge : tache sans effet -> E13 FAIL qui nomme DP-1 et tache.effet', sansTache.e13.some(x => x.statut === 'FAIL' && x.ou.includes('DP-1') && x.message.includes('tache.effet')) && sansTache.code === 1],
      ['5. rouge : exigence inconnue -> E13 FAIL qui nomme E-999', inconnue.e13.some(x => x.statut === 'FAIL' && x.message.includes('E-999'))],
      ['6. rouge reel RT-120 : « gardent l\'affichage en tokens » sans exception -> E14 FAIL qui nomme DP-1 et E-931', rt120.e14.some(x => x.statut === 'FAIL' && x.ou.includes('DP-1') && x.ou.includes('E-931')) && rt120.code === 1 && rt120.autres.length === 0],
      ['7. remede : exception declaree avec D-N -> E14 PASS [EXCEPTION DECIDEE]', seul(decidee.e14, 'PASS') && decidee.e14.some(x => x.message.includes('EXCEPTION'))],
      ['8. rouge : exception sans D-N -> E14 FAIL (et la restriction reste non couverte)', sansDN.e14.filter(x => x.statut === 'FAIL').length === 2],
      ['9. remede : la demande s\'applique entiere (critere sans restriction) -> E14 PASS', seul(entiere.e14, 'PASS') && entiere.code === temoin.code],
      ['10. SKILL.md et schema-referentiel.md decrivent E13 et E14', skill.includes('E13') && skill.includes('E14') && schema.includes('demandes_porteur') && schema.includes('E14')]
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-exigences.mjs (branche D-263 (a) et D-264 (a), E13 et E14 : demandes du porteur, fixtures ephemeres, rouge reel RT-120 + 2 remedes)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1564 : CM2 (processus) et C5 (invariants du metier, avertissement non bloquant) ----
// Retour Produit-12 du 01/10/2026 (RC-6) : aucun artefact de conception ne portait le modele du
// metier. CM2 n'est pas jouee par la rouge generale (sa section « Processus » manque, CM1 la dit) :
// elle a sa branche. C5 est une regle NEUVE opposable a tous les produits : AVERTISSEMENT
// (SANS_OBJET, exit inchange), jamais FAIL. Fixtures ephemeres, deux sens + remede joue.
{
  const tmp = mkdtempSync(join(tmpdir(), 'metier-'))
  try {
    const ecrire = (nom, contenu) => { const f = join(tmp, nom); writeFileSync(f, contenu, 'utf8'); return f }
    const cadre = (processus) => `# Cadrage

## Processus

${processus}

## Glossaire

| Terme | Définition |
|---|---|
| Solde | Nombre de jours restants à une date. |
`
    const cm2 = (nom, processus) => {
      const r = lancer('oracle-cadrage-metier.mjs', [ecrire(nom, cadre(processus))])
      return { code: r.code, c: (r.rapport?.constats ?? []).find(x => x.regle === 'CM2') }
    }
    const nom = cm2('c1.md', '- Demande : le salarié dépose, le responsable valide ou refuse.')
    const vide = cm2('c2.md', '- TODO')
    const sansDesc = cm2('c3.md', '- Demande')
    const constit = readFileSync(CONSTIT_VERTE, 'utf8').replace(/\r\n/g, '\n')
    const c5 = (nomF, ajout) => {
      const r = lancer('oracle-constitution.mjs', [ecrire(nomF, constit + ajout)])
      return { code: r.code, c: (r.rapport?.constats ?? []).find(x => x.regle === 'C5') }
    }
    const absente = c5('k1.md', '')
    const complet = c5('k2.md', `
## Invariants du métier

- Une date de bail vient du contrat signé. Source de vérité : le contrat PDF ; fenêtre de validité : de la signature à la résiliation ; exceptions : avenant daté ; contrôle : tests/invariants/test_dates_bail.py
`)
    const incomplet = c5('k3.md', `
## Invariants du métier

- Une date de bail vient du contrat signé. Source de vérité : le contrat PDF
`)
    const remede = c5('k4.md', `
## Invariants du métier

- Une date de bail vient du contrat signé. Source de vérité : le contrat PDF ; fenêtre de validité : de la signature à la résiliation ; exceptions : aucune ; contrôle : tests/invariants/test_dates_bail.py
`)
    const cas = [
      ['1. vert : un processus « nom : description » -> CM2 PASS', nom.code === 0 && nom.c?.statut === 'PASS'],
      ['2. rouge : un processus placeholder -> CM2 FAIL', vide.code === 1 && vide.c?.statut === 'FAIL'],
      ['3. rouge : un nom de processus sans description -> CM2 FAIL', sansDesc.code === 1 && sansDesc.c?.statut === 'FAIL'],
      ['4. C5 : constitution sans section -> avertissement SANS_OBJET, exit 0', absente.code === 0 && absente.c?.statut === 'SANS_OBJET'],
      ['5. C5 vert : un invariant aux quatre rubriques -> PASS', complet.code === 0 && complet.c?.statut === 'PASS'],
      ['6. C5 rouge : un invariant sans fenetre, exceptions ni controle -> avertissement qui les nomme, exit 0',
        incomplet.code === 0 && incomplet.c?.statut === 'SANS_OBJET' && /fenêtre de validité, exceptions, contrôle/.test(incomplet.c.message)],
      ['7. remede joue : les rubriques manquantes ajoutees (exceptions : aucune) -> C5 PASS', remede.code === 0 && remede.c?.statut === 'PASS']
    ]
    const ko = cas.filter(([, ok]) => !ok)
    console.log('oracle-cadrage-metier.mjs + oracle-constitution.mjs (branche TF-1564, CM2 et C5, fixtures ephemeres, 2 sens + remede)')
    for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
    console.log(`  ${cas.length} cas comptes : ${cas.length - ko.length} tenus, ${ko.length} en echec`)
    if (ko.length > 0) echecs++
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --- branche TF-1689 : les comptes que le README ecrit suivent la recette qui les mesure ----
// Mesure du 14/10/2026 : le README annoncait « 55 regles » sur une ligne et « 59 » sur une
// autre, pour une recette qui en comptait 59. Un compte ecrit a la main ne suit pas sa source.
// Toute ligne du README qui cite `oracles/self-test.mjs` avec un compte de regles ou d'entrees
// d'oracle est donc confrontee au compte calcule ici ; le cas rouge rejoue le texte d'avant.
{
  const totalRegles = ORACLES.reduce((n, o) => n + o.regles.length, 0)
  const comptesEcarts = (texte) => texte.split(/\r?\n/)
    .filter(l => l.includes('oracles/self-test.mjs'))
    .flatMap(l => [
      ...[...l.matchAll(/(\d+)\s+règles/g)].map(m => ({ l, dit: Number(m[1]), vaut: totalRegles, quoi: 'regles' })),
      ...[...l.matchAll(/(\d+)\s+entrées d'oracle/g)].map(m => ({ l, dit: Number(m[1]), vaut: ORACLES.length, quoi: 'entrees' }))
    ])
  const relus = comptesEcarts(readFileSync(join(ICI, '..', 'README.md'), 'utf8'))
  const ecarts = relus.filter(c => c.dit !== c.vaut)
  const rouge = comptesEcarts('node oracles/self-test.mjs   # fixtures verte/rouge, 55 règles')
    .filter(c => c.dit !== c.vaut)
  const cas = [
    [`1. README : ${relus.length} compte(s) cite(s) avec la recette, tous egaux au calcul (${ORACLES.length} entrees, ${totalRegles} regles)`,
      relus.length >= 2 && ecarts.length === 0],
    ['2. cas rouge : la ligne d\'avant (« 55 regles ») est refusee', rouge.length === 1]
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log('README.md (branche TF-1689, comptes cites confrontes au calcul)')
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  for (const e of ecarts) console.log(`         le README dit ${e.dit} ${e.quoi}, la recette en compte ${e.vaut} : ${e.l.trim().slice(0, 120)}`)
  if (ko.length > 0) echecs++
}

// --- branche TF-2010 : le patron de plateformes cite ses sources, ne porte aucune valeur, et un run le lit ----
// Le patron « front sur Workers static assets, donnees et auth sur Supabase, deploiement par GitHub Actions »
// (skills/redige-les-exigences/references/) est une reference datee : chaque fait y renvoie a une page de
// documentation lue a une date, aucun secret ni adresse de projet n'y entre, et rien ne le rend orphelin.
// Six regles sur le document : PP1 sources datees du frontmatter, PP2 chaque ligne de tableau cite une
// source [Sn], PP3 chaque [Sn] est definie et chaque source est citee, PP4 aucune valeur (affectation,
// cle, adresse de projet, mot de passe dans une URL), PP5 les cinq sections attendues, PP6 le patron est
// appele par SKILL.md de redige-les-exigences et par le README (loi 1 : un fichier que rien n'appelle n'existe pas).
// Preuve : le patron reel passe ; la fixture verte passe ; la fixture rouge declenche PP1 a PP5 ; cinq mutations
// du patron reel declenchent chacune UNE seule regle ; un SKILL.md qui ne cite pas le patron declenche PP6.
// TF-2226 : PP7 la section « Reglages de securite de la plateforme » existe et nomme le registre du pilot,
// son outil de lecture, les classements et des cles que l'outil connait ; PP8 elle ne recopie aucune commande
// du registre ; PP9 l'outil est appele par SKILL.md et le README.
{
  const PATRON_NOM = 'patron-plateformes-workers-supabase-actions.md'
  const PATRON_FICHIER = join(ICI, '..', 'skills', 'redige-les-exigences', 'references', PATRON_NOM)
  const SKILL_FICHIER = join(ICI, '..', 'skills', 'redige-les-exigences', 'SKILL.md')
  const README_FICHIER = join(ICI, '..', 'README.md')
  const SECTIONS_PATRON = ['Responsabilités', "Variables d'environnement", 'Prévisualisations',
    'Questions de conception', 'Hypothèses non résolues']
  const lignesDe = (t) => t.split(/\r?\n/)
  const DATE_ISO = /^\d{4}-\d{2}-\d{2}$/
  const aujourdhui = new Date().toISOString().slice(0, 10)
  const dateValide = (s) => DATE_ISO.test(s || '') && !Number.isNaN(Date.parse(s)) &&
    new Date(Date.parse(s)).toISOString().slice(0, 10) === s && s <= aujourdhui
  const SEPARATEUR = /^\s*\|[\s:|-]+\|\s*$/

  // Rend la liste des regles violees (chaque element : { regle, msg }).
  function jugerPatron (texte, { skill, readme, reglages } = {}) {
    const ko = []
    const m = texte.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/)
    const fm = m ? m[1] : ''
    const corps = m ? m[2] : texte
    // PP1
    const sources = []
    let cur = null
    for (const l of lignesDe(fm)) {
      let r
      if ((r = l.match(/^\s*-\s+id:\s*(\S+)\s*$/))) { cur = { id: r[1] }; sources.push(cur) }
      else if (cur && (r = l.match(/^\s+url:\s*(\S+)\s*$/))) cur.url = r[1]
      else if (cur && (r = l.match(/^\s+lu_le:\s*(\S+)\s*$/))) cur.lu_le = r[1]
    }
    if (!/^sources:\s*$/m.test(fm) || sources.length === 0) ko.push({ regle: 'PP1', msg: 'frontmatter sans liste `sources`' })
    for (const s of sources) {
      if (!/^S\d+$/.test(s.id)) ko.push({ regle: 'PP1', msg: `identifiant de source invalide : ${s.id}` })
      if (!/^https:\/\/\S+$/.test(s.url || '')) ko.push({ regle: 'PP1', msg: `${s.id} : url absente ou non https` })
      if (!dateValide(s.lu_le)) ko.push({ regle: 'PP1', msg: `${s.id} : lu_le absent ou invalide (${s.lu_le || 'vide'})` })
    }
    // PP2
    const L = lignesDe(corps)
    L.forEach((l, i) => {
      if (!/^\s*\|/.test(l) || SEPARATEUR.test(l)) return
      if (i + 1 < L.length && SEPARATEUR.test(L[i + 1])) return // ligne d'en-tete
      if (!/\[S\d+\]/.test(l)) ko.push({ regle: 'PP2', msg: `ligne de tableau sans source : ${l.trim().slice(0, 60)}` })
    })
    // PP3
    const citees = new Set([...corps.matchAll(/\[(S\d+)\]/g)].map(r => r[1]))
    const definies = new Set(sources.map(s => s.id))
    for (const c of citees) if (!definies.has(c)) ko.push({ regle: 'PP3', msg: `${c} citee mais non definie` })
    for (const d of definies) if (!citees.has(d)) ko.push({ regle: 'PP3', msg: `${d} definie mais jamais citee` })
    // PP4
    const fuites = [
      [/^\s*[A-Z][A-Z0-9_]{3,}\s*=\s*\S/m, 'affectation NOM=valeur'],
      [/sb_(publishable|secret)_[A-Za-z0-9_-]{8,}/, 'cle Supabase'],
      [/eyJ[A-Za-z0-9_-]{10,}/, 'jeton JWT'],
      [/\b[a-z0-9]{20}\.supabase\.co\b/, 'adresse de projet Supabase'],
      [/:\/\/[^/\s]*:[^/\s]*@/, 'mot de passe dans une URL']
    ]
    for (const [re, nom] of fuites) if (re.test(corps)) ko.push({ regle: 'PP4', msg: `valeur presente : ${nom}` })
    // PP5
    const titres = L.filter(l => /^#{2,3}\s/.test(l))
    for (const s of SECTIONS_PATRON) {
      if (!titres.some(t => t.includes(s))) ko.push({ regle: 'PP5', msg: `section absente : ${s}` })
    }
    // PP6 (seulement si on fournit les textes appelants)
    if (skill !== undefined && !skill.includes(PATRON_NOM)) ko.push({ regle: 'PP6', msg: 'SKILL.md de redige-les-exigences ne cite pas le patron' })
    if (readme !== undefined && !readme.includes(PATRON_NOM.replace(/\.md$/, ''))) ko.push({ regle: 'PP6', msg: 'le README ne cite pas le patron' })
    // PP7, PP8 (TF-2226, seulement si on fournit les cles du registre) : la section « Reglages de securite
    // de la plateforme » existe, nomme le registre du pilot, l'outil qui le lit, les deux classements et les
    // cles qu'elle emploie (connues de l'outil) ; elle ne recopie aucune commande du registre (loi n° 4).
    if (reglages !== undefined) {
      const debut = L.findIndex(l => /^##\s+\d+\.\s+Réglages de sécurité de la plateforme\s*$/.test(l))
      const fin = debut === -1 ? -1 : L.findIndex((l, i) => i > debut && /^##\s/.test(l))
      const section = debut === -1 ? '' : L.slice(debut, fin === -1 ? undefined : fin).join('\n')
      if (debut === -1) {
        ko.push({ regle: 'PP7', msg: 'section « Réglages de sécurité de la plateforme » absente' })
      } else {
        for (const attendu of ['references/REGLAGES-SURS-PAR-DEFAUT.json', 'scripts/reglages-plateforme.mjs',
          '`defaut`', '`decision`', 'coût', 'hypothèse']) {
          if (!section.includes(attendu)) ko.push({ regle: 'PP7', msg: `la section ne nomme pas ${attendu}` })
        }
        for (const cle of ['cmd_lire', 'attendu']) {
          if (!section.includes(`\`${cle}\``)) ko.push({ regle: 'PP7', msg: `la section ne nomme pas la cle \`${cle}\`` })
          if (!reglages.cles.includes(cle)) ko.push({ regle: 'PP7', msg: `la cle \`${cle}\` n'existe pas dans le registre lu par l'outil` })
        }
        if (/\bcurl\b|\bgh api\b|https?:\/\/api\./.test(section)) {
          ko.push({ regle: 'PP8', msg: 'la section recopie une commande du registre (curl, gh api ou adresse d\'API)' })
        }
      }
    }
    // PP9 (TF-2226) : l'outil de lecture est appele par SKILL.md et par le README (loi 1).
    if (reglages !== undefined && skill !== undefined && !skill.includes('reglages-plateforme.mjs')) ko.push({ regle: 'PP9', msg: 'SKILL.md ne cite pas scripts/reglages-plateforme.mjs' })
    if (reglages !== undefined && readme !== undefined && !readme.includes('reglages-plateforme.mjs')) ko.push({ regle: 'PP9', msg: 'le README ne cite pas scripts/reglages-plateforme.mjs' })
    return ko
  }
  const regles = (ko) => [...new Set(ko.map(k => k.regle))].sort().join(',')

  const lire = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : null)
  const reel = lire(PATRON_FICHIER)
  const skillTexte = lire(SKILL_FICHIER) ?? ''
  const readmeTexte = lire(README_FICHIER) ?? ''
  const verte = lire(join(ICI, 'fixtures', 'patron-plateformes-verte', 'PATRON.md')) ?? ''
  const rouge = lire(join(ICI, 'fixtures', 'patron-plateformes-rouge', 'PATRON.md')) ?? ''

  const REGL = { cles: CLES_REGISTRE_REGLAGES }
  const koReel = reel === null ? [{ regle: 'PP0', msg: `patron absent : ${PATRON_NOM}` }] : jugerPatron(reel, { skill: skillTexte, readme: readmeTexte, reglages: REGL })
  const base = reel ?? ''
  const sansSection = (t) => {
    const l = t.split(/\r?\n/)
    const d = l.findIndex(x => /^##\s+\d+\.\s+Réglages de sécurité/.test(x))
    const f = l.findIndex((x, i) => i > d && /^##\s/.test(x))
    return d === -1 ? t : [...l.slice(0, d), ...l.slice(f)].join('\n')
  }
  const juge = (o) => regles(jugerPatron(base, { skill: skillTexte, readme: readmeTexte, reglages: REGL, ...o }))
  const mutation = (f) => regles(jugerPatron(f(base), { skill: skillTexte, readme: readmeTexte, reglages: REGL }))
  const retireLuLe = (t) => { let fait = false; return t.split(/\r?\n/).filter(l => (!fait && /^\s+lu_le:/.test(l)) ? !(fait = true) : true).join('\n') }
  const cas = [
    [`1. le patron reel passe PP1 a PP9 (${koReel.length} violation(s))`, reel !== null && koReel.length === 0],
    ['2. fixture verte : aucune violation PP1 a PP5', regles(jugerPatron(verte)) === ''],
    [`3. fixture rouge : PP1,PP2,PP3,PP4,PP5 declenchees (${regles(jugerPatron(rouge))})`, regles(jugerPatron(rouge)) === 'PP1,PP2,PP3,PP4,PP5'],
    ['4. mutation : une source sans lu_le declenche PP1 seule', reel !== null && mutation(retireLuLe) === 'PP1'],
    ['5. mutation : un tableau ajoute sans source declenche PP2 seule', reel !== null && mutation(t => t + '\n\n| Ajout | Sans source |\n|---|---|\n| x | y |\n') === 'PP2'],
    ['6. mutation : une source citee mais non definie declenche PP3 seule', reel !== null && mutation(t => t + '\n\nVoir [S99].\n') === 'PP3'],
    ['7. mutation : une affectation NOM=valeur declenche PP4 seule', reel !== null && mutation(t => t + '\n\nSUPABASE_SECRET_KEY=valeur\n') === 'PP4'],
    ['8. mutation : la section des hypotheses renommee declenche PP5 seule', reel !== null && mutation(t => t.replace(/Hypothèses non résolues/g, 'Autres points')) === 'PP5'],
    ['9. un SKILL.md qui ne cite pas le patron declenche PP6', regles(jugerPatron(base, { skill: skillTexte.split(PATRON_NOM).join('autre.md'), readme: readmeTexte, reglages: REGL })) === 'PP6'],
    ['10. mutation (TF-2226) : la section des reglages de securite retiree declenche PP7 seule', reel !== null && mutation(sansSection) === 'PP7'],
    ['11. mutation (TF-2226) : une commande du registre recopiee (curl) dans la section declenche PP8 seule', reel !== null && mutation(t => t.replace(/^(##\s+\d+\.\s+Réglages de sécurité.*)$/m, '$1\n\ncurl -sS -X PUT https://api.supabase.com/v1/projects/x/ssl-enforcement\n')) === 'PP8'],
    ['12. mutation (TF-2226) : outil de lecture non nomme dans la section declenche PP7 seule', reel !== null && mutation(t => t.split('scripts/reglages-plateforme.mjs').join('scripts/autre.mjs')) === 'PP7'],
    ['13. (TF-2226) une cle du registre inconnue de outil (attendu retire de ses cles) declenche PP7 seule', reel !== null && juge({ reglages: { cles: CLES_REGISTRE_REGLAGES.filter(c => c !== 'attendu') } }) === 'PP7'],
    ['14. (TF-2226) un SKILL.md qui ne cite pas outil de lecture declenche PP9 seule', juge({ skill: skillTexte.split('reglages-plateforme.mjs').join('autre.mjs') }) === 'PP9'],
    ['15. (TF-2226) un README qui ne cite pas outil de lecture declenche PP9 seule', juge({ readme: readmeTexte.split('reglages-plateforme.mjs').join('autre.mjs') }) === 'PP9']
  ]
  const ko = cas.filter(([, ok]) => !ok)
  console.log(`${PATRON_NOM} (branche TF-2010, patron de plateformes : sources, absence de valeur, appel)`)
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  for (const k of koReel.slice(0, 12)) console.log(`         ${k.regle} : ${k.msg}`)
  if (ko.length > 0) echecs++
}

// --- branche TF-2019 : chaque quick start nomme le dossier de ses livrables ---
// Le 28/10/2026, un produit a ecrit son ENTRANT.md et son EXIGENCES.json sous forge/conception :
// les skills disaient « ENTRANT.md en depot » sans nommer de dossier, et `mobiliser.mjs --verifier`
// du pilot n'accepte que forge/etapes/conception/EXIGENCES.json (references/CARTE-FORGES.json).
// Livrable juge MANQUE, deplace, renvois reecrits (retour RC-1). Prouve dans les deux sens :
//   1. les quatre quick start nomment forge/etapes/conception/
//   2. temoin rouge : la ligne retiree d'un skill -> l'ecart NOMME le skill
{
  const SKILLS = ['qualifie-l-entrant', 'enumere-la-surface', 'redige-les-exigences', 'derive-les-vues']
  const DOSSIER = 'forge/etapes/conception/'
  const quickStart = (texte) => (texte.split(/^## Quick start\s*$/m)[1] ?? '').split(/^## /m)[0]
  const juger = (textes) => SKILLS.filter(s => !quickStart(textes[s] ?? '').includes(DOSSIER))
  const textes = Object.fromEntries(SKILLS.map(s => [s, readFileSync(join(ICI, '..', 'skills', s, 'SKILL.md'), 'utf8')]))
  const reel = juger(textes)
  const ampute = { ...textes, 'redige-les-exigences': textes['redige-les-exigences'].split(DOSSIER).join('forge/conception/') }
  const temoin = juger(ampute)
  const cas = [
    [`1. les ${SKILLS.length} quick start nomment ${DOSSIER} (absents : ${reel.join(', ') || 'aucun'})`, reel.length === 0],
    ['2. temoin rouge : le dossier retire de redige-les-exigences -> ecart nomme', temoin.length === 1 && temoin[0] === 'redige-les-exigences']
  ]
  console.log('quick start des skills (branche TF-2019, dossier des livrables nomme)')
  for (const [libelle, ok] of cas) console.log(`  [${ok ? 'OK' : 'FAIL'}]   ${libelle}`)
  if (cas.some(([, ok]) => !ok)) echecs++
}

console.log('')
console.log(`${ORACLES.length} oracles, ${ORACLES.reduce((n, o) => n + o.regles.length, 0)} regles.`)
console.log(echecs === 0 ? 'SELF-TEST VERT' : `SELF-TEST ROUGE -- ${echecs} anomalie(s)`)
process.exit(echecs === 0 ? 0 : 1)
