'use client';

import { useTheme } from 'next-themes';
import { type ReactNode, useEffect, useRef } from 'react';
import { useMe } from '@/lib/me';
import { AssistantDock, AssistantSheet } from './assistant-panel';
import { CommandBar } from './command-bar';
import { MobileBottomNav, MobileTopBar } from './mobile-nav';
import { ShellProvider } from './shell-context';
import { Sidebar } from './sidebar';

/** Applies the theme saved in the user's settings once, when the signed-in area loads. */
function ThemeFromSettings() {
  const { settings } = useMe();
  const { setTheme } = useTheme();
  const applied = useRef(false);
  useEffect(() => {
    if (applied.current) return;
    applied.current = true;
    setTheme(settings.theme);
  }, [settings.theme, setTheme]);
  return null;
}

/**
 * The frame around every signed-in screen: navigation on the left, the page in a
 * comfortable reading column, the assistant on the right when open.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <ShellProvider>
      <ThemeFromSettings />
      <div className="flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar />
          <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-8 pb-28 sm:px-8 md:pt-14 md:pb-16">
            {children}
          </main>
        </div>
        <AssistantDock />
      </div>
      <MobileBottomNav />
      <AssistantSheet />
      <CommandBar />
    </ShellProvider>
  );
}
