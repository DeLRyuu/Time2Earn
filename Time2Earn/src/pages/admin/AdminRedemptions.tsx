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
  fetchRedemptionsAdmin,
  subscribePendingRedemptions,
  approveRedemptionRequest,
  rejectRedemptionRequest,
} from '../../services/redemptionService';
import type { RedemptionRequest } from '../../types/redemption';

type FilterType = 'pending' | 'resolved' | 'all';

export const AdminRedemptions: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [redemptions, setRedemptions] = useState<RedemptionRequest[]>([]);
  const [filter, setFilter] = useState<FilterType>('pending');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Reject Modal State
  const [itemToReject, setItemToReject] = useState<RedemptionRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadRedemptions = useCallback(async (currentFilter: FilterType) => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchRedemptionsAdmin(currentFilter);
      setRedemptions(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load redemptions.';
      console.warn('Error fetching redemptions:', err);
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (filter === 'pending') {
      const unsubscribe = subscribePendingRedemptions(
        (data) => {
          setRedemptions(data);
          setLoadError(null);
          setLoading(false);
        },
        (err) => {
          const msg = err.message || 'Failed to load pending redemptions.';
          console.warn('Pending redemptions subscription error:', err);
          setLoadError(msg);
          setLoading(false);
          showToast(msg, 'error');
        }
      );
      return () => {
        unsubscribe();
      };
    }

    let isMounted = true;
    fetchRedemptionsAdmin(filter)
      .then((data) => {
        if (isMounted) {
          setRedemptions(data);
          setLoadError(null);
        }
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : 'Failed to load redemptions.';
        if (isMounted) {
          setLoadError(msg);
          showToast(msg, 'error');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [filter, showToast]);

  const handleApprove = async (redemption: RedemptionRequest) => {
    if (!currentAdmin) {
      showToast('You must be signed in as administrator.', 'error');
      return;
    }

    setProcessingId(redemption.id);
    try {
      const res = await approveRedemptionRequest(redemption.id, currentAdmin);
      showToast(
        `Redemption approved for ${redemption.username}! -${res.creditsDeducted} Tokens, +${res.expAwarded} EXP`,
        'success'
      );
      await loadRedemptions(filter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemToReject || !currentAdmin) return;

    setProcessingId(itemToReject.id);
    try {
      await rejectRedemptionRequest(itemToReject.id, currentAdmin, rejectReason);
      showToast(`Redemption request rejected for ${itemToReject.username}.`, 'info');
      setItemToReject(null);
      setRejectReason('');
      await loadRedemptions(filter);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rejection failed.', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="admin-view">
      <div className="admin-head">
        <div>
          <h1>Redemptions</h1>
          <p className="m">Approve or reject player prize claims.</p>
        </div>
        <div className="admin-actions">
          <div className="admin-tabs">
            {(['pending', 'resolved', 'all'] as FilterType[]).map((t) => (
              <button
                key={t}
                type="button"
                className={`admin-tab ${filter === t ? 'active' : ''}`}
                onClick={() => {
                  setLoading(true);
                  setFilter(t);
                }}
              >
                {t === 'pending' ? 'Pending' : t === 'resolved' ? 'Resolved' : 'All'}
              </button>
            ))}
          </div>
          <Button variant="secondary" size="sm" onClick={() => loadRedemptions(filter)}>
            Refresh
          </Button>
        </div>
      </div>

      <Card variant="default">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Skeleton height="68px" />
            <Skeleton height="68px" />
          </div>
        ) : loadError ? (
          <EmptyState
            icon={<ArcadeIcon name="gift" size={32} />}
            title="Failed to load redemptions"
            description={loadError}
          />
        ) : redemptions.length === 0 ? (
          <EmptyState
            icon={<ArcadeIcon name="gift" size={32} />}
            title={filter === 'pending' ? 'No pending redemptions' : 'No redemptions found'}
            description="New player prize claims will show up here."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {redemptions.map((item) => (
              <div key={item.id} className="admin-row">
                <div className="admin-row-left">
                  <div className="admin-row-icon">
                    <ArcadeIcon name="gift" size={20} style={{ color: 'var(--y)' }} />
                  </div>
                  <div>
                    <div className="admin-row-title">
                      <span>{item.username}</span>
                      <Badge variant="primary" size="sm">{item.rewardName}</Badge>
                      {item.status !== 'pending' && (
                        <Badge variant={item.status === 'approved' ? 'success' : 'danger'} size="sm">
                          {item.status}
                        </Badge>
                      )}
                    </div>
                    <div className="admin-row-sub">
                      {new Date(item.requestedAt).toLocaleString()} • Cooldown {item.cooldownMinutes}m
                    </div>
                  </div>
                </div>

                <div className="admin-row-right">
                  <div className="admin-amount" style={{ color: 'var(--y-text)' }}>
                    -{item.creditCost} tokens
                  </div>

                  {item.status === 'pending' && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={processingId === item.id}
                        onClick={() => handleApprove(item)}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={processingId === item.id}
                        onClick={() => setItemToReject(item)}
                      >
                        Reject
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Reject Modal */}
      <Modal
        isOpen={Boolean(itemToReject)}
        onClose={() => setItemToReject(null)}
        title="Reject redemption"
        size="sm"
      >
        <form onSubmit={handleConfirmReject} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p className="m">
            Reject <strong>{itemToReject?.rewardName}</strong> for <strong>{itemToReject?.username}</strong>?
          </p>

          <div>
            <label className="admin-label">Reason (optional)</label>
            <input
              type="text"
              className="admin-input"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Out of stock"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <Button type="button" variant="ghost" onClick={() => setItemToReject(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" isLoading={Boolean(processingId)}>
              Reject
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
