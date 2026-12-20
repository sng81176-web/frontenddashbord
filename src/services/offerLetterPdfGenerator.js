/**
 * offerLetterPdfGenerator.js
 * Professional A4 Offer Letter PDF & Print generator matching the
 * SNG_Interiors_Final_Offer_Letter_Shivani_Pathak.pdf reference design
 * with ARU Home Solutions branding.
 */

import { COMPANY_LOGO_DATA_URL } from '../constants/companyLogo';
import api from './api';
import { blobToBase64 } from './pdfHtmlRenderer';

export function getOfferLetterPdfFileName(offer) {
  const candidate =
    (offer?.candidateName || 'Employee')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .trim()
      .replace(/\s+/g, '_') || 'Employee';
  const num = (offer?.offerLetterNumber || 'OL-DRAFT').replace(/[^a-zA-Z0-9-]/g, '');
  return `Offer_Letter_${num}_${candidate}.pdf`;
}

export function formatINR(val) {
  if (val === undefined || val === null || val === '' || isNaN(val)) return '₹0';
  return '₹' + Math.round(Number(val)).toLocaleString('en-IN');
}

export function formatDate(dateStr) {
  if (!dateStr) return '____________________________';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
}

export function numberToIndianWords(num) {
  const n = Math.round(Number(num) || 0);
  if (n <= 0) return '';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (x) => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ' ' + ones[x % 10] : ''}`);
  const threeDigits = (x) => (x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? ' ' + twoDigits(x % 100) : ''}` : twoDigits(x));

  let rem = n;
  const parts = [];
  if (rem >= 10000000) { parts.push(`${threeDigits(Math.floor(rem / 10000000))} Crore`); rem %= 10000000; }
  if (rem >= 100000) { parts.push(`${twoDigits(Math.floor(rem / 100000))} Lakh`); rem %= 100000; }
  if (rem >= 1000) { parts.push(`${twoDigits(Math.floor(rem / 1000))} Thousand`); rem %= 1000; }
  if (rem > 0) parts.push(threeDigits(rem));
  return `Rupees ${parts.join(' ').trim()} Only`;
}

