import {
  CalendarDays,
  ChartColumn,
  ListTodo,
  type LucideIcon,
  Settings,
  Sun,
  Target,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** The five destinations (docs/11-UI-AND-DESIGN-SYSTEM.md §2). Keep this list short. */
export const PRIMARY_NAV: NavItem[] = [
  { href: '/today', label: 'Today', icon: Sun },
  { href: '/calendar', label: 'Calendar', icon: CalendarDays },
  { href: '/tasks', label: 'Tasks', icon: ListTodo },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/insights', label: 'Insights', icon: ChartColumn },
];

export const SETTINGS_NAV: NavItem = { href: '/settings', label: 'Settings', icon: Settings };

/** Whether a destination is the current one. A project belongs under Goals. */
export function isActive(pathname: string, href: string): boolean {
  if (href === '/goals' && pathname.startsWith('/projects/')) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}
