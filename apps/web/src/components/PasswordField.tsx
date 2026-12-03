import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

export function PasswordField({
  label,
  error,
  autoComplete,
  registration,
}: {
  label: string;
  error?: string;
  autoComplete: string;
  registration: UseFormRegisterReturn;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="block text-sm">
      {label}
      <div className="relative mt-1">
        <input
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          className="field"
          style={{ paddingRight: '2.75rem' }}
          {...registration}
        />
        <button
          type="button"
          className="absolute top-1/2 right-3 -translate-y-1/2 text-ink/60"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error ? <span className="mt-1 block text-clay">{error}</span> : null}
    </label>
  );
}
