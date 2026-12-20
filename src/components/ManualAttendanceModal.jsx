import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const SOURCE_STYLES = {
  'Marked by Super Admin': { bg: '#FDF2F8', border: '#FBCFE8', color: '#A77B16' },
  'Marked by Admin': { bg: '#FBF4E3', border: '#BFDBFE', color: '#1D4ED8' },
  'Self Attendance': { bg: '#F1F5F9', border: '#CBD5E1', color: '#334155' },
};

export function AttendanceSourceBadge({ sourceLabel, markedByName, updatedByName, updatedAt, showAdminDetails = true }) {
  if (!sourceLabel) {
    return <span style={{ color: '#94A3B8', fontSize: 12 }}>—</span>;
  }
  const palette = SOURCE_STYLES[sourceLabel] || SOURCE_STYLES['Self Attendance'];
  const actor = updatedByName || markedByName;
  const tsText = updatedAt
    ? new Date(updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <span
        style={{
          display: 'inline-block',
          alignSelf: 'flex-start',
          padding: '3px 8px',
          borderRadius: 6,
          fontSize: 11,
          fontWeight: 700,
          background: palette.bg,
          border: `1px solid ${palette.border}`,
          color: palette.color,
          whiteSpace: 'nowrap',
        }}
      >
        {sourceLabel}
      </span>
      {showAdminDetails && actor && sourceLabel !== 'Self Attendance' && (
        <span style={{ fontSize: 11, color: '#64748B' }}>
          By {actor}{tsText ? ` • ${tsText}` : ''}
        </span>
      )}
    </div>
  );
}

const STATUS_OPTIONS = [
  { value: 'PRESENT', label: 'Present' },
  { value: 'ABSENT', label: 'Absent' },
  { value: 'HALF_DAY', label: 'Half-Day' },
  { value: 'PAID_LEAVE', label: 'Approved Paid Leave' },
  { value: 'UNPAID_LEAVE', label: 'Approved Unpaid Leave' },
];

