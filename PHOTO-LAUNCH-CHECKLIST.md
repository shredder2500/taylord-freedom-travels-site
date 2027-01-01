# Photo replacement checklist for launch

The GitHub Pages site is a **review preview**. The following travel photographs are temporary. Before the site becomes the production website, replace them with photographs supplied by Dalena Taylor for Taylor’d Freedom Travels, with permission confirmed for website use. Do not publish an image solely because it was used in a mockup or has a stock-photo license.

## Image roles and source sizes

Supply original, uncropped files; keep important subjects centered and leave room at the sides for cropping. The site creates responsive WebP versions and does not need the originals in its public assets directory.

| Role | Current preview files | Recommended source | Display crop |
| --- | --- | --- | --- |
| Hero (coastal / signature travel photo) | beach-{640,960,1440,1800}.webp (supplied) | At least 2400 × 1600, landscape | Restrained arch, approximately 669 × 425 (1.57:1) on desktop and 342 × 180 (1.90:1) on mobile; centered subject, no embedded text |
| Ocean cruises | ocean-card-{480,640}.webp (supplied) | At least 1200 × 960 | 5:4 |
| River cruises | river-card-{480,640}.webp (supplied) | At least 1200 × 960 | 5:4 |
| Luxury yacht cruises | yacht-card-392.webp (supplied; portrait) | At least 1200 × 960 | 5:4 |
| All-inclusive resorts | resort-card-{480,800}.webp | At least 1200 × 960 | 5:4 |
| Couples’ trips | couples-card-{480,800}.webp | At least 1200 × 960 | 5:4 |
| Dalena portrait (hero avatar and advisor profile) | dalena-portrait-{320,443}.webp | Existing supplied identity photo is also used on Dalena’s business card. An original uncropped head-and-shoulders file at least 800 × 1000 is preferable if available. | Circular avatar and portrait arch |
| Brand mark and favicon | taylord-logo-{144,192}.webp, favicon-48.png | Existing business logo; not a travel photograph. Retain unless the owner supplies a replacement. | Square transparent logo |

The resort and couples category photos currently have documented Unsplash preview provenance in PHOTO-CREDITS.md. The coastal hero image is now supplied by the owner; the landscape crop is derived from the 1980 x 3520 original. The two remaining category photos still require replacements. No stock imagery should be represented as an exact supplier, named itinerary, property, or availability.

## Production photo acceptance

- [ ] Confirm supplied originals for all six travel roles and retain a record of supplier/photographer permission for use on this website.
- [ ] Confirm the currently supplied Dalena portrait or replace it with a business-authorized higher-resolution original.
- [ ] Generate responsive WebP files for the intended crop and update the source credits and alternative text to match the approved photographs. Keep the responsive hero preload in index.html in sync with the hero image srcSet and sizes in src/content.jsx.
- [ ] Validate the desktop, tablet and mobile crops with visible subjects, no hidden focal points, no unintended brand marks, and no horizontal category carousel.
- [ ] Remove unused preview image files from the public build and update the photography credits. Do not remove noindex from the temporary Pages preview as part of image replacement.
