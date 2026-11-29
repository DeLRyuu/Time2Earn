import React from 'react';
import { ArcadeIcon } from '../../components/ui/ArcadeIcon';
import './Arcade.css';

export const Arcade: React.FC = () => {
  return (
    <div className="arcade-view">
      <div className="arcade-coming-soon-wrapper">
        <div className="arcade-coming-soon-card">
          <div className="arcade-coming-soon-icon">
            <ArcadeIcon name="joy" size={54} />
          </div>
          <span className="arcade-coming-soon-badge">Arcade Zone</span>
          <h1 className="arcade-coming-soon-title">Coming Soon</h1>
          <p className="arcade-coming-soon-desc">
            We are working on bringing you exciting arcade games, challenges, and rewards. Check back soon!
          </p>
        </div>
      </div>
    </div>
  );
};
