import React, {useId} from "react";
import {Accordion, AccordionSummary, AccordionDetails, Button, Card} from "@mui/material";
import { siteLinks, socialLinks, verifiedHttps, testimonialEmail } from "./site-config.js";
import { QuoteAction } from "./quote-action.jsx";

function Disclosure({title, children, defaultExpanded}) {
  const id=useId();
  return <Accordion defaultExpanded={defaultExpanded} disableGutters square elevation={0} className="coastal-accordion">
    <AccordionSummary id={id+"-summary"} aria-controls={id+"-content"} className="coastal-summary">{title}</AccordionSummary>
    <AccordionDetails className="coastal-details">{children}</AccordionDetails>
  </Accordion>;
}

export function Hero({onPlan} = {}) {return (
<section className="hero" aria-labelledby="hero-title"><div className="hero-copy">
<p className="hero-byline">Your travel advisor: <a href="#advisor">Dalena Taylor</a></p><h1 id="hero-title">Your vacation.<br />Taylor’d your way.</h1>
<p className="lede">Ocean and river cruises, luxury yachts, all-inclusive resorts and couples’ trips. Get personal help choosing the trip that fits you.</p>
<div className="hero-actions"><QuoteAction onEmail={onPlan}/><a className="hero-explore text-link" href="#discover">Explore travel styles <span aria-hidden="true">→</span></a></div>
</div><div className="hero-image"><img src="./assets/beach-960.webp" srcSet="./assets/beach-640.webp 640w, ./assets/beach-960.webp 960w, ./assets/beach-1440.webp 1440w, ./assets/beach-1800.webp 1800w" sizes="(max-width: 760px) calc(100vw - 48px), (max-width: 1300px) 52vw, 650px" fetchPriority="high" width="960" height="640" alt="Waves rolling onto a sandy Hawaiian beach beside a green headland" /></div></section>
);}

export function Advisor({onPlan} = {}) {return (
<Card component="section" elevation={0} id="advisor" className="advisor" aria-labelledby="advisor-title">
<div className="advisor-portrait"><img src="./assets/dalena-portrait-443.webp" srcSet="./assets/dalena-portrait-320.webp 320w, ./assets/dalena-portrait-443.webp 443w" sizes="(max-width: 560px) 170px, 190px" width="443" height="597" alt="Dalena Taylor, travel advisor" loading="lazy" /></div>
<div className="advisor-copy"><p className="eyebrow">Your travel advisor</p><h2 id="advisor-title">Meet Dalena Taylor.</h2><p className="advisor-role">Travel Advisor · Taylor’d Freedom Travels LLC</p><p className="advisor-intro">I’m Dalena Taylor, owner and independent travel advisor of Taylor’d Freedom Travels LLC affiliated with Atlas Coast Travel Group. As a wife, mom/grandmother, former nurse and passionate traveler, I bring personalized care, attention to detail, and firsthand travel experience to every vacation I plan.</p>
<p className="advisor-intro">My travels have taken me throughout Alaska, the Mediterranean, the Caribbean, Hawaii, and the United States. I love discovering new cultures, experiencing local cuisine, and seeking out unique adventures.</p>
<p className="advisor-intro">I believe every vacation should reflect your interests, travel style, and budget. My goal is to provide exceptional service and thoughtfully curated experiences while helping you explore the world, Taylor’d your way!</p>
<div className="contact-links" id="contact"><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><a href="tel:+16562253636">(656) 225-3636</a>{Object.entries(socialLinks).map(([name,link])=>verifiedHttps(link)&&<a key={name} href={link} target="_blank" rel="noopener noreferrer">{name}</a>)}</div>
<QuoteAction onEmail={onPlan}/></div></Card>
);}

export function Process({onPlan} = {}) {return (
<section className="process" id="process" aria-labelledby="process-title"><div className="process-heading"><div><p className="eyebrow">How it works</p><h2 id="process-title">How we plan your trip.</h2></div></div><ol className="process-steps"><li><span className="step-number">01</span><h3>Find your fit</h3><p>Share your dates, budget and priorities. I’ll help you choose a ship, itinerary or resort that suits your style.</p></li><li><span className="step-number">02</span><h3>Compare the details</h3><p>Consider cabin or room choices, inclusions, extras and the total cost of your trip.</p></li><li><span className="step-number">03</span><h3>Plan with confidence</h3><p>Before you decide, we’ll review availability, payment deadlines, cancellation terms and final inclusions.</p></li></ol></section>
);}

export function PlanningGuide({onPlan} = {}) {return (
<section className="planning-guide" id="planning-guide" aria-labelledby="guide-title"><p className="eyebrow">Travel planning FAQs</p><h2 id="guide-title">What to know before you book.</h2>
<div className="guide-faq">
<Disclosure defaultExpanded={false} title={<> I’m not sure whether to cruise or stay at a resort. </>}> <p>A cruise can suit travelers who want several places with one onboard home base. A resort can suit travelers who want more uninterrupted time in one place. Consider how much touring, sea time and flexibility you enjoy.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> What happens after I request a quote? </>}> <p>Dalena will help you discuss your priorities and compare options. Before booking, confirm the itinerary, inclusions, total price, payment deadlines and supplier terms.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> Does a quote include flights and everything else? </>}> <p>Ask for a clear list of inclusions and exclusions: taxes and fees, flights, transfers, dining, drinks, gratuities and excursions may vary by supplier.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> What about planning fees, changes and cancellations? </>}> <p>Ask Dalena whether a planning fee applies and what service is included before proceeding. Deposit schedules, changes, refunds and cancellation charges depend on the confirmed booking and supplier terms.</p> </Disclosure>
<Disclosure defaultExpanded={false} title={<> Can I discuss mobility, dietary or other requirements? </>}> <p>Ask Dalena how best to discuss your requirements privately. Accessibility and dining arrangements vary by supplier. Do not include medical, payment or identity-document details in the quote form.</p> </Disclosure>
</div></section>
);}

