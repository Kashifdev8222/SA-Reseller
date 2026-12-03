const points = [
  {
    title: 'You are the seller',
    body: 'Your customer pays you. SA Reseller does not collect that payment, and there is no cash-on-delivery checkout on this platform.',
  },
  {
    title: 'Pay wholesale before the stock is yours',
    body: 'A purchase stays unconfirmed until the full wholesale amount is paid online. Stock is held only while that checkout is active, then allocated after payment is verified.',
  },
  {
    title: 'Delivery is quoted on its own',
    body: 'An administrator sets the delivery fee, including an explicit free delivery. If no rule matches, fulfillment cannot be confirmed. Paying for the goods does not pay the delivery.',
  },
  {
    title: 'Your brand on the parcel',
    body: 'Deliveries to your customer show your brand name, branding details, and logo, plus your order reference. Wholesale prices and the warehouse identity stay off that parcel.',
  },
];

export function HowItWorksPage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-4xl text-pine-deep">How reselling works</h1>
      <ol className="mt-10 grid gap-6 md:grid-cols-2">
        {points.map((point, index) => (
          <li key={point.title} className="rounded-3xl border border-line bg-white/50 p-6">
            <p className="text-sm text-clay">0{index + 1}</p>
            <h2 className="mt-2 text-2xl">{point.title}</h2>
            <p className="mt-2 leading-relaxed text-ink/75">{point.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
