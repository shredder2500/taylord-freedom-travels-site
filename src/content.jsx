import React, {useId} from "react";
import {Accordion, AccordionSummary, AccordionDetails, Button, Card} from "@mui/material";
import { siteLinks, verifiedHttps } from "./site-config.js";

function Disclosure({title, children, defaultExpanded}) {
  const id=useId();
  return <Accordion defaultExpanded={defaultExpanded} disableGutters square elevation={0} className="coastal-accordion">
    <AccordionSummary id={id+"-summary"} aria-controls={id+"-content"} className="coastal-summary">{title}</AccordionSummary>
    <AccordionDetails className="coastal-details">{children}</AccordionDetails>
  </Accordion>;
}

export function Hero({onPlan} = {}) {return (
<section className="hero" aria-labelledby="hero-title"><div className="hero-copy">
<a className="hero-advisor" href="#advisor"><img src="./assets/dalena-portrait-320.webp" width="44" height="44" alt=""/><span><strong>Dalena Taylor</strong><small>Your travel advisor</small></span></a><h1 id="hero-title">Your vacation.<br />Taylor’d your way.</h1>
<p className="lede">Personalized ocean and river cruises, luxury yacht journeys, all-inclusive resorts and couples’ escapes.</p>
<Button type="button" className="primary" onClick={onPlan}>Request a quote</Button><a className="hero-explore text-link" href="#discover">Explore trip styles</a><p className="quote-expectation">Prepare an email request and review it before sending.</p>
</div><div className="hero-image"><img src="./assets/beach-960.webp" srcSet="./assets/beach-640.webp 640w, ./assets/beach-960.webp 960w, ./assets/beach-1440.webp 1440w, ./assets/beach-1800.webp 1800w" sizes="(max-width: 560px) 88vw, (max-width: 850px) 86vw, 78vw" fetchPriority="high" width="1800" height="1197" alt="Beautiful beach and turquoise water, travel inspiration" /></div></section>
);}

export function Advisor({onPlan} = {}) {return (
<Card component="section" elevation={0} id="advisor" className="advisor" aria-labelledby="advisor-title">
<div className="advisor-portrait"><img src="./assets/dalena-portrait-443.webp" srcSet="./assets/dalena-portrait-320.webp 320w, ./assets/dalena-portrait-443.webp 443w" sizes="(max-width: 560px) 170px, 190px" width="443" height="597" alt="Dalena Taylor, travel advisor" loading="lazy" /></div>
<div><p className="eyebrow">A personal connection</p><h2 id="advisor-title">Meet Dalena Taylor.</h2><p className="advisor-role">Travel Advisor · Taylor’d Freedom Travels LLC</p><p>I’m an independent travel agent affiliated with Atlas Coast Travel Group. Tell me where you want to go, how you like to travel and what matters most to you. We’ll compare options together.</p>
<div className="contact-links"><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><a href="tel:+16562253636">(656) 225-3636</a><a href="https://www.facebook.com/profile.php?id=61556158168992" target="_blank" rel="noopener noreferrer">Find Taylor’d Freedom Travels on Facebook</a></div>
<Button type="button" className="primary" onClick={onPlan}>Request a quote</Button></div></Card>
);}

export function Process({onPlan} = {}) {return (
<section className="process" id="process" aria-labelledby="process-title"><div><p className="eyebrow">How it works</p><h2 id="process-title">What I can help with.</h2><Button type="button" className="text-link" onClick={onPlan}>Start planning my trip</Button></div><div className="steps">
<Disclosure defaultExpanded={true} title={<> <span>01</span> Match the trip to your style </>}> <p>We’ll start with your travel dates, budget, destination and priorities, then look for a ship, itinerary or resort that suits your travel style.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> <span>02</span> Compare inclusions and cost </>}> <p>I’ll help you consider cabin or room choices, what is included, and the full cost of your trip, including extras that matter to you.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> <span>03</span> Review booking details </>}> <p>Before you decide, we’ll review the available options, payment schedule, cancellation terms and final inclusions.</p> </Disclosure></div></section>
);}

export function PlanningGuide({onPlan} = {}) {return (
<section className="planning-guide" id="planning-guide" aria-labelledby="guide-title"><p className="eyebrow">Travel planning FAQs</p><h2 id="guide-title">What to know before you book.</h2><p className="guide-intro">You do not need a finished itinerary to start. A few priorities help turn a daydream into a useful quote conversation.</p>
<div className="guide-grid"><Card component="article" elevation={0}><h3>Bring your starting points</h3><ul><li>Approximate dates, trip length and flexibility.</li><li>Number of travelers, departure airport or cruise port, and preferred region.</li><li>A total budget and whether it needs to cover flights, transfers and extras.</li><li>Your priorities: quiet time, dining, sightseeing, celebrations or activities.</li></ul></Card><Card component="article" elevation={0}><h3>Compare the whole trip</h3><ul><li>Room or cabin category, fare conditions and exactly what is included.</li><li>Transport to the ship or resort, hotel nights and baggage costs.</li><li>Excursions, dining, drinks, gratuities and other optional extras.</li><li>Payment dates, cancellation rules and travel-protection options.</li></ul></Card></div>
<div className="guide-faq">
<Disclosure defaultExpanded={false} title={<> I’m not sure whether to cruise or stay at a resort. </>}> <p>A cruise can suit travelers who want several places with one onboard home base. A resort can suit travelers who want more uninterrupted time in one place. Consider how much touring, sea time and flexibility you enjoy.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> What happens after I request a quote? </>}> <p>This site prepares an email draft for you to review and send to Dalena. You can then discuss your priorities and compare options. Before booking, confirm the itinerary, inclusions, total price, payment deadlines and supplier terms. This site cannot hold availability or make reservations.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> Does a quote include flights and everything else? </>}> <p>Ask for a clear list of inclusions and exclusions: taxes and fees, flights, transfers, dining, drinks, gratuities and excursions may vary by supplier.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> What about planning fees, changes and cancellations? </>}> <p>Ask Dalena whether a planning fee applies and what service is included before proceeding. Deposit schedules, changes, refunds and cancellation charges depend on the confirmed booking and supplier terms.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> Can I discuss mobility, dietary or other requirements? </>}> <p>Ask Dalena how best to discuss your requirements privately. Accessibility and dining arrangements vary by supplier. Do not include medical, payment or identity-document details in the quote form.</p> </Disclosure>
</div></section>
);}

