import { signInFormSchema, type SignInFormInput } from '@sa/contracts';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { zodFormResolver } from '../lib/form';
import { getBrowserSupabase } from '../lib/supabase';
import { useSession } from '../lib/session';

export function SignInPage() {
  const navigate = useNavigate();
  const { configured } = useSession();
  const [formError, setFormError] = useState('');
  const form = useForm<SignInFormInput>({
    resolver: zodFormResolver(signInFormSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: SignInFormInput) {
    setFormError('');
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setFormError('Sign-in is not configured.');
      return;
    }
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setFormError(error.message);
      return;
    }
    navigate('/app');
  }

  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-4xl text-pine-deep">Sign in</h1>
      <p className="mt-4 leading-relaxed text-ink/75">
        Reseller, admin, and warehouse accounts use this page. Each person only sees the tools their role allows.
      </p>
      <form className="mt-8 space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <label className="block text-sm">
          Email
          <input
            type="email"
            autoComplete="email"
            className="field mt-1"
            {...form.register('email')}
          />
          {form.formState.errors.email ? (
            <span className="mt-1 block text-clay">{form.formState.errors.email.message}</span>
          ) : null}
        </label>
        <label className="block text-sm">
          Password
          <input
            type="password"
            autoComplete="current-password"
            className="field mt-1"
            {...form.register('password')}
          />
          {form.formState.errors.password ? (
            <span className="mt-1 block text-clay">{form.formState.errors.password.message}</span>
          ) : null}
        </label>
        {formError ? <p className="text-sm text-clay">{formError}</p> : null}
        {!configured ? <p className="text-sm text-clay">The Supabase anon key is missing.</p> : null}
        <button type="submit" className="rounded-full bg-pine px-5 py-3 text-paper" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6">
        <Link to="/register" className="text-pine underline">
          New reseller application
        </Link>
      </p>
    </section>
  );
}
