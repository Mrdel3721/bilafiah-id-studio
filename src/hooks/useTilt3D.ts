import { useMotionValue, useSpring, useTransform, MotionValue } from 'framer-motion';
import { useEffect, useRef } from 'react';

interface UseTilt3DOptions {
  maxTilt?: number;
  springConfig?: { stiffness: number; damping: number; mass: number };
}

interface Tilt3DResult {
  ref: React.RefObject<HTMLDivElement | null>;
  style: React.CSSProperties & { transform: { rotateX: MotionValue<number>; rotateY: MotionValue<number> }; transformStyle: 'preserve-3d'; transformPerspective: number };
  isFlat: { x: 0; y: 0 };
}

export function useTilt3D(options: UseTilt3DOptions = {}): Tilt3DResult {
  const { maxTilt = 12, springConfig = { stiffness: 220, damping: 22, mass: 0.8 } } = options;

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const springX = useSpring(x, springConfig);
  const springY = useSpring(y, springConfig);

  const rotateX = useTransform(springY, [-maxTilt, maxTilt], [maxTilt, -maxTilt]);
  const rotateY = useTransform(springX, [-maxTilt, maxTilt], [-maxTilt, maxTilt]);

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const deltaX = (e.clientX - centerX) / (rect.width / 2);
      const deltaY = (e.clientY - centerY) / (rect.height / 2);
      x.set(deltaX * maxTilt);
      y.set(deltaY * maxTilt);
    };

    const handleLeave = () => {
      x.set(0);
      y.set(0);
    };

    el.addEventListener('mousemove', handleMove);
    el.addEventListener('mouseleave', handleLeave);
    return () => {
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
    };
  }, [x, y, maxTilt]);

  const style = {
    transform: { rotateX, rotateY },
    transformStyle: 'preserve-3d' as const,
    transformPerspective: 1400,
  } as React.CSSProperties & { transform: { rotateX: MotionValue<number>; rotateY: MotionValue<number> }; transformStyle: 'preserve-3d'; transformPerspective: number };

  return {
    ref: cardRef,
    style,
    isFlat: { x: 0, y: 0 },
  };
}
