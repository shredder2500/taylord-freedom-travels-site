// Owner-supplied links; a null value stays unlisted until verified.
export const siteLinks = Object.freeze({
  inquiryForm: "https://myatlasgo.com/form/atlas-5b090b",
  cruiseInquiryForm: "https://myatlasgo.com/form/1x8610ay7bqj",
  resortInquiryForm: "https://myatlasgo.com/form/gy5lpu7pjrea",
  alaskaInquiryForm: "https://myatlasgo.com/form/o48cakfxuima",
  hawaiiInquiryForm: "https://myatlasgo.com/form/p4uu1bj3d2fw",
  cruiseGuide: null,
  amaWaterways: null,
  ritzCarltonYachtCollection: "https://www.ritzcarltonyachtcollection.com/?insider=dd8rj-dalena-taylor",
});
export const socialLinks = Object.freeze({
  Facebook: "https://www.facebook.com/share/1CJjx3WXYX/?mibextid=wwXIfr",
  Instagram: "https://instagram.com/taylordfreedomtravels",
  LinkedIn: "https://www.linkedin.com/in/dalena-taylor-281ba1a?utm_source=share_via&utm_content=profile&utm_medium=member_ios",
});
export function verifiedHttps(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
export function inquiryFor(tripId) {
  const specific = ["ocean","river","yacht"].includes(tripId) ? siteLinks.cruiseInquiryForm
    : tripId==="resort" ? siteLinks.resortInquiryForm : null;
  return verifiedHttps(specific) || verifiedHttps(siteLinks.inquiryForm);
}
