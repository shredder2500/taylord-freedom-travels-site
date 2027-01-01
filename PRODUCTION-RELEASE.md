# Production release checklist

The GitHub Pages review preview is a tested, intentionally non-indexed GitHub Pages site. It is not yet the production launch. All work below can be performed by the site maintainer; Chris only owns the domain decision and DNS, and Dalena supplies the business photos/links.

## Before release
- [ ] Receive all six original travel photographs from Dalena (hero, ocean, river, yacht, resort, couples). Ocean, river and yacht supplied on January 1 and already integrated; hero, resort and couples remain pending. Confirm permission for commercial website use; retain original hashes and private evidence. See PHOTO-LAUNCH-CHECKLIST.md. Keep the approved logo and portrait.
- [ ] Generate responsive WebP variants listed in src/photo-variants.js at their actual source widths (do not upscale by default); record SHA-256 for originals and every delivered variant. Match actual alt text, verify all crops and preload, remove obsolete preview photo credits, and replace source attribution with accurate credits as appropriate. Never publish private correspondence or originals containing EXIF/location metadata. Check no placeholder photograph remains.
- [ ] Owner-approved generic, cruise, resort, Alaska and Hawaii planning forms and the Ritz-Carlton Yacht Collection co-branded URL are integrated and read-only checked HTTP200. Cruise guide and AmaWaterways remain pending; these are optional additional resources and may be omitted for launch only while their config fields are explicitly null and the actual rendered sections are absent. Do not expose placeholders. If supplied, verify exact HTTPS URL, owner approval and read-only function just as for required destinations. Confirm exact link configuration and supplied social links (LinkedIn automatic verification may be blocked; use normal browser). Add to src/site-config.js. Open each in a separate clean browser without submitting any form, entering personal data or following booking/payment flows. Confirm each destination matches the intended business or resource, HTTPS is valid, the inquiry form is accessible, and there is no login/error/dead end. A syntactically valid URL alone is not verification. Confirm the contact inbox and permission before any deliberate end-to-end test submission; the automated suite never sends one.
- [ ] Confirm the canonical URL: the exact owner-selected commercial-host URL or custom domain. GitHub Pages remains the review preview only unless the hosting policy permits the intended use. Do not assume a domain or alter old DNS. The separate production preparation command generates a canonical link, Open Graph and Twitter metadata using approved existing copy and an absolute sharing image URL from the verified hero. Keep the Vite relative base and runtime assets.
- [ ] The production command generates sitemap.xml containing the exact six canonical URLs: homepage and five travel-service routes, with individual titles, descriptions and approved role-specific photo images. At origin root it also generates robots.txt permitting crawling and referencing the full sitemap URL. For a GitHub Pages project path, robots.txt at that path is not authoritative for the whole origin; do not claim control of the shared github.io origin. Keep preview noindex until actual production authorization; remove noindex/nofollow only for the approved production artifact. Check no X-Robots-Tag or robots rule prevents intended indexing after launch.
- [ ] Re-review final owner photos after they arrive. Verified configured CRM mobile layout at390x844 now places first card y675 and title y815 (full title visible) after compact service-navigation redesign; preserve both CTA functions, accessible controls and approved design on actual launch host.
- [ ] Keep accurate business-name, contact and seller-of-travel disclosures; update privacy wording for actual external CRM provider/data flow, not imaginary submission behavior. Ensure that the main quote CTA points directly to the approved form and the email fallback remains available.

## Repeatable non-deploying validation

Run in an isolated feature checkout from the exact release candidate. With Node 24 and Chrome available:

    npm ci
    npm run build
    node tests/browser-smoke.cjs
    node tests/prepare-production.mjs /path/to/private/launch-receipt.json
    node tests/launch-preflight.mjs /path/to/private/launch-receipt.json

The browser test checks actual build output on desktop 1440, mobile 390, narrow 320, including title/photo/heart, filtering, internal fragment navigation, comparison, keyboard/focus, the quote draft, valid configured resource anchors, and matching hero preload. When CRM is configured, it verifies direct primary CTA and intercepts a trusted real click to prevent external navigation; the normal full smoke suite then exercises the email alternative. Never use an actual customer identity, send email or submit a provider form.

