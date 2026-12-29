'use client';

import { useRef, useState } from 'react';

/**
 * SpotlightCard
 * 21st.dev inspired card wrapper with a dynamic cursor-following spotlight glow.
 */
export default function SpotlightCard({
  children,
  className = '',
  style = {},
  spotlightColor = 'rgba(16, 185, 129, 0.12)',
  borderColor = 'rgba(255, 255, 255, 0.14)',
  hasBorderBeam = false,
  ...props
}) {
  const cardRef = useRef(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseEnter = () => {
    setOpacity(1);
  };

  const handleMouseLeave = () => {
    setOpacity(0);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`card spotlight-card ${hasBorderBeam ? 'border-beam-container' : ''} ${className}`}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderTop: `1px solid ${borderColor}`,
        ...style,
      }}
      {...props}
    >
      {/* 21st.dev Cursor-Tracking Spotlight Overlay */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          pointerEvents: 'none',
          opacity,
          transition: 'opacity 300ms ease',
          background: `radial-gradient(400px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 70%)`,
          zIndex: 1,
        }}
      />

      {/* Animated Top Border Beam */}
      {hasBorderBeam && (
        <div
          aria-hidden="true"
          className="border-beam"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(90deg, transparent, #10b981, #38bdf8, transparent)',
            zIndex: 2,
          }}
        />
      )}

      {/* Card Children Content (Above Spotlight Layer) */}
      <div style={{ position: 'relative', zIndex: 2, height: '100%' }}>
        {children}
      </div>
    </div>
  );
}
