'use client';

import { cn } from 'cn';
import { LogOut, Search, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Kbd } from '@/components/patterns/kbd';
import { useMe } from '@/lib/me';
import { type NavItem, PRIMARY_NAV, SETTINGS_NAV } from './nav';
import { OrbitMark } from './orbit-mark';
import { useShell } from './shell-context';
import { useSignOut } from './use-sign-out';

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors outline-none',
        'focus-visible:ring-3 focus-visible:ring-ring/50',
        active
          ? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
          : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
      )}
    >
      <item.icon
        className={cn('size-4 shrink-0', active ? 'text-brand' : 'opacity-70')}
        aria-hidden
      />
      {item.label}
    </Link>
  );
}

function RailButton({
  icon: Icon,
  label,
  hint,
  onClick,
}: {
  icon: typeof Search;
  label: string;
  hint?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-8 w-full items-center gap-2.5 rounded-md px-2.5 text-sm text-sidebar-foreground transition-colors outline-none hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icon className="size-4 shrink-0 opacity-70" aria-hidden />
      <span className="flex-1 text-left">{label}</span>
      {hint ? <Kbd>{hint}</Kbd> : null}
    </button>
  );
}

/** Desktop and tablet navigation. On phones the bottom bar replaces it. */
export function Sidebar() {
  const pathname = usePathname();
  const { user } = useMe();
  const { setCommandOpen, toggleAssistant } = useShell();
  const { signOut, pending } = useSignOut();

  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="flex h-14 items-center gap-2 px-4">
        <OrbitMark className="size-5 text-sidebar-primary" />
        <span className="text-sm font-semibold tracking-[0.18em]">ORBIT</span>
      </div>

      <div className="space-y-0.5 px-2 pb-2">
        <RailButton icon={Search} label="Search" hint="⌘K" onClick={() => setCommandOpen(true)} />
        <RailButton icon={Sparkles} label="Assistant" hint="⌘J" onClick={toggleAssistant} />
      </div>

      <nav
        aria-label="Main"
        className="flex-1 space-y-0.5 overflow-y-auto border-t border-sidebar-border px-2 pt-2"
      >
        {PRIMARY_NAV.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-sidebar-border p-2">
        <NavLink item={SETTINGS_NAV} pathname={pathname} />
        <div className="flex items-center gap-2 px-2.5 pt-2 pb-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" data-testid="sidebar-user-name">
              {user.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            disabled={pending}
            aria-label="Sign out"
            title="Sign out"
            className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}
