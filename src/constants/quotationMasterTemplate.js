/**
 * quotationMasterTemplate.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Single Master Common Quotation Format configuration & validation helpers
 * for ARU Home Solutions.
 *
 * All roles (Super Admin, Admin, Designer, Supervisor, Sales) share this
 * single standardized format. Super Admin manages company & terms settings via
 * AdminSettingsPage -> ConfigContext (systemSettings).
 */

export const DEFAULT_QUOTATION_COMPANY = {
  name: "ARU HOME SOLUTIONS",
  tagline: "ARU HOME SOLUTIONS • Interior | Architect | Construction",
  address:
    "Sector 74, Golf Crse Extension Rd, Sector 73, Gurugram, Haryana 122101",
  phone: "+91 9560095641",
  email: "care@aruhomesolutions.com",
  website: "www.aruhomesolutions.com",
  gstin: "",
};

export const DEFAULT_QUOTATION_TERMS = [
  "1. Quotation validity as specified.",
  "2. Payment schedule as agreed.",
  "3. Material specifications will follow approved selections.",
  "4. Any additional work outside the approved scope will be charged separately.",
  "5. Changes after approval may affect the project cost and timeline.",
  "6. Installation and delivery timelines will be agreed upon separately.",
  "7. Warranty will follow the applicable product and service policy.",
];

export function readCachedSystemSettings() {
  try {
    const raw = localStorage.getItem("ems_app_config");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed?.systemSettings || parsed?.data?.systemSettings || {};
  } catch {
    return {};
  }
}

function cleanPlaceholder(val, placeholders = []) {
  if (!val || typeof val !== "string") return "";
  const trimmed = val.trim();
  if (!trimmed) return "";
  for (const p of placeholders) {
    if (trimmed.includes(p)) return "";
  }
  return trimmed;
}

/**
 * Resolve company header details from:
 * 1) Saved snapshot on an existing quotation (so old quotations stay intact)
 * 2) Live Super Admin systemSettings (ConfigContext / ems_app_config)
 * 3) ARU Home Solutions defaults
 */
export function getMasterQuotationCompany(systemSettings = null, snapshotCompany = null) {
  const sys = systemSettings && Object.keys(systemSettings).length > 0
    ? systemSettings
    : readCachedSystemSettings();
  const snap = snapshotCompany && typeof snapshotCompany === "object" ? snapshotCompany : {};

  const address =
    cleanPlaceholder(snap.address, ["Plot 42", "New Delhi", "Dhanwapur"]) ||
    cleanPlaceholder(sys.companyAddress, ["Plot 42", "New Delhi", "Dhanwapur"]) ||
    DEFAULT_QUOTATION_COMPANY.address;

  const phone =
    cleanPlaceholder(snap.phone, ["98765", "9718374407"]) ||
    cleanPlaceholder(sys.companyPhone, ["98765", "9718374407"]) ||
    DEFAULT_QUOTATION_COMPANY.phone;

  const email =
    cleanPlaceholder(snap.email, ["EMAIL_ADDRESS", "contact@aruhomesolution.com"]) ||
    cleanPlaceholder(sys.companyEmail, ["EMAIL_ADDRESS", "contact@aruhomesolution.com"]) ||
    DEFAULT_QUOTATION_COMPANY.email;

  const gstin =
    cleanPlaceholder(snap.gstin, ["07AAAAA", "06CFEPS8731P1Z0"]) ||
    cleanPlaceholder(sys.companyGstin, ["07AAAAA", "06CFEPS8731P1Z0"]) ||
    DEFAULT_QUOTATION_COMPANY.gstin;

  return {
    name: snap.name || sys.quotationCompanyName || sys.companyName || DEFAULT_QUOTATION_COMPANY.name,
    tagline: snap.tagline || sys.companyTagline || DEFAULT_QUOTATION_COMPANY.tagline,
    address,
    phone,
    email,
    website: snap.website || sys.companyWebsite || DEFAULT_QUOTATION_COMPANY.website,
    gstin,
  };
}

/**
 * Resolve standard Terms & Conditions:
 * - Existing quotation snapshot takes precedence so master updates don't alter past quotations.
 * - Otherwise uses Super Admin configured terms, or the 7 standard default terms.
 */
export function getMasterQuotationTerms(systemSettings = null, snapshotTerms = null) {
  if (Array.isArray(snapshotTerms) && snapshotTerms.length > 0) {
    return snapshotTerms.filter((t) => String(t || "").trim().length > 0);
  }
  const sys = systemSettings && Object.keys(systemSettings).length > 0
    ? systemSettings
    : readCachedSystemSettings();

  if (Array.isArray(sys.quotationStandardTerms) && sys.quotationStandardTerms.length > 0) {
    return sys.quotationStandardTerms.filter((t) => String(t || "").trim().length > 0);
  }
  return [...DEFAULT_QUOTATION_TERMS];
}

/**
 * Section 11 Validation before PDF generation:
 * - Customer name must be available
 * - Quotation number must be unique (when existingQuotations list is provided)
 * - At least one valid BOQ item (or standalone accessory) must exist
 * - Quantity and rate must be valid
 * - Financial calculations must be valid
 * - Required terms must be included
 */
export function validateQuotationBeforePdf(q, existingQuotations = []) {
  const errors = [];
  if (!q || typeof q !== "object") {
    return { valid: false, errors: ["Quotation data is missing."] };
  }

  const customerName = String(q.client?.name || q.customerName || "").trim();
  if (!customerName) {
    errors.push("Customer name is required before generating the PDF.");
  }

  const quotationNo = String(q.quotationNumber || q.quotationNo || "").trim();
  if (!quotationNo) {
    errors.push("Quotation number is required.");
  } else if (Array.isArray(existingQuotations) && existingQuotations.length > 0) {
    const duplicate = existingQuotations.find(
      (other) =>
        other &&
        String(other._id || other.id || "") !== String(q._id || q.id || "") &&
        String(other.quotationNumber || other.quotationNo || "").trim().toLowerCase() ===
          quotationNo.toLowerCase()
    );
    if (duplicate) {
      errors.push(`Quotation number "${quotationNo}" must be unique.`);
    }
  }

  const items = Array.isArray(q.items) ? q.items : [];
  const standaloneAccs = Array.isArray(q.standaloneAccessories) ? q.standaloneAccessories : [];
  if (items.length === 0 && standaloneAccs.length === 0) {
    errors.push("At least one valid BOQ item or accessory is required.");
  }

  items.forEach((it, idx) => {
    const qty = Number(it.quantity ?? it.qty ?? 0);
    const rate = Number(it.rate ?? it.unitPrice ?? 0);
    if (!Number.isFinite(qty) || qty <= 0) {
      errors.push(`BOQ item #${idx + 1} (${it.name || "Unnamed"}) must have a valid quantity > 0.`);
    }
    if (!Number.isFinite(rate) || rate < 0) {
      errors.push(`BOQ item #${idx + 1} (${it.name || "Unnamed"}) must have a valid rate >= 0.`);
    }
  });

  const grandTotal = Number(q.pricing?.grandTotal ?? q.grandTotal ?? 0);
  if (!Number.isFinite(grandTotal) || grandTotal < 0) {
    errors.push("Financial calculations resulted in an invalid total amount.");
  }

  const terms = getMasterQuotationTerms(null, q.termsAndConditions);
  if (!terms || terms.length === 0) {
    errors.push("Required Terms & Conditions must be included.");
  }

  return { valid: errors.length === 0, errors };
}
