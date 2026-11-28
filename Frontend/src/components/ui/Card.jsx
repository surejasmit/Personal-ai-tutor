import { cn } from '../../lib/utils';

export function Card({ className, ref, ...props }) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-xl border border-border bg-card text-card-foreground shadow-xs transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ref, ...props }) {
  return (
    <div
      ref={ref}
      className={cn('flex flex-col space-y-1.5 p-6', className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ref, ...props }) {
  return (
    <h3
      ref={ref}
      className={cn('text-lg font-bold leading-snug tracking-tight text-card-foreground', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ref, ...props }) {
  return (
    <p
      ref={ref}
      className={cn('text-sm text-muted-foreground leading-relaxed', className)}
      {...props}
    />
  );
}

export function CardContent({ className, ref, ...props }) {
  return (
    <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
  );
}

export function CardFooter({ className, ref, ...props }) {
  return (
    <div
      ref={ref}
      className={cn('flex items-center p-6 pt-0', className)}
      {...props}
    />
  );
}
