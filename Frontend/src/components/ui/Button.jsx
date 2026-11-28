import { cn, disabledClasses, focusRing } from '../../lib/utils';

const VARIANT_CLASSES = {
  primary:
    'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
  secondary:
    'bg-secondary text-secondary-foreground border border-border hover:bg-muted',
  outline:
    'border border-border bg-card text-foreground hover:bg-secondary hover:border-foreground/25',
  ghost:
    'text-muted-foreground hover:bg-secondary hover:text-foreground',
  destructive:
    'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  accent:
    'bg-accent text-accent-foreground hover:bg-accent/90',
  link:
    'text-primary underline-offset-4 hover:underline px-0 h-auto',
};

const SIZE_CLASSES = {
  sm: 'min-h-[36px] px-3 text-xs rounded-md gap-1.5',
  md: 'min-h-[44px] px-4 py-2 text-sm rounded-lg gap-2',
  lg: 'min-h-[44px] px-6 py-2.5 text-sm rounded-lg gap-2',
  icon: 'size-11 rounded-lg',
};

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ref,
  ...props
}) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap font-semibold transition-colors duration-150 select-none cursor-pointer',
        focusRing,
        disabledClasses,
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className
      )}
      {...props}
    />
  );
}
