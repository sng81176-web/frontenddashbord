import api from './api';

export const getTransactions = async (params = {}) => {
  const response = await api.get('/transactions', { params });
  return response.data;
};

export const getTransactionSummary = async (params = {}) => {
  const response = await api.get('/transactions/summary', { params });
  return response.data;
};

export const getTransactionById = async (id) => {
  const response = await api.get(`/transactions/${id}`);
  return response.data;
};

export const getTransactionTimeline = async (id) => {
  const response = await api.get(`/transactions/${id}/timeline`);
  return response.data;
};

export const createTransaction = async (data) => {
  const response = await api.post('/transactions', data);
  return response.data;
};

export const updateTransaction = async (id, data) => {
  const response = await api.patch(`/transactions/${id}`, data);
  return response.data;
};

export const refundTransaction = async (id, reason = '') => {
  const response = await api.post(`/transactions/${id}/refund`, { reason });
  return response.data;
};

export const exportTransactions = async (params = {}) => {
  const isBlob = params.format !== 'json';
  const response = await api.get('/transactions/export', {
    params: { format: 'csv', ...params },
    responseType: isBlob ? 'blob' : 'json',
  });
  return response.data;
};

export const deleteTransaction = async (id) => {
  const response = await api.delete(`/transactions/${id}`);
  return response.data;
};

export const createEmployeeAdvance = async (data) => {
  const response = await api.post('/transactions/employee-advance', data);
  return response.data;
};

export const getEmployeeAdvanceSummary = async (employeeId) => {
  const response = await api.get(`/transactions/employee-advance-summary/${employeeId}`);
  return response.data;
};

export const getEmployeeWiseSummary = async (params = {}) => {
  const response = await api.get('/transactions/employee-summary', { params });
  return response.data;
};

export const getEmployeePaymentDetails = async (employeeId, params = {}) => {
  const response = await api.get(`/transactions/employee-summary/${employeeId}`, { params });
  return response.data;
};

export const getClientWiseSummary = async (params = {}) => {
  const response = await api.get('/transactions/client-summary', { params });
  return response.data;
};

export const getClientPaymentDetails = async (clientKey, params = {}) => {
  const response = await api.get(`/transactions/client-summary/${encodeURIComponent(clientKey)}`, { params });
  return response.data;
};

export const updateAdvanceRecoverySettings = async (id, data) => {
  const response = await api.patch(`/transactions/${id}/recovery-settings`, data);
  return response.data;
};

export const getEmployeesForAdvance = async () => {
  const response = await api.get('/employees');
  return response.data;
};
