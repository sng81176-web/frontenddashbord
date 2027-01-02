/**
 * quotationWebPdf.js
 * ─────────────────────────────────────────────────────────────────────────────
 * Professional Web PDF & Print Generator for ARU HOME SOLUTIONS Quotations & Transactions.
 * Generates branded multi-page printable document matching corporate standards.
 */

import { COMPANY_LOGO_DATA_URL } from "../constants/companyLogo";
import {
  getMasterQuotationCompany,
  getMasterQuotationTerms,
} from "../constants/quotationMasterTemplate";
import api from "./api";
import { renderHtmlToPdfBlob } from "./pdfHtmlRenderer";

const API_HOST = api.defaults.baseURL.replace(/\/api\/?$/, "");

export function resolvePdfImageSrc(img) {
  if (!img || typeof img !== "string") return "";
  const trimmed = img.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("data:") || trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  if (trimmed.startsWith("/hardware-accessories/") || trimmed.startsWith("hardware-accessories/")) {
    const pathPart = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
    if (typeof window !== "undefined" && window.location && window.location.origin) {
      return `${window.location.origin}${pathPart}`;
    }
    return `${API_HOST}${pathPart}`;
  }
  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${API_HOST}${normalized}`;
}

export function formatINR(v) {
  if (v === undefined || v === null || isNaN(v)) return "₹0";
  return "₹" + Math.round(Number(v)).toLocaleString("en-IN");
}

export function formatDate(d) {
  if (!d) return "—";
  try {
    const date = new Date(d);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(d);
  }
}

export function formatDateTime(d) {
  if (!d) return "—";
  try {
    const date = new Date(d);
    return date.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(d);
  }
}

export function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function utf8ToBase64(str) {
  if (!str) return "";
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export function buildQuotationHtml(q) {
  const company = getMasterQuotationCompany(null, q.companyDetails);

  const client = q.client || {
    name: q.customerName || "",
    company: "",
    phone: q.customerPhone || "",
    email: q.customerEmail || "",
    address: q.customerAddress || q.siteLocation || "",
    gstin: "",
  };

  const quotationNumber = q.quotationNumber || q.quotationNo || "QT-2026-0001";
  const qDate = formatDate(q.quotationDate || q.date || new Date());
  const vUntil = formatDate(
    q.validUntil || new Date(Date.now() + 30 * 86400000),
  );
  const status = (q.status || "Draft").toUpperCase();

  // ── Group Items by Room / Area ─────────────────────────────────────────────
  let roomGroups = {};

  if (Array.isArray(q.items) && q.items.length > 0) {
    q.items.forEach((item) => {
      const room = item.room || "General Works";
      if (!roomGroups[room]) roomGroups[room] = [];
      roomGroups[room].push(item);
    });
  } else if (Array.isArray(q.sections) && q.sections.length > 0) {
    // Backward compatibility with legacy sections
    q.sections.forEach((sec) => {
      roomGroups[sec.name] = (sec.items || []).map((it) => ({
        ...it,
        room: sec.name,
        name: it.description,
        quantity: parseFloat(it.qty) || 1,
        rate: parseFloat(it.rate) || 0,
        amount: (parseFloat(it.qty) || 1) * (parseFloat(it.rate) || 0),
      }));
    });
  } else {
    roomGroups["General Works"] = [];
  }

  // ── Build Room Work Item Tables ────────────────────────────────────────────
  let globalItemIndex = 0;
  let computedSubtotal = 0;
  const roomSummaryRows = [];
  const techSpecBlocks = [];

  const roomSectionsHtml = Object.keys(roomGroups)
    .map((roomName) => {
      const items = roomGroups[roomName];
      const getItemAmt = (it) => {
        const baseAmt = Math.round((it.quantity || 1) * (it.rate || 0));
        const accTotal = (it.accessories || []).reduce(
          (sum, a) => {
            if (
              a.name &&
              it.name &&
              a.name.trim().toLowerCase() === it.name.trim().toLowerCase()
            )
              return sum;
            return (
              sum +
              (a.cost !== undefined
                ? Number(a.cost)
                : (Number(a.qty) || 1) * (Number(a.unitPrice) || 0))
            );
          },
          0,
        );
        const expected = baseAmt + accTotal;
        return it.amount !== undefined && Number(it.amount) > expected
          ? Number(it.amount)
          : expected;
      };

      const roomTotal = items.reduce((acc, it) => acc + getItemAmt(it), 0);
      computedSubtotal += roomTotal;
      roomSummaryRows.push({ roomName, count: items.length, total: roomTotal });

      const itemRows = items
        .map((it) => {
          globalItemIndex++;
          const amt = getItemAmt(it);

          // Optional item image (no float so html2pdf never overlaps text)
          const itemImg = it.image || (Array.isArray(it.images) && it.images[0]) || "";

          // Kitchen layout if applicable
          const layoutLabel = it.layout || it.kitchenLayout || it.specifications?.layout || "";

          // Specs list (only non-empty)
          const specs = it.specifications || {};
          const specEntries = Object.entries(specs).filter(([_, v]) =>
            Boolean(v),
          );
          const specsCellHtml =
            specEntries.length > 0
              ? specEntries
                  .map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`)
                  .join("")
              : "";

          // Collect Technical Specification Card if item has specs or measurements
          const m = it.measurements;
          const hasTechDetails = specEntries.length > 0 || (m && (m.length > 0 || m.calculatedArea > 0)) || layoutLabel;
          if (hasTechDetails) {
            techSpecBlocks.push(`
              <div style="border: 1px solid #E5DFD3; border-radius: 6px; padding: 8px 12px; margin-bottom: 8px; background: #FDFBF7; page-break-inside: avoid;">
                <div style="display: flex; justify-content: space-between; border-bottom: 1px solid #E5DFD3; padding-bottom: 4px; margin-bottom: 6px; font-size: 8.5pt; font-weight: 700; color: #0F172A;">
                  <span>${globalItemIndex}. ${escapeHtml(it.name)} <span style="font-weight: 500; color: #64748B;">(${escapeHtml(roomName)})</span></span>
                  ${layoutLabel ? `<span style="color: #854D0E;">Layout: ${escapeHtml(layoutLabel)}</span>` : ""}
                </div>
                <table style="width: 100%; border-collapse: collapse; font-size: 7.8pt; color: #334155;">
                  <tr>
                    ${specs.carcass || specs.carcassBrand ? `<td style="width: 33%; vertical-align: top; padding-right: 8px;"><strong>Carcass:</strong> ${escapeHtml([specs.carcass, specs.carcassBrand].filter(Boolean).join(" • "))}</td>` : ""}
                    ${specs.shutter || specs.finish || specs.shutterBrand || specs.brand ? `<td style="width: 33%; vertical-align: top; padding-right: 8px;"><strong>Shutter:</strong> ${escapeHtml([specs.shutter, specs.finish, specs.shutterBrand || specs.brand].filter(Boolean).join(" • "))}</td>` : ""}
                    ${specs.hardware || specs.hardwareBrand || specs.thickness ? `<td style="width: 34%; vertical-align: top;"><strong>Hardware / Specs:</strong> ${escapeHtml([specs.hardware, specs.hardwareBrand, specs.thickness].filter(Boolean).join(" • "))}</td>` : ""}
                  </tr>
                  ${
                    m && (m.length > 0 || m.calculatedArea > 0)
                      ? `<tr><td colspan="3" style="padding-top: 4px; color: #475569;"><strong>Measurements:</strong> ${m.length || 0} × ${m.height || m.width || 0}${m.calculatedArea ? ` = ${m.calculatedArea} ${escapeHtml(it.unit || "Sq Ft")}` : ""} &bull; Qty: ${it.quantity || 1} &bull; Rate: ${formatINR(it.rate || 0)} &bull; Amount: <strong>${formatINR(amt)}</strong></td></tr>`
                      : ""
                  }
                </table>
              </div>
            `);
          }

          // Accessories list
          const accs = it.accessories || [];
          const accsHtml =
            accs.length > 0
              ? `<div class="item-accs"><strong>Accessories:</strong> ${accs
                  .map((a) => {
                    const qty = a.qty || 1;
                    const unitPrice =
                      a.unitPrice || (a.cost ? Math.round(a.cost / qty) : 0);
                    const totalCost = a.cost || qty * unitPrice;
                    return `${escapeHtml(a.name)} (${qty} × ${formatINR(unitPrice)} = ${formatINR(totalCost)})`;
                  })
                  .join("; ")}</div>`
              : "";

          // Dimension info
          const dimText =
            m && m.length > 0 && (m.height > 0 || m.width > 0)
              ? `${m.length} × ${m.height || m.width}${m.calculatedArea ? ` (${m.calculatedArea} ${escapeHtml(it.unit || "")})` : ""}`
              : it.dimensions || "";

          return `
            <tr style="page-break-inside: avoid;">
              <td class="center font-bold">${globalItemIndex}</td>
              <td>
                <div style="${itemImg ? "display: flex; align-items: flex-start; gap: 8px;" : ""}">
                  ${itemImg ? `<img src="${resolvePdfImageSrc(itemImg)}" style="width: 42px; height: 42px; object-fit: cover; border-radius: 4px; border: 1px solid #E2E8F0; flex-shrink: 0;" />` : ""}
                  <div style="min-width: 0; flex: 1;">
                    <div class="item-name">${escapeHtml(it.name)}</div>
                    ${it.description ? `<div class="item-desc">${escapeHtml(it.description)}</div>` : ""}
                    ${dimText ? `<div class="item-specs"><strong>Dimensions:</strong> ${escapeHtml(dimText)}</div>` : ""}
                    ${accsHtml}
                    ${it.remarks ? `<div class="item-note">Note: ${escapeHtml(it.remarks)}</div>` : ""}
                  </div>
                </div>
              </td>
              <td style="font-size: 7.8pt; color: #334155;">${specsCellHtml || "Standard"}</td>
              <td class="center">${escapeHtml(it.unit || "Nos")}</td>
              <td class="center font-bold">${it.quantity || 1}</td>
              <td class="right">${formatINR(it.rate || 0)}</td>
              <td class="right font-bold">${formatINR(amt)}</td>
            </tr>
          `;
        })
        .join("");

      return `
        <div class="room-block">
          <table class="room-header-table">
            <tr>
              <td>${escapeHtml(roomName.toUpperCase())} <span style="font-weight: 500; font-size: 8pt; color: #64748B;">(${items.length} ${items.length === 1 ? "item" : "items"})</span></td>
              <td class="right" style="color: #854D0E;">Room Subtotal: ${formatINR(roomTotal)}</td>
            </tr>
          </table>
          <table class="item-table">
            <thead>
              <tr>
                <th class="center" style="width: 6%;">Sr.</th>
                <th style="width: 32%;">Item / Description</th>
                <th style="width: 22%;">Specifications</th>
                <th class="center" style="width: 8%;">Unit</th>
                <th class="center" style="width: 7%;">Qty</th>
                <th class="right" style="width: 12%;">Rate</th>
                <th class="right" style="width: 13%;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${itemRows}
              <tr style="background: #F8FAFC; border-top: 1.5px solid #CBD5E1; page-break-inside: avoid;">
                <td colspan="6" class="right font-bold" style="color: #334155;">${escapeHtml(roomName)} Subtotal:</td>
                <td class="right font-bold" style="color: #0F172A;">${formatINR(roomTotal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      `;
    })
    .join("");

  // ── Standalone Accessories ─────────────────────────────────────────────
  const standaloneAccessories = Array.isArray(q.standaloneAccessories)
    ? q.standaloneAccessories
    : [];
  const accessoriesTotal = standaloneAccessories.reduce(
    (sum, a) =>
      sum +
      (Number(a.total) || (Number(a.quantity) || 1) * (Number(a.price) || 0)),
    0,
  );

  const hasAccImages = standaloneAccessories.some((acc) =>
    (Array.isArray(acc.images) && acc.images.filter(Boolean).length > 0) || Boolean(acc.image || acc.photo)
  );

  const standaloneAccHtml =
    standaloneAccessories.length > 0
      ? `
      <div class="section-title">Accessories</div>
      <table class="item-table">
        <thead>
          <tr>
            <th class="center" style="width: 5%;">Sr.</th>
            ${hasAccImages ? '<th class="center" style="width: 12%;">Image</th>' : ''}
            <th style="width: ${hasAccImages ? '45%' : '57%'};">Accessory Name &amp; Brand</th>
            <th class="center" style="width: 8%;">Unit</th>
            <th class="center" style="width: 8%;">Qty</th>
            <th class="right" style="width: 10%;">Price</th>
            <th class="right" style="width: 12%;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${standaloneAccessories
            .map((acc, idx) => {
              const accTotal =
                Number(acc.total) ||
                (Number(acc.quantity) || 1) * (Number(acc.price) || 0);
              const allAccImages = Array.isArray(acc.images) && acc.images.length > 0
                ? acc.images.filter(Boolean)
                : (acc.image || acc.photo ? [acc.image || acc.photo] : []);
              const imageCellHtml = allAccImages.length === 0
                ? ''
                : allAccImages.length === 1
                ? `<img src="${resolvePdfImageSrc(allAccImages[0])}" style="max-width: 64px; max-height: 64px; object-fit: contain; border-radius: 4px; border: 1px solid #CBD5E1;" />`
                : `<div style="display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; max-width: 150px; margin: 0 auto;">
                    ${allAccImages.map(img => `<img src="${resolvePdfImageSrc(img)}" style="width: 40px; height: 40px; object-fit: contain; border-radius: 3px; border: 1px solid #CBD5E1; background: #fff;" />`).join("")}
                   </div>`;
              return `
            <tr style="page-break-inside: avoid;">
              <td class="center font-bold">${idx + 1}</td>
              ${hasAccImages ? `<td class="center">${imageCellHtml}</td>` : ''}
              <td>
                <div class="item-name">${escapeHtml(acc.name)}${acc.brand ? ` <span style="font-weight: 500; font-size: 7.8pt; color: #64748B;">(${escapeHtml(acc.brand)})</span>` : ""}</div>
                ${acc.description ? `<div class="item-desc">${escapeHtml(acc.description)}</div>` : ""}
              </td>
              <td class="center">${escapeHtml(acc.unit || "Nos")}</td>
              <td class="center font-bold">${acc.quantity || 1}</td>
              <td class="right">${formatINR(acc.price || 0)}</td>
              <td class="right font-bold">${formatINR(accTotal)}</td>
            </tr>
          `;
            })
            .join("")}
          <tr style="background: #FDFBF7; border-top: 1.5px solid #A77B16; page-break-inside: avoid;">
            <td colspan="${hasAccImages ? 6 : 5}" class="right font-bold" style="color: #854D0E;">Accessories Total:</td>
            <td class="right font-bold" style="color: #854D0E;">${formatINR(accessoriesTotal)}</td>
          </tr>
        </tbody>
      </table>`
      : "";

  // ── Pricing Breakdown ──────────────────────────────────────────────────────
  const pricing = q.pricing || {};
  const subtotal =
    pricing.subtotal !== undefined
      ? pricing.subtotal
      : computedSubtotal + accessoriesTotal;
  const handlingFee =
    pricing.handlingFeeAmount !== undefined
      ? pricing.handlingFeeAmount
      : Math.round(subtotal * 0.02);
  const designFee =
    pricing.designFeeAmount !== undefined
      ? pricing.designFeeAmount
      : Math.round(subtotal * 0.02);
  const transportCharges = pricing.transportCharges || 0;
  const discount = pricing.discountAmount || 0;
  const taxable =
    pricing.taxableAmount !== undefined
      ? pricing.taxableAmount
      : subtotal + handlingFee + designFee + transportCharges - discount;
  const totalGst =
    pricing.totalGstAmount !== undefined
      ? pricing.totalGstAmount
      : Math.round(taxable * 0.18);
  const cgst = Math.round(totalGst / 2);
  const sgst = totalGst - cgst;
  const grandTotal =
    pricing.grandTotal !== undefined ? pricing.grandTotal : taxable + totalGst;
  const amountInWords = pricing.amountInWords || "";

  // ── Payment Milestones ─────────────────────────────────────────────────────
  const milestones = q.paymentMilestones || [];
  const milestonesHtml =
    milestones.length > 0
      ? `
      <div class="section-title">5. Payment Milestones</div>
      <table class="standard-table">
        <thead>
          <tr>
            <th style="width: 5%;" class="center">#</th>
            <th style="width: 35%;">Milestone / Stage</th>
            <th style="width: 40%;">Stage Description / Deliverables</th>
            <th class="center" style="width: 8%;">Share (%)</th>
            <th class="right" style="width: 12%;">Payable</th>
          </tr>
        </thead>
        <tbody>
          ${milestones
            .map(
              (m, idx) => `
            <tr>
              <td class="center">${idx + 1}</td>
              <td><strong>${escapeHtml(m.milestoneName)}</strong></td>
              <td>${escapeHtml(m.stage || "As per stage completion approval")}</td>
              <td class="center font-bold">${m.percentage}%</td>
              <td class="right font-bold">${formatINR(m.amount || Math.round(grandTotal * (m.percentage / 100)))}</td>
            </tr>
          `,
            )
            .join("")}
          <tr style="background: #F8FAFC; border-top: 1.5px solid #CBD5E1;">
            <td colspan="3" class="right font-bold">Total Payment Schedule:</td>
            <td class="center font-bold">${milestones.reduce((s, m) => s + (Number(m.percentage) || 0), 0)}%</td>
            <td class="right font-bold">${formatINR(grandTotal)}</td>
          </tr>
        </tbody>
      </table>`
      : "";

  // ── Payment & Transaction History ─────────────────────────────────────────
  const txList = Array.isArray(q.transactions) ? q.transactions : [];

  // Calculate totals from actual database records
  let completedPaidAmount = 0;
  let pendingAmount = 0;
  let refundedAmount = 0;

  txList.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    const st = String(tx.status || "").toUpperCase();
    const type = String(tx.transactionType || "");
    if (st === "COMPLETED" || st === "PAID" || st === "SUCCESS") {
      if (type === "Refund") {
        refundedAmount += amt;
      } else {
        completedPaidAmount += amt;
      }
    } else if (st === "PENDING") {
      pendingAmount += amt;
    } else if (st === "REFUNDED") {
      refundedAmount += amt;
    }
  });

  const netPaidAmount = Math.max(0, completedPaidAmount - refundedAmount);
  const remainingAmount = Math.max(0, grandTotal - netPaidAmount);

  const paySummary = q.paymentSummary || {
    totalAmount: grandTotal,
    paidAmount: netPaidAmount,
    remainingAmount: remainingAmount,
    paymentStatus:
      netPaidAmount >= grandTotal && grandTotal > 0
        ? "PAID"
        : netPaidAmount > 0
          ? "PARTIALLY_PAID"
          : "UNPAID",
  };

  const paymentSummaryHtml = `
    <div class="section-title">6. Payment &amp; Transaction History</div>
    <table class="standard-table">
      <thead>
        <tr>
          <th style="width: 25%;">Payment Status</th>
          <th style="width: 25%;" class="right">Total Amount</th>
          <th style="width: 25%;" class="right">Total Paid</th>
          <th style="width: 25%;" class="right">Balance Remaining</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="font-bold">${escapeHtml(paySummary.paymentStatus.replace("_", " "))}</td>
          <td class="right font-bold">${formatINR(paySummary.totalAmount || grandTotal)}</td>
          <td class="right font-bold" style="color: #A77B16;">${formatINR(paySummary.paidAmount)}</td>
          <td class="right font-bold" style="color: #DC2626;">${formatINR(paySummary.remainingAmount)}</td>
        </tr>
      </tbody>
    </table>

    ${
      txList.length > 0
        ? `
      <table class="standard-table">
        <thead>
          <tr>
            <th style="width: 4%;" class="center">#</th>
            <th style="width: 17%;">Transaction ID</th>
            <th style="width: 13%;">Date &amp; Time</th>
            <th style="width: 14%;">Type &amp; Method</th>
            <th style="width: 14%;">Ref / UTR</th>
            <th style="width: 14%;">Customer / Admin</th>
            <th style="width: 10%;" class="center">Status</th>
            <th class="right" style="width: 14%;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${txList
            .map((tx, idx) => {
              const qRef =
                tx.quotationRef ||
                tx.quotationId?.quotationNumber ||
                (typeof tx.quotationId === "string" ? tx.quotationId : "") ||
                q.quotationNumber ||
                "";
              const invRef =
                tx.invoiceRef ||
                tx.invoiceId?.invoiceNumber ||
                (typeof tx.invoiceId === "string" ? tx.invoiceId : "");
              const cust =
                tx.customerName ||
                tx.customerId?.name ||
                q.client?.name ||
                "";
              const emp =
                tx.employeeName ||
                tx.employeeId?.name ||
                tx.adminName ||
                "";
              const notes = tx.description || tx.notes || "";
              const recordedBy = tx.createdByName || "";
              const st = tx.status || "Completed";
              const stUpper = String(st).toUpperCase();
              const badgeColor =
                stUpper === "COMPLETED" ||
                stUpper === "PAID" ||
                stUpper === "SUCCESS"
                  ? "#166534"
                  : stUpper === "PENDING"
                    ? "#B45309"
                    : stUpper === "REFUNDED"
                      ? "#A77B16"
                      : "#DC2626";

              return `
            <tr>
              <td class="center">${idx + 1}</td>
              <td>
                <strong>${escapeHtml(tx.transactionId || tx.referenceId || "TXN")}</strong>
                ${recordedBy ? `<div style="font-size: 7pt; color: #64748B;">By: ${escapeHtml(recordedBy)}</div>` : ""}
              </td>
              <td>${formatDateTime(tx.transactionDate || tx.createdAt)}</td>
              <td>
                <div style="font-weight: 600;">${escapeHtml(tx.transactionType || "Payment")}</div>
                <div style="font-size: 7.5pt; color: #64748B;">${escapeHtml(tx.paymentMethod || "UPI")}</div>
              </td>
              <td>
                <div>${escapeHtml(tx.referenceId || "—")}</div>
                ${qRef || invRef ? `<div style="font-size: 7pt; color: #64748B;">${qRef ? `Q: ${escapeHtml(qRef)}` : ""} ${invRef ? `Inv: ${escapeHtml(invRef)}` : ""}</div>` : ""}
              </td>
              <td>
                <div style="font-weight: 600; color: #0F172A;">${escapeHtml(cust || "—")}</div>
                ${emp ? `<div style="font-size: 7pt; color: #64748B;">Staff: ${escapeHtml(emp)}</div>` : ""}
                ${notes ? `<div style="font-size: 7pt; color: #64748B; font-style: italic;">${escapeHtml(notes)}</div>` : ""}
              </td>
              <td class="center" style="color: ${badgeColor}; font-weight: 700;">
                ${escapeHtml(st)}
              </td>
              <td class="right font-bold" style="color: ${tx.transactionType === "Refund" ? "#DC2626" : "#0F172A"};">
                ${tx.transactionType === "Refund" ? "-" : ""}${formatINR(tx.amount)}
              </td>
            </tr>
          `;
            })
            .join("")}
        </tbody>
      </table>`
        : ""
    }
  `;

  // ── Bank Details ───────────────────────────────────────────────────────────
  const bank = q.bankDetails || {
    accountName: "ARU HOME SOLUTIONS",
    bankName: "IndusInd Bank Limited",
    accountNumber: "201002880175",
    ifscCode: "INDB0000518",
    branch: "Sector-31, Gurgaon Branch",
    bankAddress:
      "SCO-8, Sector 31/32A HUDA Market, Gurgaon – 122 002, Haryana, India",
  };

  // ── Terms & Conditions ─────────────────────────────────────────────────────
  const terms = getMasterQuotationTerms(null, q.termsAndConditions);
  const selectedRoomsList = Array.isArray(q.selectedRooms) && q.selectedRooms.length > 0
    ? q.selectedRooms
    : Object.keys(roomGroups).filter((r) => r && r !== "General Works");
  const preparedByDisplay = q.preparedByName || q.createdByName || "ARU HOME SOLUTIONS Team";
  const projectDescDisplay = q.projectDescription || q.notes || "";

  const hasAnyItems = Array.isArray(q.items) && q.items.length > 0;
  const page1RoomSummaryHtml = roomSummaryRows.length > 0 && hasAnyItems
    ? `
    <div class="section-title">Project Scope Overview</div>
    <table class="standard-table" style="margin-bottom: 16px;">
      <thead>
        <tr>
          <th style="width: 8%;" class="center">Sr.</th>
          <th style="width: 52%;">Room / Area</th>
          <th style="width: 18%;" class="center">Items</th>
          <th style="width: 22%;" class="right">Estimated Amount</th>
        </tr>
      </thead>
      <tbody>
        ${roomSummaryRows
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="font-bold">${escapeHtml(r.roomName)}</td>
            <td class="center">${r.count}</td>
            <td class="right font-bold">${formatINR(r.total)}</td>
          </tr>
        `,
          )
          .join("")}
        <tr style="background: #FEF9EC; border-top: 1.5px solid #A77B16;">
          <td colspan="3" class="right font-bold" style="color: #854D0E;">Total Room-wise Amount:</td>
          <td class="right font-bold" style="color: #854D0E;">${formatINR(computedSubtotal)}</td>
        </tr>
      </tbody>
    </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Quotation_${escapeHtml(quotationNumber)}</title>
  <style>
    @page {
      size: A4;
      margin: 12mm 14mm 16mm 14mm;
      @bottom-left {
        content: "${escapeHtml(company.name)} • ${escapeHtml(quotationNumber)}";
        font-size: 7.5pt;
        color: #64748B;
      }
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-size: 7.5pt;
        color: #64748B;
      }
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body, .quotation-pdf-root {
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9pt;
      color: #1E293B;
      background: #F7F4EC;
      line-height: 1.45;
      padding: 18px;
    }
    .quotation-sheet {
      background: #FFFFFF;
      border: 1px solid #E5DFD3;
      border-top: 4px solid #A77B16;
      border-radius: 10px;
      padding: 22px 26px;
      max-width: 820px;
      margin: 0 auto;
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.05);
    }
    .quotation-pdf-root {
      background: #FFFFFF !important;
      padding: 0 !important;
    }
    .quotation-pdf-root .quotation-sheet {
      border: none;
      border-top: 4px solid #A77B16;
      border-radius: 0;
      padding: 12px 4px 0;
      max-width: 100%;
      box-shadow: none;
    }
    @media print {
      body {
        background: #FFFFFF !important;
        padding: 0 !important;
      }
      .quotation-sheet {
        border: none !important;
        border-top: 4px solid #A77B16 !important;
        border-radius: 0 !important;
        padding: 12px 0 0 !important;
        max-width: 100% !important;
        box-shadow: none !important;
      }
    }

    /* ── Modern Header ── */
    .header-table {
      width: 100%;
      border-collapse: collapse;
      padding-bottom: 14px;
      margin-bottom: 16px;
      border-bottom: 2px solid #A77B16;
    }
    .header-table td {
      vertical-align: top;
    }
    .company-logo {
      height: 54px;
      width: auto;
      max-width: 240px;
      object-fit: contain;
      margin-bottom: 6px;
      display: block;
    }
    .company-name {
      font-size: 13pt;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: 0.3px;
    }
    .company-details {
      font-size: 8pt;
      color: #64748B;
      line-height: 1.45;
      margin-top: 3px;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 18pt;
      font-weight: 800;
      color: #0F172A;
      letter-spacing: 1.2px;
      text-transform: uppercase;
    }
    .doc-accent-line {
      width: 56px;
      height: 3px;
      background: #A77B16;
      margin: 4px 0 8px auto;
      border-radius: 2px;
    }
    .doc-meta {
      font-size: 8.5pt;
      color: #334155;
      line-height: 1.55;
    }
    .doc-status {
      display: inline-block;
      margin-top: 6px;
      padding: 2px 10px;
      border: 1px solid #E5D4A0;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      color: #854D0E;
      background: #FEF9EC;
      border-radius: 999px;
    }

    /* ── Client & Project Info Cards ── */
    .info-section {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin-bottom: 18px;
      page-break-inside: avoid;
    }
    .info-card {
      width: 49%;
      vertical-align: top;
      border: 1px solid #E5DFD3;
      background: #FDFBF7;
      padding: 12px 14px;
      border-radius: 8px;
    }
    .info-card-title {
      font-size: 8pt;
      font-weight: 800;
      text-transform: uppercase;
      color: #A77B16;
      letter-spacing: 0.7px;
      border-bottom: 1px solid #E2E8F0;
      padding-bottom: 5px;
      margin-bottom: 8px;
    }
    .info-card-name {
      font-size: 10.5pt;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 5px;
    }
    .info-row {
      font-size: 8.2pt;
      color: #475569;
      margin-bottom: 3px;
    }
    .info-row strong {
      color: #1E293B;
    }

    /* ── Section Title ── */
    .section-title {
      font-size: 9.5pt;
      font-weight: 800;
      text-transform: uppercase;
      color: #0F172A;
      letter-spacing: 0.6px;
      border-left: 3px solid #A77B16;
      padding-left: 8px;
      margin-top: 18px;
      margin-bottom: 10px;
      page-break-after: avoid;
    }

    /* ── Room / Scope Group ── */
    .room-block {
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .room-header-table {
      width: 100%;
      border-collapse: collapse;
      background: #FDFBF7;
      border: 1px solid #CBD5E1;
      border-bottom: 2px solid #A77B16;
      border-radius: 6px 6px 0 0;
    }
    .room-header-table td {
      padding: 7px 12px;
      font-size: 9pt;
      font-weight: 800;
      color: #0F172A;
    }

    /* ── Item Table ── */
    .item-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #CBD5E1;
      border-top: none;
      font-size: 8.2pt;
    }
    .item-table th {
      background: #F1F5F9;
      color: #334155;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      padding: 7px 8px;
      border-bottom: 1px solid #CBD5E1;
      border-right: 1px solid #E2E8F0;
    }
    .item-table th:last-child {
      border-right: none;
    }
    .item-table td {
      padding: 7px 8px;
      border-bottom: 1px solid #E2E8F0;
      border-right: 1px solid #E2E8F0;
      vertical-align: top;
      color: #1E293B;
    }
    .item-table td:last-child {
      border-right: none;
    }
    .item-table tbody tr:nth-child(even) {
      background: #FAFAFA;
    }
    .item-name {
      font-weight: 700;
      color: #0F172A;
      font-size: 8.8pt;
      margin-bottom: 2px;
    }
    .item-desc {
      color: #475569;
      margin-bottom: 3px;
      font-size: 7.8pt;
    }
    .item-specs {
      font-size: 7.8pt;
      color: #475569;
      margin-top: 2px;
    }
    .item-accs {
      font-size: 7.8pt;
      color: #475569;
      margin-top: 3px;
    }
    .item-note {
      font-size: 7.5pt;
      color: #64748B;
      font-style: italic;
      margin-top: 2px;
    }

    /* ── Summary Table ── */
    .summary-container {
      width: 100%;
      margin-top: 14px;
      margin-bottom: 14px;
      page-break-inside: avoid;
    }
    .summary-table {
      width: 48%;
      margin-left: auto;
      border-collapse: collapse;
      font-size: 8.8pt;
      border: 1px solid #CBD5E1;
      border-radius: 6px;
      overflow: hidden;
    }
    .summary-table td {
      padding: 6px 12px;
      border-bottom: 1px solid #E2E8F0;
    }
    .summary-table tr.grand-row td {
      background: #A77B16;
      color: #FFFFFF;
      border-top: 2px solid #854D0E;
      font-weight: 800;
      font-size: 10.8pt;
      border-bottom: none;
    }

    /* ── Standard Tables (Milestones, Transactions) ── */
    .standard-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #CBD5E1;
      font-size: 8.2pt;
      margin-bottom: 14px;
      page-break-inside: auto;
    }
    .standard-table thead {
      display: table-header-group;
    }
    .standard-table tbody tr {
      page-break-inside: avoid;
    }
    .standard-table th {
      background: #F1F5F9;
      color: #334155;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      padding: 7px 8px;
      border-bottom: 1px solid #CBD5E1;
      border-right: 1px solid #E2E8F0;
    }
    .standard-table th:last-child {
      border-right: none;
    }
    .standard-table td {
      padding: 6px 8px;
      border-bottom: 1px solid #E2E8F0;
      border-right: 1px solid #E2E8F0;
      color: #1E293B;
    }
    .standard-table td:last-child {
      border-right: none;
    }

    /* ── Terms & Notes ── */
    .terms-block {
      border: 1px solid #E2E8F0;
      border-left: 3px solid #A77B16;
      background: #F8FAFC;
      padding: 10px 14px;
      font-size: 8pt;
      color: #475569;
      line-height: 1.5;
      margin-bottom: 18px;
      border-radius: 0 6px 6px 0;
      page-break-inside: avoid;
    }

    /* ── Signatures ── */
    .signature-table {
      width: 100%;
      margin-top: 28px;
      page-break-inside: avoid;
    }
    .signature-box {
      vertical-align: bottom;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      padding: 12px 14px;
      background: #FAFAFA;
    }
    .signature-line {
      margin-top: 34px;
      padding-top: 5px;
      border-top: 1px solid #94A3B8;
      font-size: 8.8pt;
      font-weight: 700;
      color: #0F172A;
    }
    .signature-sub {
      font-size: 7.8pt;
      color: #64748B;
      margin-top: 2px;
    }

    /* Helper Utilities */
    .center { text-align: center; }
    .right { text-align: right; }
    .font-bold { font-weight: 700; }
  </style>
