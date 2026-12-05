import React, { useState, useEffect } from 'react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { ArcadeIcon } from '../../components/ui/ArcadeIcon';
import { Link } from 'react-router-dom';
import { fetchAdminOverviewStats } from '../../services/adminService';
import type { AdminOverviewStats } from '../../services/adminService';

export const AdminDashboard: React.FC = () => {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadStats = async () => {
      try {
        const data = await fetchAdminOverviewStats();
        if (isMounted) setStats(data);
      } catch (err) {
        console.warn('Failed to load overview stats:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadStats();
    return () => {
      isMounted = false;
    };
  }, []);

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="admin-view">
      {/* 1. Header */}
      <div className="admin-head">
        <div>
          <h1>Overview</h1>
          <p className="m">Live queues, players, and shop activity.</p>
        </div>

        <div className="admin-actions">
          <Link to="/admin/sessions">
            <Button variant="primary" size="sm">Sessions</Button>
          </Link>
          <Link to="/admin/redemptions">
            <Button variant="secondary" size="sm">Redemptions</Button>
          </Link>
        </div>
      </div>

      {/* 2. Metric Summary Cards */}
      <div className="admin-stats">
        <Card variant={stats && stats.pendingSessionsCount > 0 ? 'neon' : 'default'}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="admin-stat-label">Pending sessions</span>
            {stats && stats.pendingSessionsCount > 0 && <Badge variant="warning" size="sm">Pending</Badge>}
          </div>
          <div className="admin-stat-val" style={{ color: 'var(--y-text)' }}>
            {loading ? <Skeleton width="40px" height="36px" /> : stats?.pendingSessionsCount ?? 0}
          </div>
          <Link to="/admin/sessions" style={{ textDecoration: 'none' }}>
            <Button variant="ghost" size="sm" style={{ padding: 0 }}>Review →</Button>
          </Link>
        </Card>

        <Card variant={stats && stats.pendingRedemptionsCount > 0 ? 'neon' : 'default'}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="admin-stat-label">Pending redemptions</span>
            {stats && stats.pendingRedemptionsCount > 0 && <Badge variant="warning" size="sm">Pending</Badge>}
          </div>
          <div className="admin-stat-val" style={{ color: 'var(--g)' }}>
            {loading ? <Skeleton width="40px" height="36px" /> : stats?.pendingRedemptionsCount ?? 0}
          </div>
          <Link to="/admin/redemptions" style={{ textDecoration: 'none' }}>
            <Button variant="ghost" size="sm" style={{ padding: 0 }}>Review →</Button>
          </Link>
        </Card>

        <Card variant="default">
          <span className="admin-stat-label">Players</span>
          <div className="admin-stat-val" style={{ color: 'var(--s)' }}>
            {loading ? <Skeleton width="40px" height="36px" /> : stats?.activePlayersCount ?? 0}
          </div>
          <Link to="/admin/users" style={{ textDecoration: 'none' }}>
            <Button variant="ghost" size="sm" style={{ padding: 0 }}>Manage →</Button>
          </Link>
        </Card>

        <Card variant="default">
          <span className="admin-stat-label">Outstanding debts</span>
          <div className="admin-stat-val" style={{ color: 'var(--r)' }}>
            {loading ? <Skeleton width="40px" height="36px" /> : stats?.outstandingDebtsCount ?? 0}
          </div>
          <Link to="/admin/debts" style={{ textDecoration: 'none' }}>
            <Button variant="ghost" size="sm" style={{ padding: 0 }}>View debts →</Button>
          </Link>
        </Card>
      </div>

      {/* 3. Recent Shop Activity (Scrollable inside panel only) */}
      <Card
        variant="default"
        header={<span>Recent shop activity</span>}
      >
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <Skeleton height="54px" />
            <Skeleton height="54px" />
            <Skeleton height="54px" />
          </div>
        ) : !stats || stats.recentActivities.length === 0 ? (
          <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--mute)', fontSize: '0.9rem' }}>
            No recent activity yet.
          </div>
        ) : (
          <div className="admin-scroll-panel">
            {stats.recentActivities.map((act) => (
              <div key={act.id} className="admin-row">
                <div className="admin-row-left">
                  <div className="admin-row-icon">
                    <ArcadeIcon name={act.type === 'session' ? 'joy' : 'gift'} size={20} style={{ color: 'var(--y)' }} />
                  </div>
                  <div>
                    <div className="admin-row-title">{act.title}</div>
                    <div className="admin-row-sub">{act.subtitle}</div>
                  </div>
                </div>

                <div className="admin-row-right">
                  <span className="admin-row-sub">{formatDate(act.timestamp)}</span>
                  <Badge variant={act.badgeVariant} size="sm">
                    {act.badgeText}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
