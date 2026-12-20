import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AdminLayout from '../../layouts/AdminLayout';
import AdminAppLayout from '../layouts/AdminAppLayout';
import ConfirmModal from '../../components/ConfirmModal';
import api from '../../services/api';
import {
  printOfferLetterPdf,
  downloadOfferLetterPdf,
  generateOfferLetterPdfBlob,
  syncOfferLetterPdfToDrive,
  getDefaultEmploymentClauses,
  numberToIndianWords,
  formatINR,
  formatDate,
} from '../../services/offerLetterPdfGenerator';
import { openDriveFileAuthenticated } from '../../services/pdfHtmlRenderer';
import { COMPANY_LOGO_DATA_URL } from '../../constants/companyLogo';

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export default function AdminOfferLettersPage({ subRoute = 'list', offerLetterId = null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminPortal = location.pathname.startsWith('/admin');
  const ResolvedLayout = isAdminPortal ? AdminAppLayout : AdminLayout;
  const basePath = isAdminPortal ? '/admin/offer-letters' : '/super-admin/offer-letters';
  const [offerLetters, setOfferLetters] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Form State
  const [formDoc, setFormDoc] = useState({
    employeeId: '',
    companyName: 'ARU Home Solutions',
    companyAddress: '',
    offerLetterDate: new Date().toISOString().split('T')[0],
    candidateName: '',
    email: '',
    mobile: '',
    designation: 'Interior Designer',
    department: 'Design & Architecture',
    joiningDate: new Date().toISOString().split('T')[0],
    employmentType: 'Full Time',
    reportingManager: 'Management',
    workLocation: 'Office / Site',
    probationPeriod: '3 Months',
    workingHours: '10:00 AM to 7:00 PM',
    reportingTime: '9:45 AM',
    weeklyOff: '1 Weekly Off (6 Days Working)',
    noticePeriod: '45 Days',
    employmentCommitment: 'One Year',
    monthlySalary: 23000,
    salaryInWords: numberToIndianWords(23000),
    annualCTC: 276000,
    companyLogo: '',
    authorizedSignatoryName: '',
    authorizedSignatoryDesignation: '',
    authorizedSignature: '',
    companySeal: '',
    additionalTerms: '',
    rulesAndRegulations: getDefaultEmploymentClauses({
      companyName: 'ARU Home Solutions',
      monthlySalary: 23000,
      salaryInWords: numberToIndianWords(23000),
    }),
  });
  const [showTermsEditor, setShowTermsEditor] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, item: null, loading: false });
  const [toast, setToast] = useState({ message: '', type: '' });
  const [quickEditOffer, setQuickEditOffer] = useState(null);
  const [quickEditSubmitting, setQuickEditSubmitting] = useState(false);

  useEffect(() => {
    if (toast.message) {
      const timer = setTimeout(() => setToast({ message: '', type: '' }), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const handleDeleteOffer = async () => {
    if (!deleteModal.item) return;
    setDeleteModal(prev => ({ ...prev, loading: true }));
    try {
      await api.delete(`/offer-letters/${deleteModal.item._id}`);
      setToast({ message: `Offer letter ${deleteModal.item.offerLetterNumber} deleted successfully.`, type: 'success' });
      setDeleteModal({ isOpen: false, item: null, loading: false });
      fetchOfferLetters();
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to delete offer letter.', type: 'error' });
      setDeleteModal(prev => ({ ...prev, loading: false }));
    }
  };

  const handleOpenQuickEdit = (offer) => {
    setQuickEditOffer({
      _id: offer._id,
      offerLetterNumber: offer.offerLetterNumber,
      candidateName: offer.candidateName || '',
      email: offer.email || '',
      mobile: offer.mobile || '',
      designation: offer.designation || '',
      department: offer.department || '',
      joiningDate: offer.joiningDate ? new Date(offer.joiningDate).toISOString().split('T')[0] : '',
      employmentType: offer.employmentType || 'Full Time',
      reportingManager: offer.reportingManager || '',
      workLocation: offer.workLocation || '',
      monthlySalary: offer.monthlySalary || 0,
      annualCTC: offer.annualCTC || 0,
      status: offer.status || 'DRAFT',
    });
  };

  const handleSaveQuickEdit = async (e) => {
    e.preventDefault();
    if (!quickEditOffer) return;
    setQuickEditSubmitting(true);
    try {
      const res = await api.put(`/offer-letters/${quickEditOffer._id}`, quickEditOffer);
      const savedOffer = res.data?.offerLetter || res.data?.data || quickEditOffer;
      let driveMsg = '';
      if (savedOffer?._id) {
        try {
          await syncOfferLetterPdfToDrive(savedOffer);
          driveMsg = ' & PDF synced to Google Drive';
        } catch (driveErr) {
          console.warn('Offer letter PDF Drive sync warning:', driveErr?.message);
        }
      }
      setToast({ message: `Offer letter ${quickEditOffer.offerLetterNumber} updated successfully${driveMsg}.`, type: 'success' });
      setQuickEditOffer(null);
      fetchOfferLetters();
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to update offer letter.', type: 'error' });
    } finally {
      setQuickEditSubmitting(false);
    }
  };

  useEffect(() => {
    fetchOfferLetters();
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (offerLetterId && offerLetters.length > 0) {
      const found = offerLetters.find((x) => (x._id || x.id) === offerLetterId);
      if (found) {
        setSelectedOffer(found);
        setFormDoc({
          employeeId: found.employeeId || '',
          companyName: found.companyName || 'ARU Home Solutions',
          companyAddress: found.companyAddress || '',
          offerLetterDate: found.offerLetterDate ? new Date(found.offerLetterDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          candidateName: found.candidateName || '',
          email: found.email || '',
          mobile: found.mobile || '',
          designation: found.designation || '',
          department: found.department || '',
          joiningDate: found.joiningDate ? new Date(found.joiningDate).toISOString().split('T')[0] : '',
          employmentType: found.employmentType || 'Full Time',
          reportingManager: found.reportingManager || 'Management',
          workLocation: found.workLocation || 'Office / Site',
          probationPeriod: found.probationPeriod || '3 Months',
          workingHours: found.workingHours || '10:00 AM to 7:00 PM',
          reportingTime: found.reportingTime || '9:45 AM',
          weeklyOff: found.weeklyOff || '1 Weekly Off (6 Days Working)',
          noticePeriod: found.noticePeriod || '45 Days',
          employmentCommitment: found.employmentCommitment || 'One Year',
          monthlySalary: found.monthlySalary || 0,
          salaryInWords: found.salaryInWords || numberToIndianWords(found.monthlySalary || 0),
          annualCTC: found.annualCTC || 0,
          companyLogo: found.companyLogo || '',
          authorizedSignatoryName: found.authorizedSignatoryName || '',
          authorizedSignatoryDesignation: found.authorizedSignatoryDesignation || '',
          authorizedSignature: found.authorizedSignature || '',
          companySeal: found.companySeal || '',
          additionalTerms: found.additionalTerms || '',
          rulesAndRegulations: Array.isArray(found.rulesAndRegulations) && found.rulesAndRegulations.length > 0
            ? found.rulesAndRegulations
            : getDefaultEmploymentClauses(found),
        });
      }
    }
  }, [offerLetterId, offerLetters]);

  const fetchOfferLetters = async () => {
    setLoading(true);
    try {
      const res = await api.get('/offer-letters');
      const list = res.data?.offerLetters || res.data?.data || res.data || [];
      setOfferLetters(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error fetching offer letters:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const res = await api.get('/employees');
      setEmployees(res.data?.employees || res.data?.data || []);
    } catch {
      setEmployees([]);
    }
  };

  const handleSelectEmployee = (empId) => {
    const emp = employees.find((e) => (e._id || e.id) === empId);
    if (emp) {
      const mSal = Number(emp.salary || 23000);
      const words = numberToIndianWords(mSal);
      setFormDoc((prev) => ({
        ...prev,
        employeeId: emp.id || emp._id || '',
        candidateName: emp.fullName || emp.name || '',
        email: emp.email || emp.user?.email || '',
        mobile: emp.phone || emp.mobile || '',
        designation: emp.designation || prev.designation,
        department: emp.department?.name || emp.department || prev.department,
        monthlySalary: mSal,
        salaryInWords: words,
        annualCTC: mSal * 12,
        rulesAndRegulations: getDefaultEmploymentClauses({
          ...prev,
          monthlySalary: mSal,
          salaryInWords: words,
        }),
      }));
    }
  };

  const handleUploadSignedOffer = async (offerId, file) => {
    if (!offerId || !file) return;
    try {
      setEmailSending(true);
      const form = new FormData();
      form.append('file', file);
      const res = await api.post(`/offer-letters/${offerId}/upload-signed`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.offerLetter) setSelectedOffer(res.data.offerLetter);
      setToast({ message: 'Signed offer letter uploaded & marked ACCEPTED.', type: 'success' });
      fetchOfferLetters();
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to upload signed offer letter.', type: 'error' });
    } finally {
      setEmailSending(false);
    }
  };

  const handleSaveOfferLetter = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let res;
      if (subRoute === 'edit' && offerLetterId) {
        res = await api.put(`/offer-letters/${offerLetterId}`, formDoc);
      } else {
        res = await api.post('/offer-letters', formDoc);
      }
      const savedOffer = res.data?.offerLetter || res.data?.data;
      if (savedOffer?._id) {
        try {
          await syncOfferLetterPdfToDrive(savedOffer);
        } catch (driveErr) {
          console.warn('Offer letter auto PDF Drive sync warning:', driveErr?.message);
        }
      }
      fetchOfferLetters();
      navigate(basePath);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save offer letter.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSyncOfferPdf = async (offer) => {
    if (!offer?._id) return;
    try {
      setEmailSending(true);
      const res = await syncOfferLetterPdfToDrive(offer);
      if (res?.offerLetter) {
        setSelectedOffer(res.offerLetter);
      }
      setToast({ message: res?.message || 'Offer Letter PDF saved to Google Drive!', type: 'success' });
      fetchOfferLetters();
    } catch (err) {
      setToast({ message: err.response?.data?.message || 'Failed to sync PDF to Drive.', type: 'error' });
    } finally {
      setEmailSending(false);
    }
  };

  const handleSendEmail = async (id) => {
    if (!window.confirm('Send this official Offer Letter PDF to candidate email?')) return;
    setEmailSending(true);
    try {
      let offerObj = selectedOffer?._id === id ? selectedOffer : offerLetters.find((o) => o._id === id);
      if (!offerObj) {
        const fetchRes = await api.get(`/offer-letters/${id}`);
        offerObj = fetchRes.data?.offerLetter || fetchRes.data?.data;
      }
      let pdfBase64 = '';
      if (offerObj) {
        try {
          const generated = await generateOfferLetterPdfBlob(offerObj);
          pdfBase64 = generated.base64;
        } catch (pdfErr) {
          console.warn('Could not attach Offer Letter PDF binary before send:', pdfErr?.message);
        }
      }
      await api.post(`/offer-letters/${id}/send-email`, { pdfBase64 });
      setToast({ message: 'Offer Letter emailed & synced to Google Drive!', type: 'success' });
      fetchOfferLetters();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send email.');
    } finally {
      setEmailSending(false);
    }
  };

  const filtered = offerLetters.filter((o) => {
    const name = o.candidateName || '';
    const num = o.offerLetterNumber || '';
    const matchSearch = name.toLowerCase().includes(searchTerm.toLowerCase()) || num.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <ResolvedLayout title={subRoute === 'create' ? 'Create Offer Letter' : subRoute === 'edit' ? 'Edit Offer Letter' : subRoute === 'view' ? 'Offer Letter Preview' : 'Offer Letters Management'}>
      {/* Sub-route: Create / Edit Form */}
      {(subRoute === 'create' || subRoute === 'edit') && (
        <div style={styles.cardForm}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
            <div>
              <h2 style={styles.formTitle}>{subRoute === 'edit' ? 'Edit Offer Letter' : 'Create Offer Letter'}</h2>
              <p style={{ color: '#64748B', fontSize: 13, margin: '2px 0 0 0' }}>Generate company branded employment agreement</p>
            </div>
            <button onClick={() => navigate(basePath)} style={styles.secondaryBtn}>← Cancel</button>
          </div>

          <form onSubmit={handleSaveOfferLetter} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {subRoute === 'create' && (
              <div style={{ background: '#FBF4E3', padding: 14, borderRadius: 8, border: '1px solid #E9E1D0' }}>
                <label style={{ ...styles.label, color: '#A77B16' }}>Auto-populate from Existing Employee:</label>
                <select onChange={(e) => handleSelectEmployee(e.target.value)} value={formDoc.employeeId} style={{ ...styles.input, marginTop: 4, background: '#FFFFFF' }}>
                  <option value="">Select Existing Employee...</option>
                  {employees.map((e) => (
                    <option key={e.id || e._id} value={e.id || e._id}>
                      {e.fullName || e.name} {e.designation ? `— ${e.designation}` : ''} {e.email ? `(${e.email})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <div style={styles.field}>
                <label style={styles.label}>Employee Name *</label>
                <input type="text" value={formDoc.candidateName} onChange={(e) => setFormDoc({ ...formDoc, candidateName: e.target.value })} required style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Designation *</label>
                <input type="text" value={formDoc.designation} onChange={(e) => setFormDoc({ ...formDoc, designation: e.target.value })} required style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Offer Date</label>
                <input type="date" value={formDoc.offerLetterDate} onChange={(e) => setFormDoc({ ...formDoc, offerLetterDate: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Joining Date *</label>
                <input type="date" value={formDoc.joiningDate} onChange={(e) => setFormDoc({ ...formDoc, joiningDate: e.target.value })} required style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Monthly Salary (₹) *</label>
                <input
                  type="number"
                  value={formDoc.monthlySalary}
                  onChange={(e) => {
                    const m = Number(e.target.value || 0);
                    setFormDoc({
                      ...formDoc,
                      monthlySalary: m,
                      annualCTC: m * 12,
                      salaryInWords: numberToIndianWords(m),
                    });
                  }}
                  required
                  style={styles.input}
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Salary in Words</label>
                <input type="text" value={formDoc.salaryInWords} onChange={(e) => setFormDoc({ ...formDoc, salaryInWords: e.target.value })} placeholder="Rupees Twenty-Three Thousand Only" style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Email Address</label>
                <input type="email" value={formDoc.email} onChange={(e) => setFormDoc({ ...formDoc, email: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Phone Number</label>
                <input type="text" value={formDoc.mobile} onChange={(e) => setFormDoc({ ...formDoc, mobile: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Working Hours</label>
                <input type="text" value={formDoc.workingHours} onChange={(e) => setFormDoc({ ...formDoc, workingHours: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Reporting Time</label>
                <input type="text" value={formDoc.reportingTime} onChange={(e) => setFormDoc({ ...formDoc, reportingTime: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Weekly Off</label>
                <input type="text" value={formDoc.weeklyOff} onChange={(e) => setFormDoc({ ...formDoc, weeklyOff: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Notice Period</label>
                <input type="text" value={formDoc.noticePeriod} onChange={(e) => setFormDoc({ ...formDoc, noticePeriod: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Employment Commitment</label>
                <input type="text" value={formDoc.employmentCommitment} onChange={(e) => setFormDoc({ ...formDoc, employmentCommitment: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Company Name</label>
                <input type="text" value={formDoc.companyName} onChange={(e) => setFormDoc({ ...formDoc, companyName: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Company Address</label>
                <input type="text" value={formDoc.companyAddress} onChange={(e) => setFormDoc({ ...formDoc, companyAddress: e.target.value })} placeholder="Optional office address" style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Authorized Signatory Name</label>
                <input type="text" value={formDoc.authorizedSignatoryName} onChange={(e) => setFormDoc({ ...formDoc, authorizedSignatoryName: e.target.value })} style={styles.input} />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Signatory Designation</label>
                <input type="text" value={formDoc.authorizedSignatoryDesignation} onChange={(e) => setFormDoc({ ...formDoc, authorizedSignatoryDesignation: e.target.value })} style={styles.input} />
              </div>
            </div>

            {/* Company Branding & Signature Assets */}
            <div style={{ background: '#FFFDF7', padding: 14, borderRadius: 10, border: '1px solid #E9E1D0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              <div style={styles.field}>
                <label style={styles.label}>Company Logo (Optional override)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setFormDoc({ ...formDoc, companyLogo: await readFileAsDataUrl(f) });
                  }}
                  style={styles.input}
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Authorized Signature Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setFormDoc({ ...formDoc, authorizedSignature: await readFileAsDataUrl(f) });
                  }}
                  style={styles.input}
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label}>Company Seal Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setFormDoc({ ...formDoc, companySeal: await readFileAsDataUrl(f) });
                  }}
                  style={styles.input}
                />
              </div>
            </div>

            {/* Editable 15 Employment Clauses */}
            <div style={{ border: '1px solid #E9E1D0', borderRadius: 10, padding: 14, background: '#FFFFFF' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <strong style={{ fontSize: 13.5, color: '#8A6D1B' }}>Employment Terms (15 Standard Clauses)</strong>
                  <div style={{ fontSize: 12, color: '#716B60' }}>Pre-loaded from reference template. Edit any clause if needed.</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setFormDoc({ ...formDoc, rulesAndRegulations: getDefaultEmploymentClauses(formDoc) })}
                    style={styles.secondaryBtn}
                  >
                    Sync Terms with Salary/Hours
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTermsEditor(!showTermsEditor)}
                    style={styles.secondaryBtn}
                  >
                    {showTermsEditor ? 'Hide Clause Editor' : 'Edit 15 Clauses'}
                  </button>
                </div>
              </div>

              {showTermsEditor && Array.isArray(formDoc.rulesAndRegulations) && (
                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 360, overflowY: 'auto', paddingRight: 6 }}>
                  {formDoc.rulesAndRegulations.map((clause, idx) => (
                    <div key={idx} style={{ padding: 10, borderRadius: 8, background: '#FFFDF7', border: '1px solid #E9E1D0' }}>
                      <input
                        type="text"
                        value={clause.title || ''}
                        onChange={(e) => {
                          const next = [...formDoc.rulesAndRegulations];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setFormDoc({ ...formDoc, rulesAndRegulations: next });
                        }}
                        style={{ ...styles.input, fontWeight: 700, marginBottom: 6 }}
                      />
                      <textarea
                        rows={3}
                        value={Array.isArray(clause.bullets) ? clause.bullets.join('\n') : clause.description || ''}
                        onChange={(e) => {
                          const next = [...formDoc.rulesAndRegulations];
                          next[idx] = {
                            ...next[idx],
                            bullets: e.target.value.split('\n').filter((l) => l.trim() !== ''),
                          };
                          setFormDoc({ ...formDoc, rulesAndRegulations: next });
                        }}
                        style={{ ...styles.input, fontSize: 12, minHeight: 64 }}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Additional Terms (Optional)</label>
              <textarea
                rows={3}
                value={formDoc.additionalTerms}
                onChange={(e) => setFormDoc({ ...formDoc, additionalTerms: e.target.value })}
                placeholder="Any additional special terms or remarks..."
                style={styles.input}
              />
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 10 }}>
              <button type="button" onClick={() => navigate(basePath)} style={styles.secondaryBtn}>Cancel</button>
              <button type="submit" disabled={submitting} style={styles.primaryBtn}>
                {submitting ? 'Generating...' : 'Save & Generate Offer Letter'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Sub-route: Preview / PDF Page */}
      {subRoute === 'view' && selectedOffer && (
        <div style={styles.cardForm}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <h2 style={styles.formTitle}>Offer Letter Ref: {selectedOffer.offerLetterNumber}</h2>
              <p style={{ color: '#64748B', fontSize: 13, margin: '2px 0 0 0' }}>Candidate: {selectedOffer.candidateName} • Status: {selectedOffer.status}</p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {(selectedOffer.pdfDriveFileId || selectedOffer.pdfUrl) ? (
                <button
                  onClick={() => openDriveFileAuthenticated({
                    url: selectedOffer.pdfUrl,
                    driveFileId: selectedOffer.pdfDriveFileId,
                    fileName: selectedOffer.pdfFileName || `${selectedOffer.offerLetterNumber}.pdf`,
                  })}
                  style={{ ...styles.secondaryBtn, color: '#15803D', borderColor: '#BBF7D0', background: '#F0FDF4' }}
                >
                  ☁️ Open Drive PDF ↗
                </button>
              ) : (
                <button
                  onClick={() => handleManualSyncOfferPdf(selectedOffer)}
                  disabled={emailSending}
                  style={{ ...styles.secondaryBtn, color: '#A77B16', borderColor: '#FECDD3', background: '#FFF1F2' }}
                >
                  ☁️ {emailSending ? 'Syncing...' : 'Save PDF to Drive'}
                </button>
              )}
              <button onClick={() => handleSendEmail(selectedOffer._id)} disabled={emailSending} style={{ ...styles.primaryBtn, background: '#A77B16' }}>
                ✉️ {emailSending ? 'Sending...' : 'Email to Candidate'}
              </button>
              <button onClick={() => downloadOfferLetterPdf(selectedOffer)} style={styles.primaryBtn}>⬇️ Download PDF</button>
              <button onClick={() => printOfferLetterPdf(selectedOffer)} style={styles.secondaryBtn}>🖨️ Print</button>
              <label style={{ ...styles.secondaryBtn, display: 'inline-flex', alignItems: 'center', cursor: 'pointer' }}>
                📎 Upload Signed
                <input
                  type="file"
                  accept=".pdf,image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadSignedOffer(selectedOffer._id || selectedOffer.id, f);
                  }}
                />
              </label>
              <button onClick={() => navigate(basePath)} style={styles.secondaryBtn}>Back to List</button>
            </div>
          </div>

          {/* Printable Letter Template matching Reference PDF */}
          <div style={styles.letterPage}>
            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <img
                src={selectedOffer.companyLogo || COMPANY_LOGO_DATA_URL}
                alt={selectedOffer.companyName || 'ARU Home Solutions'}
                style={{ maxHeight: 100, maxWidth: 210, objectFit: 'contain', display: 'block', margin: '0 auto 10px auto' }}
              />
              <div style={{ fontSize: 18, fontWeight: 800, color: '#111111', letterSpacing: '0.03em' }}>
                {(selectedOffer.companyName || 'ARU Home Solutions').toUpperCase()}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: '#111111', marginTop: 2 }}>
                OFFER LETTER &amp; EMPLOYMENT TERMS
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 18, fontSize: 13 }}>
              <tbody>
                <tr>
                  <td style={{ padding: '8px 12px', fontWeight: 700, border: '1px solid #C8B07B', background: '#FAF6EC', width: '28%' }}>Date</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #C8B07B' }}>{formatDate(selectedOffer.offerLetterDate)}</td>
                </tr>
                <tr>
                  <td style={{ padding: '8px 12px', fontWeight: 700, border: '1px solid #C8B07B', background: '#FAF6EC' }}>Employee Name</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #C8B07B' }}>{selectedOffer.candidateName}</td>
                </tr>
                <tr>
                  <td style={{ padding: '8px 12px', fontWeight: 700, border: '1px solid #C8B07B', background: '#FAF6EC' }}>Designation</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #C8B07B' }}>{selectedOffer.designation}</td>
                </tr>
                <tr>
                  <td style={{ padding: '8px 12px', fontWeight: 700, border: '1px solid #C8B07B', background: '#FAF6EC' }}>Joining Date</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #C8B07B' }}>{formatDate(selectedOffer.joiningDate)}</td>
                </tr>
                <tr>
                  <td style={{ padding: '8px 12px', fontWeight: 700, border: '1px solid #C8B07B', background: '#FAF6EC' }}>Monthly Salary</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #C8B07B' }}>
                    {formatINR(selectedOffer.monthlySalary)}/- (Fixed)
                    {selectedOffer.salaryInWords ? ` — ${selectedOffer.salaryInWords}` : ''}
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ fontSize: 13, color: '#1A1A1A', lineHeight: 1.55, marginBottom: 16 }}>
              <p style={{ margin: '0 0 8px 0' }}>Dear {selectedOffer.candidateName},</p>
              <p style={{ margin: 0 }}>
                We are pleased to offer you employment with <strong>{selectedOffer.companyName || 'ARU Home Solutions'}</strong> as a/an{' '}
                <strong>{selectedOffer.designation}</strong>, subject to the following terms and conditions. By accepting this offer, you agree to
                comply with the Company&apos;s work policies, professional standards, confidentiality requirements and employment terms set out below.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {(Array.isArray(selectedOffer.rulesAndRegulations) && selectedOffer.rulesAndRegulations.length > 0
                ? selectedOffer.rulesAndRegulations
                : getDefaultEmploymentClauses(selectedOffer)
              ).map((rule, idx) => {
                const num = rule.ruleNumber || idx + 1;
                const bullets = Array.isArray(rule.bullets)
                  ? rule.bullets
                  : rule.description
                  ? String(rule.description).split('\n').filter(Boolean)
                  : [];
                return (
                  <div key={num} style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                    <div style={{ fontWeight: 700, color: '#8A6D1B', fontSize: 13.5, marginBottom: 4 }}>
                      {num}. {rule.title}
                    </div>
                    <ul style={{ margin: 0, paddingLeft: 20 }}>
                      {bullets.map((b, bi) => (
                        <li key={bi} style={{ marginBottom: 3 }} dangerouslySetInnerHTML={{ __html: b }} />
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>

            {/* Side-by-Side Signature Section */}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 24, marginTop: 28, paddingTop: 16, borderTop: '1.5px solid #C8B07B' }}>
              <div style={{ width: '48%', fontSize: 12.5, lineHeight: 2 }}>
                <div style={{ fontWeight: 700, marginBottom: 10 }}>For {selectedOffer.companyName || 'ARU Home Solutions'}</div>
                <div>
                  Authorized Signatory:{' '}
                  {selectedOffer.authorizedSignature ? (
                    <img src={selectedOffer.authorizedSignature} alt="Signature" style={{ maxHeight: 40, verticalAlign: 'middle' }} />
                  ) : (
                    '____________________'
                  )}
                </div>
                <div>Name: {selectedOffer.authorizedSignatoryName || '_________________________'}</div>
                <div>Designation: {selectedOffer.authorizedSignatoryDesignation || '____________________'}</div>
                <div>Date: {formatDate(selectedOffer.offerLetterDate)}</div>
                <div>
                  Company Seal:{' '}
                  {selectedOffer.companySeal ? (
                    <img src={selectedOffer.companySeal} alt="Seal" style={{ maxHeight: 50, verticalAlign: 'middle' }} />
                  ) : (
                    '_____________________'
                  )}
                </div>
              </div>
              <div style={{ width: '48%', fontSize: 12.5, lineHeight: 2 }}>
                <div style={{ fontWeight: 700, marginBottom: 10 }}>Employee Acceptance</div>
                <div>Employee Signature: ____________________</div>
                <div>Employee Name: {selectedOffer.candidateName}</div>
                <div>Date: {selectedOffer.acceptedAt ? formatDate(selectedOffer.acceptedAt) : '_________________________'}</div>
              </div>
            </div>

            {/* Footer Preview */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24, paddingTop: 8, borderTop: '1px solid #C8B07B', fontSize: 11, color: '#716B60' }}>
              <span>{selectedOffer.companyName || 'ARU Home Solutions'} • Offer Letter &amp; Employment Terms</span>
              <span>{selectedOffer.offerLetterNumber}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main List */}
      {subRoute === 'list' && (
        <div>
          <div style={styles.controlsBar}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
              <input
                type="text"
                placeholder="Search candidate name or offer number..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={styles.searchInput}
              />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={styles.select}>
                <option value="ALL">Status: ALL</option>
                <option value="DRAFT">DRAFT</option>
                <option value="GENERATED">GENERATED</option>
                <option value="SENT">SENT</option>
                <option value="ACCEPTED">ACCEPTED</option>
              </select>
            </div>

            <button onClick={() => navigate(`${basePath}/create`)} style={styles.primaryBtn}>
              + Create Offer Letter
            </button>
          </div>

          <div style={styles.tableCard}>
            {loading ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading offer letters...</div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>No offer letters found matching filters.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Offer Ref</th>
                      <th style={styles.th}>Candidate</th>
                      <th style={styles.th}>Designation</th>
                      <th style={styles.th}>Joining Date</th>
                      <th style={styles.th}>Annual CTC</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((o) => (
                      <tr key={o._id} style={styles.tr}>
                        <td style={{ ...styles.td, fontWeight: 700, color: '#A77B16' }}>
                          <div>{o.offerLetterNumber}</div>
                          {o.pdfDriveFileId ? (
                            <span style={{ display: 'inline-block', marginTop: 3, fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#DCFCE7', color: '#15803D', fontWeight: 700 }}>
                              ☁️ Drive PDF
                            </span>
                          ) : null}
                        </td>
                        <td style={{ ...styles.td, fontWeight: 600 }}>
                          <div>{o.candidateName}</div>
                          <div style={{ fontSize: 11, color: '#64748B', fontWeight: 400 }}>{o.email}</div>
                        </td>
                        <td style={styles.td}>{o.designation}</td>
                        <td style={styles.td}>{new Date(o.joiningDate).toLocaleDateString('en-IN')}</td>
                        <td style={{ ...styles.td, fontWeight: 700 }}>₹{(o.annualCTC || 0).toLocaleString('en-IN')}</td>
                        <td style={styles.td}>
                          <span style={{ padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, background: o.status === 'ACCEPTED' ? '#DCFCE7' : '#FBF4E3', color: o.status === 'ACCEPTED' ? '#15803D' : '#A77B16' }}>
                            {o.status || 'GENERATED'}
                          </span>
                        </td>
                        <td style={styles.td}>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <button onClick={() => navigate(`${basePath}/${o._id}`)} style={styles.actionBtn} title="View / PDF">
                              👁️ View
                            </button>
                            <button onClick={() => handleSendEmail(o._id)} style={{ ...styles.actionBtn, color: '#A77B16' }} title="Send Email">
                              ✉️ Email
                            </button>
                            <button onClick={() => handleOpenQuickEdit(o)} style={{ ...styles.actionBtn, color: '#C49A32' }} title="Edit Offer Letter">
                              ✏️ Edit
                            </button>
                            <button onClick={() => setDeleteModal({ isOpen: true, item: o, loading: false })} style={{ ...styles.actionBtn, color: '#DC2626' }} title="Delete Offer Letter">
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast.message && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          padding: '12px 20px',
          borderRadius: 8,
          background: toast.type === 'error' ? '#EF4444' : '#10B981',
          color: '#FFFFFF',
          fontWeight: 600,
          fontSize: 13,
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <span>{toast.type === 'error' ? '⚠️' : '✅'}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title="Delete Offer Letter"
        message={`Are you sure you want to delete offer letter "${deleteModal.item?.offerLetterNumber}" for candidate "${deleteModal.item?.candidateName}"? This action cannot be undone.`}
        confirmText="Yes, Delete"
        cancelText="Cancel"
        danger={true}
        loading={deleteModal.loading}
        onConfirm={handleDeleteOffer}
        onCancel={() => setDeleteModal({ isOpen: false, item: null, loading: false })}
      />

      {/* Quick Edit Modal */}
      {quickEditOffer && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 9999,
          padding: 16,
        }}>
          <div style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 14,
            width: '100%',
            maxWidth: 680,
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: 26,
            boxShadow: '0 20px 40px rgba(0,0,0,0.25)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #E2E8F0', paddingBottom: 14, marginBottom: 18 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0F172A' }}>
                  ✏️ Edit Offer Letter: {quickEditOffer.offerLetterNumber}
                </h3>
                <span style={{ fontSize: 12, color: '#64748B' }}>Modify candidate details, salary and employment terms</span>
              </div>
              <button
                onClick={() => setQuickEditOffer(null)}
                style={{ border: 'none', background: 'none', fontSize: 20, cursor: 'pointer', color: '#64748B' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuickEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Candidate Name *</label>
                  <input
                    type="text"
                    required
                    style={styles.input}
                    value={quickEditOffer.candidateName}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, candidateName: e.target.value })}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Email Address *</label>
                  <input
                    type="email"
                    required
                    style={styles.input}
                    value={quickEditOffer.email}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, email: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Phone Number</label>
                  <input
                    type="text"
                    style={styles.input}
                    value={quickEditOffer.mobile}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, mobile: e.target.value })}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Joining Date *</label>
                  <input
                    type="date"
                    required
                    style={styles.input}
                    value={quickEditOffer.joiningDate}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, joiningDate: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Designation *</label>
                  <input
                    type="text"
                    required
                    style={styles.input}
                    value={quickEditOffer.designation}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, designation: e.target.value })}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Department</label>
                  <input
                    type="text"
                    style={styles.input}
                    value={quickEditOffer.department}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, department: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Monthly Salary (₹)</label>
                  <input
                    type="number"
                    style={styles.input}
                    value={quickEditOffer.monthlySalary}
                    onChange={(e) => {
                      const m = Number(e.target.value) || 0;
                      setQuickEditOffer({ ...quickEditOffer, monthlySalary: m, annualCTC: m * 12 });
                    }}
                  />
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Annual CTC (₹)</label>
                  <input
                    type="number"
                    style={styles.input}
                    value={quickEditOffer.annualCTC}
                    onChange={(e) => {
                      const a = Number(e.target.value) || 0;
                      setQuickEditOffer({ ...quickEditOffer, annualCTC: a, monthlySalary: Math.round(a / 12) });
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={styles.field}>
                  <label style={styles.label}>Employment Type</label>
                  <select
                    style={styles.select}
                    value={quickEditOffer.employmentType}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, employmentType: e.target.value })}
                  >
                    <option value="Full Time">Full Time</option>
                    <option value="Part Time">Part Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
                <div style={styles.field}>
                  <label style={styles.label}>Status</label>
                  <select
                    style={styles.select}
                    value={quickEditOffer.status}
                    onChange={(e) => setQuickEditOffer({ ...quickEditOffer, status: e.target.value })}
                  >
                    <option value="DRAFT">DRAFT</option>
                    <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                    <option value="RELEASED">RELEASED</option>
                    <option value="ACCEPTED">ACCEPTED</option>
                    <option value="REJECTED">REJECTED</option>
                    <option value="REVOKED">REVOKED</option>
                  </select>
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Work Location</label>
                <input
                  type="text"
                  style={styles.input}
                  value={quickEditOffer.workLocation}
                  onChange={(e) => setQuickEditOffer({ ...quickEditOffer, workLocation: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => setQuickEditOffer(null)}
                  style={styles.secondaryBtn}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickEditSubmitting}
                  style={styles.primaryBtn}
                >
                  {quickEditSubmitting ? 'Saving...' : '💾 Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ResolvedLayout>
  );
}

const styles = {
  controlsBar: { display: 'flex', justifyContent: 'space-between', gap: 14, marginBottom: 20, flexWrap: 'wrap' },
  searchInput: { padding: '9px 14px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13, minWidth: 260, outline: 'none' },
  select: { padding: '9px 12px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13, background: '#FFFFFF', outline: 'none' },
  primaryBtn: { background: '#C49A32', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  secondaryBtn: { background: '#FFFFFF', color: '#475569', border: '1px solid #CBD5E1', padding: '9px 16px', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  tableCard: { background: '#FFFFFF', borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 },
  thRow: { background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' },
  th: { padding: '12px 14px', fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' },
  tr: { borderBottom: '1px solid #F1F5F9' },
  td: { padding: '14px', color: '#334155' },
  actionBtn: { padding: '5px 10px', borderRadius: 6, border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: 12, fontWeight: 600, cursor: 'pointer', color: '#C49A32' },
  cardForm: { background: '#FFFFFF', borderRadius: 12, padding: 28, border: '1px solid #E2E8F0' },
  formTitle: { fontSize: 20, fontWeight: 800, color: '#0F172A', margin: 0 },
  field: { display: 'flex', flexDirection: 'column', gap: 6 },
  label: { fontSize: 12.5, fontWeight: 600, color: '#334155' },
  input: { padding: '10px 14px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13, outline: 'none' },
  letterPage: { background: '#FFFFFF', border: '1px solid #CBD5E1', padding: 40, borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.05)', maxWidth: 800, margin: '0 auto' },
};
