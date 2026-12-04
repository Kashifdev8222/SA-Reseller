export function AdminHomePage() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">Admin</p>
      <h1 className="mt-2 text-4xl text-pine-deep">Catalog and settings are not open yet.</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink/75">
        VAT registration and price entry are unset. Wholesale payment is Stripe, and the checkout hold is 30 minutes until you confirm otherwise. UK tracked is available. Enter the delivery price on the Delivery page. A missing price is not free.
      </p>
    </section>
  );
}