The preparation command first verifies the source receipts, creates a separate dist-production/ output with individual indexable metadata on all six static pages, and verifies that exact artifact using the static preflight and full Chrome browser gate, including absent optional resource sections; it never deploys or changes the preview dist/. The default npm run build and Pages workflow stay noindex. To smoke-test the exact production output, set TEST_DIST to the absolute dist-production path and run node tests/browser-smoke.cjs again. The preflight returns nonzero until the six photo roles have approved exact hashes, all six required verified HTTPS link receipts match config (generic, cruise, resort, Alaska, Hawaii and Ritz; optional cruiseGuide/AmaWaterways are absent or have matching verified receipts), and built production metadata/sitemap exists. It compares public and built photo bytes to the known preview variant hashes and approved hashes. It does not prove licensing or the validity of a third-party destination from an assertion alone. Independently retain the underlying permission/link-check records in a private folder. Do not commit or serve the receipt. Use this shape, populated by the maintainer after receiving actual evidence (not synthetic values):

    {
      "canonical": "<confirmed HTTPS URL ending in />",
      "photos": {
        "hero": {
          "suppliedBy": "Dalena Taylor",
          "permissionConfirmed": true,
          "originalSha256": "<64-character SHA-256>",
          "variants": {
            "beach-640.webp": "<64-character SHA-256>",
            "beach-960.webp": "<64-character SHA-256>",
            "beach-1440.webp": "<64-character SHA-256>",
            "beach-1800.webp": "<64-character SHA-256>"
          }
        }
      },
      "links": {
        "inquiryForm": {
          "url": "<exact approved normalized HTTPS form URL>",
          "ownerVerified": true,
          "readOnlyChecked": true
        }
      }
    }

Repeat the photo object for ocean, river, yacht, resort and couples using src/photo-variants.js as the exact variant manifest; ocean and river 480/640, yacht 392 portrait, resort and couples 480/800. Repeat the link object for cruiseInquiryForm, resortInquiryForm, alaskaInquiryForm, hawaiiInquiryForm, ritzCarltonYachtCollection. For the optional cruiseGuide and amaWaterways, omit the entry (or use null) only when the corresponding source config is null; a stale receipt on an absent resource is rejected. If configured, supply the same exact verified HTTPS receipt. Original provenance and actual browser evidence remain private. Re-run same checks after modifying a photo/link. Audit accessibility again at representative desktop and mobile states with axe plus manual keyboard, focus, alt-text/crop, contrast and zoom; automated checks alone are not WCAG certification. Compare the verified public preview and new candidate visually. Confirm all internal anchors and images work and no HTTP errors, mixed content or JS errors occur.

## Choose commercial hosting before public business launch

GitHub Pages is appropriate for the current review preview; its [official usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) prohibit using Pages as free hosting to run an online business or commercial transactions. Confirm a commercial-friendly host before making this site a live travel agency. Two portable options for Chris to choose are [Netlify's commercial web applications hosting](https://www.netlify.com/solutions/web-applications/) ([current credit limits](https://www.netlify.com/pricing/)) and [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) ([Workers guidance](https://developers.cloudflare.com/workers/best-practices/)). No vendor-specific runtime or backend is required: run npm ci and the preparation command with the exact approved config and publish the verified dist-production/ artifact to the chosen static host. The relative Vite build supports both project-subpath preview and origin-root deployment. No new provider account, deployment or DNS is implied by this preparation.

## Release and rollback

1. Record the deployed main SHA and successful Pages workflow, preserve the existing main/preview before merging. Review exact candidate, build and full preflight; obtain launch authorization. No domain or DNS change is part of this repo's deploy.
2. Deploy only the reviewed candidate on the approved commercial host, using the exact verified dist-production/ artifact. Existing GitHub Actions workflow installs locked dependencies, builds, runs Chrome browser gate, uploads dist and deploys the Pages preview from main; do not merge an indexable production candidate into that automatic preview workflow until its deployment behavior is explicitly adjusted. Never bypass a failed check. Monitor the chosen host until build and deployment succeed; a push alone is not a deployment.
3. Check actual live HTTPS status, exact production URL, canonical/sharing metadata, sitemap, appropriate robots behavior, no mixed content and all local assets. Run browser smoke against that URL from the matching release checkout. Verify intended CMS/CRM destination with read-only navigation, including mobile. Confirm the new deployment SHA and preserve receipts/screenshots.
4. If release fails, roll back the chosen host to its prior known-good deployment; if the GitHub Pages preview also changed, revert using a normal git revert (no force-push), rebuild and verify it. If domain was already switched, coordinate rollback with Chris, who manages DNS. Do not reset or overwrite mail records or the old working website.

## Owner's custom-domain handoff (only if chosen)

Chris manages domains himself. Follow the selected commercial host domain ownership and DNS instructions. If GitHub Pages custom-domain setup is used only for an eligible review preview, verify ownership in GitHub before setting DNS. For a www subdomain, CNAME points to shredder2500.github.io (never include the repo path). For an apex, use the current officially documented GitHub Pages apex records; do not guess or use wildcard DNS. Preserve all unrelated DNS records, especially MX, SPF, DKIM and DMARC. DNS propagation and HTTPS certificate issuance can take time. Confirm final hostname, expected redirect, valid HTTPS/Enforce HTTPS and actual built asset URLs at the custom-domain root. See [GitHub custom domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), [domain ownership verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages), and [HTTPS setup](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

The live preview remains noindex and unchanged until the required photos, working approved links, actual canonical URL and explicit launch authorization are ready.
