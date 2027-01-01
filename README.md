# Taylor’d Freedom Travels LLC

Static, responsive travel-advisor website based on the selected Coastal Calm design. It runs without a build step or server-side dependencies.

## Local preview

Serve this directory with a static HTTP server, for example:

    python -m http.server 8080

Open http://localhost:8080. The site uses relative paths so it also works beneath a GitHub Pages project URL.

## Behavior

- All five trip categories appear in a responsive grid; no horizontal carousel.
- Category filters, trip details, a browser-local shortlist, and comparison work without an account.
- A quote preview prepares a draft for the visitor's own mail client or clipboard. It never transmits inquiries, payment data, or booking requests automatically.
- Montserrat is self-hosted; the SIL Open Font License is included in assets.
- Public preview is intentionally marked noindex. Do not point the live custom domain here until the owner approves production content and hosting, and any required business/legal review has been completed.

## Deployment

GitHub Pages serves this canonical public website source from the main branch at its project URL. This project is separate from the existing travel business domain. Changes should be tested at desktop and mobile widths before pushing.

## Assets

Existing Coastal Calm illustrations and owner-provided logo and portrait are reused. Illustrative Unsplash photography was retained from the original design. No raw business-card or email attachments, prototype selector, credentials, mock reviews, or private design notes are in this repo.


## Browser regression test

Run Node.js 22+ and Chrome (set CHROME_PATH if needed). The test launches a separate temporary headless Chrome profile and checks real desktop/mobile layout, fonts, all five categories, filters, saved ideas, comparison, quote draft and errors. No email is sent.

    node tests/browser-smoke.cjs
    node tests/browser-smoke.cjs https://shredder2500.github.io/taylord-freedom-travels-site/

Set QA_OUTPUT to an optional local screenshot directory. Browser evidence is not committed.
