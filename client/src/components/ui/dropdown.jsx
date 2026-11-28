import { DropdownMenu as M } from 'radix-ui';
import { cn } from '../../utils/cn.js';

export const Dropdown = M.Root;
export const DropdownTrigger = M.Trigger;

export function DropdownContent({ className, align = 'end', children, ...props }) {
  return (
    <M.Portal>
      <M.Content
        align={align}
        sideOffset={6}
        className={cn(
          'animate-fade-in z-50 min-w-44 rounded-lg border border-border bg-surface p-1 shadow-card',
          className,
        )}
        {...props}
      >
        {children}
      </M.Content>
    </M.Portal>
  );
}

export function DropdownItem({ className, icon: Icon, danger, children, ...props }) {
  return (
    <M.Item
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-[13px] text-fg outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-surface-2',
        danger && 'text-danger data-[highlighted]:bg-danger-soft',
        className,
      )}
      {...props}
    >
      {Icon && (
        <Icon className={cn('size-3.5', danger ? 'text-danger' : 'text-subtle')} aria-hidden />
      )}
      {children}
    </M.Item>
  );
}

export function DropdownLabel({ children }) {
  return (
    <M.Label className="px-2 py-1 text-[11px] font-medium tracking-wide text-subtle uppercase">
      {children}
    </M.Label>
  );
}

export function DropdownSeparator() {
  return <M.Separator className="my-1 h-px bg-border" />;
}
