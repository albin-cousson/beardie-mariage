# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Beardie Mariage is an installable web app (PWA) for iPhone: simulate a Bearded Collie mating, compute the litter's inbreeding over 5 and 10 generations, and show why. French UI, no backend. See `PRODUCT.md` for users, constraints and evidence.

## Commands

```bash
npm run dev                                 # dev server (no service worker)
npm run build                               # typecheck + production build in dist/
npm run preview                             # serve dist/, service worker included
npm test                                    # all tests
npx vitest run src/lib/genetics.test.ts     # one file
npx vitest run -t 'half siblings'           # one test
npm run icons                               # PNG icons from public/favicon.svg
```

## Architecture

- `src/lib/genetics.ts` is the core. `analyse(dogs, sireId, damId, generations)` works on the *litter*: the parents are generation 1. It cuts the pedigree at N generations, computes exact kinship (tabular method), then redistributes the COI by walking the recursion backwards. Each common ancestor's `contribution` equals Wright's paths ending at it, and contributions sum to the COI. An ancestor on both sides with `contribution: 0` is only reached through a closer common ancestor. The tests check this against an independent path enumerator: keep that test.
- To show an existing dog's own COI, call `analyse` with its parents. `Report` and `Tree` serve both cases; `childId` distinguishes them.
- `src/lib/risk.ts` turns figures into words. Over 5 generations it uses absolute reference matings; over 10 generations it compares with the breed distribution (nearly all Beardies exceed 12.5 % there).
- Dogs live in one flat IndexedDB table linked by `sireId`/`damId`; an ancestor exists once, however many times it appears. Photos are in a separate table so that loading all dogs stays light.
- `src/lib/exchange.ts` merges CSV and JSON imports: match by registration number, then name + birth year; fill blanks only, never overwrite; report conflicts.
- Routing is a hand-written hash router (`useRoute` in `src/lib/hooks.ts`); `base: './'` lets the build run from any folder.

## Rules that are easy to break

- Never present a low COI as reassuring when the pedigree is incomplete (`isIncomplete`), nor a 10-generation figure as "low".
- Every way of setting a parent must go through `canBeParent`: a loop makes `analyse` throw `PedigreeLoopError`.
- Risk levels and common ancestors always carry a word or number besides the colour.
- Do not scrape Beardies Online or PedigreeDatabase: their terms forbid it without permission.
- Only the aggregates of the BeaCon list are used; do not add the list itself to the repo.