function ResourceCard({ title, description, label, url, category }) {
  const href = verifiedHttps(url);
  return <Card component="article" elevation={0} className="resource-card">
    {category && <p className="resource-category">{category}</p>}<h3>{title}</h3><p>{description}</p>
    {href ? <Button component="a" className="secondary" href={href} target="_blank" rel="noopener noreferrer">{label}</Button>
      : <p className="resource-unavailable">Link coming soon</p>}
  </Card>;
}

export function Resources({onPlan} = {}) {return (
<section className="planning-guide resources" aria-labelledby="resources-title"><p className="eyebrow">Planning resources</p><h2 id="resources-title">Know before you go.</h2><p className="guide-intro">Check current official requirements for your citizenship and destination before booking.</p><p><a className="text-link" href="https://travel.state.gov/en/international-travel/planning/checklist.html" target="_blank" rel="noopener noreferrer">U.S. travel-document and destination checklist</a></p><p><a className="text-link" href="https://travel.state.gov/en/international-travel/planning/guidance/insurance.html" target="_blank" rel="noopener noreferrer">U.S. State Department travel-insurance guidance</a></p><div className="resource-grid"><ResourceCard category="All cruise types" title="Cruise planning guide" description="Tips for choosing your cruise, cabin and itinerary." label="Open cruise guide" url={siteLinks.cruiseGuide}/><ResourceCard category="River cruises" title="AmaWaterways" description="Explore river cruise information." label="View river cruise information" url={siteLinks.amaWaterways}/><ResourceCard category="Luxury yacht cruises" title="The Ritz-Carlton Yacht Collection" description="Explore yacht cruise information." label="View yacht cruise information" url={siteLinks.ritzCarltonYachtCollection}/></div></section>
);}

export function Closing({onPlan} = {}) {return (
<section className="closing"><p className="eyebrow">Ready to start?</p><h2>Let’s plan your next trip.</h2><Button type="button" className="primary" onClick={onPlan}>Request a quote</Button></section>
);}

export function Footer({onPlan} = {}) {return (
<footer><div className="footer-top"><a className="brand" href="#home"><img className="brand-logo" src="./assets/taylord-logo-144.webp" srcSet="./assets/taylord-logo-144.webp 144w, ./assets/taylord-logo-192.webp 192w" sizes="(max-width: 560px) 48px, (max-width: 850px) 58px, 70px" alt="" width="70" height="70" /><span>Taylor’d<br /><small>FREEDOM TRAVELS</small></span></a><div className="footer-contact"><strong>Taylor’d Freedom Travels LLC</strong><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><a href="tel:+16562253636">(656) 225-3636</a></div><a className="text-link" href="#privacy">About your information</a></div>
<p className="disclosure">I am an independent travel agent affiliated with Atlas Coast Travel Group.<br />Fla. Seller of Travel Ref. No. ST46588 | California CST 2172267-70<br />Washington UBI No. 606214170-001-0001 | Hawaii TAR-7632-0<br />Registration as a seller of travel does not constitute approval by the State of California.</p>
<div id="privacy" className="footer-notice"><p><strong>Your information.</strong> This website does not process bookings, payments or automatic quote submissions. Your quote entries stay on this page until you explicitly open a draft in your email app or copy the text. Saved ideas are browser-local category preferences; no contact details are stored by this page. We use GitHub Pages to host this site. Send only information you choose to share via your email app.</p><p>Illustrative photography from Unsplash. Images are for inspiration and do not represent advertised offers or supplier endorsements. Logo and portrait supplied by Taylor’d Freedom Travels.</p><Disclosure title={<>Photo credits</>} defaultExpanded={false}><ul className="photo-credits"><li key="ocean"><a href="https://unsplash.com/photos/cruise-ship-and-sailboat-on-sea-asQyuc17G_0" target="_blank" rel="noopener noreferrer">Savvas Argyrou</a> — ocean photography</li><li key="river"><a href="https://unsplash.com/photos/river-cruise-ships-in-budapest-HNvsfYlmlcg" target="_blank" rel="noopener noreferrer">Kate Trysh</a> — river photography</li><li key="yacht"><a href="https://unsplash.com/photos/luxury-yacht-cruising-on-the-ocean-pI-ieXDbOhU" target="_blank" rel="noopener noreferrer">Satchymo Photos</a> — yacht photography</li><li key="resort"><a href="https://unsplash.com/photos/palm-trees-line-the-edge-of-a-swimming-pool-7M_fGIXRyHw" target="_blank" rel="noopener noreferrer">Braize Fernando</a> — resort photography</li><li key="couples"><a href="https://unsplash.com/photos/two-wooden-chairs-on-sandy-beach-mLgmOy06ShA" target="_blank" rel="noopener noreferrer">Warren Griffiths</a> — couples photography</li></ul><p>Category photos are used under the <a href="https://unsplash.com/license" target="_blank" rel="noopener noreferrer">Unsplash License</a>.</p></Disclosure></div></footer>
);}
