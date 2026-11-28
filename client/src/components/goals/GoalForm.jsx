import { useState } from 'react';
import { ArrowRight, Wand2 } from 'lucide-react';
import { Button } from '../ui/button.jsx';
import { Field, Input, Select, Textarea } from '../ui/input.jsx';
import { Segmented } from '../ui/misc.jsx';
import { CATEGORIES, EXPERIENCE, TEMPLATES } from '../../utils/constants.js';
import { addDays, diffDays, formatDate, formatMinutes } from '../../utils/format.js';
import { cn } from '../../utils/cn.js';

const DEADLINE_PRESETS = [14, 30, 60, 90];
const MINUTE_PRESETS = [30, 60, 90, 120];

function validateGoal(v, today) {
  const e = {};
  if (v.title.trim().length < 3) e.title = 'Give your goal a short title (3+ characters).';
  if (!v.targetDate) e.targetDate = 'Pick a target date.';
  else if (v.targetDate < today) e.targetDate = 'The target date must be today or later.';
  const m = Number(v.dailyAvailableMinutes);
  if (!Number.isInteger(m) || m < 10 || m > 720)
    e.dailyAvailableMinutes = 'Between 10 and 720 minutes.';
  return e;
}

export function GoalForm({ initial, today, onSubmit, busy }) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState({});
  const [template, setTemplate] = useState(null);
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e?.target ? e.target.value : e }));

  const applyTemplate = (t) => {
    setTemplate(t.id);
    const { days, ...rest } = t.values;
    setV((s) => ({ ...s, ...rest, targetDate: addDays(today, days) }));
    setErrors({});
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = validateGoal(v, today);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit({ ...v, dailyAvailableMinutes: Number(v.dailyAvailableMinutes) });
  };

  const days = v.targetDate && v.targetDate >= today ? diffDays(today, v.targetDate) + 1 : 0;
  const budget = days * (Number(v.dailyAvailableMinutes) || 0);

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <section aria-labelledby="templates-heading">
        <h2 id="templates-heading" className="mb-2 text-xs font-medium text-muted">
          Start from a template{' '}
          <span className="font-normal text-subtle">(optional — you can edit everything)</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => applyTemplate(t)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors',
                template === t.id
                  ? 'border-primary bg-primary-soft text-fg'
                  : 'border-border bg-surface text-muted hover:border-border-strong hover:text-fg',
              )}
            >
              <t.icon className="size-3.5" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-5 rounded-xl border border-border bg-surface p-5">
        <Field label="What do you want to achieve?" htmlFor="title" error={errors.title}>
          <Input
            id="title"
            placeholder="e.g. Master data structures and algorithms in 60 days"
            value={v.title}
            onChange={set('title')}
            aria-invalid={Boolean(errors.title)}
            maxLength={140}
            autoFocus
          />
        </Field>
        <Field
          label="Describe it"
          htmlFor="description"
          optional
          hint="What does success look like? The more specific, the better the plan."
        >
          <Textarea
            id="description"
            value={v.description}
            onChange={set('description')}
            maxLength={2000}
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Category" htmlFor="category">
            <Select id="category" value={v.category} onChange={set('category')}>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Experience level">
            <Segmented
              value={v.experienceLevel}
              onChange={set('experienceLevel')}
              options={EXPERIENCE}
              className="w-fit"
            />
          </Field>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Target completion date" htmlFor="targetDate" error={errors.targetDate}>
            <Input
              id="targetDate"
              type="date"
              min={today}
              value={v.targetDate}
              onChange={set('targetDate')}
              aria-invalid={Boolean(errors.targetDate)}
            />
            <div className="flex flex-wrap gap-1.5">
              {DEADLINE_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setV((s) => ({ ...s, targetDate: addDays(today, d - 1) }))}
                  className="rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted hover:border-border-strong hover:text-fg"
                >
                  {d} days
                </button>
              ))}
            </div>
          </Field>
          <Field
            label="Daily time available (minutes)"
            htmlFor="daily"
            error={errors.dailyAvailableMinutes}
          >
            <Input
              id="daily"
              type="number"
              min={10}
              max={720}
              step={5}
              value={v.dailyAvailableMinutes}
              onChange={set('dailyAvailableMinutes')}
              aria-invalid={Boolean(errors.dailyAvailableMinutes)}
            />
            <div className="flex flex-wrap gap-1.5">
              {MINUTE_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setV((s) => ({ ...s, dailyAvailableMinutes: m }))}
                  className={cn(
                    'rounded-md border px-1.5 py-0.5 text-[11px]',
                    Number(v.dailyAvailableMinutes) === m
                      ? 'border-primary text-fg'
                      : 'border-border text-muted hover:border-border-strong hover:text-fg',
                  )}
                >
                  {formatMinutes(m)}
                </button>
              ))}
            </div>
          </Field>
        </div>

        <Field
          label="Constraints"
          htmlFor="constraints"
          optional
          hint="Anything the plan should respect — weekends off, preferred resources, existing commitments."
        >
          <Textarea
            id="constraints"
            rows={2}
            value={v.constraints}
            onChange={set('constraints')}
            maxLength={1000}
          />
        </Field>
      </div>

      <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-xs text-subtle">
          {days > 0 ? (
            <>
              {days} days × {v.dailyAvailableMinutes || 0} min ={' '}
              <span className="font-medium text-muted">{formatMinutes(budget)}</span> of planned
              time until {formatDate(v.targetDate)}.
            </>
          ) : (
            'Set a deadline and daily time to see your time budget.'
          )}
        </p>
        <Button type="submit" variant="primary" size="lg" loading={busy}>
          <Wand2 /> Generate roadmap <ArrowRight />
        </Button>
      </div>
    </form>
  );
}
