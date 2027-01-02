export const trips = {
  ocean: {
    name: "Ocean cruises", style: "Ocean cruise",
    intro: "Explore several ports while keeping one home base on board. The right ship and route matter as much as the destination.",
    sections: [
      ["Ship and itinerary", "Choose between larger ships with more entertainment and quieter ships with fewer passengers. Compare port time, sea days and departure ports."],
      ["Cabin and fare", "Compare cabin location, balcony versus interior accommodation, dining, drinks and the fare conditions that matter to you."],
      ["Time ashore", "Decide whether guided excursions or independent port exploration fit your preferred pace, and whether to add nights before or after sailing."],
    ],
    checks: ["Compare fare inclusions, dining, drinks, Wi-Fi and gratuities.", "Allow for transfers, excursions and any pre-cruise hotel.", "Review passport, visa and cancellation requirements."]
  },
  river: {
    name: "River cruises", style: "River cruise",
    intro: "A slower way to connect with towns, scenery and regional culture, with the river shaping each day.",
    sections: [
      ["River and region", "Choose the region, season and mix of towns, history, food and scenery you most want to explore."],
      ["Excursion pace", "Compare guided walking tours, independent time, mobility requirements and cabin location. Ask which shore activities and transfers are included."],
      ["Itinerary flexibility", "Discuss how much sailing versus time on land you prefer, and review how water levels can affect routes and itinerary changes."],
    ],
    checks: ["Confirm excursion pace, accessibility and included transfers.", "Compare drinks, gratuities and shore activities.", "Water levels can affect routes; review itinerary-change terms."]
  },
  yacht: {
    name: "Luxury yacht cruises", style: "Luxury yacht cruise",
    intro: "Consider an intimate smaller-ship setting with an emphasis on the voyage itself. Yacht experiences vary, so compare the details.",
    sections: [
      ["Vessel and ports", "Compare sailing and motor yachts, smaller-ship atmosphere, coastal ports and how the vessel reaches shore."],
      ["Suites and onboard life", "Discuss suite layout, privacy, dining, service and the balance of active experiences and relaxation."],
      ["Practical considerations", "Review tender access, mobility, motion at sea and exactly what activities, drinks, transfers and gratuities are included."],
    ],
    checks: ["Verify actual ship facilities and accessibility.", "Check which activities, transfers, drinks and gratuities are included.", "Review luggage limits, cancellation terms and weather policies."]
  },
  resort: {
    name: "All-inclusive resorts", style: "All-inclusive getaway",
    intro: "Trade daily logistics for more time together. The best fit starts with the atmosphere you want, not simply the all-inclusive label.",
    sections: [
      ["Choose the atmosphere", "Compare adults-only and family-friendly resorts, quiet retreats and lively settings, beach or pool priorities and airport distance."],
      ["Rooms and dining", "Discuss room location and category, dining preferences, premium restaurants and what the all-inclusive rate actually covers."],
      ["Beyond the resort", "Factor in flights, arrival transfers, optional excursions and any activities you want to experience away from the property."],
    ],
    checks: ["Check premium dining, drinks, activities and room-service inclusions.", "Budget separately for flights, transfers and excursions unless included.", "Review seasonal weather, beach conditions and booking terms."]
  },
  couples: {
    name: "Couples’ trips", style: "Couples’ escape",
    intro: "Make time for just the two of you. A trip for a special celebration or a simple escape can be tailored around your shared interests.",
    sections: [
      ["Choose your occasion", "Tell Dalena whether you are planning a honeymoon, anniversary or a getaway just for two. The occasion helps shape your priorities."],
      ["A shared travel style", "Compare a cruise, resort or land getaway; decide how you both feel about privacy, sightseeing, dining and time to relax."],
      ["Plan around both of you", "Discuss dates, total budget, travel time and any special-occasion arrangements you would like confirmed before making a decision."],
    ],
    checks: ["Decide which experiences matter most to both travelers.", "Compare travel time and total cost, including extras.", "Confirm room details and any special-occasion arrangements."]
  },
  hawaii: {
    name: "Hawaii vacations", style: "Hawaii vacation",
    intro: "Make room for the beaches, scenery and island experiences you value most. Dalena can help shape a Hawaii vacation around your pace, budget and preferences.",
    sections: [
      ["Choose your islands", "Discuss whether to stay on one island or explore more than one, and how much time you want for beaches, activities and relaxation."],
      ["Where to stay", "Compare accommodation location, amenities, transportation and time spent traveling to the places you want to experience."],
      ["Plan respectful experiences", "Discuss local guidance, wildlife viewing from a safe distance, accessibility, and which tours or activities suit your interests."]
    ],
    checks: ["Compare flights, transfers and accommodation costs.", "Confirm local requirements and transportation plans.", "Review inclusions, activity availability and cancellation terms."]
  },
  alaska: {
    name: "Alaska vacations", style: "Alaska vacation",
    intro: "From dramatic scenery to time outdoors, plan an Alaska experience that matches your interests and travel pace, whether by cruise or on land.",
    sections: [
      ["Cruise or land", "Discuss whether a cruise, land stay or combination suits your preferred pace, departure plans and time available."],
      ["Scenery and activities", "Compare wildlife viewing, glaciers, scenic outings and other experiences based on your interests, mobility and seasonal conditions."],
      ["Travel practicalities", "Consider weather, clothing, transportation, accommodation and the amount of time spent between destinations."]
    ],
    checks: ["Compare seasonal conditions and itinerary options.", "Check what excursions, transportation and meals are included.", "Review accessibility, activity requirements and cancellation terms."]
  },
  europe: {
    name: "Europe & Mediterranean", style: "Europe & Mediterranean",
    intro: "From historic cities to Mediterranean coastlines, explore a European journey shaped around the places, culture and pace you enjoy.",
    sections: [
      ["Choose your region", "Talk through the countries, cities, coastlines and cultural experiences you want to explore. Consider one region in depth or time in several destinations."],
      ["Cruise or land", "Compare a Mediterranean cruise, an independent city stay or a combination. Discuss sightseeing priorities, transportation and time at each stop."],
      ["Travel at your pace", "Plan around your dates, mobility, accommodation preferences, seasonal weather and total budget. Dalena can help you compare options and inclusions."]
    ],
    checks: ["Review passport and entry requirements for each destination.", "Compare accommodation location, transfers and time between stops.", "Confirm inclusions, mobility needs and cancellation terms."]
  }
};
