"use strict";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const trips = {
  ocean: {
    name: "Ocean cruises", style: "Ocean cruise",
    intro: "Explore several ports while keeping one home base on board. The right ship and route matter as much as the destination.",
    example: "A Caribbean voyage mixing port visits and sea days. Compare cabin position and balcony priorities, and ask about seasonal weather.",
    sections: [
      ["Imagine the rhythm", "A sea day to settle in, a port day to explore, and time together over dinner."],
      ["Choices to discuss", "Large-ship entertainment or a quieter atmosphere; balcony or interior cabin; departure port and time at sea."],
      ["Questions for your quote", "Where would you like to sail? Do you prefer guided excursions or independent time ashore?"],
    ],
    checks: ["Compare fare inclusions, dining, drinks, Wi-Fi and gratuities.", "Allow for transfers, excursions and any pre-cruise hotel.", "Review passport, visa and cancellation requirements."]
  },
  river: {
    name: "River cruises", style: "River cruise",
    intro: "A slower way to connect with towns, scenery and regional culture, with the river shaping each day.",
    example: "A Rhine journey alternating guided town walks and relaxed sailing. Discuss walking pace and seasonal river conditions.",
    sections: [
      ["Imagine the rhythm", "Morning views from the river, a historic town tour, then an evening aboard."],
      ["Choices to discuss", "Region and season; guided touring versus independent exploring; cabin location and comfortable walking pace."],
      ["Questions for your quote", "Do you prefer art, food, history or scenery? Would you like extra nights before or after the cruise?"],
    ],
    checks: ["Confirm excursion pace, accessibility and included transfers.", "Compare drinks, gratuities and shore activities.", "Water levels can affect routes; review itinerary-change terms."]
  },
  yacht: {
    name: "Luxury yacht cruises", style: "Luxury yacht cruise",
    intro: "Consider an intimate smaller-ship setting with an emphasis on the voyage itself. Yacht experiences vary, so compare the details.",
    example: "A Mediterranean coastal escape with relaxed harbor days. Compare suite layouts, tender access and seasonal operating schedules.",
    sections: [
      ["Imagine the rhythm", "A relaxed morning on deck, time in a coastal harbor, and an unhurried evening together."],
      ["Choices to discuss", "Sailing or motor yacht; suite layout; atmosphere; expedition activities versus relaxation."],
      ["Questions for your quote", "What does luxury mean to you: privacy, service, food or flexibility? How do you feel about motion at sea?"],
    ],
    checks: ["Verify actual ship facilities and accessibility.", "Check which activities, transfers, drinks and gratuities are included.", "Review luggage limits, cancellation terms and weather policies."]
  },
  resort: {
    name: "All-inclusives", style: "All-inclusive getaway",
    intro: "Trade daily logistics for more time together. The best fit starts with the atmosphere you want, not simply the all-inclusive label.",
    example: "A Caribbean retreat with relaxed resort days, a beach or pool afternoon and an optional outing.",
    sections: [
      ["Imagine the rhythm", "Breakfast without a rush, a beach or pool afternoon, and dinner together."],
      ["Choices to discuss", "Adults-only or family-friendly; quiet retreat or lively resort; room category and dining preferences."],
      ["Questions for your quote", "Is beach swimming, a great pool, dining or easy airport access most important?"],
    ],
    checks: ["Check premium dining, drinks, activities and room-service inclusions.", "Budget separately for flights, transfers and excursions unless included.", "Review seasonal weather, beach conditions and booking terms."]
  },
  couples: {
    name: "Couples’ trips", style: "Couples’ escape",
    intro: "Make time for just the two of you. A trip for a special celebration or a simple escape can be tailored around your shared interests.",
    example: "A relaxed coastal getaway with time to discover local culture, enjoy meals together and unwind.",
    sections: [
      ["Imagine the rhythm", "An unhurried morning, a shared adventure or a quiet afternoon, and a dinner worth remembering."],
      ["Choices to discuss", "Cruise or land getaway; beach, city or countryside; privacy, dining and activities."],
      ["Questions for your quote", "Is this a honeymoon, anniversary or just time away? What do you most enjoy doing together?"],
    ],
    checks: ["Decide which experiences matter most to both travelers.", "Compare travel time and total cost, including extras.", "Confirm room details and any special-occasion arrangements."]
  }
};
const storageKey = "tft-saved-categories-v1";
let saved = new Set();
try {
  const items = JSON.parse(localStorage.getItem(storageKey) || "[]");
  if (Array.isArray(items)) saved = new Set(items.filter(id => Object.hasOwn(trips, id)));
} catch { /* Browser-local storage can be unavailable; this visit still works. */ }

