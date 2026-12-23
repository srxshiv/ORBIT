'use client';

import { addDays, daysBetween, type StatsSummary } from '@orbit/contracts';
import { cn } from 'cn';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { longDate, shortDate } from '@/lib/dates';

const HEIGHT = 144;

/**
 * One column per day: its height is what was planned, the filled part what was
 * completed. Days without a plan are left empty, because no plan is not a plan of
 * zero. Plain markup: one chart of rectangles does not need a chart library.
 */
export function PlannedChart({ stats }: { stats: StatsSummary }) {
  const byDate = new Map(stats.days.map((day) => [day.date, day]));
  const dates = Array.from({ length: daysBetween(stats.from, stats.to) + 1 }, (_, index) =>
    addDays(stats.from, index),
  );
  const max = Math.max(1, ...stats.days.map((day) => day.planned));
  const height = (count: number) => (count / max) * HEIGHT;
  // Label the ends and the middle; the rest is in the tooltip and the table.
  const labelled = new Set([0, Math.floor((dates.length - 1) / 2), dates.length - 1]);

  return (
    <figure>
      <figcaption className="flex gap-4 pb-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-brand" /> Completed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] border border-faint" /> Planned, not completed
        </span>
      </figcaption>

      <div className="flex gap-3" aria-hidden>
        <div
          className="tabular flex w-4 flex-col justify-between text-right text-xs text-muted-foreground"
          style={{ height: HEIGHT }}
        >
          <span className="-translate-y-1/2">{max}</span>
          <span className="translate-y-1/2">0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex border-b" style={{ height: HEIGHT }}>
            {dates.map((date) => {
              const day = byDate.get(date);
              return (
                <Tooltip key={date}>
                  <TooltipTrigger
                    render={<div />}
                    className="group flex h-full min-w-0 flex-1 items-end justify-center"
                  >
                    {day && day.planned > 0 ? (
                      <div
                        className="flex w-full max-w-5 flex-col justify-end overflow-hidden rounded-t border border-b-0 border-faint group-hover:border-foreground"
                        style={{ height: height(day.planned), marginInline: 2 }}
                      >
                        <div className="bg-brand" style={{ height: height(day.completed) }} />
                      </div>
                    ) : null}
                  </TooltipTrigger>
                  <TooltipContent>
                    {shortDate(date)}:{' '}
                    {day ? `${day.completed} of ${day.planned} completed` : 'no plan'}
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
          <div className="flex pt-2">
            {dates.map((date, index) => (
              <span
                key={date}
                className={cn(
                  'flex min-w-0 flex-1 text-xs whitespace-nowrap text-muted-foreground',
                  index === 0
                    ? 'justify-start'
                    : index === dates.length - 1
                      ? 'justify-end'
                      : 'justify-center',
                )}
              >
                {labelled.has(index) ? shortDate(date) : null}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="pt-4 text-sm">
        <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">
          Show as a table
        </summary>
        <table className="tabular mt-3 w-full text-left">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Planned</th>
              <th className="py-1 text-right font-medium">Completed</th>
            </tr>
          </thead>
          <tbody className="divide-y border-t">
            {stats.days.map((day) => (
              <tr key={day.date}>
                <td className="py-1.5">{longDate(day.date)}</td>
                <td className="py-1.5 text-right">{day.planned}</td>
                <td className="py-1.5 text-right">{day.completed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
