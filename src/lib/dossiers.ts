import { todayParis } from "@/lib/agenda";
import { parisDay } from "@/lib/dates";
import type { Dossier, EtapeDatee, EtapeManuelle, Equipements, Paiement, RaisonPerte, Source, StepKey } from "@/lib/types";

/** Les étapes du parcours, dans l'ordre. « RDV » se coche toute seule, les autres à la main. */
export const STEPS: { key: StepKey; court: string; long: string }[] = [
  { key: "rdv", court: "RDV", long: "RDV fait" },
  { key: "devis_prepare", court: "Devis", long: "Devis" },
  { key: "devis_fait", court: "Envoyé", long: "Devis envoyé" },
  { key: "signature", court: "Signé", long: "Signature" },
  { key: "paiement", court: "Payé", long: "Devis payé" },
  { key: "groupe_sav", court: "SAV", long: "Groupe SAV créé" },
  { key: "compte_cree", court: "Compte", long: "Compte créé" },
  { key: "enrolement_tpe", court: "TPE", long: "TPE enrôlé" },
  { key: "installation", court: "Install.", long: "Installation" },
  { key: "accompagnement", court: "Accomp.", long: "Accompagnement" },
];

/** Étapes datées et leur colonne : faites quand leur jour est arrivé. */
export const DATE_PREVUE: Record<EtapeDatee, "date_installation" | "date_accompagnement"> = {
  installation: "date_installation",
  accompagnement: "date_accompagnement",
};

export const estDatee = (key: StepKey): key is EtapeDatee => key in DATE_PREVUE;

/** Date choisie pour une étape datée, si elle est encore à venir (« prévue le … »). */
export function datePrevue(d: Dossier, key: EtapeDatee) {
  const jour = d[DATE_PREVUE[key]];
  return jour && jour > todayParis() ? jour : null;
}

export const ETAPES_MANUELLES: EtapeManuelle[] = ["devis_prepare", "devis_fait", "signature", "groupe_sav", "compte_cree", "enrolement_tpe"];

/** Choix de l'étape « Devis payé » : chacun fait avancer le dossier, pour ne pas bloquer la suite. */
export const PAIEMENTS: { key: Paiement; label: string; detail: string }[] = [
  { key: "paye", label: "Payé", detail: "Payé" },
  { key: "plusieurs_fois", label: "En plusieurs fois", detail: "Payé en plusieurs fois" },
  { key: "en_attente", label: "En attente", detail: "Paiement en attente" },
];
export const estPaiement = (s: unknown): s is Paiement => PAIEMENTS.some((p) => p.key === s);

const DATE_ETAPE = {
  devis_prepare: "devis_prepare_le",
  devis_fait: "devis_fait_le",
  signature: "signature_le",
  groupe_sav: "groupe_sav_le",
  compte_cree: "compte_cree_le",
  enrolement_tpe: "enrolement_tpe_le",
} as const;

/** « RDV » : le premier RDV du dossier a eu lieu. Étapes datées : leur jour est arrivé. */
export function isDone(d: Dossier, key: StepKey) {
  if (key === "rdv") return !!d.rdv_le && d.rdv_le <= todayParis();
  if (key === "paiement") return d.paiement !== null;
  if (estDatee(key)) {
    const jour = d[DATE_PREVUE[key]];
    return !!jour && jour <= todayParis();
  }
  return d[key];
}

/** Modification d'une étape, telle que la base l'enregistre (affichage immédiat avant la réponse). */
export function patchEtape(key: EtapeManuelle, fait: boolean): Partial<Dossier> {
  return { [key]: fait, [DATE_ETAPE[key]]: fait ? new Date().toISOString() : null };
}

/** Jour (AAAA-MM-JJ, heure de Paris) où l'étape a été franchie. */
export function jourEtape(d: Dossier, key: StepKey): string | null {
  if (key === "rdv") return isDone(d, "rdv") ? d.rdv_le : null;
  if (estDatee(key)) return isDone(d, key) ? d[DATE_PREVUE[key]] : null;
  const ts = key === "paiement" ? d.paiement_le : d[DATE_ETAPE[key]];
  return ts ? parisDay(ts) : null;
}

