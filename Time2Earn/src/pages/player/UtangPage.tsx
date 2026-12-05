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

const BORROW_LIMIT_PHP = 20;
const PRESET_AMOUNTS = [5, 10, 15, 20];
const PC_UNITS = ['PC-01', 'PC-02', 'PC-03', 'PC-04', 'PC-05', 'PC-06'];

export const UtangPage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [amountPesos, setAmountPesos] = useState<number>(10);
  const [pcUnit, setPcUnit] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const [debtRecord, setDebtRecord] = useState<DebtRecord | null>(null);
  const [debtRequests, setDebtRequests] = useState<DebtPaymentRequest[]>([]);
  const [debtHistory, setDebtHistory] = useState<DebtHistoryRecord[]>([]);

  const [tokensToPay, setTokensToPay] = useState<number>(10);
  const [submittingPayment, setSubmittingPayment] = useState<boolean>(false);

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

  const maxBorrowAllowed = isRestricted ? 0 : Math.max(0, BORROW_LIMIT_PHP - currentBalancePesos);

  const handleRequestBorrow = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (isRestricted) {
      setFeedback('Pay your utang first before borrowing again.');
      return;
    }
    if (!pcUnit) {
      setFeedback('Pick your PC unit first.');
      return;
    }
    setFeedback(`Go to the counter and ask for ₱${amountPesos} play time on ${pcUnit}.`);
  };

  const handlePayWithTokens = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!user) return;
    if (currentBalancePesos <= 0) {
      setFeedback('You have no utang to pay!');
      return;
    }
    if (hasPendingPayment) {
      setFeedback('Waiting for staff to approve your payment.');
      return;
    }
    if (tokensToPay <= 0 || tokensToPay > tokenBalance) {
      setFeedback('Enter how many tokens you want to use.');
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
      setFeedback(`Sent! Staff will approve your ${req.creditsToUse} tokens (-₱${req.phpEquivalent.toFixed(2)}).`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const combinedHistory = useMemo(() => {
    const reqItems = debtRequests.map((r) => ({
      id: `req-${r.id}`,
      title: `-₱${Number(r.phpEquivalent ?? 0).toFixed(2)} (${r.creditsToUse} tokens)`,
      sub: `Token payment • ${new Date(r.requestedAt).toLocaleDateString()}`,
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
      {/* Simple Hero */}
      <section className="utang-card utang-hero">
        <div className="utang-hero-icon">₱</div>
        <div className="utang-hero-info">
          <h1>Utang</h1>
          <p>
            {currentBalancePesos > 0
              ? `You owe ₱${currentBalancePesos.toFixed(2)}. You can pay with your tokens below.`
              : 'No utang! You are all clear.'}
          </p>
          <div className="utang-stats" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div className="stat-pill">
              <span>Your Utang</span>
              <strong className={currentBalancePesos > 0 ? 'text-warn' : ''}>
                ₱{currentBalancePesos.toFixed(2)}
              </strong>
            </div>
            <div className="stat-pill">
              <span>Your Tokens</span>
              <strong>{tokenBalance}</strong>
            </div>
            {isRestricted && (
              <div className="stat-pill">
                <span>Status</span>
                <strong className="text-warn">Restricted</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      {feedback && (
        <div className="utang-card" style={{ borderColor: 'var(--y)', padding: '12px 16px' }}>
          <p style={{ margin: 0, fontWeight: 800 }}>{feedback}</p>
        </div>
      )}

      <div className="utang-workspace">
        <div className="utang-main-col">
          {/* Pay Utang */}
          <section className="utang-card">
            <h2>Pay with Tokens</h2>
            <p className="utang-sub">
              {currentBalancePesos > 0
                ? `Pick how many tokens to use to pay your ₱${currentBalancePesos.toFixed(2)} utang.`
                : 'You have no utang right now.'}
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

                <div className="preset-row">
                  {[10, 20, 50].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={currentBalancePesos <= 0 || tokenBalance < amt || hasPendingPayment}
                      className={`preset-btn ${tokensToPay === amt ? 'active' : ''}`}
                      onClick={() => setTokensToPay(amt)}
                    >
                      {amt}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={currentBalancePesos <= 0 || tokenBalance <= 0 || hasPendingPayment}
                    className={`preset-btn ${tokensToPay === tokenBalance ? 'active' : ''}`}
                    onClick={() => setTokensToPay(tokenBalance)}
                  >
                    All
                  </button>
                </div>
              </div>

              <div className="utang-right">
                <span className="preview-label">Pays off</span>
                <div className="token-preview">
                  ₱{Math.min(calculateDebtPaymentPhp(tokensToPay, DEBT_CREDIT_RATE), currentBalancePesos).toFixed(2)}
                </div>
                <button
                  type="submit"
                  className="utang-submit"
                  disabled={submittingPayment || currentBalancePesos <= 0 || tokenBalance <= 0 || hasPendingPayment}
                >
                  {hasPendingPayment
                    ? 'Waiting for Staff'
                    : currentBalancePesos <= 0
                    ? 'All Paid'
                    : 'Pay Utang'}
                </button>
              </div>
            </form>
          </section>

          {/* Borrow Play Time */}
          <section className="utang-card">
            <h2>Borrow Play Time</h2>
            <p className="utang-sub">
              Need play cash? You can borrow up to ₱{BORROW_LIMIT_PHP} at the counter.
            </p>

            <form onSubmit={handleRequestBorrow} className="utang-grid">
              <div className="utang-left">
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

                <div className="field-row" style={{ marginTop: '8px' }}>
                  <label htmlFor="utang-pc">PC Unit</label>
                  <select
                    id="utang-pc"
                    value={pcUnit}
                    disabled={isRestricted}
                    onChange={(e) => setPcUnit(e.target.value)}
                    className="utang-select"
                  >
                    <option value="">Choose PC</option>
                    {PC_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="utang-right">
                <span className="preview-label">Amount</span>
                <div className="token-preview">₱{amountPesos}</div>
                <button
                  type="submit"
                  className="utang-submit"
                  disabled={isRestricted || maxBorrowAllowed <= 0 || !pcUnit}
                >
                  {isRestricted
                    ? 'Pay Utang First'
                    : maxBorrowAllowed <= 0
                    ? 'Limit Reached'
                    : 'Ask Counter'}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* History */}
        <aside className="utang-side-col">
          <section className="utang-card utang-history-card">
            <div className="history-header">
              <h2>History</h2>
              <span className="history-count">{combinedHistory.length}</span>
            </div>

            {combinedHistory.length === 0 ? (
              <p className="utang-sub">No history yet.</p>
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
