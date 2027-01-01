# Taylor’d Freedom Travels LLC

Static, responsive travel-advisor website based on the selected Coastal Calm design. It uses React, Material UI, and Vite to build a static site with no backend.

## Local preview

Install Node.js 24 and run:

    npm ci
    npm run dev

Open the URL printed by Vite. For a production preview, run npm run build and npm run preview. The site uses relative paths so it also works beneath a GitHub Pages project URL.

## Behavior

- All five trip categories appear in a responsive grid; no horizontal carousel.
- Category filters, trip details, a browser-local shortlist, and comparison work without an account.
- A quote preview prepares a draft for the visitor's own mail client or clipboard. It never transmits inquiries, payment data, or booking requests automatically.
- Montserrat is self-hosted; the SIL Open Font License is included in public/assets.
- Public preview is intentionally marked noindex. The Pages project path also works as a shareable temporary website. The custom domain is configured independently by its owner.

## Deployment

GitHub Actions builds the locked dependencies and deploys dist/ to GitHub Pages from main. This project is separate from the existing travel business domain. The workflow tests a clean production build at desktop and mobile widths using Chrome before deployment.

## Assets

Owner-provided logo, portrait and three travel photographs are reused. Resort and couples currently use license-verified temporary Unsplash photographs; hero is also temporary. Responsive WebP derivatives preserve source sizes. See PHOTO-CREDITS.md for preview source attribution and PHOTO-LAUNCH-CHECKLIST.md for the six owner-supplied travel images required before production launch. No raw business-card or email attachments, prototype selector, credentials, mock reviews, or private design notes are in this repo.


## Browser regression test

Run Node.js 22+ and Chrome (set CHROME_PATH if needed). The test launches a separate temporary headless Chrome profile and checks real desktop/mobile layout, fonts, all five real static service pages (including direct refresh and Back), saved ideas, comparison, quote draft and errors. No email is sent.

    npm run build
    node tests/browser-smoke.cjs
    node tests/browser-smoke.cjs https://shredder2500.github.io/taylord-freedom-travels-site/

Set QA_OUTPUT to an optional local screenshot directory. Browser evidence is not committed.

## Future resource links

Set confirmed HTTPS URLs in src/site-config.js for the inquiry form, cruise guide, and the AmaWaterways and The Ritz-Carlton Yacht Collection informational links. Null keeps resources unlisted. Owner-supplied consultation forms are direct primary actions; the honest email alternative remains available. When the owner supplies a verified HTTPS inquiry form, the primary quote action opens that form directly, with an explicit email-draft alternative. No placeholder link opens an unverified site.


The static service routes under travel/ are separate HTML entries and work with both project-prefix and origin-root hosting. Run node tests/browser-smoke.cjs with TEST_BASE_PATH=/taylord-freedom-travels-site/ to exercise the project-prefix build locally.
## Production release

See PRODUCTION-RELEASE.md for separate non-deploying production preflight, private receipt and rollback. The default GitHub Pages preview remains noindex.
