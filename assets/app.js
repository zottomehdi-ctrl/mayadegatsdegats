import { diffTextes } from './diff.js';
import {
  CHANGEMENTS_MAX, EFFETS, SALVE_MAX, TEXTES, analyserRegistre, ecrireImport, formeCanonique, lireImport,
  sansAccents, validerProposition,
} from './registre.js';

const STATUTS = {
  attente: { libelle: 'En attente', compteur: 'En attente' },
  validee: { libelle: 'Validée', compteur: 'Validées' },
  traitee: { libelle: 'Traitée', compteur: 'Traitées' },
  refusee: { libelle: 'Refusée', compteur: 'Refusées' },
  rediscuter: { libelle: 'À rediscuter', compteur: 'À rediscuter' },
};
const ORDRE_STATUTS = ['attente', 'validee', 'traitee', 'refusee', 'rediscuter'];
// Statuts rangés dans « Archives », et retirés de la liste du Récapitulatif.
const ARCHIVABLES = ['traitee', 'refusee'];
const GROUPES = ['Code pénal', 'Code de procédure pénale', 'Code de police', 'Code de la route', 'Code du travail', 'Code civil', 'Code électoral', 'Constitution', 'Règlement serveur', 'Règlement illégal', 'Décrets', 'Autre'];

const DECISIONS = {
  validee: {
    libelle: 'Valider la proposition',
    message: 'proposition validée',
    aide: "Le texte est adopté et rejoint « Textes validés », prêt à être publié. Vous pourrez changer d'avis.",
  },
  refusee: {
    libelle: 'Refuser définitivement',
    message: 'proposition refusée',
    aide: "Refus catégorique : la proposition est écartée, ne repasse pas en appel et rejoint les Archives. Vous pourrez changer d'avis.",
  },
  rediscuter: {
    libelle: 'À rediscuter en appel',
    message: 'proposition renvoyée en appel',
    aide: 'La proposition est mise de côté pour le prochain appel, avec votre commentaire. Elle apparaît dans « À rediscuter ».',
  },
  traitee: {
    libelle: 'Marquer comme traitée',
    message: 'proposition marquée comme traitée',
    aide: 'Le texte a été appliqué et intégré au texte du serveur : la proposition rejoint les Archives. Vous pourrez la remettre en validée.',
  },
};

const PALETTES = [
  { cle: 'petale', nom: 'Pétale', mode: 'clair', famille: 'rose' },
  { cle: 'poudre', nom: 'Poudré', mode: 'clair', famille: 'rose' },
  { cle: 'quartz', nom: 'Quartz', mode: 'clair', famille: 'rose' },
  { cle: 'velours', nom: 'Velours', mode: 'sombre', famille: 'rose' },
  { cle: 'minuit', nom: 'Minuit', mode: 'sombre', famille: 'rose' },
  { cle: 'bleu-nuit', nom: 'Bleu nuit', mode: 'clair' },
  { cle: 'bordeaux-ivoire', nom: 'Bordeaux & ivoire', mode: 'clair' },
  { cle: 'vert-sapin', nom: 'Vert sapin', mode: 'clair' },
  { cle: 'ardoise', nom: 'Ardoise', mode: 'clair' },
  { cle: 'bleu-petrole', nom: 'Bleu pétrole', mode: 'clair' },
  { cle: 'sable-brun', nom: 'Sable & brun', mode: 'clair' },
  { cle: 'prune', nom: 'Prune', mode: 'clair' },
  { cle: 'terracotta', nom: 'Terracotta', mode: 'clair' },
  { cle: 'graphite', nom: 'Graphite', mode: 'sombre' },
  { cle: 'nuit-marine', nom: 'Nuit marine', mode: 'sombre' },
  { cle: 'anthracite-or', nom: 'Anthracite & or pâle', mode: 'sombre' },
  { cle: 'bordeaux-nocturne', nom: 'Bordeaux nocturne', mode: 'sombre' },
];
const PALETTE_DEFAUT = 'bleu-nuit';
const PALETTES_AUTO = { clair: 'bleu-nuit', sombre: 'nuit-marine' };

const CLES = {
  palette: 'liaison-maya:palette',
  mode: 'liaison-maya:mode-rediscuter',
  vues: 'liaison-maya:vues',
  accueil: 'liaison-maya:accueil-ferme',
  brouillon: 'liaison-maya:brouillon-ajout',
  salve: 'liaison-maya:salve-ouverte',
};

const TITRES = {
  recap: 'Récapitulatif',
  rediscuter: 'À rediscuter',
  valides: 'Textes validés',
  archives: 'Archives',
  ajouter: 'Ajouter',
  reunion: 'Réunion',
};

const DELAI_ANNULATION = 5000;
const LIMITE_DISCORD = 2000;
const RE_ARTICLE = /^(\s*)(Article\s+[^\s:]+(?:\s+(?:bis|ter|quater|quinquies|sexies))?\s*:)(.*)$/;

const svg = (contenu) => `<svg class="icone" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${contenu}</svg>`;
const ICONES = {
  attente: svg('<circle cx="8" cy="8" r="5.75"/><path d="M8 5.2V8l1.9 1.3"/>'),
  validee: svg('<path d="M3.4 8.4l3.1 3 6.1-6.6"/>'),
  traitee: svg('<path d="M1.6 8.6l2.8 2.8 5.6-6.1"/><path d="M7.6 10.8l.6.6 5.6-6.1"/>'),
  refusee: svg('<path d="M4.6 4.6l6.8 6.8M11.4 4.6l-6.8 6.8"/>'),
  rediscuter: svg('<path d="M6 3.8L3.4 6.4 6 9"/><path d="M3.6 6.4h6.1a2.9 2.9 0 0 1 0 5.8H7.2"/>'),
  recherche: svg('<circle cx="7" cy="7" r="4.5"/><path d="M10.4 10.4l3.1 3.1"/>'),
  fermer: svg('<path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/>'),
  alerte: svg('<circle cx="8" cy="8" r="5.75"/><path d="M8 5v3.4M8 10.8v.1"/>'),
  coche: svg('<path d="M3.4 8.4l3.1 3 6.1-6.6"/>'),
  plus: svg('<path d="M8 3.2v9.6M3.2 8h9.6"/>'),
  plume: svg('<path d="M11.2 2.8l2 2-7.4 7.4-2.8.8.8-2.8z"/><path d="M9.8 4.2l2 2"/>'),
};

const FMT_DATE_HEURE = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const FMT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

const schemaSombre = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

const etat = {
  propositions: [],
  fichier: [],
  manuelles: new Map(),
  erreurManuelles: null,
  ajout: null,
  decisions: {},
  erreurs: [],
  remarques: [],
  fatal: false,
  chargement: true,
  erreurDecisions: null,
  filtre: 'tous',
  filtreArchives: 'toutes',
  recherche: '',
  unParUn: lire(CLES.mode) === 'unparun',
  indexPoint: 0,
  seance: new Set(),
  enCours: null,
  brouillons: {},
  derniereListe: '#/',
  // Vue Réunion : page à retrouver avec « Fermer », liste affichée, votes de la session (id -> date de la
  // décision prise ici, pour revenir au statut d'avant) et panneau d'import.
  avantReunion: '#/',
  dansReunion: false,
  reunion: { portee: 'salve', votes: new Map(), import: { ouvert: false, source: '', envoi: false } },
  derniereVue: null,
  vues: lireVues(),
  accueil: lire(CLES.accueil) !== '1',
  palette: lirePalette(),
  // Salve ouverte depuis le site (« Nouvelle salve »), tant qu'aucune proposition n'y figure encore.
  salveOuverte: lireSalveOuverte(),
};

const toast = { minuteur: null, annuler: null };

/* Démarrage */

async function demarrer() {
  window.addEventListener('hashchange', () => rendre());
  document.addEventListener('click', surClic);
  document.addEventListener('input', surSaisie);
  document.addEventListener('change', surSaisie);
  document.addEventListener('submit', surEnvoi);
  document.addEventListener('focusout', surSortie);
  window.addEventListener('pagehide', surFermeture);
  window.addEventListener('resize', () => requestAnimationFrame(mesurerPanneaux));
  if ('ResizeObserver' in window) {
    new ResizeObserver(([entree]) => {
      const hauteur = entree.borderBoxSize?.[0]?.blockSize ?? entree.target.offsetHeight;
      if (hauteur) document.documentElement.style.setProperty('--hauteur-raccourcis', `${Math.round(hauteur)}px`);
    }).observe(document.getElementById('raccourcis'));
  }
  window.addEventListener('beforeunload', surDepart);
  document.addEventListener('pointerdown', () => { pointeur.bas = true; }, true);
  document.addEventListener('pointerup', relacherPointeur, true);
  document.addEventListener('pointercancel', relacherPointeur, true);
  document.addEventListener('keydown', surTouche);
  initialiserPalettes();
  rendre();
  await charger();
  rendre();
}

async function charger() {
  const [contenu, decisions, manuelles] = await Promise.allSettled([
    chargerTexte('contenu/propositions.json'),
    chargerJson('/api/decisions'),
    chargerJson('/api/propositions'),
  ]);

  if (contenu.status === 'fulfilled') {
    const resultat = analyserRegistre(contenu.value);
    etat.fichier = resultat.propositions.map(avecRecherche);
    etat.erreurs = resultat.erreurs;
    etat.remarques = resultat.remarques;
    etat.fatal = resultat.fatal;
  } else {
    etat.erreurs = [`Impossible de lire contenu/propositions.json : ${contenu.reason.message}.`];
    etat.fatal = true;
  }

  if (decisions.status === 'fulfilled' && decisions.value && typeof decisions.value === 'object') {
    etat.decisions = decisions.value;
  } else {
    etat.erreurDecisions = "Les décisions n'ont pas pu être chargées et ne peuvent pas être enregistrées. Le site doit être servi par Netlify, ou par « netlify dev » en local.";
  }

  if (manuelles.status === 'fulfilled' && Array.isArray(manuelles.value?.propositions)) {
    etat.manuelles = new Map(manuelles.value.propositions.map((entree) => [entree.proposition.id, entree]));
  } else {
    etat.erreurManuelles = "Les propositions ajoutées à la main n'ont pas pu être chargées : l'ajout et la modification sont indisponibles.";
  }

  assembler();
  etat.chargement = false;
}

async function rechargerManuelles() {
  try {
    const { propositions } = await chargerJson('/api/propositions');
    etat.manuelles = new Map(propositions.map((entree) => [entree.proposition.id, entree]));
    etat.erreurManuelles = null;
    assembler();
  } catch {
    /* les données affichées restent celles du dernier chargement */
  }
}

function avecRecherche(p) {
  return { ...p, recherche: sansAccents(`${p.titre} ${p.article} ${p.texte} ${p.groupe}`) };
}

// Le registre : les propositions du fichier, puis celles ajoutées à la main (dans l'ordre de leur numéro).
// Une proposition ajoutée à la main puis intégrée au fichier (même id) n'apparaît qu'une fois, celle du fichier.
function assembler() {
  const idsFichier = new Set(etat.fichier.map((p) => p.id));
  const manuelles = [];
  for (const entree of etat.manuelles.values()) {
    if (idsFichier.has(entree.proposition.id)) continue;
    const importee = entree.importee === true;
    const { proposition } = validerProposition(entree.proposition, { numero: etat.fichier.length + manuelles.length + 1, manuelle: true, importee });
    if (!proposition) continue;
    manuelles.push(avecRecherche({
      ...proposition,
      manuelle: true,
      importee,
      ajouteeLe: entree.ajouteeLe,
      modifieeLe: entree.modifieeLe ?? null,
      version: entree.modifieeLe ?? entree.ajouteeLe,
    }));
  }
  etat.propositions = [...etat.fichier, ...manuelles];
}

const estIntegree = (id) => etat.fichier.some((p) => p.id === id);
const estModifiable = (p) => Boolean(p?.manuelle && !decisionDe(p.id) && !etat.erreurManuelles);

async function chargerTexte(url) {
  const reponse = await fetch(url, { cache: 'no-store' });
  if (!reponse.ok) throw new Error(`erreur ${reponse.status}`);
  return reponse.text();
}

async function chargerJson(url) {
  const reponse = await fetch(url, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!reponse.ok) throw new Error(`erreur ${reponse.status}`);
  return reponse.json();
}

/* Données */

const trouver = (id) => etat.propositions.find((p) => p.id === id);
const decisionDe = (id) => etat.decisions[id] ?? null;

function statutDe(id) {
  const statut = decisionDe(id)?.statut;
  return STATUTS[statut] ? statut : 'attente';
}

function aRediscuter() {
  return etat.propositions
    .filter((p) => statutDe(p.id) === 'rediscuter')
    .sort((a, b) => {
      const da = decisionDe(a.id);
      const db = decisionDe(b.id);
      return horodatage(da.renvoyeLe ?? da.date) - horodatage(db.renvoyeLe ?? db.date) || a.numero - b.numero;
    });
}

// Plus grand numéro de salve du registre (une proposition sans « salve » compte pour la salve 1).
function salveRegistre() {
  return etat.propositions.reduce((max, p) => Math.max(max, p.salve), 1);
}

// Une salve ouverte par « Nouvelle salve » n'existe que sur cet appareil tant qu'elle est vide : c'est la
// suivante du registre. Dès qu'une proposition y est ajoutée, elle devient la salve en cours pour tout le monde.
function salveOuverteVide() {
  return etat.salveOuverte === salveRegistre() + 1;
}

// Salve en cours : la salve ouverte depuis le site si elle est encore vide, sinon la plus grande du registre.
function salveCourante() {
  return salveOuverteVide() ? etat.salveOuverte : salveRegistre();
}

function lireSalveOuverte() {
  const valeur = Number(lire(CLES.salve));
  return Number.isInteger(valeur) && valeur >= 2 && valeur <= SALVE_MAX ? valeur : null;
}

function ouvrirSalve() {
  if (etat.chargement || salveOuverteVide() || salveRegistre() >= SALVE_MAX) return;
  const salve = salveRegistre() + 1;
  etat.salveOuverte = salve;
  ecrire(CLES.salve, String(salve));
  etat.reunion.portee = 'salve';
  if (etat.ajout?.cible === 'nouveau' && estVide(etat.ajout.champs)) etat.ajout = null; // le formulaire vierge reprendra la nouvelle salve
  rendre({ garderPosition: true });
  afficherToast(`Salve ${salve} ouverte : elle est vide, ajoutez-y vos propositions.`, { annuler: fermerSalveOuverte });
}

// Retour à la salve précédente, possible tant que la salve ouverte est vide.
function fermerSalveOuverte() {
  if (!salveOuverteVide()) return;
  etat.salveOuverte = null;
  try {
    localStorage.removeItem(CLES.salve);
  } catch {
    /* stockage indisponible : rien à effacer */
  }
  if (etat.ajout?.cible === 'nouveau' && estVide(etat.ajout.champs)) etat.ajout = null;
  rendre({ garderPosition: true });
  afficherToast(`Retour à la salve ${salveCourante()}.`);
}

// Liste du Récapitulatif : tout sauf les traitées et les refusées, quelle que soit la salve.
function propositionsRecap() {
  return etat.propositions.filter((p) => !ARCHIVABLES.includes(statutDe(p.id)));
}

// Archives : les traitées et les refusées, quelle que soit la salve.
function propositionsArchivees() {
  return etat.propositions.filter((p) => ARCHIVABLES.includes(statutDe(p.id)));
}

function dateValidation(id) {
  const decision = decisionDe(id);
  if (!decision) return '';
  if (decision.statut === 'validee') return decision.date;
  const validations = (decision.historique ?? []).filter((entree) => entree.statut === 'validee');
  return validations.length ? validations[validations.length - 1].date : decision.date;
}

