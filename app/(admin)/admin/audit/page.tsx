'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, History, Download, ShieldCheck, AlertTriangle, UserCog, DollarSign } from 'lucide-react';

interface AuditLog {
  id: number;
  user_id: string;
  action: string;
  entity_table: string;
  entity_id: number;
  previous_value: Record<string, unknown> | null;
  new_value: Record<string, unknown>;
  ip_address: string;
  created_at: string;
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/audit-logs?limit=50');
      const json = await res.json();
      if (json.data && json.data.logs) {
        setLogs(Array.isArray(json.data.logs) ? json.data.logs : []);
      }
    } catch (e) {
      console.error('Failed to fetch audit logs:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const filteredLogs = Array.isArray(logs) ? logs.filter((log) => {
    const matchesSearch = !search ||
      log.action.toLowerCase().includes(search.toLowerCase()) ||
      log.entity_table.toLowerCase().includes(search.toLowerCase()) ||
      log.ip_address?.includes(search);
    const matchesAction = actionFilter === 'all' || log.action.includes(actionFilter);
    return matchesSearch && matchesAction;
  }) : [];

  const getActionIcon = (action: string) => {
    if (action.includes('APPROVED')) return <ShieldCheck className="w-4 h-4 text-[#dcfce7]" />;
    if (action.includes('REJECTED')) return <AlertTriangle className="w-4 h-4 text-[#fee2e2]" />;
    if (action.includes('CREDIT') || action.includes('DEBIT')) return <DollarSign className="w-4 h-4 text-[#fef3c7]" />;
    return <UserCog className="w-4 h-4 text-[#94a3b8]" />;
  };

  const getActionChip = (action: string) => {
    if (action.includes('APPROVED')) return { class: 'admin-chip-success', label: action };
    if (action.includes('REJECTED')) return { class: 'admin-chip-danger', label: action };
    if (action.includes('DELETE')) return { class: 'admin-chip-danger', label: action };
    if (action.includes('CREDIT')) return { class: 'admin-chip-warning', label: action };
    return { class: 'admin-chip-info', label: action };
  };

  const formatTimestamp = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const hours = diff / (1000 * 60 * 60);

    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    if (hours < 24) return `Today, ${time}`;
    if (hours < 48) return `Yesterday, ${time}`;
    return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
  };

  return (
    <>
      {/* Audit Trail Table */}
      <div className="glass-panel admin-queue-card" style={{ flex: 1 }}>
        <div className="admin-section-title">
          <h2>System Audit Trail</h2>
          <span className="text-xs text-[#94a3b8] whitespace-nowrap">
            {filteredLogs.length} log entries
          </span>
        </div>

        {/* Toolbar */}
        <div className="admin-toolbar">
          <div className="admin-toolbar-left">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
              <input
                type="text"
                placeholder="Search by action, table, or IP..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="admin-search-box pl-10"
                id="audit-search"
              />
            </div>
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="admin-select"
              id="audit-action-filter"
            >
              <option value="all">Action: All</option>
              <option value="APPROVED">Approvals</option>
              <option value="REJECTED">Rejections</option>
              <option value="CREDIT">Credits</option>
              <option value="DELETE">Deletions</option>
              <option value="USER">User Actions</option>
            </select>
          </div>
          <div className="admin-toolbar-right">
            <button className="admin-btn admin-btn-secondary">
              <Download className="w-4 h-4" />
              <span>Export Logs</span>
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="admin-loading">
            <div className="admin-spinner" />
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="admin-empty">
            <History className="w-12 h-12 text-[#94a3b8]/40" />
            <p className="text-sm">No audit logs found.</p>
          </div>
        ) : (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Details</th>
                  <th>IP Address</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const actionInfo = getActionChip(log.action);
                  return (
                    <tr key={log.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {getActionIcon(log.action)}
                          <span className={`admin-chip ${actionInfo.class}`} style={{ fontSize: '11px' }}>
                            {actionInfo.label}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="admin-cell-meta">
                          <div className="admin-cell-name" style={{ fontSize: '13px' }}>
                            {log.entity_table}
                          </div>
                          <div className="admin-cell-sub">ID: {log.entity_id}</div>
                        </div>
                      </td>
                      <td>
                        <div className="admin-text-muted" style={{ fontSize: '12px', maxWidth: '300px' }}>
                          {log.new_value ? (
                            <span className="truncate block">
                              {JSON.stringify(log.new_value).slice(0, 80)}
                              {JSON.stringify(log.new_value).length > 80 ? '...' : ''}
                            </span>
                          ) : '—'}
                        </div>
                      </td>
                      <td className="admin-text-muted admin-mono" style={{ fontSize: '12px' }}>
                        {log.ip_address || '—'}
                      </td>
                      <td className="admin-text-muted admin-mono" style={{ fontSize: '13px' }}>
                        {formatTimestamp(log.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
