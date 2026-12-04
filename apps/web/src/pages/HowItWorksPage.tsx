import { Link } from 'react-router-dom';

const points = [
  {
    title: 'We list the products',
    body: 'RA Reseller creates the catalog and keeps the stock. You do not upload your own products.',
  },
  {
    title: 'Anyone can create an account',
    body: 'Apply with your business name. The account stays pending until the owner approves it. Trading stays closed until then.',
  },
  {
    title: 'Reserve or purchase',
    body: 'A reservation holds the units for 72 hours and takes no deposit. A purchase is the full wholesale price, paid online, before the stock is allocated.',
  },
  {
    title: 'Delivery is a separate charge',
    body: 'The owner sets the delivery price, including an explicit free delivery. If no price is saved, the parcel cannot be confirmed. Paying for the goods does not pay the delivery.',
  },
  {
    title: 'We pack and we deliver',
    body: 'You give the customer’s name and address. The warehouse packs the order and sends it. Packing is part of that work and has no separate fee.',
  },
  {
    title: 'Your customer buys from you',
    body: 'They never create an account here and they do not pay RA Reseller. A parcel to them can show your brand. The wholesale price stays off it.',
  },
];

export function HowItWorksPage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <p className="text-sm font-semibold tracking-[0.16em] text-pine uppercase">How it works</p>
      <h1 className="mt-2 max-w-3xl text-5xl">You sell. We store, pack, and deliver.</h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/70">
        This is a UK wholesale warehouse for vendors who want to dropship. Your customer pays you. You pay RA Reseller for the goods, and delivery is charged on its own.
      </p>
      <ol className="mt-10 grid gap-4 md:grid-cols-2">
        {points.map((point, index) => (
          <li key={point.title} className="rounded-3xl bg-white p-6 shadow-[0_1px_2px_rgba(17,17,17,0.04)]">
            <p className="text-sm font-bold tracking-[0.16em] text-pine">0{index + 1}</p>
            <h2 className="mt-2 text-2xl">{point.title}</h2>
            <p className="mt-2 leading-relaxed text-ink/70">{point.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/catalog" className="btn">
          Shop the catalog
        </Link>
        <Link to="/register" className="btn btn-clay">
          Create an account
        </Link>
      </div>
    </section>
  );
}
