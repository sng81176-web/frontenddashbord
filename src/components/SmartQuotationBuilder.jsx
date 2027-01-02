import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import {
  buildQuotationHtml,
  downloadQuotationPdf,
  formatINR,
} from "../services/quotationWebPdf";
import {
  DEFAULT_QUOTATION_TERMS,
  getMasterQuotationCompany,
  getMasterQuotationTerms,
} from "../constants/quotationMasterTemplate";
import { PREDEFINED_ACCESSORIES } from "../constants/predefinedAccessories";

const ROOM_CATEGORIES = [
  "Modular Kitchen",
  "Modular Wardrobes",
  "Furniture",
  "Vanity",
  "Study Table",
  "Modular Doors",
  "Crockery Unit",
  "TV Unit",
  "Others",
  "Custom",
];

const KITCHEN_LAYOUTS = [
  "Straight Kitchen",
  "L Shape Kitchen",
  "U Shape Kitchen",
  "Parallel Kitchen",
  "Island Kitchen",
  "G Shape Kitchen",
  "Custom Kitchen",
];

const DEFAULT_CARCASS_MATERIALS = [
  "Pre-lam HDHMR",
  "Post-lam HDHMR",
  "Commercial Ply",
  "MR Ply",
  "BWR Ply",
  "BWP Ply",
];

const DEFAULT_CARCASS_BRANDS = ["Crossbond", "Action Tesa", "Century", "Green"];

const DEFAULT_SHUTTER_FINISHES = [
  "Laminate Matt / Gloss",
  "Pre-lam Shutter",
  "Acrylic Finish",
  "Aluminium Profile Glass Shutter",
  "Plain PU Finish 18mm",
  "2D CNC PU Finish 25mm",
  "3D CNC PU Finish 25mm",
];

const DEFAULT_SHUTTER_BRANDS = [
  "Crossbond",
  "Virgo",
  "Pinex",
  "Kitply",
  "Asian Paints",
  "Skydecor",
];

const DEFAULT_HARDWARES = [
  "Soft Close Hinge",
  "Gola Profile",
  "PVC Legs",
  "Skirtings",
];

const DEFAULT_HW_BRANDS = ["Inox", "Hettich", "Hafele", "Imported"];

const DEFAULT_MILESTONES = [
  { milestoneName: "Booking Advance", percentage: 10, stage: "On quotation acceptance" },
  { milestoneName: "Material Procurement", percentage: 45, stage: "Before factory production" },
  { milestoneName: "Production Stage", percentage: 25, stage: "On dispatch readiness" },
  { milestoneName: "Installation & Handover", percentage: 20, stage: "On site completion" },
];

const UNIT_FACTORS_TO_FT = { ft: 1, in: 1 / 12, mm: 1 / 304.8 };

const GOLD = "#A77B16";
const GOLD_DARK = "#8E6E1E";
const CREAM_BG = "#F7F4EC";

const ui = {
  page: {
    background: CREAM_BG,
    minHeight: "calc(100vh - 64px)",
    padding: "20px 24px 36px",
    borderRadius: 12,
  },
  breadcrumb: { fontSize: 12, color: "#64748B", marginBottom: 4 },
  topBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 16,
  },
  title: { margin: 0, fontSize: 22, fontWeight: 800, color: "#0F172A" },
  sub: { margin: "2px 0 0", fontSize: 12.5, color: "#64748B" },
  stepRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
    gap: 10,
    marginBottom: 18,
  },
  stepPill: (active) => ({
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 14px",
    borderRadius: 10,
    background: "#FFFFFF",
    border: active ? `1.5px solid ${GOLD}` : "1px solid #E5DFD3",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: active ? 700 : 500,
    color: active ? GOLD_DARK : "#64748B",
    textAlign: "left",
  }),
  stepNum: (active) => ({
    width: 22,
    height: 22,
    borderRadius: "50%",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 11.5,
    fontWeight: 700,
    background: active ? GOLD : "#EFEAD8",
    color: active ? "#FFFFFF" : GOLD_DARK,
    flexShrink: 0,
  }),
  card: {
    background: "#FFFFFF",
    border: "1px solid #E5DFD3",
    borderRadius: 12,
    padding: "18px 20px",
    marginBottom: 16,
  },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    color: "#1E293B",
    marginBottom: 6,
  },
  input: {
    width: "100%",
    padding: "9px 12px",
    borderRadius: 8,
    border: "1px solid #E2E8F0",
    fontSize: 13,
    color: "#0F172A",
    background: "#FFFFFF",
    outline: "none",
    boxSizing: "border-box",
  },
  goldBtn: {
    background: GOLD,
    color: "#FFFFFF",
    border: "none",
    borderRadius: 8,
    padding: "9px 18px",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  ghostBtn: {
    background: "#FFFFFF",
    color: "#1E293B",
    border: "1px solid #E2E8F0",
    borderRadius: 8,
    padding: "9px 16px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  pill: (selected) => ({
    padding: "7px 14px",
    borderRadius: 999,
    border: selected ? `1.5px solid ${GOLD}` : "1px solid #E2E8F0",
    background: selected ? GOLD : "#FFFFFF",
    color: selected ? "#FFFFFF" : "#334155",
    fontSize: 12.5,
    fontWeight: 600,
    cursor: "pointer",
  }),
  optionBtn: (selected) => ({
    width: "100%",
    textAlign: "left",
    padding: "8px 12px",
    borderRadius: 8,
    border: selected ? `1.5px solid ${GOLD}` : "1px solid #E2E8F0",
    background: selected ? "#FEF9EC" : "#FFFFFF",
    color: selected ? GOLD_DARK : "#1E293B",
    fontSize: 12.5,
    fontWeight: selected ? 700 : 500,
    cursor: "pointer",
    marginBottom: 7,
  }),
  addMoreBtn: {
    padding: "7px 12px",
    borderRadius: 8,
    border: `1px dashed ${GOLD}`,
    background: "#FFFFFF",
    color: GOLD_DARK,
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
};

