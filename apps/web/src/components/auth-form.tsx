'use client';

import { signInSchema, signUpSchema } from '@orbit/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authClient } from '@/lib/auth-client';

type Mode = 'sign-in' | 'sign-up';
type FieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

const COPY = {
  'sign-in': {
    title: 'Welcome back.',
    subtitle: 'Sign in to pick up where you left off.',
    submit: 'Sign in',
    pending: 'Signing in…',
    switchText: 'New to ORBIT?',
    switchLink: 'Create an account',
    switchHref: '/sign-up',
  },
  'sign-up': {
    title: 'Set up your ORBIT.',
    subtitle: 'One account for your goals, your tasks and your days.',
    submit: 'Create account',
    pending: 'Creating account…',
    switchText: 'Already have an account?',
    switchLink: 'Sign in',
    switchHref: '/sign-in',
  },
} as const;

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const copy = COPY[mode];
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const values = Object.fromEntries(new FormData(event.currentTarget));

    // The same schemas the API uses, so mistakes are caught before a round trip.
    const parsed = (mode === 'sign-up' ? signUpSchema : signInSchema).safeParse(values);
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FieldErrors;
        errors[field] ??= issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setPending(true);

    const { error } =
      mode === 'sign-up'
        ? await authClient.signUp.email(
            parsed.data as { name: string; email: string; password: string },
          )
        : await authClient.signIn.email(parsed.data);

    if (error) {
      setPending(false);
      setFormError(
        error.status === 429
          ? 'Too many attempts. Wait a minute and try again.'
          : (error.message ?? 'Something went wrong. Try again.'),
      );
      return;
    }
    // The signed-in area sends new users to onboarding to confirm their timezone.
    router.replace('/today');
    router.refresh();
  }

  return (
    <div>
      <h1 className="font-display text-3xl leading-tight font-medium tracking-tight">
        {copy.title}
      </h1>
      <p className="pt-2 text-sm text-muted-foreground">{copy.subtitle}</p>

      <form onSubmit={onSubmit} noValidate className="space-y-4 pt-8">
        {mode === 'sign-up' ? (
          <Field label="Name" name="name" autoComplete="name" error={fieldErrors.name} autoFocus />
        ) : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={fieldErrors.email}
          autoFocus={mode === 'sign-in'}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
          error={fieldErrors.password}
          hint={mode === 'sign-up' ? 'At least 10 characters.' : undefined}
        />

        {formError ? (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? copy.pending : copy.submit}
        </Button>
      </form>

      <p className="pt-6 text-sm text-muted-foreground">
        {copy.switchText}{' '}
        <Link
          href={copy.switchHref}
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          {copy.switchLink}
        </Link>
      </p>
    </div>
  );
}

function Field({
  label,
  name,
  error,
  hint,
  ...input
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
} & React.ComponentProps<typeof Input>) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="h-9"
        {...input}
      />
      {error ? (
        <p id={`${name}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
