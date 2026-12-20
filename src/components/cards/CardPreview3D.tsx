import { useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Employee } from '@/types';
import { IDCardFront } from '@/components/cards/IDCardFront';
import { IDCardBack } from '@/components/cards/IDCardBack';
import { useTilt3D } from '@/hooks/useTilt3D';
import type { TravelIdentity } from '@/lib/travelIdentity';
import { cn } from '@/utils/cn';

interface CardPreview3DProps {
  employee: Employee;
  showBack: boolean;
  className?: string;
  logoUrl?: string;
  travelIdentity?: TravelIdentity;
}

export function CardPreview3D({ employee, showBack, className, logoUrl, travelIdentity }: CardPreview3DProps) {
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);

  // 3D tilt for front
  const frontTilt = useTilt3D({ maxTilt: 8, springConfig: { stiffness: 200, damping: 20, mass: 0.7 } });
  // 3D tilt for back
  const backTilt = useTilt3D({ maxTilt: 8, springConfig: { stiffness: 200, damping: 20, mass: 0.7 } });

  const containerRef = useRef<HTMLDivElement>(null);

  // Sync perspective container
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.style.perspective = '1400px';
    }
  }, []);

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full perspective-1400', className)}
      style={{ aspectRatio: '54/85.6', maxWidth: '380px' }}
    >
      <AnimatePresence mode="wait">
        {!showBack && (
          <motion.div
            key="front"
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: -90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 22, duration: 0.5 }}
            style={{
              transformStyle: 'preserve-3d',
              backfaceVisibility: 'hidden',
              position: 'absolute',
              width: '100%',
              height: '100%',
              willChange: 'transform',
            }}
            className="transform-gpu will-change-transform"
          >
            <div
              ref={(el) => {
                if (el) {
                  frontTilt.ref.current = el;
                  frontRef.current = el;
                }
              }}
              style={{
                ...frontTilt.style,
                transformStyle: 'preserve-3d',
                backfaceVisibility: 'hidden',
              }}
              className="w-full h-full transform-gpu will-change-transform"
            >
              <IDCardFront employee={employee} isPreview logoUrl={logoUrl} />
            </div>
          </motion.div>
        )}
        {showBack && (
          <motion.div
            key="back"
            initial={{ rotateY: -90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 90, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 22, duration: 0.5 }}
            style={{
              transformStyle: 'preserve-3d',
              backfaceVisibility: 'hidden',
              position: 'absolute',
              width: '100%',
              height: '100%',
              willChange: 'transform',
            }}
            className="transform-gpu will-change-transform"
          >
            <div
              ref={(el) => {
                if (el) {
                  backTilt.ref.current = el;
                  backRef.current = el;
                }
              }}
              style={{
                ...backTilt.style,
                transformStyle: 'preserve-3d',
                backfaceVisibility: 'hidden',
              }}
              className="w-full h-full transform-gpu will-change-transform"
            >
              <IDCardBack employee={employee} isPreview travelIdentity={travelIdentity} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
