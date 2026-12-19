'use client';

import { useEffect, useRef } from 'react';

export function DynamicBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width * 0.5, y: height * 0.25, active: false };

    const count = Math.min(54, Math.max(24, Math.floor((width * height) / 28000)));
    const nodes = Array.from({ length: count }).map(() => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: 1 + Math.random() * 1.4,
      accent: Math.random() < 0.28,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMove, { passive: true });

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]!;
        if (!reduced) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 0 || a.x > width) a.vx *= -1;
          if (a.y < 0 || a.y > height) a.vy *= -1;
        }

        // Subtle lines between close nodes
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]!;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            const alpha = (1 - dist / 135) * 0.14;
            ctx.strokeStyle =
              a.accent || b.accent
                ? `rgba(255, 75, 43, ${alpha})`
                : `rgba(232, 234, 237, ${alpha * 0.65})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }

        // Subtle attraction line to cursor
        if (mouse.active) {
          const md = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (md < 170) {
            const alpha = (1 - md / 170) * 0.28;
            ctx.strokeStyle = `rgba(255, 75, 43, ${alpha})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }

        ctx.fillStyle = a.accent ? 'rgba(255, 75, 43, 0.55)' : 'rgba(232, 234, 237, 0.25)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {/* Deep drifting crimson & slate ambient light fields */}
      <div className="kx-float-slow absolute -left-32 -top-40 h-[520px] w-[520px] rounded-full bg-[#FF4B2B]/[0.09] blur-[120px]" />
      <div
        className="kx-float-slow absolute -right-40 top-1/3 h-[460px] w-[460px] rounded-full bg-[#FF4B2B]/[0.06] blur-[130px]"
        style={{ animationDelay: '-3s' }}
      />
      <div className="absolute bottom-0 left-1/3 h-[380px] w-[520px] rounded-full bg-[#3DDC84]/[0.04] blur-[130px]" />

      {/* Interactive Telemetry Particle Mesh */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full opacity-80" />

      {/* Subtle vignette to frame content cleanly */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,transparent_25%,rgba(8,9,12,0.72)_100%)]" />
    </div>
  );
}
