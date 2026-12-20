import { forwardRef, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export const GlassCard = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement> & { strong?: boolean }>(
  ({ className, strong = false, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'transition-colors duration-200',
        strong
          ? 'liquid-glass-strong shadow-liquid-elevated'
          : 'liquid-glass shadow-liquid-glass',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
);
GlassCard.displayName = 'GlassCard';

export const GlassButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; loading?: boolean }>(
  ({ className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center font-semibold rounded-2xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-champagne/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-50 disabled:cursor-not-allowed';
    const variants = {
      primary: 'bg-navy-deep text-white hover:bg-navy-elegant active:bg-navy-deep shadow-[0_4px_14px_rgba(11,25,44,0.22)] border border-white/10',
      secondary: 'bg-white/75 text-navy-deep hover:bg-white active:bg-white/90 shadow-[0_4px_14px_rgba(11,25,44,0.08)] ring-1 ring-slate-900/5 border border-white/90',
      ghost: 'bg-transparent text-navy-deep hover:bg-navy-deep/5 active:bg-navy-deep/10',
      danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 shadow-[0_4px_14px_rgba(220,38,38,0.28)]',
    };
    const sizes = {
      sm: 'px-3 py-1.5 text-sm gap-1.5',
      md: 'px-5 py-2.5 text-base gap-2',
      lg: 'px-7 py-3.5 text-lg gap-2.5',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
            <path className="opacity-75" d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
        )}
        {children}
      </button>
    );
  }
);
GlassButton.displayName = 'GlassButton';

export const GlassInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; icon?: ReactNode }>(
  ({ className, label, error, icon, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-sm font-medium text-navy-slate mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            className={cn(
              'apple-input',
              'disabled:bg-white/30 disabled:cursor-not-allowed',
              error ? 'border-red-400 focus:border-red-400 focus:ring-red-400/20' : '',
              icon ? 'pl-11' : '',
              className
            )}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? `${inputId}-error` : undefined}
            {...props}
          />
        </div>
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-sm text-red-600 flex items-center gap-1">
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
            {error}
          </p>
        )}
      </div>
    );
  }
);
GlassInput.displayName = 'GlassInput';

export const GlassSelect = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string; options: { value: string; label: string }[] }>(
  ({ className, label, error, options, id, ...props }, ref) => {
    const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="block text-sm font-medium text-navy-slate mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'apple-input appearance-none pr-10',
              'disabled:bg-white/30 disabled:cursor-not-allowed',
              error ? 'border-red-400 focus:border-red-400 focus:ring-red-400/20' : '',
              className
            )}
            aria-invalid={error ? 'true' : 'false'}
            {...props}
          >
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-navy-slate/50" aria-hidden="true">
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01-.02-1.06z" /></svg>
          </div>
        </div>
        {error && (
          <p className="mt-1.5 text-sm text-red-600">{error}</p>
        )}
      </div>
    );
  }
);
GlassSelect.displayName = 'GlassSelect';

export const GlassTextarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }>(
  ({ className, label, error, id, ...props }, ref) => {
    const textareaId = id || label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={textareaId} className="block text-sm font-medium text-navy-slate mb-1.5">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={cn(
            'apple-input resize-y min-h-[100px]',
            'disabled:bg-white/30 disabled:cursor-not-allowed',
            error ? 'border-red-400 focus:border-red-400 focus:ring-red-400/20' : '',
            className
          )}
          aria-invalid={error ? 'true' : 'false'}
          {...props}
        />
        {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
      </div>
    );
  }
);
GlassTextarea.displayName = 'GlassTextarea';

export const GlassBadge = ({ children, variant = 'default', className }: { children: ReactNode; variant?: 'default' | 'division' | 'success' | 'warning' | 'danger'; className?: string }) => {
  const variants = {
    default: 'bg-navy-deep/10 text-navy-elegant border border-navy-deep/10',
    division: 'bg-champagne/15 text-champagne-dark border border-champagne/20',
    success: 'bg-green-500/10 text-green-700 border border-green-500/20',
    warning: 'bg-amber-500/10 text-amber-700 border border-amber-500/20',
    danger: 'bg-red-500/10 text-red-700 border border-red-500/20',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border',
        variants[variant],
        className
      )}
    >
      {children}
    </span>
  );
};

interface GlassModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
}

export function GlassModal({ isOpen, onClose, title, description, children, size = 'md', showCloseButton = true }: GlassModalProps) {
  if (!isOpen) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
    full: 'max-w-[94vw]',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div
        className="absolute inset-0 bg-navy-deep/45 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={cn(
          'relative flex max-h-[90dvh] w-full flex-col overflow-hidden liquid-glass-strong rounded-t-[28px] sm:rounded-[28px]',
          'animate-in fade-in zoom-in-95 duration-200',
          sizes[size]
        )}
      >
        <div className="flex shrink-0 items-start justify-between border-b border-white/20 p-5">
          <div>
            <h2 id="modal-title" className="text-xl font-bold text-navy-deep">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-navy-slate">{description}</p>
            )}
          </div>
          {showCloseButton && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-navy-slate/50 hover:text-navy-deep hover:bg-white/50 transition-colors"
              aria-label="Tutup modal"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
