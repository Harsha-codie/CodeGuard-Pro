import Sidebar from '../../components/Sidebar';
import CyberSentinelBackground from '../../components/CyberSentinelBackground';
import { RepoHealProvider } from '../../lib/repo-heal-context';

export default function DashboardLayout({ children }) {
  return (
    <RepoHealProvider>
      <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-app)', position: 'relative' }}>
        {/* 21st.dev Interactive Cyber Sentinel Background */}
        <CyberSentinelBackground defaultMode="eye" />

        {/* Sidebar Navigation */}
        <Sidebar />

        {/* Main App Content Area */}
        <main
          style={{
            marginLeft: '236px',
            flex: 1,
            minWidth: 0,
            padding: '32px 40px',
            background: 'transparent',
            position: 'relative',
            zIndex: 1,
          }}
        >
          <div className="transition-page">
            {children}
          </div>
        </main>
      </div>
    </RepoHealProvider>
  );
}

