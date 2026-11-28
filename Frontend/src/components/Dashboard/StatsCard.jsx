import { cn } from '../../lib/utils';

const StatsCard = ({ icon: Icon, title, value, change, changeLabel, iconBg, iconColor }) => {
  return (
    <div className="rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:border-primary/40 hover:-translate-y-0.5 group">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            {title}
          </p>
          <h3 className="font-editorial text-3xl font-bold text-foreground tabular-nums mb-1.5">
            {value}
          </h3>
          <p className="text-xs font-semibold text-primary">
            {change}{' '}
            {changeLabel && (
              <span className="text-muted-foreground font-normal">{changeLabel}</span>
            )}
          </p>
        </div>

        <div
          className={cn(
            'size-10 rounded-lg border border-border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105',
            iconBg || 'bg-secondary'
          )}
        >
          <Icon size={18} className={iconColor || 'text-primary'} />
        </div>
      </div>
    </div>
  );
};

export default StatsCard;
