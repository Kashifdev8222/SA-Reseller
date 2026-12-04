import { signInFormSchema, type SignInFormInput } from '@sa/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AuthPanel } from '../components/AuthPanel';
import { PasswordField } from '../components/PasswordField';
import { zodFormResolver } from '../lib/form';
import { fetchMe } from '../lib/api';
import { homeFor } from '../lib/desk';
import { getBrowserSupabase } from '../lib/supabase';
import { useSession } from '../lib/session';

export function SignInPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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
      setFormError(
        error.message === 'Invalid API key'
          ? 'The site key is invalid. The password was not the problem.'
          : error.message,
      );
      return;
    }
    queryClient.clear();
    try {
      const me = await fetchMe();
      if (me.data.id) queryClient.setQueryData(['me', me.data.id], me);
      navigate(homeFor(me.data));
    } catch {
      navigate('/app');
    }
  }

  return (
    <AuthPanel
      title="Sign in"
      lede="Vendors, the owner, and warehouse staff use this page. Each person only sees the tools their role allows."
    >
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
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
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={form.formState.errors.password?.message}
          registration={form.register('password')}
        />
        {formError ? <p className="text-sm text-clay">{formError}</p> : null}
        {!configured ? <p className="text-sm text-clay">The Supabase anon key is missing.</p> : null}
        <button type="submit" className="rounded-full bg-pine px-5 py-3 text-paper" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="mt-6">
        <Link to="/register" className="font-semibold text-pine">
          Create a vendor account
        </Link>
      </p>
    </AuthPanel>
  );
}
