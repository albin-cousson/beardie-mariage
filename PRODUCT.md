# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Delegated: Vite + React + TypeScript, installable PWA, IndexedDB on the device, no backend. Chosen because the user wants an iPhone app without a paid Apple Developer account.

## Users

Primary: a French Bearded Collie breeder preparing a mating. Secondary: a few fellow breeders with whom records are exchanged.

## Product Purpose

Simulate a mating, compute the future puppies' coefficient of inbreeding (COI) over 5 and 10 generations, name the common ancestors and how many times each appears, and show the full pedigree at both depths. Success: a breeder sees that a mating is too close *before* doing it, and understands which ancestors cause it.

## Positioning

The result is explained, not just given: each common ancestor carries its share of the COI, and the 10-generation figure is read against real Bearded Collie data.

## Operating Context

- Used on an iPhone, installed from Safari to the Home Screen, possibly offline.
- Pedigrees come from online breed databases consulted by the user (Beardies Online, LOF Select). No automatic extraction: Beardies Online forbids systematic copying without permission; PedigreeDatabase requires written permission.
- Records enter by typing in the tree, by CSV, or by a JSON file from another breeder.

## Capabilities and Constraints

- French UI, canine-breeding vocabulary (mariage, portée, LOF, affixe, cotation).
- Dogs and photos stay on the device; no account, no analytics.
- COI: Wright, exact kinship on the pedigree cut at N generations; oldest ancestors assumed unrelated.
- An incomplete pedigree understates the COI. The UI must always say so.
- Information only, not veterinary advice.

## Evidence on Hand

- BeaCon Open Health Registry, April 2016 COI list, 2,704 usable rows. 5 generations: median 4.0, 75th percentile 8.8, 90th 13.8. 10 generations: median 22.5, 75th 27.5, 90th 31.9. Only these aggregates are used; the list itself is not redistributed.
- The Kennel Club recommends considering a different pairing when the COI exceeds the breed average.
- No real dog records or photos were supplied. Demo dogs are fictional and must be labelled as such.

## Product Principles

1. The risk is stated in words before figures.
2. Never reassure on incomplete data.
3. An ancestor is entered once and reused everywhere.
4. The breeder's data belongs to the breeder: exportable at any time.

## Accessibility & Inclusion

Risk and common ancestors are never conveyed by colour alone.

<!-- Assumptions (inferred, not confirmed by the user): evening/desk and kennel use, light and dark modes, demo data. -->