export default function SmartQuotationBuilder({
  initialQuotation = null,
  nextQuoteNumber = "ARU/Q/2027/0001",
  systemSettings = {},
  user = null,
  onCancel,
  onSaved,
  onShareEmail,
}) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [leads, setLeads] = useState([]);
  const [showCalcModal, setShowCalcModal] = useState(false);

  // Step 1
  const [linkedLeadId, setLinkedLeadId] = useState(initialQuotation?.leadId || "");
  const [clientName, setClientName] = useState(initialQuotation?.client?.name || initialQuotation?.customerName || "");
  const [projectName, setProjectName] = useState(initialQuotation?.projectTitle || "");
  const [siteAddress, setSiteAddress] = useState(initialQuotation?.siteLocation || initialQuotation?.client?.address || "");
  const [clientPhone, setClientPhone] = useState(initialQuotation?.client?.phone || initialQuotation?.customerPhone || "");
  const [clientEmail, setClientEmail] = useState(initialQuotation?.client?.email || initialQuotation?.customerEmail || "");
  const [quotationNumber, setQuotationNumber] = useState(initialQuotation?.quotationNumber || nextQuoteNumber);
  const [quotationDate, setQuotationDate] = useState(
    (initialQuotation?.quotationDate || new Date().toISOString()).slice(0, 10)
  );
  const [validityDate, setValidityDate] = useState(
    initialQuotation?.validUntil ? String(initialQuotation.validUntil).slice(0, 10) : ""
  );

  // Step 2: Modular Wood Work
  const [categories, setCategories] = useState(ROOM_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState("Modular Kitchen");
  const [kitchenLayout, setKitchenLayout] = useState("Straight Kitchen");
  const [showFloorRoom, setShowFloorRoom] = useState(false);
  const [customItemName, setCustomItemName] = useState("");
  const [floorLabel, setFloorLabel] = useState("");
  const [roomLabel, setRoomLabel] = useState("");

  const [carcassMaterials, setCarcassMaterials] = useState(DEFAULT_CARCASS_MATERIALS);
  const [carcassMaterial, setCarcassMaterial] = useState("Pre-lam HDHMR");
  const [carcassBrands, setCarcassBrands] = useState(DEFAULT_CARCASS_BRANDS);
  const [carcassBrand, setCarcassBrand] = useState("Crossbond");
  const [shutterFinishes, setShutterFinishes] = useState(DEFAULT_SHUTTER_FINISHES);
  const [shutterFinish, setShutterFinish] = useState("Laminate Matt / Gloss");
  const [shutterBrands, setShutterBrands] = useState(DEFAULT_SHUTTER_BRANDS);
  const [shutterBrand, setShutterBrand] = useState("Crossbond");
  const [hardwares, setHardwares] = useState(DEFAULT_HARDWARES);
  const [hardware, setHardware] = useState("Soft Close Hinge");
  const [hardwareBrands, setHardwareBrands] = useState(DEFAULT_HW_BRANDS);
  const [hardwareBrand, setHardwareBrand] = useState("Inox");

  const [unitTypes, setUnitTypes] = useState(["Sq Ft", "Lumpsum", "Set"]);
  const [unitType, setUnitType] = useState("Sq Ft");
  const [sides, setSides] = useState([{ label: "Side A", length: "", lUnit: "ft", breadth: "", bUnit: "ft" }]);
  const [ratePerUnit, setRatePerUnit] = useState("");
  const [scopeItems, setScopeItems] = useState(Array.isArray(initialQuotation?.items) ? initialQuotation.items : []);

  // Step 3: Accessories
  const [accName, setAccName] = useState("");
  const [accPhoto, setAccPhoto] = useState("");
  const [accBrands, setAccBrands] = useState(DEFAULT_HW_BRANDS);
  const [accBrand, setAccBrand] = useState("Inox");
  const [accUnits, setAccUnits] = useState(["Pcs", "Set", "Lumpsum"]);
  const [accUnit, setAccUnit] = useState("Pcs");
  const [accQty, setAccQty] = useState("1");
  const [accPrice, setAccPrice] = useState("");
  const [selectedCatalogueMap, setSelectedCatalogueMap] = useState({});
  const [accessories, setAccessories] = useState(
    Array.isArray(initialQuotation?.standaloneAccessories) ? initialQuotation.standaloneAccessories : []
  );

  // Step 4: Pricing & Taxes
  const [discountType, setDiscountType] = useState(initialQuotation?.pricing?.discountType || "PERCENT");
  const [discountValue, setDiscountValue] = useState(String(initialQuotation?.pricing?.discountValue ?? ""));
  const [gstPercent, setGstPercent] = useState(String(initialQuotation?.pricing?.gstPercent ?? "18"));
  const [gstMode, setGstMode] = useState(
    initialQuotation?.pricing?.gstType === "INCLUDED"
      ? "inclusive"
      : initialQuotation?.pricing?.gstType === "AS_PER_ACTUAL"
        ? "as_per_actual"
        : "exclusive"
  );
  const masterTerms = useMemo(
    () => getMasterQuotationTerms(systemSettings, null),
    [systemSettings]
  );
  const [selectedTerms, setSelectedTerms] = useState(
    Array.isArray(initialQuotation?.termsAndConditions) && initialQuotation.termsAndConditions.length > 0
      ? initialQuotation.termsAndConditions
      : masterTerms
  );

  // Step 5: Milestones
  const [milestones, setMilestones] = useState(
    Array.isArray(initialQuotation?.paymentMilestones) && initialQuotation.paymentMilestones.length > 0
      ? initialQuotation.paymentMilestones
      : DEFAULT_MILESTONES
  );

  useEffect(() => {
    let active = true;
    api.get("/leads").then((res) => {
      if (!active) return;
      const list = res.data?.leads || res.data?.data || (Array.isArray(res.data) ? res.data : []);
      setLeads(Array.isArray(list) ? list : []);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const promptAddOption = (label, setter) => {
    const val = window.prompt(`Add custom ${label}:`);
    if (val && val.trim()) {
      const clean = val.trim();
      setter((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
      return clean;
    }
    return null;
  };

  // Side calculations
  const calculatedSize = useMemo(() => {
    if (unitType !== "Sq Ft") return 1;
    const total = sides.reduce((sum, s) => {
      const l = (parseFloat(s.length) || 0) * (UNIT_FACTORS_TO_FT[s.lUnit] || 1);
      const b = (parseFloat(s.breadth) || 0) * (UNIT_FACTORS_TO_FT[s.bUnit] || 1);
      return sum + l * b;
    }, 0);
    return Math.round(total * 100) / 100;
  }, [sides, unitType]);

  const draftItemAmount = useMemo(() => {
    const rate = parseFloat(ratePerUnit) || 0;
    const qty = unitType === "Sq Ft" ? calculatedSize : 1;
    return Math.round(qty * rate);
  }, [calculatedSize, ratePerUnit, unitType]);

  const draftAccAmount = useMemo(() => {
    return Math.round((parseFloat(accQty) || 0) * (parseFloat(accPrice) || 0));
  }, [accQty, accPrice]);

  const totals = useMemo(() => {
    const woodWorkTotal = scopeItems.reduce((s, it) => s + (Number(it.amount) || Math.round((Number(it.quantity) || 1) * (Number(it.rate) || 0))), 0);
    const accessoriesTotal = accessories.reduce((s, a) => s + (Number(a.total) || Math.round((Number(a.quantity) || 1) * (Number(a.price) || 0))), 0);
    const subtotal = woodWorkTotal + accessoriesTotal;
    const dVal = parseFloat(discountValue) || 0;
    const discountAmt = discountType === "PERCENT" ? Math.round(subtotal * (dVal / 100)) : Math.min(subtotal, Math.round(dVal));
    const afterDiscount = Math.max(0, subtotal - discountAmt);
    const gstPct = parseFloat(gstPercent) || 0;
    let taxableValue = afterDiscount;
    let gstAmount = 0;
    let grandTotal = afterDiscount;

    if (gstMode === "exclusive" && gstPct > 0) {
      gstAmount = Math.round(afterDiscount * (gstPct / 100));
      grandTotal = afterDiscount + gstAmount;
    } else if (gstMode === "inclusive" && gstPct > 0) {
      taxableValue = Math.round(afterDiscount / (1 + gstPct / 100));
      gstAmount = afterDiscount - taxableValue;
      grandTotal = afterDiscount;
    }
    return { woodWorkTotal, accessoriesTotal, subtotal, discountAmt, taxableValue, gstPct, gstAmount, grandTotal };
  }, [scopeItems, accessories, discountType, discountValue, gstPercent, gstMode]);

  const handleAddScopeItem = () => {
    const rate = parseFloat(ratePerUnit) || 0;
    const qty = unitType === "Sq Ft" ? calculatedSize : 1;
    if (qty <= 0) {
      alert("Please enter valid measurements (Length and Breadth/Height).");
      return;
    }
    if (rate <= 0) {
      alert("Please enter a valid Rate.");
      return;
    }
    const roomTitle = [floorLabel.trim(), roomLabel.trim() || selectedCategory].filter(Boolean).join(" - ");
    const itemLabel = customItemName.trim() || (selectedCategory === "Modular Kitchen" ? `${selectedCategory} (${kitchenLayout})` : selectedCategory);
    const newItem = {
      itemNumber: scopeItems.length + 1,
      room: roomTitle || selectedCategory,
      name: itemLabel,
      layout: selectedCategory === "Modular Kitchen" ? kitchenLayout : "",
      unit: unitType,
      quantity: qty,
      rate,
      amount: Math.round(qty * rate),
      measurements: {
        length: parseFloat(sides[0]?.length) || 0,
        width: parseFloat(sides[0]?.breadth) || 0,
        calculatedArea: qty,
        sides: sides.map((s) => ({ ...s })),
      },
      specifications: {
        carcass: carcassMaterial,
        carcassBrand,
        shutter: shutterFinish,
        shutterBrand,
        hardware,
        hardwareBrand,
        ...(selectedCategory === "Modular Kitchen" ? { layout: kitchenLayout } : {}),
      },
    };
    setScopeItems((prev) => [...prev, newItem]);
    setSides([{ label: "Side A", length: "", lUnit: "ft", breadth: "", bUnit: "ft" }]);
    setRatePerUnit("");
    setCustomItemName("");
  };

  const handleAddAccessory = () => {
    if (!accName.trim()) {
      alert("Please enter an Accessory Name.");
      return;
    }
    const qty = parseFloat(accQty) || 1;
    const price = parseFloat(accPrice) || 0;
    if (price <= 0) {
      alert("Please enter a valid Price.");
      return;
    }
    setAccessories((prev) => [
      ...prev,
      {
        name: accName.trim(),
        brand: accBrand,
        unit: accUnit,
        quantity: qty,
        price,
        total: Math.round(qty * price),
        image: accPhoto || "",
      },
    ]);
    setAccName("");
    setAccPhoto("");
    setAccQty("1");
    setAccPrice("");
  };

  const buildPreviewQuotationObj = () => {
    const selectedLead = leads.find((l) => String(l._id || l.id) === String(linkedLeadId));
    const effectiveClientName = clientName.trim() || String(selectedLead?.name || "").trim();
    const effectivePhone = clientPhone.trim() || String(selectedLead?.phone || "").trim();
    const effectiveEmail = clientEmail.trim() || String(selectedLead?.email || "").trim();
    const effectiveAddress = siteAddress.trim() || String(selectedLead?.location || selectedLead?.address || "").trim();
    return {
      _id: initialQuotation?._id,
      quotationNumber,
      quotationDate,
      validUntil: validityDate || undefined,
      status: initialQuotation?.status || "Draft",
      leadId: linkedLeadId || undefined,
      client: {
        name: effectiveClientName,
        phone: effectivePhone,
        email: effectiveEmail,
        address: effectiveAddress,
      },
      projectTitle: projectName.trim() || (effectiveClientName ? `${effectiveClientName} Project` : ""),
    projectType: selectedCategory,
    siteLocation: siteAddress.trim(),
    items: scopeItems,
    standaloneAccessories: accessories,
    pricing: {
      subtotal: totals.subtotal,
      handlingFeePercent: 0,
      handlingFeeAmount: 0,
      designFeePercent: 0,
      designFeeAmount: 0,
      transportCharges: 0,
      discountType,
      discountValue: parseFloat(discountValue) || 0,
      discountAmount: totals.discountAmt,
      taxableAmount: totals.taxableValue,
      gstPercent: totals.gstPct,
      gstType: gstMode === "as_per_actual" ? "AS_PER_ACTUAL" : "INCLUDED",
      gstAmount: totals.gstAmount,
      grandTotal: totals.grandTotal,
    },
    paymentMilestones: milestones.map((m) => ({
      ...m,
      amount: Math.round((totals.grandTotal * (Number(m.percentage) || 0)) / 100),
    })),
    preparedByName: user?.name || user?.email || "ARU HOME SOLUTIONS Team",
    companyDetails: getMasterQuotationCompany(systemSettings),
    termsAndConditions: selectedTerms.length > 0 ? selectedTerms : DEFAULT_QUOTATION_TERMS,
    };
  };

  const handleSave = async (asDraft = false) => {
    const selectedLead = leads.find((l) => String(l._id || l.id) === String(linkedLeadId));
    const effectiveClientName = clientName.trim() || String(selectedLead?.name || "").trim();
    if (!effectiveClientName) {
      alert("Please select a CRM lead or enter Client Name.");
      setStep(1);
      return;
    }
    if (!asDraft && scopeItems.length === 0 && accessories.length === 0) {
      alert("Please add at least one Modular Wood Work item or Accessory.");
      setStep(2);
      return;
    }
    setSaving(true);
    try {
      const payload = buildPreviewQuotationObj();
      payload.status = asDraft ? "Draft" : initialQuotation?.status || "Pending Approval";
      let saved;
      if (initialQuotation?._id) {
        const res = await api.put(`/quotations/${initialQuotation._id}`, payload);
        saved = res.data?.quotation || res.data?.data;
      } else {
        const res = await api.post("/quotations", payload);
        saved = res.data?.quotation || res.data?.data;
      }
      if (onSaved) onSaved(saved || payload);
    } catch (err) {
      alert(err?.response?.data?.message || err?.message || "Failed to save quotation.");
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsAppShare = () => {
    const q = buildPreviewQuotationObj();
    const rawPhone = String(q.client?.phone || "").replace(/\D/g, "");
    const phone = rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;
    const msg = [
      q.client?.name ? `Hello ${q.client.name},` : "Hello,",
      `Quotation: ${q.quotationNumber}`,
      `Project: ${q.projectTitle}`,
      `Total: ${formatINR(q.pricing.grandTotal)}`,
      `Thank you — ARU HOME SOLUTIONS LLP`,
    ].join("\n");
    window.open(
      phone ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const previewHtml = useMemo(() => buildQuotationHtml(buildPreviewQuotationObj()), [
    quotationNumber, quotationDate, validityDate, clientName, clientPhone, clientEmail,
    projectName, siteAddress, scopeItems, accessories, totals, milestones, selectedTerms,
    discountType, discountValue, gstMode, systemSettings,
  ]);

  return (
    <div style={ui.page}>
      <div style={ui.breadcrumb}>ARU CRM / Quotations / Smart Quotation Builder</div>
      <div style={ui.topBar}>
        <div>
          <h1 style={ui.title}>Smart Quotation Builder</h1>
          <p style={ui.sub}>
            {quotationNumber} &middot; {initialQuotation?.status || "Draft"}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={ui.ghostBtn} onClick={onCancel}>
            ← Back to Register
          </button>
          <button type="button" style={ui.goldBtn} disabled={saving} onClick={() => handleSave(true)}>
            {saving ? "Saving..." : "Save as Draft"}
          </button>
        </div>
      </div>

      {/* 5-Step Tabs */}
      <div style={ui.stepRow}>
        {[
          { n: 1, label: "Client & Project" },
          { n: 2, label: "Modular Wood Work" },
          { n: 3, label: "Accessories" },
          { n: 4, label: "Pricing & Taxes" },
          { n: 5, label: "Milestones & Save" },
        ].map((s) => (
          <button key={s.n} type="button" style={ui.stepPill(step === s.n)} onClick={() => setStep(s.n)}>
            <span style={ui.stepNum(step === s.n)}>{s.n}</span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <div>
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0F172A" }}>
                Client &amp; project information
              </h3>
              <span style={{ background: "#EFEAD8", color: GOLD_DARK, fontSize: 11.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999 }}>
                CRM linked
              </span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
              <div>
                <label style={ui.label}>Select existing CRM lead</label>
                <select
                  value={linkedLeadId}
                  onChange={(e) => {
                    const lid = e.target.value;
                    setLinkedLeadId(lid);
                    const found = leads.find((l) => String(l._id || l.id) === String(lid));
                    if (found) {
                      setClientName(found.name || "");
                      setClientPhone(found.phone || "");
                      setClientEmail(found.email || "");
                      setSiteAddress(found.location || found.address || "");
                      if (!projectName && found.name) setProjectName(`${found.name} Interior Project`);
                    }
                  }}
                  style={ui.input}
                >
                  <option value="">Select a lead</option>
                  {leads.map((l) => (
                    <option key={l._id || l.id} value={l._id || l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={ui.label}>{linkedLeadId ? "Client name (optional — uses lead)" : "Client name *"}</label>
                <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} style={ui.input} placeholder="Enter client name" />
              </div>
              <div>
                <label style={ui.label}>Project name</label>
                <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)} style={ui.input} placeholder="e.g. 3BHK Interior" />
              </div>
              <div>
                <label style={ui.label}>Site address</label>
                <input type="text" value={siteAddress} onChange={(e) => setSiteAddress(e.target.value)} style={ui.input} placeholder="Project site address" />
              </div>
              <div>
                <label style={ui.label}>Client phone</label>
                <input type="text" value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} style={ui.input} placeholder="+91 ..." />
              </div>
              <div>
                <label style={ui.label}>Client email</label>
                <input type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} style={ui.input} placeholder="client@email.com" />
              </div>
              <div>
                <label style={ui.label}>Quotation number</label>
                <input type="text" value={quotationNumber} onChange={(e) => setQuotationNumber(e.target.value)} style={ui.input} />
              </div>
              <div>
                <label style={ui.label}>Quotation date</label>
                <input type="date" value={quotationDate} onChange={(e) => setQuotationDate(e.target.value)} style={ui.input} />
              </div>
              <div>
                <label style={ui.label}>Validity date</label>
                <input type="date" value={validityDate} onChange={(e) => setValidityDate(e.target.value)} style={ui.input} />
              </div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" style={ui.goldBtn} onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && (
        <div>
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, flexWrap: "wrap", gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: "#0F172A" }}>
                1. Select Room / Category
              </h3>
              <button type="button" style={ui.goldBtn} onClick={() => setShowCalcModal(true)}>
                ESTIMATE CALCULATOR
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
              {categories.map((cat) => (
                <button key={cat} type="button" style={ui.pill(selectedCategory === cat)} onClick={() => setSelectedCategory(cat)}>
                  {cat}
                </button>
              ))}
              <button
                type="button"
                style={{ ...ui.addMoreBtn, borderRadius: 999 }}
                onClick={() => {
                  const added = promptAddOption("Room / Category", setCategories);
                  if (added) setSelectedCategory(added);
                }}
              >
                + Add More
              </button>
            </div>

            {selectedCategory === "Modular Kitchen" && (
              <div style={{ background: "#FAF8F3", border: "1px solid #EFEAD8", borderRadius: 10, padding: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0F172A", marginBottom: 8 }}>Select Kitchen Layout</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {KITCHEN_LAYOUTS.map((l) => (
                    <button key={l} type="button" style={ui.pill(kitchenLayout === l)} onClick={() => setKitchenLayout(l)}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowFloorRoom((p) => !p)}
              style={{ border: "none", background: "none", color: GOLD_DARK, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
            >
              {showFloorRoom ? "▾" : "▸"} Item details / assign floor &amp; room (optional)
            </button>
            {showFloorRoom && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 10 }}>
                <input type="text" placeholder="Item Name (optional)" value={customItemName} onChange={(e) => setCustomItemName(e.target.value)} style={ui.input} />
                <input type="text" placeholder="Floor (e.g. Ground Floor)" value={floorLabel} onChange={(e) => setFloorLabel(e.target.value)} style={ui.input} />
                <input type="text" placeholder="Room (e.g. Master Bedroom)" value={roomLabel} onChange={(e) => setRoomLabel(e.target.value)} style={ui.input} />
              </div>
            )}
          </div>

          {/* 4-column Material & Finish Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 16 }}>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Carcass Material</div>
              {carcassMaterials.map((m) => (
                <button key={m} type="button" style={ui.optionBtn(carcassMaterial === m)} onClick={() => setCarcassMaterial(m)}>{m}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Carcass Material", setCarcassMaterials); if (v) setCarcassMaterial(v); }}>+ Add More</button>
            </div>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Brand</div>
              {carcassBrands.map((b) => (
                <button key={b} type="button" style={ui.optionBtn(carcassBrand === b)} onClick={() => setCarcassBrand(b)}>{b}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Brand", setCarcassBrands); if (v) setCarcassBrand(v); }}>+ Add More</button>
            </div>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Shutter Finish</div>
              {shutterFinishes.map((f) => (
                <button key={f} type="button" style={ui.optionBtn(shutterFinish === f)} onClick={() => setShutterFinish(f)}>{f}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Shutter Finish", setShutterFinishes); if (v) setShutterFinish(v); }}>+ Add More</button>
            </div>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Shutter Brand</div>
              {shutterBrands.map((b) => (
                <button key={b} type="button" style={ui.optionBtn(shutterBrand === b)} onClick={() => setShutterBrand(b)}>{b}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Shutter Brand", setShutterBrands); if (v) setShutterBrand(v); }}>+ Add More</button>
            </div>
          </div>

          {/* 3-column Hardware & Measurement */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 2fr", gap: 12, marginBottom: 16 }}>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Hardware</div>
              {hardwares.map((h) => (
                <button key={h} type="button" style={ui.optionBtn(hardware === h)} onClick={() => setHardware(h)}>{h}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Hardware", setHardwares); if (v) setHardware(v); }}>+ Add More</button>
            </div>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Hardware Brand</div>
              {hardwareBrands.map((b) => (
                <button key={b} type="button" style={ui.optionBtn(hardwareBrand === b)} onClick={() => setHardwareBrand(b)}>{b}</button>
              ))}
              <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Hardware Brand", setHardwareBrands); if (v) setHardwareBrand(v); }}>+ Add More</button>
            </div>
            <div style={ui.card}>
              <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Select Unit / Measurement Type</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                {unitTypes.map((u) => (
                  <button key={u} type="button" style={ui.pill(unitType === u)} onClick={() => setUnitType(u)}>{u}</button>
                ))}
                <button type="button" style={{ ...ui.addMoreBtn, borderRadius: 999 }} onClick={() => { const v = promptAddOption("Unit Type", setUnitTypes); if (v) setUnitType(v); }}>+ Add More</button>
              </div>

              {unitType === "Sq Ft" && sides.map((s, idx) => {
                const area = Math.round(((parseFloat(s.length) || 0) * (UNIT_FACTORS_TO_FT[s.lUnit] || 1)) * ((parseFloat(s.breadth) || 0) * (UNIT_FACTORS_TO_FT[s.bUnit] || 1)) * 100) / 100;
                return (
                  <div key={idx} style={{ background: "#FAF8F3", border: "1px solid #EFEAD8", borderRadius: 8, padding: 10, marginBottom: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                      <span>{s.label}</span>
                      <span style={{ color: GOLD_DARK }}>
                        {area} Sq Ft{" "}
                        {sides.length > 1 && (
                          <button type="button" onClick={() => setSides(sides.filter((_, i) => i !== idx))} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer", fontSize: 11 }}>Remove</button>
                        )}
                      </span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 62px 1fr 62px", gap: 6 }}>
                      <input type="number" min="0" step="any" placeholder="Length" value={s.length} onChange={(e) => { const next = [...sides]; next[idx].length = e.target.value; setSides(next); }} style={ui.input} />
                      <select value={s.lUnit} onChange={(e) => { const next = [...sides]; next[idx].lUnit = e.target.value; setSides(next); }} style={ui.input}>
                        <option value="ft">ft</option><option value="in">in</option><option value="mm">mm</option>
                      </select>
                      <input type="number" min="0" step="any" placeholder="Breadth / Height" value={s.breadth} onChange={(e) => { const next = [...sides]; next[idx].breadth = e.target.value; setSides(next); }} style={ui.input} />
                      <select value={s.bUnit} onChange={(e) => { const next = [...sides]; next[idx].bUnit = e.target.value; setSides(next); }} style={ui.input}>
                        <option value="ft">ft</option><option value="in">in</option><option value="mm">mm</option>
                      </select>
                    </div>
                  </div>
                );
              })}

              {unitType === "Sq Ft" && (
                <button type="button" style={{ ...ui.ghostBtn, padding: "6px 12px", fontSize: 12, marginBottom: 10 }} onClick={() => setSides([...sides, { label: `Side ${String.fromCharCode(65 + sides.length)}`, length: "", lUnit: "ft", breadth: "", bUnit: "ft" }])}>
                  + Add Measurement
                </button>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div>
                  <label style={ui.label}>Calculated Size ({unitType})</label>
                  <div style={{ ...ui.input, background: "#F5F0E1", color: GOLD_DARK, fontWeight: 700 }}>{calculatedSize} {unitType}</div>
                </div>
                <div>
                  <label style={ui.label}>Rate (₹ / {unitType})</label>
                  <input type="number" min="0" placeholder={`Enter rate (₹ / ${unitType})`} value={ratePerUnit} onChange={(e) => setRatePerUnit(e.target.value)} style={ui.input} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
                <span style={{ fontWeight: 700, fontSize: 13 }}>Amount</span>
                <span style={{ fontWeight: 800, fontSize: 15, color: GOLD_DARK }}>{formatINR(draftItemAmount)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
                <button type="button" style={ui.goldBtn} onClick={handleAddScopeItem}>ADD ITEM TO SCOPE</button>
              </div>
            </div>
          </div>

          {/* Selected Scope Items */}
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Selected Scope Items</h3>
              <span style={{ fontSize: 12, color: "#64748B" }}>{scopeItems.length} item(s)</span>
            </div>
            {scopeItems.length === 0 ? (
              <div style={{ border: "1px dashed #CBD5E1", borderRadius: 8, padding: 18, textAlign: "center", fontSize: 12.5, color: "#64748B" }}>
                No items added yet. Configure an item above to add it to your quotation.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {scopeItems.map((it, idx) => (
                  <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", border: "1px solid #E2E8F0", borderRadius: 8, padding: "8px 12px" }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{idx + 1}. {it.name} <span style={{ color: "#64748B", fontWeight: 500 }}>({it.room})</span></div>
                      <div style={{ fontSize: 11.5, color: "#64748B" }}>
                        {it.specifications?.carcass} &bull; {it.specifications?.shutter} &bull; {it.quantity} {it.unit} × {formatINR(it.rate)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <strong style={{ color: GOLD_DARK }}>{formatINR(it.amount)}</strong>
                      <button type="button" onClick={() => setScopeItems(scopeItems.filter((_, i) => i !== idx))} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer", fontWeight: 700 }}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontWeight: 800, fontSize: 14 }}>
              <span>Modular Wood Work Total</span>
              <span style={{ color: GOLD_DARK }}>{formatINR(totals.woodWorkTotal)}</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button type="button" style={ui.ghostBtn} onClick={() => setStep(1)}>Previous</button>
            <button type="button" style={ui.goldBtn} onClick={() => setStep(3)}>Continue</button>
          </div>
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && (
        <div>
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Accessories Catalogue</h3>
                <span style={{ fontSize: 12, color: "#64748B" }}>Select multiple images, enter qty &amp; price manually after selecting, then click Add Selected</span>
              </div>
              {Object.keys(selectedCatalogueMap).length > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <button
                    type="button"
                    style={ui.ghostBtn}
                    onClick={() => setSelectedCatalogueMap({})}
                  >
                    Clear ({Object.keys(selectedCatalogueMap).length})
                  </button>
                  <button
                    type="button"
                    style={ui.goldBtn}
                    onClick={() => {
                      const itemsToAdd = PREDEFINED_ACCESSORIES.filter((it) => selectedCatalogueMap[it.id]).map((it) => {
                        const cfg = selectedCatalogueMap[it.id] || {};
                        const q = Math.max(1, parseFloat(cfg.qty) || 1);
                        const p = Math.max(0, parseFloat(cfg.price) || 0);
                        return {
                          id: `${Date.now()}-${it.id}`,
                          name: it.name,
                          brand: accBrand,
                          unit: it.unit || accUnit,
                          quantity: q,
                          price: p,
                          total: Math.round(q * p),
                          image: it.image,
                          images: it.image ? [it.image] : [],
                          photo: it.image,
                        };
                      });
                      if (itemsToAdd.length > 0) {
                        setAccessories((prev) => [...prev, ...itemsToAdd]);
                        setSelectedCatalogueMap({});
                      }
                    }}
                  >
                    Add Selected ({Object.keys(selectedCatalogueMap).length})
                  </button>
                </div>
              )}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(165px, 1fr))", gap: 10 }}>
              {PREDEFINED_ACCESSORIES.map((item) => {
                const entry = selectedCatalogueMap[item.id];
                const isSelected = Boolean(entry);
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedCatalogueMap((prev) => {
                        if (prev[item.id]) {
                          const next = { ...prev };
                          delete next[item.id];
                          return next;
                        }
                        return {
                          ...prev,
                          [item.id]: { qty: "1", price: item.price ? String(item.price) : "" },
                        };
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.currentTarget.click();
                      }
                    }}
                    style={{
                      textAlign: "left",
                      padding: 8,
                      borderRadius: 10,
                      border: isSelected ? `2px solid ${GOLD}` : "1px solid #E2E8F0",
                      background: isSelected ? "#FEF9EC" : "#FFFFFF",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                      position: "relative",
                    }}
                  >
                    {isSelected && (
                      <span style={{ position: "absolute", top: 12, right: 12, background: GOLD, color: "#FFFFFF", fontSize: 10.5, fontWeight: 800, padding: "2px 7px", borderRadius: 999 }}>
                        ✓ Selected
                      </span>
                    )}
                    <img
                      src={item.image}
                      alt={item.name}
                      style={{ width: "100%", height: 96, objectFit: "cover", borderRadius: 6, background: "#F8FAFC" }}
                    />
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#0F172A", lineHeight: 1.25 }}>
                      {item.name}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto" }}>
                      <span style={{ fontSize: 10.5, color: "#64748B" }}>{item.category}</span>
                      {item.price ? (
                        <span style={{ fontSize: 11.5, fontWeight: 800, color: GOLD_DARK }}>{formatINR(item.price)}</span>
                      ) : null}
                    </div>
                    {isSelected && (
                      <div
                        style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: 6, marginTop: 4, paddingTop: 6, borderTop: "1px dashed #E5D4A0" }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div>
                          <label style={{ fontSize: 10, color: "#64748B", fontWeight: 700 }}>Qty</label>
                          <input
                            type="number"
                            min="1"
                            value={entry.qty}
                            onChange={(e) => setSelectedCatalogueMap((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], qty: e.target.value },
                            }))}
                            style={{ ...ui.input, padding: "4px 6px", fontSize: 11.5 }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: 10, color: "#64748B", fontWeight: 700 }}>Price (₹)</label>
                          <input
                            type="number"
                            min="0"
                            placeholder="Enter ₹"
                            value={entry.price}
                            onChange={(e) => setSelectedCatalogueMap((prev) => ({
                              ...prev,
                              [item.id]: { ...prev[item.id], price: e.target.value },
                            }))}
                            style={{ ...ui.input, padding: "4px 6px", fontSize: 11.5 }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={ui.card}>
            <h3 style={{ margin: "0 0 14px", fontSize: 16, fontWeight: 800 }}>Accessories</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr 0.8fr 0.8fr", gap: 12, alignItems: "start" }}>
              <div>
                <label style={ui.label}>Accessories Name</label>
                <input type="text" placeholder="Accessory name" value={accName} onChange={(e) => setAccName(e.target.value)} style={ui.input} />
                <label style={{ ...ui.label, marginTop: 10 }}>Photo (optional)</label>
                <input
                  type="file"
                  accept="image/*"
                  style={ui.input}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const r = new FileReader();
                    r.onload = () => setAccPhoto(String(r.result || ""));
                    r.readAsDataURL(file);
                  }}
                />
              </div>
              <div>
                <label style={ui.label}>Brand</label>
                {accBrands.map((b) => (
                  <button key={b} type="button" style={ui.optionBtn(accBrand === b)} onClick={() => setAccBrand(b)}>{b}</button>
                ))}
                <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Accessory Brand", setAccBrands); if (v) setAccBrand(v); }}>+ Add More</button>
              </div>
              <div>
                <label style={ui.label}>Unit</label>
                {accUnits.map((u) => (
                  <button key={u} type="button" style={ui.optionBtn(accUnit === u)} onClick={() => setAccUnit(u)}>{u}</button>
                ))}
                <button type="button" style={ui.addMoreBtn} onClick={() => { const v = promptAddOption("Accessory Unit", setAccUnits); if (v) setAccUnit(v); }}>+ Add More</button>
              </div>
              <div>
                <label style={ui.label}>Quantity</label>
                <input type="number" min="1" value={accQty} onChange={(e) => setAccQty(e.target.value)} style={ui.input} />
              </div>
              <div>
                <label style={ui.label}>Price (₹)</label>
                <input type="number" min="0" value={accPrice} onChange={(e) => setAccPrice(e.target.value)} style={ui.input} />
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #E2E8F0", paddingTop: 12, marginTop: 14 }}>
              <span style={{ fontWeight: 700 }}>Amount</span>
              <span style={{ fontWeight: 800, color: GOLD_DARK }}>{formatINR(draftAccAmount)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
              <button type="button" style={ui.goldBtn} onClick={handleAddAccessory}>ADD ACCESSORIES</button>
            </div>
          </div>

          <div style={ui.card}>
            <h3 style={{ margin: "0 0 10px", fontSize: 15, fontWeight: 800 }}>Selected Accessories</h3>
            {accessories.length === 0 ? (
              <div style={{ border: "1px dashed #CBD5E1", borderRadius: 8, padding: 18, textAlign: "center", fontSize: 12.5, color: "#64748B" }}>
                No accessories added.
              </div>
            ) : (
              accessories.map((a, idx) => (
                <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, border: "1px solid #E2E8F0", borderRadius: 8, padding: "8px 12px", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}>
                    {a.image || a.photo ? (
                      <img src={a.image || a.photo} alt={a.name} style={{ width: 38, height: 38, objectFit: "cover", borderRadius: 6, border: "1px solid #E2E8F0" }} />
                    ) : null}
                    <div>
                      <strong>{a.name}</strong> ({a.brand} &middot; {a.unit})
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input
                      type="number"
                      min="1"
                      aria-label="Quantity"
                      value={a.quantity}
                      onChange={(e) => {
                        const q = Math.max(1, parseFloat(e.target.value) || 1);
                        setAccessories((prev) => prev.map((item, i) => (i === idx ? { ...item, quantity: q, total: Math.round(q * (Number(item.price) || 0)) } : item)));
                      }}
                      style={{ ...ui.input, width: 64, padding: "4px 6px", fontSize: 12 }}
                    />
                    <span style={{ fontSize: 12, color: "#64748B" }}>× ₹</span>
                    <input
                      type="number"
                      min="0"
                      aria-label="Price"
                      value={a.price}
                      onChange={(e) => {
                        const p = Math.max(0, parseFloat(e.target.value) || 0);
                        setAccessories((prev) => prev.map((item, i) => (i === idx ? { ...item, price: p, total: Math.round((Number(item.quantity) || 1) * p) } : item)));
                      }}
                      style={{ ...ui.input, width: 92, padding: "4px 6px", fontSize: 12 }}
                    />
                    <strong style={{ color: GOLD_DARK, minWidth: 80, textAlign: "right" }}>{formatINR(a.total)}</strong>
                    <button type="button" onClick={() => setAccessories(accessories.filter((_, i) => i !== idx))} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer", fontWeight: 700 }}>✕</button>
                  </div>
                </div>
              ))
            )}
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontWeight: 800, fontSize: 14 }}>
              <span>Accessories Total</span>
              <span style={{ color: GOLD_DARK }}>{formatINR(totals.accessoriesTotal)}</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button type="button" style={ui.ghostBtn} onClick={() => setStep(2)}>Previous</button>
            <button type="button" style={ui.goldBtn} onClick={() => setStep(4)}>Continue</button>
          </div>
        </div>
      )}

      {/* STEP 4 */}
      {step === 4 && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 14, marginBottom: 16 }}>
            <div style={ui.card}>
              <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 800 }}>Discount &amp; GST</h3>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label style={ui.label}>Discount type</label>
                  <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} style={ui.input}>
                    <option value="PERCENT">percent</option>
                    <option value="FIXED">fixed (₹)</option>
                  </select>
                </div>
                <div>
                  <label style={ui.label}>Discount</label>
                  <input type="number" min="0" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} style={ui.input} />
                </div>
                <div>
                  <label style={ui.label}>GST percentage</label>
                  <input type="number" min="0" value={gstPercent} onChange={(e) => setGstPercent(e.target.value)} style={ui.input} />
                </div>
                <div>
                  <label style={ui.label}>GST mode</label>
                  <select value={gstMode} onChange={(e) => setGstMode(e.target.value)} style={ui.input}>
                    <option value="exclusive">exclusive</option>
                    <option value="inclusive">inclusive</option>
                    <option value="as_per_actual">as per actual</option>
                  </select>
                </div>
              </div>
              <div style={{ fontSize: 11.5, color: "#64748B", marginTop: 10 }}>
                Inclusive rates already include GST; exclusive rates add GST after discount.
              </div>
            </div>

            <div style={ui.card}>
              <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 800 }}>Quotation total</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13 }}>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F5F9", paddingBottom: 6 }}>
                  <span>Subtotal</span><strong>{formatINR(totals.subtotal)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F5F9", paddingBottom: 6 }}>
                  <span>Discount</span><strong>{formatINR(totals.discountAmt)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F5F9", paddingBottom: 6 }}>
                  <span>Taxable value</span><strong>{formatINR(totals.taxableValue)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid #F1F5F9", paddingBottom: 6 }}>
                  <span>GST ({totals.gstPct}%)</span><strong>{gstMode === "as_per_actual" ? "As per Actuals" : formatINR(totals.gstAmount)}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 4, fontSize: 15, fontWeight: 800 }}>
                  <span>Grand total</span><span style={{ color: GOLD_DARK }}>{formatINR(totals.grandTotal)}</span>
                </div>
              </div>
            </div>
          </div>

          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Terms &amp; Conditions</h3>
              <button
                type="button"
                style={ui.ghostBtn}
                onClick={() => {
                  const t = window.prompt("Enter custom term:");
                  if (t && t.trim()) setSelectedTerms((prev) => [...prev, t.trim()]);
                }}
              >
                + Custom Term
              </button>
            </div>
            <label style={ui.label}>Select reusable term</label>
            <select
              value=""
              onChange={(e) => {
                const v = e.target.value;
                if (v && !selectedTerms.includes(v)) setSelectedTerms((prev) => [...prev, v]);
              }}
              style={{ ...ui.input, marginBottom: 10 }}
            >
              <option value="">Select approved term</option>
              {masterTerms.map((t, i) => (
                <option key={i} value={t}>{t}</option>
              ))}
            </select>
            {selectedTerms.map((t, idx) => (
              <div key={idx} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "6px 0", borderBottom: "1px solid #F1F5F9" }}>
                <span>{t}</span>
                <button type="button" onClick={() => setSelectedTerms(selectedTerms.filter((_, i) => i !== idx))} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer" }}>✕</button>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <button type="button" style={ui.ghostBtn} onClick={() => setStep(3)}>Previous</button>
            <button type="button" style={ui.goldBtn} onClick={() => setStep(5)}>Continue</button>
          </div>
        </div>
      )}

      {/* STEP 5 */}
      {step === 5 && (
        <div>
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>Payment schedule</h3>
                <p style={{ margin: "2px 0 0", fontSize: 12, color: "#64748B" }}>Set the payment milestones for this project.</p>
              </div>
              <button
                type="button"
                style={ui.ghostBtn}
                onClick={() => setMilestones([...milestones, { milestoneName: "New Stage", percentage: 0, stage: "Custom condition" }])}
              >
                + Add milestone
              </button>
            </div>
            {milestones.map((m, idx) => (
              <div key={idx} style={{ display: "grid", gridTemplateColumns: "1.3fr 80px 110px 1.4fr auto", gap: 8, marginBottom: 8, alignItems: "center" }}>
                <input type="text" value={m.milestoneName} onChange={(e) => { const n = [...milestones]; n[idx].milestoneName = e.target.value; setMilestones(n); }} style={ui.input} />
                <input type="number" value={m.percentage} onChange={(e) => { const n = [...milestones]; n[idx].percentage = Number(e.target.value) || 0; setMilestones(n); }} style={ui.input} />
                <div style={{ fontSize: 12.5, fontWeight: 700, textAlign: "right", color: GOLD_DARK }}>
                  {formatINR(Math.round((totals.grandTotal * (Number(m.percentage) || 0)) / 100))}
                </div>
                <input type="text" value={m.stage || ""} onChange={(e) => { const n = [...milestones]; n[idx].stage = e.target.value; setMilestones(n); }} style={ui.input} />
                <button type="button" onClick={() => setMilestones(milestones.filter((_, i) => i !== idx))} style={{ border: "none", background: "none", color: "#DC2626", cursor: "pointer", fontWeight: 700 }}>✕</button>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
            <button type="button" style={ui.ghostBtn} onClick={() => setStep(2)}>Edit BOQ</button>
            <button type="button" style={ui.goldBtn} onClick={() => downloadQuotationPdf(buildPreviewQuotationObj())}>Download PDF</button>
            {onShareEmail && (
              <button type="button" style={ui.ghostBtn} onClick={() => onShareEmail(buildPreviewQuotationObj())}>Share via Email</button>
            )}
            <button type="button" style={ui.ghostBtn} onClick={handleWhatsAppShare}>Share via WhatsApp</button>
            <button type="button" style={{ ...ui.goldBtn, marginLeft: "auto" }} disabled={saving} onClick={() => handleSave(false)}>
              {saving ? "Saving..." : "Save & Finalize Quotation"}
            </button>
          </div>

          <div style={{ border: "1px solid #E5DFD3", borderRadius: 12, overflow: "hidden", height: "72vh", background: CREAM_BG }}>
            <iframe title="Live Quotation Preview" style={{ width: "100%", height: "100%", border: "none" }} srcDoc={previewHtml} />
          </div>
        </div>
      )}

      {/* ESTIMATE CALCULATOR MODAL */}
      {showCalcModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#FFFFFF", borderRadius: 12, padding: 20, maxWidth: 420, width: "92%", border: "1px solid #E5DFD3" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: 16, fontWeight: 800 }}>Quick Estimate Summary</h3>
            <div style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span>Current Draft Item:</span><strong>{formatINR(draftItemAmount)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span>Added Wood Work Items:</span><strong>{formatINR(totals.woodWorkTotal)}</strong></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span>Accessories:</span><strong>{formatINR(totals.accessoriesTotal)}</strong></div>
            </div>
            <button type="button" style={ui.goldBtn} onClick={() => setShowCalcModal(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
