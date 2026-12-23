'use client';

import { cn } from 'cn';
import { Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PRIMARY_NAV, SETTINGS_NAV } from './nav';
import { OrbitMark } from './orbit-mark';
import { useShell } from './shell-context';

/** Phone layout: a slim top bar and a bottom navigation bar. Hidden from tablet width up. */
export function MobileTopBar() {
  const { setCommandOpen, toggleAssistant } = useShell();
  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b bg-background/90 px-4 backdrop-blur md:hidden">
      <Link href="/today" className="flex items-center gap-2 outline-none">
        <OrbitMark className="size-5" />
        <span className="text-sm font-semibold tracking-[0.18em]">ORBIT</span>
      </Link>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Search"
          onClick={() => setCommandOpen(true)}
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Search className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Assistant"
          onClick={toggleAssistant}
          className="flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Sparkles className="size-4" aria-hidden />
        </button>
      </div>
    </header>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const items = [...PRIMARY_NAV.slice(0, 4), SETTINGS_NAV];
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-w-0 flex-1 flex-col items-center gap-1 py-2 text-[0.68rem] outline-none',
              active ? 'font-medium text-foreground' : 'text-muted-foreground',
            )}
          >
            <item.icon className={cn('size-5', active && 'text-brand')} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
