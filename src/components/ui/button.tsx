import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00897b] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-60 cursor-pointer',
          variant === 'primary' &&
            'bg-[#00897b] text-white hover:bg-[#00796b] active:bg-[#00695c]',
          variant === 'outline' &&
            'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
          variant === 'ghost' && 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
          size === 'default' && 'h-11 px-4 py-2 text-sm',
          size === 'sm' && 'h-9 px-3 text-xs',
          size === 'lg' && 'h-12 px-6 text-base',
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
