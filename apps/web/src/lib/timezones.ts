/** The timezone the browser reports, or null if it cannot tell. Never a guess. */
export function detectTimezone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** Every IANA timezone the browser knows, for the picker. */
export function listTimezones(): string[] {
  try {
    const zones = Intl.supportedValuesOf('timeZone');
    return zones.includes('UTC') ? zones : ['UTC', ...zones];
  } catch {
    return ['UTC'];
  }
}

/** "Asia/Kolkata" → "Asia / Kolkata"; underscores become spaces. */
export function formatTimezone(zone: string): string {
  return zone.replaceAll('_', ' ').replaceAll('/', ' / ');
}

/** The current wall-clock time in a zone, for confirming a choice by eye. */
export function currentTimeIn(zone: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: zone,
      hour: 'numeric',
      minute: '2-digit',
      weekday: 'short',
    }).format(new Date());
  } catch {
    return '';
  }
}
