'use client';

import type { Plan, PlanItem } from '@orbit/contracts';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useState } from 'react';
import { QuickAdd } from '@/components/patterns/quick-add';
import { Section } from '@/components/patterns/section';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { TaskList, TaskRow } from '@/components/workspace/task-row';
import { duration, plural } from '@/lib/dates';
import { actions, useChange } from '@/lib/workspace';

/** Today's list in its three states: not made yet, proposed for review, and accepted. */
export function Checklist({ plan, date }: { plan: Plan | null; date: string }) {
  const add = useChange(actions.addToPlan);
  const quickAdd = (
    <QuickAdd
      label="Add something to today"
      onAdd={(title) => add.mutateAsync({ date, item: { title } })}
    />
  );
  if (plan?.status === 'proposed') return <Review plan={plan} quickAdd={quickAdd} />;
  if (plan) return <Accepted plan={plan} quickAdd={quickAdd} />;
  return <NoPlan date={date} quickAdd={quickAdd} />;
}

function NoPlan({ date, quickAdd }: { date: string; quickAdd: React.ReactNode }) {
  const generate = useChange(actions.generatePlan);
  return (
    <Section title="Today's list">
      <p className="max-w-prose pb-4 text-sm leading-relaxed text-muted-foreground">
        ORBIT can propose a list from what is due, what is left over and the time your calendar
        leaves. You review it before anything changes. Or write your own below.
      </p>
      <Button onClick={() => generate.mutate(date)} disabled={generate.isPending}>
        {generate.isPending ? 'Planning…' : 'Plan my day'}
      </Button>
      <div className="pt-3">{quickAdd}</div>
    </Section>
  );
}

/** How the time was worked out, in one line. */
function capacityText({ capacity, items }: Plan): string {
  const total = items.reduce((sum, item) => sum + item.plannedMinutes, 0);
  if (capacity.workingMinutes === 0) {
    return 'Today is a day off, so only what you tied to today is proposed.';
  }
  const parts = [`${duration(capacity.workingMinutes)} of working time`];
  if (capacity.eventMinutes > 0) parts.push(`${duration(capacity.eventMinutes)} in events`);
  if (capacity.slackMinutes > 0) parts.push(`${duration(capacity.slackMinutes)} kept free`);
  return `${duration(total)} planned of ${duration(capacity.availableMinutes)} available (${parts.join(', less ')}).`;
}

function Review({ plan, quickAdd }: { plan: Plan; quickAdd: React.ReactNode }) {
  const accept = useChange(actions.acceptPlan);
  const generate = useChange(actions.generatePlan);
  const remove = useChange(actions.removeFromPlan);
  const add = useChange(actions.addToPlan);
  const { date } = plan;
  const assumed = plan.items.filter((item) => item.estimateAssumed).length;

  return (
    <Section title="Proposed for today" description={capacityText(plan)}>
      {plan.items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground">
          Nothing is due, left over or scheduled. Add something below if you like.
        </p>
      ) : (
        <TaskList>
          {plan.items.map((item) => (
            <TaskRow
              key={item.id}
              task={item.task}
              today={date}
              detail={<span>{item.reasonText}</span>}
              trailing={
                <button
                  type="button"
                  aria-label={`Leave out ${item.task.title}`}
                  title="Leave out"
                  disabled={remove.isPending}
                  onClick={() => remove.mutate({ date, itemId: item.id })}
                  className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <X className="size-4" aria-hidden />
                </button>
              }
            />
          ))}
        </TaskList>
      )}
      {quickAdd}
      {assumed > 0 ? (
        <p className="pt-1 text-xs text-muted-foreground">
          {plural(assumed, 'task')} had no estimate, so your default length was assumed.
        </p>
      ) : null}

      {plan.leftOut.length > 0 ? (
        <div className="pt-6">
          <h3 className="pb-1 text-xs font-medium text-muted-foreground">Left out</h3>
          <ul className="divide-y" aria-label="Left out">
            {plan.leftOut.map(({ task, reasonText }) => (
              <li key={task.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{task.title}</p>
                  <p className="text-xs text-muted-foreground">{reasonText}</p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={add.isPending}
                  onClick={() => add.mutate({ date, item: { taskId: task.id } })}
                >
                  Include
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2 pt-6">
        <Button onClick={() => accept.mutate(date)} disabled={accept.isPending}>
          {accept.isPending ? 'Accepting…' : 'Accept plan'}
        </Button>
        <Button
          variant="ghost"
          onClick={() => generate.mutate(date)}
          disabled={generate.isPending || accept.isPending}
        >
          Propose again
        </Button>
      </div>
    </Section>
  );
}

function Accepted({ plan, quickAdd }: { plan: Plan; quickAdd: React.ReactNode }) {
  const remove = useChange(actions.removeFromPlan);
  const order = useChange(actions.orderPlan);
  const [explained, setExplained] = useState<string | null>(null);
  const { date } = plan;
  const shown = plan.items.filter((item) => item.state !== 'deferred');
  const deferred = plan.items.length - shown.length;
  const done = shown.filter((item) => item.state === 'completed').length;

  /** Swaps an item with its visible neighbour, leaving deferred items where they are. */
  function move(item: PlanItem, by: -1 | 1) {
    const other = shown[shown.indexOf(item) + by];
    if (!other) return;
    const swap = new Map([
      [item.id, other.id],
      [other.id, item.id],
    ]);
    order.mutate({ date, ids: plan.items.map(({ id }) => swap.get(id) ?? id) });
  }

  return (
    <Section
      title="Today's list"
      aside={
        shown.length > 0 ? (
          <span className="tabular text-xs text-muted-foreground" data-testid="list-count">
            {done} of {shown.length} done
          </span>
        ) : undefined
      }
    >
      <TaskList>
        {shown.map((item, index) => (
          <TaskRow
            key={item.id}
            task={item.task}
            today={date}
            hideToday
            detail={
              explained === item.id ? (
                <span className="text-foreground">{item.reasonText}</span>
              ) : undefined
            }
            trailing={
              item.state === 'planned' ? (
                <span className="flex shrink-0 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                  <MoveButton
                    label={`Move ${item.task.title} up`}
                    disabled={index === 0 || order.isPending}
                    onClick={() => move(item, -1)}
                    icon={ChevronUp}
                  />
                  <MoveButton
                    label={`Move ${item.task.title} down`}
                    disabled={index === shown.length - 1 || order.isPending}
                    onClick={() => move(item, 1)}
                    icon={ChevronDown}
                  />
                </span>
              ) : null
            }
            menu={
              <>
                <DropdownMenuItem
                  onClick={() => setExplained(explained === item.id ? null : item.id)}
                >
                  Why is this here?
                </DropdownMenuItem>
                {item.state === 'planned' ? (
                  <DropdownMenuItem onClick={() => remove.mutate({ date, itemId: item.id })}>
                    Take off today
                  </DropdownMenuItem>
                ) : null}
              </>
            }
          />
        ))}
      </TaskList>
      {quickAdd}
      {deferred > 0 ? (
        <p className="pt-1 text-xs text-muted-foreground">
          {plural(deferred, 'task')} moved to another day.
        </p>
      ) : null}
    </Section>
  );
}

function MoveButton({
  label,
  disabled,
  onClick,
  icon: Icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: typeof ChevronUp;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-30"
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}