</head>
<body>
<div class="quotation-sheet">

  <!-- Header -->
  <table class="header-table">
    <tr>
      <td style="width: 60%; vertical-align: top;">
        <img src="${COMPANY_LOGO_DATA_URL}" alt="ARU HOME SOLUTIONS Logo" class="company-logo" style="height: 48px; margin-bottom: 8px;" />
        <div class="company-name" style="color: #8E6E1E; font-size: 16pt; font-weight: 600; letter-spacing: 0.4px;">${escapeHtml(company.name)}</div>
        <div class="company-details" style="color: #64748B; font-size: 8.5pt; margin-top: 4px;">
          ${escapeHtml(company.address)}<br />
          ${escapeHtml(company.phone)} &middot; ${escapeHtml(company.email)}${company.website ? ` &middot; ${escapeHtml(company.website)}` : ""}${company.gstin ? `<br />\n          <strong>GSTIN:</strong> ${escapeHtml(company.gstin)}` : ""}
        </div>
      </td>
      <td style="width: 40%; vertical-align: top;" class="header-right">
        <div class="doc-title" style="font-size: 14pt; font-weight: 800; color: #0F172A; letter-spacing: 0.8px;">QUOTATION</div>
        <div class="doc-meta" style="margin-top: 4px;">
          <div style="font-weight: 800; font-size: 10pt; color: #0F172A;">${escapeHtml(quotationNumber)}${q.revision ? ` (Rev ${q.revision})` : ""}</div>
          <div style="color: #64748B; font-size: 8.5pt; margin-top: 2px;">Date: ${qDate}</div>
          <div style="color: #64748B; font-size: 8.5pt;">Valid until: ${vUntil}</div>
        </div>
      </td>
    </tr>
  </table>

  <!-- 1. Client Information & 2. Project & Site Details -->
  <table class="info-section">
    <tr>
      <td class="info-card" style="width: 49%;">
        <div class="info-card-title">Prepared For (Customer)</div>
        <div class="info-card-name">${escapeHtml(client.name)}</div>
        ${client.company ? `<div class="info-row"><strong>Company:</strong> ${escapeHtml(client.company)}</div>` : ""}
        ${client.phone ? `<div class="info-row"><strong>Phone:</strong> ${escapeHtml(client.phone)}</div>` : ""}
        ${client.email ? `<div class="info-row"><strong>Email:</strong> ${escapeHtml(client.email)}</div>` : ""}
        ${client.address ? `<div class="info-row"><strong>Address:</strong> ${escapeHtml(client.address)}</div>` : ""}
        ${client.gstin ? `<div class="info-row"><strong>GSTIN:</strong> ${escapeHtml(client.gstin)}</div>` : ""}
      </td>
      <td style="width: 2%;"></td>
      <td class="info-card" style="width: 49%;">
        <div class="info-card-title">Project &amp; Site Details</div>
        <div class="info-card-name">${escapeHtml(q.projectTitle || "Interior Design & Execution")}</div>
        ${q.projectType ? `<div class="info-row"><strong>Project Type:</strong> ${escapeHtml(q.projectType)}</div>` : ""}
        ${q.siteLocation || client.address ? `<div class="info-row"><strong>Project Address:</strong> ${escapeHtml(q.siteLocation || client.address)}</div>` : ""}
        ${selectedRoomsList.length > 0 ? `<div class="info-row"><strong>Selected Rooms:</strong> ${escapeHtml(selectedRoomsList.join(", "))}</div>` : ""}
        <div class="info-row"><strong>Prepared By:</strong> ${escapeHtml(preparedByDisplay)}</div>
        ${q.assignedDesignerName ? `<div class="info-row"><strong>Designer:</strong> ${escapeHtml(q.assignedDesignerName)}</div>` : ""}
      </td>
    </tr>
  </table>

  <div style="background: #FEF9EC; border: 1px solid #FDE68A; border-radius: 8px; padding: 10px 14px; margin-bottom: 16px; font-size: 8.3pt; color: #475569; page-break-inside: avoid;">
    <strong style="color: #854D0E;">Proposal Overview:</strong> Thank you for considering <strong>${escapeHtml(company.name)}</strong> for your interior design and execution requirements. This commercial proposal outlines the room-wise Bill of Quantities (BOQ), material specifications, and payment schedule tailored for <strong>${escapeHtml(q.projectTitle || client.name)}</strong>.
    ${projectDescDisplay ? `<div style="margin-top: 4px; color: #334155;"><strong>Notes:</strong> ${escapeHtml(projectDescDisplay)}</div>` : ""}
  </div>

  ${page1RoomSummaryHtml}

  <!-- Room-Wise Modular Wood Work BOQ -->
  <div class="section-title">Modular Wood Work – Room-Wise BOQ</div>
  ${roomSectionsHtml}
  ${
    hasAnyItems
      ? `<div style="background: #FDFBF7; border: 1px solid #E5D4A0; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; display: flex; justify-content: space-between; font-size: 9pt; font-weight: 800; color: #854D0E; page-break-inside: avoid;">
          <span>Modular Wood Work Total</span>
          <span>${formatINR(computedSubtotal)}</span>
        </div>`
      : ""
  }

  ${
    techSpecBlocks.length > 0
      ? `<div class="section-title">Material &amp; Product Specifications</div>
         ${techSpecBlocks.join("")}`
      : ""
  }

  <!-- 4. Standalone Accessories -->
  ${standaloneAccHtml}

  <!-- 4. Milestones -->
  ${milestonesHtml}

  <!-- 5. Cost Summary -->
  <div class="section-title">Financial Summary</div>
  <div class="summary-container">
    <table class="summary-table">
      ${
        computedSubtotal > 0
          ? `
      <tr>
        <td>Total Room-wise Amount:</td>
        <td class="right font-bold">${formatINR(computedSubtotal)}</td>
      </tr>`
          : ""
      }
      ${
        accessoriesTotal > 0
          ? `
      <tr>
        <td>Accessories Subtotal:</td>
        <td class="right font-bold">${formatINR(accessoriesTotal)}</td>
      </tr>`
          : ""
      }
      <tr>
        <td>Subtotal:</td>
        <td class="right font-bold">${formatINR(subtotal)}</td>
      </tr>
      ${
        handlingFee > 0
          ? `
      <tr>
        <td>Handling Charges (${pricing.handlingFeePercent || 2}%):</td>
        <td class="right">${formatINR(handlingFee)}</td>
      </tr>`
          : ""
      }
      ${
        designFee > 0
          ? `
      <tr>
        <td>Designing / Consultation Fees (${pricing.designFeePercent || 2}%):</td>
        <td class="right">${formatINR(designFee)}</td>
      </tr>`
          : ""
      }
      ${
        transportCharges > 0
          ? `
      <tr>
        <td>Transport / Freight Charges:</td>
        <td class="right">${formatINR(transportCharges)}</td>
      </tr>`
          : ""
      }
      ${
        discount > 0
          ? `
      <tr>
        <td style="color: #A77B16;">Discount (${pricing.discountType === "PERCENT" ? `${pricing.discountValue || 0}%` : "Fixed"}):</td>
        <td class="right" style="color: #A77B16;">-${formatINR(discount)}</td>
      </tr>`
          : ""
      }
      <tr style="border-top: 1px solid #CBD5E1;">
        <td class="font-bold">Taxable Value:</td>
        <td class="right font-bold">${formatINR(taxable)}</td>
      </tr>
      ${
        pricing.gstType === "AS_PER_ACTUAL"
          ? `
      <tr>
        <td>GST (18%):</td>
        <td class="right" style="color: #A77B16; font-weight: 600;">As per Actuals</td>
      </tr>`
          : `
      <tr>
        <td>CGST (${(pricing.gstPercent || 18) / 2}%):</td>
        <td class="right">${formatINR(cgst)}</td>
      </tr>
      <tr>
        <td>SGST (${(pricing.gstPercent || 18) / 2}%):</td>
        <td class="right">${formatINR(sgst)}</td>
      </tr>`
      }
      <tr class="grand-row">
        <td>Grand Total:</td>
        <td class="right">${formatINR(grandTotal)}</td>
      </tr>
      ${
        paySummary.paidAmount > 0
          ? `
      <tr>
        <td style="color: #166534; font-weight: 600;">Advance / Amount Paid:</td>
        <td class="right font-bold" style="color: #166534;">-${formatINR(paySummary.paidAmount)}</td>
      </tr>
      <tr style="background: #FEF9EC;">
        <td class="font-bold" style="color: #854D0E;">Balance Payable:</td>
        <td class="right font-bold" style="color: #854D0E;">${formatINR(paySummary.remainingAmount)}</td>
      </tr>`
          : ""
      }
    </table>
  </div>
  ${
    amountInWords
      ? `<div style="font-size: 8.5pt; color: #334155; margin-bottom: 12px;"><strong>Amount in Words:</strong> ${escapeHtml(amountInWords)}</div>`
      : ""
  }
  ${
    pricing.gstType === "AS_PER_ACTUAL"
      ? `<div style="font-size: 8.5pt; color: #475569; margin-bottom: 12px;"><strong>Note:</strong> GST @ 18% will be charged separately as applicable on the actual/final invoice and is not included in this estimated total.</div>`
      : ""
  }

  <!-- 6. Payment & Transaction History -->
  ${paymentSummaryHtml}

  ${"" /* 7. Bank & Payment Details (commented out until bank details are added)
  <div class="section-title">7. Bank &amp; Payment Details</div>
  <table class="bank-table">
    <tr>
      <td style="width: 20%;"><strong>Beneficiary:</strong><br />${escapeHtml(bank.accountName)}</td>
      <td style="width: 20%;"><strong>Bank Name:</strong><br />${escapeHtml(bank.bankName)}</td>
      <td style="width: 20%;"><strong>Account Number:</strong><br />${escapeHtml(bank.accountNumber)}</td>
      <td style="width: 15%;"><strong>IFSC Code:</strong><br />${escapeHtml(bank.ifscCode)}</td>
      <td style="width: 25%;"><strong>Branch:</strong><br />${escapeHtml(bank.branch)}${bank.bankAddress ? `<br/><span style="font-size: 7.5pt; color: #64748B;">${escapeHtml(bank.bankAddress)}</span>` : ""}</td>
    </tr>
  </table>
  */}

  <!-- Terms & Conditions -->
  ${
    terms && terms.length > 0
      ? `
  <div class="terms-block">
    <div style="font-weight: 700; color: #0F172A; margin-bottom: 4px; text-transform: uppercase;">Terms &amp; Conditions</div>
    ${terms.map((t) => `<div style="margin-bottom: 2px;">${escapeHtml(t)}</div>`).join("")}
  </div>`
      : ""
  }

  <!-- 8. Customer Acceptance & Company Authorization -->
  <table class="signature-table">
    <tr>
      <td class="signature-box" style="width: 48%; text-align: left; vertical-align: bottom; background: #FDFBF7; border-color: #E5DFD3;">
        <div style="font-size: 8.5pt; font-weight: 800; color: #A77B16; margin-bottom: 14px; text-transform: uppercase;">Client Acceptance</div>
        <div class="info-row" style="margin-bottom: 14px;"><strong>Customer Name:</strong> ${escapeHtml(client.name)}</div>
        <div class="signature-line" style="margin-left: 0;">Signature</div>
        <div class="signature-sub">Date: _______________</div>
      </td>
      <td style="width: 4%;"></td>
      <td class="signature-box" style="width: 48%; text-align: right; vertical-align: bottom; background: #FDFBF7; border-color: #E5DFD3;">
        <div style="font-size: 8.5pt; font-weight: 800; color: #A77B16; margin-bottom: 14px; text-transform: uppercase;">Authorized Signature</div>
        <div class="info-row" style="margin-bottom: 14px;"><strong>${escapeHtml(company.name)}</strong></div>
        <div class="signature-line" style="margin-left: auto;">Authorized Representative</div>
        <div class="signature-sub">Date: _______________ &bull; Company Stamp</div>
      </td>
    </tr>
  </table>

  <div style="text-align: center; margin-top: 18px; padding-top: 10px; border-top: 1px solid #E5DFD3; font-size: 8pt; color: #64748B; page-break-inside: avoid;">
    Thank you for considering <strong style="color: #A77B16;">${escapeHtml(company.name)}</strong>. We look forward to crafting your space with precision and care.
  </div>

