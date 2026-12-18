import { iconPaths, iconStroke, type IconName } from './icons.ts';

export function Icon({ name, label, className }: { name: IconName; className?: string; label?: string }) {
  return <svg className={className} viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={iconStroke}
    strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label}>
    <path d={iconPaths[name]} />
  </svg>;
}
