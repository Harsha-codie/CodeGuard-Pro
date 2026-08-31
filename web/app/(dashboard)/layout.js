import Sidebar from '../../components/Sidebar';

export default function DashboardLayout({ children }) {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-app)' }}>
      <Sidebar />
      <main
        style={{
          marginLeft: '236px',
          flex: 1,
          minWidth: 0,
          padding: '32px 40px',
          background: 'var(--bg-app)',
          position: 'relative',
        }}
      >
        <div className="transition-page">
          {children}
        </div>
      </main>
    </div>
  );
}
