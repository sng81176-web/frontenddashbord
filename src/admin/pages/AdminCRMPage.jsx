import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminAppLayout from '../layouts/AdminAppLayout';
import Admin403 from '../components/Admin403';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { exportLeadsToCsv } from '../../utils/csvExport';

export default function AdminCRMPage({ activeTab = 'leads', leadId = null }) {
  const navigate = useNavigate();
  const { user, isSuperAdmin } = useAuth();

  const hasPerm = (moduleKey, action = 'view') => {
    if (isSuperAdmin || user?.role === 'SUPER_ADMIN') return true;
    if (!user?.permissions || Object.keys(user.permissions).length === 0) return true;

    const mod = user.permissions[moduleKey];
    if (mod !== undefined) {
      if (typeof mod === 'boolean') return mod;
      if (typeof mod === 'object' && mod !== null) {
        if (mod[action] !== undefined) return Boolean(mod[action]);
        if (action === 'view') {
          return mod.view === true || Object.values(mod).some(v => v === true);
        }
        return false;
      }
    }

    const crm = user.permissions.crm;
    if (crm !== undefined) {
      if (typeof crm === 'boolean') return crm;
      if (typeof crm === 'object' && crm !== null) {
        if (crm[action] !== undefined) return Boolean(crm[action]);
        if (action === 'view') {
          return crm.view === true || Object.values(crm).some(v => v === true);
        }
        return false;
      }
    }

    return false;
  };

  const canViewLeads = hasPerm('crm_leads', 'view');
  const canCreateLead = hasPerm('crm_leads', 'create');
  const canEditLead = hasPerm('crm_leads', 'edit');
  const canDeleteLead = hasPerm('crm_leads', 'delete');
  const canViewFollowups = hasPerm('crm_followups', 'view');
  const hasAnyCrmAccess = canViewLeads || canViewFollowups;

  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentTab, setCurrentTab] = useState(activeTab || 'leads');
  const [projectsOverview, setProjectsOverview] = useState({ summary: {}, projects: [], sites: [] });
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsSearch, setProjectsSearch] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedLead, setSelectedLead] = useState(null);

  // New lead modal/form
  const [showAddModal, setShowAddModal] = useState(false);
  const [leadForm, setLeadForm] = useState({
    name: '',
    email: '',
    phone: '',
    source: 'Website',
    status: 'New Lead',
    assignedTo: '',
    requirements: '',
    budget: '',
  });

  useEffect(() => {
    setCurrentTab(activeTab || 'leads');
  }, [activeTab]);

  useEffect(() => {
    fetchLeads();
    fetchEmployees();
    fetchProjectsOverview();

    const handleEntityChange = () => fetchProjectsOverview();
    window.addEventListener('ems_entity_changed', handleEntityChange);
    return () => window.removeEventListener('ems_entity_changed', handleEntityChange);
  }, []);

  useEffect(() => {
    if (leadId && leads.length > 0) {
      const found = leads.find((l) => l._id === leadId);
      if (found) setSelectedLead(found);
    }
  }, [leadId, leads]);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await api.get('/crm/leads');
      const list = res.data?.leads || res.data?.data || res.data || [];
      setLeads(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error fetching leads:', err);
      setLeads([]);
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

  const fetchProjectsOverview = async () => {
    setProjectsLoading(true);
    try {
      const res = await api.get('/crm/projects-overview');
      if (res.data?.data) {
        setProjectsOverview(res.data.data);
      }
    } catch (err) {
      console.warn('Error fetching CRM projects overview:', err?.message);
    } finally {
      setProjectsLoading(false);
    }
  };

  const handleCreateLead = async (e) => {
    e.preventDefault();
    try {
      await api.post('/crm/leads', leadForm);
      setShowAddModal(false);
      setLeadForm({ name: '', email: '', phone: '', source: 'Website', status: 'New Lead', assignedTo: '', requirements: '', budget: '' });
      fetchLeads();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create lead.');
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    try {
      await api.patch(`/crm/leads/${id}`, { status: newStatus });
      fetchLeads();
    } catch (err) {
      alert('Failed to update lead status.');
    }
  };

  const handleDeleteLead = async (lead) => {
    if (!lead?._id) return;
    if (!window.confirm(`Delete lead "${lead.name}"? This action cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/crm/leads/${lead._id}`);
      setLeads((prev) => prev.filter((l) => l._id !== lead._id));
      fetchLeads();
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to delete lead.');
    }
  };

  const CRM_STAGES = [
    'New Lead',
    'Contacted',
    'Qualified',
    'Consultation',
    'Site Visit',
    'Design',
    'Quotation',
    'Negotiation',
    'Approved',
    'Converted',
    'Not Converted',
  ];

  const getLeadStage = (l) => l.stage || l.statusLabel || l.status || 'New Lead';

  const filteredLeads = leads.filter((l) => {
    const matchSearch =
      (l.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (l.phone || '').includes(searchTerm) ||
      (l.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || getLeadStage(l) === statusFilter;
    return matchSearch && matchStatus;
  });

  const newLeadsCount = leads.filter((l) => getLeadStage(l) === 'New Lead').length;
  const inProgressCount = leads.filter((l) => ['Contacted', 'Qualified', 'Consultation', 'Site Visit', 'Design', 'Quotation', 'Negotiation', 'Approved'].includes(getLeadStage(l))).length;
  const convertedCount = leads.filter((l) => getLeadStage(l) === 'Converted').length;

  if (!loading && !hasAnyCrmAccess) {
    return (
      <AdminAppLayout title="CRM Lead & Customer Management">
        <Admin403 message="Access Denied — You do not have permission to access CRM modules." />
      </AdminAppLayout>
    );
  }

  return (
    <AdminAppLayout title="CRM Lead & Customer Management">
      {/* Navigation Tabs */}
      <div style={styles.tabHeader}>
        {canViewLeads && (
          <button onClick={() => { setCurrentTab('leads'); navigate('/admin/crm/leads'); }} style={{ ...styles.tabBtn, ...(currentTab === 'leads' ? styles.tabBtnActive : {}) }}>
            👥 Lead Pipeline & Directory ({leads.length})
          </button>
        )}
        <button onClick={() => setCurrentTab('projects')} style={{ ...styles.tabBtn, ...(currentTab === 'projects' ? styles.tabBtnActive : {}) }}>
          🏗️ Clients & Projects Management ({(projectsOverview.projects?.length || 0) + (projectsOverview.sites?.length || 0)})
        </button>
        {canViewFollowups && (
          <button onClick={() => { setCurrentTab('followups'); navigate('/admin/crm/followups'); }} style={{ ...styles.tabBtn, ...(currentTab === 'followups' ? styles.tabBtnActive : {}) }}>
            📞 Follow-ups Schedule
          </button>
        )}
      </div>

      {/* KPI Cards */}
      <div style={styles.summaryStrip}>
        <SummaryBox label="Total Pipeline Leads" val={leads.length} color="#C49A32" />
        <SummaryBox label="New Inquiries" val={newLeadsCount} color="#A77B16" />
        <SummaryBox label="In Discussion / Design" val={inProgressCount} color="#F59E0B" />
        <SummaryBox label="Converted Clients" val={convertedCount} color="#A77B16" />
      </div>

      {/* Detail View Sub-route */}
      {leadId && selectedLead && (
        <div style={styles.cardForm}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
            <div>
              <h2 style={styles.formTitle}>{selectedLead.name}</h2>
              <p style={{ color: '#64748B', fontSize: 13, margin: '2px 0 0 0' }}>Phone: {selectedLead.phone} • Email: {selectedLead.email || 'N/A'}</p>
            </div>
            <button onClick={() => navigate('/admin/crm')} style={styles.secondaryBtn}>← Back to Pipeline</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 20 }}>
            <Box label="Lead Source" val={selectedLead.source || 'Website'} />
            <Box label="Current Status" val={selectedLead.status || 'New Lead'} />
            <Box label="Assigned Rep" val={selectedLead.assignedToName || selectedLead.assignedTo?.name || 'Unassigned'} />
            <Box label="Budget Estimate" val={selectedLead.budget ? `₹${Number(selectedLead.budget).toLocaleString('en-IN')}` : 'TBD'} />
          </div>

          <div style={{ background: '#F8FAFC', padding: 16, borderRadius: 8, border: '1px solid #E2E8F0' }}>
            <h4 style={{ margin: '0 0 8px 0', color: '#0F172A' }}>Client Requirements & Remarks</h4>
            <p style={{ margin: 0, color: '#475569', fontSize: 13, lineHeight: 1.5 }}>
              {selectedLead.requirements || selectedLead.remarks || 'No specific requirements logged.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Pipeline Table */}
      {!leadId && currentTab !== 'projects' && (
        <div>
          {/* 11-Stage Pipeline Pill Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 8,
              padding: '12px 14px',
              marginBottom: 16,
              background: '#FFFFFF',
              borderRadius: 12,
              border: '1px solid #E9E1D0',
              boxShadow: '0 2px 8px rgba(41, 41, 41, 0.04)',
            }}
          >
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 13px',
                borderRadius: 10,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
                border: statusFilter === 'ALL' ? '1px solid #A77B16' : '1px solid #E9E1D0',
                background: statusFilter === 'ALL' ? 'linear-gradient(135deg, #C49A32 0%, #A77B16 100%)' : '#FFFDF7',
                color: statusFilter === 'ALL' ? '#FFFFFF' : '#292929',
              }}
            >
              <span>All Stages</span>
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: statusFilter === 'ALL' ? 'rgba(255,255,255,0.22)' : '#FBF4E3',
                  color: statusFilter === 'ALL' ? '#FFFFFF' : '#716B60',
                }}
              >
                {leads.length}
              </span>
            </button>

            {CRM_STAGES.map((stage, idx) => {
              const active = statusFilter === stage;
              const cnt = leads.filter((l) => getLeadStage(l) === stage).length;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setStatusFilter(stage)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 12px',
                    borderRadius: 10,
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: active ? '1px solid #A77B16' : '1px solid #E9E1D0',
                    background: active ? 'linear-gradient(135deg, #C49A32 0%, #A77B16 100%)' : '#FFFDF7',
                    color: active ? '#FFFFFF' : '#292929',
                  }}
                >
                  <span>{idx + 1}. {stage}</span>
                  <span
                    style={{
                      padding: '2px 7px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      background: active ? 'rgba(255,255,255,0.22)' : '#FBF4E3',
                      color: active ? '#FFFFFF' : '#716B60',
                    }}
                  >
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Controls Bar */}
          <div style={styles.controlsBar}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
              <input
                type="text"
                placeholder="Search lead name, phone, email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={styles.searchInput}
              />
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={styles.select}>
                <option value="ALL">Status: ALL</option>
                {CRM_STAGES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => {
                  if (!exportLeadsToCsv(filteredLeads)) {
                    alert('No leads available to download.');
                  }
                }}
                disabled={loading || filteredLeads.length === 0}
                style={{
                  ...styles.secondaryBtn,
                  opacity: loading || filteredLeads.length === 0 ? 0.5 : 1,
                  cursor: loading || filteredLeads.length === 0 ? 'not-allowed' : 'pointer',
                }}
                title="Download filtered leads as CSV"
              >
                📥 Download CSV
              </button>

              {canCreateLead && (
                <button onClick={() => setShowAddModal(true)} style={styles.primaryBtn}>
                  + Add New Lead
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div style={styles.tableCard}>
            {loading ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading CRM leads...</div>
            ) : filteredLeads.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>No CRM leads found matching filters.</div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={styles.thRow}>
                      <th style={styles.th}>Customer Name</th>
                      <th style={styles.th}>Contact Info</th>
                      <th style={styles.th}>Lead Source</th>
                      <th style={styles.th}>Assigned Rep</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLeads.map((lead) => (
                      <tr key={lead._id} style={styles.tr}>
                        <td style={{ ...styles.td, fontWeight: 700, color: '#0F172A' }}>{lead.name}</td>
                        <td style={styles.td}>
                          <div>{lead.phone}</div>
                          <div style={{ fontSize: 11, color: '#64748B' }}>{lead.email}</div>
                        </td>
                        <td style={styles.td}>{lead.source || 'Direct'}</td>
                        <td style={styles.td}>{lead.assignedToName || lead.assignedTo?.name || 'Unassigned'}</td>
                        <td style={styles.td}>
                          <select
                            value={lead.status || 'New Lead'}
                            disabled={!canEditLead}
                            onChange={(e) => handleUpdateStatus(lead._id, e.target.value)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: 6,
                              fontSize: 12,
                              fontWeight: 700,
                              border: '1px solid #CBD5E1',
                              cursor: canEditLead ? 'pointer' : 'not-allowed',
                              opacity: canEditLead ? 1 : 0.7,
                              background: lead.status === 'Converted' ? '#DCFCE7' : lead.status === 'New Lead' ? '#FBF4E3' : '#FEF3C7',
                              color: lead.status === 'Converted' ? '#15803D' : lead.status === 'New Lead' ? '#A77B16' : '#B45309'
                            }}
                          >
                            <option value="New Lead">New Lead</option>
                            <option value="Contacted">Contacted</option>
                            <option value="Consultation">Consultation</option>
                            <option value="Design">Design</option>
                            <option value="Converted">Converted</option>
                            <option value="Lost">Lost</option>
                          </select>
                        </td>
                        <td style={styles.td}>
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button onClick={() => navigate(`/admin/crm/${lead._id}`)} style={styles.actionBtn}>
                              View Lead
                            </button>
                            {canDeleteLead && (
                              <button
                                onClick={() => handleDeleteLead(lead)}
                                style={{
                                  ...styles.actionBtn,
                                  color: '#B91C1C',
                                  borderColor: '#FECACA',
                                  background: '#FEF2F2',
                                }}
                                title="Delete Lead"
                              >
                                Delete
                              </button>
                            )}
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

      {/* Clients & Projects Management Tab */}
      {!leadId && currentTab === 'projects' && (() => {
        const q = projectsSearch.trim().toLowerCase();
        const projList = (projectsOverview.projects || []).filter((p) =>
          !q ||
          (p.name || '').toLowerCase().includes(q) ||
          (p.customer?.fullName || '').toLowerCase().includes(q) ||
          (p.location || '').toLowerCase().includes(q)
        );
        const siteList = (projectsOverview.sites || []).filter((s) =>
          !q ||
          (s.siteName || '').toLowerCase().includes(q) ||
          (s.siteCode || '').toLowerCase().includes(q) ||
          (s.client?.fullName || '').toLowerCase().includes(q) ||
          (s.location || '').toLowerCase().includes(q)
        );
        const sum = projectsOverview.summary || {};

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={styles.summaryStrip}>
              <SummaryBox label="Total Projects" val={sum.totalProjects || 0} color="#C49A32" />
              <SummaryBox label="Active Projects" val={sum.activeProjects || 0} color="#A77B16" />
              <SummaryBox label="Completed / Handover" val={sum.completedProjects || 0} color="#15803D" />
              <SummaryBox label="Total Value" val={`₹${Number(sum.totalBudget || 0).toLocaleString('en-IN')}`} color="#8A6D1B" />
            </div>

            <div style={styles.controlsBar}>
              <input
                type="text"
                placeholder="Search project, site, client name, location..."
                value={projectsSearch}
                onChange={(e) => setProjectsSearch(e.target.value)}
                style={{ ...styles.searchInput, flex: 1 }}
              />
              <button onClick={fetchProjectsOverview} style={styles.secondaryBtn}>
                🔄 Refresh
              </button>
              <button onClick={() => navigate('/admin/sites')} style={styles.primaryBtn}>
                Open Projects Management →
              </button>
            </div>

            <div style={styles.tableCard}>
              {projectsLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading Projects Management data...</div>
              ) : projList.length === 0 && siteList.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>No projects or sites found yet.</div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={styles.table}>
                    <thead>
                      <tr style={styles.thRow}>
                        <th style={styles.th}>Project / Site</th>
                        <th style={styles.th}>Client</th>
                        <th style={styles.th}>Manager</th>
                        <th style={styles.th}>Production / Site</th>
                        <th style={styles.th}>Progress</th>
                        <th style={styles.th}>Status</th>
                        <th style={styles.th}>Budget</th>
                        <th style={styles.th}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projList.map((p) => (
                        <tr key={`proj-${p.id}`} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>{p.name}</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>{p.location}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600 }}>{p.customer?.fullName || '—'}</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>{p.customer?.phone || p.customer?.email || ''}</div>
                          </td>
                          <td style={styles.td}>{p.managerName}</td>
                          <td style={styles.td}>
                            <div style={{ fontSize: 12 }}>Prod: <b>{p.productionApproved}/7</b></div>
                            <div style={{ fontSize: 12 }}>Site: <b>{p.siteApproved}/7</b></div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#8A6D1B' }}>{p.progressPercent}%</div>
                            <div style={{ width: 80, height: 6, background: '#FBF4E3', borderRadius: 99, overflow: 'hidden', marginTop: 4 }}>
                              <div style={{ width: `${p.progressPercent}%`, height: '100%', background: '#C49A32' }} />
                            </div>
                          </td>
                          <td style={styles.td}>
                            <span style={{ padding: '4px 8px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: p.status === 'COMPLETED' ? '#DCFCE7' : '#FBF4E3', color: p.status === 'COMPLETED' ? '#15803D' : '#8A6D1B' }}>
                              {p.status}
                            </span>
                          </td>
                          <td style={{ ...styles.td, fontWeight: 700 }}>₹{Number(p.budget || 0).toLocaleString('en-IN')}</td>
                          <td style={styles.td}>
                            <button onClick={() => navigate('/admin/sites')} style={styles.actionBtn}>
                              View Project
                            </button>
                          </td>
                        </tr>
                      ))}
                      {siteList.map((s) => (
                        <tr key={`site-${s.id}`} style={styles.tr}>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 700, color: '#0F172A' }}>{s.siteCode ? `${s.siteCode} · ` : ''}{s.siteName}</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>{s.location}</div>
                          </td>
                          <td style={styles.td}>
                            <div style={{ fontWeight: 600 }}>{s.client?.fullName || '—'}</div>
                            <div style={{ fontSize: 11.5, color: '#64748B' }}>{s.client?.phone || s.client?.email || ''}</div>
                          </td>
                          <td style={styles.td}>{s.managerName}</td>
                          <td style={styles.td}><span style={{ fontSize: 12, color: '#64748B' }}>Site Record</span></td>
                          <td style={styles.td}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#8A6D1B' }}>{s.overallProgress}%</div>
                            <div style={{ width: 80, height: 6, background: '#FBF4E3', borderRadius: 99, overflow: 'hidden', marginTop: 4 }}>
                              <div style={{ width: `${s.overallProgress}%`, height: '100%', background: '#C49A32' }} />
                            </div>
                          </td>
                          <td style={styles.td}>
                            <span style={{ padding: '4px 8px', borderRadius: 6, fontSize: 11.5, fontWeight: 700, background: s.status === 'COMPLETED' ? '#DCFCE7' : '#FBF4E3', color: s.status === 'COMPLETED' ? '#15803D' : '#8A6D1B' }}>
                              {s.status}
                            </span>
                          </td>
                          <td style={{ ...styles.td, fontWeight: 700 }}>₹{Number(s.projectBudget || 0).toLocaleString('en-IN')}</td>
                          <td style={styles.td}>
                            <button onClick={() => navigate('/admin/sites')} style={styles.actionBtn}>
                              View Site
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Modal for Add Lead */}
      {showAddModal && (
        <div style={styles.modalOverlay}>
          <div style={styles.modalCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Create New CRM Lead</h3>
              <button onClick={() => setShowAddModal(false)} style={{ border: 'none', background: 'transparent', fontSize: 18, cursor: 'pointer' }}>✕</button>
            </div>

            <form onSubmit={handleCreateLead} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <input type="text" placeholder="Customer Full Name *" value={leadForm.name} onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })} required style={styles.modalInput} />
              <input type="email" placeholder="Customer Email" value={leadForm.email} onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })} style={styles.modalInput} />
              <input type="text" placeholder="Phone Number *" value={leadForm.phone} onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })} required style={styles.modalInput} />
              
              <div style={{ display: 'flex', gap: 10 }}>
                <select value={leadForm.source} onChange={(e) => setLeadForm({ ...leadForm, source: e.target.value })} style={{ ...styles.modalInput, flex: 1 }}>
                  <option value="Website">Website</option>
                  <option value="Google Ads">Google Ads</option>
                  <option value="Referral">Referral</option>
                  <option value="Walk-in">Walk-in</option>
                  <option value="Instagram">Instagram</option>
                </select>
                <select value={leadForm.assignedTo} onChange={(e) => setLeadForm({ ...leadForm, assignedTo: e.target.value })} style={{ ...styles.modalInput, flex: 1 }}>
                  <option value="">Assign Employee...</option>
                  {employees.map((e) => (
                    <option key={e._id} value={e._id}>{e.name}</option>
                  ))}
                </select>
              </div>

              <textarea placeholder="Client requirements & design notes..." value={leadForm.requirements} onChange={(e) => setLeadForm({ ...leadForm, requirements: e.target.value })} rows={3} style={{ ...styles.modalInput, resize: 'vertical' }} />

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="button" onClick={() => setShowAddModal(false)} style={styles.secondaryBtn}>Cancel</button>
                <button type="submit" style={styles.primaryBtn}>Save Lead</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminAppLayout>
  );
}

function SummaryBox({ label, val, color }) {
  return (
    <div style={{ flex: 1, minWidth: 150, background: '#FFFFFF', padding: 16, borderRadius: 10, border: '1px solid #E2E8F0', borderLeft: `4px solid ${color}` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>{val}</div>
    </div>
  );
}

function Box({ label, val }) {
  return (
    <div style={{ background: '#F8FAFC', padding: 14, borderRadius: 8, border: '1px solid #E2E8F0' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 700, color: '#0F172A' }}>{val}</div>
    </div>
  );
}

const styles = {
  tabHeader: { display: 'flex', gap: 8, marginBottom: 20 },
  tabBtn: { padding: '10px 18px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  tabBtnActive: { background: '#C49A32', color: '#FFFFFF', borderColor: '#C49A32' },
  summaryStrip: { display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 20 },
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
  modalOverlay: { position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
  modalCard: { background: '#FFFFFF', borderRadius: 12, padding: 24, width: '100%', maxWidth: 480, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)' },
  modalInput: { padding: '10px 12px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13, outline: 'none' },
};
