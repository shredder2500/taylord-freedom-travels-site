import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ThemeProvider, createTheme, StyledEngineProvider,
  Button, IconButton, Card, Dialog, TextField, Checkbox,
  FormControlLabel, Snackbar, Accordion, AccordionSummary, AccordionDetails
} from "@mui/material";
import { Hero, Advisor, Process, PlanningGuide, Resources, Testimonials, PrivacyInformation, Closing, Footer } from "./content.jsx";
import { trips } from "./trips.js";
import { servicePath, serviceRoutes } from "./service-routes.js";
import { QuoteAction } from "./quote-action.jsx";
import { inquiryFor, siteLinks, verifiedHttps } from "./site-config.js";
import { photoVariants, previewPhotoOmissions } from "./photo-variants.js";
import "./style.css";
import "./editorial.css";
import "./visitor.css";
import "./interactions.css";

const theme = createTheme({
  palette: {
    mode: "light", primary: { main: "#215b8e", dark: "#17446b", contrastText: "#fff" },
    background: { default: "#fff8f3", paper: "#fff8f3" },
    text: { primary: "#244c52", secondary: "#3f6468" }, divider: "#b6d1d3",
  },
  typography: { fontFamily: "Montserrat, Arial, sans-serif", fontSize: 16 / 14 * 14, button: { textTransform: "none" } },
  shape: { borderRadius: 6 },
  components: {
    MuiButton: { defaultProps: { disableElevation: true, disableRipple: true }, styleOverrides: { root: { textTransform: "none", minWidth: 0, padding: 0, borderRadius: 0, font: "inherit", letterSpacing: "inherit", color: "inherit" } } },
    MuiIconButton: { defaultProps: { disableRipple: true }, styleOverrides: { root: { font: "inherit", color: "inherit", padding: 0 } } },
    MuiToggleButton: { defaultProps: { disableRipple: true }, styleOverrides: { root: { textTransform: "none", color: "inherit", letterSpacing: "inherit", font: "inherit" } } },
    MuiCard: { styleOverrides: { root: { color: "inherit", backgroundColor: "transparent", boxShadow: "none", overflow: "visible" } } },
    MuiAccordion: { styleOverrides: { root: { color: "inherit", backgroundColor: "transparent", boxShadow: "none" } } },
    MuiAccordionSummary: { defaultProps: { disableRipple: true }, styleOverrides: { root: { font: "inherit", padding: 0, minHeight: 0, color: "inherit" }, content: { margin: 0 } } }
  }
});
const storageKey = "tft-saved-categories-v1";
const serviceId = Object.hasOwn(serviceRoutes, document.body.dataset.service) ? document.body.dataset.service : null;
const siteRoot = serviceId ? "../../" : "./";
const homeLink = fragment => serviceId ? siteRoot + fragment : fragment;
const cards = [
  { id: "ocean", category: "cruise", image: "ocean-card-480.webp", width:480,height:360, alt: "Sunset over the ocean viewed from a cruise balcony", description: "Explore several ports from one comfortable home at sea." },
  { id: "river", category: "cruise", image: "river-card-480.webp", width:480,height:403, alt: "River cruise ship moored beside a waterfront town", description: "Discover historic towns and landscapes at a gentler pace." },
  { id: "yacht", category: "cruise", image: "yacht-card-392.webp", width:392,height:490, alt: "Luxury yacht docked alongside a coastal town", description: "Sail intimate coastal itineraries on smaller ships." },
  { id: "resort", category: "resort", image: "resort-card-480.webp", neutral: "Resort stays", width:480,height:384, alt: "A tropical resort swimming pool with shaded loungers and palm trees", description: "Relax with dining and activities at a resort that fits." },
  { id: "couples", category: "couples", image: "couples-card-480.webp", imageSet: "./assets/couples-card-480.webp 480w, ./assets/couples-card-800.webp 800w", width:480,height:384, alt: "Two people relaxing on a sandy beach as the sun sets over the ocean", description: "A honeymoon, anniversary or simply time for two." },
  {id:"hawaii", category:"destination", image:"hawaii-card-480.webp",width:480,height:384,alt:"A sea turtle resting on a sandy beach in Hawaii",description:"Explore island experiences, beaches and time to unwind."},
  {id:"alaska", category:"destination", image:"alaska-card-480.webp",neutral:"Explore the outdoors",width:480,height:384,alt:"An Alaska glacier descending between mountains toward calm water",description:"Plan scenic adventures, wildlife and time outdoors."},
  {id:"europe", category:"destination", image:"europe-card-480.webp",width:480,height:384,alt:"Historic stone arches of the Colosseum in Rome, Italy",description:"Explore historic cities, coastlines and Mediterranean escapes."}
].map(card=>({...card,image:previewPhotoOmissions.includes(card.id)?null:card.image}));
const photoSrcSet = (id,base="./") => photoVariants[id].map(name=>base+"assets/"+name+" "+name.match(/-(\d+)\.webp$/)[1]+"w").join(", ");
const initialForm = {
  name: "", email: "", occasion: "", style: "Open to ideas", destination: "", when: "Flexible",
  travelers: "2", length: "Not sure yet", departure: "", dates: "", budget: "", priorities: "", includeSaved: false
};
const readSaved = () => {
  try {
    const values = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(values)) return new Set(values.filter(id => Object.hasOwn(trips, id)));
  } catch {}
  return null;
};
const initialSaved = () => readSaved() ?? new Set();
const savedNames = saved => Object.keys(trips).filter(id => saved.has(id)).map(id => trips[id].name);
const shareText = saved => "Travel ideas I’m interested in with Taylor’d Freedom Travels:\n" + Object.keys(trips).filter(id=>saved.has(id)).map(id=>trips[id].name+" — "+new URL(siteRoot+servicePath(id),window.location.href).href).join("\n");
function draftMessage(fields, saved) {
  const entries = [
    ["Trip type", "style"], ["Destination", "destination"], ["When", "when"], ["Travelers", "travelers"],
    ["Trip length", "length"], ["Specific dates", "dates"], ["Departure", "departure"], ["Total trip budget", "budget"],
    ["Occasion", "occasion"], ["Priorities", "priorities"], ["Name", "name"], ["Reply email", "email"]
  ];
  const lines = ["Hello Dalena,", "", "I'd like your help planning a trip.", ""];
  for (const [label, key] of entries) {
    const value = String(fields[key] ?? "").trim();
    if (value) lines.push(label + ": " + value);
  }
  if (fields.includeSaved && saved.size) lines.push("Saved ideas: " + savedNames(saved).join(", "));
  lines.push("", "Thank you!");
  return lines.join("\r\n");
}
const mailto = message => "mailto:dalena@taylordfreedomtravels.com?subject=" + encodeURIComponent("Travel planning inquiry") + "&body=" + encodeURIComponent(message);

