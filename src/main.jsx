import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ThemeProvider, createTheme, StyledEngineProvider,
  Button, IconButton, Card, Dialog, TextField, Checkbox,
  FormControlLabel, ToggleButton, ToggleButtonGroup, Snackbar, Accordion, AccordionSummary, AccordionDetails
} from "@mui/material";
import { Hero, Advisor, Process, PlanningGuide, Resources, Closing, Footer } from "./content.jsx";
import { trips } from "./trips.js";
import { QuoteAction, quoteUrl } from "./quote-action.jsx";
import "./style.css";
import "./editorial.css";
import "./visitor.css";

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
const cards = [
  { id: "ocean", category: "cruise", image: "ocean-card-480.webp", imageSet: "./assets/ocean-card-480.webp 480w, ./assets/ocean-card-800.webp 800w", alt: "Ocean cruise ship and small sailboat on calm blue sea", description: "Explore several ports from one comfortable home at sea." },
  { id: "river", category: "cruise", image: "river-card-480.webp", imageSet: "./assets/river-card-480.webp 480w, ./assets/river-card-800.webp 800w", alt: "River cruise vessels on the Danube beside a historic European waterfront", description: "Discover historic towns and landscapes at a gentler pace." },
  { id: "yacht", category: "cruise", image: "yacht-card-480.webp", imageSet: "./assets/yacht-card-480.webp 480w, ./assets/yacht-card-800.webp 800w", alt: "Motor yacht cruising across deep blue ocean, viewed from above", description: "Sail intimate coastal itineraries on smaller ships." },
  { id: "resort", category: "resort", image: "resort-card-480.webp", imageSet: "./assets/resort-card-480.webp 480w, ./assets/resort-card-800.webp 800w", alt: "A tropical resort swimming pool with palm trees and ocean at golden hour", description: "Relax with dining and activities at a resort that fits." },
  { id: "couples", category: "couples", image: "couples-card-480.webp", imageSet: "./assets/couples-card-480.webp 480w, ./assets/couples-card-800.webp 800w", alt: "Two empty wooden beach chairs facing the ocean at golden hour", description: "A honeymoon, anniversary or simply time for two." }
];
const initialForm = {
  name: "", email: "", occasion: "", style: "Open to ideas", destination: "", when: "Flexible",
  travelers: "2", length: "Not sure yet", departure: "", dates: "", budget: "", priorities: "", includeSaved: false
};
const initialSaved = () => {
  try {
    const values = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (Array.isArray(values)) return new Set(values.filter(id => Object.hasOwn(trips, id)));
  } catch {}
  return new Set();
};
const savedNames = saved => Object.keys(trips).filter(id => saved.has(id)).map(id => trips[id].name);
const shareText = saved => "My travel shortlist: " + (savedNames(saved).join(", ") || "still exploring") + ". I'm exploring ideas with Taylor’d Freedom Travels. These are inspiration, not a confirmed itinerary.";
function draftMessage(fields, saved) {
  const entries = [
    ["Trip type", "style"], ["Destination", "destination"], ["When", "when"], ["Travelers", "travelers"],
    ["Trip length", "length"], ["Specific dates", "dates"], ["Departure", "departure"], ["Total trip budget", "budget"],
    ["Occasion", "occasion"], ["Priorities", "priorities"], ["Name", "name"], ["Reply email", "email"]
  ];
  const lines = ["Hello Dalena,", "", "I'd like to discuss a personalized travel quote.", ""];
  for (const [label, key] of entries) {
    const value = String(fields[key] ?? "").trim();
    if (value) lines.push(label + ": " + value);
  }
  if (fields.includeSaved && saved.size) lines.push("Saved ideas: " + savedNames(saved).join(", "));
  lines.push("", "Thank you!");
  return lines.join("\r\n");
}
const mailto = message => "mailto:dalena@taylordfreedomtravels.com?subject=" + encodeURIComponent("Travel quote request") + "&body=" + encodeURIComponent(message);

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
    <a className="brand" href="#home" aria-label="Taylor’d Freedom Travels home">
      <img className="brand-logo" src="./assets/taylord-logo-144.webp" srcSet="./assets/taylord-logo-144.webp 144w, ./assets/taylord-logo-192.webp 192w" sizes="(max-width: 560px) 48px, (max-width: 850px) 58px, 70px" width="70" height="70" alt="" />
      <span>Taylor’d<br /><small>FREEDOM TRAVELS</small></span>
    </a>
    <IconButton ref={menuRef} className="menu" type="button" aria-label={open ? "Close navigation" : "Open navigation"} aria-controls="main-nav" aria-expanded={open} onClick={() => setOpen(!open)}><span aria-hidden="true">☰</span></IconButton>
    <nav id="main-nav" className={open ? "open" : ""} aria-label="Main navigation">
      <a href="#discover" onClick={() => setOpen(false)}>Trips</a>
      <a href="#advisor" onClick={() => setOpen(false)}>Meet Dalena</a>
      <a href="#planning-guide" onClick={() => setOpen(false)}>Planning FAQs</a>
      <QuoteAction className="nav-cta" onNavigate={()=>setOpen(false)} onEmail={e=>{setOpen(false);onPlan(e);}}/>
    </nav>
  </header>;
}
function Field({ label, name, value, onChange, options, id, type = "text", placeholder, maxLength, min, rows, required, readOnly, autoComplete, error, helperText, inputRef }) {
  const fieldId = id || "quote-" + name;
  const props = { id: fieldId, className: "field-control", name, value, onChange, type, placeholder, required, autoComplete, error, helperText,
    fullWidth: true, variant: "outlined", inputRef, multiline: Boolean(rows), minRows: rows, maxRows: rows,
    slotProps: { htmlInput: { maxLength, min, readOnly } } };
  return <div className="field">
    <label htmlFor={fieldId}>{label}</label>
    {options ? <TextField {...props} select slotProps={{ select: { native: true, inputProps: { id: fieldId, name } } }}>
      {options.map(option => {const obj = typeof option === "string" ? { value: option, label: option } : option; return <option key={obj.value} value={obj.value}>{obj.label}</option>;})}
    </TextField> : <TextField {...props} />}
  </div>;
}
function Discovery({ saved, toggleSave, openDetails, openCompare, announce }) {
  const [filter, setFilter] = useState("all");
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
    <div className="section-heading"><div><h2 id="discovery-title">Find your kind of getaway.</h2></div><div className="discovery-actions"><p>{filter === "saved" ? (saved.size ? "Tap a filled heart to remove it." : "Your shortlist is empty.") : "Tap a heart on any trip to save it."}</p><Button ref={savedFilterRef} type="button" className="shortlist-filter" aria-pressed={filter === "saved"} aria-controls="trip-cards" onClick={() => setFilter(filter === "saved" ? "all" : "saved")}>Saved ideas (<span id="saved-count">{saved.size}</span>)</Button></div></div>
    <ToggleButtonGroup exclusive value={filter} className="filters" aria-label="Filter inspiration" onChange={(_, next) => {if (next) setFilter(next);}}>
      {[["all","All inspiration"],["cruise","Cruises"],["resort","All-inclusives"],["couples","Couples’ trips"]].map(([value, name]) => <ToggleButton key={value} value={value} data-filter={value}>{name}</ToggleButton>)}
    </ToggleButtonGroup>
    <div className="destinations" id="trip-cards" data-filter={filter}>
      {cards.map(card => <Card component="article" elevation={0} key={card.id} className="destination" data-category={card.category} data-id={card.id} hidden={filter === "saved" ? !saved.has(card.id) : filter !== "all" && filter !== card.category}>
        <div className="card-photo"><img src={"./assets/" + card.image} srcSet={card.imageSet} sizes={card.imageSet ? "(max-width: 360px) 88vw, (max-width: 850px) 43vw, (max-width: 1120px) 29vw, 18vw" : undefined} alt={card.alt} loading="lazy" decoding="async" />
          <IconButton className="save" aria-label={(saved.has(card.id) ? "Remove " : "Save ") + trips[card.id].name} aria-pressed={saved.has(card.id)} onClick={() => { if (filter === "saved") savedFilterRef.current?.focus(); toggleSave(card.id); }}><span aria-hidden="true">{saved.has(card.id) ? "♥" : "♡"}</span></IconButton>
        </div>
        <div className="card-copy"><h3>{trips[card.id].name}</h3><p className="card-description">{card.description}</p>
        <Button type="button" className="card-open" data-detail={card.id} aria-label={"Explore " + trips[card.id].name} onClick={e => openDetails(card.id, e)}>Explore <span aria-hidden="true">→</span></Button></div>
      </Card>)}
    </div>
    {filter === "saved" && !saved.size && <div className="shortlist-empty"><p>No saved ideas yet. Explore trips and save the ones you like.</p><Button type="button" className="text-link" onClick={() => {setFilter("all"); savedFilterRef.current?.focus();}}>Browse all trips</Button></div>}
    <div className="inspiration-tools"><div className="saved-summary"><strong>Your shortlist</strong><span>{saved.size >= 2 ? "Compare or share your favorites." : saved.size === 1 ? "Save one more to compare, or share this idea." : "Save ideas to compare or share."}</span>{saved.size > 0 && filter !== "saved" && <Button type="button" className="text-link shortlist-view" onClick={showSaved}>View saved ideas</Button>}</div><div className="saved-actions"><Button type="button" className="text-link" data-compare disabled={saved.size<2} onClick={openCompare}>Compare</Button><Button type="button" className="text-link" data-share disabled={!saved.size} onClick={prepareShare}>Share shortlist</Button></div><div id="share-output" hidden={!showShare || !saved.size}>
        <Field label="Your shortlist" id="share-text" value={shareText(saved)} readOnly rows={4} inputRef={shareRef} />
        <Button type="button" className="secondary" id="copy-share" onClick={copy}>{copyLabel}</Button>
      </div>
    </div>
    <p className="section-note">Trip ideas are for inspiration. Dalena will confirm availability and inclusions for your trip.</p>
  </section>;
}

