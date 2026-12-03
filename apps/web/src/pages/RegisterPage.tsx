import { Link } from 'react-router-dom';

export function RegisterPage() {
  return (
    <section className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-4xl text-pine-deep">Become a reseller</h1>
      <p className="mt-4 leading-relaxed text-ink/75">
        Applications will ask for your business name and contact details. A new reseller starts as pending and cannot
        reserve or buy stock until the account is allowed to trade. That approval rule is still open, so the form is
        not open yet.
      </p>
      <p className="mt-6">
        <Link to="/how-it-works" className="text-pine underline">
          Read how it works first
        </Link>
      </p>
    </section>
  );
}
