'use client';

import { Sparkles, X } from 'lucide-react';
import { Kbd } from '@/components/patterns/kbd';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useMediaQuery } from '@/lib/use-media-query';
import { useShell } from './shell-context';

/**
 * Honest placeholder content. The assistant is built in Phase 3
 * (docs/06-AI-ARCHITECTURE.md); until then the panel says so and does nothing else.
 */
function AssistantBody() {
  return (
    <div className="flex flex-1 flex-col justify-between gap-6 px-5 pb-5">
      <div className="space-y-4 pt-2">
        <div className="flex size-9 items-center justify-center rounded-md bg-brand-subtle text-brand">
          <Sparkles className="size-4" aria-hidden />
        </div>
        <div className="space-y-2">
          <p className="font-display text-xl leading-snug">The assistant is not here yet.</p>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This panel is where you will talk to ORBIT, next to whatever you are working on. It
            arrives after the workspace: first goals, tasks and your schedule, then an assistant
            that reads and changes them for you.
          </p>
        </div>
        <ul className="space-y-2 border-t pt-4 text-sm text-muted-foreground">
          <li>It will answer from your real records, not from guesses.</li>
          <li>It will ask before anything consequential.</li>
          <li>It will show you what it did, with undo.</li>
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">
        Open and close this panel with <Kbd>⌘J</Kbd>
      </p>
    </div>
  );
}

/** Wide enough to show the assistant beside the page instead of over it. */
const DOCK_QUERY = '(min-width: 80rem)';

/** Docked beside the page on wide screens. */
export function AssistantDock() {
  const { assistantOpen, setAssistantOpen } = useShell();
  const canDock = useMediaQuery(DOCK_QUERY);
  if (!assistantOpen || !canDock) return null;
  return (
    <aside
      aria-label="Assistant"
      className="sticky top-0 flex h-dvh w-[22rem] shrink-0 flex-col border-l bg-card"
    >
      <div className="flex h-14 items-center justify-between px-5">
        <h2 className="text-sm font-medium">Assistant</h2>
        <button
          type="button"
          aria-label="Close assistant"
          onClick={() => setAssistantOpen(false)}
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <AssistantBody />
    </aside>
  );
}

/** Slides over the page on screens too narrow to dock it. */
export function AssistantSheet() {
  const { assistantOpen, setAssistantOpen } = useShell();
  const canDock = useMediaQuery(DOCK_QUERY);
  // Only one presentation at a time: the dock on wide screens, the sheet otherwise.
  return (
    <Sheet open={assistantOpen && !canDock} onOpenChange={setAssistantOpen}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-sm">
        <SheetHeader>
          <SheetTitle>Assistant</SheetTitle>
          <SheetDescription className="sr-only">The ORBIT assistant panel</SheetDescription>
        </SheetHeader>
        <AssistantBody />
      </SheetContent>
    </Sheet>
  );
}