function Header({ onPlan, menuRef }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const escape = e => {
      if (e.key === "Escape" && open) {
        setOpen(false);
        menuRef.current?.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open, menuRef]);
  return <header className="site-header" id="home">
    <a className="brand" href={homeLink("#home")} onClick={()=>setOpen(false)} aria-label="Taylor’d Freedom Travels home">
      <img className="brand-logo" src={siteRoot+"assets/taylord-logo-144.webp"} srcSet={siteRoot+"assets/taylord-logo-144.webp 144w, "+siteRoot+"assets/taylord-logo-192.webp 192w"} sizes="(max-width: 560px) 48px, (max-width: 850px) 58px, 70px" width="144" height="144" alt="" />
      <span>Taylor’d<br /><small>FREEDOM TRAVELS</small></span>
    </a>
    <IconButton ref={menuRef} className="menu" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-controls="main-nav" aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">{open ? "×" : "☰"}</span></IconButton>
    <nav id="main-nav" className={open ? "open" : ""} aria-label="Main navigation">
      <a href={homeLink("#discover")} onClick={() => setOpen(false)}>Trips</a>
      <a href={homeLink("#advisor")} onClick={() => setOpen(false)}>Meet Dalena</a>
      <a href={homeLink("#planning-guide")} onClick={() => setOpen(false)}>Planning FAQs</a>
      <a href={homeLink("#contact")} onClick={() => setOpen(false)}>Contact</a>
      <QuoteAction tripId={serviceId} className="nav-cta" onNavigate={()=>setOpen(false)} onEmail={e=>{setOpen(false);onPlan(e);}}/>
    </nav>
  </header>;
}
function Field({ label, name, value, onChange, options, id, type = "text", placeholder, maxLength, min, rows, required, readOnly, autoComplete, error, helperText, inputRef }) {
  const fieldId = id || "quote-" + name;
  const props = { id: fieldId, className: "field-control", name, value, onChange, type, placeholder, required, autoComplete: autoComplete || "off", error, helperText,
    fullWidth: true, variant: "outlined", inputRef, multiline: Boolean(rows), minRows: rows, maxRows: rows,
    slotProps: { htmlInput: { maxLength, min, readOnly, spellCheck: type === "email" ? false : undefined } } };
  return <div className="field">
    <label htmlFor={fieldId}>{label}</label>
    {options ? <TextField {...props} select slotProps={{ select: { native: true, inputProps: { id: fieldId, name, autoComplete: autoComplete || "off" } } }}>
      {options.map(option => {const obj = typeof option === "string" ? { value: option, label: option } : option; return <option key={obj.value} value={obj.value}>{obj.label}</option>;})}
    </TextField> : <TextField {...props} />}
  </div>;
}
function Discovery({ saved, toggleSave, openCompare, announce }) {
  const [filter, setFilter] = useState(() => location.hash === "#saved-ideas" ? "saved" : "all");
  useEffect(() => {
    let previousHash=location.hash;
    const sync=()=>{const next=location.hash;if(next==="#saved-ideas")setFilter("saved");else if(previousHash==="#saved-ideas")setFilter("all");previousHash=next;};
    window.addEventListener("hashchange",sync);return ()=>window.removeEventListener("hashchange",sync);
  }, []);
  const browseAll=()=>{setFilter("all");if(location.hash==="#saved-ideas")history.replaceState(history.state,"","#discover");};
  const savedFilterRef = useRef(null);
  const showSaved = () => { setFilter("saved"); savedFilterRef.current?.focus(); };
  const [showShare, setShowShare] = useState(false);
  const [copyLabel, setCopyLabel] = useState("Copy shortlist");
  const shareRef = useRef(null);
  useEffect(() => { setCopyLabel("Copy shortlist"); if (!saved.size) setShowShare(false); }, [saved]);
  useEffect(() => {
    if (copyLabel === "Copy shortlist") return;
    const timeout = setTimeout(() => setCopyLabel("Copy shortlist"), 2500);
    return () => clearTimeout(timeout);
  }, [copyLabel]);
  function prepareShare() {
    if (!saved.size) return;
    setShowShare(true);
    setCopyLabel("Copy shortlist");
    requestAnimationFrame(() => shareRef.current?.focus());
  }
  const copy = async () => {
    if (!saved.size) return;
    try {
      await navigator.clipboard.writeText(shareText(saved));
      setCopyLabel("Copied!"); announce("Copied to clipboard.");
    } catch {
      shareRef.current?.focus(); shareRef.current?.select();
      setCopyLabel("Text selected — copy it"); announce("Text selected. Use your browser’s Copy command.");
    }
  };
  return <section id="discover" className="discovery" aria-labelledby="discovery-title">
    <div className="section-heading"><div><h2 id="discovery-title">Our travel specialties.</h2></div><div className="discovery-actions"><p>{filter === "saved" ? (saved.size ? "Tap a filled heart to remove it." : "Your shortlist is empty.") : "Tap a heart to save an idea."}</p><Button ref={savedFilterRef} type="button" id="saved-ideas" className="shortlist-filter" aria-pressed={filter === "saved"} aria-controls="trip-cards" onClick={() => {if(filter==="saved")browseAll();else setFilter("saved");}}>Saved ideas (<span id="saved-count">{saved.size}</span>)</Button></div></div>
    <div className="destinations" id="trip-cards" data-filter={filter}>
      {cards.map(card => <React.Fragment key={card.id}>{card.id==="hawaii" && filter==="all" && <h3 className="destination-heading">Destinations to explore.</h3>}<Card component="article" elevation={0} key={card.id} className="destination" data-category={card.category} data-id={card.id} hidden={filter === "saved" && !saved.has(card.id)}>
        <div className={"card-photo"+(!card.image?" text-only-photo":"")}>{card.image?<img src={"./assets/" + card.image} srcSet={photoSrcSet(card.id)} sizes="(max-width: 360px) 88vw, (max-width: 850px) 43vw, 18vw" width={card.width} height={card.height} alt={card.alt} loading="lazy" decoding="async" />:<span className="text-only-label" aria-hidden="true">{card.neutral}</span>}
          <IconButton className="save" aria-label={(saved.has(card.id) ? "Remove " : "Save ") + trips[card.id].name} aria-pressed={saved.has(card.id)} onClick={() => { if (filter === "saved") savedFilterRef.current?.focus(); toggleSave(card.id); }}><span aria-hidden="true">{saved.has(card.id) ? "♥" : "♡"}</span></IconButton>
        </div>
        <div className="card-copy"><h3>{trips[card.id].name}</h3><p className="card-description">{card.description}</p>
        <Button component="a" href={siteRoot+servicePath(card.id)} className="card-open" data-detail={card.id} aria-label={"Explore " + trips[card.id].name}>Explore <span aria-hidden="true">→</span></Button></div>
      </Card></React.Fragment>)}
    </div>
    {filter === "saved" && !saved.size && <div className="shortlist-empty"><p>No saved ideas yet. Explore travel ideas and save the ones that interest you.</p><Button type="button" className="text-link" onClick={() => {browseAll(); savedFilterRef.current?.focus();}}>Browse all trips</Button></div>}
    <div className="inspiration-tools" hidden={!saved.size}><div className="saved-summary"><strong>Your shortlist</strong><span>{saved.size >= 2 ? "Compare or share your favorites." : saved.size === 1 ? "Save one more to compare, or share this idea." : "Save ideas to compare or share."}</span>{saved.size > 0 && filter !== "saved" && <Button type="button" className="text-link shortlist-view" onClick={showSaved}>View saved ideas</Button>}</div><div className="saved-actions"><Button type="button" className="text-link" data-compare hidden={saved.size<2} disabled={saved.size<2} onClick={openCompare}>Compare travel ideas</Button><Button type="button" className="text-link" data-share disabled={!saved.size} onClick={prepareShare}>Share saved ideas</Button></div><div id="share-output" hidden={!showShare || !saved.size}>
        <Field label="Your shortlist" id="share-text" value={shareText(saved)} readOnly rows={4} inputRef={shareRef} />
        <Button type="button" className="secondary" id="copy-share" onClick={copy}>{copyLabel}</Button>
      </div>
    </div>
  </section>;
}