export function getDefaultEmploymentClauses(offer = {}) {
  const company = offer.companyName || 'ARU Home Solutions';
  const workingHours = offer.workingHours || '10:00 AM to 7:00 PM';
  const reportingTime = offer.reportingTime || '9:45 AM';
  const commitment = offer.employmentCommitment || 'one-year';
  const noticePeriod = offer.noticePeriod || '45 days';
  const weeklyOff = offer.weeklyOff || 'six days per week and shall be entitled to one weekly off, as scheduled by the Company';
  const monthlyNum = Number(offer.monthlySalary || 0);
  const monthlyStr = formatINR(monthlyNum);
  const revisedStr = formatINR(Math.round(monthlyNum * 1.2));
  const words = (offer.salaryInWords || numberToIndianWords(monthlyNum) || '').trim();
  const salaryDisplay = words ? `${monthlyStr}/- (${words})` : `${monthlyStr}/-`;

  return [
    {
      ruleNumber: 1,
      title: 'Working Hours & Reporting Time',
      bullets: [
        `Regular duty hours shall be <strong>${workingHours}</strong>, six days a week.`,
        `The required reporting time shall be <strong>${reportingTime}</strong>.`,
        'Punctuality is mandatory. Repeated or unauthorized late reporting may result in appropriate attendance or disciplinary action in accordance with Company policy and applicable law.',
        'Any attendance-related deduction shall be made only as permitted under applicable law and Company policy.',
      ],
    },
    {
      ruleNumber: 2,
      title: 'Employment Commitment',
      bullets: [
        `The employment is offered with an initial <strong>${commitment} commitment</strong>, commencing from the date of joining.`,
        `The employee is expected to complete the agreed ${commitment} employment period and fulfil all responsibilities professionally.`,
        'Nothing in this clause shall prevent either party from exercising any statutory or contractual right to terminate employment.',
      ],
    },
    {
      ruleNumber: 3,
      title: 'Daily Work Report',
      bullets: [
        'The employee shall submit the required <strong>daily work/progress report before leaving the office</strong> (before end of shift).',
        'The report shall contain relevant work completed, pending tasks, site/client updates, follow-ups and other information required by management.',
        'Failure to submit required reports without an approved reason may be treated as a performance or disciplinary issue and dealt with under Company policy.',
      ],
    },
    {
      ruleNumber: 4,
      title: 'Resignation & Notice Period',
      bullets: [
        `The employee shall provide <strong>${noticePeriod}' written notice</strong> before resignation and leaving the employment.`,
        'During the notice period, the employee shall complete all pending responsibilities and provide a <strong>proper and complete handover</strong> of projects, drawings, files, client information, vendor details, documents and other Company property.',
        'Any waiver, reduction or adjustment of the notice period shall require written approval from the Company.',
        'Failure to serve the required notice period may result in recovery of notice-period dues or other lawful contractual remedies, subject to applicable law. Salary already earned shall not be unlawfully withheld or forfeited.',
      ],
    },
    {
      ruleNumber: 5,
      title: 'Termination by Company',
      bullets: [
        `If the Company terminates the employee's employment <strong>without misconduct, violation of Company policy, poor performance or other valid contractual/disciplinary grounds</strong>, the Company shall provide either the applicable notice or <strong>${noticePeriod}' salary in lieu of notice</strong>, subject to applicable law.`,
        'This provision shall not apply where termination is due to misconduct, breach of employment terms, fraud, serious negligence or other legally valid grounds.',
      ],
    },
    {
      ruleNumber: 6,
      title: 'Annual Increment',
      bullets: [
        'Salary revision shall ordinarily be considered after completion of <strong>one full year of employment</strong>.',
        'No salary increment shall be applicable before completion of one year unless specifically approved by the Company in writing.',
        'Any subsequent increment shall be based on performance, responsibilities, attendance, conduct and Company policy.',
      ],
    },
    {
      ruleNumber: 7,
      title: 'Site Visit & Travel Expenses',
      bullets: [
        'Reasonable expenses incurred for authorized Company-related site visits shall be reimbursed by the Company after submission and verification of required bills, receipts, tickets or other supporting documents.',
        'Prior approval may be required for certain expenses.',
      ],
    },
    {
      ruleNumber: 8,
      title: 'Weekly Off & Attendance',
      bullets: [
        `The employee shall work ${weeklyOff}.`,
        'The standard monthly attendance structure shall generally comprise approximately <strong>26 working days and 4 weekly offs</strong>, subject to the calendar month, holidays and applicable labour laws.',
        'Weekly offs may be scheduled according to project and business requirements.',
      ],
    },
    {
      ruleNumber: 9,
      title: 'Leave & Absence',
      bullets: [
        'All planned leaves must be requested and approved in advance by the authorized reporting manager/management.',
        'Unapproved absence may be treated as absence from duty and may attract applicable attendance or disciplinary action.',
        'Leave cannot be considered approved merely by informing a colleague or through informal communication unless authorized by management.',
        'Leave and attendance deductions shall be governed by applicable law and Company policy.',
      ],
    },
    {
      ruleNumber: 10,
      title: 'Confidentiality, Conflict of Interest & Professional Conduct',
      bullets: [
        "During employment, the employee shall maintain strict confidentiality regarding the Company's clients, projects, designs, drawings, quotations, pricing, vendors, employees, business information, passwords, documents and other confidential information.",
        'The employee shall not misuse or disclose confidential Company information to any competitor, client, vendor, employee or third party.',
        `The employee shall not undertake outside professional work, freelance assignments or activities that create a conflict of interest with ${company} without prior written approval.`,
        'The employee shall not use Company resources, client information, designs, drawings, databases, contacts or confidential information for personal or competing business purposes.',
        'Any post-employment restriction shall apply only to the extent legally enforceable under applicable law.',
      ],
    },
    {
      ruleNumber: 11,
      title: 'Salary',
      bullets: [
        `The employee's fixed monthly salary shall be <strong>${salaryDisplay}</strong>.`,
        "Salary shall be paid monthly in accordance with the Company's normal payroll cycle and applicable statutory requirements.",
        'Any statutory deductions, if applicable, shall be made in accordance with law.',
      ],
    },
    {
      ruleNumber: 12,
      title: 'Completion Bonus & Salary Revision',
      bullets: [
        `If the employee successfully completes <strong>one full year of continuous employment</strong> with ${company} while satisfactorily fulfilling the responsibilities and terms of employment:`,
        "(a) The Company shall offer a completion/annual bonus equivalent to <strong>one month's salary</strong>, subject to applicable Company policy and statutory requirements.",
        '(b) The employee shall be considered for a <strong>20% salary increase</strong> from the subsequent applicable period, subject to satisfactory performance and continued employment.',
        `Based on the present salary of <strong>${monthlyStr}/- per month</strong>, a 20% increase would result in a proposed salary of <strong>${revisedStr}/- per month</strong>.`,
      ],
    },
    {
      ruleNumber: 13,
      title: 'Company Property & Handover',
      bullets: [
        'Upon resignation or termination, the employee shall immediately return all Company property, including documents, files, drawings/design files, laptop/computer/accessories, keys/access cards, client/vendor information, Company data/credentials and any other Company-owned material.',
        'The employee shall complete a proper handover before the last working day.',
      ],
    },
    {
      ruleNumber: 14,
      title: 'Professional Conduct',
      bullets: [
        'The employee is expected to maintain professional behaviour with management, colleagues, clients, vendors, contractors and site personnel.',
        'Any misconduct, dishonesty, harassment, unauthorized disclosure of confidential information, insubordination, falsification of records, conflict of interest or serious negligence may result in disciplinary action, including termination, in accordance with applicable law and Company policy.',
      ],
    },
    {
      ruleNumber: 15,
      title: 'Acceptance of Offer',
      bullets: [
        "This offer letter records the principal terms of employment. The employee confirms that they have read, understood and voluntarily accepted these terms and agree to abide by the Company's policies and procedures.",
      ],
    },
  ];
}

