import { formatDate } from '../../utils/format.js';

const LEVEL_BG = [
  'var(--heat-0)',
  'rgb(139 92 246 / 0.3)',
  'rgb(139 92 246 / 0.55)',
  'rgb(139 92 246 / 0.8)',
  'var(--primary)',
];
const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', ''];

function level(count, max) {
  if (!count) return 0;
  if (max <= 4) return Math.min(4, count);
  return Math.min(4, Math.ceil((count / max) * 4));
}

/** GitHub-style activity heatmap: 12 Monday-start week columns × 7 day rows, pure CSS Grid. */
export function Heatmap({ heatmap }) {
  const weeks = [];
  for (let i = 0; i < heatmap.days.length; i += 7) weeks.push(heatmap.days.slice(i, i + 7));
  const total = heatmap.days.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div className="scrollbar-thin overflow-x-auto pb-1">
        <div
          className="inline-grid grid-flow-col gap-1"
          style={{ gridTemplateRows: 'auto repeat(7, 14px)' }}
        >
          <span />
          {DAY_LABELS.map((l, i) => (
            <span key={i} className="pr-1.5 text-[10px] leading-[14px] text-subtle">
              {l}
            </span>
          ))}
          {weeks.map((w) => (
            <WeekColumn key={w[0].date} week={w} max={heatmap.max} />
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-subtle">
        <span>{total} tasks completed in the last 12 weeks</span>
        <span className="flex items-center gap-1">
          Less
          {LEVEL_BG.map((bg, i) => (
            <span key={i} className="size-3 rounded-[3px]" style={{ background: bg }} />
          ))}
          More
        </span>
      </div>
    </div>
  );
}

function WeekColumn({ week, max }) {
  const first = week[0].date;
  const showMonth = Number(first.slice(8)) <= 7;
  return (
    <>
      <span className="h-4 text-[10px] whitespace-nowrap text-subtle">
        {showMonth ? formatDate(first, { month: 'short' }) : ''}
      </span>
      {week.map((d) => (
        <span
          key={d.date}
          className="size-3.5 rounded-[3px]"
          style={{ background: d.future ? 'transparent' : LEVEL_BG[level(d.count, max)] }}
          title={
            d.future
              ? ''
              : `${formatDate(d.date, { weekday: 'short', month: 'short', day: 'numeric' })}: ${d.count} completed`
          }
          aria-label={d.future ? undefined : `${d.date}: ${d.count} tasks completed`}
        />
      ))}
    </>
  );
}
