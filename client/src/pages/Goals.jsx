import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Target } from 'lucide-react';
import { api } from '../services/api.js';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useAuth } from '../context/AuthContext.jsx';
import { buttonVariants } from '../components/ui/button-variants.js';
import { EmptyState, ErrorState, Segmented } from '../components/ui/misc.jsx';
import { Skeleton } from '../components/ui/skeleton.jsx';
import { GoalCard } from '../components/goals/GoalCard.jsx';
import { todayLocal } from '../utils/format.js';

export default function Goals() {
  useDocumentTitle('Goals');
  const { user } = useAuth();
  const today = todayLocal(user?.timezone);
  const { data, error, loading, reload } = useApi(() => api.goals.list().then((r) => r.goals), []);
  const [tab, setTab] = useState('active');

  const counts = useMemo(() => {
    const c = { active: 0, completed: 0, archived: 0, all: data?.length ?? 0 };
    for (const g of data ?? []) c[g.status] += 1;
    return c;
  }, [data]);
  const shown = (data ?? []).filter((g) => tab === 'all' || g.status === tab);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-medium tracking-tight">Goals</h1>
          <p className="mt-1 text-[13px] text-muted">
            Every roadmap you’re working on, with live progress and health.
          </p>
        </div>
        <Link to="/goals/new" className={buttonVariants({ variant: 'primary' })}>
          <Plus /> New goal
        </Link>
      </header>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: 'Active', count: counts.active },
          { value: 'completed', label: 'Completed', count: counts.completed },
          { value: 'archived', label: 'Archived', count: counts.archived },
          { value: 'all', label: 'All', count: counts.all },
        ]}
      />

      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : shown.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((g) => (
            <GoalCard key={g.id} goal={g} today={today} />
          ))}
        </div>
      ) : (
        data && (
          <EmptyState
            icon={Target}
            className="rounded-xl border border-dashed border-border"
            title={data.length ? `No ${tab} goals` : 'No goals yet'}
            description={
              data.length
                ? 'Goals move here automatically as you complete or archive them.'
                : 'Describe something you want to achieve and GoalForge will turn it into a realistic, scheduled roadmap.'
            }
            action={
              <Link to="/goals/new" className={buttonVariants({ variant: 'primary' })}>
                <Plus /> Create your first goal
              </Link>
            }
          />
        )
      )}
    </div>
  );
}
