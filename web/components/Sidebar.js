'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  FolderGit2,
  ShieldCheck,
  Library,
  Clock,
  Wrench,
  Plug,
  Settings,
  ChevronRight,
  LogOut,
  Sparkles,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { name: 'Dashboard',        href: '/dashboard',        icon: LayoutDashboard, shortcut: '⌘D' },
      { name: 'Repositories',     href: '/projects',         icon: FolderGit2,      shortcut: '⌘P' },
    ],
  },
  {
    label: 'Compliance Engine',
    items: [
      { name: 'Rules',            href: '/rules',            icon: ShieldCheck,     shortcut: '⌘R', exact: false },
      { name: 'Rule Library',     href: '/rules/templates',  icon: Library,         shortcut: '⌘L' },
      { name: 'Analysis Logs',    href: '/history',          icon: Clock,           shortcut: '⌘H' },
    ],
  },
  {
    label: 'Automation',
    items: [
      { name: 'Repo Heal',        href: '/repo-heal',        icon: Wrench,          shortcut: '⌘A' },
      { name: 'Integrations',     href: '/integrations',     icon: Plug,            shortcut: '⌘I' },
    ],
  },
  {
    label: 'System',
    items: [
      { name: 'Settings',         href: '/settings',         icon: Settings,        shortcut: '⌘,' },
    ],
  },
];

function isNavActive(pathname, href, exact) {
  if (exact === false) {
    return pathname === href || (pathname.startsWith(href) && !pathname.startsWith('/rules/templates') && !pathname.startsWith('/rules/new'));
  }
  return pathname === href || pathname.startsWith(href + '/');
}

const sidebarStyles = `
  .sidebar-container {
    width: 236px;
    height: 100vh;
    background: rgba(10, 10, 14, 0.72);
    backdrop-filter: blur(20px) saturate(190%);
    -webkit-backdrop-filter: blur(20px) saturate(190%);
    border-right: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    flex-direction: column;
    position: fixed;
    left: 0;
    top: 0;
    z-index: 50;
    overflow-y: auto;
    box-shadow: 4px 0 32px rgba(0, 0, 0, 0.6);
  }
  .sidebar-nav-link {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 10px;
    border-radius: 7px;
    text-decoration: none;
    font-size: 0.8125rem;
    font-weight: 500;
    color: #a1a1aa;
    background: transparent;
    border: 1px solid transparent;
    margin-bottom: 2px;
    transition: all 140ms cubic-bezier(0.16, 1, 0.3, 1);
    position: relative;
  }
  .sidebar-nav-link:hover {
    background: rgba(255, 255, 255, 0.04);
    color: #ffffff;
    transform: translateX(2px);
  }
  .sidebar-nav-link[aria-current="page"] {
    font-weight: 600;
    color: #ffffff;
    background: linear-gradient(90deg, rgba(16, 185, 129, 0.12) 0%, rgba(255, 255, 255, 0.03) 100%);
    border: 1px solid rgba(16, 185, 129, 0.28);
    box-shadow: 0 0 16px -2px rgba(16, 185, 129, 0.2);
  }
  .sidebar-nav-link[aria-current="page"]::before {
    content: '';
    position: absolute;
    left: -10px;
    top: 50%;
    transform: translateY(-50%);
    width: 3px;
    height: 18px;
    border-radius: 0 3px 3px 0;
    background: #10b981;
    box-shadow: 0 0 8px #10b981;
  }
  .sidebar-shortcut {
    font-family: var(--font-mono);
    font-size: 0.625rem;
    color: #52525b;
    padding: 1px 4px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.05);
    opacity: 0;
    transition: opacity 140ms ease;
  }
  .sidebar-nav-link:hover .sidebar-shortcut {
    opacity: 1;
  }
`;

export default function Sidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleSignOut = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    try {
      sessionStorage.clear();
    } catch {
      // Ignore
    }
    await signOut({ callbackUrl: '/login' });
  };

  const userName = (mounted && (session?.user?.name || session?.user?.email?.split('@')[0])) || 'Admin Workspace';
  const userInitial = (userName?.[0] || 'A').toUpperCase();

  return (
    <aside aria-label="Main navigation" className="sidebar-container">
      <style>{sidebarStyles}</style>

      {/* Workspace Header */}
      <div style={{
        padding: '16px 14px 14px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        flexShrink: 0,
      }}>
        <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
          <div style={{
            width: '30px',
            height: '30px',
            borderRadius: '7px',
            background: 'linear-gradient(135deg, #ffffff 0%, #e4e4e7 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow: '0 2px 8px rgba(255, 255, 255, 0.2)',
          }}>
            <ShieldCheck size={17} color="#09090b" strokeWidth={2.4} aria-hidden="true" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <p style={{
                fontSize: '0.875rem',
                fontWeight: '700',
                color: '#ffffff',
                letterSpacing: '-0.015em',
                lineHeight: 1.2,
              }}>
                CodeGuard
              </p>
              <span className="badge badge-brand" style={{ fontSize: '0.5625rem', padding: '1px 5px', height: '15px', lineHeight: '13px', background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                PRO
              </span>
            </div>
            <p style={{ fontSize: '0.6875rem', color: '#71717a', marginTop: '2px' }}>
              Security & Compliance
            </p>
          </div>
        </Link>
      </div>

      {/* Navigation Sections */}
      <nav style={{ flex: 1, padding: '14px 10px', overflowY: 'auto' }} aria-label="Sidebar routes">
        {NAV_GROUPS.map((group, groupIdx) => (
          <div key={group.label} className="stagger-item" style={{ '--i': groupIdx, marginBottom: '18px' }}>
            <p style={{
              fontSize: '0.625rem',
              fontWeight: '700',
              color: '#52525b',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '2px 8px',
              marginBottom: '5px',
            }}>
              {group.label}
            </p>

            {group.items.map((item) => {
              const active = isNavActive(pathname, item.href, item.exact);
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className="sidebar-nav-link"
                >
                  <Icon
                    size={15}
                    strokeWidth={active ? 2.2 : 1.75}
                    style={{ flexShrink: 0, opacity: active ? 1 : 0.7, color: active ? '#10b981' : 'inherit' }}
                    aria-hidden="true"
                  />
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name}
                  </span>
                  {item.shortcut && (
                    <span className="sidebar-shortcut" aria-hidden="true">{item.shortcut}</span>
                  )}
                  {active && (
                    <span className="pulse-dot" style={{ width: 5, height: 5, background: '#10b981', flexShrink: 0 }} aria-hidden="true" />
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* User Section / Footer */}
      <div style={{
        padding: '10px 10px 12px',
        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
        flexShrink: 0,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '7px 9px',
          borderRadius: '7px',
          background: 'rgba(255, 255, 255, 0.03)',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.04)',
        }}>
          <div
            suppressHydrationWarning
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '5px',
              background: 'linear-gradient(135deg, #27272a 0%, #18181b 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.6875rem',
              fontWeight: '700',
              color: '#f4f4f5',
              flexShrink: 0,
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
            aria-hidden="true"
          >
            {userInitial}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p
              suppressHydrationWarning
              style={{ fontSize: '0.75rem', fontWeight: '600', color: '#f4f4f5', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={userName}
            >
              {userName}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="icon-btn hover-glow"
            title="Sign out of workspace"
            aria-label="Sign out"
            style={{ width: 22, height: 22, cursor: 'pointer' }}
          >
            <LogOut size={12} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