function grouper(liste) {
  const groupes = new Map(GROUPES.map((nom) => [nom, []]));
  for (const p of liste) (groupes.get(p.groupe) ?? groupes.get('Autre')).push(p);
  return [...groupes].filter(([, items]) => items.length > 0);
}

function filtrer() {
  const termes = sansAccents(etat.recherche).split(/\s+/).filter(Boolean);
  return propositionsRecap().filter((p) => (etat.filtre === 'tous' || statutDe(p.id) === etat.filtre)
    && termes.every((terme) => p.recherche.includes(terme)));
}

function estNouvelle(id) {
  return etat.vues ? !etat.vues.has(id) : false;
}

function marquerVue(id) {
  if (!etat.vues || etat.vues.has(id)) return;
  etat.vues.add(id);
  ecrire(CLES.vues, JSON.stringify([...etat.vues]));
}

/* Rendu */

function lireRoute() {
  const morceaux = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (morceaux[0] === 'rediscuter') return { vue: 'rediscuter' };
  if (morceaux[0] === 'valides') return { vue: 'valides' };
  if (morceaux[0] === 'archives') return { vue: 'archives' };
  if (morceaux[0] === 'reunion') return { vue: 'reunion' };
  if (morceaux[0] === 'ajouter') return { vue: 'ajouter', id: morceaux[1] ? decoder(morceaux[1]) : null };
  if (morceaux[0] === 'proposition' && morceaux[1]) return { vue: 'detail', id: decoder(morceaux[1]) };
  return { vue: 'recap' };
}

function rendre({ garderPosition = false } = {}) {
  const route = lireRoute();
  majNav(route.vue);
  if (etat.chargement) return;

  const cle = `${route.vue}:${route.id ?? ''}`;
  const nouvelleVue = cle !== etat.derniereVue;
  if (route.vue !== 'detail' && !(route.vue === 'ajouter' && route.id)) etat.derniereListe = location.hash || '#/';
  // « Fermer » de la vue Réunion ramène à la page ouverte juste avant d'y entrer
  // (une fiche ouverte depuis la réunion ne compte pas).
  if (route.vue === 'reunion') etat.dansReunion = true;
  else if (route.vue !== 'detail' && !(route.vue === 'ajouter' && route.id)) etat.dansReunion = false;
  if (!etat.dansReunion) etat.avantReunion = location.hash || '#/';

  let contenu;
  let titre = TITRES[route.vue];
  if (route.vue === 'rediscuter') {
    contenu = vueRediscuter();
  } else if (route.vue === 'valides') {
    contenu = vueValides();
  } else if (route.vue === 'archives') {
    contenu = vueArchives();
  } else if (route.vue === 'reunion') {
    contenu = vueReunion();
  } else if (route.vue === 'ajouter') {
    titre = route.id ? 'Modifier une proposition' : 'Ajouter une proposition';
    contenu = vueAjouter(route.id);
  } else if (route.vue === 'detail') {
    const p = trouver(route.id);
    titre = p ? p.titre : 'Proposition introuvable';
    contenu = vueDetail(route.id);
  } else {
    contenu = vueRecap();
  }

  const focus = cleFocus(document.activeElement);
  document.getElementById('app').innerHTML = `<div class="${nouvelleVue ? 'apparition' : ''}">${bandeauAccueil()}${bandeaux()}${contenu}</div>`;
  document.title = `${titre} · Liaison Maya`;
  majRaccourcis(route);

  let restaure = false;
  if (focus) {
    const element = document.querySelector(focus);
    if (element) {
      element.focus({ preventScroll: true });
      restaure = true;
      if (typeof element.setSelectionRange === 'function' && typeof element.value === 'string') {
        element.setSelectionRange(element.value.length, element.value.length);
      }
    }
  }
  if (nouvelleVue) {
    const premiere = etat.derniereVue === null;
    etat.derniereVue = cle;
    if (!garderPosition) window.scrollTo(0, 0);
    // Nouvelle page : le focus passe au contenu, comme après un chargement (sauf à l'ouverture du site).
    if (!premiere && !restaure) document.getElementById('app').focus({ preventScroll: true });
  }
  majBarreCollante();
  majPanneauxCollants();
  majAllerDecision(route);
  if (route.vue === 'ajouter') majFormulaire();
}

// Hauteur de la barre collante du mode « un point à la fois » : le panneau de décision se cale dessous.
const observateurs = { barre: null, decision: null, panneaux: null };

function majBarreCollante() {
  observateurs.barre?.disconnect();
  const racine = document.documentElement;
  const barre = document.querySelector('.barre-mode--collante');
  if (!barre) {
    racine.style.setProperty('--hauteur-barre', '0px');
    return;
  }
  if (!('ResizeObserver' in window)) {
    racine.style.setProperty('--hauteur-barre', `${barre.offsetHeight}px`);
    return;
  }
  observateurs.barre = new ResizeObserver(([entree]) => {
    const hauteur = entree.borderBoxSize?.[0]?.blockSize ?? barre.offsetHeight;
    racine.style.setProperty('--hauteur-barre', `${Math.round(hauteur)}px`);
    mesurerPanneaux();
  });
  observateurs.barre.observe(barre);
}

// Panneau de décision : il suit la lecture seulement s'il tient en entier dans la fenêtre,
// sinon ses derniers boutons resteraient hors d'atteinte (écran de portable peu haut, long commentaire).
function majPanneauxCollants() {
  observateurs.panneaux?.disconnect();
  const panneaux = [...document.querySelectorAll('.fiche-decision, .point-decision')];
  if (!panneaux.length) return;
  if ('ResizeObserver' in window) {
    observateurs.panneaux = new ResizeObserver(() => requestAnimationFrame(mesurerPanneaux));
    panneaux.forEach((panneau) => observateurs.panneaux.observe(panneau));
  } else {
    mesurerPanneaux();
  }
}

function mesurerPanneaux() {
  const haut = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hauteur-barre')) || 0) + 24;
  for (const panneau of document.querySelectorAll('.fiche-decision, .point-decision')) {
    panneau.toggleAttribute('data-collant', panneau.offsetHeight + haut + 16 <= window.innerHeight);
  }
}

// Bouton « Décider » (téléphone et tablette) : visible sur une fiche et en mode « un point à la fois »,
// tant que le panneau de décision n'est pas à l'écran.
function cibleDecision(route) {
  if (route.vue === 'detail') return document.querySelector('.fiche-decision');
  if (route.vue === 'rediscuter' && etat.unParUn) return document.querySelector('.point-decision');
  return null;
}

function majAllerDecision(route) {
  observateurs.decision?.disconnect();
  const cible = cibleDecision(route);
  document.getElementById('aller-decision').hidden = !cible;
  document.body.classList.toggle('avec-decider', Boolean(cible));
  document.body.classList.remove('decision-en-vue');
  if (!cible || !('IntersectionObserver' in window)) return;
  observateurs.decision = new IntersectionObserver(([entree]) => {
    document.body.classList.toggle('decision-en-vue', entree.isIntersecting);
  });
  observateurs.decision.observe(cible);
}

function allerDecision() {
  const cible = cibleDecision(lireRoute());
  if (!cible) return;
  const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  cible.scrollIntoView({ block: 'start', behavior: doux ? 'smooth' : 'auto' });
  cible.querySelector('.decision-titre')?.focus({ preventScroll: true });
}

function majNav(vue) {
  document.querySelectorAll('.nav-lien').forEach((lien) => {
    if (lien.dataset.vue === vue) lien.setAttribute('aria-current', 'page');
    else lien.removeAttribute('aria-current');
  });
  const boutonReunion = document.querySelector('.bouton-reunion');
  if (vue === 'reunion') boutonReunion?.setAttribute('aria-current', 'page');
  else boutonReunion?.removeAttribute('aria-current');
  const compte = etat.chargement ? 0 : aRediscuter().length;
  const pastilleNav = document.getElementById('compte-rediscuter');
  pastilleNav.textContent = compte ? String(compte) : '';
  if (compte) pastilleNav.setAttribute('aria-label', `${compte} ${compte > 1 ? 'points restants' : 'point restant'}`);
  else pastilleNav.removeAttribute('aria-label');
  const archivees = etat.chargement ? 0 : propositionsArchivees().length;
  const compteArchives = document.getElementById('compte-archives');
  compteArchives.textContent = archivees ? String(archivees) : '';
  if (archivees) compteArchives.setAttribute('aria-label', `${archivees} ${archivees > 1 ? 'propositions archivées' : 'proposition archivée'}`);
  else compteArchives.removeAttribute('aria-label');
}

function majRaccourcis(route) {
  const visible = route.vue === 'rediscuter' && etat.unParUn && !etat.chargement && aRediscuter().length > 0;
  document.getElementById('raccourcis').hidden = !visible;
  document.body.classList.toggle('avec-raccourcis', visible);
}

function bandeauAccueil() {
  if (!etat.accueil) return '';
  return `
    <section class="accueil" id="accueil" aria-labelledby="accueil-titre">
      <p class="accueil-titre" id="accueil-titre" tabindex="-1">Bienvenue sur Liaison Maya</p>
      <p class="accueil-sous">Trois étapes pour traiter les propositions de textes.</p>
      <ol class="etapes">
        <li class="etape">
          <span class="etape-numero" aria-hidden="true">1</span>
          <span class="etape-titre">Lire</span>
          <span class="etape-texte">Ouvrez une proposition : le résumé en une phrase, ce qui change, puis l'avant / après.</span>
        </li>
        <li class="etape">
          <span class="etape-numero" aria-hidden="true">2</span>
          <span class="etape-titre">Décider</span>
          <span class="etape-texte">Validez ou refusez, avec un commentaire si besoin. Vous pourrez toujours changer d'avis.</span>
        </li>
        <li class="etape">
          <span class="etape-numero" aria-hidden="true">3</span>
          <span class="etape-titre">Rediscuter en appel</span>
          <span class="etape-texte">Un doute ? Choisissez « À rediscuter en appel » : le point vous attend dans la section dédiée pour l'appel.</span>
        </li>
      </ol>
      <div class="accueil-pied">
        <button type="button" class="btn btn--plein" data-action="fermer-accueil">Compris</button>
      </div>
      <button type="button" class="bouton-fermer" data-action="fermer-accueil" aria-label="Fermer l'aide">${ICONES.fermer}</button>
    </section>`;
}

function bandeaux() {
  let html = '';
  if (etat.erreurDecisions) {
    html += `<p class="bandeau bandeau--erreur" role="alert"><span class="bandeau-titre">${ICONES.alerte}${esc(etat.erreurDecisions)}</span></p>`;
  }
  if (etat.erreurs.length) {
    const n = etat.erreurs.length;
    const titre = etat.fatal
      ? "Le fichier des propositions n'a pas pu être lu"
      : (n > 1 ? `${n} problèmes dans le fichier des propositions` : 'Un problème dans le fichier des propositions');
    const note = etat.fatal
      ? 'Corrigez contenu/propositions.json, puis redéployez le site.'
      : 'Les propositions valides s\'affichent normalement. Corrigez contenu/propositions.json, puis redéployez le site.';
    html += `
      <section class="bandeau bandeau--erreur" role="alert">
        <p class="bandeau-titre">${ICONES.alerte}${titre}</p>
        <ul>${etat.erreurs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>
        <p class="bandeau-note">${note}</p>
      </section>`;
  }
  if (etat.remarques.length) {
    const n = etat.remarques.length;
    html += `
      <details class="bandeau bandeau--remarque">
        <summary>${n} ${n > 1 ? 'remarques' : 'remarque'} de format sur le fichier des propositions</summary>
        <ul>${etat.remarques.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      </details>`;
  }
  return html;
}

/* Récapitulatif */

function vueRecap() {
  const total = etat.propositions.length;
  const comptes = Object.fromEntries(ORDRE_STATUTS.map((s) => [s, 0]));
  for (const p of etat.propositions) comptes[statutDe(p.id)]++;
  const prioritaires = etat.propositions.filter((p) => p.urgent && statutDe(p.id) === 'attente');

  // Les compteurs portent sur tout le registre. Traitées et Refusées ouvrent les Archives, où ces propositions sont rangées.
  const compteur = (cle, libelle, nombre) => {
    const contenu = `
      <span class="compteur-libelle">${cle === 'tous' ? '' : ICONES[cle]}${libelle}</span>
      <span class="compteur-nombre">${nombre}</span>`;
    if (ARCHIVABLES.includes(cle)) {
      return `<a class="compteur st-${cle}" href="#/archives" data-action="voir-archives" data-filtre="${cle === 'traitee' ? 'traitees' : 'refusees'}" aria-label="${libelle} : ${nombre}, voir dans les Archives">${contenu}</a>`;
    }
    return `<button type="button" class="compteur ${cle === 'tous' ? 'compteur--tous' : `st-${cle}`}" data-action="filtre" data-statut="${cle}" aria-pressed="${etat.filtre === cle}">${contenu}</button>`;
  };

  return `
    <header class="page-tete page-tete--scinde">
      <div>
        <p class="surtitre">Salve ${salveCourante()} en cours</p>
        <h1>Récapitulatif</h1>
        <p class="chapo">Les propositions en attente, validées ou à rediscuter, groupées par texte. Les traitées et les refusées sont rangées dans les Archives.</p>
      </div>
      <a class="btn btn--plein btn--ajouter" href="#/ajouter">${ICONES.plus}<span>Ajouter une proposition</span></a>
    </header>
    <section class="priorite" aria-labelledby="titre-priorite">
      <div class="section-tete">
        <h2 id="titre-priorite">À traiter en priorité</h2>
        <span class="compte">${prioritaires.length}</span>
      </div>
      ${prioritaires.length
        ? `<ul class="liste">${prioritaires.map((p) => `<li>${ligne(p, true)}</li>`).join('')}</ul>`
        : '<p class="priorite-vide">Aucune proposition urgente en attente.</p>'}
    </section>
    <div class="compteurs" role="group" aria-label="Filtrer par statut">
      ${compteur('tous', 'Toutes', total)}
      ${ORDRE_STATUTS.map((s) => compteur(s, STATUTS[s].compteur, comptes[s])).join('')}
    </div>
    <div class="recherche" role="search">
      <label class="champ-label" for="recherche">Rechercher</label>
      <div class="recherche-champ">
        ${ICONES.recherche}
        <input type="search" id="recherche" name="recherche" class="champ" value="${esc(etat.recherche)}" placeholder="Titre, article ou texte, par ex. Code pénal…" autocomplete="off" spellcheck="false">
      </div>
      <p class="recherche-statut" id="recherche-statut" role="status">${statutRecherche()}</p>
    </div>
    <div id="recap-liste">${listeRecap()}</div>`;
}

function statutRecherche() {
  if (!etat.recherche.trim()) return '';
  const n = filtrer().length;
  return n ? `${n} ${n > 1 ? 'résultats' : 'résultat'}` : '';
}

function listeRecap() {
  if (!etat.propositions.length) {
    return vide("Aucune proposition pour l'instant.", 'Elles apparaîtront ici dès que le fichier contenu/propositions.json en contiendra.');
  }
  const visibles = filtrer();
  if (!visibles.length) {
    if (etat.recherche.trim()) {
      const precision = etat.filtre === 'tous' ? '' : ` parmi les propositions « ${STATUTS[etat.filtre].libelle} »`;
      return vide(`Aucun résultat pour « ${esc(etat.recherche.trim())} »${precision}.`, 'La recherche porte sur le titre, l\'article et le texte concerné.', '<button type="button" class="btn" data-action="effacer-recherche">Effacer la recherche</button>');
    }
    if (etat.filtre === 'tous') {
      return vide('Aucune proposition en cours.', 'Les propositions traitées et refusées sont rangées dans les Archives.', '<a class="btn" href="#/archives">Voir les Archives</a>');
    }
    return vide(`Aucune proposition « ${STATUTS[etat.filtre].libelle} » pour l'instant.`);
  }
  const groupes = (liste) => grouper(liste).map(([nom, items]) => `
    <section class="groupe" aria-labelledby="groupe-${slug(nom)}">
      <div class="section-tete">
        <h2 id="groupe-${slug(nom)}">${esc(nom)}</h2>
        <span class="compte">${items.length}</span>
      </div>
      <ul class="liste">${items.map((p) => `<li>${ligne(p, false)}</li>`).join('')}</ul>
    </section>`).join('');

  return groupes(visibles);
}

