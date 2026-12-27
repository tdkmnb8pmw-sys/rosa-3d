# Rosa — interactive 3D rose

A small static Three.js experience. No build step, backend, or app install is required. The page uses Three.js from jsDelivr and Google Fonts; a network connection is needed on first open.

## Publish on Vercel

1. Put this folder in a Git repository and push it to GitHub.
2. Sign in at [vercel.com](https://vercel.com), choose **Add New → Project**, and import the repository.
3. Keep the framework preset as **Other**. Leave build command and output directory empty; the project is already static.
4. Choose **Deploy**. Vercel will give the project a public HTTPS address such as `https://your-project.vercel.app`.
5. In `index.html`, replace `https://YOUR-DOMAIN/og-image.png` in `og:image` with `https://your-project.vercel.app/og-image.png`. Also update the title/description there if desired, then push the change. The Vercel deployment updates automatically.
6. Send the HTTPS address in Telegram. Telegram may cache previews; use its `@WebpageBot` to refresh a changed preview.

## Publish on GitHub Pages

1. Create a GitHub repository and push this folder to its `main` branch.
2. Open **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**.
3. The included `.github/workflows/pages.yml` publishes the static files. Open **Actions** and wait for the Pages deployment to finish.
4. The public URL is shown in **Settings → Pages** and in the deployment job. For a project repository it usually looks like `https://USERNAME.github.io/REPOSITORY/`.
5. Replace the `og:image` value in `index.html` with the full public URL to `og-image.png`, including the repository path, and push. The workflow publishes the update.

## Preview metadata

`og-image.png` is a 1200×630 Telegram/social preview. The `og:image` URL must be an absolute HTTPS URL on the deployed host. Telegram caches scraped page metadata, so refresh it with `@WebpageBot` after changing the URL or preview.

## Controls and compatibility

Drag with a mouse or finger to rotate the flower. The pause button stops motion. The renderer caps its pixel ratio on mobile and reduces particle count for smaller screens. WebGL and a network connection to the pinned Three.js CDN are required.
