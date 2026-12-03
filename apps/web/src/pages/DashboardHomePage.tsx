export function DashboardHomePage({ audience }: { audience: string }) {
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <p className="text-sm tracking-[0.16em] text-pine uppercase">{audience}</p>
      <h1 className="mt-2 text-4xl text-pine-deep">This desk opens after sign-in.</h1>
      <p className="mt-4 max-w-2xl leading-relaxed text-ink/75">
        Reservations, purchases, and fulfillment requests will live here. Stock actions stay closed until the account
        is signed in and permitted to trade.
      </p>
    </section>
  );
}
