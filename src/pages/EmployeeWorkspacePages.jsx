import { useEffect, useState } from 'react';
import StaffLayout from '../layouts/StaffLayout';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

function formatInr(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
}

export function EmployeeAttendancePage() {
  const [today, setToday] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        const [todayRes, histRes] = await Promise.allSettled([
          api.get('/attendance/today'),
          api.get('/attendance/history'),
        ]);
        if (todayRes.status === 'fulfilled') {
          setToday(todayRes.value.data?.attendance || todayRes.value.data?.data || todayRes.value.data);
        }
        if (histRes.status === 'fulfilled') {
          const list = histRes.value.data?.records || histRes.value.data?.data || histRes.value.data || [];
          setHistory(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        setError(err?.response?.data?.message || 'Could not load attendance records.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <StaffLayout title="My Attendance & Logs">
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ margin: '0 0 8px' }}>Today's Status</h3>
            <p style={{ margin: 0, color: '#475569' }}>
              Status: <strong>{today?.status || (today?.checkInTime ? 'PRESENT' : 'Not Checked In')}</strong>
              {today?.checkInTime ? ` • Check-in: ${new Date(today.checkInTime).toLocaleTimeString('en-IN')}` : ''}
              {today?.checkOutTime ? ` • Check-out: ${new Date(today.checkOutTime).toLocaleTimeString('en-IN')}` : ''}
            </p>
          </div>

          <div className="card" style={{ padding: 20 }}>
            <h3 style={{ margin: '0 0 12px' }}>Attendance History</h3>
            {history.length === 0 ? (
              <p style={{ color: '#64748B' }}>No attendance records found.</p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Check In</th>
                      <th>Check Out</th>
                      <th>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.slice(0, 31).map((rec) => (
                      <tr key={rec._id || rec.date}>
                        <td>{rec.date || (rec.checkInTime ? new Date(rec.checkInTime).toLocaleDateString('en-IN') : '-')}</td>
                        <td>{rec.status || '-'}</td>
                        <td>{rec.checkInTime ? new Date(rec.checkInTime).toLocaleTimeString('en-IN') : '-'}</td>
                        <td>{rec.checkOutTime ? new Date(rec.checkOutTime).toLocaleTimeString('en-IN') : '-'}</td>
                        <td>{rec.totalHours ?? 0}h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </StaffLayout>
  );
}

export function EmployeeTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadTasks = async () => {
    try {
      setLoading(true);
      const res = await api.get('/tasks/my-tasks');
      const list = res.data?.tasks || res.data?.data || res.data || [];
      setTasks(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load your assigned tasks.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const markCompleted = async (task) => {
    try {
      await api.patch(`/tasks/${task._id}/progress`, { progress: 100, status: 'Completed' });
      loadTasks();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update task progress.');
    }
  };

  return (
    <StaffLayout title="My Assigned Tasks">
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card" style={{ padding: 20 }}>
          {error && <div className="alert alert-error" style={{ marginBottom: 12 }}>{error}</div>}
          {tasks.length === 0 ? (
            <p style={{ color: '#64748B' }}>No tasks currently assigned to you.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {tasks.map((t) => (
                <div
                  key={t._id}
                  style={{
                    padding: 14,
                    border: '1px solid #E2E8F0',
                    borderRadius: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#0F172A' }}>{t.name || t.title}</div>
                    <div style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
                      Status: <strong>{t.status}</strong> • Progress: {t.progress ?? 0}%
                      {t.dueDate ? ` • Due: ${new Date(t.dueDate).toLocaleDateString('en-IN')}` : ''}
                    </div>
                  </div>
                  {t.status !== 'Completed' && (
                    <button className="btn btn-primary" onClick={() => markCompleted(t)}>
                      Mark Complete
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </StaffLayout>
  );
}

export function EmployeeSalaryPage() {
  const { user } = useAuth();
  const [payroll, setPayroll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/payroll/calculate?month=${month}`);
        const list = res.data?.data || res.data?.payroll || [];
        setPayroll(Array.isArray(list) ? list[0] || null : list);
      } catch {
        setPayroll(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [month]);

  return (
    <StaffLayout title="My Salary & Payslips">
      <div className="card" style={{ padding: 20, marginBottom: 16 }}>
        <label style={{ fontSize: 13, fontWeight: 600, marginRight: 10 }}>Month:</label>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="form-input"
          style={{ width: 'auto', display: 'inline-block' }}
        />
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card" style={{ padding: 20 }}>
          <h3 style={{ margin: '0 0 12px' }}>{user?.name} — Salary Breakdown ({month})</h3>
          {payroll ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div><small>Base Salary</small><div style={{ fontSize: 18, fontWeight: 700 }}>{formatInr(payroll.basicSalary || user?.salary)}</div></div>
              <div><small>Overtime</small><div style={{ fontSize: 18, fontWeight: 700 }}>{formatInr(payroll.overtimePayment)}</div></div>
              <div><small>Deductions</small><div style={{ fontSize: 18, fontWeight: 700 }}>{formatInr(payroll.totalDeductions)}</div></div>
              <div><small>Net Payable</small><div style={{ fontSize: 18, fontWeight: 800, color: '#A77B16' }}>{formatInr(payroll.netSalary)}</div></div>
            </div>
          ) : (
            <p style={{ color: '#64748B' }}>
              Base Configured Salary: <strong>{formatInr(user?.salary)}</strong>. Detailed monthly payroll sheet has not been generated yet.
            </p>
          )}
        </div>
      )}
    </StaffLayout>
  );
}

export function EmployeeProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/projects');
        const list = res.data?.projects || res.data?.data || res.data || [];
        setProjects(Array.isArray(list) ? list : []);
      } catch {
        setProjects([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <StaffLayout title="My Projects">
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card" style={{ padding: 20 }}>
          {projects.length === 0 ? (
            <p style={{ color: '#64748B' }}>No projects assigned to you.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              {projects.map((p) => (
                <div key={p._id} style={{ padding: 14, border: '1px solid #E2E8F0', borderRadius: 10 }}>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{p.name || p.projectName}</div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>
                    Status: {p.status || 'Active'} • Progress: {p.progress ?? 0}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </StaffLayout>
  );
}

export function EmployeeCRMPage() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/crm/leads');
        const list = res.data?.leads || res.data?.data || res.data || [];
        setLeads(Array.isArray(list) ? list : []);
      } catch {
        setLeads([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <StaffLayout title="Assigned CRM Leads">
      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card" style={{ padding: 20 }}>
          {leads.length === 0 ? (
            <p style={{ color: '#64748B' }}>No CRM leads available.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Follow-up</th>
                  </tr>
                </thead>
                <tbody>
                  {leads.map((l) => (
                    <tr key={l._id}>
                      <td>{l.name || l.clientName || '-'}</td>
                      <td>{l.phone || '-'}</td>
                      <td>{l.status || '-'}</td>
                      <td>{l.followUpDate ? new Date(l.followUpDate).toLocaleDateString('en-IN') : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </StaffLayout>
  );
}
