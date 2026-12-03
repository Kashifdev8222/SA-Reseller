import { Link } from 'react-router-dom';

export function SignInPage() {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-4xl text-pine-deep">Sign in</h1>
      <p className="mt-4 leading-relaxed text-ink/75">
        Email sign-in is the next piece of work. Reseller, admin, and warehouse accounts will use the same page, and
        each person will only see the tools their role allows.
      </p>
      <p className="mt-6">
        <Link to="/register" className="text-pine underline">
          New reseller application
        </Link>
      </p>
    </section>
  );
}
