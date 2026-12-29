'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * CyberSentinelBackground
 * 21st.dev inspired interactive canvas background with enhanced +10% visual texture,
 * rich emerald-cyan holographic aura, and seamless glassmorphic blending.
 */
export default function CyberSentinelBackground({ defaultMode = 'eye' }) {
  const canvasRef = useRef(null);
  const [mode, setMode] = useState(defaultMode); // 'eye' | 'matrix' | 'off'
  const mouseRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0, active: false });
  const animFrameRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem('codeguard_sentinel_mode');
    if (saved) setMode(saved);
  }, []);

  const handleModeChange = (newMode) => {
    setMode(newMode);
    localStorage.setItem('codeguard_sentinel_mode', newMode);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || mode === 'off') return;

    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Initial mouse center
    mouseRef.current.x = width / 2;
    mouseRef.current.y = height / 2;
    mouseRef.current.targetX = width / 2;
    mouseRef.current.targetY = height / 2;

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e) => {
      mouseRef.current.targetX = e.clientX;
      mouseRef.current.targetY = e.clientY;
      mouseRef.current.active = true;
    };

    const handleMouseLeave = () => {
      mouseRef.current.targetX = width / 2;
      mouseRef.current.targetY = height / 3;
      mouseRef.current.active = false;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    // Generate background particles with richer count and slight cyan/emerald dual tones
    const particleCount = mode === 'eye' ? 55 : 85;
    const particles = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      radius: Math.random() * 1.8 + 0.8,
      alpha: Math.random() * 0.6 + 0.3,
      isCyan: Math.random() > 0.65,
    }));

    // Animation state
    let angleOuter = 0;
    let angleInner = 0;
    let angleMiddle = 0;
    let scanlineY = 0;
    let scanActive = true;
    let lastScanTime = Date.now();

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Smooth mouse interpolation (Lerp)
      mouseRef.current.x += (mouseRef.current.targetX - mouseRef.current.x) * 0.06;
      mouseRef.current.y += (mouseRef.current.targetY - mouseRef.current.y) * 0.06;

      const mX = mouseRef.current.x;
      const mY = mouseRef.current.y;

      // 1. Receding Cyber Horizon Grid (+10% contrast for crisp glass refraction)
      drawCyberGrid(ctx, width, height, mX, mY);

      // 2. Connected Particle Constellation with dual emerald/cyan tones
      drawParticles(ctx, particles, width, height, mX, mY);

      // 3. Cyber Sentinel AI Guardian Core (Robot Eye)
      if (mode === 'eye') {
        const eyeCenterX = width * 0.78;
        const eyeCenterY = Math.min(260, height * 0.28);
        drawSentinelEye(
          ctx,
          eyeCenterX,
          eyeCenterY,
          mX,
          mY,
          angleOuter,
          angleMiddle,
          angleInner
        );

        angleOuter += 0.004;
        angleMiddle -= 0.007;
        angleInner += 0.012;
      }

      // 4. Periodic AST Scanning Laser Sweep
      const now = Date.now();
      if (now - lastScanTime > 6500) {
        scanActive = true;
        scanlineY = 0;
        lastScanTime = now;
      }

      if (scanActive) {
        drawScanline(ctx, width, height, scanlineY);
        scanlineY += 5.0;
        if (scanlineY > height + 100) scanActive = false;
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [mode]);

  return (
    <>
      {/* Background Canvas Layer with +10% enhanced texture blending */}
      {mode !== 'off' && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            pointerEvents: 'none',
            zIndex: 0,
            opacity: mode === 'eye' ? 0.78 : 0.58, // +10% texture increase as requested
            transition: 'opacity 300ms ease',
          }}
        />
      )}

      {/* Floating HUD Sentinel Controller Pill (Bottom Right) */}
      <div
        style={{
          position: 'fixed',
          bottom: 18,
          right: 20,
          zIndex: 99,
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '5px 12px',
          borderRadius: 'var(--radius-full)',
          background: 'rgba(14, 14, 20, 0.82)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.7), 0 0 20px rgba(16, 185, 129, 0.2)',
          backdropFilter: 'blur(16px) saturate(180%)',
          WebkitBackdropFilter: 'blur(16px) saturate(180%)',
          fontSize: '0.6875rem',
          color: 'var(--text-secondary)',
          userSelect: 'none',
          transition: 'all 200ms ease',
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: mode === 'eye' ? '#10b981' : mode === 'matrix' ? '#38bdf8' : '#71717a',
            boxShadow: mode === 'eye' ? '0 0 10px #10b981' : mode === 'matrix' ? '0 0 10px #38bdf8' : 'none',
            display: 'inline-block',
          }}
        />
        <span style={{ fontWeight: 700, color: 'var(--text-bright)', letterSpacing: '0.04em' }}>
          SENTINEL:
        </span>
        <button
          onClick={() => handleModeChange(mode === 'eye' ? 'matrix' : mode === 'matrix' ? 'off' : 'eye')}
          className="hover-lift"
          style={{
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: 4,
            padding: '2px 8px',
            color: mode !== 'off' ? '#34d399' : 'var(--text-muted)',
            cursor: 'pointer',
            fontSize: '0.6875rem',
            fontWeight: 700,
            textTransform: 'uppercase',
          }}
          title="Click to toggle Sentinel Guardian Mode"
        >
          {mode === 'eye' ? 'Cyber Guardian Eye' : mode === 'matrix' ? 'Matrix Grid' : 'Offline'}
        </button>
      </div>
    </>
  );
}

// ---------------- CANVAS RENDER HELPERS ----------------

