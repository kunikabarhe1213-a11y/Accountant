async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  // Auth
  me: () => request('/api/auth/me'),
  login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password } }),
  demoLogin: () => request('/api/auth/demo', { method: 'POST' }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // Dashboard
  getDashboard: () => request('/api/dashboard'),

  // Transactions
  getTransactions: ({ search = '', type = 'ALL', includeDeleted = false } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (type && type !== 'ALL') params.set('type', type);
    if (includeDeleted) params.set('includeDeleted', 'true');
    const qs = params.toString();
    return request(`/api/transactions${qs ? `?${qs}` : ''}`);
  },
  createTransaction: (payload) => request('/api/transactions', { method: 'POST', body: payload }),
  updateTransaction: (id, payload) =>
    request(`/api/transactions/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  deleteTransaction: (id, reason) =>
    request(`/api/transactions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: { reason },
    }),
  restoreTransaction: (id) =>
    request(`/api/transactions/${encodeURIComponent(id)}/restore`, { method: 'POST' }),

  // Bank Statement
  getStatement: ({ from, to, type = 'ALL' }) => {
    const params = new URLSearchParams({ from, to, type });
    return request(`/api/statement?${params.toString()}`);
  },
  getStatementExportUrl: (format, { from, to, type = 'ALL' }) => {
    const params = new URLSearchParams({ from, to, type });
    return `/api/statement/export/${format}?${params.toString()}`;
  },

  // Audit Log
  getAuditLogs: (limit = 50) => request(`/api/audit?limit=${limit}`),
};
