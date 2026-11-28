import { Tooltip as T } from 'radix-ui';

export const TooltipProvider = T.Provider;

export function Tooltip({ content, children, side = 'top' }) {
  if (!content) return children;
  return (
    <T.Root delayDuration={250}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className="animate-fade-in z-50 max-w-64 rounded-md border border-border bg-surface-2 px-2 py-1 text-xs text-fg shadow-card"
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
