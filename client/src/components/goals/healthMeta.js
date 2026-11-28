import { AlertTriangle, CheckCircle2, CircleDot, TrendingDown } from 'lucide-react';

export const HEALTH_META = {
  on_track: { label: 'On Track', tone: 'success', icon: CircleDot },
  at_risk: { label: 'At Risk', tone: 'warning', icon: AlertTriangle },
  behind: { label: 'Behind Schedule', tone: 'danger', icon: TrendingDown },
  completed: { label: 'Completed', tone: 'primary', icon: CheckCircle2 },
};
