"use client";

import { useState, useTransition } from "react";
import { enregistrerDevis } from "@/app/actions/dossiers";
import { EQUIPEMENTS } from "@/lib/dossiers";
import type { Devis, Equipements } from "@/lib/types";

type Props = {
  dossierId: string;
  valeurs: Devis;
  onMessage: (message: string) => void;
  onErreur: (message: string) => void;
};

const MAX = 99;

/** 149.9 → « 149,9 » dans le champ ; null (ou colonne absente avant la migration) → champ vide. */
const texteEuros = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));

/** « 1 500 », « 149,90 € » → nombre ; vide → null ; NaN si ce n'est pas un montant. */
function lireEuros(texte: string): number | null {
  const t = texte.replace(/[\s€]/g, "").replace(",", ".");
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/**
 * Étape « Devis » : une quantité par équipement et les frais d'installation,
 * enregistrés d'un coup (une ligne de journal pour les équipements, une pour les frais).
 */
export function EquipementsDevis({ dossierId, valeurs, onMessage, onErreur }: Props) {
  const [q, setQ] = useState<Equipements>(valeurs);
  const fraisInitial = texteEuros(valeurs.devis_frais_installation);
  const [frais, setFrais] = useState(fraisInitial);
  const [pending, start] = useTransition();
  const modifie = EQUIPEMENTS.some((e) => q[e.key] !== valeurs[e.key]) || frais.trim() !== fraisInitial;

  const changer = (key: keyof Equipements, n: number) =>
    setQ((v) => ({ ...v, [key]: Math.max(0, Math.min(MAX, Number.isFinite(n) ? Math.trunc(n) : 0)) }));

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    if (!modifie) return;
    const montant = lireEuros(frais);
    if (montant !== null && (Number.isNaN(montant) || montant >= 100000))
      return onErreur("Indique les frais d’installation en euros, par exemple 150 ou 149,90.");
    start(async () => {
      const res = await enregistrerDevis(dossierId, { ...q, devis_frais_installation: montant });
      if (res.ok) onMessage("Devis enregistré");
      else onErreur(res.error);
    });
  }

  function annuler() {
    setQ(valeurs);
    setFrais(fraisInitial);
  }

  return (
    <form onSubmit={enregistrer} className="mt-2 rounded-[14px] border border-line bg-canvas/60 p-3">
      <p className="text-[14px] font-semibold">Équipements du devis</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {EQUIPEMENTS.map(({ key, label }) => (
          // Écran trop étroit : le nom passe au-dessus des boutons plutôt que d'être coupé
          <li key={key} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <label htmlFor={`${dossierId}-${key}`} className="min-w-20 flex-1 text-[14.5px] leading-snug">
              {label}
            </label>
            {/* − / quantité / + restent ensemble, à droite (sous le nom si l'écran est trop étroit) */}
            <span className="ml-auto flex flex-none items-center gap-2">
              <button
                type="button"
                onClick={() => changer(key, q[key] - 1)}
                disabled={q[key] <= 0}
                aria-label={`Un ${label} de moins`}
                className="grid size-11 flex-none place-items-center rounded-xl border border-line bg-white text-xl font-bold text-brand disabled:text-[#c4c8d2]"
              >
                −
              </button>
              <input
                id={`${dossierId}-${key}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={MAX}
                value={q[key]}
                onChange={(e) => changer(key, e.target.valueAsNumber)}
                onFocus={(e) => e.target.select()}
                className="input h-11 min-h-0 w-14 flex-none px-1 py-0 text-center font-bold tabular-nums"
              />
              <button
                type="button"
                onClick={() => changer(key, q[key] + 1)}
                disabled={q[key] >= MAX}
                aria-label={`Un ${label} de plus`}
                className="grid size-11 flex-none place-items-center rounded-xl border border-line bg-white text-xl font-bold text-brand disabled:text-[#c4c8d2]"
              >
                +
              </button>
            </span>
          </li>
        ))}
      </ul>
      {/* Frais d'installation : un montant libre, aligné sur les quantités (même largeur que − / quantité / +) */}
      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-2.5">
        <label htmlFor={`${dossierId}-frais-installation`} className="min-w-20 flex-1 text-[14.5px] leading-snug font-semibold">
          Frais d’installation
        </label>
        <span className="ml-auto flex flex-none items-center gap-2">
          <input
            id={`${dossierId}-frais-installation`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="ex. 150"
            value={frais}
            onChange={(e) => setFrais(e.target.value)}
            className="input h-11 min-h-0 w-34 flex-none px-3 py-0 text-right font-bold tabular-nums"
          />
          <span aria-hidden className="w-4 text-[15px] font-semibold text-muted">
            €
          </span>
        </span>
      </div>
      {modifie && (
        <div className="mt-2.5 flex gap-2">
          <button type="submit" disabled={pending} className="min-h-11 flex-1 rounded-xl bg-brand font-bold text-white disabled:opacity-60">
            {pending ? "Enregistrement…" : "Enregistrer"}
          </button>
          <button
            type="button"
            onClick={annuler}
            disabled={pending}
            className="min-h-11 rounded-xl px-3 font-semibold text-muted disabled:opacity-60"
          >
            Annuler
          </button>
        </div>
      )}
    </form>
  );
}
