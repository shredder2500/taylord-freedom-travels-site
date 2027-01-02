# Production release checklist

The GitHub Pages review preview is a tested, intentionally non-indexed GitHub Pages site. It is not yet the production launch. All work below can be performed by the site maintainer; Chris only owns the domain decision and DNS, and Dalena supplies the business photos/links.

## Before release
- [x] Nine travel-photo roles have owner-supplied or confirmed originals (hero, ocean, river, yacht, resort, couples, Hawaii, Alaska, Europe). The former resort cruise photo has been removed, replaced with a newly supplied tropical resort pool image; the Alaska glacier photograph has been confirmed by the owner. Keep the approved logo and portrait.
- [x] Generate responsive WebP variants listed in src/photo-variants.js without upscaling. Record SHA-256 of originals and every delivered variant. Actual alt text and responsive crops are reviewed, hero preload matches, obsolete stock-photo credits removed, and all nineteen currently used travel WebPs have no EXIF/XMP metadata. No private correspondence, raw originals or receipt is published.
- [ ] Owner-approved generic, cruise, resort, Alaska and Hawaii planning forms and the Ritz-Carlton Yacht Collection co-branded URL are integrated and read-only checked HTTP200. Cruise guide and AmaWaterways remain pending; these are optional additional resources and may be omitted for launch only while their config fields are explicitly null and the actual rendered sections are absent. Do not expose placeholders. If supplied, verify exact HTTPS URL, owner approval and read-only function just as for required destinations. Confirm exact link configuration and supplied social links (LinkedIn automatic verification may be blocked; use normal browser). Add to src/site-config.js. Open each in a separate clean browser without submitting any form, entering personal data or following booking/payment flows. Confirm each destination matches the intended business or resource, HTTPS is valid, the inquiry form is accessible, and there is no login/error/dead end. A syntactically valid URL alone is not verification. Confirm the contact inbox and permission before any deliberate end-to-end test submission; the automated suite never sends one.
- [ ] Confirm the canonical URL: the exact owner-selected commercial-host URL or custom domain. GitHub Pages remains the review preview only unless the hosting policy permits the intended use. Do not assume a domain or alter old DNS. The separate production preparation command generates a canonical link, Open Graph and Twitter metadata using approved existing copy and an absolute sharing image URL from the verified hero. Keep the Vite relative base and runtime assets. The branded static 404 remains noindex; preparation rewrites its absolute recovery and asset paths to the exact approved canonical pathname. Configure the chosen host to serve this 404 document for missing routes with HTTP404, not a redirect or HTTP200. Verify deep unknown paths recover to home; it is intentionally excluded from the sitemap.
- [ ] The production command generates sitemap.xml containing the exact nine canonical URLs: homepage and eight travel-service routes, with individual titles, descriptions and approved role-specific photo images (owner-approved text-only roles omit social image tags). At origin root it also generates robots.txt permitting crawling and referencing the full sitemap URL. For a GitHub Pages project path, robots.txt at that path is not authoritative for the whole origin; do not claim control of the shared github.io origin. Keep preview noindex until actual production authorization; remove noindex/nofollow only for the approved production artifact. Check no X-Robots-Tag or robots rule prevents intended indexing after launch.
- [x] Review all nine owner photos in the current preview. Verified configured CRM mobile layout at390x844 now places first card y675 and title y815 (full title visible) after compact service-navigation redesign; preserve both CTA functions, accessible controls and approved design on actual launch host.
- [x] The owner-approved testimonial email-draft destination is recorded privately; no message is submitted automatically.
- [ ] Keep accurate business-name, contact and seller-of-travel disclosures; update privacy wording for actual external CRM provider/data flow, not imaginary submission behavior. Ensure that the main quote CTA points directly to the approved form and the email fallback remains available.

## Repeatable non-deploying validation

Run in an isolated feature checkout from the exact release candidate. With Node 24 and Chrome available:

    npm ci
    npm run build
    node tests/browser-smoke.cjs
    node tests/prepare-production.mjs /path/to/private/launch-receipt.json
    node tests/launch-preflight.mjs /path/to/private/launch-receipt.json

