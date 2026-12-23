'use client';

import { LogOut, Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useUpdateSettings } from '@/lib/me';
import { PRIMARY_NAV, SETTINGS_NAV } from './nav';
import { useShell } from './shell-context';
import { useSignOut } from './use-sign-out';

/**
 * The command bar (⌘K). In Phase 1 it navigates and runs a few commands.
 * Quick capture arrives with tasks in Phase 2; natural-language requests arrive
 * with the assistant in Phase 3. It does not pretend to do either yet.
 */
export function CommandBar() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, setAssistantOpen } = useShell();
  const { setTheme } = useTheme();
  const updateSettings = useUpdateSettings();
  const { signOut } = useSignOut();

  function run(action: () => void) {
    setCommandOpen(false);
    action();
  }

  function chooseTheme(theme: 'system' | 'light' | 'dark') {
    setTheme(theme);
    updateSettings.mutate({ theme });
  }

  return (
    <CommandDialog
      open={commandOpen}
      onOpenChange={setCommandOpen}
      title="Command bar"
      description="Jump to a screen or run a command"
    >
      {/* cmdk's context provider: the input and list must be inside it. */}
      <Command>
        <CommandInput placeholder="Jump to…" />
        <CommandList>
          <CommandEmpty>
            Nothing matches. Capturing tasks and asking ORBIT from here arrive in later phases.
          </CommandEmpty>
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
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