/** En utilisation : toutes les étapes sont faites (accompagnement fait), le client se sert de la caisse. */
export const enUtilisation = (d: Dossier) => !d.perdu_le && isDone(d, "accompagnement");

/** En cours : ni perdu, ni en utilisation. */
export const enCours = (d: Dossier) => !d.perdu_le && !isDone(d, "accompagnement");

/** Index de l'étape cochée la plus avancée (-1 : aucune). */
export function niveau(d: Dossier) {
  let n = -1;
  STEPS.forEach((s, i) => {
    if (isDone(d, s.key)) n = i;
  });
  return n;
}

export type Etape = "prospect" | StepKey | "perdu";

/** Où en est le dossier : perdu, prospect (aucune étape) ou la dernière étape franchie. */
export function etapeDe(d: Dossier): Etape {
  if (d.perdu_le) return "perdu";
  const n = niveau(d);
  return n < 0 ? "prospect" : STEPS[n].key;
}

/**
 * Filtre de la liste : une étape, tous (sauf perdus) ou en cours (ni perdus ni en utilisation).
 * « En cours » est le filtre par défaut : les dossiers terminés ne traînent pas dans la liste.
 */
export type FiltreEtape = Etape | "tous" | "en_cours";

export const FILTRE_PAR_DEFAUT: FiltreEtape = "en_cours";

export const FILTRES_ETAPE: { key: FiltreEtape; label: string }[] = [
  { key: "en_cours", label: "En cours" },
  { key: "prospect", label: "Prospects" },
  { key: "rdv", label: "RDV faits" },
  { key: "devis_prepare", label: "Devis" },
  { key: "devis_fait", label: "Devis envoyés" },
  { key: "signature", label: "Signés" },
  { key: "paiement", label: "Payés" },
  { key: "groupe_sav", label: "SAV" },
  { key: "compte_cree", label: "Comptes créés" },
  { key: "enrolement_tpe", label: "TPE" },
  { key: "installation", label: "Installés" },
  // Accompagnement fait : dernière étape, le dossier est terminé
  { key: "accompagnement", label: "En utilisation" },
  { key: "perdu", label: "Perdus" },
  { key: "tous", label: "Tous" },
];

/** Prochaine étape à franchir : celle qui suit l'étape la plus avancée (null : tout est fait). */
export const prochaineEtape = (d: Dossier) => STEPS[niveau(d) + 1] ?? null;

/** Dernière étape franchie et son jour, pour la carte : « Devis envoyé il y a 9 j ». */
export function derniereEtape(d: Dossier) {
  const n = niveau(d);
  if (n < 0) return null;
  return { ...STEPS[n], jour: jourEtape(d, STEPS[n].key) };
}

/**
 * « Commercial » des dossiers créés par la direction ou un admin sans commercial attitré.
 * Ce n'est pas un compte : seuls les admins et directeurs peuvent l'attribuer.
 */
export const SUPPORT = "Support";

export const SOURCES: Record<Source, string> = {
  terrain: "Prospection terrain",
  recommandation: "Recommandation",
  appel_entrant: "Appel entrant",
  salon: "Salon",
  site_web: "Site web",
  autre: "Autre",
};

export const RAISONS_PERTE: Record<RaisonPerte, string> = {
  prix: "Prix trop élevé",
  deja_equipe: "Déjà sous contrat",
  pas_le_moment: "Pas le bon moment",
  pas_interesse: "Pas intéressé",
  autre: "Autre raison",
};

/** « LE PETIT ZINC » → « Le Petit Zinc » */
export const titre = (s: string) => s.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase());

/** Ville tirée de l'adresse : « 12 RUE OBERKAMPF 75011 PARIS » → « Paris 11e ». */
export function villeDe(adresse: string | null) {
  const m = adresse?.match(/\b(\d{5})\s+([^,\d]+)$/);
  if (!m) return null;
  const [, cp, ville] = m;
  if (/^paris$/i.test(ville.trim()) && cp.startsWith("750")) {
    const arr = Number(cp.slice(3));
    return `Paris ${arr === 1 ? "1er" : `${arr}e`}`;
  }
  return titre(ville.trim());
}