function ServicePage({id,saved,toggleSave,onPlan}) {
  const trip=trips[id];
  const supplier=id==="yacht"?verifiedHttps(siteLinks.ritzCarltonYachtCollection):id==="river"?verifiedHttps(siteLinks.amaWaterways):null;
  const card=cards.find(c=>c.id===id);
  return <article className="service-page" aria-labelledby="service-title">
    <nav aria-label="Breadcrumb" className="service-breadcrumb"><a href={siteRoot+"#discover"}>All travel types</a><span aria-hidden="true"> / </span><span aria-current="page">{trip.name}</span></nav>
    <section className={"service-hero"+(!card.image?" service-hero--text":"")}>
      <div className="service-intro"><p className="eyebrow">Personalized travel planning</p><div className="service-heading"><h1 id="service-title">{trip.name}</h1><IconButton type="button" className="service-save" aria-label={(saved.has(id) ? "Remove " : "Save ") + trip.name + (saved.has(id) ? " from saved ideas" : "")} title={saved.has(id) ? "Remove from saved ideas" : "Save travel style"} aria-pressed={saved.has(id)} onClick={()=>toggleSave(id)}><span aria-hidden="true">{saved.has(id) ? "♥" : "♡"}</span></IconButton></div><p>{trip.intro}</p>
        <div className="service-actions"><QuoteAction tripId={id} id="detail-plan" aria-label={(inquiryFor(id)?"Request a custom quote":"Start planning")+" — discuss "+trip.name+" with Dalena"} onEmail={event=>onPlan(event,id)}/></div>
        <p className="service-contact">Prefer a phone call? <a href="tel:+16562253636">Call (656) 225-3636</a>.</p>
      </div>
      {card.image && <div className="service-image"><img src={siteRoot+"assets/"+card.image} srcSet={photoSrcSet(id,siteRoot)} sizes="(max-width: 760px) calc(100vw - 48px), 50vw" width={card.width||800} height={card.height||640} alt={card.alt}/></div>}
    </section>
    <section className="service-planning" aria-labelledby="service-planning-title"><h2 id="service-planning-title">Plan the details with Dalena.</h2><div className="service-planning-grid">
      {trip.sections.map(([title,copy])=><section key={title}><h3>{title}</h3><p>{copy}</p></section>)}
    </div><div className="service-checks"><h3>What we'll compare before you book</h3><ul>{trip.checks.map(check=><li key={check}>{check}</li>)}</ul></div></section>
    {supplier && <section className="service-supplier"><h2>Explore the cruise line</h2><p>Read about the cruise line directly and talk with Dalena about what fits your plans.</p><Button component="a" className="secondary" href={supplier} target="_blank" rel="noopener noreferrer">{id==="yacht"?"The Ritz-Carlton Yacht Collection":"AmaWaterways"} information</Button></section>}
    <section className="service-next" aria-labelledby="service-next-title"><h2 id="service-next-title">Let's talk about your travel plans.</h2><p>Tell Dalena your dates, priorities and budget. We'll discuss options and confirm details before you decide.</p><QuoteAction tripId={id} onEmail={event=>onPlan(event,id)}/></section>
    <section className="other-services" aria-label="Other travel types"><h2>Other ways to travel</h2><ul>{Object.keys(serviceRoutes).filter(other=>other!==id).map(other=><li key={other}><a href={siteRoot+servicePath(other)}>{trips[other].name}</a></li>)}</ul><a href={siteRoot+"#discover"}>Back to all travel types</a></section>
  </article>;
}
function Comparison({ saved, onPlan, titleRef }) {
  const ids = Object.keys(trips).filter(id => saved.has(id));
  return <><h2 id="compare-title" tabIndex={-1} ref={titleRef}>Compare your travel ideas.</h2>
    <div id="comparison-copy">
      {ids.length >= 2 ? <>
        <p>Compare how each trip might feel and what to ask about before requesting a quote.</p>
        <div className="comparison-grid">{ids.map(id => <Card key={id} component="article" elevation={0} className="comparison-card">
          <h3>{trips[id].name}</h3>
          <p>{trips[id].intro}</p>
          <dl>
            <dt>{trips[id].sections[0][0]}</dt><dd>{trips[id].sections[0][1]}</dd>
            <dt>{trips[id].sections[1][0]}</dt><dd>{trips[id].sections[1][1]}</dd>
            <dt>Check before booking</dt><dd>{trips[id].checks[0]}</dd>
          </dl>
          <QuoteAction tripId={id} className="text-link" aria-label={(inquiryFor(id)?"Request a custom quote":"Start planning")+" — discuss "+trips[id].name+" with Dalena"} onEmail={()=>onPlan(id)}/>
        </Card>)}</div>
      </> : <p>Save at least two trip ideas with the heart buttons first.</p>}
    </div>
    <p className="section-note">Your shortlist stays in this browser.</p>
  </>;
}

