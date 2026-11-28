import { cn } from '../../lib/utils';

export function Label({ className, ref, ...props }) {
  return (
    <label
      ref={ref}
      className={cn(
        'block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5 peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, type = 'text', error, icon: Icon, id, ref, ...props }) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
      )}
      <input
        id={id}
        ref={ref}
        type={type}
        aria-invalid={Boolean(error)}
        aria-describedby={error && id ? `${id}-error` : undefined}
        className={cn(
          'flex h-11 w-full rounded-lg border border-border bg-background px-3.5 py-2 text-base sm:text-sm text-foreground placeholder:text-muted-foreground/75 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ring-offset disabled:cursor-not-allowed disabled:opacity-50',
          Icon && 'pl-10',
          error && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        {...props}
      />
      {error && (
        <p
          id={id ? `${id}-error` : undefined}
          role="alert"
          className="mt-1.5 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function Select({ className, error, icon: Icon, id, children, ref, ...props }) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          size={16}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
      )}
      <select
        id={id}
        ref={ref}
        aria-invalid={Boolean(error)}
        aria-describedby={error && id ? `${id}-error` : undefined}
        className={cn(
          'flex h-11 w-full appearance-none rounded-lg border border-border bg-background px-3.5 pr-9 py-2 text-base sm:text-sm text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-ring-offset disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
          Icon && 'pl-10',
          error && 'border-destructive focus-visible:ring-destructive',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p
          id={id ? `${id}-error` : undefined}
          role="alert"
          className="mt-1.5 text-xs font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