function majListeRecap() {
  const liste = document.getElementById('recap-liste');
  if (liste) liste.innerHTML = listeRecap();
  const statut = document.getElementById('recherche-statut');
  if (statut) statut.textContent = statutRecherche();
}

function ligne(p, avecTexte) {
  const sous = [avecTexte ? `<span>${esc(p.texte)}</span>` : '', p.article ? `<span class="mono">${esc(p.article)}</span>` : '']
    .filter(Boolean)
    .join('');
  const marques = `${estNouvelle(p.id) ? badgeNouveau() : ''}${p.urgent ? badgeUrgent() : ''}${p.manuelle ? badgeManuelle() : ''}`;
  return `
    <a class="ligne ligne--${statutDe(p.id)}" href="${lienFiche(p.id)}">
      <span class="ligne-corps">
        <span class="ligne-titre">${esc(p.titre)}</span>
        ${sous ? `<span class="ligne-sous">${sous}</span>` : ''}
      </span>
      <span class="ligne-marques">${marques}</span>
      ${pastille(statutDe(p.id))}
    </a>`;
}

/* Fiche d'une proposition */

function vueDetail(id) {
  const p = trouver(id);
  if (!p) {
    return `${lienRetour()}
      <header class="page-tete"><h1>Proposition introuvable</h1></header>
      ${vide("Cette proposition n'existe pas ou a été retirée du registre.", '', `<a class="btn" href="${esc(etat.derniereListe)}">Revenir à la liste</a>`)}`;
  }
  marquerVue(p.id);
  return `
    <article class="fiche fiche--${statutDe(p.id)}">
      ${lienRetour()}
      <div class="fiche-grille">
        <header class="fiche-tete">
          <div class="meta">
            ${metaTexte(p)}
            ${p.urgent ? badgeUrgent() : ''}
            ${p.manuelle ? badgeManuelle() : ''}
            ${pastille(statutDe(p.id))}
          </div>
          <h1 class="fiche-titre">${esc(p.titre)}</h1>
          ${gestionManuelle(p)}
        </header>
        <div class="fiche-contenu">${blocsProposition(p, 2)}</div>
        <div class="fiche-decision">${blocDecision(p)}</div>
        ${blocHistorique(p)}
      </div>
    </article>`;
}

// Proposition ajoutée à la main : modifiable et supprimable tant qu'aucune décision n'a été prise.
function gestionManuelle(p) {
  if (!p.manuelle) return '';
  if (decisionDe(p.id)) {
    return '<p class="gestion gestion--figee">Une décision a été prise : le texte de cette proposition ne peut plus être modifié.</p>';
  }
  if (etat.erreurManuelles) return '';
  const bloque = Boolean(etat.enCours);
  return `
    <div class="gestion">
      <a class="btn btn--petit" href="#/ajouter/${encodeURIComponent(p.id)}">${ICONES.plume}<span>Modifier</span></a>
      <button type="button" class="btn btn--petit btn--danger" data-action="supprimer-manuelle" data-id="${esc(p.id)}"${bloque ? ' disabled' : ''}>${ICONES.refusee}<span>Supprimer</span></button>
    </div>`;
}

function lienRetour() {
  const libelles = { '#/rediscuter': 'À rediscuter', '#/valides': 'Textes validés', '#/archives': 'Archives', '#/ajouter': 'Ajouter', '#/reunion': 'Réunion' };
  const libelle = libelles[etat.derniereListe] ?? 'Récapitulatif';
  return `<a class="retour" href="${esc(etat.derniereListe)}"><span aria-hidden="true">←</span> ${libelle}</a>`;
}

function metaTexte(p) {
  return `<span class="meta-texte">${esc(p.texte)}</span>${p.article ? `<span class="article">${esc(p.article)}</span>` : ''}`;
}

// Ordre fixe : En une phrase, Ce qui change, Pourquoi, Effet en jeu, Avant / Après.
// Dans l'aperçu du formulaire, un champ encore vide est remplacé par une indication grisée.
function blocsProposition(p, niveau) {
  const h = `h${niveau}`;
  const bloc = (titre, contenu) => `
    <section class="bloc">
      <${h} class="bloc-titre">${titre}</${h}>
      <div class="bloc-contenu">${contenu}</div>
    </section>`;
  const effets = p.effets.length
    ? bloc('Effet en jeu', `<dl class="effets">${p.effets.map(([, libelle, texte]) => `<div class="effet"><dt>${libelle}</dt><dd>${esc(texte)}</dd></div>`).join('')}</dl>`)
    : '';
  // Proposition importée en lot (vue Réunion) : une rubrique qu'elle n'a pas n'est pas affichée.
  const absente = (rempli) => Boolean(p.importee) && !rempli;
  return `
    <div class="blocs">
      ${absente(p.resume) ? '' : bloc('En une phrase', `<p class="resume">${p.resume ? esc(p.resume) : aRemplir('Le changement, en une phrase.')}</p>`)}
      ${absente(p.changements.length) ? '' : bloc('Ce qui change', p.changements.length
        ? `<ul class="changements">${p.changements.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
        : `<p>${aRemplir('Les points concrets qui changent.')}</p>`)}
      ${absente(p.pourquoi) ? '' : bloc('Pourquoi', `<p class="prose">${p.pourquoi ? esc(p.pourquoi) : aRemplir('La justification, en quelques lignes.')}</p>`)}
      ${effets}
      ${blocAvantApres(p, niveau)}
    </div>`;
}

function blocAvantApres(p, niveau) {
  const h = `h${niveau}`;
  const hc = `h${niveau + 1}`;
  const colonne = (type, titre, contenu) => `
    <div class="colonne">
      <${hc} class="colonne-titre colonne-titre--${type}">${titre}</${hc}>
      ${contenu}
    </div>`;
  const article = p.article ? `<span class="article">${esc(p.article)}</span>` : '';
  let corps;
  let legende = '<p class="legende" aria-hidden="true"><del>Supprimé</del><ins>Ajouté</ins></p>';

  if (p.avant && p.apres) {
    const { avant, apres } = diffHtml(p.avant, p.apres);
    corps = `<div class="comparaison">${colonne('avant', 'Texte actuel', `<div class="corps">${avant}</div>`)}${colonne('apres', 'Texte proposé', `<div class="corps">${apres}</div>`)}</div>`;
  } else if (p.avant) {
    const { avant } = diffHtml(p.avant, '');
    const abroge = p.article ? "L'article est abrogé." : 'Le texte est abrogé.';
    corps = `<div class="comparaison">${colonne('avant', 'Texte actuel', `<div class="corps">${avant}</div>`)}${colonne('apres', 'Texte proposé', `<p class="abroge">${abroge}</p>`)}</div>`;
  } else if (p.importee) {
    // Importée en lot : le texte collé est présenté tel quel, sans présumer d'un ajout ou d'une modification.
    legende = '';
    const texte = p.apres ? corpsHtml(p.apres) : aRemplir("Aucun texte n'accompagne cette proposition.");
    corps = `<div class="comparaison comparaison--seule">${colonne('apres', 'Texte de la proposition', `<div class="corps">${texte}</div>`)}</div>`;
  } else {
    legende = '';
    const texte = p.apres ? corpsHtml(p.apres) : aRemplir('Le texte proposé s\'affichera ici.');
    corps = `<div class="comparaison comparaison--seule">${colonne('apres', 'Texte ajouté (aucun texte actuel)', `<div class="corps">${texte}</div>`)}</div>`;
  }

  return `
    <section class="bloc bloc--large">
      <div class="bloc-tete">
        <div class="bloc-tete-gauche"><${h} class="bloc-titre">${p.importee && !p.avant ? 'Texte importé' : 'Avant / Après'}</${h}>${article}</div>
        ${legende}
      </div>
      ${corps}
    </section>`;
}

function blocDecision(p) {
  const decision = decisionDe(p.id);
  const statut = statutDe(p.id);
  const situation = decision
    ? `${pastille(statut)}<span>depuis le ${dateHeure(decision.date)}</span>`
    : `${pastille('attente')}<span>Aucune décision pour le moment</span>`;
  const commentaire = decision?.commentaire
    ? `<p class="decision-commentaire st-${statut}">${esc(decision.commentaire)}</p>`
    : '';

  return `
    <section class="decision" aria-labelledby="titre-decision">
      <h2 class="decision-titre" id="titre-decision" tabindex="-1">Votre décision</h2>
      <p class="decision-etat">${situation}</p>
      ${commentaire}
      ${champCommentaire(p.id)}
      ${statut === 'traitee'
        ? `<p class="decision-traitee">Appliquée et intégrée au texte du serveur. ${lienRemettre(p.id)}</p>`
        : `<div class="boutons">
            ${['validee', 'refusee', 'rediscuter'].map((s) => boutonDecision(p.id, s, statut === s)).join('')}
            ${statut === 'validee' ? boutonDecision(p.id, 'traitee', false) : ''}
          </div>`}
    </section>`;
}

function lienRemettre(id) {
  const bloque = Boolean(etat.erreurDecisions || etat.enCours);
  return `<button type="button" class="lien-action" data-action="decider" data-id="${esc(id)}" data-statut="validee"${bloque ? ' disabled' : ''}>Remettre en validée</button>`;
}

function champCommentaire(id) {
  return `
    <label class="champ-label" for="commentaire-${id}">Commentaire (facultatif)</label>
    <textarea class="champ" id="commentaire-${id}" name="commentaire" autocomplete="off" data-brouillon="${esc(id)}" rows="3" maxlength="2000" placeholder="Précisions, réserves, points à revoir…">${esc(etat.brouillons[id] ?? '')}</textarea>`;
}

function boutonDecision(id, statut, actif) {
  const bloque = Boolean(etat.erreurDecisions || etat.enCours);
  const aide = `aide-${statut}-${id}`;
  return `
    <span class="choix">
      <button type="button" class="btn-decision st-${statut}" data-action="decider" data-id="${esc(id)}" data-statut="${statut}" aria-pressed="${actif}" aria-describedby="${aide}"${bloque ? ' disabled' : ''}>${ICONES[statut]}<span>${DECISIONS[statut].libelle}</span></button>
      <span class="infobulle" role="tooltip" id="${aide}">${DECISIONS[statut].aide}</span>
    </span>`;
}

// Historique dans l'ordre chronologique : la première ligne est l'événement le plus ancien.
function blocHistorique(p) {
  const evenements = [];
  if (p.manuelle) {
    evenements.push({ type: 'ajout', date: p.ajouteeLe });
    if (p.modifieeLe) evenements.push({ type: 'modification', date: p.modifieeLe });
  }
  for (const entree of decisionDe(p.id)?.historique ?? []) evenements.push({ type: 'decision', ...entree });
  if (!evenements.length) return '';
  evenements.sort((a, b) => horodatage(a.date) - horodatage(b.date));

  const entrees = evenements.map((evenement) => {
    const temps = `<time datetime="${esc(evenement.date)}">${dateHeure(evenement.date)}</time>`;
    if (evenement.type !== 'decision') {
      const libelle = evenement.type === 'ajout' ? 'Ajoutée à la main' : 'Modifiée';
      return `
        <li class="histo-manuel">
          <div class="histo-ligne"><span class="histo-libelle">${libelle} le ${temps}</span></div>
        </li>`;
    }
    const statut = STATUTS[evenement.statut] ? evenement.statut : 'attente';
    return `
      <li class="st-${statut}">
        <div class="histo-ligne">
          ${temps}
          ${pastille(statut)}
        </div>
        ${evenement.commentaire ? `<p class="histo-commentaire">${esc(evenement.commentaire)}</p>` : ''}
      </li>`;
  }).join('');
  return `
    <section class="historique">
      <h2 class="bloc-titre">Historique</h2>
      <ol class="histo">${entrees}</ol>
    </section>`;
}

/* À rediscuter */

function vueRediscuter() {
  const points = aRediscuter();
  points.forEach((p) => etat.seance.add(p.id));
  const seance = [...etat.seance].filter((id) => trouver(id));
  const traites = seance.filter((id) => statutDe(id) !== 'rediscuter').length;
  const total = points.length;

  const tete = `
    <header class="page-tete page-tete--scinde">
      <div>
        <p class="surtitre">Séance d'appel</p>
        <h1>À rediscuter</h1>
        <p class="chapo">Les points renvoyés en appel, dans l'ordre où ils ont été renvoyés. Un point tranché quitte la liste.</p>
      </div>
      <p class="restants" aria-live="polite">
        <span class="restants-nombre">${total}</span>
        <span class="restants-libelle">${total > 1 ? 'points restants' : 'point restant'}</span>
      </p>
    </header>`;

  if (!total) {
    const bilan = traites
      ? `Vous avez tranché ${traites} ${traites > 1 ? 'points' : 'point'} pendant cette séance.`
      : 'Les propositions renvoyées en appel apparaîtront ici.';
    return tete + vide("Rien à rediscuter pour l'instant.", bilan, '<a class="btn" href="#/">Voir le récapitulatif</a>');
  }

  etat.indexPoint = Math.min(Math.max(etat.indexPoint, 0), total - 1);

  let outils = '';
  if (etat.unParUn) {
    const ratio = seance.length ? traites / seance.length : 0;
    outils = `
      <div class="progression">
        <p class="progression-texte"><strong>${traites} / ${seance.length}</strong> traités</p>
        <div class="progression-barre" role="progressbar" aria-label="Points traités" aria-valuemin="0" aria-valuemax="${seance.length}" aria-valuenow="${traites}">
          <span style="transform: scaleX(${ratio.toFixed(3)})"></span>
        </div>
      </div>
      <div class="pager">
        <button type="button" class="btn" data-action="precedent"${etat.indexPoint === 0 ? ' disabled' : ''}><span aria-hidden="true">←</span><span class="pager-libelle">Précédent</span></button>
        <span class="pager-pos">${etat.indexPoint + 1} sur ${total}</span>
        <button type="button" class="btn btn--plein" data-action="suivant"${etat.indexPoint >= total - 1 ? ' disabled' : ''}><span class="pager-libelle">Suivant</span><span aria-hidden="true">→</span></button>
      </div>`;
  }

  const barre = `
    <div class="barre-mode${etat.unParUn ? ' barre-mode--collante' : ''}">
      <div class="segment" role="group" aria-label="Affichage">
        <button type="button" data-action="mode" data-mode="liste" aria-pressed="${!etat.unParUn}">Tous les points</button>
        <button type="button" data-action="mode" data-mode="unparun" aria-pressed="${etat.unParUn}">Un point à la fois</button>
      </div>
      ${outils}
    </div>`;

  const affiches = etat.unParUn
    ? [[points[etat.indexPoint], etat.indexPoint]]
    : points.map((p, i) => [p, i]);

  return tete + barre + affiches.map(([p, i]) => cartePoint(p, i)).join('');
}

function cartePoint(p, index) {
  const decision = decisionDe(p.id);
  const nouvelle = estNouvelle(p.id);
  marquerVue(p.id);
  const commentaire = decision?.commentaire
    ? `<div class="commentaire-fondatrice">
        <p class="commentaire-fondatrice-titre">${ICONES.rediscuter}Commentaire de la fondatrice</p>
        <p class="commentaire-fondatrice-texte">${esc(decision.commentaire)}</p>
      </div>`
    : `<div class="commentaire-fondatrice commentaire-fondatrice--vide">
        <p class="commentaire-fondatrice-titre">${ICONES.rediscuter}Commentaire de la fondatrice</p>
        <p class="commentaire-fondatrice-texte">Aucun commentaire n'accompagne ce renvoi.</p>
      </div>`;

  return `
    <article class="point" data-point="${esc(p.id)}" aria-labelledby="point-${p.id}">
      <div class="point-grille">
        <header class="point-tete">
          <span class="point-num" aria-hidden="true">${index + 1}</span>
          <div>
            <div class="meta">
              ${metaTexte(p)}
              ${nouvelle ? badgeNouveau() : ''}
              ${p.urgent ? badgeUrgent() : ''}
              ${p.manuelle ? badgeManuelle() : ''}
            </div>
            <h2 class="point-titre" id="point-${p.id}"><a href="${lienFiche(p.id)}">${esc(p.titre)}</a></h2>
            <p class="point-date">Renvoyée le ${dateHeure(decision.renvoyeLe ?? decision.date)}</p>
          </div>
        </header>
        <div class="point-contenu">
          ${commentaire}
          ${blocsProposition(p, 3)}
        </div>
        <div class="point-decision">
          <h3 class="decision-titre" tabindex="-1">Votre décision</h3>
          ${champCommentaire(p.id)}
          <div class="boutons">
            ${boutonDecision(p.id, 'validee', false)}
            ${boutonDecision(p.id, 'refusee', false)}
          </div>
        </div>
      </div>
    </article>`;
}

/* Textes validés */

function vueValides() {
  const parDate = (a, b) => horodatage(dateValidation(a.id)) - horodatage(dateValidation(b.id)) || a.numero - b.numero;
  const aAppliquer = etat.propositions.filter((p) => statutDe(p.id) === 'validee').sort(parDate);

  const tete = `
    <header class="page-tete">
      <p class="surtitre">À appliquer sur le serveur</p>
      <h1>Textes validés</h1>
      <p class="chapo">Les textes validés à appliquer sur le serveur, classés par texte puis par date de validation, prêts à coller sur Discord. Une fois marqués comme traités, ils rejoignent les Archives.</p>
    </header>`;

  if (!aAppliquer.length) {
    return tete + vide("Aucun texte à appliquer pour l'instant.", 'Les propositions que vous validez apparaîtront ici.');
  }

  const groupes = grouper(aAppliquer).map(([nom, items]) => `
    <section class="groupe sous-groupe" aria-labelledby="a-appliquer-${slug(nom)}">
      <h3 class="sous-groupe-titre" id="a-appliquer-${slug(nom)}">${esc(nom)} <span class="compte">${items.length}</span></h3>
      ${items.map(carteValide).join('')}
    </section>`).join('');

  return `${tete}
    <section class="bloc-valides" aria-labelledby="titre-a-appliquer">
      <div class="section-tete">
        <h2 id="titre-a-appliquer">À appliquer</h2>
        <span class="compte">${aAppliquer.length}</span>
      </div>
      ${groupes}
    </section>`;
}

function carteValide(p) {
  const decision = decisionDe(p.id);
  const longueur = [...texteDiscord(p)].length;
  const article = p.article ? `<strong class="corps-article">${esc(p.article)}</strong>\n` : '';
  const texte = p.apres
    ? corpsHtml(p.apres)
    : `<span class="abroge">${texteAbsent(p)}</span>`;
  const alerte = longueur > LIMITE_DISCORD
    ? `<p class="alerte-discord">Ce texte fait ${longueur.toLocaleString('fr-FR')} caractères une fois mis en forme. Discord limite un message à 2 000 caractères (4 000 avec Nitro) : il faudra le publier en plusieurs messages.</p>`
    : '';

  return `
    <article class="valide valide--validee">
      <div class="valide-tete">
        <div>
          <div class="meta">
            ${metaTexte(p)}
            ${pastille('validee')}
            ${p.manuelle ? badgeManuelle() : ''}
            <span>Validée le ${dateLongue(decision.date)}</span>
          </div>
          <h4 class="valide-titre"><a href="${lienFiche(p.id)}" class="lien-discret">${esc(p.titre)}</a></h4>
        </div>
        <div class="valide-actions">
          <button type="button" class="btn btn-copier" data-action="copier" data-id="${esc(p.id)}"><span class="btn-copier-repos">Copier le texte</span><span class="btn-copier-fait" aria-hidden="true">Texte copié</span></button>
          ${boutonDecision(p.id, 'traitee', false)}
        </div>
      </div>
      <div class="corps">${article}${texte}</div>
      ${alerte}
    </article>`;
}

/* Archives */

const FILTRES_ARCHIVES = {
  toutes: { libelle: 'Toutes', garde: () => true },
  traitees: { libelle: 'Traitées', garde: (statut) => statut === 'traitee' },
  refusees: { libelle: 'Refusées', garde: (statut) => statut === 'refusee' },
};

function vueArchives() {
  const archivees = propositionsArchivees();
  const tete = `
    <header class="page-tete">
      <p class="surtitre">Traitées et refusées</p>
      <h1>Archives</h1>
      <p class="chapo">Les propositions traitées et refusées, groupées par salve, de la plus récente à la plus ancienne. Une traitée remise en validée retourne dans « Textes validés » ; une refusée peut encore être validée ou renvoyée en appel.</p>
    </header>`;

  if (!archivees.length) {
    return tete + vide("Aucune proposition archivée pour l'instant.", 'Les propositions traitées ou refusées seront rangées ici.');
  }

  const filtre = FILTRES_ARCHIVES[etat.filtreArchives] ? etat.filtreArchives : 'toutes';
  const compte = (cle) => archivees.filter((p) => FILTRES_ARCHIVES[cle].garde(statutDe(p.id))).length;
  const segment = `
    <div class="segment segment--archives" role="group" aria-label="Filtrer les archives">
      ${Object.entries(FILTRES_ARCHIVES).map(([cle, { libelle }]) => `<button type="button" data-action="filtre-archives" data-filtre="${cle}" aria-pressed="${filtre === cle}">${libelle} <span class="segment-compte">${compte(cle)}</span></button>`).join('')}
    </div>`;

  const visibles = archivees.filter((p) => FILTRES_ARCHIVES[filtre].garde(statutDe(p.id)));
  if (!visibles.length) {
    return tete + segment + vide(`Aucune proposition ${filtre === 'traitees' ? 'traitée' : 'refusée'} dans les archives.`);
  }

  const salves = [...new Set(visibles.map((p) => p.salve))].sort((a, b) => b - a);
  return tete + segment + salves.map((n) => {
    const items = visibles.filter((p) => p.salve === n);
    return `
      <section class="bloc-archives" aria-labelledby="salve-${n}">
        <div class="section-tete">
          <h2 id="salve-${n}">Salve ${n}</h2>
          <span class="compte">${items.length}</span>
        </div>
        ${items.map(carteArchive).join('')}
      </section>`;
  }).join('');
}

function carteArchive(p) {
  const decision = decisionDe(p.id);
  const statut = statutDe(p.id);
  const commentaire = decision.commentaire
    ? `<p class="decision-commentaire st-${statut}">${esc(decision.commentaire)}</p>`
    : '';
  // Une traitée se remet en validée par le lien, comme sur sa fiche ; une refusée garde ses boutons de décision.
  const actions = statut === 'traitee'
    ? `<p class="decision-traitee">Appliquée et intégrée au texte du serveur. ${lienRemettre(p.id)}</p>`
    : `<div class="boutons boutons--compacts">${['validee', 'refusee', 'rediscuter'].map((s) => boutonDecision(p.id, s, statut === s)).join('')}</div>`;

  return `
    <article class="archive archive--${statut}">
      <div class="meta">
        ${pastille(statut)}
        ${metaTexte(p)}
        ${p.manuelle ? badgeManuelle() : ''}
        <span>${STATUTS[statut].libelle} le ${dateLongue(decision.date)}</span>
      </div>
      <h3 class="archive-titre"><a href="${lienFiche(p.id)}" class="lien-discret">${esc(p.titre)}</a></h3>
      ${p.resume ? `<p class="archive-resume">${esc(p.resume)}</p>` : ''}
      ${commentaire}
      ${actions}
    </article>`;
}

// Sans texte proposé : une abrogation si un texte actuel existe ; sinon (proposition importée en lot,
// sans texte), il n'y a simplement rien à publier.
function texteAbsent(p) {
  if (!p.avant) return "Aucun texte n'accompagne cette proposition.";
  return p.article ? "L'article est abrogé." : 'Le texte est abrogé.';
}

// Rendu Discord : titre en gras, texte concerné, en-têtes d'articles en gras, mise en forme conservée.
function texteDiscord(p) {
  const decision = decisionDe(p.id);
  const lignes = [`**${echapperDiscord(p.titre)}**`, p.texte, ''];
  if (p.article) lignes.push(`**${echapperDiscord(p.article)}**`);
  if (p.apres) lignes.push(formaterDiscord(p.apres));
  else if (p.avant) lignes.push(texteAbsent(p));
  if (decision?.date) lignes.push('', `-# Texte validé le ${dateLongue(dateValidation(p.id))}`);
  return lignes.join('\n');
}

