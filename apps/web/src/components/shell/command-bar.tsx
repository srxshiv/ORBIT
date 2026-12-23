'use client';

import { LogOut, Monitor, Moon, Plus, Sparkles, Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useUpdateSettings } from '@/lib/me';
import { actions, useChange } from '@/lib/workspace';
import { PRIMARY_NAV, SETTINGS_NAV } from './nav';
import { useShell } from './shell-context';
import { useSignOut } from './use-sign-out';

/** Matches whole typed text, not scattered letters, so a new task is not mistaken for a command. */
const matches = (value: string, search: string) =>
  value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0;

/**
 * The command bar (⌘K): jump to a screen, run a command, or type a task to capture it
 * into the inbox from anywhere. Natural-language requests arrive with the assistant
 * in Phase 3; until then, typed text is only ever a task title.
 */
export function CommandBar() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, setAssistantOpen } = useShell();
  const { setTheme } = useTheme();
  const updateSettings = useUpdateSettings();
  const { signOut } = useSignOut();
  const [text, setText] = useState('');
  const capture = useChange(actions.createTask);
  const title = text.trim();

  function setOpen(open: boolean) {
    setCommandOpen(open);
    if (!open) setText('');
  }

  function run(action: () => void) {
    setOpen(false);
    action();
  }

  function chooseTheme(theme: 'system' | 'light' | 'dark') {
    setTheme(theme);
    updateSettings.mutate({ theme });
  }

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={setOpen}
      title="Command bar"
      description="Jump to a screen, run a command or add a task"
    >
      {/* cmdk's context provider: the input and list must be inside it. */}
      <Command filter={matches}>
        <CommandInput
          placeholder="Jump to… or type a task"
          value={text}
          onValueChange={setText}
          maxLength={200}
        />
        <CommandList>
          <CommandGroup heading="Go to">
            {[...PRIMARY_NAV, SETTINGS_NAV].map((item) => (
              <CommandItem key={item.href} onSelect={() => run(() => router.push(item.href))}>
                <item.icon aria-hidden />
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Commands">
            <CommandItem onSelect={() => run(() => setAssistantOpen(true))}>
              <Sparkles aria-hidden />
              Open assistant
            </CommandItem>
            <CommandItem onSelect={() => run(() => chooseTheme('light'))}>
              <Sun aria-hidden />
              Use light theme
            </CommandItem>
            <CommandItem onSelect={() => run(() => chooseTheme('dark'))}>
              <Moon aria-hidden />
              Use dark theme
            </CommandItem>
            <CommandItem onSelect={() => run(() => chooseTheme('system'))}>
              <Monitor aria-hidden />
              Follow system theme
            </CommandItem>
            <CommandItem onSelect={() => run(() => void signOut())}>
              <LogOut aria-hidden />
              Sign out
            </CommandItem>
          </CommandGroup>
          {title ? (
            // Always offered, after anything that matches what was typed.
            <CommandGroup heading="Capture" forceMount>
              <CommandItem
                forceMount
                value="capture-task"
                onSelect={() =>
                  run(() =>
                    capture.mutate(
                      { title, priority: 0 },
                      { onSuccess: () => toast.success(`Added “${title}” to your inbox`) },
                    ),
                  )
                }
              >
                <Plus aria-hidden />
                <span className="truncate">Add task “{title}”</span>
              </CommandItem>
            </CommandGroup>
          ) : null}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
