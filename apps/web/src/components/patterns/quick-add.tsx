'use client';

import { Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';

/** One line to type into. Clears at once; gives the text back if saving fails. */
export function QuickAdd({
  label,
  onAdd,
}: {
  label: string;
  onAdd: (title: string) => Promise<unknown>;
}) {
  const [title, setTitle] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = title.trim();
    if (!text) return;
    setTitle('');
    try {
      await onAdd(text);
    } catch {
      // The failure has been reported; keep what was typed unless something new was.
      setTitle((current) => current || text);
    }
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-3 py-2">
      <Plus className="size-4 shrink-0 text-faint" aria-hidden />
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={label}
        aria-label={label}
        maxLength={200}
        enterKeyHint="done"
        className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
      />
    </form>
  );
}
