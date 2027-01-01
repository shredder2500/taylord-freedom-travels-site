export const serviceRoutes = Object.freeze({
  ocean: "ocean-cruises",
  river: "river-cruises",
  yacht: "luxury-yacht-cruises",
  resort: "all-inclusive-resorts",
  couples: "couples-trips",
});
export const servicePath = id => "travel/" + serviceRoutes[id] + "/";
