import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CalendarRange, CheckCircle2, Loader2, ListTree, ScanSearch } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GoalForm } from '../components/goals/GoalForm.jsx';
import { RoadmapPreview } from '../components/goals/RoadmapPreview.jsx';
import { ErrorState } from '../components/ui/misc.jsx';
import { addDays, todayLocal } from '../utils/format.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { cn } from '../utils/cn.js';

const STEPS = [
  { icon: ScanSearch, label: 'Reading your goal and constraints' },
  { icon: ListTree, label: 'Drafting milestones and actionable tasks' },
  { icon: CalendarRange, label: 'Scheduling tasks around your daily time' },
];

function GeneratingState() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1600);
    return () => clearInterval(id);
  }, []);
  return (
    <div
      className="animate-fade-in mx-auto max-w-md rounded-xl border border-border bg-surface p-6"
      role="status"
      aria-live="polite"
    >
      <p className="text-sm font-medium">Building your roadmap…</p>
      <p className="mt-1 text-[13px] text-muted">This usually takes a few seconds.</p>
      <ol className="mt-5 space-y-3">
        {STEPS.map((s, i) => (
          <li
            key={s.label}
            className={cn(
              'flex items-center gap-2.5 text-[13px] transition-colors',
              i <= step ? 'text-fg' : 'text-subtle',
            )}
          >
            {i < step ? (
              <CheckCircle2 className="size-4 text-success" />
            ) : i === step ? (
              <Loader2 className="size-4 animate-spin text-primary" />
            ) : (
              <s.icon className="size-4" />
            )}
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function NewGoal() {
  useDocumentTitle('New goal');
  const { user } = useAuth();
  const navigate = useNavigate();
  const today = todayLocal(user?.timezone);
  const [phase, setPhase] = useState('form'); // form | generating | preview
  const [input, setInput] = useState({
    title: '',
    description: '',
    category: 'learning',
    targetDate: addDays(today, 29),
    dailyAvailableMinutes: user?.preferences?.defaultDailyMinutes ?? 60,
    experienceLevel: 'beginner',
    constraints: '',
  });
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const generate = async (values, regenerateHint) => {
    setError(null);
    setInput(values);
    if (regenerateHint === undefined) setPhase('generating');
    else setRegenerating(true);
    try {
      const res = await api.ai.generateRoadmap({
        ...values,
        ...(regenerateHint ? { regenerateHint } : {}),
      });
      setPreview(res);
      setPhase('preview');
      if (regenerateHint !== undefined) toast.success('Roadmap regenerated');
    } catch (err) {
      setError(err);
      setPhase(regenerateHint === undefined ? 'form' : 'preview');
    } finally {
      setRegenerating(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { goal } = await api.goals.create({
        ...input,
        summary: preview.summary,
        strategy: preview.strategy,
        aiSource: preview.source,
        milestones: preview.milestones.map((m) => ({
          title: m.title,
          description: m.description,
          tasks: m.tasks.map((t) => ({
            title: t.title,
            description: t.description,
            completionCriteria: t.completionCriteria,
            estimatedMinutes: Number(t.estimatedMinutes),
            priority: t.priority,
          })),
        })),
      });
      toast.success('Roadmap saved. Your first tasks are on Today.');
      navigate(`/goals/${goal.id}`, { replace: true });
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-xl font-medium tracking-tight">
          {phase === 'preview' ? 'Review your roadmap' : 'Create a goal'}
        </h1>
        <p className="mt-1 text-[13px] text-muted">
          {phase === 'preview'
            ? 'Edit anything before saving. Dates are assigned by GoalForge’s scheduler from your daily time — not guessed by AI.'
            : 'Describe your goal and constraints. GoalForge drafts milestones and tasks, then schedules them around your time.'}
        </p>
      </header>

      {error && (
        <div className="mb-4">
          <ErrorState error={error} />
        </div>
      )}

      {phase === 'form' && <GoalForm initial={input} today={today} onSubmit={(v) => generate(v)} />}
      {phase === 'generating' && <GeneratingState />}
      {phase === 'preview' && preview && (
        <RoadmapPreview
          preview={preview}
          goalInput={input}
          onChange={setPreview}
          onBack={() => setPhase('form')}
          onRegenerate={(hint) => generate(input, hint ?? '')}
          onSave={save}
          saving={saving}
          regenerating={regenerating}
        />
      )}
    </div>
  );
}
