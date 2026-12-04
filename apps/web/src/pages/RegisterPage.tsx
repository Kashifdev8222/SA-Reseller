import { registerFormSchema, type RegisterFormInput } from '@sa/contracts';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { AuthPanel } from '../components/AuthPanel';
import { PasswordField } from '../components/PasswordField';
import { zodFormResolver } from '../lib/form';
import { getBrowserSupabase } from '../lib/supabase';

export function RegisterPage() {
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const [confirmEmail, setConfirmEmail] = useState(false);
  const form = useForm<RegisterFormInput>({
    resolver: zodFormResolver(registerFormSchema),
    defaultValues: { fullName: '', businessName: '', email: '', password: '' },
  });

  async function onSubmit(values: RegisterFormInput) {
    setFormError('');
    setConfirmEmail(false);
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setFormError('Registration is not configured.');
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: {
          account_type: 'reseller',
          full_name: values.fullName,
          business_name: values.businessName,
        },
      },
    });
    if (error) {
      setFormError(error.message);
      return;
    }
    if (!data.session) {
      setConfirmEmail(true);
      return;
    }
    navigate('/app');
  }

  return (
    <AuthPanel
      title="Create an account"
      lede="A new vendor account starts as pending. You can fill in the business details. Reserving, paying, and sending stay closed until the owner approves the account."
    >
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Field label="Your name" error={form.formState.errors.fullName?.message}>
          <input className="field" autoComplete="name" {...form.register('fullName')} />
        </Field>
        <Field label="Business name" error={form.formState.errors.businessName?.message}>
          <input className="field" autoComplete="organization" {...form.register('businessName')} />
        </Field>
        <Field label="Email" error={form.formState.errors.email?.message}>
          <input type="email" className="field" autoComplete="email" {...form.register('email')} />
        </Field>
        <PasswordField
          label="Password"
          autoComplete="new-password"
          error={form.formState.errors.password?.message}
          registration={form.register('password')}
        />
        {formError ? <p className="text-sm text-clay">{formError}</p> : null}
        {confirmEmail ? (
          <p className="text-sm text-pine">
            Check your email and confirm the address, then sign in. The account stays pending after confirmation.
          </p>
        ) : null}
        <button type="submit" className="rounded-full bg-pine px-5 py-3 text-paper" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-6">
        <Link to="/sign-in" className="font-semibold text-pine">
          Already registered
        </Link>
      </p>
    </AuthPanel>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      {label}
      <div className="mt-1">{children}</div>
      {error ? <span className="mt-1 block text-clay">{error}</span> : null}
    </label>
  );
}
