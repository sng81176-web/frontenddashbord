import { useState, useEffect, useMemo } from 'react';
import AdminAppLayout from '../layouts/AdminAppLayout';
import api from '../../services/api';

export default function AdminReportsPage() {
  const [reportType, setReportType] = useState('sales_funnel');
  const [dateRange, setDateRange] = useState('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [funnelSummary, setFunnelSummary] = useState(null);
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    setCurrentPage(1);
    fetchReport();
  }, [reportType, dateRange, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(reportData.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedReportData = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return reportData.slice(start, start + pageSize);
  }, [reportData, safePage, pageSize]);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const dateQs = `${startDate ? `&startDate=${startDate}` : ''}${endDate ? `&endDate=${endDate}` : ''}`;
      if (reportType === 'sales_funnel') {
        const res = await api.get(`/sales-funnel/reports?range=${dateRange}${dateQs}`);
        setFunnelSummary(res.data?.summary || res.data?.data || null);
        setReportData(Array.isArray(res.data?.records) ? res.data.records : []);
      } else {
        setFunnelSummary(null);
        const endpoint = `/reports/details?type=${reportType}&range=${dateRange}${dateQs}`;
        const res = await api.get(endpoint);
        const data = res.data?.reports || res.data?.records || res.data?.data || [];
        setReportData(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching report:', err);
      setReportData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (reportData.length === 0) {
      alert('No data available to export.');
      return;
    }
    const headers = Object.keys(reportData[0]).join(',');
    const rows = reportData.map((row) => Object.values(row).map((val) => `"${val}"`).join(','));
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${reportType}_report_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <AdminAppLayout title="Reports & Analytics Hub">
      {/* Controls Bar */}
      <div style={styles.controlsBar}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1, alignItems: 'center' }}>
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} style={styles.select}>
            <option value="sales_funnel">Sales Funnel Report</option>
            <option value="attendance">Attendance & Timesheet Report</option>
            <option value="payroll">Payroll & Compensation Report</option>
            <option value="crm">CRM Lead Conversion Report</option>
            <option value="quotation">Quotations Summary Report</option>
            <option value="offer_letter">Offer Letters Report</option>
          </select>

          <select value={dateRange} onChange={(e) => setDateRange(e.target.value)} style={styles.select}>
            <option value="month">This Month</option>
            <option value="quarter">This Quarter</option>
            <option value="year">This Year</option>
          </select>

          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={styles.select} title="Start Date" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={styles.select} title="End Date" />
        </div>

        <button onClick={handleExportCSV} style={styles.primaryBtn}>
          📥 Export CSV Report
        </button>
      </div>

      {reportType === 'sales_funnel' && funnelSummary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 12, marginBottom: 16 }}>
          {[
            { label: 'Total Leads', val: funnelSummary.totalLeads },
            { label: 'Qualified Leads', val: funnelSummary.qualifiedLeads },
            { label: 'Not Qualified', val: funnelSummary.notQualifiedLeads },
            { label: 'Floor Plans Uploaded', val: funnelSummary.floorPlansUploaded },
            { label: 'BOQs Created', val: funnelSummary.boqsCreated },
            { label: 'Presentations Shared', val: funnelSummary.presentationsShared },
            { label: 'Negotiation Leads', val: funnelSummary.negotiationLeads },
            { label: 'Won Leads', val: funnelSummary.wonLeads },
            { label: 'Lost Leads', val: funnelSummary.lostLeads },
            { label: 'Total Business Value', val: `₹${Math.round(Number(funnelSummary.totalBusinessValue || 0)).toLocaleString('en-IN')}` },
          ].map((m) => (
            <div key={m.label} style={{ background: '#FFFFFF', border: '1px solid #E9E1D0', borderRadius: 12, padding: '12px 14px' }}>
              <div style={{ fontSize: 11.5, color: '#716B60', fontWeight: 600 }}>{m.label}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: '#8A6D1B', marginTop: 4 }}>{m.val ?? 0}</div>
            </div>
          ))}
        </div>
      )}

      {/* Report Data Card */}
      <div style={styles.tableCard}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Generating report analytics...</div>
        ) : reportData.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>No records found for selected report filters.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  {Object.keys(reportData[0]).slice(0, 7).map((key) => (
                    <th key={key} style={styles.th}>{key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedReportData.map((row, idx) => (
                  <tr key={(safePage - 1) * pageSize + idx} style={styles.tr}>
                    {Object.values(row).slice(0, 7).map((val, i) => (
                      <td key={i} style={styles.td}>
                        {typeof val === 'object' ? JSON.stringify(val) : String(val)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && reportData.length > 0 && (
          <div style={styles.paginationBar}>
            <div style={{ fontSize: 12.5, color: '#64748B', fontWeight: 600 }}>
              Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, reportData.length)} of {reportData.length}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                style={{ ...styles.select, padding: '5px 10px', fontSize: 12 }}
                title="Rows per page"
              >
                <option value={10}>10 / page</option>
                <option value={15}>15 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{ ...styles.pageBtn, opacity: safePage <= 1 ? 0.5 : 1, cursor: safePage <= 1 ? 'not-allowed' : 'pointer' }}
              >
                Previous
              </button>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#1E293B' }}>
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{ ...styles.pageBtn, opacity: safePage >= totalPages ? 0.5 : 1, cursor: safePage >= totalPages ? 'not-allowed' : 'pointer' }}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminAppLayout>
  );
}

const styles = {
  controlsBar: { display: 'flex', justifyContent: 'space-between', gap: 14, marginBottom: 20, flexWrap: 'wrap' },
  select: { padding: '9px 14px', borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 13, background: '#FFFFFF', outline: 'none', fontWeight: 600 },
  primaryBtn: { background: '#A77B16', color: '#FFFFFF', border: 'none', padding: '10px 18px', borderRadius: 8, fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  tableCard: { background: '#FFFFFF', borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 },
  thRow: { background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' },
  th: { padding: '12px 14px', fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' },
  tr: { borderBottom: '1px solid #F1F5F9' },
  td: { padding: '14px', color: '#334155' },
  paginationBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid #E2E8F0', background: '#F8FAFC', flexWrap: 'wrap', gap: 10 },
  pageBtn: { padding: '6px 12px', borderRadius: 6, border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#1E293B', fontSize: 12.5, fontWeight: 600 },
};
