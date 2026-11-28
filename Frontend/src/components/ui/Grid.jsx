import { cn } from '../../lib/utils';

const GRID_COLS = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

const GRID_GAP = {
  sm: 'gap-3',
  md: 'gap-5',
  lg: 'gap-6',
};

export function Grid({ className, cols = 3, gap = 'md', children, ...props }) {
  return (
    <div
      className={cn(
        'grid',
        GRID_COLS[cols] || GRID_COLS[3],
        GRID_GAP[gap] || GRID_GAP.md,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

const CONTAINER_SIZES = {
  sm: 'max-w-2xl',
  md: 'max-w-4xl',
  lg: 'max-w-6xl',
  xl: 'max-w-7xl',
  full: 'max-w-full',
};

export function Container({ className, size = 'xl', children, ...props }) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 sm:px-6 lg:px-8',
        CONTAINER_SIZES[size] || CONTAINER_SIZES.xl,
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
