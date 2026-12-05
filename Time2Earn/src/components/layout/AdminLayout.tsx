import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import './AdminLayout.css';
import '../../pages/admin/AdminPages.css';

export const AdminLayout: React.FC = () => {
  return (
    <div className="admin-shell">
      <Sidebar isAdmin={true} />
      <main className="app-main">
        <div className="pad">
          <Outlet />
        </div>
      </main>
    </div>
  );
};
