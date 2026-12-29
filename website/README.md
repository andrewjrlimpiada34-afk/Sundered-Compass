# The Sundered Compass — Installer Download Website

Standalone, zero-framework, mobile-responsive static website built with Vite matching *The Sundered Compass*'s flat-shaded low-poly art direction.

## Drop-In Release & GitHub Pages Workflow

1. Build installers locally (`npm run build:pc` / `npm run build:android` from repo root) OR run the GitHub Actions **Release Installers** workflow.
2. Refresh sizes & SHA-256 checksums automatically:
   ```powershell
   npm run checksums
   ```
3. Build the production website (automatically bundles the live WebGL2 browser demo at `/demo/` too):
   ```powershell
   npm --prefix website install
   npm run build:website:demo
   ```

## Automatic Deployment to GitHub Pages
- Pushing to `main` runs `.github/workflows/pages.yml`, deploying `website/dist/` (including `/demo/`) automatically to GitHub Pages (`Settings → Pages → Source: GitHub Actions`).
- Tagging a release (`git tag v1.0.0 && git push --tags`) runs `.github/workflows/release.yml` to compile Windows `.exe`/`.msi` + Android `.apk`, attach them with `SHA256SUMS.txt` to a GitHub Release, and refresh GitHub Pages with direct download links.
