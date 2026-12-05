import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import {
  fetchAdminRewards,
  createAdminReward,
  updateAdminReward,
  toggleAdminRewardActive,
} from '../../services/adminService';
import { fetchWheelConfig, saveWheelConfig } from '../../services/wheelService';
import type { RewardItem } from '../../types/rewards';
import type { WheelPrize, WheelPrizeType } from '../../types/wheel';

const RANKS = [
  'Newbie',
  'Visitor',
  'Regular',
  'Grinder',
  'Gamer',
  'Elite',
  'VIP',
  'VIP+',
  'MVP',
  'MVP+',
  'Legend',
  'OG Player',
];

const CATEGORIES = ['PLAY-TIME', 'SNACK-PACK', 'GAME TOP-UP'];

export const AdminRewards: React.FC = () => {
  const { user: currentAdmin } = useAuth();
  const { showToast } = useToast();

  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Modal State for Create / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReward, setEditingReward] = useState<RewardItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form Fields
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('PLAY-TIME');
  const [formCreditCost, setFormCreditCost] = useState(100);
  const [formExpReward, setFormExpReward] = useState(15);
  const [formMinRank, setFormMinRank] = useState('Newbie');
  const [formCooldownMinutes, setFormCooldownMinutes] = useState(0);
  const [formIsActive, setFormIsActive] = useState(true);

  // Toggle Confirm Modal
  const [toggleTarget, setToggleTarget] = useState<RewardItem | null>(null);

  // Spin Wheel State
  const [wheelPrizes, setWheelPrizes] = useState<WheelPrize[]>([]);
  const [savingWheel, setSavingWheel] = useState(false);

  const loadRewards = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminRewards();
      setRewards(data);
    } catch (err) {
      console.warn('Error loading admin rewards:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const fetchInitial = async () => {
      try {
        const [data, wheelData] = await Promise.all([
          fetchAdminRewards(),
          fetchWheelConfig(),
        ]);
        if (isMounted) {
          setRewards(data);
          setWheelPrizes(wheelData);
        }
      } catch (err) {
        console.warn('Initial admin rewards error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchInitial();
    return () => {
      isMounted = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingReward(null);
    setFormName('');
    setFormDescription('');
    setFormCategory('PLAY-TIME');
    setFormCreditCost(100);
    setFormExpReward(15);
    setFormMinRank('Newbie');
    setFormCooldownMinutes(0);
    setFormIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (reward: RewardItem) => {
    setEditingReward(reward);
    setFormName(reward.name);
    setFormDescription(reward.description || '');
    setFormCategory(reward.category);
    setFormCreditCost(reward.creditCost);
    setFormExpReward(reward.expReward);
    setFormMinRank(reward.minRank);
    setFormCooldownMinutes(reward.cooldownMinutes);
    setFormIsActive(reward.isActive);
    setIsModalOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAdmin) {
      showToast('You must be signed in as administrator.', 'error');
      return;
    }

    if (!formName.trim()) {
      showToast('Reward name is required.', 'error');
      return;
    }
    if (formCreditCost <= 0) {
      showToast('Token cost must be greater than 0.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingReward) {
        // Edit existing reward
        await updateAdminReward(currentAdmin, editingReward.id, {
          name: formName.trim(),
          description: formDescription.trim(),
          category: formCategory,
          creditCost: Number(formCreditCost),
          expReward: Number(formExpReward),
          minRank: formMinRank,
          cooldownMinutes: Number(formCooldownMinutes),
          isActive: formIsActive,
        });
        showToast(`Reward "${formName}" updated successfully.`, 'success');
      } else {
        // Create new reward
        await createAdminReward(currentAdmin, {
          name: formName.trim(),
          description: formDescription.trim(),
          category: formCategory,
          creditCost: Number(formCreditCost),
          expReward: Number(formExpReward),
          minRank: formMinRank,
          cooldownMinutes: Number(formCooldownMinutes),
          isActive: formIsActive,
        });
        showToast(`Reward "${formName}" created successfully.`, 'success');
      }

      setIsModalOpen(false);
      await loadRewards();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operation failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget || !currentAdmin) return;
    setIsSubmitting(true);
    try {
      await toggleAdminRewardActive(currentAdmin, toggleTarget.id, !toggleTarget.isActive);
      showToast(
        `Reward "${toggleTarget.name}" is now ${!toggleTarget.isActive ? 'ACTIVE' : 'INACTIVE'}.`,
        'success'
      );
      setToggleTarget(null);
      await loadRewards();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Toggle failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddWheelSlice = () => {
    setWheelPrizes((prev) => [
      ...prev,
      {
        id: `w-${Date.now()}`,
        label: '10 Tokens',
        type: 'tokens',
        value: 10,
        chancePercent: 10,
        color: '#FFC93C',
        isActive: true,
      },
    ]);
  };

  const handleUpdateWheelSlice = (id: string, patch: Partial<WheelPrize>) => {
    setWheelPrizes((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleRemoveWheelSlice = (id: string) => {
    setWheelPrizes((prev) => prev.filter((p) => p.id !== id));
  };

  const handleSaveWheel = async () => {
    if (!currentAdmin) return;
    setSavingWheel(true);
    try {
      await saveWheelConfig(wheelPrizes, currentAdmin);
      showToast('Spin the Wheel prizes saved!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save wheel.', 'error');
    } finally {
      setSavingWheel(false);
    }
  };

  const totalWheelPercent = wheelPrizes
    .filter((p) => p.isActive)
    .reduce((sum, p) => sum + Number(p.chancePercent || 0), 0);

  const filteredRewards = rewards.filter((r) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'INACTIVE') return !r.isActive;
    return r.category === categoryFilter;
  });

  return (
    <div className="admin-view">
      {/* 1. Header & Actions */}
      <div className="admin-head">
        <div>
          <h1>Rewards</h1>
          <p className="m">Manage prize shop items, prices, and rank requirements.</p>
        </div>

        <Button variant="primary" size="sm" onClick={openCreateModal}>
          + Add Reward
        </Button>
      </div>

      {/* 2. Filter Tabs */}
      <div className="admin-tabs">
        {['ALL', 'PLAY-TIME', 'SNACK-PACK', 'GAME TOP-UP', 'INACTIVE', 'SPIN WHEEL'].map((tab) => (
          <button
            key={tab}
            type="button"
            className={`admin-tab ${categoryFilter === tab ? 'active' : ''}`}
            onClick={() => setCategoryFilter(tab)}
          >
            {tab === 'INACTIVE' ? 'Inactive' : tab === 'SPIN WHEEL' ? 'Spin Wheel' : tab}
          </button>
        ))}
      </div>

      {/* 3. Spin Wheel Manager OR Rewards List */}
      {categoryFilter === 'SPIN WHEEL' ? (
        <Card
          variant="default"
          header={
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '8px' }}>
              <span>Spin the Wheel prizes (Total: {totalWheelPercent}%)</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button variant="secondary" size="sm" onClick={handleAddWheelSlice}>
                  + Add Slice
                </Button>
                <Button variant="primary" size="sm" isLoading={savingWheel} onClick={handleSaveWheel}>
                  Save Wheel
                </Button>
              </div>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {wheelPrizes.map((slice) => (
              <div key={slice.id} className="admin-row">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', flex: 1 }}>
                  <div>
                    <label className="admin-label">Label</label>
                    <input
                      type="text"
                      className="admin-input"
                      value={slice.label}
                      onChange={(e) => handleUpdateWheelSlice(slice.id, { label: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="admin-label">Type</label>
                    <select
                      className="admin-input"
                      value={slice.type}
                      onChange={(e) => handleUpdateWheelSlice(slice.id, { type: e.target.value as WheelPrizeType })}
                    >
                      <option value="tokens">Tokens</option>
                      <option value="playtime">Playtime (min)</option>
                      <option value="reward">Reward</option>
                      <option value="none">No Prize</option>
                    </select>
                  </div>
                  <div>
                    <label className="admin-label">Value</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="admin-input"
                      value={slice.value}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, '');
                        handleUpdateWheelSlice(slice.id, { value: raw === '' ? 0 : Number(raw) });
                      }}
                    />
                  </div>
                  <div>
                    <label className="admin-label">Win %</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="admin-input"
                      value={slice.chancePercent}
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, '');
                        handleUpdateWheelSlice(slice.id, { chancePercent: raw === '' ? 0 : Math.min(100, Number(raw)) });
                      }}
                    />
                  </div>
                  <div>
                    <label className="admin-label">Color</label>
                    <input
                      type="color"
                      className="admin-input"
                      style={{ height: '40px', padding: '4px' }}
                      value={slice.color}
                      onChange={(e) => handleUpdateWheelSlice(slice.id, { color: e.target.value })}
                    />
                  </div>
                </div>

                <div className="admin-row-right">
                  <Button
                    variant={slice.isActive ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => handleUpdateWheelSlice(slice.id, { isActive: !slice.isActive })}
                  >
                    {slice.isActive ? 'Active' : 'Off'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleRemoveWheelSlice(slice.id)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : (
      <Card variant="default">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <Skeleton height="70px" />
            <Skeleton height="70px" />
            <Skeleton height="70px" />
          </div>
        ) : filteredRewards.length === 0 ? (
          <EmptyState
            icon={<span>🏷️</span>}
            title="NO REWARDS FOUND"
            description="No reward items match the selected category filter."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {filteredRewards.map((reward) => (
              <div
                key={reward.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1rem',
                  backgroundColor: reward.isActive ? 'var(--bg-elevated)' : 'rgba(15, 23, 42, 0.4)',
                  border: reward.isActive ? '1px solid var(--border-medium)' : '1px dashed var(--border-subtle)',
                  borderRadius: 'var(--radius-sm)',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  opacity: reward.isActive ? 1 : 0.75,
                }}
              >
                {/* Left: Info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div
                    style={{
                      width: '44px',
                      height: '44px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-surface)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.25rem',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {reward.category === 'PLAY-TIME' ? '⏱️' : reward.category === 'SNACK-PACK' ? '🍿' : '💎'}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--text-primary)' }}>
                        {reward.name}
                      </span>
                      <Badge variant={reward.isActive ? 'success' : 'neutral'} size="sm">
                        {reward.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      <Badge variant="primary" size="sm">
                        {reward.category}
                      </Badge>
                      <Badge variant="gold" size="sm">
                        Req: {reward.minRank}
                      </Badge>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      {reward.description || 'No description'} • Cooldown: {reward.cooldownMinutes > 0 ? `${reward.cooldownMinutes}m` : 'None'} • Redemptions: {reward.totalRedemptions ?? 0}
                    </div>
                  </div>
                </div>

                {/* Right: Cost & Operations */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                      {reward.creditCost} Tokens
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--accent-gold)', fontFamily: 'var(--font-mono)' }}>
                      +{reward.expReward} EXP
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <Button variant="secondary" size="sm" onClick={() => openEditModal(reward)}>
                      Edit
                    </Button>
                    <Button
                      variant={reward.isActive ? 'danger' : 'primary'}
                      size="sm"
                      onClick={() => setToggleTarget(reward)}
                    >
                      {reward.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      )}

      {/* Create / Edit Reward Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingReward ? 'EDIT STORE REWARD' : 'CREATE NEW REWARD'}
        size="md"
      >
        <form onSubmit={handleSubmitForm} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              REWARD NAME *
            </label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. 1 Hour VIP Session"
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

          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
              DESCRIPTION
            </label>
            <input
              type="text"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Tagline or details"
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

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                CATEGORY
              </label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--text-primary)',
                }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                MIN RANK
              </label>
              <select
                value={formMinRank}
                onChange={(e) => setFormMinRank(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-medium)',
                  borderRadius: 'var(--radius-sm)',
                  color: 'var(--text-primary)',
                }}
              >
                {RANKS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                TOKEN COST *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={formCreditCost}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setFormCreditCost(raw === '' ? 0 : Number(raw));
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
                EXP REWARD
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={formExpReward}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setFormExpReward(raw === '' ? 0 : Number(raw));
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
                COOLDOWN (MINS)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={formCooldownMinutes}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^0-9]/g, '');
                  setFormCooldownMinutes(raw === '' ? 0 : Number(raw));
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
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input
              type="checkbox"
              id="isActiveToggle"
              checked={formIsActive}
              onChange={(e) => setFormIsActive(e.target.checked)}
              style={{ width: '18px', height: '18px', accentColor: 'var(--primary)', cursor: 'pointer' }}
            />
            <label htmlFor="isActiveToggle" style={{ fontSize: '0.85rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
              Active in player Rewards shop immediately
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingReward ? 'Save Changes' : 'Create Reward'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Modal for Toggle */}
      <Modal
        isOpen={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        title="CONFIRM REWARD STATUS CHANGE"
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0 }}>
            Are you sure you want to {toggleTarget?.isActive ? 'deactivate' : 'activate'}{' '}
            <strong>{toggleTarget?.name}</strong>?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
            <Button variant="ghost" onClick={() => setToggleTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={toggleTarget?.isActive ? 'danger' : 'primary'}
              isLoading={isSubmitting}
              onClick={handleConfirmToggle}
            >
              Confirm {toggleTarget?.isActive ? 'Deactivation' : 'Activation'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