function Detail({ id, onPlan, titleRef }) {
  const trip = trips[id];
  return <>
    <p className="eyebrow">A little inspiration</p>
    <h2 id="detail-title" tabIndex={-1} ref={titleRef}>{trip.name}</h2>
    <div id="detail-copy">
      <p>{trip.intro}</p><div className="detail-quote"><QuoteAction id="detail-plan" onEmail={()=>onPlan(id)}>Request a quote for this trip</QuoteAction></div><p className="detail-example">Example concept: {trip.example}</p>
      <div className="detail-grid">
        {trip.sections.map(([title, copy]) => <section key={title}><h3>{title}</h3><p>{copy}</p></section>)}
        <section><h3>Before choosing</h3><ul>{trip.checks.map(check => <li key={check}>{check}</li>)}</ul></section>
      </div>
    </div>
    <p className="section-note">Your advisor will confirm itinerary options, inclusions and availability in your personalized quote.</p>

  </>;
}
function Comparison({ saved, onPlan, titleRef }) {
  const ids = Object.keys(trips).filter(id => saved.has(id));
  return <><h2 id="compare-title" tabIndex={-1} ref={titleRef}>Your saved directions.</h2>
    <div id="comparison-copy">
      {ids.length >= 2 ? <>
        <p>Compare how each trip might feel and what to ask about before requesting a quote.</p>
        <div className="comparison-grid">{ids.map(id => <Card key={id} component="article" elevation={0} className="comparison-card">
          <h3>{trips[id].name}</h3>
          <p>{trips[id].intro}</p>
          <dl>
            <dt>Typical pace</dt><dd>{trips[id].sections[0][1]}</dd>
            <dt>Choices to consider</dt><dd>{trips[id].sections[1][1]}</dd>
            <dt>Check before booking</dt><dd>{trips[id].checks[0]}</dd>
          </dl>
          <QuoteAction className="text-link" aria-label={"Request a quote for " + trips[id].name} onEmail={()=>onPlan(id)}/>
        </Card>)}</div>
      </> : <p>Save at least two trip ideas with the heart buttons first.</p>}
    </div>
    <p className="section-note">Your shortlist stays in this browser.</p>
  </>;
}

