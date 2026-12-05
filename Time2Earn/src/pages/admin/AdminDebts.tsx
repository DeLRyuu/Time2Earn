import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { ArcadeIcon } from '../../components/ui/ArcadeIcon';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  fetchAllDebtsAdmin,
  fetchPendingDebtPaymentsAdmin,
  fetchDebtHistoryAdmin,
  approveDebtPaymentRequest,
  rejectDebtPaymentRequest,
  addDebtAdmin,
  deductDebtAdmin,
} from '../../services/debtService';
import { fetchAdminPlayers } from '../../services/adminService';
import type { DebtRecord, DebtPaymentRequest, DebtHistoryRecord } from '../../types/debt';
import type { PlayerOverviewRecord } from '../../services/adminService';

export const AdminDebts: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [pendingRequests, setPendingRequests] = useState<DebtPaymentRequest[]>([]);
  const [history, setHistory] = useState<DebtHistoryRecord[]>([]);
  const [players, setPlayers] = useState<PlayerOverviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Add Debt Modal
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [addAmount, setAddAmount] = useState<number>(10);
  const [addNote, setAddNote] = useState('');

  // Deduct / Cash Payment Modal
  const [deductTarget, setDeductTarget] = useState<DebtRecord | null>(null);
  const [deductAmount, setDeductAmount] = useState<number>(5);
  const [deductNote, setDeductNote] = useState('Cash payment at counter');

  // Reject Modal
  const [requestToReject, setRequestToReject] = useState<DebtPaymentRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [debtsRes, requestsRes, historyRes, playersRes] = await Promise.allSettled([
        fetchAllDebtsAdmin(),
        fetchPendingDebtPaymentsAdmin(),
        fetchDebtHistoryAdmin(),
        fetchAdminPlayers(),
      ]);

      if (debtsRes.status === 'fulfilled') setDebts(debtsRes.value);
      else showToast(debtsRes.reason?.message || 'Failed to load debt ledger.', 'error');

      if (requestsRes.status === 'fulfilled') setPendingRequests(requestsRes.value);
      if (historyRes.status === 'fulfilled') setHistory(historyRes.value);
      if (playersRes.status === 'fulfilled') setPlayers(playersRes.value);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let isMounted = true;
    const fetchInitial = async () => {
      try {
        const [debtsRes, requestsRes, historyRes, playersRes] = await Promise.allSettled([
          fetchAllDebtsAdmin(),
          fetchPendingDebtPaymentsAdmin(),
          fetchDebtHistoryAdmin(),
          fetchAdminPlayers(),
        ]);
        if (!isMounted) return;
        if (debtsRes.status === 'fulfilled') setDebts(debtsRes.value);
        else showToast(debtsRes.reason?.message || 'Failed to load debt ledger.', 'error');

        if (requestsRes.status === 'fulfilled') setPendingRequests(requestsRes.value);
        if (historyRes.status === 'fulfilled') setHistory(historyRes.value);
        if (playersRes.status === 'fulfilled') setPlayers(playersRes.value);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchInitial();
    return () => {
      isMounted = false;
    };
  }, [showToast]);

  // 1. Approve Payment Request
  const handleApprovePayment = async (req: DebtPaymentRequest) => {
    if (!currentAdmin) return;
    setProcessingId(req.id);
    try {
      const res = await approveDebtPaymentRequest(req.id, currentAdmin);
      showToast(
        `Approved payment for ${req.username}! ₱${res.phpEquivalent.toFixed(2)} debt cleared (${res.creditsDeducted} Tokens deducted). Remaining debt: ₱${res.remainingDebt.toFixed(2)}.`,
        'success'
      );
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  // 2. Reject Payment Request
  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestToReject || !currentAdmin) return;
    setProcessingId(requestToReject.id);
    try {
      await rejectDebtPaymentRequest(requestToReject.id, currentAdmin, rejectReason);
      showToast(`Rejected payment request for ${requestToReject.username}.`, 'info');
      setRequestToReject(null);
      setRejectReason('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rejection failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  // 3. Add Debt
  const handleConfirmAddDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin) return;
    const targetPlayer = players.find((p) => p.id === selectedPlayerId);
    if (!targetPlayer) {
      showToast('Please select a player.', 'error');
      return;
    }

    setProcessingId('add-debt');
    try {
      await addDebtAdmin({
        adminUser: currentAdmin,
        userId: targetPlayer.id,
        username: targetPlayer.username,
        amount: Number(addAmount),
        note: addNote.trim(),
      });
      showToast(`₱${addAmount.toFixed(2)} debt added to ${targetPlayer.username}.`, 'success');
      setIsAddModalOpen(false);
      setAddNote('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Adding debt failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  // 4. Deduct Debt / Cash Payment
  const handleConfirmDeduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deductTarget || !currentAdmin) return;

    setProcessingId('deduct-debt');
    try {
      await deductDebtAdmin({
        adminUser: currentAdmin,
        userId: deductTarget.userId,
        username: deductTarget.username,
        amount: Number(deductAmount),
        note: deductNote.trim(),
      });
      showToast(`₱${deductAmount.toFixed(2)} cash payment recorded for ${deductTarget.username}.`, 'success');
      setDeductTarget(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Deduction failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const totalOutstandingAmount = debts.reduce((acc, d) => acc + (d.amount || 0), 0);

  return (
    <div className="admin-view">
      {/* 1. Header */}
      <div className="admin-head">
        <div>
          <h1>Debts</h1>
          <p className="m">Manage player utang balances and token payment requests.</p>
        </div>

        <div className="admin-actions">
          <Button variant="primary" size="sm" onClick={() => setIsAddModalOpen(true)}>
            + Add Debt
          </Button>
          <Button variant="secondary" size="sm" onClick={loadData}>
            Refresh
          </Button>
        </div>
      </div>

      {/* 2. Overview Stats */}
      <div className="admin-stats">
        <Card variant="default">
          <div className="admin-stat-label">Active debtors</div>
          <div className="admin-stat-val">
            {loading ? <Skeleton width="30px" height="32px" /> : debts.filter((d) => d.amount > 0).length}
          </div>
        </Card>

        <Card variant="default">
          <div className="admin-stat-label">Total outstanding</div>
          <div className="admin-stat-val" style={{ color: 'var(--r)' }}>
            {loading ? <Skeleton width="60px" height="32px" /> : `₱${totalOutstandingAmount.toFixed(2)}`}
          </div>
        </Card>

        <Card variant={pendingRequests.length > 0 ? 'neon' : 'default'}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="admin-stat-label">Pending payments</span>
            {pendingRequests.length > 0 && <Badge variant="warning" size="sm">Pending</Badge>}
          </div>
          <div className="admin-stat-val" style={{ color: 'var(--y-text)' }}>
            {loading ? <Skeleton width="30px" height="32px" /> : pendingRequests.length}
          </div>
        </Card>
      </div>

      {/* 3. Pending Payment Requests Queue */}
      {pendingRequests.length > 0 && (
        <Card
          variant="neon"
          header={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <span>Pending token payments</span>
              <Badge variant="warning" size="sm">{pendingRequests.length} pending</Badge>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {pendingRequests.map((req) => (
              <div key={req.id} className="admin-row">
                <div>
                  <div className="admin-row-title">
                    <span>{req.username}</span>
                    <Badge variant="primary" size="sm">
                      Debt: ₱{Number(req.currentDebt ?? 0).toFixed(2)}
                    </Badge>
                  </div>
                  <div className="admin-row-sub">
                    {req.creditsToUse} tokens @ ₱{req.rateUsed}/token → ₱{Number(req.phpEquivalent ?? 0).toFixed(2)}
                  </div>
                </div>

                <div className="admin-row-right">
                  <div style={{ textAlign: 'right' }}>
                    <div className="admin-amount" style={{ color: 'var(--g)' }}>
                      -₱{Number(req.phpEquivalent ?? 0).toFixed(2)}
                    </div>
                    <div className="admin-row-sub">-{req.creditsToUse} tokens</div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={processingId === req.id}
                      onClick={() => handleApprovePayment(req)}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={processingId === req.id}
                      onClick={() => setRequestToReject(req)}
                    >
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 4. Outstanding Debt Ledger */}
      <Card variant="default" header={<span>Debt ledger</span>}>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Skeleton height="60px" />
            <Skeleton height="60px" />
          </div>
        ) : debts.length === 0 ? (
          <EmptyState
            icon={<ArcadeIcon name="coin" size={32} />}
            title="No outstanding debts"
            description="All player accounts are clear."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {debts.map((debt) => (
              <div
                key={debt.userId}
                className={`admin-row ${debt.isRestricted ? 'admin-row-alert' : ''}`}
              >
                <div className="admin-row-left">
                  <div className="admin-row-icon">
                    <ArcadeIcon
                      name="coin"
                      size={20}
                      style={{ color: debt.amount > 0 ? 'var(--r)' : 'var(--g)' }}
                    />
                  </div>
                  <div>
                    <div className="admin-row-title">
                      <span>{debt.username || debt.userId}</span>
                      <Badge
                        variant={debt.tier === 'high' ? 'danger' : debt.tier === 'mid' ? 'warning' : debt.tier === 'low' ? 'gold' : 'neutral'}
                        size="sm"
                      >
                        {(debt.tier || 'none').toUpperCase()}
                      </Badge>
                      {debt.isRestricted && (
                        <Badge variant="danger" size="sm">Restricted</Badge>
                      )}
                    </div>
                    <div className="admin-row-sub">
                      {debt.daysOverdue}d overdue • Updated {debt.updatedAt ? new Date(debt.updatedAt).toLocaleDateString() : '—'}
                    </div>
                  </div>
                </div>

                <div className="admin-row-right">
                  <div style={{ textAlign: 'right' }}>
                    <div className="admin-amount" style={{ color: debt.amount > 0 ? 'var(--r)' : 'var(--g)' }}>
                      ₱{Number(debt.amount ?? 0).toFixed(2)}
                    </div>
                    <div className="admin-row-sub">
                      {debt.amount > 0 ? 'Unpaid' : 'Cleared'}
                    </div>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setDeductTarget(debt);
                      setDeductAmount(Math.min(10, debt.amount));
                    }}
                    disabled={debt.amount <= 0}
                  >
                    Cash Payment
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 5. Debt Audit History */}
      <Card
        variant="default"
        header={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
            <span>DEBT AUDIT HISTORY</span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Recent additions and repayments</span>
          </div>
        }
      >
        {history.length === 0 ? (
          <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No debt transaction history recorded.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '250px', overflowY: 'auto' }}>
            {history.map((h) => (
              <div
                key={h.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0.85rem',
                  backgroundColor: 'rgba(30, 41, 59, 0.4)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-xs)',
                  fontSize: '0.85rem',
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                    {h.username ? `${h.username}: ` : ''}{h.note}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    {new Date(h.createdAt).toLocaleString()} • Action: {h.action.toUpperCase()}
                  </div>
                </div>
                <div style={{ fontWeight: 800, fontFamily: 'var(--font-mono)', color: h.action === 'add' ? 'var(--danger)' : 'var(--success)' }}>
                  {h.action === 'add' ? `+₱${h.amount.toFixed(2)}` : `-₱${h.amount.toFixed(2)}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add Debt Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="ADD DEBT TO PLAYER ACCOUNT"
        size="md"
      >
        <form onSubmit={handleConfirmAddDebt} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              SELECT PLAYER *
            </label>
            <select
              required
              value={selectedPlayerId}
              onChange={(e) => setSelectedPlayerId(e.target.value)}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="">-- Choose registered player --</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.username} ({p.rank} • {p.credits} Tokens)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              DEBT AMOUNT (PHP ₱) *
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={addAmount}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                setAddAmount(raw === '' ? 0 : Number(raw));
              }}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              NOTE / REASON
            </label>
            <input
              type="text"
              value={addNote}
              onChange={(e) => setAddNote(e.target.value)}
              placeholder="e.g. Overtime session, front desk snacks"
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button type="button" variant="ghost" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={processingId === 'add-debt'}>
              Confirm Add Debt
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deduct Debt Modal */}
      <Modal
        isOpen={Boolean(deductTarget)}
        onClose={() => setDeductTarget(null)}
        title={`RECORD CASH PAYMENT • ${deductTarget?.username}`}
        size="sm"
      >
        <form onSubmit={handleConfirmDeduct} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>
            Current outstanding debt: <strong>₱{deductTarget?.amount.toFixed(2)}</strong>
          </p>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              CASH AMOUNT PAID (PHP ₱) *
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={deductAmount}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^0-9.]/g, '');
                setDeductAmount(raw === '' ? 0 : Number(raw));
              }}
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              PAYMENT NOTE
            </label>
            <input
              type="text"
              value={deductNote}
              onChange={(e) => setDeductNote(e.target.value)}
              placeholder="e.g. Cash payment at counter"
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button type="button" variant="ghost" onClick={() => setDeductTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={processingId === 'deduct-debt'}>
              Record Cash Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Reject Payment Request Modal */}
      <Modal
        isOpen={Boolean(requestToReject)}
        onClose={() => setRequestToReject(null)}
        title="REJECT DEBT PAYMENT CLAIM"
        size="sm"
      >
        <form onSubmit={handleConfirmReject} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
            Reject token payment of ₱{requestToReject?.phpEquivalent.toFixed(2)} ({requestToReject?.creditsToUse} Tokens) for{' '}
            <strong>{requestToReject?.username}</strong>.
          </p>

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              REJECTION REASON (OPTIONAL)
            </label>
            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Ineligible token balance"
              style={{
                width: '100%',
                padding: '0.65rem 0.85rem',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-medium)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button type="button" variant="ghost" onClick={() => setRequestToReject(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={Boolean(processingId)}>
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