export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "–");

export const fmtDate = (d: string | null) =>
  d
    ? new Date(`${d}T00:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
    : "";

/** SIREN (9 chiffres) : « 123 456 789 ». SIRET (14 chiffres) : « 123 456 789 01234 ». */
export const fmtSiret = (s: string | null) =>
  s ? s.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})?$/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(" ")) : "";

/** « SIREN » ou « SIRET » selon le nombre de chiffres enregistrés. */
export const nomSiret = (s: string | null) => (s?.length === 9 ? "SIREN" : "SIRET");

/** Même entreprise : numéros identiques, ou SIREN (9 chiffres) qui ouvre le SIRET de l'autre. */
export const memeEntreprise = (a: string, b: string) =>
  a === b || ((a.length === 9 || b.length === 9) && a.slice(0, 9) === b.slice(0, 9));

/** Formatage pendant la saisie : « 123 456 789 » (SIREN) puis « 123 456 789 01234 » (SIRET). */
export const maskSiret = (raw: string) => {
  const v = raw.replace(/\D/g, "").slice(0, 14);
  return [v.slice(0, 3), v.slice(3, 6), v.slice(6, 9), v.slice(9)].filter(Boolean).join(" ");
};

/** Lien d'appel : garde les chiffres et le « + ». */
export const telHref = (tel: string) => `tel:${tel.replace(/[^\d+]/g, "")}`;

/** Un commercial ne supprime que ses dossiers ; la direction et les admins suppriment ceux de tout le monde. */
export const peutSupprimer = (me: { role: string; nom: string }, d: { commercial: string }) =>
  me.role !== "commercial" || d.commercial === me.nom;

/** Équipements proposés au devis, dans l'ordre d'affichage (« un » et « pluriel » pour le résumé). */
export const EQUIPEMENTS: { key: keyof Equipements; label: string; un: string; pluriel: string }[] = [
  { key: "devis_ipad", label: "iPad", un: "iPad", pluriel: "iPad" },
  { key: "devis_imprimante_saga", label: "Imprimante Saga", un: "imprimante Saga", pluriel: "imprimantes Saga" },
  { key: "devis_imprimante_epson", label: "Imprimante Epson", un: "imprimante Epson", pluriel: "imprimantes Epson" },
  { key: "devis_tiroir_caisse", label: "Tiroir caisse", un: "tiroir caisse", pluriel: "tiroirs caisse" },
  { key: "devis_monnayeur", label: "Monnayeur", un: "monnayeur", pluriel: "monnayeurs" },
  { key: "devis_tpe_smile", label: "TPE Smile", un: "TPE Smile", pluriel: "TPE Smile" },
  { key: "devis_tpe_mpay", label: "TPE MPay", un: "TPE MPay", pluriel: "TPE MPay" },
  { key: "devis_tpe_borne", label: "TPE borne", un: "TPE borne", pluriel: "TPE borne" },
  { key: "devis_borne", label: "Borne", un: "borne", pluriel: "bornes" },
  { key: "devis_qr_menu", label: "QR code menu", un: "QR code menu", pluriel: "QR codes menu" },
  { key: "devis_qr_borne", label: "QR borne", un: "QR borne", pluriel: "QR borne" },
  { key: "devis_qr_commande", label: "QR prise de commande", un: "QR prise de commande", pluriel: "QR prise de commande" },
];

/** « 150 » ou « 149,90 » : montant en euros, sans décimales s'il est rond. */
export const fmtEuros = (n: number) =>
  n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

/** « 2 iPad · 1 imprimante Epson · 1 TPE Smile » (null si rien n'est prévu). */
export function resumeEquipements(d: Equipements) {
  const parts = EQUIPEMENTS.filter((e) => d[e.key] > 0).map((e) => `${d[e.key]} ${d[e.key] > 1 ? e.pluriel : e.un}`);
  return parts.length ? parts.join(" · ") : null;
}
