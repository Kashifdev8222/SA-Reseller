import { Link } from 'react-router-dom';

const flow = [
  {
    number: '1',
    title: 'Connect your sale',
    body: 'A customer orders on your website or social shop. They pay you. They never create an account on RA Reseller.',
  },
  {
    number: '2',
    title: 'Take the stock',
    body: 'Reserve the units for 72 hours with no deposit, or pay the wholesale price online. The stock is allocated only after payment.',
  },
  {
    number: '3',
    title: 'We fulfil it',
    body: 'Send the name and address. The warehouse packs the parcel and delivers it in the UK. Delivery is charged on its own.',
  },
];

const points = [
  {
    title: 'We list the products',
    body: 'RA Reseller creates the catalog and keeps the stock. You do not upload your own products.',
  },
  {
    title: 'Anyone can apply',
    body: 'Apply with your business name. The account stays pending until the owner approves it. Trading stays closed until then.',
  },
  {
    title: 'Reserve or purchase',
    body: 'A reservation holds the units for 72 hours and takes no deposit. A purchase is the full wholesale price, paid online, before the stock is allocated.',
  },
  {
    title: 'Delivery is a separate charge',
    body: 'The owner sets the delivery price, including an explicit free delivery. If no price is saved, the parcel cannot be confirmed.',
  },
  {
    title: 'We pack and we deliver',
    body: 'You give the customer’s name and address. The warehouse packs the order and sends it. Packing has no separate fee.',
  },
  {
    title: 'Your brand on the parcel',
    body: 'A parcel to your customer can show your brand. The wholesale price, our warehouse name, and the internal charges stay off it.',
  },
];

export function HowItWorksPage() {
  return (
    <div className="bg-[#f6f3ee]">
      <section className="mx-auto max-w-6xl px-4 py-14">
        <p className="text-xs font-semibold tracking-[0.16em] text-pine uppercase">How it works</p>
        <h1 className="mt-3 max-w-3xl text-4xl leading-tight sm:text-5xl">You sell. We store, pack, and deliver.</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/70">
          This is a UK wholesale warehouse. Your customer pays you. You pay RA Reseller for the goods, and delivery is charged on its own.
        </p>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {flow.map((step) => (
            <li key={step.number} className="rounded-3xl bg-white p-6">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-pine text-lg font-bold text-white">{step.number}</span>
              <h2 className="mt-4 text-2xl">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-14 md:grid-cols-2">
          {points.map((point, index) => (
            <article key={point.title} className="rounded-2xl border border-line p-6">
              <p className="text-xs font-bold tracking-[0.16em] text-pine">0{index + 1}</p>
              <h2 className="mt-2 text-xl">{point.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink/65">{point.body}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-12">
        <div>
          <h2 className="text-3xl">Look through the warehouse, then apply.</h2>
          <p className="mt-2 max-w-xl text-sm text-ink/60">The catalog is open. An account is needed when you want to reserve, pay, or ask us to deliver.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/catalog" className="btn">
            Shop the catalog
          </Link>
          <Link to="/register" className="btn btn-clay">
            Create an account
          </Link>
        </div>
      </section>
    </div>
  );
}