function Planner({ fields, setFields, result, setResult, saved, titleRef, announce }) {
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
    <h2 id="plan-title" tabIndex={-1} ref={titleRef}>Request your personal quote.</h2>
    <p>Tell Dalena about your trip. You’ll review an email draft before sending it.</p>
    {quoteUrl && <p><Button component="a" className="secondary" href={quoteUrl} target="_blank" rel="noopener noreferrer">Use the online inquiry form instead</Button></p>}
    <form id="trip-form" hidden={result !== null} onSubmit={submit}>
      <Field label="What kind of trip?" {...formProps("style")} options={[...Object.values(trips).map(t => t.style), { value: "Open to ideas", label: "I'm open to ideas" }]} />
      <Field label="Destination (optional)" {...formProps("destination")} inputRef={destinationRef} placeholder="Leave blank for ideas" maxLength={200} />
      <div className="form-row form-row--essential"><Field label="When?" {...formProps("when")} options={["Flexible","Next 3 months","3-6 months","6-12 months","More than a year"]}/><Field label="Travelers" {...formProps("travelers")} type="number" min={1} required inputRef={travelersRef} error={Boolean(errors.travelers)} helperText={errors.travelers}/></div>
      <div className="form-row form-row--contact"><Field label="Name (optional)" {...formProps("name")} autoComplete="name" maxLength={120}/><Field label="Email (optional)" {...formProps("email")} type="email" autoComplete="email" maxLength={150}/></div>
      <Accordion expanded={moreDetails} onChange={(_,expanded)=>setMoreDetails(expanded)} disableGutters elevation={0} slotProps={{transition:{unmountOnExit:true}}} className="coastal-accordion quote-more">
        <AccordionSummary id="quote-more-summary" aria-controls="quote-more-content" className="coastal-summary">Add more details (optional)</AccordionSummary>
        <AccordionDetails className="coastal-details">
          <Field label="Occasion (optional)" {...formProps("occasion")} placeholder="Anniversary, honeymoon, or simply a getaway" maxLength={160} />
          <div className="form-row"><Field label="Approximate trip length" {...formProps("length")} options={["Not sure yet","3-5 nights","6-8 nights","9-14 nights","15+ nights"]}/><Field label="Departure airport or port (optional)" {...formProps("departure")} placeholder="e.g. XNA or Miami" maxLength={120}/></div>
          <Field label="Specific dates or preferred month (optional)" {...formProps("dates")} placeholder="Approximate dates and flexibility" maxLength={120}/>
          <Field label="Total trip budget (optional)" {...formProps("budget")} placeholder="Amount + currency; include flights or exclude them?" maxLength={120}/>
          <Field label="Your top priorities (optional)" {...formProps("priorities")} placeholder="Quiet beach, a balcony cabin, food, a celebration." maxLength={800} rows={3}/>
          <FormControlLabel className="check-label" control={<Checkbox name="includeSaved" disabled={!saved.size} checked={fields.includeSaved} onChange={e=>setFields(prev=>({...prev, includeSaved:e.target.checked}))} />} label="Include my saved trip categories"/>
        </AccordionDetails>
      </Accordion>
      <p className="form-privacy">Please omit payment, passport, identity or medical details. Quote details stay here until you open or copy the email draft.</p>
      <Button type="submit" className="primary">Preview my quote request</Button>
    </form>
    <div id="trip-result" hidden={result === null}>
      <h3 id="result-title" tabIndex={-1} ref={resultTitle}>Review your email draft</h3>
      <p><strong>To:</strong> dalena@taylordfreedomtravels.com<br /><strong>Subject:</strong> Travel quote request</p>
      <Field label="Email message" id="quote-text" value={result || ""} rows={10} readOnly inputRef={quoteRef} />
      <p>This is a draft, not a submitted request. Open your email app, review the message and choose Send yourself, or copy the draft to use elsewhere.</p>
      <div className="result-actions">
        <Button component="a" className="primary" id="email-draft" href={mailto(result || "")}>Open email draft</Button>
        <Button type="button" className="secondary" id="copy-quote" onClick={copyDraft}>{copyLabel}</Button>
        <Button type="button" className="text-link" id="edit-quote" onClick={()=>{setResult(null);requestAnimationFrame(()=>destinationRef.current?.focus());}}>Edit details</Button>
      </div>
    </div>
  </>;
}
function App() {
  const [saved, setSaved] = useState(initialSaved);
  const [modal, setModal] = useState(null);
  const [fields, setFields] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState("");
  const menuRef = useRef(null);
  const titleRef = useRef(null);
  const opener = useRef(null);
  const restoreFocus = useRef(false);
  const announce = useCallback(message => {setNotice(message);}, []);
  function toggleSave(id) {
    const next = new Set(saved);
    if (next.has(id)) { next.delete(id);announce("Removed from your saved ideas."); }
    else { next.add(id);announce("Added to your saved ideas."); }
    setSaved(next);
    try {localStorage.setItem(storageKey,JSON.stringify([...next]));} catch {}
  }
  function open(next, event) {
    if (!modal) {restoreFocus.current = false;opener.current = event?.currentTarget || document.activeElement;}
    setModal(next);
  }
  function openPlanner(event, id = null) {
    setResult(null);
    setFields(prev => ({...prev, style: id ? trips[id].style : "Open to ideas"}));
    open({type:"planner"}, event);
  }
  const close = () => {restoreFocus.current = true;setModal(null);};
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
  const titleId = modal?.type === "detail" ? "detail-title" : modal?.type === "comparison" ? "compare-title" : "plan-title";
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <Header onPlan={openPlanner} menuRef={menuRef} />
    <main id="main">
      <Hero onPlan={openPlanner}/>
      <Discovery saved={saved} toggleSave={toggleSave} openDetails={(id,e)=>open({type:"detail",id},e)} openCompare={e=>{if(saved.size>=2)open({type:"comparison"},e)}} announce={announce}/>
      <Advisor onPlan={openPlanner}/><Process onPlan={openPlanner}/><PlanningGuide/><Resources/><Closing onPlan={openPlanner}/>
    </main>
    <Footer/>
    <Dialog open={Boolean(modal)} onClose={close} maxWidth={false} scroll="paper" disableRestoreFocus transitionDuration={0} onTransitionExited={restoreOpenerFocus} aria-labelledby={titleId}
      slotProps={{paper:{id:modal?.type || "site-dialog",className:"coastal-dialog"},backdrop:{className:"coastal-backdrop"}}}>
      {modal && <>
        <div className="dialog-close-bar"><IconButton type="button" className="close" aria-label={modal.type === "detail" ? "Close trip details" : modal.type === "comparison" ? "Close saved ideas" : "Close quote request"} onClick={close}>×</IconButton></div>
        {modal.type === "detail" ? <Detail id={modal.id} titleRef={titleRef} onPlan={id=>openPlanner(null,id)}/>
          : modal.type === "comparison" ? <Comparison titleRef={titleRef} saved={saved} onPlan={id=>openPlanner(null,id)}/>
          : <Planner titleRef={titleRef} fields={fields} setFields={setFields} result={result} setResult={setResult} saved={saved} announce={announce}/>}
      </>}
    </Dialog>
    <Snackbar open={Boolean(notice)} message={notice} autoHideDuration={3200} onClose={()=>setNotice("")} anchorOrigin={{vertical:"bottom",horizontal:"center"}} className="coastal-snackbar"/>
  </>;
}
function ContactFallback() {
  return <main className="contact-fallback">
    <img src="./assets/taylord-logo-144.webp" width="84" height="84" alt=""/>
    <h1>Taylor'd Freedom Travels</h1>
    <p>The interactive page is temporarily unavailable. You can still contact Dalena directly to discuss your trip.</p>
    <p><a href="mailto:dalena@taylordfreedomtravels.com">dalena@taylordfreedomtravels.com</a><br/><a href="tel:+16562253636">(656) 225-3636</a></p>
  </main>;
}
class SiteErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <ContactFallback/> : this.props.children; }
}
createRoot(document.getElementById("root")).render(<SiteErrorBoundary><StyledEngineProvider injectFirst><ThemeProvider theme={theme}><App/></ThemeProvider></StyledEngineProvider></SiteErrorBoundary>);