// Neutralise la syntaxe Markdown de Discord pour que le texte s'affiche tel quel.
function echapperDiscord(texte) {
  return texte
    .split('\n')
    .map((ligneTexte) => ligneTexte
      .replace(/[\\*_~`|]/g, '\\$&')
      .replace(/@(everyone|here)/g, '@​$1')
      .replace(/^(\s*)(#{1,3}\s|-#\s|>|[-+]\s|\d+[.)]\s)/, '$1\\$2'))
    .join('\n');
}

function formaterDiscord(texte) {
  return echapperDiscord(texte)
    .split('\n')
    .map((ligneTexte) => {
      const m = ligneTexte.match(RE_ARTICLE);
      return m ? `${m[1]}**${m[2]}**${m[3]}` : ligneTexte;
    })
    .join('\n');
}

async function copierTexte(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.setAttribute('readonly', '');
    zone.style.position = 'fixed';
    zone.style.opacity = '0';
    document.body.appendChild(zone);
    zone.select();
    let reussi = false;
    try { reussi = document.execCommand('copy'); } catch { reussi = false; }
    zone.remove();
    return reussi;
  }
}

async function copier(id, bouton) {
  const p = trouver(id);
  if (!p) return;
  const reussi = await copierTexte(texteDiscord(p));
  if (!reussi) {
    afficherToast('La copie a échoué. Sélectionnez le texte et copiez-le manuellement.', { erreur: true });
    return;
  }
  bouton.classList.add('est-copie');
  clearTimeout(bouton.minuteur);
  bouton.minuteur = setTimeout(() => bouton.classList.remove('est-copie'), 2000);
  afficherToast('Texte copié, prêt à coller sur Discord.');
}

/* Réunion : vote du staff en partage d'écran. Une carte par proposition, OUI à gauche, NON à droite. */

const VOTES = {
  validee: { cle: 'oui', libelle: 'OUI', aria: 'Oui, valider', signe: '✅' },
  refusee: { cle: 'non', libelle: 'NON', aria: 'Non, refuser', signe: '❌' },
};

// Liste affichée : la salve en cours, ou tout le registre ; jamais les propositions traitées.
function propositionsReunion() {
  const salve = salveCourante();
  return etat.propositions.filter((p) => statutDe(p.id) !== 'traitee' && (etat.reunion.portee === 'toutes' || p.salve === salve));
}

function bilanReunion(liste) {
  const oui = liste.filter((p) => statutDe(p.id) === 'validee').length;
  const non = liste.filter((p) => statutDe(p.id) === 'refusee').length;
  return { oui, non, restantes: liste.length - oui - non };
}

function vueReunion() {
  const liste = propositionsReunion();
  const { oui, non, restantes } = bilanReunion(liste);
  const salve = salveCourante();
  const { portee } = etat.reunion;
  const imp = etat.reunion.import;
  const chiffre = (cle, nombre, libelle) => `<span class="bilan bilan--${cle}"><span class="bilan-nombre">${nombre}</span><span class="bilan-libelle">${libelle}</span></span>`;

  const tete = `
    <header class="page-tete page-tete--scinde reunion-tete">
      <div>
        <p class="surtitre">Vote du staff · Salve ${salve} en cours</p>
        <h1>Réunion</h1>
      </div>
      <div class="reunion-actions">
        ${salveOuverteVide() || salveRegistre() >= SALVE_MAX ? '' : `<button type="button" class="btn" data-action="nouvelle-salve"${imp.envoi ? ' disabled' : ''}>Nouvelle salve</button>`}
        <button type="button" class="btn" data-action="ouvrir-import" aria-expanded="${imp.ouvert}"${imp.envoi ? ' disabled' : ''}>${ICONES.plus}<span>Importer</span></button>
        <button type="button" class="btn" data-action="fermer-reunion">${ICONES.fermer}<span>Fermer</span></button>
      </div>
    </header>`;

  const barre = `
    <div class="reunion-barre">
      <div class="segment" role="group" aria-label="Propositions affichées">
        <button type="button" data-action="portee-reunion" data-mode="salve" aria-pressed="${portee === 'salve'}">Salve ${salve} en cours</button>
        <button type="button" data-action="portee-reunion" data-mode="toutes" aria-pressed="${portee === 'toutes'}">Toutes les non traitées</button>
      </div>
      <p class="reunion-bilan" aria-label="${oui} oui, ${non} non, ${restantes} ${restantes > 1 ? 'restantes' : 'restante'}">
        ${chiffre('oui', oui, 'oui')}${chiffre('non', non, 'non')}${chiffre('restantes', restantes, restantes > 1 ? 'restantes' : 'restante')}
      </p>
    </div>`;

  if (!liste.length && portee === 'salve' && salveOuverteVide()) {
    const actions = `
      <div class="reunion-vide-actions">
        ${imp.ouvert ? '' : `<button type="button" class="btn btn--plein" data-action="ouvrir-import">${ICONES.plus}<span>Importer des propositions</span></button>`}
        <a class="btn" href="#/ajouter">Ajouter une proposition</a>
        <button type="button" class="btn" data-action="fermer-salve"${imp.envoi ? ' disabled' : ''}>Revenir à la salve ${salve - 1}</button>
      </div>`;
    return `<div class="reunion">${tete}${panneauImport()}${barre}${vide(`La salve ${salve} est ouverte et vide.`, 'Importez ou ajoutez vos propositions : elles y seront rangées. Les propositions des salves précédentes restent sous « Toutes les non traitées ».', actions)}</div>`;
  }

  if (!liste.length) {
    const titre = portee === 'salve' ? `Aucune proposition à voter dans la salve ${salve}.` : 'Aucune proposition à voter.';
    const texte = portee === 'salve'
      ? 'Passez à « Toutes les non traitées », ou importez les propositions de la réunion.'
      : 'Importez les propositions de la réunion pour commencer.';
    return `<div class="reunion">${tete}${panneauImport()}${barre}${vide(titre, texte)}</div>`;
  }

  const groupes = grouper(liste).map(([nom, items]) => `
    <section class="groupe reunion-groupe" aria-labelledby="reunion-${slug(nom)}">
      <div class="section-tete">
        <h2 id="reunion-${slug(nom)}">${esc(nom)}</h2>
        <span class="compte">${items.length}</span>
      </div>
      <ul class="votes">${items.map((p) => `<li>${carteVote(p)}</li>`).join('')}</ul>
    </section>`).join('');

  const texte = texteReunion(liste);
  const longueur = [...texte].length;
  const alerte = longueur > LIMITE_DISCORD
    ? `<p class="alerte-discord">Ce résultat fait ${longueur.toLocaleString('fr-FR')} caractères. Discord limite un message à 2 000 caractères : il faudra le couper en deux messages.</p>`
    : '';
  const pied = `
    <footer class="reunion-pied">
      <button type="button" class="btn btn--plein btn-copier" data-action="copier-reunion"><span class="btn-copier-repos">Copier le résultat pour Discord</span><span class="btn-copier-fait" aria-hidden="true">Résultat copié</span></button>
      ${alerte}
      <details class="reunion-apercu">
        <summary>Voir le texte qui sera copié</summary>
        <pre class="reunion-texte">${esc(texte)}</pre>
      </details>
    </footer>`;

  return `<div class="reunion">${tete}${panneauImport()}${barre}${groupes}${pied}</div>`;
}

function carteVote(p) {
  const statut = statutDe(p.id);
  const bouton = (cible) => `<button type="button" class="vote-bouton vote-bouton--${VOTES[cible].cle}" data-action="voter" data-id="${esc(p.id)}" data-statut="${cible}" aria-pressed="${statut === cible}" aria-label="${VOTES[cible].aria} : ${esc(p.titre)}"${etat.erreurDecisions ? ' disabled' : ''}>${VOTES[cible].libelle}</button>`;
  return `
    <article class="vote${VOTES[statut] ? ` vote--${VOTES[statut].cle}` : ''}">
      ${bouton('validee')}
      <div class="vote-corps">
        <h3 class="vote-titre"><a class="lien-discret" href="${lienFiche(p.id)}">${esc(p.titre)}</a></h3>
        ${p.article ? `<p class="vote-article mono">${esc(p.article)}</p>` : ''}
        ${p.resume ? `<p class="vote-resume">${esc(p.resume)}</p>` : ''}
        <p class="vote-statut">${pastille(statut)}</p>
      </div>
      ${bouton('refusee')}
    </article>`;
}

// OUI valide, NON refuse : le même envoi à /api/decisions que partout ailleurs sur le site.
// Un second clic sur le bouton coché annule la décision (même annulation que le bouton « Annuler » du site) :
// la proposition reprend le statut qu'elle avait avant. Passer de OUI à NON pendant la réunion annule
// d'abord le premier vote, pour que l'annulation suivante ramène bien au statut d'avant la réunion.
async function voter(id, statut) {
  if (etat.enCours || etat.erreurDecisions || !VOTES[statut]) return;
  const p = trouver(id);
  if (!p) return;
  const actuelle = decisionDe(id);
  const coche = statutDe(id) === statut;
  const mienne = Boolean(actuelle) && etat.reunion.votes.get(id) === actuelle.date;
  etat.enCours = id;

  try {
    if (coche || mienne) {
      const { decision } = await envoyer({ id, annuler: actuelle.date });
      if (decision) etat.decisions[id] = decision;
      else delete etat.decisions[id];
      etat.reunion.votes.delete(id);
    }
    if (!coche && statutDe(id) !== statut) {
      const decision = await envoyer({ id, statut, commentaire: '', ...(p.manuelle ? { version: p.version } : {}) });
      etat.decisions[id] = decision;
      etat.reunion.votes.set(id, decision.date);
    }
    const message = coche
      ? `vote annulé, statut « ${STATUTS[statutDe(id)].libelle} »`
      : DECISIONS[statut].message;
    afficherToast(`« ${tronquer(p.titre)} » : ${message}.`, { ton: coche ? '' : statut });
  } catch (err) {
    await rechargerDecisions();
    if (p.manuelle) await rechargerManuelles();
    // Une décision de départ du registre (reprise de l'ancien site) n'est pas enregistrée : elle ne s'annule pas.
    const deDepart = coche && err.status === 409 && decisionDe(id)?.date === actuelle?.date;
    afficherToast(deDepart
      ? `« ${tronquer(p.titre)} » : cette décision de départ ne s'annule pas. Votez l'inverse, ou changez-la depuis la fiche.`
      : `Le vote n'a pas été enregistré : ${err.message}.`, { erreur: true });
  } finally {
    etat.enCours = null;
    rendre({ garderPosition: true });
  }
}

async function rechargerDecisions() {
  try {
    const decisions = await chargerJson('/api/decisions');
    if (decisions && typeof decisions === 'object') etat.decisions = decisions;
  } catch {
    /* les décisions affichées restent celles du dernier chargement */
  }
}

// Résultat à coller sur Discord : une ligne par proposition de la liste affichée, groupée par texte.
function texteReunion(liste) {
  const { oui, non, restantes } = bilanReunion(liste);
  const lignes = ['**Résultat du vote staff**'];
  for (const [nom, items] of grouper(liste)) {
    lignes.push(`__${echapperDiscord(nom)}__`);
    for (const p of items) lignes.push(`${VOTES[statutDe(p.id)]?.signe ?? '⬜'} ${echapperDiscord(p.titre)}`);
  }
  lignes.push(`Total : ${oui} oui, ${non} non, ${restantes} ${restantes > 1 ? 'restantes' : 'restante'}`);
  return lignes.join('\n');
}

async function copierReunion(bouton) {
  const reussi = await copierTexte(texteReunion(propositionsReunion()));
  if (!reussi) {
    afficherToast('La copie a échoué. Ouvrez « Voir le texte qui sera copié » et copiez-le manuellement.', { erreur: true });
    return;
  }
  bouton.classList.add('est-copie');
  clearTimeout(bouton.minuteur);
  bouton.minuteur = setTimeout(() => bouton.classList.remove('est-copie'), 2000);
  afficherToast('Résultat copié, prêt à coller sur Discord.');
}

/* Réunion : import en lot (texte collé, lu par lireImport de registre.js) */

const EXEMPLE_IMPORT = `# Règlement illégal
## Titre de la proposition
Article : 12
Texte de la proposition, sur une ou plusieurs lignes.

## Autre proposition
Texte.

# Code pénal
## Titre
Texte.`;

function panneauImport() {
  const imp = etat.reunion.import;
  if (!imp.ouvert) return '';
  if (etat.erreurManuelles) {
    return `
      <section class="import" aria-labelledby="titre-import">
        <h2 class="bloc-titre" id="titre-import">Importer des propositions</h2>
        <p class="bandeau bandeau--erreur" role="alert"><span class="bandeau-titre">${ICONES.alerte}${esc(etat.erreurManuelles)}</span></p>
      </section>`;
  }
  const { html, pret } = retourImport();
  return `
    <section class="import" aria-labelledby="titre-import">
      <h2 class="bloc-titre" id="titre-import">Importer des propositions</h2>
      <p class="import-aide">Une ligne « # » par texte concerné, une ligne « ## » par proposition, puis « Article : 12 » (facultatif) et le texte. Les propositions sont créées « En attente » dans la salve ${salveCourante()}.</p>
      <details class="import-format">
        <summary>Voir le format</summary>
        <pre>${esc(EXEMPLE_IMPORT)}</pre>
      </details>
      <label class="champ-label" for="import-source">Texte à importer</label>
      <textarea class="champ champ--texte import-zone" id="import-source" name="import" rows="14" autocomplete="off" spellcheck="false" aria-describedby="import-retour"${imp.envoi ? ' readonly' : ''}>${esc(imp.source)}</textarea>
      <div class="import-retour" id="import-retour" aria-live="polite">${html}</div>
      <div class="import-actions">
        <button type="button" class="btn btn--plein" id="import-ajouter" data-action="importer"${pret ? '' : ' disabled'}>${imp.envoi ? 'Ajout en cours…' : 'Ajouter'}</button>
        <button type="button" class="btn" data-action="fermer-import"${imp.envoi ? ' disabled' : ''}>Fermer l'import</button>
      </div>
    </section>`;
}

// Ce que le panneau dit du texte collé : « X propositions détectées », puis ce qui bloque l'ajout.
function retourImport() {
  const imp = etat.reunion.import;
  const { propositions, problemes, remarques } = lireImport(imp.source, { salve: salveCourante() });
  const n = propositions.length;
  const parTexte = new Map();
  for (const p of propositions) parTexte.set(p.texte, (parTexte.get(p.texte) ?? 0) + 1);
  const detail = [...parTexte].map(([texte, nombre]) => `${esc(texte)} : ${nombre}`).join(' · ');
  const liste = (classe, titre, items) => (items.length
    ? `<div class="${classe}"><p>${titre}</p><ul>${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul></div>`
    : '');
  const html = `
    <p class="import-compte">${n} ${n > 1 ? 'propositions détectées' : 'proposition détectée'}</p>
    ${detail ? `<p class="import-detail">${detail}</p>` : ''}
    ${liste('import-problemes', "À corriger avant d'ajouter :", problemes)}
    ${liste('import-remarques', n > 0 && !problemes.length ? 'Remarques de format (elles ne bloquent pas l\'ajout) :' : 'Remarques de format :', remarques)}`;
  return { html, propositions, pret: n > 0 && !problemes.length && !imp.envoi };
}

// Saisie dans la zone : seul le retour du panneau est redessiné, la zone garde le curseur.
function majImport() {
  const retour = document.getElementById('import-retour');
  if (!retour) return;
  const { html, pret } = retourImport();
  retour.innerHTML = html;
  const bouton = document.getElementById('import-ajouter');
  if (bouton) bouton.disabled = !pret;
}

// « Ajouter » : chaque proposition part par le même envoi que le formulaire « Ajouter une proposition »
// (/api/propositions, action « ajouter »), l'une après l'autre pour garder l'ordre du texte collé.
async function importerPropositions() {
  const imp = etat.reunion.import;
  if (imp.envoi || etat.erreurManuelles) return;
  const { propositions, pret } = retourImport();
  if (!pret) return;
  imp.envoi = true;
  rendre({ garderPosition: true });

  let ajoutees = 0;
  let echec = null;
  for (const proposition of propositions) {
    try {
      const { entree } = await envoyerManuelle({ action: 'ajouter', proposition, importee: true });
      etat.manuelles.set(entree.proposition.id, entree);
      ajoutees += 1;
    } catch (err) {
      echec = err;
      break;
    }
  }
  if (echec?.status === 409) await rechargerManuelles();
  assembler();
  imp.envoi = false;

  const compte = `${ajoutees} ${ajoutees > 1 ? 'propositions ajoutées' : 'proposition ajoutée'}`;
  if (echec) {
    // Les propositions déjà ajoutées quittent la zone : relancer « Ajouter » ne crée pas de doublon.
    const restantes = propositions.slice(ajoutees);
    imp.source = ecrireImport(restantes);
    const detail = echec.erreurs?.length ? ` (${echec.erreurs.map((e) => e.message).join(' ')})` : '';
    afficherToast(`${compte}, puis l'import s'est arrêté à « ${tronquer(restantes[0].titre, 40)} » : ${echec.message}${detail}. Le reste est gardé dans la zone.`, { erreur: true });
  } else {
    imp.source = '';
    imp.ouvert = false;
    afficherToast(`${compte}, en attente dans la salve ${salveCourante()}.`);
  }
  rendre({ garderPosition: true });
}

/* Ajouter une proposition à la main */

const minuteurs = { brouillon: null, formulaire: null };

function champsVides() {
  return {
    titre: '', texte: '', article: '', salve: '', urgent: false, resume: '', changements: [''],
    pourquoi: '', effets: Object.fromEntries(EFFETS.map(([cle]) => [cle, ''])), avant: '', apres: '',
  };
}

function champsNeufs() {
  const champs = champsVides();
  champs.salve = String(salveCourante());
  return champs;
}

// Champs du formulaire d'après une proposition enregistrée (forme du fichier).
function champsDepuis(proposition) {
  const champs = champsVides();
  for (const cle of ['titre', 'texte', 'article', 'resume', 'pourquoi', 'avant', 'apres']) champs[cle] = proposition[cle] ?? '';
  champs.salve = proposition.salve ? String(proposition.salve) : '';
  champs.urgent = proposition.urgent === true;
  if (Array.isArray(proposition.changements) && proposition.changements.length) champs.changements = [...proposition.changements];
  for (const [cle] of EFFETS) champs.effets[cle] = proposition.effets?.[cle] ?? '';
  return champs;
}

// Brouillon relu depuis le navigateur : seules les valeurs du bon type sont reprises.
function nettoyerChamps(brut) {
  const champs = champsVides();
  if (!brut || typeof brut !== 'object') return champs;
  for (const cle of ['titre', 'texte', 'article', 'salve', 'resume', 'pourquoi', 'avant', 'apres']) {
    if (typeof brut[cle] === 'string') champs[cle] = brut[cle];
  }
  champs.urgent = brut.urgent === true;
  if (Array.isArray(brut.changements)) {
    const points = brut.changements.filter((point) => typeof point === 'string').slice(0, CHANGEMENTS_MAX);
    if (points.length) champs.changements = points;
  }
  for (const [cle] of EFFETS) if (typeof brut.effets?.[cle] === 'string') champs.effets[cle] = brut.effets[cle];
  return champs;
}

const estRempli = (valeur) => typeof valeur === 'string' && valeur.trim() !== '';

function estVide(champs) {
  return !champs.urgent
    && !['titre', 'texte', 'article', 'resume', 'pourquoi', 'avant', 'apres'].some((cle) => estRempli(champs[cle]))
    && !champs.changements.some(estRempli)
    && !EFFETS.some(([cle]) => estRempli(champs.effets[cle]));
}

// Ce que le formulaire envoie : la proposition au format du fichier, champs vides omis.
// Les textes actuel et proposé partent tels quels (espaces et alinéas compris).
function versProposition(champs) {
  const brut = {};
  if (estRempli(champs.titre)) brut.titre = champs.titre;
  const salve = champs.salve.trim();
  brut.salve = !salve ? salveCourante() : (/^\d+$/.test(salve) ? Number(salve) : salve);
  if (estRempli(champs.texte)) brut.texte = champs.texte;
  if (estRempli(champs.article)) brut.article = champs.article;
  if (champs.urgent) brut.urgent = true;
  if (estRempli(champs.resume)) brut.resume = champs.resume;
  const points = champs.changements.filter(estRempli);
  if (points.length) brut.changements = points;
  if (estRempli(champs.pourquoi)) brut.pourquoi = champs.pourquoi;
  const effets = Object.fromEntries(EFFETS.map(([cle]) => [cle, champs.effets[cle]]).filter(([, valeur]) => estRempli(valeur)));
  if (Object.keys(effets).length) brut.effets = effets;
  if (estRempli(champs.avant)) brut.avant = champs.avant;
  if (estRempli(champs.apres)) brut.apres = champs.apres;
  return brut;
}

// Brouillon gardé dans le navigateur (une clé pour l'ajout, une par proposition modifiée).
const cleBrouillon = (cible) => `${CLES.brouillon}:${cible}`;

function lireBrouillon(cible) {
  try {
    const valeur = JSON.parse(localStorage.getItem(cleBrouillon(cible)) ?? 'null');
    if (!valeur || typeof valeur !== 'object') return null;
    return { version: typeof valeur.version === 'string' ? valeur.version : null, champs: nettoyerChamps(valeur.champs) };
  } catch {
    return null;
  }
}

function sauverBrouillon() {
  clearTimeout(minuteurs.brouillon);
  const ajout = etat.ajout;
  if (!ajout) return;
  minuteurs.brouillon = setTimeout(() => ecrireBrouillon(ajout), 250);
}

function ecrireBrouillon(ajout) {
  minuteurs.brouillon = null;
  if (ajout.cible === 'nouveau' && estVide(ajout.champs)) effacerBrouillon(ajout.cible);
  else ecrire(cleBrouillon(ajout.cible), JSON.stringify({ version: ajout.version, champs: ajout.champs }));
}

// L'onglet se ferme : le brouillon en attente est écrit tout de suite.
function surFermeture() {
  if (minuteurs.brouillon && etat.ajout) {
    clearTimeout(minuteurs.brouillon);
    ecrireBrouillon(etat.ajout);
  }
}

// Un commentaire de décision saisi mais pas encore envoyé : le navigateur demande confirmation avant de quitter.
function surDepart(e) {
  if (!Object.values(etat.brouillons).some((texte) => texte.trim())) return;
  e.preventDefault();
  e.returnValue = '';
}

function effacerBrouillon(cible) {
  clearTimeout(minuteurs.brouillon);
  try {
    localStorage.removeItem(cleBrouillon(cible));
  } catch {
    /* stockage indisponible : rien à effacer */
  }
}

function preparerFormulaire(id) {
  const cible = id ?? 'nouveau';
  if (etat.ajout?.cible === cible) return etat.ajout;
  const entree = id ? etat.manuelles.get(id) : null;
  const version = entree ? (entree.modifieeLe ?? entree.ajouteeLe) : null;
  const brouillon = lireBrouillon(cible);
  const reprise = id ? brouillon?.version === version : brouillon && !estVide(brouillon.champs);
  let champs;
  if (reprise) champs = brouillon.champs;
  else champs = id ? champsDepuis(entree?.proposition ?? {}) : champsNeufs();
  // Proposition importée en lot : elle se modifie avec ses règles allégées (titre et texte concerné obligatoires).
  const importee = entree?.importee === true;
  etat.ajout = { cible, version, champs, importee, soumis: false, touches: new Set(), resume: null, erreursServeur: [], envoi: false, repris: Boolean(reprise) };
  return etat.ajout;
}

function vueAjouter(id) {
  const modification = Boolean(id);
  const p = modification ? trouver(id) : null;
  const tete = `
    <header class="page-tete">
      <p class="surtitre">${modification ? `Proposition ${esc(id)}` : 'Nouvelle proposition'}</p>
      <h1>${modification ? 'Modifier la proposition' : 'Ajouter une proposition'}</h1>
      <p class="chapo">${modification
        ? "Le texte reste modifiable tant qu'aucune décision n'a été prise."
        : "La proposition rejoint le registre comme les autres : récapitulatif, décisions, textes validés et archives. Elle reste modifiable tant qu'aucune décision n'a été prise."}</p>
    </header>`;

  if (etat.erreurManuelles) {
    return `${tete}<p class="bandeau bandeau--erreur" role="alert"><span class="bandeau-titre">${ICONES.alerte}${esc(etat.erreurManuelles)}</span></p>${listeManuelles()}`;
  }
  if (modification && (!p || !p.manuelle)) {
    return tete + vide('Cette proposition ne peut pas être modifiée ici.', 'Seules les propositions ajoutées à la main se modifient depuis le site.', '<a class="btn" href="#/ajouter">Revenir à l\'onglet Ajouter</a>');
  }
  if (modification && decisionDe(id)) {
    return tete + vide('Une décision a été prise sur cette proposition.', 'Son texte ne peut plus être modifié.', `<a class="btn" href="${lienFiche(id)}">Voir la proposition</a>`);
  }

  const ajout = preparerFormulaire(id);
  return `${tete}
    ${ajout.repris ? '<p class="bandeau bandeau--info" role="status">Brouillon retrouvé : la saisie reprend où elle s\'était arrêtée.</p>' : ''}
    ${formulaireAjout(ajout)}
    <section class="apercu" aria-labelledby="titre-apercu">
      <div class="section-tete">
        <h2 id="titre-apercu">Aperçu</h2>
        <span class="compte">tel que la fiche s'affichera</span>
      </div>
      <div id="apercu-contenu" class="apercu-contenu"></div>
    </section>
    ${modification ? '' : listeManuelles()}`;
}

function formulaireAjout(ajout) {
  const c = ajout.champs;
  const modification = ajout.cible !== 'nouveau';
  const complet = !ajout.importee;
  const message = (cle) => `<p class="champ-message" id="message-${slugChamp(cle)}" data-message="${cle}"></p>`;
  const decrit = (cle, aide) => `aria-describedby="${aide ? `aide-${slugChamp(cle)} ` : ''}message-${slugChamp(cle)}"`;
  const etiquette = (cle, libelle, requis) => `<label class="champ-label" for="ajout-${slugChamp(cle)}">${libelle}${requis ? ' <span class="requis" aria-hidden="true">*</span>' : ''}</label>`;
  const aide = (cle, texte) => (texte ? `<p class="champ-aide" id="aide-${slugChamp(cle)}">${texte}</p>` : '');

  const ligne = (cle, libelle, { requis = false, texteAide = '', type = 'text', attributs = '' } = {}) => `
    <div class="champ-groupe">
      ${etiquette(cle, libelle, requis)}
      ${aide(cle, texteAide)}
      <input class="champ" type="${type}" id="ajout-${slugChamp(cle)}" name="${cle}" autocomplete="off" data-champ="${cle}" value="${esc(valeurChamp(c, cle))}" ${decrit(cle, texteAide)}${requis ? ' aria-required="true"' : ''} ${attributs}>
      ${message(cle)}
    </div>`;

  const zone = (cle, libelle, { requis = false, texteAide = '', lignes = 4, mono = false } = {}) => `
    <div class="champ-groupe">
      ${etiquette(cle, libelle, requis)}
      ${aide(cle, texteAide)}
      <textarea class="champ${mono ? ' champ--texte' : ''}" id="ajout-${slugChamp(cle)}" name="${cle}" autocomplete="off" data-champ="${cle}" rows="${lignes}" ${decrit(cle, texteAide)}${requis ? ' aria-required="true"' : ''}${mono ? ' spellcheck="false"' : ''}>${esc(valeurChamp(c, cle))}</textarea>
      ${message(cle)}
    </div>`;

  const options = [
    `<option value=""${c.texte ? '' : ' selected'}>Choisir le texte…</option>`,
    ...TEXTES.map((t) => `<option value="${esc(t)}"${c.texte === t ? ' selected' : ''}>${esc(t)}</option>`),
  ].join('');

  const points = c.changements.map((point, i) => `
    <div class="point-saisie">
      <span class="point-saisie-num" aria-hidden="true">${i + 1}</span>
      <input class="champ" type="text" id="ajout-changements-${i}" name="changements.${i}" autocomplete="off" data-champ="changements.${i}" value="${esc(point)}" aria-label="Point ${i + 1}" aria-describedby="message-changements">
      ${c.changements.length > 1 ? `<button type="button" class="btn btn--petit btn--icone" data-action="retirer-point" data-index="${i}" aria-label="Retirer le point ${i + 1}">${ICONES.fermer}</button>` : ''}
    </div>`).join('');

  const bloque = ajout.envoi;
  return `
    <form class="formulaire" id="form-ajout" novalidate>
      <p class="formulaire-note">Les champs marqués d'un astérisque <span class="requis" aria-hidden="true">*</span> sont obligatoires. La saisie est gardée en brouillon sur cet appareil.${complet ? '' : ' Proposition importée en lot : seuls le titre et le texte concerné sont obligatoires.'}</p>
      <div class="resume-erreurs" id="resume-erreurs" tabindex="-1" role="group" aria-labelledby="resume-erreurs-titre" hidden>
        <p class="resume-erreurs-titre" id="resume-erreurs-titre"></p>
        <ul></ul>
      </div>
      <p class="champ-message" data-message="general"></p>

      <fieldset class="formulaire-groupe">
        <legend>Identification</legend>
        ${ligne('titre', 'Titre court', { requis: true })}
        <div class="champ-ligne">
          <div class="champ-groupe">
            ${etiquette('texte', 'Texte concerné', true)}
            <span class="selection"><select class="champ" id="ajout-texte" name="texte" data-champ="texte" ${decrit('texte')} aria-required="true">${options}</select></span>
            ${message('texte')}
          </div>
          ${ligne('article', 'Article', { texteAide: 'Sous la forme « Article 12 : ». Facultatif pour un décret.', attributs: 'autocomplete="off" spellcheck="false"' })}
        </div>
        <div class="champ-ligne champ-ligne--etroite">
          ${ligne('salve', 'Salve', { type: 'text', texteAide: `Salve en cours : ${salveCourante()}. Pour ouvrir une nouvelle salve, saisissez ${Math.min(salveRegistre() + 1, SALVE_MAX)}.`, attributs: 'inputmode="numeric" autocomplete="off"' })}
          <div class="champ-groupe champ-groupe--case">
            <label class="case">
              <input type="checkbox" id="ajout-urgent" name="urgent" data-champ="urgent"${c.urgent ? ' checked' : ''} aria-describedby="message-urgent">
              <span>Urgente : à traiter en priorité</span>
            </label>
            ${message('urgent')}
          </div>
        </div>
      </fieldset>

      <fieldset class="formulaire-groupe">
        <legend>La proposition</legend>
        ${zone('resume', 'En une phrase', { requis: complet, lignes: 2 })}
        <div class="champ-groupe" role="group" aria-labelledby="libelle-changements">
          <p class="champ-label" id="libelle-changements">Ce qui change${complet ? ' <span class="requis" aria-hidden="true">*</span>' : ''}</p>
          <p class="champ-aide">De 1 à ${CHANGEMENTS_MAX} points concrets.</p>
          <div class="points-saisie">${points}</div>
          ${c.changements.length < CHANGEMENTS_MAX ? `<button type="button" class="btn btn--petit" data-action="ajouter-point">${ICONES.plus}<span>Ajouter un point</span></button>` : ''}
          ${message('changements')}
        </div>
        ${zone('pourquoi', 'Pourquoi', { requis: complet, lignes: 5 })}
      </fieldset>

      <fieldset class="formulaire-groupe">
        <legend>Effet en jeu <span class="legende-note">facultatif</span></legend>
        ${EFFETS.map(([cle, libelle]) => zone(`effets.${cle}`, libelle, { lignes: 2 })).join('')}
        ${message('effets')}
      </fieldset>

      <fieldset class="formulaire-groupe">
        <legend>Texte actuel et texte proposé</legend>
        ${zone('avant', 'Texte actuel', { texteAide: 'Laissez vide pour un ajout pur. Les retours à la ligne et les espaces sont conservés tels quels.', lignes: 6, mono: true })}
        ${zone('apres', 'Texte proposé', { texteAide: 'Laissez vide pour une abrogation (avec le texte actuel rempli).', lignes: 6, mono: true })}
      </fieldset>

      <div class="formulaire-actions">
        <button type="submit" class="btn btn--plein" id="ajout-envoyer"${bloque ? ' disabled' : ''}>${bloque ? 'Enregistrement…' : (modification ? 'Enregistrer les modifications' : 'Ajouter la proposition')}</button>
        ${modification
          ? `<button type="button" class="btn" data-action="abandonner-modification">Abandonner les modifications</button>`
          : '<button type="button" class="btn" data-action="vider-formulaire">Vider le formulaire</button>'}
      </div>
    </form>`;
}

function slugChamp(cle) {
  return cle.replace(/\./g, '-');
}

function valeurChamp(champs, cle) {
  if (cle.startsWith('effets.')) return champs.effets[cle.slice(7)] ?? '';
  return champs[cle] ?? '';
}

// Contrôle en direct : mêmes règles que le serveur (assets/registre.js).
function majFormulaire() {
  const ajout = etat.ajout;
  const form = document.getElementById('form-ajout');
  if (!ajout || !form) return null;
  // Après un nouveau rendu du formulaire (ajout d'un point…), le récapitulatif du dernier envoi revient.
  if (ajout.resume?.length && !form.querySelector('#resume-erreurs li')) etablirResume(form, ajout.resume);
  const resultat = validerProposition(versProposition(ajout.champs), { manuelle: true, importee: ajout.importee });
  afficherMessages(form, resultat);
  const apercu = document.getElementById('apercu-contenu');
  if (apercu) apercu.innerHTML = apercuFiche(resultat.apercu && ajout.importee ? { ...resultat.apercu, importee: true } : resultat.apercu);
  return resultat;
}

function planifierMajFormulaire() {
  clearTimeout(minuteurs.formulaire);
  minuteurs.formulaire = setTimeout(majFormulaire, 150);
}

// Libellés des champs dans le récapitulatif des erreurs.
const LIBELLES_CHAMPS = {
  titre: 'Titre court',
  texte: 'Texte concerné',
  article: 'Article',
  salve: 'Salve',
  urgent: 'Urgente',
  resume: 'En une phrase',
  changements: 'Ce qui change',
  pourquoi: 'Pourquoi',
  effets: 'Effet en jeu',
  ...Object.fromEntries(EFFETS.map(([cle, libelle]) => [`effets.${cle}`, `Effet en jeu, ${libelle}`])),
  avant: 'Texte actuel',
  apres: 'Texte proposé',
};

// « changements.2 » relève du champ « changements ».
const racineChamp = (cle) => (cle.startsWith('changements.') ? 'changements' : cle);

// Messages sous chaque champ. Une erreur s'affiche une fois le champ quitté, ou après un premier envoi.
// Tout passe par textContent : le texte saisi n'est jamais interprété comme du HTML.
function afficherMessages(form, { erreurs, remarques }) {
  const ajout = etat.ajout;
  const messages = new Map();
  const ajouter = (champ, texte, erreur) => {
    const cle = champ && form.querySelector(`[data-message="${CSS.escape(champ)}"]`) ? champ : 'general';
    if (cle === 'general' && erreur) return; // erreur sans champ : elle figure dans le récapitulatif
    const message = messages.get(cle) ?? { textes: [], erreur: false };
    if (!message.textes.includes(texte)) message.textes.push(texte);
    message.erreur ||= erreur;
    messages.set(cle, message);
  };
  const visible = (e) => ajout.soumis || ajout.touches.has(e.champ);
  for (const e of erreurs.filter(visible)) ajouter(e.champ, e.aide, true);
  for (const e of ajout.erreursServeur) ajouter(e.champ, e.message, true);
  for (const r of remarques) ajouter(r.champ, r.aide, false);

  form.querySelectorAll('[data-message]').forEach((element) => {
    const message = messages.get(element.dataset.message);
    element.textContent = message ? message.textes.join(' ') : '';
    element.classList.toggle('champ-message--erreur', Boolean(message?.erreur));
  });
  const enErreur = [...messages].filter(([, m]) => m.erreur).map(([cle]) => cle);
  form.querySelectorAll('[data-champ]').forEach((champ) => {
    const cle = champ.dataset.champ;
    const touche = enErreur.some((e) => cle === e || cle.startsWith(`${e}.`) || (e === 'changements' && cle === 'changements.0'));
    if (touche) champ.setAttribute('aria-invalid', 'true');
    else champ.removeAttribute('aria-invalid');
  });

  // Récapitulatif : une ligne corrigée depuis l'envoi est barrée, sans décaler la page.
  const restantes = new Set([...erreurs, ...ajout.erreursServeur].map((e) => e.champ));
  form.querySelectorAll('#resume-erreurs li[data-erreur-champ]').forEach((li) => {
    li.classList.toggle('resume-erreurs-corrige', !restantes.has(li.dataset.erreurChamp));
  });
}

// Champ à atteindre depuis le récapitulatif : le premier élément de saisie concerné.
function cibleChamp(form, champ) {
  if (!champ) return null;
  return [...form.querySelectorAll('[data-champ]')].find((el) => el.dataset.champ === champ || el.dataset.champ.startsWith(`${champ}.`)) ?? null;
}

// Établi à chaque envoi refusé : un lien par point à corriger, dans l'ordre du formulaire.
function etablirResume(form, erreurs) {
  if (etat.ajout) etat.ajout.resume = erreurs;
  const resume = form.querySelector('#resume-erreurs');
  if (!resume) return;
  const champs = [...form.querySelectorAll('[data-champ]')];
  const rang = (champ) => {
    const cible = cibleChamp(form, champ);
    return cible ? champs.indexOf(cible) : -1;
  };
  const vues = new Set();
  const liste = erreurs
    .filter(({ champ, texte }) => {
      const cle = `${champ}\n${texte}`;
      if (vues.has(cle)) return false;
      vues.add(cle);
      return true;
    })
    .sort((a, b) => rang(a.champ) - rang(b.champ));

  resume.querySelector('ul').replaceChildren(...liste.map(({ champ, texte }) => {
    const li = document.createElement('li');
    const cible = cibleChamp(form, champ);
    if (cible) {
      li.dataset.erreurChamp = champ;
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.dataset.action = 'aller-champ';
      bouton.dataset.cible = cible.id;
      bouton.textContent = `${LIBELLES_CHAMPS[champ] ?? champ}\u00A0: ${texte}`;
      li.append(bouton);
    } else {
      li.textContent = texte;
    }
    return li;
  }));
  const n = liste.length;
  resume.querySelector('.resume-erreurs-titre').textContent = n > 1 ? `${n} points à corriger avant l'envoi` : 'Un point à corriger avant l\'envoi';
  resume.hidden = n === 0;
}

function allerChamp(id) {
  const champ = id && document.getElementById(id);
  if (!champ) return;
  const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  champ.scrollIntoView({ block: 'center', behavior: doux ? 'smooth' : 'auto' });
  champ.focus({ preventScroll: true });
}

function aRemplir(texte) {
  return `<span class="a-remplir">${texte}</span>`;
}

// Aperçu en direct : la fiche telle qu'elle s'affichera, avec les mêmes fonctions de rendu.
function apercuFiche(p) {
  if (!p) return vide('Aperçu indisponible.');
  const texte = p.texte ? `<span class="meta-texte">${esc(p.texte)}</span>` : `<span class="meta-texte">${aRemplir('Texte concerné')}</span>`;
  return `
    <article class="fiche fiche--apercu">
      <header class="fiche-tete">
        <div class="meta">
          ${texte}${p.article ? `<span class="article">${esc(p.article)}</span>` : ''}
          ${p.urgent ? badgeUrgent() : ''}
          ${badgeManuelle()}
          ${pastille('attente')}
        </div>
        <h3 class="fiche-titre">${p.titre ? esc(p.titre) : aRemplir('Titre de la proposition')}</h3>
      </header>
      ${blocsProposition(p, 4)}
    </article>`;
}

function listeManuelles() {
  const entrees = [...etat.manuelles.values()];
  const aExporter = entrees.filter((entree) => !estIntegree(entree.proposition.id)).length;
  const lignes = entrees.map((entree) => {
    const id = entree.proposition.id;
    const p = trouver(id);
    let actions;
    if (estIntegree(id)) actions = '<span class="note">Intégrée au fichier</span>';
    else if (p && estModifiable(p)) {
      actions = `
        <a class="btn btn--petit" href="#/ajouter/${encodeURIComponent(id)}">${ICONES.plume}<span>Modifier</span></a>
        <button type="button" class="btn btn--petit btn--danger" data-action="supprimer-manuelle" data-id="${esc(id)}"${etat.enCours ? ' disabled' : ''}>${ICONES.refusee}<span>Supprimer</span></button>`;
    } else actions = '<span class="note">Décision prise : texte figé</span>';
    return `
      <li class="manuelle">
        <span class="manuelle-id" translate="no">${esc(id)}</span>
        <a class="manuelle-titre lien-discret" href="${lienFiche(id)}">${esc(entree.proposition.titre)}</a>
        ${pastille(statutDe(id))}
        <span class="manuelle-actions">${actions}</span>
      </li>`;
  }).join('');

  return `
    <section class="manuelles" aria-labelledby="titre-manuelles">
      <div class="section-tete">
        <h2 id="titre-manuelles">Propositions ajoutées à la main</h2>
        <span class="compte">${entrees.length}</span>
      </div>
      <div class="manuelles-export">
        <p>« Exporter en JSON » copie les propositions ajoutées à la main au format de contenu/propositions.json, avec leur identifiant : une fois collées dans le fichier, elles gardent leurs décisions.</p>
        <button type="button" class="btn" data-action="exporter-manuelles"${aExporter && !etat.erreurManuelles ? '' : ' disabled'}>Exporter en JSON</button>
      </div>
      ${entrees.length ? `<ul class="liste manuelles-liste">${lignes}</ul>` : '<p class="priorite-vide">Aucune proposition ajoutée à la main pour l\'instant.</p>'}
    </section>`;
}

async function envoyerManuelle(corps) {
  const reponse = await fetch('/api/propositions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corps),
  });
  const donnees = await reponse.json().catch(() => null);
  if (!reponse.ok || !donnees) {
    const err = new Error(donnees?.erreur ?? `erreur ${reponse.status}`);
    err.status = reponse.status;
    err.erreurs = Array.isArray(donnees?.erreurs) ? donnees.erreurs : null;
    throw err;
  }
  return donnees;
}

async function envoyerAjout() {
  const ajout = etat.ajout;
  const form = document.getElementById('form-ajout');
  if (!ajout || !form || ajout.envoi) return;
  ajout.soumis = true;
  ajout.erreursServeur = [];
  const resultat = majFormulaire();
  if (resultat?.erreurs.length) {
    etablirResume(form, resultat.erreurs.map((e) => ({ champ: e.champ, texte: e.aide })));
    focaliserErreur(form);
    return;
  }
  etablirResume(form, []);

  ajout.envoi = true;
  majBoutonEnvoi(ajout);
  const proposition = versProposition(ajout.champs);
  const modification = ajout.cible !== 'nouveau';
  try {
    const { entree } = await envoyerManuelle(modification
      ? { action: 'modifier', id: ajout.cible, version: ajout.version, proposition }
      : { action: 'ajouter', proposition });
    const id = entree.proposition.id;
    etat.manuelles.set(id, entree);
    assembler();
    effacerBrouillon(ajout.cible);
    etat.ajout = null;
    afficherToast(`« ${tronquer(entree.proposition.titre)} » : ${modification ? 'modifications enregistrées' : 'proposition ajoutée'}.`);
    location.hash = lienFiche(id);
  } catch (err) {
    ajout.envoi = false;
    majBoutonEnvoi(ajout);
    if (err.erreurs) {
      ajout.erreursServeur = err.erreurs;
      majFormulaire();
      etablirResume(form, err.erreurs.map((e) => ({ champ: e.champ, texte: e.message })));
      focaliserErreur(form);
    } else {
      afficherToast(`La proposition n'a pas été enregistrée : ${err.message}.`, { erreur: true });
      if (err.status === 409) {
        await rechargerManuelles();
        rendre({ garderPosition: true });
      }
    }
  }
}

function majBoutonEnvoi(ajout) {
  const bouton = document.getElementById('ajout-envoyer');
  if (!bouton) return;
  bouton.disabled = ajout.envoi;
  bouton.textContent = ajout.envoi ? 'Enregistrement…' : (ajout.cible !== 'nouveau' ? 'Enregistrer les modifications' : 'Ajouter la proposition');
}

// Après un envoi refusé : le récapitulatif reste en tête du formulaire, le focus va au premier champ en erreur
// (son message lui est rattaché par aria-describedby).
function focaliserErreur(form) {
  const champ = form.querySelector('[data-champ][aria-invalid="true"]');
  const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (champ) {
    champ.scrollIntoView({ block: 'center', behavior: doux ? 'smooth' : 'auto' });
    champ.focus({ preventScroll: true });
    return;
  }
  const resume = form.querySelector('#resume-erreurs');
  if (!resume || resume.hidden) return;
  resume.scrollIntoView({ block: 'start', behavior: doux ? 'smooth' : 'auto' });
  resume.focus({ preventScroll: true });
}

async function supprimerManuelle(id) {
  const p = trouver(id);
  if (!p || !estModifiable(p) || etat.enCours) return;
  etat.enCours = id;
  try {
    const { supprimeeLe } = await envoyerManuelle({ action: 'supprimer', id, version: p.version });
    etat.manuelles.delete(id);
    assembler();
    effacerBrouillon(id);
    if (etat.ajout?.cible === id) etat.ajout = null;
    if (lireRoute().id === id) location.hash = '#/ajouter';
    afficherToast(`« ${tronquer(p.titre)} » : proposition supprimée.`, { annuler: () => restaurerManuelle(id, supprimeeLe) });
  } catch (err) {
    afficherToast(`La proposition n'a pas été supprimée : ${err.message}.`, { erreur: true });
    await rechargerManuelles();
  } finally {
    etat.enCours = null;
    rendre({ garderPosition: true });
  }
}

async function restaurerManuelle(id, supprimeeLe) {
  if (etat.enCours) return;
  etat.enCours = id;
  try {
    const { entree } = await envoyerManuelle({ action: 'restaurer', id, supprimeeLe });
    etat.manuelles.set(id, entree);
    assembler();
    afficherToast('Suppression annulée.');
  } catch (err) {
    afficherToast(`L'annulation a échoué : ${err.message}.`, { erreur: true });
  } finally {
    etat.enCours = null;
    rendre({ garderPosition: true });
  }
}

// Copie les propositions ajoutées à la main, pas encore intégrées au fichier, au format exact de contenu/propositions.json.
async function exporterManuelles() {
  const liste = [];
  for (const entree of etat.manuelles.values()) {
    if (estIntegree(entree.proposition.id)) continue;
    const { proposition } = validerProposition(entree.proposition, { manuelle: true, importee: entree.importee === true });
    if (proposition) liste.push(formeCanonique(proposition));
  }
  if (!liste.length) {
    afficherToast('Aucune proposition à exporter.');
    return;
  }
  const reussi = await copierTexte(JSON.stringify(liste, null, 2));
  if (!reussi) {
    afficherToast("La copie a échoué : votre navigateur bloque l'accès au presse-papiers.", { erreur: true });
    return;
  }
  const n = liste.length;
  afficherToast(`${n} ${n > 1 ? 'propositions copiées' : 'proposition copiée'} au format de contenu/propositions.json.`);
}

function majChamp(champ) {
  const ajout = etat.ajout;
  const cle = champ.dataset.champ;
  const valeur = champ.type === 'checkbox' ? champ.checked : champ.value;
  if (cle.startsWith('changements.')) ajout.champs.changements[Number(cle.slice(12))] = valeur;
  else if (cle.startsWith('effets.')) ajout.champs.effets[cle.slice(7)] = valeur;
  else ajout.champs[cle] = valeur;
  ajout.erreursServeur = [];
  sauverBrouillon();
  planifierMajFormulaire();
}

/* Décisions */

async function envoyer(donnees) {
  const reponse = await fetch('/api/decisions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(donnees),
  });
  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok || !corps) {
    const err = new Error(corps?.erreur ?? `erreur ${reponse.status}`);
    err.status = reponse.status;
    throw err;
  }
  return corps;
}