</div>
</body>
</html>`;
}

export function getQuotationPdfFileName(q) {
  const client = (q?.client?.name || q?.customerName || "Client")
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .replace(/\s+/g, "_") || "Client";
  const no = (q?.quotationNumber || q?.quotationNo || "QT").replace(/[^a-zA-Z0-9-]/g, "");
  const rev = q?.revision ? `_Rev${q.revision}` : "";
  return `Quotation_${no}${rev}_${client}.pdf`;
}

/**
 * Render the exact branded buildQuotationHtml(q) document into a real A4 PDF Blob
 */
export async function generateQuotationPdfBlob(q) {
  let fullQuotation = q;
  if (q && q._id && (!Array.isArray(q.items) || q.items.length === 0) && (!Array.isArray(q.standaloneAccessories) || q.standaloneAccessories.length === 0)) {
    try {
      const res = await api.get(`/quotations/${q._id}`);
      if (res.data?.success && res.data.quotation) {
        fullQuotation = {
          ...res.data.quotation,
          transactions: res.data.transactions || res.data.quotation.transactions || [],
          paymentSummary: res.data.paymentSummary || res.data.quotation.paymentSummary,
        };
      }
    } catch {
      // use existing quotation object
    }
  }

  const fullHtml = buildQuotationHtml(fullQuotation);
  const filename = getQuotationPdfFileName(fullQuotation);
  const rendered = await renderHtmlToPdfBlob(fullHtml, filename, "quotation-pdf-root");
  return { ...rendered, quotation: fullQuotation };
}

/**
 * Automatically generate the exact Quotation PDF and upload it to Google Drive (Quotations folder)
 */
export async function syncQuotationPdfToDrive(q) {
  if (!q || !q._id) return null;
  const { blob, filename } = await generateQuotationPdfBlob(q);
  const form = new FormData();
  form.append("pdf", blob, filename);
  form.append("fileName", filename);

  const res = await api.post(`/quotations/${q._id}/sync-pdf`, form, {
    timeout: 600000,
    headers: { "Content-Type": undefined },
  });
  return res.data;
}

/**
 * Generate and directly download a real A4 .pdf file using the master quotation HTML
 */
export async function downloadQuotationPdf(q) {
  try {
    const { blob, filename } = await generateQuotationPdfBlob(q);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || getQuotationPdfFileName(q);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { success: true, filename };
  } catch (err) {
    console.warn("Direct PDF blob download failed, falling back to print:", err);
    await printQuotation(q);
    return { success: false, fallback: "print" };
  }
}

export async function printQuotation(q) {
  let fullQuotation = q;
  if (
    q &&
    q._id &&
    (!Array.isArray(q.transactions) ||
      q.transactions.length === 0 ||
      !Array.isArray(q.rooms) ||
      q.rooms.length === 0)
  ) {
    try {
      const res = await api.get(`/quotations/${q._id}`);
      if (res.data?.success && res.data.quotation) {
        fullQuotation = {
          ...res.data.quotation,
          transactions:
            res.data.transactions || res.data.quotation.transactions || [],
          paymentSummary:
            res.data.paymentSummary || res.data.quotation.paymentSummary,
        };
      }
    } catch (e) {
      console.warn(
        "Could not fetch full quotation details, printing with existing data:",
        e
      );
    }
  }
  const html = buildQuotationHtml(fullQuotation);
  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  } else {
    alert("Please allow popups to view and print the PDF.");
  }
}

export function buildTransactionRecordsReportHtml({
  transactions = [],
  summary = null,
  filters = {},
  companyDetails = null,
}) {
  const defaultCompany = {
    name: "ARU HOME SOLUTIONS",
    tagline: "ARU HOME SOLUTIONS • Interior | Architect | Construction",
    address:
      "Sector 74, Golf Crse Extension Rd, Sector 73, Gurugram, Haryana 122101",
    phone: "+91 9560095641",
    email: "care@aruhomesolutions.com",
    gstin: "",
  };

  const company = companyDetails || defaultCompany;

  // Calculate totals from actual database records
  let totalCount = transactions.length;
  let completedAmount = 0;
  let pendingAmount = 0;
  let refundedAmount = 0;

  transactions.forEach((tx) => {
    const amt = Number(tx.amount || 0);
    const st = String(tx.status || "").toUpperCase();
    const type = String(tx.transactionType || "");
    if (st === "COMPLETED" || st === "PAID" || st === "SUCCESS") {
      if (type === "Refund") {
        refundedAmount += amt;
      } else {
        completedAmount += amt;
      }
    } else if (st === "PENDING") {
      pendingAmount += amt;
    } else if (st === "REFUNDED") {
      refundedAmount += amt;
    }
  });

  const generatedDate = formatDateTime(new Date());

  const rowsHtml =
    transactions.length === 0
      ? `<tr><td colspan="8" class="center" style="padding: 24px; color: #64748B;">No transaction records found matching the criteria.</td></tr>`
      : transactions
          .map((tx, idx) => {
            const qRef =
              tx.quotationRef ||
              tx.quotationId?.quotationNumber ||
              (typeof tx.quotationId === "string" ? tx.quotationId : "");
            const invRef =
              tx.invoiceRef ||
              tx.invoiceId?.invoiceNumber ||
              (typeof tx.invoiceId === "string" ? tx.invoiceId : "");
            const cust =
              tx.customerName || tx.customerId?.name || "";
            const emp =
              tx.employeeName ||
              tx.employeeId?.name ||
              tx.adminName ||
              "";
            const party =
              cust && emp ? `${cust} • ${emp}` : cust || emp || "—";
            const notes = tx.description || tx.notes || "";
            const recordedBy = tx.createdByName || "";
            const st = tx.status || "Completed";
            const stUpper = String(st).toUpperCase();
            const badgeColor =
              stUpper === "COMPLETED" ||
              stUpper === "PAID" ||
              stUpper === "SUCCESS"
                ? "#166534"
                : stUpper === "PENDING"
                  ? "#B45309"
                  : stUpper === "REFUNDED"
                    ? "#A77B16"
                    : "#DC2626";

            return `
          <tr>
            <td class="center">${idx + 1}</td>
            <td>
              <strong>${escapeHtml(tx.transactionId || tx.referenceId || "TXN")}</strong>
              ${recordedBy ? `<div style="font-size: 7pt; color: #64748B;">Recorded By: ${escapeHtml(recordedBy)}</div>` : ""}
            </td>
            <td>${formatDateTime(tx.transactionDate || tx.createdAt)}</td>
            <td>
              <div style="font-weight: 700; color: #0F172A;">${escapeHtml(cust || "—")}</div>
              ${emp ? `<div style="font-size: 7pt; color: #64748B;">Staff: ${escapeHtml(emp)}</div>` : ""}
            </td>
            <td>
              ${qRef ? `<div><strong style="color: #A77B16;">Q:</strong> ${escapeHtml(qRef)}</div>` : ""}
              ${invRef ? `<div><strong style="color: #0F172A;">Inv:</strong> ${escapeHtml(invRef)}</div>` : ""}
              ${!qRef && !invRef ? `<div style="color: #64748B;">—</div>` : ""}
            </td>
            <td>
              <div style="font-weight: 600;">${escapeHtml(tx.transactionType || "Payment")}</div>
              <div style="font-size: 7.5pt; color: #64748B;">${escapeHtml(tx.paymentMethod || "UPI")}${tx.referenceId ? ` &bull; Ref: ${escapeHtml(tx.referenceId)}` : ""}</div>
              ${notes ? `<div style="font-size: 7pt; color: #64748B; font-style: italic;">${escapeHtml(notes)}</div>` : ""}
            </td>
            <td class="center" style="color: ${badgeColor}; font-weight: 700;">
              ${escapeHtml(st)}
            </td>
            <td class="right font-bold" style="color: ${tx.transactionType === "Refund" ? "#DC2626" : "#0F172A"};">
              ${tx.transactionType === "Refund" ? "-" : ""}${formatINR(tx.amount)}
            </td>
          </tr>
        `;
          })
          .join("");

  const hasAnyItems = Array.isArray(q.items) && q.items.length > 0;
  const page1RoomSummaryHtml = roomSummaryRows.length > 0 && hasAnyItems
    ? `
    <div class="section-title">Project Scope Overview</div>
    <table class="standard-table" style="margin-bottom: 16px;">
      <thead>
        <tr>
          <th style="width: 8%;" class="center">Sr.</th>
          <th style="width: 52%;">Room / Area</th>
          <th style="width: 18%;" class="center">Items</th>
          <th style="width: 22%;" class="right">Estimated Amount</th>
        </tr>
      </thead>
      <tbody>
        ${roomSummaryRows
          .map(
            (r, idx) => `
          <tr>
            <td class="center">${idx + 1}</td>
            <td class="font-bold">${escapeHtml(r.roomName)}</td>
            <td class="center">${r.count}</td>
            <td class="right font-bold">${formatINR(r.total)}</td>
          </tr>
        `,
          )
          .join("")}
        <tr style="background: #FEF9EC; border-top: 1.5px solid #A77B16;">
          <td colspan="3" class="right font-bold" style="color: #854D0E;">Total Room-wise Amount:</td>
          <td class="right font-bold" style="color: #854D0E;">${formatINR(computedSubtotal)}</td>
        </tr>
      </tbody>
    </table>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Transaction_Records_${new Date().toISOString().slice(0, 10)}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 15mm 12mm 15mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 9pt;
      color: #1E293B;
      background: #FFFFFF;
      line-height: 1.4;
      padding: 10px 0;
    }

    /* ── Header ── */
    .header-table {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 2px solid #A77B16;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .header-table td {
      vertical-align: top;
    }
    .company-logo {
      height: 60px;
      width: auto;
      max-width: 260px;
      object-fit: contain;
      margin-bottom: 6px;
      display: block;
    }
    .company-name {
      font-size: 14pt;
      font-weight: 800;
      color: #A77B16;
      letter-spacing: 0.5px;
    }
    .company-details {
      font-size: 8.5pt;
      color: #475569;
      line-height: 1.35;
      margin-top: 2px;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 15pt;
      font-weight: 800;
      color: #A77B16;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }
    .doc-meta {
      font-size: 8.5pt;
      color: #334155;
      margin-top: 4px;
      line-height: 1.4;
    }

    /* ── Filters Bar ── */
    .filter-bar {
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-radius: 4px;
      padding: 8px 12px;
      margin-bottom: 14px;
      font-size: 8.5pt;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      page-break-inside: avoid;
    }

    /* ── Metric Cards ── */
    .metric-grid {
      display: table;
      width: 100%;
      border-collapse: separate;
      border-spacing: 8px 0;
      margin-bottom: 16px;
      page-break-inside: avoid;
    }
    .metric-card {
      display: table-cell;
      width: 25%;
      background: #FBF4E3;
      border: 1px solid #CBD5E1;
      border-radius: 4px;
      padding: 8px 10px;
      vertical-align: top;
    }
    .metric-label {
      font-size: 7.5pt;
      font-weight: 700;
      color: #A77B16;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .metric-value {
      font-size: 13pt;
      font-weight: 800;
      color: #0F172A;
      margin-top: 3px;
    }

    /* ── Section Title ── */
    .section-title {
      font-size: 10pt;
      font-weight: 800;
      text-transform: uppercase;
      color: #A77B16;
      letter-spacing: 0.5px;
      border-bottom: 2px solid #A77B16;
      padding-bottom: 3px;
      margin-top: 14px;
      margin-bottom: 8px;
      page-break-after: avoid;
    }

    /* ── Multi-page Standard Table ── */
    .standard-table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #CBD5E1;
      font-size: 8pt;
      margin-bottom: 14px;
      page-break-inside: auto;
    }
    .standard-table thead {
      display: table-header-group;
    }
    .standard-table th {
      background: #FBF4E3;
      color: #A77B16;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      padding: 6px 8px;
      border-bottom: 1px solid #CBD5E1;
      border-right: 1px solid #E2E8F0;
    }
    .standard-table th:last-child {
      border-right: none;
    }
    .standard-table tbody tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    .standard-table td {
      padding: 6px 8px;
      border-bottom: 1px solid #E2E8F0;
      border-right: 1px solid #E2E8F0;
      color: #1E293B;
      vertical-align: top;
    }
    .standard-table td:last-child {
      border-right: none;
    }
    .standard-table tr:nth-child(even) {
      background: #FAFAFA;
    }

    /* ── Signature Section ── */
    .signature-table {
      width: 100%;
      margin-top: 24px;
      page-break-inside: avoid;
    }
    .signature-box {
      width: 45%;
      vertical-align: bottom;
    }
    .signature-line {
      margin-top: 36px;
      padding-top: 4px;
      font-size: 9pt;
      font-weight: 700;
      color: #0F172A;
    }
    .signature-sub {
      font-size: 8pt;
      color: #64748B;
    }

    /* Helper Utilities */
    .center { text-align: center; }
    .right { text-align: right; }
    .font-bold { font-weight: 700; }

    @media print {
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      thead {
        display: table-header-group;
      }
      tfoot {
        display: table-footer-group;
      }
      tr {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
<div class="quotation-sheet">

  <!-- Header -->
  <table class="header-table">
    <tr>
      <td style="width: 55%; vertical-align: top;">
        <img src="${COMPANY_LOGO_DATA_URL}" alt="ARU HOME SOLUTIONS Logo" class="company-logo" />
        <div class="company-name">${escapeHtml(company.name)}</div>
        <div class="company-details">
          ${escapeHtml(company.address)}<br />
          Phone: ${escapeHtml(company.phone)} &bull; Email: ${escapeHtml(company.email)}${company.website ? ` &bull; Web: ${escapeHtml(company.website)}` : ""}${company.gstin ? `<br />\n          <strong>GSTIN:</strong> ${escapeHtml(company.gstin)}` : ""}
        </div>
      </td>
      <td style="width: 45%; vertical-align: top;" class="header-right">
        <div class="doc-title">TRANSACTION RECORDS</div>
        <div class="doc-meta">
          <strong>Generated:</strong> ${generatedDate}<br />
          <strong>Period / Scope:</strong> ${escapeHtml(filters.dateRange || "All Dates")}<br />
          <strong>Total Records:</strong> ${totalCount}
        </div>
      </td>
    </tr>
  </table>

  <!-- Filter & Criteria Details -->
  <div class="filter-bar">
    <div><strong>Filter Criteria:</strong> Date: ${escapeHtml(filters.dateRange || "All")} ${filters.startDate ? `(${escapeHtml(filters.startDate)} to ${escapeHtml(filters.endDate)})` : ""} &bull; Type: ${escapeHtml(filters.transactionType || "All")} &bull; Method: ${escapeHtml(filters.paymentMethod || "All")} &bull; Status: ${escapeHtml(filters.statusFilter || "All")}</div>
    <div><strong>Records Matched:</strong> ${totalCount}</div>
  </div>

  <!-- Metric Cards -->
  <div class="metric-grid">
    <div class="metric-card">
      <div class="metric-label">Total Transactions</div>
      <div class="metric-value">${totalCount}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Completed (Paid)</div>
      <div class="metric-value" style="color: #166534;">${formatINR(summary?.totalAmount !== undefined ? summary.totalAmount : completedAmount)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Pending Amount</div>
      <div class="metric-value" style="color: #B45309;">${formatINR(summary?.pendingAmount !== undefined ? summary.pendingAmount : pendingAmount)}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Refunded Amount</div>
      <div class="metric-value" style="color: #A77B16;">${formatINR(summary?.refundedAmount !== undefined ? summary.refundedAmount : refundedAmount)}</div>
    </div>
  </div>

  <!-- Section Title -->
  <div class="section-title">Official Transaction Ledger &amp; Audit Records</div>

  <!-- Multi-page Transaction Table -->
  <table class="standard-table">
    <thead>
      <tr>
        <th style="width: 3%;" class="center">#</th>
        <th style="width: 15%;">Transaction ID</th>
        <th style="width: 12%;">Date &amp; Time</th>
        <th style="width: 15%;">Customer Name</th>
        <th style="width: 15%;">Quotation / Invoice Ref</th>
        <th style="width: 15%;">Payment Details</th>
        <th style="width: 10%;" class="center">Status</th>
        <th class="right" style="width: 15%;">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <!-- Signature Section -->
  <table class="signature-table">
    <tr>
      <td style="width: 60%; vertical-align: bottom; font-size: 8pt; color: #64748B;">
        This document is an authentic financial audit record generated by ARU HOME SOLUTIONS CRM.<br />
        All entries are logged with verified reference IDs and timestamp audits.
      </td>
      <td class="signature-box" style="width: 40%; text-align: right;">
        <div class="signature-line" style="margin-left: auto;">For ${escapeHtml(company.name)}</div>
        <div class="signature-sub">Authorized Signatory</div>
      </td>
    </tr>
  </table>

</body>
</html>`;
}

export function printTransactionRecordsReport(options) {
  const html = buildTransactionRecordsReportHtml(options);
  const printWindow = window.open("", "_blank");
  if (printWindow) {
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  } else {
    alert("Please allow popups in your browser to view and download the Transaction Records PDF.");
  }
}
