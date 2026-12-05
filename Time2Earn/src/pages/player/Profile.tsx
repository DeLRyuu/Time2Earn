import React, { useState, useEffect, useMemo } from 'react';
import { ArcadeIcon } from '../../components/ui/ArcadeIcon';
import { RankBadge } from '../../components/ui/RankBadge';
import { useAuth } from '../../hooks/useAuth';
import { useConfig } from '../../hooks/useConfig';
import { usePwaInstall } from '../../lib/pwa';
import { fetchPlayerSessions } from '../../services/sessionService';
import { fetchPlayerRedemptions } from '../../services/redemptionService';
import { calculateRankProgress } from '../../lib/ranks';
import type { SessionRequest } from '../../types/session';
import type { RedemptionRequest } from '../../types/redemption';
import './Profile.css';

interface ActivityItem {
  id: string;
  type: 'session' | 'redemption';
  title: string;
  subtitle: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'rejected';
  creditDelta: number;
  badgeLabel: string;
}

type TabType = 'all' | 'sessions' | 'redemptions';

const PAGE_SIZE = 8;

export const Profile: React.FC = () => {
  const { user } = useAuth();
  const { config } = useConfig();
  const { isInstallable, isInstalled, promptInstall } = usePwaInstall();

  const [sessions, setSessions] = useState<SessionRequest[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const currentUser = useMemo(() => {
    return user || {
      uid: '1DrJrVqcwfULvzDyyLV5S8b8ST03',
      username: 'lois_123xx',
      role: 'user' as const,
      credits: 332,
      exp: 1251,
      rank: 'Gamer',
      streak: 3,
      isBanned: false,
      isRestricted: false,
    };
  }, [user]);

  useEffect(() => {
    let isMounted = true;
    const loadHistory = async () => {
      try {
        const [sessData, redempData] = await Promise.all([
          fetchPlayerSessions(currentUser.uid, 25),
          fetchPlayerRedemptions(currentUser.uid, 25),
        ]);
        if (isMounted) {
          setSessions(sessData);
          setRedemptions(redempData);
        }
      } catch (err) {
        console.warn('Error fetching player history:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [currentUser.uid]);

  const rankProgress = useMemo(() => {
    return calculateRankProgress(currentUser.exp, config.rankThresholds);
  }, [currentUser.exp, config.rankThresholds]);

  const allActivities = useMemo<ActivityItem[]>(() => {
    const sessionItems: ActivityItem[] = sessions.map((s) => ({
      id: `sess-${s.id}`,
      type: 'session',
      title: `PC Session (${s.unitId})`,
      subtitle: `₱${s.amountPaid.toFixed(2)}`,
      timestamp: s.requestedAt,
      status: s.status,
      creditDelta: s.creditsEarned,
      badgeLabel: `+${s.creditsEarned} tokens`,
    }));

    const redemptionItems: ActivityItem[] = redemptions.map((r) => ({
      id: `redemp-${r.id}`,
      type: 'redemption',
      title: r.rewardName,
      subtitle: 'Prize claim',
      timestamp: r.requestedAt,
      status: r.status,
      creditDelta: -r.creditCost,
      badgeLabel: `-${r.creditCost} tokens`,
    }));

    return [...sessionItems, ...redemptionItems].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [sessions, redemptions]);

  const filteredActivities = useMemo(() => {
    if (activeTab === 'sessions') return allActivities.filter((a) => a.type === 'session');
    if (activeTab === 'redemptions') return allActivities.filter((a) => a.type === 'redemption');
    return allActivities;
  }, [allActivities, activeTab]);

  const displayedActivities = useMemo(() => {
    return filteredActivities.slice(0, visibleCount);
  }, [filteredActivities, visibleCount]);

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="profile-view">
      {/* 1. Minimal Header */}
      <div className="profile-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h1>{currentUser.username}</h1>
          <RankBadge rank={currentUser.rank} size="sm" />
        </div>
        {isInstallable && !isInstalled && (
          <button
            type="button"
            className="btn"
            style={{ background: 'var(--y)' }}
            onClick={() => promptInstall()}
          >
            Install app
          </button>
        )}
      </div>

      {/* 2. Stats */}
      <div className="profile-stats-grid">
        <div className="profile-stat-card tokens">
          <div className="stat-icon-tile tokens">
            <ArcadeIcon name="gamepad" size={26} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Tokens</span>
            <span className="stat-val" style={{ color: 'var(--y)' }}>
              {currentUser.credits.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="profile-stat-card">
          <div className="stat-icon-tile exp">
            <ArcadeIcon name="bolt" size={26} />
          </div>
          <div className="stat-info">
            <span className="stat-label">EXP</span>
            <span className="stat-val" style={{ color: 'var(--v)' }}>
              {currentUser.exp.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="profile-stat-card">
          <div className="stat-icon-tile streak">
            <ArcadeIcon name="flame" size={26} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Streak</span>
            <span className="stat-val" style={{ color: 'var(--r)' }}>
              {currentUser.streak || 0}d
            </span>
          </div>
        </div>
      </div>

      {/* 3. Rank Progress */}
      <div className="profile-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: 800 }}>
          <span>{rankProgress.isMaxRank ? 'Max rank' : `Next: ${rankProgress.nextRank}`}</span>
          <span style={{ color: 'var(--mute)' }}>
            {rankProgress.isMaxRank ? 'Max' : `${rankProgress.expRemaining.toLocaleString()} EXP to go`}
          </span>
        </div>
        <div className="hud-bar" style={{ height: '14px' }}>
          <div className="hud-bar-fill" style={{ width: `${rankProgress.progressPercent}%` }} />
        </div>
      </div>

      {/* 4. Activity */}
      <div className="profile-panel">
        <div className="panel-header">
          <h2 className="panel-title">Activity</h2>
          <div className="filter-tabs">
            <button
              type="button"
              className={`filter-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
              onClick={() => { setActiveTab('all'); setVisibleCount(PAGE_SIZE); }}
            >
              All ({allActivities.length})
            </button>
            <button
              type="button"
              className={`filter-tab-btn ${activeTab === 'sessions' ? 'active' : ''}`}
              onClick={() => { setActiveTab('sessions'); setVisibleCount(PAGE_SIZE); }}
            >
              Sessions ({sessions.length})
            </button>
            <button
              type="button"
              className={`filter-tab-btn ${activeTab === 'redemptions' ? 'active' : ''}`}
              onClick={() => { setActiveTab('redemptions'); setVisibleCount(PAGE_SIZE); }}
            >
              Prizes ({redemptions.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="activity-row" style={{ minHeight: '60px', opacity: 0.5 }} />
            ))}
          </div>
        ) : filteredActivities.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--mute)', fontSize: '14px' }}>
            No activity yet.
          </div>
        ) : (
          <div className="activity-list">
            {displayedActivities.map((act) => (
              <div key={act.id} className="activity-row">
                <div className="activity-left">
                  <div className={`activity-icon-tile ${act.type}`}>
                    <ArcadeIcon name={act.type === 'session' ? 'clock' : 'gift'} size={22} />
                  </div>
                  <div className="activity-meta">
                    <span className="activity-title">{act.title}</span>
                    <span className="activity-sub">
                      {act.subtitle} · {formatDate(act.timestamp)}
                    </span>
                  </div>
                </div>

                <div className="activity-right">
                  <span className={`activity-delta ${act.creditDelta >= 0 ? 'plus' : 'minus'}`}>
                    {act.badgeLabel}
                  </span>
                  <span className={`status-pill ${act.status}`}>
                    {act.status}
                  </span>
                </div>
              </div>
            ))}

            {filteredActivities.length > visibleCount && (
              <button
                type="button"
                className="btn"
                style={{
                  background: 'var(--panel2)',
                  color: 'var(--ink)',
                  alignSelf: 'center',
                  marginTop: '8px',
                }}
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Load more ({filteredActivities.length - visibleCount})
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