The browser test checks actual build output on desktop 1440, mobile 390, narrow 320, including title/photo/heart, filtering, internal fragment navigation, comparison, keyboard/focus, the quote draft, valid configured resource anchors, and matching hero preload. When CRM is configured, it verifies direct primary CTA and intercepts a trusted real click to prevent external navigation; the normal full smoke suite then exercises the email alternative. Never use an actual customer identity, send email or submit a provider form.

The preparation command first verifies the source receipts, creates a separate dist-production/ output with individual indexable metadata on all nine static pages, and verifies that exact artifact using the static preflight and full Chrome browser gate, including absent optional resource sections; it never deploys or changes the preview dist/. The default npm run build and Pages workflow stay noindex. To smoke-test the exact production output, set TEST_DIST to the absolute dist-production path and run node tests/browser-smoke.cjs again. The preflight returns nonzero until all nine photo roles have approved exact hashes (or explicit owner-approved text-only receipt for resort/Alaska only; omitted files must be absent), all six required verified HTTPS link receipts match config (generic, cruise, resort, Alaska, Hawaii and Ritz; optional cruiseGuide/AmaWaterways are absent or have matching verified receipts), the testimonial destination has its own verified approval receipt, and built production metadata/sitemap exists. It compares public and built photo bytes to the known preview variant hashes and approved hashes. It does not prove licensing or the validity of a third-party destination from an assertion alone. Independently retain the underlying permission/link-check records in a private folder. Do not commit or serve the receipt. Use this shape, populated by the maintainer after receiving actual evidence (not synthetic values):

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

Repeat the photo object for ocean, river, yacht, resort, couples, Hawaii, Alaska and Europe using src/photo-variants.js as the exact variant manifest; ocean and river 480/640, yacht 392 portrait, resort, couples, Hawaii, Alaska and Europe 480/800. Repeat the link object for cruiseInquiryForm, resortInquiryForm, alaskaInquiryForm, hawaiiInquiryForm, ritzCarltonYachtCollection. For the optional cruiseGuide and amaWaterways, omit the entry (or use null) only when the corresponding source config is null; a stale receipt on an absent resource is rejected. If configured, supply the same exact verified HTTPS receipt. A role omitted in source may use an explicit owner receipt only for resort/Alaska: {"suppliedBy":"Dalena Taylor","textOnlyApproved":true}; no source or built variants may remain, and its social metadata deliberately contains no image tags (Twitter summary card). Never substitute another destination photograph. A configured testimonialForm must have the same exact verified HTTPS receipt as a required form. Alternatively, owner approval of the actual testimonial email path requires testimonialForm=null, testimonialEmailApproved=true, and links.testimonialEmail={"address":"dalena@taylordfreedomtravels.com","ownerVerified":true,"readOnlyChecked":true}; no real email is sent by tests. Do not publish any testimonial text without explicit consent. Original provenance and actual browser evidence remain private. Re-run same checks after modifying a photo/link. Audit accessibility again at representative desktop and mobile states with axe plus manual keyboard, focus, alt-text/crop, contrast and zoom; automated checks alone are not WCAG certification. Compare the verified public preview and new candidate visually. Confirm all internal anchors and images work and no HTTP errors, mixed content or JS errors occur.

## Choose commercial hosting before public business launch