function Planner({ fields, setFields, result, setResult, saved, titleRef, announce }) {
  const onlineUrl=inquiryFor(Object.keys(trips).find(id=>trips[id].style===fields.style));
  const [errors, setErrors] = useState({});
  const [moreDetails, setMoreDetails] = useState(false);
  const [copyLabel, setCopyLabel] = useState("Copy draft");
  const resultTitle = useRef(null);
  const destinationRef = useRef(null);
  const travelersRef = useRef(null);
  const quoteRef = useRef(null);
  useEffect(() => {if (result !== null) {resultTitle.current?.focus();setCopyLabel("Copy draft");}}, [result]);
  const formProps = name => ({
    name, value: fields[name], onChange: e => {const value = e.target.value; setFields(prev => ({...prev, [name]: value})); if (errors[name]) setErrors(prev => ({...prev, [name]: undefined}));}
  });
  function submit(event) {
    event.preventDefault();
    const count = Number(fields.travelers);
    if (!Number.isSafeInteger(count) || count < 1) {
      setErrors({travelers: "Please enter a whole, valid number of travelers."});
      travelersRef.current?.focus();
      return;
    }
    setErrors({});
    setResult(draftMessage({...fields, destination: fields.destination.trim() || "Open to suggestions — help me choose", travelers: String(count)}, saved));
  }
  async function copyDraft() {
    try {await navigator.clipboard.writeText(result);setCopyLabel("Copied!");announce("Copied to clipboard.");}
    catch {quoteRef.current?.focus(); quoteRef.current?.select();setCopyLabel("Text selected — copy it");announce("Text selected. Use your browser’s Copy command.");}
  }
  return <>
    <h2 id="plan-title" tabIndex={-1} ref={titleRef}>Plan your trip with Dalena.</h2>
    <p>Tell Dalena about your trip. You’ll review an email draft before sending it.</p>
    {onlineUrl && <p><Button component="a" className="secondary" href={onlineUrl} target="_blank" rel="noopener noreferrer">Use the online inquiry form instead</Button></p>}
    <form id="trip-form" hidden={result !== null} onSubmit={submit}>
      <Field label="What kind of trip?" {...formProps("style")} options={[...Object.values(trips).map(t => t.style), { value: "Open to ideas", label: "I'm open to ideas" }]} />
      <Field label="Destination (optional)" {...formProps("destination")} inputRef={destinationRef} placeholder="Leave blank for ideas" maxLength={200} />
      <div className="form-row form-row--essential"><Field label="When?" {...formProps("when")} options={["Flexible","Next 3 months","3-6 months","6-12 months","More than a year"]}/><Field label="Travelers" {...formProps("travelers")} type="number" min={1} required inputRef={travelersRef} error={Boolean(errors.travelers)} helperText={errors.travelers}/></div>
      <div className="form-row form-row--contact"><Field label="Name (optional)" {...formProps("name")} autoComplete="name" maxLength={120}/><Field label="Email (optional)" {...formProps("email")} type="email" autoComplete="email" maxLength={150}/></div>
      <Accordion expanded={moreDetails} onChange={(_,expanded)=>setMoreDetails(expanded)} disableGutters elevation={0} slotProps={{transition:{unmountOnExit:true,timeout:0}}} className="coastal-accordion quote-more">
        <AccordionSummary id="quote-more-summary" aria-controls="quote-more-content" className="coastal-summary">Add more details (optional)</AccordionSummary>
        <AccordionDetails className="coastal-details" inert={!moreDetails}>
          <Field label="Occasion (optional)" {...formProps("occasion")} placeholder="Anniversary, honeymoon, or simply a getaway" maxLength={160} />
          <div className="form-row"><Field label="Approximate trip length" {...formProps("length")} options={["Not sure yet","3-5 nights","6-8 nights","9-14 nights","15+ nights"]}/><Field label="Departure airport or port (optional)" {...formProps("departure")} placeholder="e.g. XNA or Miami" maxLength={120}/></div>
          <Field label="Specific dates or preferred month (optional)" {...formProps("dates")} placeholder="Approximate dates and flexibility" maxLength={120}/>
          <Field label="Total trip budget (optional)" {...formProps("budget")} placeholder="Amount + currency; include flights or exclude them?" maxLength={120}/>
          <Field label="Your top priorities (optional)" {...formProps("priorities")} placeholder="Quiet beach, a balcony cabin, food, a celebration." maxLength={800} rows={3}/>
          <FormControlLabel className="check-label" control={<Checkbox name="includeSaved" disabled={!saved.size} checked={fields.includeSaved} onChange={e=>setFields(prev=>({...prev, includeSaved:e.target.checked}))} />} label="Include my saved trip categories"/>
        </AccordionDetails>
      </Accordion>
      <p className="form-privacy">Please omit payment, passport, identity or medical details. Quote details stay here until you open or copy the email draft.</p>
      <Button type="submit" className="primary">Prepare email request</Button>
    </form>
    <div id="trip-result" hidden={result === null}>
      <h3 id="result-title" tabIndex={-1} ref={resultTitle}>Review your email draft</h3>
      <p><strong>To:</strong> dalena@taylordfreedomtravels.com<br /><strong>Subject:</strong> Travel planning inquiry</p>
      <Field label="Email message" id="quote-text" value={result || ""} rows={10} readOnly inputRef={quoteRef} />
      <p>Open your email app, review the message and send it to Dalena when you're ready, or copy the draft.</p>
      <div className="result-actions">
        <Button component="a" className="primary" id="email-draft" href={mailto(result || "")}>Open email draft</Button>
        <Button type="button" className="secondary" id="copy-quote" onClick={copyDraft}>{copyLabel}</Button>
        <Button type="button" className="text-link" id="edit-quote" onClick={()=>{setResult(null);requestAnimationFrame(()=>destinationRef.current?.focus());}}>Edit details</Button>
      </div>
    </div>
  </>;
}
// MUI's focus sentinels remain enabled. Repair only the two Tab boundaries
// so a keyboard visitor never lands on an invisible sentinel.
function wrapDialogTab(event) {
  if (event.key !== "Tab" || event.defaultPrevented) return;
  const controls = [...event.currentTarget.querySelectorAll('a[href],button,input:not([type="hidden"]),select,textarea,[tabindex]')]
    .filter(control => control instanceof HTMLElement && control.tabIndex >= 0 &&
      !control.matches(":disabled,[aria-disabled=true]") &&
      !control.closest("[hidden],[aria-hidden=true],[inert]") &&
      control.getClientRects().length > 0 && getComputedStyle(control).visibility === "visible");
  // Keep native/MUI ordering if a future control introduces non-default tab order.
  if (!controls.length || controls.some(control => control.tabIndex > 0)) return;
  const first = controls[0], last = controls[controls.length - 1], active = document.activeElement;
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
function App() {
  const [saved, setSaved] = useState(initialSaved);
  const [modal, setModal] = useState(null);
  const [fields, setFields] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState("");
  const storageWriteFailed = useRef(false);
  const menuRef = useRef(null);
  const titleRef = useRef(null);
  const opener = useRef(null);
  const restoreFocus = useRef(false);
  const announce = useCallback(message => {setNotice(message);}, []);
  // A real service route may change the shortlist while this document is in the
  // browser back/forward cache. Refresh from storage on restoration and changes
  // in other tabs, and base each write on the latest persisted value.
  useEffect(() => {
    const syncSaved = () => {if(storageWriteFailed.current)return;const next=readSaved();if(next!==null)setSaved(next);};
    const onStorage = event => {if(event.key===storageKey || event.key===null)syncSaved();};
    window.addEventListener("pageshow",syncSaved);
    window.addEventListener("storage",onStorage);
    return () => {window.removeEventListener("pageshow",syncSaved);window.removeEventListener("storage",onStorage);};
  },[]);
  // React can mount after the browser's initial fragment-navigation attempt.
  // Resolve the real target after mounting and after same-document navigation.
  useLayoutEffect(() => {
    const navigateFragment = () => {
      const hash = window.location.hash;
      if (!hash) return;
      const target = document.getElementById(hash.slice(1));
      if (!target) return;
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start",behavior:"instant"});
    };
    navigateFragment();
    // Font loading can move late-page targets; preserve the initial fragment
    // only if the visitor hasn't moved the focus or changed the fragment.
    const initialHash = window.location.hash;
    let mounted = true;
    document.fonts.ready.then(() => {
      if (mounted && initialHash && location.hash === initialHash &&
          document.activeElement?.id === initialHash.slice(1)) navigateFragment();
    });
    window.addEventListener("hashchange", navigateFragment);
    return () => {mounted = false;window.removeEventListener("hashchange",navigateFragment);};
  }, []);
  function toggleSave(id) {
    const next = (storageWriteFailed.current ? null : readSaved()) ?? new Set(saved);
    if (next.has(id)) { next.delete(id);announce(trips[id].name + " removed from your saved ideas."); }
    else { next.add(id);announce(trips[id].name + " added to your saved ideas."); }
    setSaved(next);
    try {localStorage.setItem(storageKey,JSON.stringify([...next]));storageWriteFailed.current=false;} catch {storageWriteFailed.current=true;}
  }
  function open(next, event) {
    if (!modal) {restoreFocus.current = false;opener.current = event?.currentTarget || document.activeElement;}
    setNotice("");
    setModal(next);
  }
  function openPlanner(event, id = null) {
    setResult(null);
    setFields(prev => ({...prev, style: id ? trips[id].style : "Open to ideas"}));
    open({type:"planner"}, event);
  }
  const close = () => {restoreFocus.current = true;setNotice("");setModal(null);};
  useLayoutEffect(() => {
    if (modal) {const frame = requestAnimationFrame(() => titleRef.current?.focus());return () => cancelAnimationFrame(frame);}
  }, [modal]);
  function restoreOpenerFocus() {
    if (!restoreFocus.current) return;
    requestAnimationFrame(() => {
      if (!restoreFocus.current) return;
      restoreFocus.current = false;
      if (opener.current instanceof HTMLElement && opener.current.isConnected && opener.current.getClientRects().length) opener.current.focus();
      else if (menuRef.current?.getClientRects().length) menuRef.current.focus();
      opener.current = null;
    });
  }
  const titleId = modal?.type === "comparison" ? "compare-title" : "plan-title";
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header onPlan={event=>openPlanner(event,serviceId)} menuRef={menuRef} />
    <main id="main">
      {serviceId ? <ServicePage id={serviceId} saved={saved} toggleSave={toggleSave} onPlan={openPlanner}/> : <>
      <Hero onPlan={openPlanner}/>
      <Discovery saved={saved} toggleSave={toggleSave} openCompare={e=>{if(saved.size>=2)open({type:"comparison"},e)}} announce={announce}/>
      <Advisor onPlan={openPlanner}/><Testimonials/><Process onPlan={openPlanner}/><PlanningGuide/><Resources/><PrivacyInformation/><Closing onPlan={openPlanner}/>
      </>}
    </main>
    <Footer siteRoot={siteRoot}/>
    <Dialog open={Boolean(modal)} onClose={close} maxWidth={false} scroll="paper" disableRestoreFocus transitionDuration={0} onTransitionExited={restoreOpenerFocus} aria-labelledby={titleId}
      slotProps={{paper:{id:modal?.type || "site-dialog",className:"coastal-dialog",onKeyDown:wrapDialogTab},backdrop:{className:"coastal-backdrop"}}}>
      {modal && <>
        <span id="dialog-status" className="sr-status" role="status" aria-live="polite" aria-atomic="true">{notice}</span>
        <div className="dialog-toolbar"><IconButton type="button" className="close" aria-label={modal.type === "comparison" ? "Close saved ideas" : "Close quote request"} onClick={close}>×</IconButton></div>
        <div className="dialog-body" onFocus={event=>{const target=event.target;if(target instanceof HTMLElement && target.matches(":focus-visible"))target.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});}}>
        {modal.type === "comparison" ? <Comparison titleRef={titleRef} saved={saved} onPlan={id=>openPlanner(null,id)}/>
          : <Planner titleRef={titleRef} fields={fields} setFields={setFields} result={result} setResult={setResult} saved={saved} announce={announce}/>}
        </div>
      </>}
    </Dialog>
    <span id="site-status" className="sr-status" role="status" aria-live="polite" aria-atomic="true">{modal ? "" : notice}</span>
    <Snackbar key={notice} open={Boolean(notice)} message={notice} slotProps={{content:{role:"presentation","aria-hidden":"true"}}} autoHideDuration={3200} onClose={(_,reason)=>{if(reason!=="clickaway")setNotice("");}} anchorOrigin={{vertical:"bottom",horizontal:"center"}} className="coastal-snackbar"/>
  </>;
}
function ContactFallback() {
  return <main className="contact-fallback">
    <img src={siteRoot+"assets/taylord-logo-144.webp"} width="84" height="84" alt=""/>
    <h1>Taylor'd Freedom Travels</h1>
    <p>The interactive page is temporarily unavailable. You can still contact Dalena directly to discuss your trip.</p>
    <p><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><br/><a href="tel:+16562253636">(656) 225-3636</a></p>
    {serviceId ? <a href={siteRoot+"#privacy"}>About your information</a> : <PrivacyInformation showSavedLink={false}/>}
  </main>;
}
class SiteErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <ContactFallback/> : this.props.children; }
}
createRoot(document.getElementById("root")).render(<SiteErrorBoundary><StyledEngineProvider injectFirst><ThemeProvider theme={theme}><App/></ThemeProvider></StyledEngineProvider></SiteErrorBoundary>);
