// Set only owner-verified HTTPS destinations. Null keeps a placeholder unavailable.
export const siteLinks = Object.freeze({
  inquiryForm: null,
  cruiseGuide: null,
  amaWaterways: null,
  ritzCarltonYachtCollection: null,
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
