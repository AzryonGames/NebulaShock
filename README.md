# NEBULASHOCK — Cosmic Survivor

A fast-paced 2D space arcade survival game. Pilot an interceptor through deep-space hazards, dodge asteroid fields, collect energy crystals, upgrade your ship, and push your high score further with every run.

## Features

- Endless survival and timed game modes
- Multiple ships, environments, and upgrade paths
- Energy crystal collection and persistent progression
- Missions, achievements, and rotating daily and weekly challenges
- Keyboard and touch-friendly controls
- Local save data stored in the browser

## Tech stack

- React 19 and TypeScript
- Vite
- HTML5 Canvas rendering
- Tailwind CSS
- Lucide icons

## Run locally

**Requirements:** Node.js 22 (npm is included with Node.js)

1. Extract the project and open a terminal in the `NEBULASHOCK` folder.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open the local URL printed by Vite in your browser.

## Validate and build

```bash
npm run lint
npm run build
npm run preview
```

The production site is generated in `dist/`.

## Deploy to GitHub Pages (AzryonInc organization)

This project is configured to deploy from the repository `AzryonInc/NebulaShock` to:

**https://azryoninc.github.io/NebulaShock/**

The Vite configuration reads `GITHUB_REPOSITORY` in GitHub Actions and automatically uses the repository path. For `AzryonInc/NebulaShock`, the build base is `/NebulaShock/`.

### One-time GitHub settings

1. Make sure the repository visibility is **Public** when using GitHub Free for Organizations.
2. In the `AzryonInc` organization, an organization owner must open **Settings → Member privileges → Pages creation** and allow **Public** Pages publishing.
3. In this repository, open **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**.
4. In **Settings → Actions → General → Workflow permissions**, make sure GitHub Actions are allowed to create Pages deployments. The workflow requests `contents: read`, `pages: write`, and `id-token: write`.

### Upload and deploy

1. Extract this ZIP file.
2. Upload the **contents** of the `NEBULASHOCK` folder to the root of the `NebulaShock` repository. Do not upload the outer folder as a nested directory.
3. Include the hidden `.github` folder and its `workflows/deploy.yml` file. The full path must be `.github/workflows/deploy.yml`.
4. Commit the files to the `main` branch.
5. Open the repository **Actions** tab and check the **Deploy NEBULASHOCK** workflow.
6. When the workflow completes successfully, open **Settings → Pages** or visit the URL above.

### If deployment returns HTTP 404

A `404 Not Found` from `actions/deploy-pages` usually means that GitHub Pages is not enabled/configured for this repository, or the organization does not allow public Pages publishing. Check the three one-time settings above: public repository visibility, the organization's **Pages creation → Public** permission, and this repository's **Pages → Source → GitHub Actions** setting. The workflow cannot override an organization owner's Pages publishing restriction.

## Project scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Run the TypeScript checks |
| `npm run build` | Create the production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run clean` | Remove generated build output |
