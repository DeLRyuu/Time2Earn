import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import './PlayerLayout.css';

export const PlayerLayout: React.FC = () => {
  return (
    <div className="player-shell">
      <Sidebar isAdmin={false} />
      <main className="app-main">
        <div className="pad">
          <Outlet />
        </div>
      </main>
    </div>
  );
};