const nav = $("#main-nav");
const menu = $(".menu");
function closeMenu() {
  nav.classList.remove("open");
  menu.setAttribute("aria-expanded", "false");
  menu.setAttribute("aria-label", "Open navigation");
}
menu.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
$$("nav a, nav button").forEach(item => item.addEventListener("click", closeMenu));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    closeMenu();
    menu.focus();
  }
});
let opener = null;
function openDialog(id) {
  const current = $("dialog[open]");
  if (!current) opener = document.activeElement;
  else current.close();
  const next = $(id);
  next.showModal();
  next.querySelector("h2")?.focus();
}
$$(".close").forEach(button => button.addEventListener("click", () => button.closest("dialog").close()));
$$("dialog").forEach(dialog => {
  dialog.addEventListener("close", () => {
    if (!$("dialog[open]")) {
      if (opener instanceof HTMLElement && opener.isConnected) {
        if (opener.getClientRects().length) opener.focus();
        else if (menu.getClientRects().length) menu.focus();
      }
      opener = null;
    }
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

$$("[data-filter]").forEach(button => button.addEventListener("click", () => {
  const filter = button.dataset.filter;
  $$("[data-filter]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
  $$(".destination").forEach(card => { card.hidden = filter !== "all" && filter !== card.dataset.category; });
}));
let timer;
function announce(message) {
  const toast = $(".toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove("show"), 3200);
}
function names() { return Object.keys(trips).filter(id => saved.has(id)).map(id => trips[id].name); }
function syncSaved() {
  $$(".destination").forEach(card => {
    const id = card.dataset.id;
    const button = card.querySelector(".save");
    const present = saved.has(id);
    button.setAttribute("aria-pressed", String(present));
    button.setAttribute("aria-label", (present ? "Remove " : "Save ") + trips[id].name);
    button.querySelector("span").textContent = present ? "♥" : "♡";
  });
  $("#saved-count").textContent = String(saved.size);
  if (!$("#share-output").hidden) generateShare();
}
$$(".save").forEach(button => button.addEventListener("click", () => {
  const id = button.closest(".destination").dataset.id;
  if (saved.has(id)) {
    saved.delete(id);
    announce("Removed from your saved ideas.");
  } else {
    saved.add(id);
    announce("Added to your saved ideas.");
  }
  try { localStorage.setItem(storageKey, JSON.stringify([...saved])); } catch {}
  syncSaved();
}));
syncSaved();

function textNode(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}
let detailId = null;
$$("[data-detail]").forEach(button => button.addEventListener("click", () => {
  detailId = button.dataset.detail;
  const trip = trips[detailId];
  $("#detail-title").textContent = trip.name;
  const box = $("#detail-copy");
  const grid = document.createElement("div");
  grid.className = "detail-grid";
  for (const [title, copy] of trip.sections) {
    const section = document.createElement("section");
    section.append(textNode("h3", title), textNode("p", copy));
    grid.append(section);
  }
  const before = document.createElement("section");
  const list = document.createElement("ul");
  trip.checks.forEach(check => list.append(textNode("li", check)));
  before.append(textNode("h3", "Before choosing"), list);
  grid.append(before);
  box.replaceChildren(textNode("p", "Example concept: " + trip.example, "detail-example"), textNode("p", trip.intro), grid);
  openDialog("#detail");
}));
$("[data-compare]").addEventListener("click", () => {
  const box = $("#comparison-copy");
  box.replaceChildren();
  for (const id of Object.keys(trips).filter(id => saved.has(id))) {
    box.append(textNode("h3", trips[id].name), textNode("p", trips[id].intro));
    const button = textNode("button", "Request a quote for " + trips[id].name, "text-link");
    button.type = "button";
    button.addEventListener("click", () => openPlanner(id));
    box.append(button);
  }
  if (!saved.size) box.append(textNode("p", "Save a few ideas with the heart buttons first, then compare them here."));
  openDialog("#comparison");
});
function generateShare() {
  $("#share-text").value = "My travel shortlist: " + (names().join(", ") || "still exploring") + ". I'm exploring ideas with Taylor’d Freedom Travels. These are inspiration, not a confirmed itinerary.";
}
$("[data-share]").addEventListener("click", () => {
  $("#share-output").hidden = false;
  generateShare();
  $("#share-text").focus();
});
async function copyText(field, button) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(field.value);
    button.textContent = "Copied!";
    setTimeout(() => { button.textContent = field.id === "quote-text" ? "Copy draft" : "Copy shortlist"; }, 2500);
    announce("Copied to clipboard.");
  } catch {
    field.focus();
    field.select();
    button.textContent = "Text selected — copy it";
    announce("Text selected. Use your browser’s Copy command.");
  }
}
$("#copy-share").addEventListener("click", event => copyText($("#share-text"), event.currentTarget));

const form = $("#trip-form");
function openPlanner(id = null) {
  form.hidden = false;
  $("#trip-result").hidden = true;
  form.elements.style.value = id ? trips[id].style : "Open to ideas";
  openDialog("#planner");
}
$$("[data-plan]").forEach(button => button.addEventListener("click", () => openPlanner()));
$("#detail-plan").addEventListener("click", () => openPlanner(detailId));
form.addEventListener("submit", event => {
  event.preventDefault();
  const f = new FormData(form);
  const get = name => String(f.get(name) || "").trim();
  const lines = [
    "Hello Dalena,", "",
    "I'd like to discuss a personalized travel quote.", "",
    ["Trip type", "style"], ["Destination", "destination"], ["When", "when"], ["Travelers", "travelers"], ["Trip length", "length"],
    ["Specific dates", "dates"], ["Departure", "departure"], ["Total trip budget", "budget"], ["Occasion", "occasion"],
    ["Priorities", "priorities"], ["Name", "name"], ["Reply email", "email"]
  ].map(item => Array.isArray(item) ? (get(item[1]) ? item[0] + ": " + get(item[1]) : null) : item).filter(item => item !== null);
  if (f.has("includeSaved") && saved.size) lines.push("Saved ideas: " + names().join(", "));
  lines.push("", "Thank you!");
  const message = lines.join("\r\n");
  $("#quote-text").value = message;
  $("#email-draft").href = "mailto:dalena@taylordfreedomtravels.com?subject=" + encodeURIComponent("Travel quote request") + "&body=" + encodeURIComponent(message);
  form.hidden = true;
  $("#trip-result").hidden = false;
  $("#result-title").focus();
});
$("#copy-quote").addEventListener("click", event => copyText($("#quote-text"), event.currentTarget));
$("#edit-quote").addEventListener("click", () => {
  $("#trip-result").hidden = true;
  form.hidden = false;
  form.elements.destination.focus();
});
