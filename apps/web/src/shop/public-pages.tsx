import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate } from "./router";
import {
  ArrowRight,
  Box,
  Check,
  PackageCheck,
  ShieldCheck,
  Truck,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { PasswordInput } from "./password-field";
import { ApiError, apiFetch } from "../lib/api";
import { money } from "./platform";
import { fetchMe, homeFor } from "./account";
import { useLiveCatalog } from "./live";
import { useSession } from "../lib/session";
import { getBrowserSupabase } from "../lib/supabase";
import { Crumb, PageLink, ProductImage, Status } from "./primitives";
import { PublicShell } from "./public-shell";
const faqs = [
  [
    "How does RA Reseller work?",
    "You source products from our catalogue, purchase or request a stock reservation, and submit your customer orders for fulfilment. We handle warehouse storage, picking, packing and delivery.",
  ],
  [
    "Who can become a reseller?",
    "The platform is designed for UK retail businesses and online sellers. Registration and approval requirements will be confirmed by RA Reseller.",
  ],
  [
    "Can you deliver directly to my customers?",
    "Yes. The fulfilment workflow lets you select delivery to your customer or to your own business address.",
  ],
  [
    "Where can I see wholesale prices?",
    "Wholesale prices and detailed stock information are shown in the approved reseller portal. Public product pages show product information and suggested retail prices only.",
  ],
  [
    "How long can I reserve stock?",
    "Reservation duration, any deposit requirements and conversion terms are subject to business configuration. No fixed policy is assumed in this preview.",
  ],
  [
    "What does fulfilment cost?",
    "Packing and delivery charges depend on configured services, packaging, quantities and destination. Charges are shown separately from product wholesale purchases.",
  ],
  [
    "Is VAT included?",
    "VAT registration and rates are currently unconfirmed in this design. Final tax treatment will be configured by RA Reseller.",
  ],
  [
    "What happens with returns?",
    "Return eligibility, inspection, restocking and refund rules will be published once approved by the business.",
  ],
];
function ProductFrame({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? <div className="portal-product">{children}</div> : <PublicShell>{children}</PublicShell>;
}
export function ProductDetail({
  id,
  approved = false,
  embedded = false,
}: {
  id: string;
  approved?: boolean;
  embedded?: boolean;
}) {
  const { products, settled } = useLiveCatalog();
  const product = products.find((p) => p.id === id);
  const [variant, setVariant] = useState("Standard");
  const [qty, setQty] = useState(1);
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);
  if (!product && !settled)
    return (
      <ProductFrame embedded={embedded}>
        <div className="container public-content">
          <h1>Loading the product…</h1>
        </div>
      </ProductFrame>
    );
  if (!product)
    return (
      <ProductFrame embedded={embedded}>
        <div className="container public-content">
          {embedded ? null : <Crumb label="Product unavailable" />}
          <h1>Product not found</h1>
          <PageLink to={embedded ? "/reseller/catalogue" : "/products"}>Back to products</PageLink>
        </div>
      </ProductFrame>
    );
  return (
    <ProductFrame embedded={embedded}>
      <main className={embedded ? "" : "container"}>
        {embedded ? (
          <div className="crumb">
            <Link to="/reseller/catalogue">Product catalogue</Link>
            <span className="crumb-sep">/</span>
            <span>{product.name}</span>
          </div>
        ) : (
          <Crumb label={product.name} />
        )}
        <div className="detail-grid">
          <div>
            <ProductImage product={product} className="detail-image" />
            <div className="quick-actions">
              <span className="form-note">Product photography · Standard variant</span>
            </div>
          </div>
          <div className="detail-copy">
            <span className="eyebrow">
              {product.brand} · {product.category}
            </span>
            <h1>{product.name}</h1>
            <span className="detail-sku">SKU: {product.sku}</span>
            <p>{product.description}</p>
            <Status status="In stock" />
            <div className="detail-price">
              {approved ? money(product.price) : money(product.retail)}{" "}
              <small>{approved ? "Wholesale price" : "Suggested retail price"}</small>
            </div>
            <div className="field">
              <label>Variant</label>
              <select value={variant} onChange={(e) => setVariant(e.target.value)}>
                <option>Standard</option>
                <option>Alternative variant (preview)</option>
              </select>
            </div>
            {approved ? (
              <>
                <div className="summary-line">
                  <span>Available stock</span>
                  <strong>{product.stock} units</strong>
                </div>
                <div className="summary-line">
                  <span>Estimated gross margin</span>
                  <strong>{money(product.retail - product.price)}</strong>
                </div>
                <p className="form-note">
                  Indicative price difference only, before fees, delivery and tax. Not guaranteed
                  earnings.
                </p>
                <div className="detail-controls">
                  <input
                    className="quantity"
                    type="number"
                    aria-label="Purchase quantity"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  />
                  <Button onClick={() => setAction("Purchase")}>Purchase stock</Button>
                  <Button variant="outline" onClick={() => setAction("Reservation")}>
                    Reserve stock
                  </Button>
                </div>
                {action && (
                  <div className="info-callout">
                    <h3>{action === "Reservation" ? "Reserve this stock" : "Buy this stock"}</h3>
                    <p>
                      {qty} × {product.name} · {variant}
                      <br />
                      {action === "Purchase"
                        ? money(qty * product.price) + " illustrative wholesale subtotal"
                        : "Reservation eligibility and terms subject to configuration."}
                    </p>
                    <Button
                      disabled={busy}
                      onClick={() => {
                        const variantId = product.variantId;
                        if (!variantId) {
                          toast.error("This product cannot be ordered yet.");
                          return;
                        }
                        setBusy(true);
                        const run = async () => {
                          if (action === "Reservation") {
                            await apiFetch("/reservations", {
                              method: "POST",
                              headers: { "Idempotency-Key": crypto.randomUUID() },
                              body: JSON.stringify({ variantId, quantity: qty }),
                            });
                            toast.success("Reserved for 72 hours. Nothing has been paid.");
                            setAction("");
                            return;
                          }
                          const created = await apiFetch<{ data: { id: string } }>("/purchases", {
                            method: "POST",
                            headers: { "Idempotency-Key": crypto.randomUUID() },
                            body: JSON.stringify({ variantId, quantity: qty }),
                          });
                          const checkout = await apiFetch<{ data: { url: string } }>("/payments/checkout", {
                            method: "POST",
                            headers: { "Idempotency-Key": crypto.randomUUID() },
                            body: JSON.stringify({ purchaseId: created.data.id }),
                          });
                          window.location.assign(checkout.data.url);
                        };
                        run()
                          .catch((reason: unknown) => {
                            toast.error(reason instanceof Error || reason instanceof ApiError ? reason.message : "That did not work.");
                          })
                          .finally(() => setBusy(false));
                      }}
                    >
                      {busy ? "Working…" : action === "Reservation" ? "Confirm reservation" : "Pay the wholesale price"}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="info-callout">
                <ShieldCheck className="text-primary" size={22} />
                <h3 className="mt-3">Unlock your wholesale opportunity</h3>
                <p>
                  Join RA Reseller to access wholesale pricing, stock information, purchasing and
                  fulfilment services.
                </p>
                <PageLink to="/register">
                  Become a reseller <ArrowRight />
                </PageLink>
                <div className="auth-footer">
                  Already registered? <Link to="/login">Log in</Link>
                </div>
              </div>
            )}
            <div className="spec-table">
              <h3>Product specifications</h3>
              {[
                ["Brand", product.brand],
                ["Category", product.category],
                ["SKU", product.sku],
                ["Variant", variant],
                ["Product condition", "New"],
                ["Fulfilment", "UK warehouse"],
              ].map(([k, v]) => (
                <div key={k}>
                  <span>{k}</span>
                  <strong>{v}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </ProductFrame>
  );
}
export function AccountPage({ type }: { type: "register" | "login" | "forgot-password" }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const register = type === "register";
  const forgot = type === "forgot-password";
  return (
    <PublicShell>
      <main className="auth-layout">
        <div className="eyebrow text-primary">
          {register ? "YOUR NEXT BUSINESS PARTNER" : "WELCOME TO RA RESELLER"}
        </div>
        <h1 className="mt-3">
          {register
            ? "Let’s grow your business."
            : forgot
              ? "Reset your password."
              : "Welcome back."}
        </h1>
        <p>
          {register
            ? "Tell us about your business to request reseller access."
            : forgot
              ? "Enter your email and we will send a reset link."
              : "Log in to manage your stock, orders and fulfilment."}
        </p>
        {done ? (
          <div className="info-callout">
            <Check className="text-primary" />
            <h3>{register ? "Check your email" : "Reset link sent"}</h3>
            <p>
              {register
                ? "Check your email and confirm the address, then sign in. The account stays pending until it is approved."
                : "Check your email for the reset link."}
            </p>
            <PageLink to="/login">Back to login</PageLink>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const email = String(form.get("email") ?? "");
              const password = String(form.get("password") ?? "");
              setError("");
              setBusy(true);
              const supabase = getBrowserSupabase();
              const run = async () => {
                if (!supabase) throw new Error("Sign-in is not configured.");
                if (forgot) {
                  const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: `${window.location.origin}/set-password`,
                  });
                  if (resetError) throw resetError;
                  setDone(true);
                  return;
                }
                if (register) {
                  const { data, error: signUpError } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                      data: {
                        account_type: "reseller",
                        full_name: String(form.get("fullName") ?? ""),
                        business_name: String(form.get("businessName") ?? ""),
                        phone: String(form.get("phone") ?? ""),
                        website: String(form.get("website") ?? ""),
                        company_number: String(form.get("companyNumber") ?? ""),
                        address_line1: String(form.get("addressLine1") ?? ""),
                        city: String(form.get("city") ?? ""),
                        postal_code: String(form.get("postalCode") ?? ""),
                      },
                    },
                  });
                  if (signUpError) throw signUpError;
                  if (!data.session) {
                    setDone(true);
                    return;
                  }
                  navigate({ to: "/reseller" });
                  return;
                }
                const { data: signedIn, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
                if (signInError) throw signInError;
                const me = await fetchMe();
                const userId = signedIn.session?.user.id;
                if (userId) queryClient.setQueryData(["me", userId], { data: me });
                const next = homeFor(me);
                if (next === "/admin" || next === "/reseller" || next === "/warehouse") navigate({ to: next });
              };
              run()
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className={register ? "form-grid" : ""}>
              {(register
                ? [
                    "Full name",
                    "Business name",
                    "Business email",
                    "Phone number",
                    "Business website (optional)",
                    "Company number (optional)",
                    "Business address",
                    "Town / city",
                    "UK postcode",
                    "Password",
                  ]
                : forgot
                  ? ["Email address"]
                  : ["Email address", "Password"]
              ).map((f) => (
                <div className={`field ${f === "Business address" ? "form-full" : ""}`} key={f}>
                  <label>{f}</label>
                  {f === "Password" ? (
                    <PasswordInput
                      aria-label={f}
                      name="password"
                      required
                      minLength={8}
                      autoComplete={register ? "new-password" : "current-password"}
                    />
                  ) : (
                    <input
                      aria-label={f}
                      name={
                        f === "Full name"
                          ? "fullName"
                          : f === "Business name"
                            ? "businessName"
                            : f === "Phone number"
                              ? "phone"
                              : f === "Business website (optional)"
                                ? "website"
                                : f === "Company number (optional)"
                                  ? "companyNumber"
                                  : f === "Business address"
                                    ? "addressLine1"
                                    : f === "Town / city"
                                      ? "city"
                                      : f === "UK postcode"
                                        ? "postalCode"
                                        : f.toLowerCase().includes("email")
                                          ? "email"
                                          : f
                      }
                      type={f.toLowerCase().includes("email") ? "email" : "text"}
                      required={!f.includes("optional")}
                    />
                  )}
                </div>
              ))}
            </div>
            {register && (
              <label className="check-field">
                <input type="checkbox" required />I agree to the{" "}
                <Link to="/terms" className="text-primary">
                  terms & conditions
                </Link>
                .
              </label>
            )}
            {!register && !forgot && (
              <div className="auth-footer mb-5">
                <Link to="/forgot-password">Forgot password?</Link>
              </div>
            )}
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="w-full" type="submit" disabled={busy}>
              {busy
                ? register
                  ? "Sending…"
                  : forgot
                    ? "Sending…"
                    : "Signing in…"
                : register
                  ? "Request reseller access"
                  : forgot
                    ? "Send reset link"
                    : "Log in"}
              <ArrowRight />
            </Button>
          </form>
        )}
        <div className="auth-footer">
          {register ? "Already have an account?" : "New to RA Reseller?"}
          <Link to={register ? "/login" : "/register"}>
            {register ? "Log in" : "Become a reseller"}
          </Link>
        </div>
      </main>
    </PublicShell>
  );
}
export function SetPasswordPage() {
  const { ready, session } = useSession();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (
    <PublicShell>
      <main className="auth-layout">
        <div className="eyebrow text-primary">RA RESELLER</div>
        <h1 className="mt-3">Set your password.</h1>
        <p>Choose a password for this account, then you can sign in with it.</p>
        {!ready ? (
          <p>Checking the link…</p>
        ) : !session ? (
          <div className="info-callout">
            <h3>This link did not open a password form.</h3>
            <p>Ask an administrator to set the password in the portal, then sign in.</p>
            <PageLink to="/login">Back to login</PageLink>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const password = String(form.get("password") ?? "");
              const confirm = String(form.get("confirm") ?? "");
              setError("");
              if (password.length < 8) {
                setError("Use at least 8 characters.");
                return;
              }
              if (password !== confirm) {
                setError("The two passwords do not match.");
                return;
              }
              const supabase = getBrowserSupabase();
              if (!supabase) {
                setError("Sign-in is not configured.");
                return;
              }
              setBusy(true);
              const run = async () => {
                const { error: updateError } = await supabase.auth.updateUser({ password });
                if (updateError) throw updateError;
                sessionStorage.removeItem("ra-auth-type");
                const me = await fetchMe();
                queryClient.setQueryData(["me", session.user.id], { data: me });
                const next = homeFor(me);
                if (next === "/admin" || next === "/reseller" || next === "/warehouse") navigate({ to: next });
              };
              run()
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "That did not work."))
                .finally(() => setBusy(false));
            }}
          >
            <div className="field">
              <label>New password</label>
              <PasswordInput name="password" minLength={8} required autoComplete="new-password" />
            </div>
            <div className="field">
              <label>Confirm password</label>
              <PasswordInput name="confirm" minLength={8} required autoComplete="new-password" />
            </div>
            {error ? <p className="form-note">{error}</p> : null}
            <Button className="mt-5" disabled={busy}>
              {busy ? "Saving…" : "Save password"}
              <ArrowRight />
            </Button>
          </form>
        )}
      </main>
    </PublicShell>
  );
}
export function InfoPage({ page }: { page: string }) {
  const content: Record<string, { title: string; intro: string }> = {
    "how-it-works": {
      title: "From your storefront to their doorstep.",
      intro: "One reliable partner for product sourcing, stock storage and customer fulfilment.",
    },
    services: {
      title: "Fulfilment that works for you.",
      intro:
        "Your products, expertly handled. Our UK warehouse looks after the journey from shelf to customer.",
    },
    about: {
      title: "A partner behind your business.",
      intro:
        "RA Reseller connects product sourcing with practical UK warehouse fulfilment, helping resellers focus on their own storefront and customers.",
    },
    contact: {
      title: "Let’s talk business.",
      intro:
        "Have a question about sourcing or fulfilment? Send your enquiry to the RA Reseller team.",
    },
    faq: {
      title: "Good questions. Clear answers.",
      intro: "Everything you need to know about sourcing and fulfilment with RA Reseller.",
    },
    terms: {
      title: "Terms & conditions",
      intro:
        "Draft information for the RA Reseller frontend preview. Final commercial terms require business and legal approval.",
    },
    privacy: {
      title: "Privacy policy",
      intro:
        "Draft information for the RA Reseller frontend preview. Final data practices require business and legal approval.",
    },
  };
  const info = content[page] ?? content["about"];
  return (
    <PublicShell>
      <main className="container public-content">
        <Crumb label={info?.title ?? page} />
        <div className="page-intro">
          <span className="eyebrow text-primary">RA RESELLER</span>
          <h1>{info?.title}</h1>
          <p>{info?.intro}</p>
        </div>
        {page === "faq" ? (
          faqs.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span>+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))
        ) : page === "contact" ? (
          <div className="settings-grid">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.info("Enquiry preview submitted. No message has been sent.");
              }}
            >
              <div className="form-grid">
                {["Full name", "Business email", "Business name", "Subject"].map((f) => (
                  <div className="field" key={f}>
                    <label>{f}</label>
                    <input aria-label={f} required type={f.includes("email") ? "email" : "text"} />
                  </div>
                ))}
              </div>
              <div className="field mt-5">
                <label>Message</label>
                <textarea aria-label="Message" required />
              </div>
              <Button>
                Send preview enquiry <ArrowRight />
              </Button>
              <p className="form-note">This is a sample contact form; no email is sent.</p>
            </form>
            <div>
              <h3>A UK partner for your next chapter.</h3>
              <p>
                Product sourcing · Warehouse storage
                <br />
                Picking & packing · Direct-to-customer delivery
              </p>
              <PageLink to="/faq" variant="outline">
                Browse frequently asked questions
              </PageLink>
            </div>
          </div>
        ) : page === "terms" || page === "privacy" ? (
          <div className="legal-copy">
            <div className="preview-notice">Draft only — not a final legal policy.</div>
            {(page === "terms"
              ? [
                  "Business accounts & access",
                  "Product sourcing & availability",
                  "Reservations & purchases",
                  "Fulfilment & delivery",
                  "Payments, tax & charges",
                  "Returns & cancellations",
                ]
              : [
                  "Business and contact information",
                  "Customer delivery information",
                  "Purpose and access",
                  "Retention and deletion",
                  "Your data rights",
                ]
            ).map((t) => (
              <section key={t}>
                <h3>{t}</h3>
                <p>
                  {page === "terms"
                    ? "Final rules, eligibility, charges and obligations in this area are subject to approval by RA Reseller. No fixed policy is established by this design preview."
                    : "The production platform will publish verified details of how this information is collected, used, protected and retained. No retention duration or production data handling policy is assumed here."}
                </p>
              </section>
            ))}
          </div>
        ) : (
          <>
            <div className="content-grid">
              {(page === "how-it-works"
                ? [
                    {
                      icon: Box,
                      title: "1. Source your products",
                      text: "Find your next bestseller in the product catalogue and request approved reseller access.",
                    },
                    {
                      icon: Warehouse,
                      title: "2. Secure your stock",
                      text: "Purchase or request reservations. Your stock stays safely at the UK warehouse.",
                    },
                    {
                      icon: Truck,
                      title: "3. Deliver to your customer",
                      text: "Submit a fulfilment request with customer details. We pick, pack and dispatch your order.",
                    },
                  ]
                : page === "services"
                  ? [
                      {
                        icon: Warehouse,
                        title: "Warehouse storage",
                        text: "Your stock in a UK warehouse, with clear allocation and operational views.",
                      },
                      {
                        icon: PackageCheck,
                        title: "Picking & packing",
                        text: "Careful product handling, configurable packaging and blind-packing options.",
                      },
                      {
                        icon: Truck,
                        title: "Direct-to-customer delivery",
                        text: "Available shipping services and a clear shipment progress timeline.",
                      },
                    ]
                  : [
                      {
                        icon: ShieldCheck,
                        title: "Built on partnership",
                        text: "One supplier and warehouse partner supporting resellers, not a competing multi-vendor marketplace.",
                      },
                      {
                        icon: Box,
                        title: "Products with potential",
                        text: "A curated product catalogue designed around opportunities for independent retail businesses.",
                      },
                      {
                        icon: Truck,
                        title: "Focused on fulfilment",
                        text: "A connected workflow from purchased stock through packing, dispatch and customer delivery.",
                      },
                    ]
              ).map((c) => (
                <section className="content-feature" key={c.title}>
                  <c.icon size={30} />
                  <h3>{c.title}</h3>
                  <p>{c.text}</p>
                </section>
              ))}
            </div>
            <div className="info-callout">
              <h3>Ready to take the next step?</h3>
              <p>Explore the catalogue or tell us about your business.</p>
              <div className="quick-actions">
                <PageLink to="/register">
                  Become a reseller <ArrowRight />
                </PageLink>
                <PageLink to="/products" variant="outline">
                  Explore products
                </PageLink>
              </div>
            </div>
          </>
        )}
      </main>
    </PublicShell>
  );
}
