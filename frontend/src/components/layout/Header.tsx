import { Bell, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '../../hooks/useAuth';

export function Header() {
  const navigate = useNavigate();
  const { user, organizations, activeOrganization, setActiveOrganization, logout } =
    useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
      <div className="flex items-center gap-3">
        <h1 className="text-sm font-medium text-slate-500">
          Workforce & Attendance Workspace
        </h1>
        {activeOrganization && organizations.length === 1 && (
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            {activeOrganization.name}
          </span>
        )}
        {organizations.length > 1 && (
          <select
            aria-label="Active organization"
            value={activeOrganization?.id ?? ''}
            onChange={(e) => setActiveOrganization(e.target.value)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 outline-none focus:border-blue-500"
          >
            {organizations.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name} ({org.role})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-3">
        {user && (
          <span className="hidden text-sm text-slate-600 sm:inline">
            {user.firstName} {user.lastName}
          </span>
        )}

        <button
          type="button"
          aria-label="Notifications"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          <Bell className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