async function decider(id, statut) {
  if (etat.enCours || etat.erreurDecisions) return;
  const p = trouver(id);
  if (!p) return;
  const vue = lireRoute().vue;
  const commentaire = (etat.brouillons[id] ?? '').trim();
  etat.enCours = id;
  document.querySelectorAll('[data-action="decider"]').forEach((b) => { b.disabled = true; });

  try {
    const avant = statutDe(id);
    const decision = await envoyer({ id, statut, commentaire, ...(p.manuelle ? { version: p.version } : {}) });
    if (vue === 'rediscuter' && statut !== 'rediscuter') await faireSortir(id);
    etat.decisions[id] = decision;
    delete etat.brouillons[id];
    const message = statut === 'validee' && avant === 'traitee' ? 'proposition remise en validée' : DECISIONS[statut].message;
    afficherToast(`« ${tronquer(p.titre)} » : ${message}.`, {
      annuler: () => annulerDecision(id, decision.date, commentaire),
      ton: statut,
    });
  } catch (err) {
    afficherToast(`La décision n'a pas été enregistrée : ${err.message}.`, { erreur: true });
    if (p.manuelle) await rechargerManuelles();
  } finally {
    etat.enCours = null;
    rendre({ garderPosition: true });
  }
}

async function annulerDecision(id, date, commentaire) {
  if (etat.enCours) return;
  etat.enCours = id;
  try {
    const { decision } = await envoyer({ id, annuler: date });
    if (decision) etat.decisions[id] = decision;
    else delete etat.decisions[id];
    if (commentaire && !etat.brouillons[id]) etat.brouillons[id] = commentaire;
    if (lireRoute().vue === 'rediscuter' && etat.unParUn) {
      const index = aRediscuter().findIndex((p) => p.id === id);
      if (index >= 0) etat.indexPoint = index;
    }
    afficherToast('Décision annulée.');
  } catch (err) {
    afficherToast(`L'annulation a échoué : ${err.message}.`, { erreur: true });
  } finally {
    etat.enCours = null;
    rendre({ garderPosition: true });
  }
}

