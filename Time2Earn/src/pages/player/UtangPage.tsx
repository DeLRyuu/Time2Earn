import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import {
  subscribePlayerDebt,
  fetchPlayerDebtRequests,
  fetchPlayerDebtHistory,
  submitDebtPaymentRequest,
} from '../../services/debtService';
import { DEBT_CREDIT_RATE, calculateDebtPaymentPhp } from '../../lib/debts';
import type { DebtRecord, DebtPaymentRequest, DebtHistoryRecord } from '../../types/debt';
import './UtangPage.css';

const THREE_DAY_BORROW_LIMIT_PHP = 20;
const PRESET_AMOUNTS = [5, 10, 15, 20];
const PC_UNITS = ['PC-01', 'PC-02', 'PC-03', 'PC-04', 'PC-05', 'PC-06'];

function getDefaultDueDateIso(daysAhead = 3): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().split('T')[0];
}

export const UtangPage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  // Borrow state (real cash ₱ for play session only)
  const [amountPesos, setAmountPesos] = useState<number>(10);
  const [pcUnit, setPcUnit] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(() => getDefaultDueDateIso(3));
  const [note, setNote] = useState<string>('');
  const [submittingBorrow, setSubmittingBorrow] = useState<boolean>(false);

  // Live Firestore debt state
  const [debtRecord, setDebtRecord] = useState<DebtRecord | null>(null);
  const [debtRequests, setDebtRequests] = useState<DebtPaymentRequest[]>([]);
  const [debtHistory, setDebtHistory] = useState<DebtHistoryRecord[]>([]);

  // Pay utang with tokens state
  const [tokensToPay, setTokensToPay] = useState<number>(10);
  const [submittingPayment, setSubmittingPayment] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const userId = user?.uid;
  const tokenBalance = user?.credits ?? 0;
  const currentBalancePesos = Number(debtRecord?.amount ?? 0);
  const isRestricted = Boolean(debtRecord?.isRestricted || user?.isRestricted);

  const loadHistoryAndRequests = useCallback(async () => {
    if (!userId) return;
    try {
      const [reqs, hist] = await Promise.all([
        fetchPlayerDebtRequests(userId),
        fetchPlayerDebtHistory(userId),
      ]);
      setDebtRequests(reqs);
      setDebtHistory(hist);
    } catch (err) {
      console.warn('Failed to load debt history/requests:', err);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    const unsub = subscribePlayerDebt(userId, (debt) => {
      setDebtRecord(debt);
      void loadHistoryAndRequests();
      void refreshUser();
    });
    return () => {
      unsub();
    };
  }, [userId, loadHistoryAndRequests, refreshUser]);

  const hasPendingPayment = useMemo(
    () => debtRequests.some((r) => r.status === 'pending'),
    [debtRequests]
  );

  const maxBorrowAllowed = isRestricted ? 0 : Math.max(0, THREE_DAY_BORROW_LIMIT_PHP - currentBalancePesos);

  const handleRequestBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (isRestricted) {
      setFeedback('Account restricted: pay your overdue utang balance first before borrowing again.');
      return;
    }
    if (!pcUnit) {
      setFeedback('Select a PC unit first.');
      return;
    }
    if (!dueDate) {
      setFeedback('Select a due date.');
      return;
    }
    if (amountPesos <= 0 || amountPesos > maxBorrowAllowed) {
      setFeedback(`You can borrow between ₱1 and ₱${maxBorrowAllowed.toFixed(2)}.`);
      return;
    }

    setSubmittingBorrow(true);
    setNote('');
    setSubmittingBorrow(false);
    setFeedback(
      `Ask staff at the counter to record ₱${amountPesos} play cash for ${pcUnit}.`
    );
  };

  const handlePayWithTokens = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) {
      setFeedback('Please sign in first.');
      return;
    }
    if (currentBalancePesos <= 0) {
      setFeedback('You have no unpaid utang balance.');
      return;
    }
    if (hasPendingPayment) {
      setFeedback('You already have a pending debt payment awaiting staff approval.');
      return;
    }
    if (tokensToPay <= 0 || tokensToPay > tokenBalance) {
      setFeedback('Enter a valid token amount within your available token balance.');
      return;
    }

    setSubmittingPayment(true);
    try {
      const req = await submitDebtPaymentRequest({
        userId: user.uid,
        username: user.username,
        currentDebt: currentBalancePesos,
        creditsToUse: tokensToPay,
        userCredits: tokenBalance,
      });
      await loadHistoryAndRequests();
      setFeedback(
        `Submitted payment of ${req.creditsToUse} tokens (₱${req.phpEquivalent.toFixed(2)}). Waiting for staff approval.`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Failed to submit debt payment.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const combinedHistory = useMemo(() => {
    const reqItems = debtRequests.map((r) => ({
      id: `req-${r.id}`,
      title: `-₱${Number(r.phpEquivalent ?? 0).toFixed(2)} (${r.creditsToUse} tokens)`,
      sub: `Token Payment • ${new Date(r.requestedAt).toLocaleDateString()}`,
      status: r.status,
      timestamp: r.requestedAt,
    }));

    const histItems = debtHistory.map((h) => ({
      id: `hist-${h.id}`,
      title: `${h.action === 'add' ? '+' : '-'}₱${Number(h.amount ?? 0).toFixed(2)}`,
      sub: `${h.note || h.action} • ${new Date(h.createdAt).toLocaleDateString()}`,
      status: h.action === 'add' ? 'unpaid' : 'paid',
      timestamp: h.createdAt,
    }));

    return [...reqItems, ...histItems].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [debtRequests, debtHistory]);

  return (
    <div className="utang-page">
      {/* Header Banner */}
      <section className="utang-card utang-hero">
        <div className="utang-hero-icon">₱</div>
        <div className="utang-hero-info">
          <h1>Utang / Play Cash</h1>
          <p>
            Short on cash, <strong>{user?.username || 'Player'}</strong>? Borrow up to{' '}
            <strong>₱{THREE_DAY_BORROW_LIMIT_PHP}</strong> for play time only.
          </p>
          <div className="utang-stats">
            <div className="stat-pill">
              <span>Current Utang Balance</span>
              <strong className={currentBalancePesos > 0 ? 'text-warn' : ''}>
                ₱{currentBalancePesos.toFixed(2)}
              </strong>
            </div>
            <div className="stat-pill">
              <span>Borrow Left</span>
              <strong>
                ₱{maxBorrowAllowed.toFixed(2)} / ₱{THREE_DAY_BORROW_LIMIT_PHP}
              </strong>
            </div>
            <div className="stat-pill">
              <span>Token Balance</span>
              <strong>{tokenBalance} Tokens</strong>
            </div>
            <div className="stat-pill">
              <span>Account Status</span>
              <strong className={isRestricted ? 'text-warn' : ''}>
                {isRestricted ? 'RESTRICTED' : 'ACTIVE'}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="utang-workspace">
        <div className="utang-main-col">
          <section className="utang-card">
            <h2>Borrow Play Cash (Real Cash Only)</h2>
            <p className="utang-sub">
              Borrowed money is strictly for play time and cannot be converted into tokens.
            </p>

            <form onSubmit={handleRequestBorrow} className="utang-grid">
              <div className="utang-left">
                <label htmlFor="utang-amount">Pesos to borrow (Max ₱{THREE_DAY_BORROW_LIMIT_PHP})</label>
                <input
                  id="utang-amount"
                  type="number"
                  min={1}
                  max={Math.max(1, maxBorrowAllowed)}
                  value={amountPesos}
                  disabled={isRestricted || maxBorrowAllowed <= 0}
                  onChange={(e) => setAmountPesos(Number(e.target.value))}
                  className="utang-input"
                />

                <div className="preset-row">
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={isRestricted || amt > maxBorrowAllowed}
                      className={`preset-btn ${amountPesos === amt ? 'active' : ''}`}
                      onClick={() => setAmountPesos(amt)}
                    >
                      ₱{amt}
                    </button>
                  ))}
                </div>

                <div className="field-row-split">
                  <div className="field-row">
                    <label htmlFor="utang-pc">PC Unit:</label>
                    <select
                      id="utang-pc"
                      value={pcUnit}
                      disabled={isRestricted}
                      onChange={(e) => setPcUnit(e.target.value)}
                      className="utang-select"
                    >
                      <option value="">Select unit</option>
                      {PC_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="field-row">
                    <label htmlFor="utang-due">Due Date:</label>
                    <input
                      id="utang-due"
                      type="date"
                      value={dueDate}
                      disabled={isRestricted}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="utang-input small"
                    />
                  </div>
                </div>

                <div className="field-row">
                  <label htmlFor="utang-note">Note (optional):</label>
                  <input
                    id="utang-note"
                    type="text"
                    placeholder="e.g., Babayaran bago mag-due date"
                    value={note}
                    disabled={isRestricted}
                    onChange={(e) => setNote(e.target.value)}
                    className="utang-input small"
                  />
                </div>
              </div>

              <div className="utang-right">
                <span className="preview-label">Play Session Allocation</span>
                <div className="token-preview">₱{amountPesos.toFixed(2)}</div>
                <p className="preview-hint">
                  {isRestricted
                    ? 'Restricted: overdue utang must be cleared before borrowing.'
                    : 'Non-transferable play cash • Cannot convert to tokens'}
                </p>

                <button
                  type="submit"
                  className="utang-submit"
                  disabled={submittingBorrow || isRestricted || maxBorrowAllowed <= 0 || !pcUnit}
                >
                  {isRestricted
                    ? 'Account Restricted'
                    : maxBorrowAllowed <= 0
                    ? 'Limit Reached'
                    : 'Borrow Play Cash'}
                </button>

                {feedback && <p className="utang-feedback">{feedback}</p>}
              </div>
            </form>
          </section>

          <section className="utang-card">
            <h2>Pay Utang Using Tokens</h2>
            <p className="utang-sub">
              Use your tokens to pay part or all of your current ₱{currentBalancePesos.toFixed(2)} balance.
            </p>

            <form onSubmit={handlePayWithTokens} className="utang-grid">
              <div className="utang-left">
                <input
                  id="tokens-to-pay"
                  type="number"
                  min={1}
                  max={Math.max(1, tokenBalance)}
                  value={tokensToPay}
                  disabled={currentBalancePesos <= 0 || tokenBalance <= 0 || hasPendingPayment}
                  onChange={(e) => setTokensToPay(Number(e.target.value))}
                  className="utang-input"
                  aria-label="Tokens to pay"
                />
              </div>

              <div className="utang-right">
                <span className="preview-label">Debt Reduction Preview</span>
                <div className="token-preview">
                  -₱{Math.min(calculateDebtPaymentPhp(tokensToPay, DEBT_CREDIT_RATE), currentBalancePesos).toFixed(2)}
                </div>
                <p className="preview-hint">Available: {tokenBalance} tokens</p>

                <button
                  type="submit"
                  className="utang-submit"
                  disabled={submittingPayment || currentBalancePesos <= 0 || tokenBalance <= 0 || hasPendingPayment}
                >
                  {hasPendingPayment
                    ? 'Pending Approval'
                    : currentBalancePesos <= 0
                    ? 'No Utang to Pay'
                    : 'Pay Utang with Tokens'}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right Column: Compact Scrollable History */}
        <aside className="utang-side-col">
          <section className="utang-card utang-history-card">
            <div className="history-header">
              <h2>Utang & Payment History</h2>
              <span className="history-count">{combinedHistory.length}</span>
            </div>

            {combinedHistory.length === 0 ? (
              <p className="utang-sub">No utang records yet. Clean slate!</p>
            ) : (
              <div className="utang-list">
                {combinedHistory.map((item) => (
                  <div key={item.id} className="utang-item">
                    <div className="utang-item-body">
                      <strong>{item.title}</strong>
                      <small>{item.sub}</small>
                    </div>
                    <span className={`status-badge ${item.status}`}>{item.status.toUpperCase()}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