function drawCyberGrid(ctx, width, height, mX, mY) {
  const gridSize = 56;
  const perspectiveOffsetX = (mX - width / 2) * 0.035;
  const perspectiveOffsetY = (mY - height / 2) * 0.035;

  ctx.save();

  // Subtle ambient dual-color aura (emerald center-right, cyan left, soft violet depth)
  const auraGrad = ctx.createRadialGradient(
    width * 0.75, height * 0.3, 50,
    width * 0.75, height * 0.3, width * 0.65
  );
  auraGrad.addColorStop(0, 'rgba(16, 185, 129, 0.07)');
  auraGrad.addColorStop(0.4, 'rgba(56, 189, 248, 0.035)');
  auraGrad.addColorStop(0.8, 'rgba(129, 140, 248, 0.02)');
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, width, height);

  // Grid lines (+10% contrast for crisp glass refraction)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.lineWidth = 1;

  for (let x = (perspectiveOffsetX % gridSize); x < width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = (perspectiveOffsetY % gridSize); y < height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Soft edge vignette
  const vignette = ctx.createRadialGradient(
    width / 2, height / 2, 150,
    width / 2, height / 2, Math.max(width, height) * 0.75
  );
  vignette.addColorStop(0, 'rgba(7, 7, 9, 0)');
  vignette.addColorStop(1, 'rgba(7, 7, 9, 0.8)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawParticles(ctx, particles, width, height, mX, mY) {
  ctx.save();
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;

    if (p.x < 0) p.x = width;
    if (p.x > width) p.x = 0;
    if (p.y < 0) p.y = height;
    if (p.y > height) p.y = 0;

    // Draw particle with dual emerald/cyan color
    const color = p.isCyan ? `rgba(56, 189, 248, ${p.alpha * 0.85})` : `rgba(16, 185, 129, ${p.alpha * 0.85})`;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // Connect close particles with delicate filaments
    for (let j = i + 1; j < particles.length; j++) {
      const p2 = particles[j];
      const dx = p.x - p2.x;
      const dy = p.y - p2.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < 120) {
        ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - dist / 120) * 0.11})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    }

    // Connect to mouse if close
    const mDx = p.x - mX;
    const mDy = p.y - mY;
    const mDist = Math.sqrt(mDx * mDx + mDy * mDy);
    if (mDist < 150) {
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - mDist / 150) * 0.35})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(mX, mY);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSentinelEye(ctx, cx, cy, mX, mY, angleOuter, angleMiddle, angleInner) {
  ctx.save();

  const dx = mX - cx;
  const dy = mY - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const maxPupilOffset = 24;
  const pupilOffsetX = (dx / (dist || 1)) * Math.min(dist * 0.045, maxPupilOffset);
  const pupilOffsetY = (dy / (dist || 1)) * Math.min(dist * 0.045, maxPupilOffset);

  // 1. Ambient Sentinel Halo (Multi-ring radial aura)
  const haloGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, 160);
  haloGrad.addColorStop(0, 'rgba(16, 185, 129, 0.16)');
  haloGrad.addColorStop(0.4, 'rgba(56, 189, 248, 0.07)');
  haloGrad.addColorStop(0.8, 'rgba(129, 140, 248, 0.02)');
  haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 160, 0, Math.PI * 2);
  ctx.fill();

  // 2. Outer Rotating HUD Ring (Segmented)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleOuter);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.32)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 88, (i * Math.PI) / 2 + 0.18, ((i + 1) * Math.PI) / 2 - 0.18);
    ctx.stroke();
  }

  // Outer HUD Tick Marks (36 ticks)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    const len = i % 9 === 0 ? 9 : 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
    ctx.lineTo(Math.cos(a) * (92 + len), Math.sin(a) * (92 + len));
    ctx.stroke();
  }
  ctx.restore();

  // 3. Middle Rotating Reticle Ring (Cyan)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleMiddle);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 4. Inner Ring with Crosshairs
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleInner);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshairs
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Central Tracking Iris & Pupil (Robot Eye Core)
  const pupilX = cx + pupilOffsetX;
  const pupilY = cy + pupilOffsetY;

  // Iris Glow
  const irisGrad = ctx.createRadialGradient(pupilX, pupilY, 2, pupilX, pupilY, 20);
  irisGrad.addColorStop(0, '#ffffff');
  irisGrad.addColorStop(0.3, '#34d399');
  irisGrad.addColorStop(0.8, '#059669');
  irisGrad.addColorStop(1, 'rgba(5, 150, 105, 0)');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(pupilX, pupilY, 20, 0, Math.PI * 2);
  ctx.fill();

  // Solid Pupil Center
  ctx.fillStyle = '#064e3b';
  ctx.beginPath();
  ctx.arc(pupilX, pupilY, 7, 0, Math.PI * 2);
  ctx.fill();

  // Pupil Highlight Dot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pupilX - 2.5, pupilY - 2.5, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // 6. Delicate Tracking Laser Beam from Eye to Cursor
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(pupilX, pupilY);
  ctx.lineTo(mX, mY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Target Bracket at Cursor
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.strokeRect(mX - 8, mY - 8, 16, 16);

  ctx.restore();
}

function drawScanline(ctx, width, height, y) {
  ctx.save();
  const grad = ctx.createLinearGradient(0, y - 45, 0, y + 45);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
  grad.addColorStop(0.5, 'rgba(16, 185, 129, 0.16)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, y - 45, width, 90);

  // Sharp laser line center
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, y);
  ctx.lineTo(width, y);
  ctx.stroke();

  ctx.restore();
}
