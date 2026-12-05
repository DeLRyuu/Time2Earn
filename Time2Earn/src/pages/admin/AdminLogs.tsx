import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, type BadgeProps } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../hooks/useToast';
import {
  fetchAdminLogs,
  getLogMeta,
  formatLogDate,
  formatLogAmount,
  type LogEntry,
} from '../../services/logService';

const CATEGORIES = ['All', 'Session', 'Rewards', 'Balance', 'Debt', 'Security', 'Config'] as const;

export const AdminLogs: React.FC = () => {
  const { showToast } = useToast();

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);

  // Filters
  const [page, setPage] = useState<number>(1);
  const pageSize = 20;
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Selected Log for inspection modal
  const [inspectedLog, setInspectedLog] = useState<LogEntry | null>(null);

  const refreshLogs = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchAdminLogs({
        page,
        pageSize,
        action: actionFilter,
        category: categoryFilter === 'All' ? undefined : categoryFilter,
        userQuery: searchQuery,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });

      setLogs(result.logs);
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to retrieve logs';
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, actionFilter, categoryFilter, searchQuery, startDate, endDate, showToast]);

  useEffect(() => {
    let isMounted = true;
    const executeFetch = async () => {
      try {
        const result = await fetchAdminLogs({
          page,
          pageSize,
          action: actionFilter,
          category: categoryFilter === 'All' ? undefined : categoryFilter,
          userQuery: searchQuery,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        });

        if (isMounted) {
          setLogs(result.logs);
          setTotalCount(result.totalCount);
          setTotalPages(result.totalPages);
          setLoading(false);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : 'Failed to retrieve logs';
          showToast(msg, 'error');
          setLoading(false);
        }
      }
    };

    executeFetch();

    return () => {
      isMounted = false;
    };
  }, [page, pageSize, actionFilter, categoryFilter, searchQuery, startDate, endDate, showToast]);

  const handleResetFilters = () => {
    setActionFilter('all');
    setCategoryFilter('All');
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
    setPage(1);
    showToast('Filters cleared', 'info');
  };

  const handleExportCsv = () => {
    if (logs.length === 0) {
      showToast('No logs available to export', 'warning');
      return;
    }

    const headers = ['ID', 'Action', 'Created At', 'User ID', 'Admin ID', 'Amount', 'Details'];
    const rows = logs.map((l) => [
      `"${l.id}"`,
      `"${l.action}"`,
      `"${l.createdAt}"`,
      `"${l.userId || ''}"`,
      `"${l.adminId || ''}"`,
      `"${l.amount !== undefined ? l.amount : 0}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `time2earn_audit_logs_page_${page}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Exported ${logs.length} log records to CSV`, 'success');
  };

  const mapVariantToBadge = (variant: string): BadgeProps['variant'] => {
    switch (variant) {
      case 'success':
        return 'success';
      case 'danger':
        return 'danger';
      case 'warning':
        return 'warning';
      case 'gold':
        return 'gold';
      case 'info':
        return 'secondary';
      case 'primary':
        return 'primary';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="admin-view">
      {/* 1. Header & Quick Controls */}
      <div className="admin-head">
        <div>
          <h1>Audit logs</h1>
          <p className="m">Sessions, redemptions, balance changes, and staff actions.</p>
        </div>

        <div className="admin-actions">
          <Button variant="ghost" size="sm" onClick={handleExportCsv} disabled={loading || logs.length === 0}>
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => refreshLogs()} disabled={loading}>
            Refresh
          </Button>
        </div>
      </div>

      {/* 2. Simple Filter Bar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="admin-tabs">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`admin-tab ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => {
                setCategoryFilter(cat);
                setPage(1);
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flex: '1 1 240px', maxWidth: '340px' }}>
          <input
            type="text"
            className="admin-input"
            placeholder="Search user or details..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
          />
          {(categoryFilter !== 'All' || searchQuery) && (
            <Button variant="ghost" size="sm" onClick={handleResetFilters}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* 3. Logs List */}
      <Card variant="default">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Skeleton height="56px" />
            <Skeleton height="56px" />
            <Skeleton height="56px" />
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<span>📜</span>}
            title="No logs found"
            description="No events match your filter."
            actionText="Clear filters"
            onAction={handleResetFilters}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {logs.map((log) => {
              const meta = getLogMeta(log.action);
              const amountInfo = formatLogAmount(log);

              return (
                <div
                  key={log.id}
                  className="admin-row"
                  onClick={() => setInspectedLog(log)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="admin-row-left">
                    <div className="admin-row-icon">
                      <span>{meta.icon}</span>
                    </div>
                    <div>
                      <div className="admin-row-title">
                        <Badge variant={mapVariantToBadge(meta.variant)} size="sm">
                          {meta.label}
                        </Badge>
                        <span>{log.details || meta.description}</span>
                      </div>
                      <div className="admin-row-sub">
                        {formatLogDate(log.createdAt)}
                        {log.unitId ? ` • ${log.unitId}` : ''}
                      </div>
                    </div>
                  </div>

                  {amountInfo && (
                    <div
                      className="admin-amount"
                      style={{
                        color:
                          amountInfo.positive === true
                            ? 'var(--g)'
                            : amountInfo.positive === false
                            ? 'var(--r)'
                            : 'var(--ink)',
                      }}
                    >
                      {amountInfo.text}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* 6. Pagination Controls */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            padding: '1rem 0',
          }}
        >
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Showing page {page} of {totalPages} ({totalCount} total events)
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Previous
            </Button>

            <span
              style={{
                padding: '0.25rem 0.75rem',
                fontSize: '0.85rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {page} / {totalPages}
            </span>

            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next →
            </Button>
          </div>
        </div>
      )}

      {/* 7. Modal for inspecting raw payload & metadata */}
      <Modal
        isOpen={!!inspectedLog}
        onClose={() => setInspectedLog(null)}
        title="Audit Log Record Details"
      >
        {inspectedLog && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1.25rem' }}>{getLogMeta(inspectedLog.action).icon}</span>
              <span style={{ fontWeight: 800, fontSize: '1rem' }}>
                {getLogMeta(inspectedLog.action).label}
              </span>
              <Badge variant={mapVariantToBadge(getLogMeta(inspectedLog.action).variant)} size="sm">
                {inspectedLog.action}
              </Badge>
            </div>

            <div
              style={{
                background: 'var(--surface-sunken)',
                padding: '0.75rem',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                fontSize: '0.825rem',
                lineHeight: 1.5,
              }}
            >
              <div><strong>Recorded At:</strong> {formatLogDate(inspectedLog.createdAt)}</div>
              <div><strong>Document ID:</strong> {inspectedLog.id}</div>
              <div><strong>Target User ID:</strong> {inspectedLog.userId || 'N/A (System)'}</div>
              <div><strong>Staff Admin ID:</strong> {inspectedLog.adminId || 'N/A (User Initiated)'}</div>
              <div><strong>Amount / Balance Delta:</strong> {inspectedLog.amount ?? 0}</div>
              <div><strong>Details Summary:</strong> {inspectedLog.details || 'N/A'}</div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.25rem' }}>
                RAW JSON PAYLOAD
              </div>
              <pre
                style={{
                  background: '#090d16',
                  color: '#38bdf8',
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.75rem',
                  overflowX: 'auto',
                  border: '1px solid var(--border)',
                }}
              >
                {JSON.stringify(inspectedLog, null, 2)}
              </pre>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <Button variant="ghost" size="sm" onClick={() => setInspectedLog(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
