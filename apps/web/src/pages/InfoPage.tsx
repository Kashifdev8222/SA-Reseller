import { Link } from 'react-router-dom';

const pages = {
  about: {
    kicker: 'About',
    title: 'Three parties, one warehouse',
    body: [
      'RA Reseller supplies the catalog, stores the stock, packs the order, and delivers it.',
      'A reseller sells through their own shop, marketplace, or social channel. Their customer is not a user of this platform and does not create an account here.',
      'The legal name, address, and public contact details for RA Reseller have not been supplied yet.',
    ],
  },
  contact: {
    kicker: 'Contact',
    title: 'Talk to RA Reseller',
    body: [
      'A public contact email and address have not been set.',
      'Resellers apply from the registration page. Staff are invited by an administrator and do not register themselves.',
    ],
  },
  terms: {
    kicker: 'Terms',
    title: 'Terms of use',
    body: ['The business has not supplied the terms of use yet. This page will show that text when it is provided.'],
  },
  privacy: {
    kicker: 'Privacy',
    title: 'Privacy notice',
    body: ['The business has not supplied the privacy notice yet. This page will show that text when it is provided.'],
  },
} as const;

export function InfoPage({ page }: { page: keyof typeof pages }) {
  const content = pages[page];
  return (
    <section className="mx-auto max-w-3xl px-4 py-16">
      <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">{content.kicker}</p>
      <h1 className="mt-2 text-5xl">{content.title}</h1>
      <div className="mt-8 space-y-4 rounded-3xl bg-white p-6 leading-relaxed text-ink/80 shadow-[0_1px_2px_rgba(17,17,17,0.04)] sm:p-8">
        {content.body.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <Link to="/register" className="btn mt-4">
          Create an account
        </Link>
      </div>
    </section>
  );
}