function faireSortir(id) {
  const carte = document.querySelector(`[data-point="${CSS.escape(id)}"]`);
  if (!carte || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  carte.classList.add('point--sortant');
  return new Promise((resolve) => { setTimeout(resolve, 220); });
}

function changerPoint(delta) {
  const total = aRediscuter().length;
  const index = Math.min(Math.max(etat.indexPoint + delta, 0), total - 1);
  if (index === etat.indexPoint) return;
  etat.indexPoint = index;
  rendre({ garderPosition: true });
  const carte = document.querySelector('.point');
  const barre = document.querySelector('.barre-mode');
  if (!carte || !barre) return;
  const haut = carte.getBoundingClientRect().top + window.scrollY - barre.offsetHeight - 16;
  if (window.scrollY > haut) window.scrollTo(0, haut);
}

/* Message de confirmation */

function afficherToast(message, { erreur = false, annuler = null, ton = '' } = {}) {
  const element = document.getElementById('toast');
  element.querySelector('.toast-message').textContent = message;
  element.querySelector('.toast-annuler').hidden = !annuler;
  element.classList.remove('toast--visible', 'toast--annulable');
  void element.offsetWidth; // relance l'animation du délai
  element.classList.toggle('toast--erreur', erreur);
  element.classList.toggle('toast--validee', ton === 'validee');
  element.classList.toggle('toast--annulable', Boolean(annuler));
  element.classList.add('toast--visible');
  toast.annuler = annuler;
  clearTimeout(toast.minuteur);
  toast.minuteur = setTimeout(masquerToast, annuler ? DELAI_ANNULATION : (erreur ? 6000 : 2600));
}

function masquerToast() {
  clearTimeout(toast.minuteur);
  document.getElementById('toast').classList.remove('toast--visible');
  toast.annuler = null;
}

/* Palettes */

function lirePalette() {
  const valeur = lire(CLES.palette);
  return valeur === 'auto' || PALETTES.some((p) => p.cle === valeur) ? valeur : PALETTE_DEFAUT;
}

function resoudrePalette(cle) {
  if (cle === 'auto') return schemaSombre?.matches ? PALETTES_AUTO.sombre : PALETTES_AUTO.clair;
  return PALETTES.some((p) => p.cle === cle) ? cle : PALETTE_DEFAUT;
}

function poserPalette(cle) {
  const palette = resoudrePalette(cle);
  const racine = document.documentElement;
  if (racine.dataset.palette !== palette) racine.dataset.palette = palette;
  const fond = getComputedStyle(racine).getPropertyValue('--bg').trim();
  if (fond) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fond);
}

