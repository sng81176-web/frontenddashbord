import { useState, useEffect } from 'react';
import { getSharedSocket } from '../services/socket';
import AdminLayout from '../layouts/AdminLayout';
import DriveImage from '../components/DriveImage';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../context/AuthContext';
import api, { SOCKET_URL } from '../services/api';

export default function TaskManagementPage({ LayoutComponent = AdminLayout }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal & Form state
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [viewingTaskFiles, setViewingTaskFiles] = useState(null);
  const [openingAttKey, setOpeningAttKey] = useState('');
  const [attViewError, setAttViewError] = useState('');
  const [previewAtt, setPreviewAtt] = useState(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
    assignedTo: '',
    priority: 'Medium',
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    projectId: '',
  });

  const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'doc', 'docx', 'xls', 'xlsx'];
  const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
  const MAX_FILES = 20;

  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    setFileError('');

    if (selectedFiles.length + files.length > MAX_FILES) {
      setFileError(`Maximum ${MAX_FILES} attachments allowed per task.`);
      return;
    }

    const validNewFiles = [];
    for (const file of files) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        setFileError(`Unsupported file type: .${ext}. Allowed: JPG, PNG, WEBP, PDF, DOC/DOCX, XLS/XLSX.`);
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setFileError(`File "${file.name}" exceeds maximum allowed size of 100MB.`);
        return;
      }
      validNewFiles.push(file);
    }

    setSelectedFiles((prev) => [...prev, ...validNewFiles]);
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const fetchData = async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError('');
    try {
      const [tasksRes, usersRes, projectsRes] = await Promise.all([
        api.get('/tasks'),
        api.get('/users').catch(() => api.get('/employees')),
        api.get('/projects'),
      ]);

      setTasks(tasksRes.data.data || []);
      const userList = usersRes.data.data || usersRes.data.users || usersRes.data.employees || [];
      setUsers(userList);
      setProjects(projectsRes.data.data || projectsRes.data.projects || []);
    } catch {
      setError('Failed to fetch tasks or team data.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(true);

    const socket = getSharedSocket();
    const onRefresh = () => fetchData(false);
    socket.on('task:created', onRefresh);
    socket.on('task:updated', onRefresh);
    socket.on('dashboard_updated', onRefresh);

    return () => {
      socket.off('task:created', onRefresh);
      socket.off('task:updated', onRefresh);
      socket.off('dashboard_updated', onRefresh);
    };
  }, []);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.assignedTo) {
      setError('Please provide task title and select an assignee.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('name', form.name.trim());
      formData.append('description', form.description.trim());
      formData.append('assignedTo', form.assignedTo);
      formData.append('priority', form.priority);
      formData.append('dueDate', form.dueDate);
      if (form.projectId) {
        formData.append('projectId', form.projectId);
      }

      selectedFiles.forEach((file) => {
        formData.append('attachments', file);
      });

      await api.post('/tasks', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setSuccess('Task assigned successfully with attachments!');
      setShowModal(false);
      setSelectedFiles([]);
      setFileError('');
      setForm({
        name: '',
        description: '',
        assignedTo: '',
        priority: 'Medium',
        dueDate: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        projectId: '',
      });
      fetchData(false);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to assign task.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateStatus = async (taskId, newStatus) => {
    try {
      await api.patch(`/tasks/${taskId}/progress`, {
        status: newStatus,
        progress: newStatus === 'Completed' ? 100 : newStatus === 'In Progress' ? 50 : 0,
      });
      fetchData(false);
    } catch {
      setError('Failed to update task status.');
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Are you sure you want to delete this task?')) return;
    try {
      await api.delete(`/tasks/${taskId}`);
      fetchData(false);
    } catch {
      setError('Failed to delete task.');
    }
  };

  const getFileUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    const normalized = url.replace(/^\/+/, '').replace(/^uploads\/uploads\//, 'uploads/');
    return `${SOCKET_URL}/${normalized}`;
  };

  const closePreviewModal = () => {
    if (previewAtt?.url && previewAtt.url.startsWith('blob:')) {
      URL.revokeObjectURL(previewAtt.url);
    }
    setPreviewAtt(null);
  };

  const handleOpenAttachment = async (task, att, index, forceDownload = false) => {
    const key = `${task._id}-${att._id || index}`;
    setOpeningAttKey(key);
    setAttViewError('');
    try {
      const fName = att.originalName || att.fileName || att.name || `Attachment-${index + 1}`;
      let res;
      try {
        res = await api.get(
          `/tasks/${task._id}/attachments/${att._id || index}${forceDownload ? '?download=1' : ''}`,
          { responseType: 'blob' }
        );
      } catch (primaryErr) {
        // Fallback to direct Drive proxy if backend deployment hasn't rolled out the new task attachment route yet
        const rawPath = String(att.fileUrl || att.url || '');
        if (primaryErr?.response?.status === 404 && rawPath.includes('/api/files/drive/')) {
          const drivePath = rawPath.replace(/^.*\/api/, '');
          res = await api.get(drivePath, { responseType: 'blob' });
        } else {
          throw primaryErr;
        }
      }
      const contentType = res.headers?.['content-type'] || att.fileType || att.mimeType || 'application/octet-stream';
      const blob = new Blob([res.data], { type: contentType });
      const blobUrl = URL.createObjectURL(blob);
      const isImg = contentType.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(fName);
      const isPdf = contentType === 'application/pdf' || /\.pdf$/i.test(fName);

      if (!forceDownload && isImg) {
        setPreviewAtt({ url: blobUrl, name: fName, type: 'image' });
      } else if (!forceDownload && isPdf) {
        const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
        if (!win) {
          setPreviewAtt({ url: blobUrl, name: fName, type: 'pdf' });
        }
      } else {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      }
    } catch (err) {
      let msg = 'Unable to open attachment.';
      try {
        if (err?.response?.data instanceof Blob) {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed?.message) msg = parsed.message;
        } else if (err?.response?.data?.message) {
          msg = err.response.data.message;
        }
      } catch {
        // fallback message
      }
      if (err?.response?.status === 403) {
        msg = msg || 'You do not have permission to view this attachment.';
      } else if (err?.response?.status === 404) {
        msg = msg || 'Attachment file was not found on server storage.';
      }
      setAttViewError(msg);
    } finally {
      setOpeningAttKey('');
    }
  };

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    const matchesRole = roleFilter === 'All' || (t.assignedToRole || '').toUpperCase() === roleFilter;
    const matchesSearch =
      !searchTerm ||
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.assignedToName && t.assignedToName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (t.taskId && t.taskId.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesStatus && matchesRole && matchesSearch;
  });

  // KPI Calculations
  const totalTasks = tasks.length;
  const assignedToAdmins = tasks.filter(t => (t.assignedToRole || '').toUpperCase() === 'ADMIN').length;
  const assignedToEmployees = tasks.filter(t => (t.assignedToRole || '').toUpperCase() === 'EMPLOYEE').length;
  const completedTasks = tasks.filter(t => t.status === 'Completed').length;

  const getPriorityStyle = (p) => {
    switch (p) {
      case 'Urgent': return { bg: '#f1f5f9', color: '#0f172a', border: '#cbd5e1' };
      case 'High': return { bg: '#f1f5f9', color: '#1e293b', border: '#cbd5e1' };
      case 'Medium': return { bg: '#f8fafc', color: '#334155', border: '#e2e8f0' };
      default: return { bg: '#f8fafc', color: '#475569', border: '#e2e8f0' };
    }
  };

  const getStatusStyle = (s) => {
    switch (s) {
      case 'Completed': return { bg: '#f1f5f9', color: '#0f172a' };
      case 'In Progress': return { bg: '#f8fafc', color: '#334155' };
      case 'Blocked': return { bg: '#f1f5f9', color: '#475569' };
      default: return { bg: '#f1f5f9', color: '#475569' };
    }
  };

  return (
    <LayoutComponent title="Task Assignment & Delegation Console">
      {/* ── Header & Action Banner ──────────────────────────────── */}
      <div style={styles.banner}>
        <div>
          <h2 style={styles.bannerTitle}>Task Delegation System 📋</h2>
          <p style={styles.bannerSub}>
            Assign and track tasks from <strong>Super Admin</strong> to <strong>Admins</strong> & <strong>Employees</strong>.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          ➕ Assign New Task
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* ── KPI Overview Grid ─────────────────────────────────── */}
      <div style={styles.kpiGrid}>
        <div className="card" style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <div style={styles.kpiLabel}>📋 Total Tasks</div>
          <div style={styles.kpiVal}>{totalTasks}</div>
          <div style={styles.kpiSub}>Active delegations</div>
        </div>

        <div className="card" style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <div style={styles.kpiLabel}>👑 Super Admin ➔ Admin Tasks</div>
          <div style={styles.kpiVal}>{assignedToAdmins}</div>
          <div style={styles.kpiSub}>Assigned to Admin Managers</div>
        </div>

        <div className="card" style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <div style={styles.kpiLabel}>👥 Admin ➔ Employee Tasks</div>
          <div style={styles.kpiVal}>{assignedToEmployees}</div>
          <div style={styles.kpiSub}>Assigned to Field / Site Staff</div>
        </div>

        <div className="card" style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <div style={styles.kpiLabel}>✅ Completed Tasks</div>
          <div style={styles.kpiVal}>{completedTasks}</div>
          <div style={styles.kpiSub}>{totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(0) : 0}% completion rate</div>
        </div>
      </div>

      {/* ── Filters & Search ──────────────────────────────────── */}
      <div className="card" style={{ padding: 16, marginBottom: 20, border: '1px solid #e2e8f0', borderRadius: 10 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by task title, assignee, task ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ width: 160 }}>
            <select
              className="form-control"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="All">All Roles</option>
              <option value="ADMIN">Assigned to Admins</option>
              <option value="EMPLOYEE">Assigned to Employees</option>
            </select>
          </div>

          <div style={{ width: 160 }}>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Blocked">Blocked</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <button className="btn btn-secondary" onClick={() => fetchData(true)}>
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* ── Tasks Table ─────────────────────────────────────── */}
      {loading ? (
        <LoadingSpinner />
      ) : filteredTasks.length === 0 ? (
        <div className="card" style={{ padding: 40, textAlign: 'center', color: '#64748b' }}>
          📋 No tasks found matching your filters. Click "Assign New Task" to create one.
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: 10 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: '#f8fafc', textAlign: 'left', color: '#475569', fontWeight: 700, borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: '12px 14px' }}>Task ID</th>
                <th style={{ padding: '12px 14px' }}>Task Name</th>
                <th style={{ padding: '12px 14px' }}>Assigned To</th>
                <th style={{ padding: '12px 14px' }}>Project / Category</th>
                <th style={{ padding: '12px 14px' }}>Priority</th>
                <th style={{ padding: '12px 14px' }}>Due Date</th>
                <th style={{ padding: '12px 14px' }}>Attachments</th>
                <th style={{ padding: '12px 14px' }}>Status</th>
                <th style={{ padding: '12px 14px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((task) => {
                const prioStyle = getPriorityStyle(task.priority);
                const isAssignedAdmin = (task.assignedToRole || '').toUpperCase() === 'ADMIN';
                const attachCount = task.attachments?.length || 0;

                return (
                  <tr key={task._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#334155' }}>{task.taskId}</td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{task.name}</div>
                      {task.description ? (
                        <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>{task.description}</div>
                      ) : null}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: 6,
                          fontSize: 10,
                          fontWeight: 700,
                          background: '#f1f5f9',
                          color: '#334155',
                          border: '1px solid #cbd5e1',
                        }}>
                          {isAssignedAdmin ? '👑 ADMIN' : '👤 STAFF'}
                        </span>
                        <strong style={{ color: '#1e293b' }}>{task.assignedToName || 'Unassigned'}</strong>
                      </div>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#475569' }}>
                      {task.projectName || 'General Operations'}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        background: prioStyle.bg,
                        color: prioStyle.color,
                        border: `1px solid ${prioStyle.border}`,
                      }}>
                        {task.priority}
                      </span>
                    </td>
                    <td style={{ padding: '12px 14px', color: '#64748b', fontSize: 12 }}>{task.dueDate || 'No Due Date'}</td>
                    <td style={{ padding: '12px 14px' }}>
                      {attachCount > 0 ? (
                        <button
                          style={{
                            background: '#FBF4E3',
                            color: '#A77B16',
                            border: '1px solid #bfdbfe',
                            borderRadius: 6,
                            padding: '4px 8px',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                          onClick={() => setViewingTaskFiles(task)}
                        >
                          📎 {attachCount} {attachCount === 1 ? 'file' : 'files'}
                        </button>
                      ) : (
                        <span style={{ fontSize: 11, color: '#94a3b8' }}>None</span>
                      )}
                    </td>
                    <td style={{ padding: '12px 14px' }}>
                      <select
                        style={{
                          padding: '4px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 700,
                          background: '#f8fafc',
                          color: '#0f172a',
                          border: '1px solid #cbd5e1',
                          cursor: 'pointer',
                        }}
                        value={task.status}
                        onChange={(e) => handleUpdateStatus(task._id, e.target.value)}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Blocked">Blocked</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                    <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                      <button
                        className="btn btn-sm btn-danger"
                        style={{ padding: '4px 8px', fontSize: 11 }}
                        onClick={() => handleDeleteTask(task._id)}
                      >
                        🗑️ Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ── MODAL: ASSIGN NEW TASK ────────────────────────────── */}
      {showModal && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#1e293b' }}>Assign New Task</h3>
              <button
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b', padding: 0 }}
                onClick={() => {
                  setShowModal(false);
                  setSelectedFiles([]);
                  setFileError('');
                }}
              >
                ✖
              </button>
            </div>

            <form onSubmit={handleCreateTask}>
              <div style={styles.modalBody}>
                <div style={{ marginBottom: 16 }}>
                  <label style={styles.label}>Assign To (Super Admin ➔ Admin or Employee) *</label>
                  <select
                    className="form-control"
                    required
                    style={{ ...styles.input, appearance: 'auto' }}
                    value={form.assignedTo}
                    onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                  >
                    <option value="">-- Select Admin or Employee --</option>
                    {users.map((u) => {
                      const role = u.role || 'EMPLOYEE';
                      return (
                        <option key={u._id} value={u._id}>
                          {u.name || u.fullName} ({role}) - {u.email || u.phone || ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={styles.label}>Task Title / Subject *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    style={styles.input}
                    placeholder="e.g. Prepare Quotation"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={styles.label}>Task Description & Notes</label>
                  <textarea
                    className="form-control"
                    rows={4}
                    style={styles.input}
                    placeholder="Detailed instructions for the assigned admin or employee..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                  <div>
                    <label style={styles.label}>Priority Level</label>
                    <select
                      className="form-control"
                      style={{ ...styles.input, appearance: 'auto' }}
                      value={form.priority}
                      onChange={(e) => setForm({ ...form, priority: e.target.value })}
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Urgent">🚨 Urgent</option>
                    </select>
                  </div>

                  <div>
                    <label style={styles.label}>Due Date</label>
                    <input
                      type="date"
                      className="form-control"
                      style={styles.input}
                      value={form.dueDate}
                      onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <label style={styles.label}>Link to Project (Optional)</label>
                  <select
                    className="form-control"
                    style={{ ...styles.input, appearance: 'auto' }}
                    value={form.projectId}
                    onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                  >
                    <option value="">General Task (No specific project)</option>
                    {projects.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.client || 'Client'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* ── File Attachments Upload Section ────────────────── */}
                <div style={{ marginBottom: 16, background: '#ffffff', padding: 16, borderRadius: 8, border: '1px dashed #cbd5e1' }}>
                  <label style={{ fontSize: 13, fontWeight: 700, color: '#475569', marginBottom: 4, display: 'block' }}>
                    Attachments / Reference Files (Optional)
                  </label>
                  <p style={{ fontSize: 12, color: '#64748b', margin: '0 0 12px 0' }}>
                    Upload JPG, PNG, WEBP, PDF, DOC/DOCX, XLS/XLSX (Max 10MB per file)
                  </p>

                  <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx"
                    onChange={handleFileSelect}
                    style={{ fontSize: 13, color: '#475569' }}
                  />

                  {fileError ? (
                    <div style={{ color: '#ef4444', fontSize: 12, marginTop: 8, fontWeight: 700 }}>
                      ⚠️ {fileError}
                    </div>
                  ) : null}

                  {selectedFiles.length > 0 && (
                    <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {selectedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: '#f8fafc',
                            padding: '8px 12px',
                            borderRadius: 6,
                            border: '1px solid #e2e8f0',
                            fontSize: 13,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, overflow: 'hidden' }}>
                            <span>📎</span>
                            <span style={{ fontWeight: 600, color: '#1e293b', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: 280 }}>
                              {file.name}
                            </span>
                            <span style={{ color: '#64748b', fontSize: 12 }}>({formatFileSize(file.size)})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveFile(idx)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ef4444',
                              fontWeight: 'bold',
                              cursor: 'pointer',
                              padding: '2px 6px',
                              fontSize: 14,
                            }}
                          >
                            ✖
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    background: '#ffffff',
                    color: '#475569',
                    border: '1px solid #cbd5e1',
                    cursor: 'pointer'
                  }}
                  onClick={() => {
                    setShowModal(false);
                    setSelectedFiles([]);
                    setFileError('');
                  }}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '8px 16px',
                    borderRadius: 8,
                    fontSize: 14,
                    fontWeight: 600,
                    background: '#B91C1C',
                    color: '#ffffff',
                    border: 'none',
                    cursor: 'pointer'
                  }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Uploading & Assigning...' : 'Assign Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: VIEW TASK ATTACHMENTS ─────────────────────── */}
      {viewingTaskFiles && (
        <div style={styles.modalBackdrop}>
          <div style={styles.modalCard}>
            <div style={styles.modalHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                  Attachments: {viewingTaskFiles.name}
                </h3>
                <span style={{ fontSize: 12, color: '#64748b' }}>Task ID: {viewingTaskFiles.taskId}</span>
              </div>
              <button
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
                onClick={() => {
                  setViewingTaskFiles(null);
                  setAttViewError('');
                }}
              >
                ✖
              </button>
            </div>

            <div style={styles.modalBody}>
              {attViewError && (
                <div style={{
                  marginBottom: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: 12.5,
                  fontWeight: 600,
                  wordBreak: 'break-word',
                  overflowWrap: 'anywhere',
                }}>
                  ⚠️ {attViewError}
                </div>
              )}
              {(!viewingTaskFiles.attachments || viewingTaskFiles.attachments.length === 0) ? (
                <div style={{ textAlign: 'center', padding: 20, color: '#64748b' }}>
                  No files attached to this task.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {viewingTaskFiles.attachments.map((att, index) => {
                    const fUrl = getFileUrl(att.fileUrl || att.url);
                    const fName = att.fileName || att.name || `Attachment-${index + 1}`;
                    const isImg = (att.fileType || '').startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(fName);
                    const isPdf = (att.fileType || '') === 'application/pdf' || /\.pdf$/i.test(fName);
                    const attKey = `${viewingTaskFiles._id}-${att._id || index}`;
                    const isOpening = openingAttKey === attKey;

                    return (
                      <div
                        key={index}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: 10,
                          borderRadius: 8,
                          border: '1px solid #e2e8f0',
                          background: '#f8fafc',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                          {isImg ? (
                            <DriveImage
                              src={att.fileUrl || att.url || fUrl}
                              alt={fName}
                              style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 6, border: '1px solid #cbd5e1', flexShrink: 0 }}
                            />
                          ) : (
                            <div style={{
                              width: 44,
                              height: 44,
                              borderRadius: 6,
                              background: '#e2e8f0',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 18,
                              flexShrink: 0,
                            }}>
                              {isPdf ? '📕' : '📄'}
                            </div>
                          )}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fName}</div>
                            <div style={{ fontSize: 11, color: '#64748b' }}>
                              {att.fileSize ? formatFileSize(att.fileSize) : 'Document'} • Uploaded by {att.uploadedByName || 'Admin'}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                          <button
                            type="button"
                            disabled={isOpening}
                            onClick={() => handleOpenAttachment(viewingTaskFiles, att, index, false)}
                            className="btn btn-sm btn-primary"
                            style={{ fontSize: 11, padding: '5px 10px' }}
                          >
                            {isOpening ? 'Opening...' : isImg || isPdf ? '🔗 Open / View' : '⬇️ Download'}
                          </button>
                          {(isImg || isPdf) && (
                            <button
                              type="button"
                              disabled={isOpening}
                              onClick={() => handleOpenAttachment(viewingTaskFiles, att, index, true)}
                              className="btn btn-sm btn-secondary"
                              style={{ fontSize: 11, padding: '5px 8px' }}
                              title="Download file"
                            >
                              ⬇️
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={styles.modalFooter}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setViewingTaskFiles(null);
                  setAttViewError('');
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: PREVIEW IMAGE / PDF ATTACHMENT ─────────────── */}
      {previewAtt && (
        <div
          style={{ ...styles.modalBackdrop, zIndex: 10000 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreviewModal();
          }}
        >
          <div style={{ ...styles.modalCard, maxWidth: 820, width: '94%', padding: 18 }}>
            <div style={styles.modalHeader}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {previewAtt.name}
              </h3>
              <button type="button" onClick={closePreviewModal} style={styles.closeBtn || { background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#64748b' }}>✕</button>
            </div>
            <div style={{ padding: '14px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', maxHeight: '72vh', overflow: 'auto', background: '#f8fafc', borderRadius: 8, marginTop: 10 }}>
              {previewAtt.type === 'image' ? (
                <img src={previewAtt.url} alt={previewAtt.name} style={{ maxWidth: '100%', maxHeight: '68vh', objectFit: 'contain', borderRadius: 6 }} />
              ) : (
                <iframe src={previewAtt.url} title={previewAtt.name} style={{ width: '100%', height: '68vh', border: 'none', borderRadius: 6 }} />
              )}
            </div>
            <div style={{ ...styles.modalFooter, marginTop: 12 }}>
              <a
                href={previewAtt.url}
                download={previewAtt.name}
                className="btn btn-primary"
                style={{ fontSize: 12, padding: '6px 14px', textDecoration: 'none' }}
              >
                ⬇️ Download
              </a>
              <button type="button" className="btn btn-secondary" onClick={closePreviewModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </LayoutComponent>
  );
}

const styles = {
  banner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    padding: '18px 22px',
    background: '#ffffff',
    borderRadius: 12,
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
    flexWrap: 'wrap',
    gap: 12,
  },
  bannerTitle: { fontSize: 20, fontWeight: 800, color: '#0f172a', margin: 0 },
  bannerSub: { fontSize: 13, color: '#64748b', margin: '4px 0 0 0' },

  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: 12,
    marginBottom: 20,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
  },
  kpiVal: {
    fontSize: 22,
    fontWeight: 800,
    color: '#0f172a',
    marginTop: 4,
    marginBottom: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748b',
  },

  label: {
    fontSize: 12,
    fontWeight: 700,
    color: '#475569',
    marginBottom: 4,
    display: 'block',
  },

  modalBackdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 20,
  },
  modalCard: {
    background: '#ffffff',
    borderRadius: 16,
    width: '100%',
    maxWidth: 540,
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
    overflow: 'hidden',
  },
  modalHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBody: {
    padding: 20,
    maxHeight: '70vh',
    overflowY: 'auto',
  },
  modalFooter: {
    padding: '14px 20px',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 10,
    background: '#ffffff',
  },
};