function ResourceCard({ title, description, label, url, category, resourceKey }) {
  const href = verifiedHttps(url);
  if (!href) return null;
  return <Card component="article" elevation={0} className="resource-card" data-resource={resourceKey}>
    <div className="resource-info">{category && <p className="resource-category">{category}</p>}<h3>{title}</h3></div><p className="resource-description">{description}</p>
    <Button component="a" className="secondary" href={href} target="_blank" rel="noopener noreferrer">{label}</Button>
  </Card>;
}

export function Resources({onPlan} = {}) {return (
<section className="planning-guide resources" aria-labelledby="resources-title"><p className="eyebrow">Planning resources</p><h2 id="resources-title">Know before you go.</h2><p className="guide-intro">Check current official requirements for your citizenship and destination before booking.</p><div className="resource-links"><a className="text-link" href="https://travel.state.gov/en/international-travel/planning/checklist.html" target="_blank" rel="noopener noreferrer">U.S. travel-document and destination checklist</a><a className="text-link" href="https://travel.state.gov/en/international-travel/planning/guidance/insurance.html" target="_blank" rel="noopener noreferrer">U.S. State Department travel-insurance guidance</a></div>{verifiedHttps(siteLinks.cruiseGuide) && <div className="resource-grid"><ResourceCard resourceKey="cruiseGuide" category="All cruise types" title="Cruise planning guide" description="Tips for choosing your cruise, cabin and itinerary." label="Open cruise guide" url={siteLinks.cruiseGuide}/></div>}
</section>
);}

export function Testimonials() {const form=verifiedHttps(siteLinks.testimonialForm);return (
<section className="testimonials" id="testimonials" aria-labelledby="testimonials-title"><div><p className="eyebrow">Traveler experiences</p><h2 id="testimonials-title">Share your experience.</h2><p>Have you planned a trip with Dalena? Tell her about your experience. If you would like your testimonial considered for publication, let her know what name you authorize and whether you give permission to share it. Please omit payment, passport or medical details.</p></div><div className="testimonial-action"><Button component="a" className="primary" data-testimonial href={form||testimonialEmail} {...(form?{target:"_blank",rel:"noopener noreferrer"}:{})}>{form?"Share your testimonial":"Email your testimonial"}</Button>{!form&&<p>Opens an email draft for you to review and send.</p>}</div></section>
);}

export function Closing({onPlan} = {}) {return (
<section className="closing"><p className="eyebrow">Ready to start?</p><h2>Let’s plan your next trip.</h2><QuoteAction onEmail={onPlan}/></section>
);}

export function PrivacyInformation({showSavedLink=true} = {}) {return (
<section className="planning-guide privacy-information" aria-labelledby="privacy"><h2 id="privacy" tabIndex={-1}>About your information</h2><p>This website saves your selected travel ideas in your browser. Remove an idea by selecting its heart again in {showSavedLink ? <a href="#saved-ideas">Saved ideas</a> : "Saved ideas"}. You can also clear this site’s saved browser data.</p><p>Online inquiry forms open on myatlasgo.com, an external service with its own information practices. No inquiry is submitted by this website itself. You can <a href="mailto:dalena@taylordfreedomtravels.com">email Dalena</a> or <a href="tel:+16562253636">call (656) 225-3636</a> instead. Please do not include payment details, passport numbers or medical information in an inquiry.</p>{verifiedHttps(siteLinks.testimonialForm)&&<p>Testimonial submissions open on {new URL(siteLinks.testimonialForm).hostname}, an external service with its own information practices.</p>}</section>
);}

export function Footer({siteRoot="./"} = {}) {return (
<footer><div className="footer-top"><a className="brand" href={siteRoot+"#home"}><img className="brand-logo" src={siteRoot+"assets/taylord-logo-144.webp"} srcSet={siteRoot+"assets/taylord-logo-144.webp 144w, "+siteRoot+"assets/taylord-logo-192.webp 192w"} sizes="(max-width: 560px) 48px, (max-width: 850px) 58px, 70px" alt="" width="144" height="144" /><span>Taylor’d<br /><small>FREEDOM TRAVELS</small></span></a><div className="footer-contact"><strong>Taylor’d Freedom Travels LLC</strong><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><a href="tel:+16562253636">(656) 225-3636</a></div><a className="text-link" href={siteRoot+"#privacy"}>About your information</a></div>
<p className="disclosure">I am an independent travel agent affiliated with Atlas Coast Travel Group.<br />Fla. Seller of Travel Ref. No. ST46588 | California CST 2172267-70<br />Washington UBI No. 606214170-001-0001 | Hawaii TAR-7632-0<br />Registration as a seller of travel does not constitute approval by the State of California.</p>
<div className="footer-notice"><p>Photography is for travel inspiration. Itineraries, inclusions and availability are confirmed in your personalized quote.</p></div></footer>
);}