function appliquerPalette(cle) {
  etat.palette = cle;
  ecrire(CLES.palette, cle);
  poserPalette(cle);
  majCartesPalettes();
}

function majCartesPalettes() {
  document.querySelectorAll('[data-palette-choix]').forEach((carte) => {
    carte.setAttribute('aria-pressed', String(carte.dataset.paletteChoix === etat.palette));
  });
}

function initialiserPalettes() {
  document.documentElement.dataset.palette = '';
  poserPalette(etat.palette);
  schemaSombre?.addEventListener?.('change', () => {
    if (etat.palette === 'auto') {
      document.documentElement.dataset.palette = '';
      poserPalette('auto');
    }
  });

  // Un thème ne s'applique qu'au clic sur sa carte (voir surClic) : pas de prévisualisation au survol.
  const panneau = document.getElementById('panneau-palettes');
  panneau.addEventListener('click', (e) => {
    if (e.target === panneau) fermerPalettes();
  });
}

function ouvrirPalettes() {
  const panneau = document.getElementById('panneau-palettes');
  if (!panneau.dataset.construit) {
    panneau.innerHTML = contenuPanneau();
    panneau.dataset.construit = '1';
  }
  majCartesPalettes();
  if (typeof panneau.showModal === 'function') panneau.showModal();
  else panneau.setAttribute('open', '');
  panneau.querySelector('.carte-palette[aria-pressed="true"]')?.focus();
}

