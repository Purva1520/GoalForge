import { useEffect } from 'react';

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · GoalForge` : 'GoalForge — Turn ambitions into actions';
  }, [title]);
}