function toInputTime(isoVal, fallback = '') {
  if (!isoVal) return fallback;
  const d = new Date(isoVal);
  if (isNaN(d.getTime())) return fallback;
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function mapRecordStatusToForm(att) {
  if (!att) return 'PRESENT';
  if (att.status === 'LEAVE') {
    return String(att.leaveType || '').toUpperCase() === 'UNPAID'
      ? 'UNPAID_LEAVE'
      : 'PAID_LEAVE';
  }
  return ['PRESENT', 'ABSENT', 'HALF_DAY'].includes(att.status) ? att.status : 'PRESENT';
}

export default function ManualAttendanceModal({
  isOpen,
  onClose,
  employees = [],
  initialEmployee = null,
  initialDate = '',
  canEditExisting = true,
  onSaved,
}) {
  const todayStr = new Date().toISOString().split('T')[0];

  const [empList, setEmpList] = useState(employees);
  const [search, setSearch] = useState('');
  const [userId, setUserId] = useState('');
  const [date, setDate] = useState(initialDate || todayStr);
  const [status, setStatus] = useState('PRESENT');
  const [checkInTime, setCheckInTime] = useState('09:30');
  const [checkOutTime, setCheckOutTime] = useState('18:30');
  const [remarks, setRemarks] = useState('');

  const [checkingDup, setCheckingDup] = useState(false);
  const [existingRecord, setExistingRecord] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSearch('');
    setDate(initialDate || todayStr);
    if (initialEmployee?._id) {
      setUserId(initialEmployee._id);
    } else {
      setUserId('');
    }
    setStatus('PRESENT');
    setCheckInTime('09:30');
    setCheckOutTime('18:30');
    setRemarks('');
    setExistingRecord(null);

    if (!employees || employees.length === 0) {
      api
        .get('/employees')
        .then((res) => {
          const list = res.data?.employees || res.data?.data || [];
          setEmpList(Array.isArray(list) ? list : []);
        })
        .catch(() => setEmpList([]));
    } else {
      setEmpList(employees);
    }
  }, [isOpen, initialEmployee, initialDate, employees, todayStr]);

  // Duplicate check whenever userId & date change
  useEffect(() => {
    if (!isOpen || !userId || !date) {
      setExistingRecord(null);
      return;
    }
    let active = true;
    setCheckingDup(true);
    api
      .get(`/attendance/check-existing?userId=${userId}&date=${date}`)
      .then((res) => {
        if (!active) return;
        if (res.data?.exists && res.data?.attendance) {
          const att = res.data.attendance;
          setExistingRecord(att);
          setStatus(mapRecordStatusToForm(att));
          setCheckInTime(toInputTime(att.checkInTime, att.status === 'HALF_DAY' ? '09:30' : '09:30'));
          setCheckOutTime(toInputTime(att.checkOutTime, att.status === 'HALF_DAY' ? '13:30' : '18:30'));
          setRemarks(att.reviewNotes || '');
        } else {
          setExistingRecord(null);
        }
      })
      .catch(() => {
        if (active) setExistingRecord(null);
      })
      .finally(() => {
        if (active) setCheckingDup(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, userId, date]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeOnly = (empList || []).filter((e) => !e.role || e.role === 'EMPLOYEE' || e.role !== 'SUPER_ADMIN');
    if (!q) return activeOnly;
    return activeOnly.filter(
      (e) =>
        (e.name || '').toLowerCase().includes(q) ||
        (e.employeeId || '').toLowerCase().includes(q) ||
        (e.email || '').toLowerCase().includes(q),
    );
  }, [empList, search]);

  if (!isOpen) return null;

  const isTimeApplicable = status === 'PRESENT' || status === 'HALF_DAY';

  const handleStatusChange = (nextStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'PRESENT') {
      if (!checkInTime) setCheckInTime('09:30');
      if (!checkOutTime) setCheckOutTime('18:30');
    } else if (nextStatus === 'HALF_DAY') {
      if (!checkInTime) setCheckInTime('09:30');
      setCheckOutTime('13:30');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    if (!userId) {
      setError('Please select an employee.');
      return;
    }
    if (!date) {
      setError('Please select attendance date.');
      return;
    }
    if (existingRecord && !canEditExisting) {
      setError('Attendance already exists for this date and you lack Edit permission.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        userId,
        date,
        status,
        checkInTime: isTimeApplicable ? checkInTime : null,
        checkOutTime: isTimeApplicable ? checkOutTime : null,
        remarks: remarks.trim(),
        sourceChannel: 'CRM',
        allowUpdate: Boolean(existingRecord),
      };
      const res = await api.post('/attendance/manual', payload);
      if (res.data?.success) {
        onSaved?.(res.data);
        onClose();
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to save manual attendance.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
        padding: 16,
      }}
      onClick={submitting ? undefined : onClose}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 14,
          width: '100%',
          maxWidth: 580,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
          boxShadow: '0 20px 45px rgba(0,0,0,0.25)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #E2E8F0',
            paddingBottom: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#0F172A' }}>
              📝 Manual Attendance
            </h3>
            <span style={{ fontSize: 12, color: '#64748B' }}>
              Create or correct employee attendance directly from CRM
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: 8,
              width: 32,
              height: 32,
              cursor: 'pointer',
              fontSize: 16,
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {error && (
            <div className="alert alert-error" style={{ margin: 0 }}>
              ⚠️ {error}
            </div>
          )}

          <div>
            <label style={lbl}>Search Employee (Name or ID)</label>
            <input
              type="text"
              className="form-input"
              placeholder="Search e.g. Rahul Kumar or EMP001..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
            <div>
              <label style={lbl}>Select Employee *</label>
              <select
                className="form-select"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                required
              >
                <option value="">-- Choose Employee --</option>
                {filteredEmployees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} ({emp.employeeId || 'N/A'})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={lbl}>Attendance Date *</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
          </div>

          {checkingDup && (
            <div style={{ fontSize: 12, color: '#64748B' }}>
              Checking existing attendance record for this date...
            </div>
          )}

          {existingRecord && !checkingDup && (
            <div
              style={{
                background: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 12.5,
                color: '#92400E',
              }}
            >
              <strong>Duplicate Check — Existing Record Found:</strong> Status is{' '}
              <strong>{existingRecord.status}</strong>
              {existingRecord.sourceLabel ? ` (${existingRecord.sourceLabel})` : ''}
              {existingRecord.markedByName ? ` • By ${existingRecord.markedByName}` : ''}.{' '}
              {canEditExisting
                ? 'Submitting will update this existing record and preserve audit history.'
                : 'You do not have Edit permission to overwrite it.'}
            </div>
          )}

          <div>
            <label style={lbl}>Attendance Status *</label>
            <select
              className="form-select"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {isTimeApplicable && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={lbl}>Check-in Time</label>
                <input
                  type="time"
                  className="form-input"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                />
              </div>
              <div>
                <label style={lbl}>Check-out Time</label>
                <input
                  type="time"
                  className="form-input"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                />
              </div>
            </div>
          )}

          <div>
            <label style={lbl}>Remarks / Admin Note</label>
            <textarea
              className="form-input"
              rows={2}
              placeholder="e.g., Employee could not access the mobile app."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
              marginTop: 6,
              borderTop: '1px solid #E2E8F0',
              paddingTop: 14,
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || (Boolean(existingRecord) && !canEditExisting)}
            >
              {submitting
                ? 'Saving...'
                : existingRecord
                ? 'Update Existing Attendance'
                : 'Submit Manual Attendance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const lbl = {
  fontSize: 12.5,
  fontWeight: 600,
  color: '#334155',
  display: 'block',
  marginBottom: 4,
};
