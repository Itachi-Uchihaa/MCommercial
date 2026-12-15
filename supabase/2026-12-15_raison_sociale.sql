-- Dossiers (15/12/2026) : raison sociale de l'entreprise, à côté du nom du restaurant (enseigne).
-- Remplie depuis l'annuaire des entreprises ou à la main. Vide (null) pour les anciens dossiers.
-- Ajout seulement : l'ancienne version de l'app continue de fonctionner avec ce schéma.

alter table public.dossiers
  add column raison_sociale text
    check (raison_sociale is null or length(raison_sociale) <= 200);
