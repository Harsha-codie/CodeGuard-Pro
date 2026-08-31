'use client';

import { signIn } from 'next-auth/react';
import { ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';

export default function LoginPage() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'radial-gradient(ellipse at center, #111111 0%, var(--bg-app) 70%)',
      padding: '24px',
    }}>
      <div className="transition-page" style={{
        width: '100%',
        maxWidth: '380px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
      }}>
        {/* Brand Header */}
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
            boxShadow: '0 4px 16px rgba(255, 255, 255, 0.1)',
            animation: 'fadeInScale 400ms cubic-bezier(0.16, 1, 0.3, 1) both',
          }}>
            <ShieldCheck size={22} color="#09090b" strokeWidth={2.2} aria-hidden="true" />
          </div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--text-bright)', letterSpacing: '-0.02em', marginBottom: 2 }}>
            CodeGuard
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>
            Static code compliance & autonomous repo healing
          </p>
        </div>

        {/* Login Card */}
        <div className="card hover-lift" style={{ padding: '28px 24px', textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-bright)', marginBottom: 4 }}>
            Sign In to CodeGuard
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', marginBottom: 20 }}>
            Authorize access via your GitHub developer account
          </p>

          <button
            onClick={() => signIn('github', { callbackUrl: '/dashboard' })}
            className="btn btn-primary hover-lift"
            style={{
              width: '100%',
              height: '38px',
              fontSize: '0.8125rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
            <span>Continue with GitHub</span>
          </button>

          <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="stagger-item" style={{ '--i': 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={12} color="var(--success)" aria-hidden="true" />
              <span>Tree-sitter AST Static Analysis</span>
            </div>
            <div className="stagger-item" style={{ '--i': 2, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
              <CheckCircle2 size={12} color="var(--success)" aria-hidden="true" />
              <span>Autonomous Docker-Verified PR Patches</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
