import React, { useMemo, useState, useRef, useEffect } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ArcadeIcon } from '../ui/ArcadeIcon';
import { BACKUP_REWARDS } from '../../services/redemptionService';
import './Sidebar.css';
import settingImg from '../../assets/setting/settings.png';
import tokenCoinImg from '../../assets/token/token-coin.png';
import webIconImg from '../../assets/sidebar/web-icon.png';
import homeImg from '../../assets/sidebar/home.png';
import arcadeZoneImg from '../../assets/sidebar/arcade-zone.png';
import prizeShopImg from '../../assets/sidebar/prize-shop.png';
import rankingImg from '../../assets/sidebar/ranking.png';
import utangImg from '../../assets/utang/utang.png';

interface SidebarProps {
  isAdmin?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isAdmin = false }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  // Dynamic claimable prizes calculation wired to real user token balance
  const claimableCount = useMemo(() => {
    const tokens = user?.credits ?? 0;
    return BACKUP_REWARDS.filter((r) => r.isActive && r.creditCost <= tokens).length;
  }, [user?.credits]);

  return (
    <nav className="side" aria-label={isAdmin ? 'Admin Console Navigation' : 'Main Navigation'}>
     {/* Brand Header */}
      <div className="logo">
        <b>
          <img
            src={webIconImg}
            alt=""
            aria-hidden="true"
            style={{
              width: '46px',
              height: '46px',
              objectFit: 'contain',
              display: 'block',
            }}
          />
        </b>
        <div>
          <span>Time2Earn</span>
          <small>{isAdmin ? 'Staff console' : 'Play, earn, level up'}</small>
        </div>
      </div>

      {isAdmin ? (
        <>
          {/* Admin Navigation */}
          <NavLink
            to="/admin"
            end
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="home" />
            <span>Overview</span>
          </NavLink>
          <NavLink
            to="/admin/sessions"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="joy" />
            <span>Sessions</span>
          </NavLink>
          <NavLink
            to="/admin/redemptions"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="gift" />
            <span>Redemptions</span>
          </NavLink>
          <NavLink
            to="/admin/debts"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="coin" />
            <span>Debts</span>
          </NavLink>
          <NavLink
            to="/admin/rewards"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="cart" />
            <span>Rewards</span>
          </NavLink>
          <NavLink
            to="/admin/users"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="user" />
            <span>Players</span>
          </NavLink>
          <NavLink
            to="/admin/logs"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="clock" />
            <span>Audit logs</span>
          </NavLink>
          <NavLink
            to="/admin/settings"
            className={({ isActive }) => `nav ${isActive ? 'on' : ''}`}
          >
            <ArcadeIcon name="settings" />
            <span>Settings</span>
          </NavLink>
        </>
      ) : (
        <>
          {/* Player Navigation */}
          <NavLink
            to="/player"
            end
            className={({ isActive }) => `nav bordered ${isActive ? 'on' : ''}`}
          >
            <img
              src={homeImg}
              alt=""
              aria-hidden="true"
              style={{
                width: '30px',
                height: '30px',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
            <span>Home</span>
          </NavLink>

          {/* Arcade Zone: Big Yellow Button */}
          <NavLink
              to="/player/arcade"
              className={({ isActive }) => `nav big arc ${isActive ? 'on' : ''}`}
              aria-label="Arcade Zone"
            >
              <img
                src={arcadeZoneImg}
                alt=""
                aria-hidden="true"
                style={{
                  width: '60px',
                  height: '60px',
                  objectFit: 'contain',
                  display: 'block',
                  flexShrink: 0,
                }}
              />
              <span>Arcade Zone</span>
              <em>Coming soon</em>
          </NavLink>

          {/* Prize Shop: Big Red Button */}
          <NavLink
            to="/player/rewards"
            className={({ isActive }) => `nav big shop ${isActive ? 'on' : ''}`}
            aria-label="Prize Shop"
          >
            <img
              src={prizeShopImg}
              alt=""
              aria-hidden="true"
              style={{
                width: '35px',
                height: '35px',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
            <span>Prize Shop</span>
            <em id="canTag">{claimableCount} to claim</em>
          </NavLink>

          {/* Rankings: Champions Board */}
          <NavLink
            to="/player/leaderboard"
            className={({ isActive }) => `nav bordered ${isActive ? 'on' : ''}`}
          >
            <img
              src={rankingImg}
              alt=""
              aria-hidden="true"
              style={{
                width: '35px',
                height: '35px',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
            <span>Leaderboards</span>
          </NavLink>

          {/* Utang Page */}
          <NavLink
            to="/player/utang"
            className={({ isActive }) => `nav bordered ${isActive ? 'on' : ''}`}
          >
            <img
              src={utangImg}
              alt=""
              aria-hidden="true"
              style={{
                width: '35px',
                height: '35px',
                objectFit: 'contain',
                display: 'block',
                flexShrink: 0,
              }}
            />
            <span>Utang</span>
          </NavLink>

        </>
      )}

      {/* Spacer to push bottom items to the bottom of the sidebar */}
      <div className="sp" />

      {/* Staff Portal Link - Only for staff accounts */}
      {!isAdmin && user?.role === 'admin' && (
        <Link to="/admin" className="staff">
          Staff portal
        </Link>
      )}

      {/* Player Token Balance above username */}
      {!isAdmin && user && (
        <div className="side-tokens" title="Token Balance">
          <img
            src={tokenCoinImg}
            alt=""
            aria-hidden="true"
            style={{ width: '20px', height: '20px', objectFit: 'contain', display: 'block', flexShrink: 0 }}
          />
          <span>{user.credits.toLocaleString()} Tokens</span>
        </div>
      )}

      {/* Username + Settings button at bottom of sidebar */}
      {user?.username && (
        <div className="side-user-row" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="side-setting-btn"
            title="Account & Settings"
            aria-label="Account & Settings"
            aria-expanded={menuOpen}
          >
            <img
              src={settingImg}
              alt=""
              aria-hidden="true"
              style={{ width: '20px', height: '20px', objectFit: 'contain', display: 'block' }}
            />
          </button>

          <Link
            to={isAdmin ? '/admin/settings' : '/player/profile'}
            className="side-user"
            title={user.username}
            aria-label={user.username}
          >
            <span className="side-user-name">{user.username}</span>
          </Link>

          {menuOpen && (
            <div className="side-settings-dropdown" role="menu">
              <button
                type="button"
                onClick={handleLogout}
                className="dropdown-item danger"
                role="menuitem"
              >
                <ArcadeIcon name="logout" size={16} />
                <span>Log-out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
};