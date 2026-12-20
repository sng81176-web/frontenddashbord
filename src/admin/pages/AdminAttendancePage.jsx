import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import AdminAppLayout from '../layouts/AdminAppLayout';
import AttendanceDeleteConfirmModal from '../../components/AttendanceDeleteConfirmModal';
import ManualAttendanceModal, { AttendanceSourceBadge } from '../../components/ManualAttendanceModal';
import { useAuth } from '../../context/AuthContext';
import api, { SOCKET_URL } from '../../services/api';

export default function AdminAttendancePage({ activeTab = 'daily', employeeId = null }) {
  const navigate = useNavigate();
  const { user, isSuperAdmin } = useAuth();
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState({ message: '', type: '' });

  // Filters
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [selectedEmployee, setSelectedEmployee] = useState(employeeId || 'ALL');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    item: null,
    reason: '',
    loading: false,
  });

  // Manual attendance modal state
  const [manualModalOpen, setManualModalOpen] = useState(false);

  const attPerm = user?.permissions?.attendance;
  const canDeleteAttendance =
    isSuperAdmin ||
    user?.role === 'SUPER_ADMIN' ||
    (user?.isAdminPanelEnabled === true && (attPerm === true || attPerm?.delete === true));
  const canCreateAttendance =
    isSuperAdmin ||
    user?.role === 'SUPER_ADMIN' ||
    (user?.isAdminPanelEnabled === true && (attPerm === true || attPerm?.create === true));
  const canEditAttendance =
    isSuperAdmin ||
    user?.role === 'SUPER_ADMIN' ||
    (user?.isAdminPanelEnabled === true && (attPerm === true || attPerm?.edit === true));

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const res = await api.get('/employees');
      setEmployees(res.data?.employees || res.data?.data || []);
    } catch {
      setEmployees([]);
    }
  };

  const fetchAttendanceData = useCallback(async () => {
    setLoading(true);
    try {
      let queryUrl = '/attendance';
      if (activeTab === 'daily') {
        queryUrl = `/attendance/admin/daily-list?date=${selectedDate}`;
      } else if (activeTab === 'employee' && selectedEmployee !== 'ALL') {
        queryUrl = `/attendance/monthly?month=${selectedMonth}&userId=${selectedEmployee}`;
      } else if (activeTab === 'employee' || activeTab === 'reports') {
        queryUrl = `/attendance/monthly?month=${selectedMonth}`;
      }

      const res = await api.get(queryUrl);
      const list = res.data?.list || res.data?.records || res.data?.attendance || res.data?.data || res.data || [];
      setAttendanceRecords(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error fetching attendance:', err);
      setAttendanceRecords([]);
    } finally {
      setLoading(false);
    }
  }, [selectedDate, selectedMonth, selectedEmployee, activeTab]);

  useEffect(() => {
    fetchAttendanceData();
  }, [fetchAttendanceData]);

  useEffect(() => {
    let socket;
    try {
      socket = io(SOCKET_URL, { autoConnect: true });
      socket.on('attendance_updated', () => {
        fetchAttendanceData();
      });
    } catch {
      // Non-blocking
    }
    return () => {
      if (socket) socket.disconnect();
    };
  }, [fetchAttendanceData]);

  const handleConfirmDelete = async () => {
    if (deleteModal.loading || !canDeleteAttendance) return;
    const item = deleteModal.item;
    const recordId = item?.attendanceId || (item?.userId ? item?._id : null);
    if (!recordId) return;

    setDeleteModal((prev) => ({ ...prev, loading: true }));
    try {
      const res = await api.delete(`/attendance/${recordId}`, {
        data: { reason: (deleteModal.reason || '').trim() },
      });
      if (res.data?.success) {
        setDeleteModal({ isOpen: false, item: null, reason: '', loading: false });
        setToast({ message: res.data?.message || 'Attendance record deleted successfully.', type: 'success' });
        await fetchAttendanceData();
        setTimeout(() => setToast({ message: '', type: '' }), 3500);
      }
    } catch (err) {
      setToast({
        message: err?.response?.data?.message || 'Failed to delete attendance record.',
        type: 'error',
      });
      setDeleteModal((prev) => ({ ...prev, loading: false }));
      setTimeout(() => setToast({ message: '', type: '' }), 4000);
    }
  };

  // Filtered records (preserve all existing filters + search)
  const filtered = attendanceRecords.filter((rec) => {
    const recEmpId = typeof rec.userId === 'object' ? rec.userId?._id : rec.userId;
    const recName = rec.name || rec.employeeName || rec.userId?.name || rec.user?.name || '';
    const recCode = rec.employeeId || rec.userId?.employeeId || rec.user?.employeeId || '';
    const recDept = rec.department || rec.userId?.department || rec.user?.department || '';

    const matchSearch =
      searchTerm.trim() === '' ||
      recName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(recCode).toLowerCase().includes(searchTerm.toLowerCase());
    const matchEmp =
      selectedEmployee === 'ALL' ||
      recEmpId === selectedEmployee ||
      rec._id === selectedEmployee ||
      rec.employeeId === selectedEmployee ||
      rec.user?._id === selectedEmployee;
    const matchDept = selectedDept === 'ALL' || recDept === selectedDept;
    const matchStatus = statusFilter === 'ALL' || rec.status === statusFilter;
    return matchSearch && matchEmp && matchDept && matchStatus;
  });

  const presentCount = filtered.filter((r) => r.status === 'PRESENT').length;
  const lateCount = filtered.filter((r) => r.status === 'LATE' || r.isLate).length;
  const halfDayCount = filtered.filter((r) => r.status === 'HALF_DAY').length;
  const leaveCount = filtered.filter((r) => r.status === 'LEAVE').length;
  const absentCount = filtered.filter((r) => r.status === 'ABSENT' || r.status === 'NOT MARKED').length;
  const totalCount = filtered.length || 1;
  const attendanceRatio = (((presentCount + lateCount + halfDayCount * 0.5) / totalCount) * 100).toFixed(1);

  const departments = ['ALL', ...new Set(employees.map((e) => e.department).filter(Boolean))];

  return (
    <AdminAppLayout title="Attendance & Timesheet Management">
      {/* Navigation Tabs & Manual Attendance Trigger */}
      <div style={{ ...styles.tabHeader, justifyContent: 'space-between', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate('/admin/attendance/daily')}
            style={{ ...styles.tabBtn, ...(activeTab === 'daily' ? styles.tabBtnActive : {}) }}
          >
            📅 Daily Attendance
          </button>
          <button
            onClick={() => navigate('/admin/attendance/employee/all')}
            style={{ ...styles.tabBtn, ...(activeTab === 'employee' ? styles.tabBtnActive : {}) }}
          >
            👤 Employee-wise History
          </button>
          <button
            onClick={() => navigate('/admin/attendance/reports')}
            style={{ ...styles.tabBtn, ...(activeTab === 'reports' ? styles.tabBtnActive : {}) }}
          >
            📊 Monthly Attendance Reports
          </button>
        </div>
        {canCreateAttendance && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setManualModalOpen(true)}
            style={{ padding: '10px 16px', borderRadius: 8, fontWeight: 700, fontSize: 13 }}
          >
            ➕ Manual Attendance
          </button>
        )}
      </div>

      {/* Summary KPI Strip */}
      <div style={styles.summaryStrip}>
        <SummaryBox label="Total Records" val={filtered.length} color="#A77B16" />
        <SummaryBox label="Present" val={presentCount} color="#15803D" />
        <SummaryBox label="Late" val={lateCount} color="#F59E0B" />
        <SummaryBox label="Half Day" val={halfDayCount} color="#7C3AED" />
        <SummaryBox label="Leave" val={leaveCount} color="#C49A32" />
        <SummaryBox label="Absent / Unmarked" val={absentCount} color="#EF4444" />
        <SummaryBox label="Attendance %" val={`${attendanceRatio}%`} color="#8B5CF6" />
      </div>

      {/* Filters Bar */}
      <div style={styles.filterBar}>
        {activeTab === 'daily' && (
          <div style={styles.fieldGroup}>
            <label style={styles.filterLabel}>Date</label>
            <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} style={styles.filterInput} />
          </div>
        )}

        {activeTab === 'reports' && (
          <div style={styles.fieldGroup}>
            <label style={styles.filterLabel}>Month</label>
            <input type="month" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} style={styles.filterInput} />
          </div>
        )}

        <div style={styles.fieldGroup}>
          <label style={styles.filterLabel}>Employee</label>
          <select value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)} style={styles.filterSelect}>
            <option value="ALL">All Employees</option>
            {employees.map((e) => (
              <option key={e._id} value={e._id}>{e.name} ({e.employeeId || 'N/A'})</option>
            ))}
          </select>
        </div>

        <div style={styles.fieldGroup}>
          <label style={styles.filterLabel}>Department</label>
          <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} style={styles.filterSelect}>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <div style={styles.fieldGroup}>
          <label style={styles.filterLabel}>Search</label>
          <input
            type="text"
            placeholder="Name or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={styles.filterInput}
          />
        </div>

        <div style={styles.fieldGroup}>
          <label style={styles.filterLabel}>Status</label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={styles.filterSelect}>
            <option value="ALL">All Statuses</option>
            <option value="PRESENT">PRESENT</option>
            <option value="LATE">LATE</option>
            <option value="HALF_DAY">HALF_DAY</option>
            <option value="ABSENT">ABSENT</option>
            <option value="LEAVE">LEAVE</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <div style={styles.tableCard}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>Loading attendance records...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8' }}>No attendance records match your filter criteria.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead>
                <tr style={styles.thRow}>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Employee</th>
                  <th style={styles.th}>Check-in</th>
                  <th style={styles.th}>Check-out</th>
                  <th style={styles.th}>Working Hours</th>
                  <th style={styles.th}>Verification</th>
                  <th style={styles.th}>Status</th>
                  <th style={styles.th}>Source</th>
                  {canDeleteAttendance && <th style={{ ...styles.th, textAlign: 'right' }}>Action</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((rec, i) => {
                  const recordId = rec.attendanceId || (rec.userId ? rec._id : null);
                  const displayName = rec.name || rec.employeeName || rec.userId?.name || rec.user?.name || 'Employee';
                  const displayCode = rec.employeeId || rec.userId?.employeeId || rec.user?.employeeId || 'EMP-N/A';
                  const displayDate = rec.date || (activeTab === 'daily' ? selectedDate : new Date(rec.createdAt || Date.now()).toISOString().split('T')[0]);
                  const checkInFormatted = rec.checkInTime ? new Date(rec.checkInTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : (rec.inTime || '—');
                  const checkOutFormatted = rec.checkOutTime ? new Date(rec.checkOutTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : (rec.outTime || '—');
                  return (
                  <tr key={recordId || rec._id || i} style={styles.tr}>
                    <td style={{ ...styles.td, fontWeight: 600, color: '#0F172A' }}>
                      {displayDate}
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700, color: '#0F172A' }}>
                      <div>{displayName}</div>
                      <div style={{ fontSize: 11, color: '#64748B', fontWeight: 400 }}>{displayCode}</div>
                    </td>
                    <td style={styles.td}>{checkInFormatted}</td>
                    <td style={styles.td}>{checkOutFormatted}</td>
                    <td style={styles.td}>{rec.totalHours ?? rec.workingHours ?? 0} hrs</td>
                    <td style={styles.td}>
                      <div style={{ fontSize: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                        {rec.qrVerified && <span title="QR Attendance Verified">📷 QR</span>}
                        {(rec.selfieUrl || rec.checkInSelfie) && <span title="Selfie Photo Captured">🤳 Selfie</span>}
                        {(rec.location || rec.checkInLocation) && <span title="GPS Location Verified">📍 GPS</span>}
                        {!rec.qrVerified && !rec.selfieUrl && !rec.checkInSelfie && !rec.location && !rec.checkInLocation && <span style={{ color: '#94A3B8' }}>App Auto</span>}
                      </div>
                    </td>
                    <td style={styles.td}>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        background: rec.status === 'PRESENT' ? '#DCFCE7' : rec.status === 'LATE' ? '#FEF3C7' : rec.status === 'HALF_DAY' ? '#EDE9FE' : rec.status === 'NOT MARKED' ? '#F1F5F9' : '#FEE2E2',
                        color: rec.status === 'PRESENT' ? '#15803D' : rec.status === 'LATE' ? '#B45309' : rec.status === 'HALF_DAY' ? '#6D28D9' : rec.status === 'NOT MARKED' ? '#475569' : '#B91C1C'
                      }}>
                        {rec.status || 'PRESENT'}
                        {rec.status === 'LEAVE' && rec.leaveType ? ` (${rec.leaveType})` : ''}
                      </span>
                      {rec.reviewNotes && (
                        <div style={{ fontSize: 11, color: '#64748B', marginTop: 4 }}>{rec.reviewNotes}</div>
                      )}
                    </td>
                    <td style={styles.td}>
                      <AttendanceSourceBadge
                        sourceLabel={rec.sourceLabel || (rec.attendanceId || rec.userId ? (rec.isManual ? 'Marked by Admin' : 'Self Attendance') : null)}
                        markedByName={rec.markedByName}
                        updatedByName={rec.updatedByName}
                        updatedAt={rec.updatedAt}
                      />
                    </td>
                    {(canEditAttendance || canDeleteAttendance) && (
                      <td style={{ ...styles.td, textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          {canEditAttendance && (
                            <button
                              type="button"
                              onClick={() => setManualModalOpen(true)}
                              title="Edit / Mark Attendance"
                              style={{
                                padding: '6px 10px',
                                borderRadius: 6,
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                color: '#0F172A',
                                fontWeight: 600,
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              ✏️ Edit
                            </button>
                          )}
                          {canDeleteAttendance && recordId ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteModal({
                                  isOpen: true,
                                  item: {
                                    ...rec,
                                    name: displayName,
                                    employeeId: displayCode,
                                    date: displayDate,
                                  },
                                  reason: '',
                                  loading: false,
                                })
                              }
                              title="Delete Attendance Record"
                              style={{
                                padding: '6px 10px',
                                borderRadius: 6,
                                border: '1px solid #FECACA',
                                background: '#FEF2F2',
                                color: '#DC2626',
                                fontWeight: 600,
                                fontSize: 12,
                                cursor: 'pointer',
                              }}
                            >
                              🗑️ Delete
                            </button>
                          ) : !canEditAttendance ? (
                            <span style={{ color: '#94A3B8', fontSize: 12 }}>—</span>
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ManualAttendanceModal
        isOpen={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        employees={employees}
        initialDate={selectedDate}
        canEditExisting={canEditAttendance}
        onSaved={(res) => {
          setToast({ message: res?.message || 'Manual attendance saved!', type: 'success' });
          fetchAttendanceData();
          setTimeout(() => setToast({ message: '', type: '' }), 3500);
        }}
      />

      <AttendanceDeleteConfirmModal
        isOpen={deleteModal.isOpen}
        item={deleteModal.item}
        fallbackDate={selectedDate}
        reason={deleteModal.reason}
        onReasonChange={(reason) => setDeleteModal((prev) => ({ ...prev, reason }))}
        loading={deleteModal.loading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModal({ isOpen: false, item: null, reason: '', loading: false })}
      />

      {toast.message && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            padding: '12px 18px',
            borderRadius: 8,
            background: toast.type === 'error' ? '#EF4444' : '#10B981',
            color: '#FFFFFF',
            fontWeight: 600,
            fontSize: 13,
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
            zIndex: 99999,
          }}
        >
          {toast.message}
        </div>
      )}
    </AdminAppLayout>
  );
}

function SummaryBox({ label, val, color }) {
  return (
    <div style={{ flex: 1, minWidth: 120, background: '#FFFFFF', padding: 14, borderRadius: 10, border: '1px solid #E2E8F0', borderLeft: `4px solid ${color}` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>{val}</div>
    </div>
  );
}

const styles = {
  tabHeader: { display: 'flex', gap: 8, marginBottom: 20 },
  tabBtn: { padding: '10px 18px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  tabBtnActive: { background: '#A77B16', color: '#FFFFFF', borderColor: '#A77B16' },
  summaryStrip: { display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 20 },
  filterBar: { display: 'flex', gap: 14, background: '#FFFFFF', padding: 16, borderRadius: 12, border: '1px solid #E2E8F0', marginBottom: 20, flexWrap: 'wrap' },
  fieldGroup: { display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 150 },
  filterLabel: { fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' },
  filterInput: { padding: '8px 12px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 13, outline: 'none' },
  filterSelect: { padding: '8px 12px', borderRadius: 6, border: '1px solid #CBD5E1', fontSize: 13, background: '#FFFFFF', outline: 'none' },
  tableCard: { background: '#FFFFFF', borderRadius: 12, border: '1px solid #E2E8F0', overflow: 'hidden' },
  table: { width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 },
  thRow: { background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' },
  th: { padding: '12px 14px', fontSize: 11, fontWeight: 700, color: '#64748B', textTransform: 'uppercase' },
  tr: { borderBottom: '1px solid #F1F5F9' },
  td: { padding: '14px', color: '#334155' },
};