export function buildOfferLetterHtml(offer, options = {}) {
  if (!offer) return '<html><body><p>No offer letter data provided.</p></body></html>';

  const companyName = offer.companyName || 'ARU Home Solutions';
  const companyNameUpper = companyName.toUpperCase();
  const logoSrc = offer.companyLogo || COMPANY_LOGO_DATA_URL;
  const candidateName = offer.candidateName || 'Employee';
  const designation = offer.designation || 'Interior Designer';
  const offerDate = offer.offerLetterDate ? formatDate(offer.offerLetterDate) : '____________________________';
  const joiningDate = offer.joiningDate ? formatDate(offer.joiningDate) : '____________________________';
  const monthlySalaryVal = Number(offer.monthlySalary || 0);
  const salaryWords = (offer.salaryInWords || numberToIndianWords(monthlySalaryVal) || '').trim();
  const monthlySalaryDisplay = `${formatINR(monthlySalaryVal)}/- (Fixed)${salaryWords ? ` — ${salaryWords}` : ''}`;

  const clauses =
    Array.isArray(offer.rulesAndRegulations) && offer.rulesAndRegulations.length > 0
      ? offer.rulesAndRegulations
      : getDefaultEmploymentClauses(offer);

  const clausesHtml = clauses
    .map((c, idx) => {
      const num = c.ruleNumber || idx + 1;
      const title = c.title || `Clause ${num}`;
      const bullets = Array.isArray(c.bullets)
        ? c.bullets
        : c.description
        ? String(c.description)
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      return `
        <div class="clause-block">
          <div class="clause-heading">${num}. ${title}</div>
          <ul class="clause-list">
            ${bullets.map((b) => `<li>${b}</li>`).join('')}
          </ul>
        </div>`;
    })
    .join('');

  const additionalTermsHtml = offer.additionalTerms
    ? `
      <div class="clause-block">
        <div class="clause-heading">${clauses.length + 1}. Additional Terms &amp; Conditions</div>
        <div style="font-size: 12px; color: #1E293B; line-height: 1.55; white-space: pre-line; padding-left: 14px;">${offer.additionalTerms}</div>
      </div>`
    : '';

  const authSigHtml = offer.authorizedSignature
    ? `<img src="${offer.authorizedSignature}" alt="Authorized Signature" style="max-height: 44px; max-width: 170px; object-fit: contain; display: inline-block; vertical-align: bottom;" />`
    : '____________________';

  const sealHtml = offer.companySeal
    ? `<img src="${offer.companySeal}" alt="Company Seal" style="max-height: 54px; max-width: 120px; object-fit: contain; display: inline-block; vertical-align: middle;" />`
    : '_______________________';

  const empSigHtml =
    offer.status === 'ACCEPTED' && offer.candidateSignature
      ? offer.candidateSignature.startsWith('data:image')
        ? `<img src="${offer.candidateSignature}" alt="Employee Signature" style="max-height: 44px; max-width: 170px; object-fit: contain; display: inline-block; vertical-align: bottom;" />`
        : `<span style="font-family: cursive; font-size: 15px; font-weight: 700; color: #1E293B;">${offer.candidateSignature}</span>`
      : '____________________';

  const acceptedDateText = offer.acceptedAt ? formatDate(offer.acceptedAt) : '_____________________________';
  const showPrintFooter = Boolean(options.includePrintFooter);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Offer Letter - ${offer.offerLetterNumber || 'Draft'} - ${candidateName}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 14mm 15mm 20mm 15mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: Arial, 'Helvetica Neue', Helvetica, sans-serif;
      color: #1A1A1A;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      font-size: 12.2px;
      line-height: 1.5;
    }

    .offer-doc {
      width: 100%;
      max-width: 760px;
      margin: 0 auto;
      background: #FFFFFF;
    }

    .doc-header {
      text-align: center;
      margin-bottom: 16px;
    }

    .doc-logo {
      max-height: 104px;
      max-width: 210px;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
      margin: 0 auto 10px auto;
    }

    .company-heading {
      font-size: 17px;
      font-weight: 800;
      color: #111111;
      letter-spacing: 0.4px;
      margin: 0 0 3px 0;
    }

    .doc-subtitle {
      font-size: 16px;
      font-weight: 800;
      color: #111111;
      letter-spacing: 0.3px;
      margin: 0;
    }

    .company-address {
      font-size: 10.5px;
      color: #5C5549;
      margin-top: 4px;
    }

    .info-table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0 16px 0;
      font-size: 12px;
    }

    .info-table td {
      border: 1px solid #C8B07B;
      padding: 7px 12px;
      vertical-align: middle;
    }

    .info-label {
      width: 28%;
      background: #FAF6EC;
      font-weight: 700;
      color: #1A1A1A;
    }

    .info-value {
      background: #FFFFFF;
      color: #1A1A1A;
      font-weight: 500;
    }

    .intro-block {
      margin-bottom: 14px;
      font-size: 12.2px;
      line-height: 1.55;
      color: #1A1A1A;
    }

    .clause-block {
      margin-bottom: 11px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .clause-heading {
      font-size: 13.2px;
      font-weight: 700;
      color: #8A6D1B;
      margin: 0 0 5px 0;
      page-break-after: avoid;
      break-after: avoid;
    }

    .clause-list {
      margin: 0;
      padding-left: 18px;
    }

    .clause-list li {
      margin-bottom: 4px;
      font-size: 12px;
      line-height: 1.48;
      color: #1A1A1A;
    }

    .sig-section {
      margin-top: 22px;
      padding-top: 14px;
      border-top: 1.5px solid #C8B07B;
      display: flex;
      justify-content: space-between;
      gap: 24px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .sig-col {
      width: 48%;
      font-size: 12px;
      color: #1A1A1A;
    }

    .sig-col-heading {
      font-size: 12.5px;
      font-weight: 700;
      margin-bottom: 18px;
      color: #111111;
    }

    .sig-line-row {
      margin-bottom: 12px;
      line-height: 1.6;
    }

    .print-footer {
      display: none;
    }

    @media print {
      .print-footer {
        display: flex;
        justify-content: space-between;
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        border-top: 1px solid #C8B07B;
        padding-top: 5px;
        font-size: 10px;
        color: #5C5549;
        background: #FFFFFF;
      }
    }
  </style>
</head>
<body>
  <div class="offer-doc">
    <div class="doc-header">
      <img src="${logoSrc}" alt="${companyName} Logo" class="doc-logo" />
      <div class="company-heading">${companyNameUpper}</div>
      <div class="doc-subtitle">OFFER LETTER &amp; EMPLOYMENT TERMS</div>
      ${offer.companyAddress ? `<div class="company-address">${offer.companyAddress}</div>` : ''}
    </div>

    <table class="info-table">
      <tbody>
        <tr>
          <td class="info-label">Date</td>
          <td class="info-value">${offerDate}</td>
        </tr>
        <tr>
          <td class="info-label">Employee Name</td>
          <td class="info-value">${candidateName}</td>
        </tr>
        <tr>
          <td class="info-label">Designation</td>
          <td class="info-value">${designation}</td>
        </tr>
        <tr>
          <td class="info-label">Joining Date</td>
          <td class="info-value">${joiningDate}</td>
        </tr>
        <tr>
          <td class="info-label">Monthly Salary</td>
          <td class="info-value">${monthlySalaryDisplay}</td>
        </tr>
      </tbody>
    </table>

    <div class="intro-block">
      <p style="margin: 0 0 8px 0;">Dear ${candidateName},</p>
      <p style="margin: 0;">
        We are pleased to offer you employment with <strong>${companyName}</strong> as a/an <strong>${designation}</strong>,
        subject to the following terms and conditions. By accepting this offer, you agree to comply with the Company's
        work policies, professional standards, confidentiality requirements and employment terms set out below.
      </p>
    </div>

    ${clausesHtml}
    ${additionalTermsHtml}

    <div class="sig-section">
      <div class="sig-col">
        <div class="sig-col-heading">For ${companyName}</div>
        <div class="sig-line-row">Authorized Signatory: ${authSigHtml}</div>
        <div class="sig-line-row">Name: ${offer.authorizedSignatoryName || '_____________________________'}</div>
        <div class="sig-line-row">Designation: ${offer.authorizedSignatoryDesignation || '______________________'}</div>
        <div class="sig-line-row">Date: ${offerDate}</div>
        <div class="sig-line-row">Company Seal: ${sealHtml}</div>
      </div>
      <div class="sig-col">
        <div class="sig-col-heading">Employee Acceptance</div>
        <div class="sig-line-row">Employee Signature: ${empSigHtml}</div>
        <div class="sig-line-row">Employee Name: ${candidateName}</div>
        <div class="sig-line-row">Date: ${acceptedDateText}</div>
      </div>
    </div>
  </div>
  ${
    showPrintFooter
      ? `<div class="print-footer">
           <span>${companyName} &bull; Offer Letter &amp; Employment Terms</span>
           <span>${offer.offerLetterNumber || ''}</span>
         </div>`
      : ''
  }
</body>
</html>`;
}

export async function generateOfferLetterPdfBlob(offer) {
  if (!offer) throw new Error('Offer Letter data is missing.');
  const fullHtml = buildOfferLetterHtml(offer);
  const filename = getOfferLetterPdfFileName(offer);

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(fullHtml, 'text/html');
  const styleTags = Array.from(parsedDoc.querySelectorAll('style'))
    .map((s) => s.outerHTML)
    .join('\n');
  const bodyHtml = parsedDoc.body ? parsedDoc.body.innerHTML : fullHtml;

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-10000px';
  wrapper.style.top = '0';
  wrapper.style.width = '760px';
  wrapper.style.background = '#FFFFFF';
  wrapper.style.zIndex = '-1';
  wrapper.innerHTML = `${styleTags}<div class="offer-letter-pdf-root">${bodyHtml}</div>`;
  document.body.appendChild(wrapper);

  try {
    const imgs = Array.from(wrapper.querySelectorAll('img'));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete && img.naturalWidth > 0) return resolve();
            const timer = setTimeout(resolve, 10000);
            img.onload = () => { clearTimeout(timer); resolve(); };
            img.onerror = () => { clearTimeout(timer); resolve(); };
          })
      )
    );

    const mod = await import('html2pdf.js');
    const html2pdf = mod.default || mod;

    const opt = {
      margin: [12, 14, 18, 14],
      filename,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#FFFFFF',
        logging: false,
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] },
    };

    const pdf = await html2pdf().set(opt).from(wrapper).toPdf().get('pdf');
    const totalPages = pdf.internal.getNumberOfPages();
    const companyName = offer.companyName || 'ARU Home Solutions';

    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.setDrawColor(200, 176, 123);
      pdf.setLineWidth(0.3);
      pdf.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8.5);
      pdf.setTextColor(92, 85, 73);
      pdf.text(`${companyName}  •  Offer Letter & Employment Terms`, 14, pageHeight - 8);
      pdf.text(`Page ${i}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
    }

    const blob = pdf.output('blob');
    const base64 = await blobToBase64(blob);
    return { blob, base64, filename };
  } finally {
    if (wrapper.parentNode) wrapper.parentNode.removeChild(wrapper);
  }
}

export async function downloadOfferLetterPdf(offer) {
  const { blob, filename } = await generateOfferLetterPdfBlob(offer);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function syncOfferLetterPdfToDrive(offer) {
  const id = offer?._id || offer?.id;
  if (!offer || !id) return null;
  const { blob, filename } = await generateOfferLetterPdfBlob(offer);
  const form = new FormData();
  form.append('pdf', blob, filename);
  form.append('fileName', filename);

  const res = await api.post(`/offer-letters/${id}/sync-pdf`, form, {
    timeout: 600000,
    headers: { 'Content-Type': undefined },
  });
  return res.data;
}

export function printOfferLetterPdf(offer) {
  if (!offer) {
    alert('Offer Letter data is missing.');
    return;
  }
  const htmlContent = buildOfferLetterHtml(offer, { includePrintFooter: true });
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 450);
  } else {
    alert('Please allow popups in your browser to view and print the Offer Letter PDF.');
  }
}
