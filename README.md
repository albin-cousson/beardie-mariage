# Beardie Mariage

An installable iPhone web app that simulates a Bearded Collie mating and measures the inbreeding of the future litter.

## Overview

Beardie Mariage helps Bearded Collie breeders see that a mating is too close before it happens. Pick a sire and a dam: the app computes the puppies' coefficient of inbreeding (COI) over 5 and 10 generations, names the common ancestors, counts how many times each one appears, and shows how much of the COI each one brings. It is meant for a breeder and a few colleagues who exchange records. The interface is in French, and all data stays on the device.

## Features

- Mating simulation with a plain-language verdict and COI over 5 and 10 generations.
- Common ancestors with number of appearances, generations on each side, and share of the COI.
- Full pedigree over 5 or 10 generations (up to 2,046 positions), common ancestors numbered, missing parents fillable in place.
- Dog records with photo, registration, health tests, titles and notes.
- Warning whenever missing ancestors make the COI a minimum.
- CSV import, and JSON backup or sharing that never overwrites existing data.
- Works offline once installed; fictional example herd included.

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| UI | React 19, TypeScript | Mainstream, well suited to interactive trees and forms |
| Build | Vite, vite-plugin-pwa | Static output, offline support, Home Screen install without an Apple Developer account |
| Storage | IndexedDB through Dexie | Keeps records and photos on the device, no server |
| Tests | Vitest | Shares the Vite configuration |

## Prerequisites

- Node.js 22.12 or later

## Installation

1. Install the dependencies:
   ```bash
   npm install
   ```

## Usage

```bash
npm run dev
```

On the iPhone, open the deployed HTTPS address in Safari, tap Share, then "Sur l'écran d'accueil". Install it before entering dogs: the installed app has its own storage.

Typical workflow: add a dog, open its tree, tap an empty position to add an ancestor, then choose both parents on the "Mariage" tab.

CSV files need a `nom` (or `name`) column. Other recognised columns include `sexe`, `père`, `mère`, `naissance`, `LOF`, `robe`, `hanches` and `yeux`:

```csv
nom;sexe;père;mère;naissance
Exemple;M;Nom du père;Nom de la mère;2022-05-14
```

## Project Structure

```
src/
  lib/genetics.ts     COI, common ancestors, relationships
  lib/risk.ts         thresholds, breed reference data, verdict
  lib/exchange.ts     CSV and JSON import, backup
  lib/db.ts           IndexedDB storage, photo resizing
  lib/demo.ts         fictional herd
  components/         report, tree, dog record, form, data page
  App.tsx             pages and navigation
public/               icons
scripts/icons.mjs     PNG icons from the SVG
```

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Run the tests |
| `npm run icons` | Regenerate the PNG icons |

## Deployment

The build is static: any HTTPS host works. Build command `npm run build`, output directory `dist`.

## Testing

```bash
npm test
```

## Troubleshooting

- **Dogs entered in Safari are missing from the installed app.** iOS gives each its own storage. Create a backup in Safari ("Données" tab) and import it in the installed app.
- **The COI differs slightly from another program.** Programs differ in how they cut the pedigree and count generations. Here the parents are generation 1.
