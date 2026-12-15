import { Home, Maximize2, Menu, Power, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { KloudspotLogo } from '@/features/auth/KloudspotLogo';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { to: '/overview', label: 'Overview', icon: Home },
  { to: '/entries', label: 'Crowd Entries', icon: Maximize2 },
] as const;

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const { logout } = useAuth();

  const sidebarContent = (isMobileDrawer: boolean) => (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-gradient-to-b from-[#132a2a] to-[#1c4242] text-white">
      {/* Subtle geometric wireframe accent matching Figma sidebar */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 w-full opacity-15"
        viewBox="0 0 240 260"
        preserveAspectRatio="none"
      >
        <g stroke="#4db6ac" strokeWidth="1" fill="none">
          <polygon points="0,260 95,120 200,260" />
          <polygon points="40,260 155,70 240,210" />
          <line x1="0" y1="180" x2="240" y2="90" />
        </g>
      </svg>

      <div className="relative z-10">
        {/* Brand header */}
        <div
          className={cn(
            'flex h-16 items-center border-b border-white/10 px-4',
            collapsed && !isMobileDrawer ? 'justify-center' : 'justify-between'
          )}
        >
          {(!collapsed || isMobileDrawer) && <KloudspotLogo className="text-white" />}
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-md p-1.5 text-teal-100/80 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="rounded-md p-1.5 text-teal-100/80 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav aria-label="Main navigation" className="mt-4 space-y-1 px-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={isMobileDrawer ? onCloseMobile : undefined}
              title={collapsed && !isMobileDrawer ? label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  collapsed && !isMobileDrawer && 'justify-center px-2',
                  isActive
                    ? 'bg-white/15 text-white'
                    : 'text-teal-100/75 hover:bg-white/10 hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-1.5 left-0 w-1 rounded-r bg-white"
                    />
                  )}
                  <Icon className="h-4 w-4 shrink-0" />
                  {(!collapsed || isMobileDrawer) && <span>{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom Logout */}
      <div className="relative z-10 border-t border-white/10 p-3">
        <button
          type="button"
          onClick={() => logout('manual')}
          title={collapsed && !isMobileDrawer ? 'Logout' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-teal-100/80 transition-colors hover:bg-white/10 hover:text-white cursor-pointer',
            collapsed && !isMobileDrawer && 'justify-center px-2'
          )}
        >
          <Power className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobileDrawer) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar spanning full page height */}
      <aside
        className={cn(
          'hidden shrink-0 bg-gradient-to-b from-[#132a2a] to-[#1c4242] transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-60'
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile / Tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-64 shadow-xl">{sidebarContent(true)}</div>
        </div>
      )}
    </>
  );
}