function fermerPalettes() {
  const panneau = document.getElementById('panneau-palettes');
  if (typeof panneau.close === 'function' && panneau.open) panneau.close();
  else panneau.removeAttribute('open');
}

function contenuPanneau() {
  const carte = (p) => `
    <button type="button" class="carte-palette" data-palette-choix="${p.cle}" aria-pressed="false">
      <span class="carte-apercus">${apercuPalette(p.cle)}</span>
      <span class="carte-pied">
        <span class="carte-pastilles" data-palette="${p.cle}" aria-hidden="true">${['--bg', '--surface', '--text', '--muted', '--accent'].map((v) => `<span style="background: var(${v})"></span>`).join('')}</span>
        <span class="carte-nom">${esc(p.nom)}</span>
        <span class="carte-active">${ICONES.coche}Active</span>
      </span>
    </button>`;
  const automatique = `
    <button type="button" class="carte-palette carte-palette--auto" data-palette-choix="auto" aria-pressed="false">
      <span class="carte-apercus">${apercuPalette(PALETTES_AUTO.clair)}${apercuPalette(PALETTES_AUTO.sombre)}</span>
      <span class="carte-pied">
        <span class="carte-nom">Automatique<span class="carte-detail">Bleu nuit ou Nuit marine, selon le réglage clair ou sombre de l'appareil</span></span>
        <span class="carte-active">${ICONES.coche}Active</span>
      </span>
    </button>`;
  return `
    <div class="panneau-tete">
      <div>
        <h2 id="titre-palettes">Palette de couleurs</h2>
        <p>Cliquez sur une palette pour l'appliquer. Le choix est mémorisé sur cet appareil.</p>
      </div>
      <button type="button" class="bouton-fermer" data-action="fermer-palettes" aria-label="Fermer le panneau des palettes">${ICONES.fermer}</button>
    </div>
    <div class="panneau-corps">
      <section class="panneau-groupe" aria-labelledby="groupe-rose">
        <h3 id="groupe-rose">Rose</h3>
        <div class="grille-palettes">${PALETTES.filter((p) => p.famille === 'rose').map(carte).join('')}</div>
      </section>
      <section class="panneau-groupe" aria-labelledby="groupe-automatique">
        <h3 id="groupe-automatique">Automatique</h3>
        ${automatique}
      </section>
      <section class="panneau-groupe" aria-labelledby="groupe-clair">
        <h3 id="groupe-clair">Clair</h3>
        <div class="grille-palettes">${PALETTES.filter((p) => p.mode === 'clair' && !p.famille).map(carte).join('')}</div>
      </section>
      <section class="panneau-groupe" aria-labelledby="groupe-sombre">
        <h3 id="groupe-sombre">Sombre</h3>
        <div class="grille-palettes">${PALETTES.filter((p) => p.mode === 'sombre' && !p.famille).map(carte).join('')}</div>
      </section>
    </div>
    <div class="panneau-pied">
      <button type="button" class="btn btn--plein" data-action="fermer-palettes">Fermer</button>
    </div>`;
}

function apercuPalette(cle) {
  return `
    <span class="carte-apercu" data-palette="${cle}" aria-hidden="true">
      <span class="apercu-surface">
        <span class="apercu-titre">Révision des peines</span>
        <span class="apercu-texte">Le vol est puni d'une amende de 7 500 $.</span>
        <span class="apercu-bouton">Valider</span>
        <span class="apercu-statuts">${ORDRE_STATUTS.map(pastille).join('')}</span>
      </span>
    </span>`;
}

/* Événements */

function surClic(e) {
  const choix = e.target.closest('[data-palette-choix]');
  if (choix) {
    appliquerPalette(choix.dataset.paletteChoix);
    return;
  }

  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const { action } = el.dataset;

  if (action === 'filtre') {
    etat.filtre = el.dataset.statut;
    rendre({ garderPosition: true });
  } else if (action === 'filtre-archives') {
    etat.filtreArchives = el.dataset.filtre;
    rendre({ garderPosition: true });
  } else if (action === 'voir-archives') {
    etat.filtreArchives = el.dataset.filtre; // le lien ouvre ensuite « Archives » sur ce filtre
  } else if (action === 'effacer-recherche') {
    etat.recherche = '';
    const champ = document.getElementById('recherche');
    if (champ) {
      champ.value = '';
      champ.focus();
    }
    majListeRecap();
  } else if (action === 'decider') {
    decider(el.dataset.id, el.dataset.statut);
  } else if (action === 'mode') {
    etat.unParUn = el.dataset.mode === 'unparun';
    ecrire(CLES.mode, etat.unParUn ? 'unparun' : 'liste');
    rendre({ garderPosition: true });
  } else if (action === 'precedent') {
    changerPoint(-1);
  } else if (action === 'suivant') {
    changerPoint(1);
  } else if (action === 'copier') {
    copier(el.dataset.id, el);
  } else if (action === 'voter') {
    voter(el.dataset.id, el.dataset.statut);
  } else if (action === 'portee-reunion') {
    etat.reunion.portee = el.dataset.mode === 'toutes' ? 'toutes' : 'salve';
    rendre({ garderPosition: true });
  } else if (action === 'nouvelle-salve') {
    ouvrirSalve();
  } else if (action === 'fermer-salve') {
    fermerSalveOuverte();
  } else if (action === 'fermer-reunion') {
    location.hash = etat.avantReunion || '#/';
  } else if (action === 'copier-reunion') {
    copierReunion(el);
  } else if (action === 'ouvrir-import' || action === 'fermer-import') {
    const imp = etat.reunion.import;
    if (imp.envoi) return;
    imp.ouvert = action === 'ouvrir-import' && !imp.ouvert;
    rendre({ garderPosition: true });
    if (imp.ouvert) document.getElementById('import-source')?.focus();
    else document.querySelector('[data-action="ouvrir-import"]')?.focus({ preventScroll: true });
  } else if (action === 'importer') {
    importerPropositions();
  } else if (action === 'aide') {
    etat.accueil = true;
    rendre({ garderPosition: true });
    const accueil = document.getElementById('accueil');
    if (accueil) {
      const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      accueil.scrollIntoView({ block: 'start', behavior: doux ? 'smooth' : 'auto' });
      document.getElementById('accueil-titre')?.focus({ preventScroll: true });
    }
  } else if (action === 'fermer-accueil') {
    etat.accueil = false;
    ecrire(CLES.accueil, '1');
    rendre({ garderPosition: true });
    document.querySelector('.bouton-aide')?.focus({ preventScroll: true });
  } else if (action === 'ouvrir-palettes') {
    ouvrirPalettes();
  } else if (action === 'fermer-palettes') {
    fermerPalettes();
  } else if (action === 'annuler-toast') {
    const annuler = toast.annuler;
    masquerToast();
    annuler?.();
  } else if (action === 'aller-contenu') {
    document.getElementById('app').focus();
  } else if (action === 'aller-decision') {
    allerDecision();
  } else if (action === 'aller-champ') {
    allerChamp(el.dataset.cible);
  } else if (action === 'supprimer-manuelle') {
    supprimerManuelle(el.dataset.id);
  } else if (action === 'exporter-manuelles') {
    exporterManuelles();
  } else if (action === 'ajouter-point' && etat.ajout) {
    const points = etat.ajout.champs.changements;
    if (points.length >= CHANGEMENTS_MAX) return;
    points.push('');
    sauverBrouillon();
    rendre({ garderPosition: true });
    document.getElementById(`ajout-changements-${points.length - 1}`)?.focus();
  } else if (action === 'retirer-point' && etat.ajout) {
    const points = etat.ajout.champs.changements;
    const index = Number(el.dataset.index);
    if (points.length <= 1 || !Number.isInteger(index)) return;
    points.splice(index, 1);
    sauverBrouillon();
    rendre({ garderPosition: true });
    document.getElementById(`ajout-changements-${Math.max(0, index - 1)}`)?.focus();
  } else if (action === 'vider-formulaire' && etat.ajout) {
    const ajout = etat.ajout;
    const anciens = structuredClone(ajout.champs);
    Object.assign(ajout, { champs: champsNeufs(), soumis: false, touches: new Set(), resume: null, erreursServeur: [], repris: false });
    effacerBrouillon(ajout.cible);
    rendre({ garderPosition: true });
    afficherToast('Formulaire vidé.', {
      annuler: () => {
        if (etat.ajout !== ajout) return;
        ajout.champs = anciens;
        sauverBrouillon();
        rendre({ garderPosition: true });
      },
    });
  } else if (action === 'abandonner-modification' && etat.ajout) {
    const id = etat.ajout.cible;
    effacerBrouillon(id);
    etat.ajout = null;
    location.hash = lienFiche(id);
  }
}

function surEnvoi(e) {
  if (e.target.id !== 'form-ajout') return;
  e.preventDefault();
  envoyerAjout();
}

// Un message qui apparaît sous le champ quitté décale la suite du formulaire : pendant un clic,
// l'affichage attend que le bouton soit relâché, pour que le clic atteigne bien sa cible.
const pointeur = { bas: false, enAttente: false };

function relacherPointeur() {
  pointeur.bas = false;
  if (!pointeur.enAttente) return;
  pointeur.enAttente = false;
  setTimeout(majFormulaire, 0);
}

function surSortie(e) {
  const champ = e.target.closest?.('#form-ajout [data-champ]');
  if (!champ || !etat.ajout) return;
  etat.ajout.touches.add(racineChamp(champ.dataset.champ));
  if (pointeur.bas) pointeur.enAttente = true;
  else majFormulaire();
}

function surSaisie(e) {
  if (e.target.id === 'recherche') {
    if (e.type === 'input') {
      etat.recherche = e.target.value;
      majListeRecap();
    }
    return;
  }
  if (e.target.id === 'import-source') {
    if (e.type === 'input') {
      etat.reunion.import.source = e.target.value;
      majImport();
    }
    return;
  }
  const champForm = e.target.closest?.('#form-ajout [data-champ]');
  if (champForm) {
    if (etat.ajout && (e.type === 'input' || champForm.type === 'checkbox' || champForm.tagName === 'SELECT')) majChamp(champForm);
    return;
  }
  const champ = e.target.closest?.('[data-brouillon]');
  if (champ) etat.brouillons[champ.dataset.brouillon] = champ.value;
}

function surTouche(e) {
  if (document.querySelector('dialog[open]')) return;
  if (lireRoute().vue !== 'rediscuter' || !etat.unParUn || etat.chargement) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest?.('textarea, input, select, [contenteditable="true"]')) return;
  const point = aRediscuter()[etat.indexPoint];
  if (!point) return;
  const touche = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  if (touche === 'ArrowRight') {
    e.preventDefault();
    changerPoint(1);
  } else if (touche === 'ArrowLeft') {
    e.preventDefault();
    changerPoint(-1);
  } else if ((touche === 'v' || touche === 'r') && !e.repeat) {
    e.preventDefault();
    decider(point.id, touche === 'v' ? 'validee' : 'refusee');
  }
}

/* Utilitaires */

function diffHtml(avant, apres) {
  let gauche = '';
  let droite = '';
  for (const op of diffTextes(avant, apres)) {
    if (op.type === 'egal') {
      gauche += esc(op.texte);
      droite += esc(op.texte);
    } else if (op.type === 'suppr') {
      gauche += marque('del', op.texte);
    } else {
      droite += marque('ins', op.texte);
    }
  }
  return { avant: gauche, apres: droite };
}

// Un changement qui ne porte que sur des retours à la ligne reste visible grâce au signe ¶.
function marque(balise, texte) {
  if (!/\S/.test(texte) && texte.includes('\n')) {
    return `<${balise} class="blanc"><span aria-hidden="true">¶</span>${esc(texte)}</${balise}>`;
  }
  return `<${balise}>${esc(texte)}</${balise}>`;
}

function corpsHtml(texte) {
  return texte
    .split('\n')
    .map((ligneTexte) => {
      const m = ligneTexte.match(RE_ARTICLE);
      return m ? `${esc(m[1])}<strong class="corps-article">${esc(m[2])}</strong>${esc(m[3])}` : esc(ligneTexte);
    })
    .join('\n');
}

function pastille(statut) {
  return `<span class="pastille st-${statut}">${ICONES[statut]}${STATUTS[statut].libelle}</span>`;
}

function badgeUrgent() {
  return '<span class="badge badge--urgent">Urgent</span>';
}

function badgeNouveau() {
  return '<span class="badge badge--nouveau">Nouveau</span>';
}

function badgeManuelle() {
  return '<span class="badge badge--manuelle">Ajoutée à la main</span>';
}

function vide(titre, texte = '', action = '') {
  return `<div class="vide"><p class="vide-titre">${titre}</p>${texte ? `<p>${texte}</p>` : ''}${action}</div>`;
}

function cleFocus(element) {
  if (!element || element === document.body) return null;
  if (element.id && element.closest('#app') && /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName)) return `#${CSS.escape(element.id)}`;
  const cible = element.closest?.('[data-action]');
  if (!cible || !cible.closest('#app')) return null;
  const { action, statut, mode, filtre, id } = cible.dataset;
  let selecteur = `#app [data-action="${action}"]`;
  if (statut) selecteur += `[data-statut="${statut}"]`;
  if (filtre) selecteur += `[data-filtre="${filtre}"]`;
  if (mode) selecteur += `[data-mode="${mode}"]`;
  if (id) selecteur += `[data-id="${CSS.escape(id)}"]`;
  return selecteur;
}

function lienFiche(id) {
  return `#/proposition/${encodeURIComponent(id)}`;
}

function decoder(morceau) {
  try {
    return decodeURIComponent(morceau);
  } catch {
    return morceau;
  }
}

function slug(texte) {
  return sansAccents(texte).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function tronquer(texte, longueur = 56) {
  return texte.length > longueur ? `${texte.slice(0, longueur - 1).trimEnd()}…` : texte;
}

function horodatage(iso) {
  const t = Date.parse(iso ?? '');
  return Number.isNaN(t) ? 0 : t;
}

function dateHeure(iso) {
  const t = horodatage(iso);
  return t ? FMT_DATE_HEURE.format(t) : '';
}

function dateLongue(iso) {
  const t = horodatage(iso);
  return t ? FMT_DATE.format(t) : '';
}

function esc(valeur) {
  return String(valeur ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

function lire(cle) {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function ecrire(cle, valeur) {
  try {
    localStorage.setItem(cle, valeur);
    return true;
  } catch {
    return false;
  }
}

function lireVues() {
  try {
    const valeur = JSON.parse(localStorage.getItem(CLES.vues) ?? '[]');
    return new Set(Array.isArray(valeur) ? valeur.filter((id) => typeof id === 'string') : []);
  } catch {
    return null;
  }
}

demarrer();