GitHub Pages is appropriate for the current review preview; its [official usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) prohibit using Pages as free hosting to run an online business or commercial transactions. Confirm a commercial-friendly host before making this site a live travel agency. Two portable options for Chris to choose are [Netlify's commercial web applications hosting](https://www.netlify.com/solutions/web-applications/) ([current credit limits](https://www.netlify.com/pricing/)) and [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) ([Workers guidance](https://developers.cloudflare.com/workers/best-practices/)). No vendor-specific runtime or backend is required: run npm ci and the preparation command with the exact approved config and publish the verified dist-production/ artifact to the chosen static host. The relative Vite build supports both project-subpath preview and origin-root deployment. No new provider account, deployment or DNS is implied by this preparation.

## Release and rollback

1. Record the deployed main SHA and successful Pages workflow, preserve the existing main/preview before merging. Review exact candidate, build and full preflight; obtain launch authorization. No domain or DNS change is part of this repo's deploy.
2. Deploy only the reviewed candidate on the approved commercial host, using the exact verified dist-production/ artifact. Existing GitHub Actions workflow installs locked dependencies, builds, runs Chrome browser gate, uploads dist and deploys the Pages preview from main; do not merge an indexable production candidate into that automatic preview workflow until its deployment behavior is explicitly adjusted. Never bypass a failed check. Monitor the chosen host until build and deployment succeed; a push alone is not a deployment.
3. Check actual live HTTPS status, exact production URL, canonical/sharing metadata, sitemap, appropriate robots behavior, no mixed content and all local assets. Run browser smoke against that URL from the matching release checkout. Verify intended CMS/CRM destination with read-only navigation, including mobile. Confirm the new deployment SHA and preserve receipts/screenshots.
4. If release fails, roll back the chosen host to its prior known-good deployment; if the GitHub Pages preview also changed, revert using a normal git revert (no force-push), rebuild and verify it. If domain was already switched, coordinate rollback with Chris, who manages DNS. Do not reset or overwrite mail records or the old working website.

## Owner's custom-domain handoff (only if chosen)

The DNS owner manages domain records. Follow the selected host domain ownership and DNS instructions. The owner has selected GitHub Pages for the informational site; follow the specific controlled cutover below and verify ownership in GitHub before setting website DNS. For a www subdomain, CNAME points to shredder2500.github.io (never include the repo path). For an apex, use the current officially documented GitHub Pages apex records; do not guess or use wildcard DNS. Preserve all unrelated DNS records, especially MX, SPF, DKIM and DMARC. DNS propagation and HTTPS certificate issuance can take time. Confirm final hostname, expected redirect, valid HTTPS/Enforce HTTPS and actual built asset URLs at the custom-domain root. See [GitHub custom domain instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), [domain ownership verification](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages), and [HTTPS setup](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).

The live preview remains noindex. All nine owner photographs and the required trip-planning links are integrated. The owner has approved the existing testimonial email-draft button; no public testimonial is included without permission. The owner has confirmed the primary canonical URL and selected the informational-site GitHub Pages path below. The latest local artifact can be prepared with the actual receipt; verified domain binding, HTTPS, final owner release approval and live checks remain required.

## GitHub Pages primary-domain cutover (informational site only)

The owner selected GitHub Pages for this informational travel-advisor website and
confirmed the primary canonical as `https://taylordfreedomtravels.com/`.
Inquiry, testimonial/email, booking and payment activity remains outside Pages;
do not add local transaction or sensitive-data handling. The separate
`tftjourneys.com` redirect is not part of this cutover. The chosen host is not a
blanket policy exception; keep the intended informational use under review.

The workflow uses its existing GitHub Actions token and Pages permissions. The
actual `actions/configure-pages@v5` outputs identify the configured Pages URL
and base path. The workflow accepts only the exact existing project URL plus
project path, or the confirmed primary domain at the root with matching Pages
custom-domain setting. Unexpected targets fail instead of guessing. The selected
production mode is gated by exact HTTPS root, the Pages HTTPS enforcement
setting, explicit repository Actions variable `PAGES_RELEASE_READY=true`, and a
real private owner-approval receipt in Actions secret
`PAGES_RELEASE_RECEIPT`. These are release controls, not new login credentials.
Leave the variable absent or false until final launch approval.

The private receipt is the same existing preflight input: canonical, owner
photo-provenance digest/permission and approved variant hashes, exact verified
destination URLs and approval flags. Keep it out of git, logs, screenshots and
uploaded website files. Store only that minimal actual receipt in the secret
after authorization, never an invented receipt, raw images, message text,
tokens, or account credentials. A public-only asset manifest cannot replace
the source-provenance approval. Routine text changes need no receipt change;
a new image or destination requires its corresponding new verified approval.

### Ordered release

1. Confirm the GitHub account-level domain verification TXT challenge is
   completed before binding the primary domain. Preserve the old GoDaddy
   hosting and current DNS values for rollback, including the applicable
   apex and www records, and all unrelated mail/verification records. Do not
   delete the verification TXT, alter the separate redirect, or add wildcard
   DNS records. No DNS changes are performed by this repository.
2. While Pages still uses its current project URL and the release variable is
   absent/false, review and fast-forward the exact approved workflow/source to
   main. Confirm the hosted preview gate passes and the project site stays
   noindex. No production receipt or indexable artifact is uploaded to the
   project URL.
3. In the agreed cutover window, ensure no Pages runs are queued or running.
   Keep the release variable false. After the verified domain is authorized
   for binding, set the repository's Pages custom domain to the exact primary
   hostname (GitHub Actions remains the build source). The existing project
   URL may redirect to the custom domain once it is set; do not do this while
   someone is relying on the old review URL. Dispatch the main workflow.
   It prepares a root-path, non-indexable review artifact, including the
   root 404 recovery and actual browser gate, even before HTTPS is enforced.
4. After successful root-review artifact deployment, the DNS owner may make
   only the approved GoDaddy website DNS cutover using the current official
   GitHub Pages domain instructions/records. Do not change email MX/SPF/DKIM/
   DMARC, unrelated verification or alias records. Keep old hosting available
   through propagation. Wait for DNS checks and certificate issuance; enable
   HTTPS enforcement. Verify the Pages API now reports the exact primary
   hostname, HTTPS root URL, and enforcement true. The root review remains
   noindex until final release.
5. After final owner approval, set the actual private receipt secret and set
   `PAGES_RELEASE_READY=true`. Verify the secret is the reviewed receipt for
   the exact canonical and source; do not print it. Dispatch main. The workflow
   runs the existing production input/metadata/photo/links gate and full
   browser test, then uploads only the checked `dist-production` artifact.
   It rechecks the Pages URL/domain/HTTPS settings before deployment. No
   indexable build may be uploaded under the project URL or a different host.
6. Verify the public primary domain's HTTPS and all nine routes, exact deployed
   commit/artifact, canonical metadata, robots/sitemap and genuine 404 recovery,
   responsive quote/email actions and existing destination links without
   sending test inquiries. Check the previously agreed separate redirect is
   unchanged. Continue routine main updates only while these verified release
   controls remain valid.

### Rollback

- Before DNS is switched, stop/cancel queued or running Pages jobs if the
  cutover is aborted. Keep the release variable false. Once authorized, clear
  the Pages custom domain and redeploy the project review mode; the old primary
  hosting remains unchanged.
- After DNS is switched, if the Pages build needs a temporary non-indexable
  fallback, set the release variable false, stop queued/running production
  jobs, then dispatch the verified root-review build. Do not clear the Pages
  domain while DNS still points to GitHub. For a content regression, prefer
  an ordinary reviewed revert/forward fix on main rather than a force reset.
- For full DNS rollback, the DNS owner restores only the exact prior website
  records saved before cutover, verifies the old hosting is serving and waits
  for the previous TTL/propagation. Keep the verified Pages custom-domain
  binding until DNS no longer points to GitHub; only then clear it if desired.
  Keep unrelated mail/verification and redirect records unchanged. With the
  release variable false, a normal main workflow restores the project review
  artifact when Pages returns to the project URL.
- An unexpected base, unapproved/missing receipt, failed browser test or
  changed Pages settings refuses deployment rather than replacing the last
  successful artifact. Resolve the failure and rerun only an approved exact
  candidate. Never force-push or publish a failed artifact.

References: GitHub Docs, [managing a custom domain for GitHub Pages](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site),
[verifying a custom domain](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages),
and [securing a Pages site with HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https).
