import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, MapPin, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { money } from "./platform";
import { PageLink } from "./primitives";
import { apiFetch } from "../lib/api";
import { useRecords, type AllocationRow } from "./records";

const labels = ["Products", "Destination", "Details", "Delivery", "Review"];

type Address = {
  id: string;
  label: string;
  recipientName: string;
  line1: string;
  city: string;
  postalCode: string;
};

type Method = { id: string; name: string; code: string };

type Quote = { grossTotalMinor: number; lines: { description: string; grossMinor: number }[] };

export function FulfilmentWizard() {
  const queryClient = useQueryClient();
  const allocations = useRecords<AllocationRow[]>("/allocations");
  const addresses = useRecords<Address[]>("/me/addresses");
  const methods = useRecords<Method[]>("/shipping/methods");
  const stock = (allocations.data ?? []).filter((row) => row.quantityRemaining > 0);
  const [step, setStep] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [destination, setDestination] = useState("customer");
  const [addressId, setAddressId] = useState("");
  const [methodId, setMethodId] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const selected = stock.filter((row) => (quantities[row.id] ?? 0) > 0);
  const chosenAddress = (addresses.data ?? []).find((row) => row.id === addressId) ?? addresses.data?.[0];
  const postalCode = destination === "customer" ? details.postcode ?? "" : chosenAddress?.postalCode ?? "";

  useEffect(() => {
    if (step !== 4 || !methodId || !postalCode || selected.length === 0) return;
    let cancel = false;
    setQuote(null);
    setQuoteError("");
    void apiFetch<{ data: Quote }>("/pricing/quotes", {
      method: "POST",
      body: JSON.stringify({
        shippingMethodId: methodId,
        countryCode: "GB",
        postalCode,
        lines: selected.map((row) => ({
          variantId: row.variantId,
          warehouseId: row.warehouseId,
          quantity: quantities[row.id] ?? 1,
        })),
      }),
    })
      .then((body) => {
        if (!cancel) setQuote(body.data);
      })
      .catch((reason: unknown) => {
        if (!cancel) setQuoteError(reason instanceof Error ? reason.message : "A delivery price is not available.");
      });
    return () => {
      cancel = true;
    };
  }, [step, methodId, postalCode, selected.map((row) => `${row.id}:${quantities[row.id]}`).join("|")]);

  function next() {
    if (step === 0 && selected.length === 0) {
      toast.error("Choose at least one product from your paid stock.");
      return;
    }
    if (step === 2) {
      if (!details.reference) {
        toast.error("Enter your order reference.");
        return;
      }
      if (destination === "customer" && (!details.name || !details.line1 || !details.city || !details.postcode)) {
        toast.error("Enter the customer’s name, address and postcode.");
        return;
      }
      if (destination === "own" && !chosenAddress) {
        toast.error("Save an address before sending stock to yourself.");
        return;
      }
    }
    if (step === 3 && !methodId && !(methods.data ?? [])[0]) {
      toast.error("No delivery method is available.");
      return;
    }
    if (step === 3 && !methodId && methods.data?.[0]) setMethodId(methods.data[0].id);
    setStep(step + 1);
  }

  if (done) {
    return (
      <div className="panel">
        <div className="panel-body empty">
          <CheckCircle2 className="text-primary" />
          <h2>Fulfilment requested</h2>
          <p>The warehouse can see this request. Packing has no extra charge.</p>
          <PageLink to="/reseller/fulfilment">
            View fulfilment orders <ArrowRight />
          </PageLink>
        </div>
      </div>
    );
  }

  return (
    <div className="workflow">
      <div className="workflow-steps">
        {labels.map((label, index) => (
          <div className={`workflow-step ${index === step ? "current" : index < step ? "done" : ""}`} key={label}>
            <span>{index < step ? <Check size={12} /> : index + 1}</span>
            {label}
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>{labels[step]}</h3>
            <p>
              Step {step + 1} of {labels.length}
            </p>
          </div>
        </div>
        <div className="panel-body">
          {step === 0 && (
            <>
              {stock.length === 0 ? (
                <p>{allocations.isLoading ? "Loading…" : "You have no paid stock waiting to be sent."}</p>
              ) : (
                stock.map((row) => (
                  <div className="workflow-product" key={row.id}>
                    <div>
                      <h4>{row.productName}</h4>
                      <small>
                        {row.sku} · {row.quantityRemaining} ready to send
                      </small>
                    </div>
                    <input
                      type="number"
                      className="quantity"
                      aria-label={`${row.productName} quantity`}
                      min={0}
                      max={row.quantityRemaining}
                      value={quantities[row.id] ?? 0}
                      onChange={(event) =>
                        setQuantities({
                          ...quantities,
                          [row.id]: Math.min(row.quantityRemaining, Math.max(0, Number(event.target.value))),
                        })
                      }
                    />
                  </div>
                ))
              )}
            </>
          )}
          {step === 1 && (
            <div className="destination-grid">
              {[
                ["customer", "Deliver to my customer"],
                ["own", "Deliver to my own address"],
              ].map(([value, label]) => (
                <label className={`destination-option ${destination === value ? "selected" : ""}`} key={value}>
                  <input type="radio" name="destination" checked={destination === value} onChange={() => setDestination(value)} />
                  {value === "customer" ? <Truck size={22} /> : <MapPin size={22} />}
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="form-grid">
              <div className="field form-full">
                <label>Your order reference *</label>
                <input value={details.reference ?? ""} onChange={(event) => setDetails({ ...details, reference: event.target.value })} />
              </div>
              {destination === "own" ? (
                <div className="field form-full">
                  <label>Saved address</label>
                  <select value={chosenAddress?.id ?? ""} onChange={(event) => setAddressId(event.target.value)}>
                    {(addresses.data ?? []).map((address) => (
                      <option key={address.id} value={address.id}>
                        {address.label || address.recipientName} · {address.postalCode}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                [
                  ["name", "Full name"],
                  ["phone", "Phone"],
                  ["line1", "Address"],
                  ["city", "Town / city"],
                  ["postcode", "Postcode"],
                  ["instructions", "Delivery instructions"],
                ].map(([key, label]) => (
                  <div className={`field ${key === "line1" || key === "instructions" ? "form-full" : ""}`} key={key}>
                    <label>
                      {label}
                      {["name", "line1", "city", "postcode"].includes(key) ? " *" : ""}
                    </label>
                    <input value={details[key] ?? ""} onChange={(event) => setDetails({ ...details, [key]: event.target.value })} />
                  </div>
                ))
              )}
            </div>
          )}
          {step === 3 && (
            <>
              <div className="field">
                <label>Delivery method</label>
                <select
                  value={methodId || methods.data?.[0]?.id || ""}
                  onChange={(event) => setMethodId(event.target.value)}
                >
                  {(methods.data ?? []).map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="form-note">Packing is included and has no extra charge. The delivery price is calculated on the next step.</p>
            </>
          )}
          {step === 4 && (
            <>
              {selected.map((row) => (
                <div className="summary-line" key={row.id}>
                  <span>{row.productName}</span>
                  <strong>× {quantities[row.id]}</strong>
                </div>
              ))}
              <div className="summary-line">
                <span>Destination</span>
                <strong>{destination === "customer" ? details.postcode : chosenAddress?.postalCode}</strong>
              </div>
              {quote ? (
                quote.lines.map((line) => (
                  <div className="summary-line" key={line.description}>
                    <span>{line.description}</span>
                    <strong>{money(line.grossMinor / 100)}</strong>
                  </div>
                ))
              ) : (
                <p className="form-note">{quoteError || "Checking the delivery price…"}</p>
              )}
              <div className="summary-line">
                <span>VAT</span>
                <strong>Not set</strong>
              </div>
              {quote ? (
                <div className="summary-line total">
                  <span>Delivery total</span>
                  <strong>{money(quote.grossTotalMinor / 100)}</strong>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
      <div className="workflow-footer">
        <Button variant="outline" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
          <ArrowLeft />
          Back
        </Button>
        {step < 4 ? (
          <Button onClick={next}>
            Continue <ArrowRight />
          </Button>
        ) : (
          <Button
            disabled={!quote || busy}
            onClick={() => {
              if (!quote) return;
              setBusy(true);
              const activeMethod = methodId || methods.data?.[0]?.id;
              void apiFetch("/fulfillment-requests", {
                method: "POST",
                headers: { "Idempotency-Key": crypto.randomUUID() },
                body: JSON.stringify({
                  resellerOrderReference: details.reference,
                  destinationType: destination === "customer" ? "end_customer" : "reseller_address",
                  resellerAddressId: destination === "own" ? chosenAddress?.id : undefined,
                  shippingMethodId: activeMethod,
                  seenGrossMinor: quote.grossTotalMinor,
                  specialInstructions: details.instructions || undefined,
                  recipient:
                    destination === "customer"
                      ? {
                          recipientName: details.name,
                          phone: details.phone,
                          line1: details.line1,
                          city: details.city,
                          postalCode: details.postcode,
                          countryCode: "GB",
                          deliveryInstructions: details.instructions,
                        }
                      : undefined,
                  items: selected.map((row) => ({ allocationId: row.id, quantity: quantities[row.id] })),
                }),
              })
                .then(() => {
                  void queryClient.invalidateQueries({ queryKey: ["records", "/fulfillment-requests"] });
                  void queryClient.invalidateQueries({ queryKey: ["records", "/allocations"] });
                  setDone(true);
                })
                .catch((reason: unknown) => {
                  toast.error(reason instanceof Error ? reason.message : "The request could not be saved.");
                  setBusy(false);
                });
            }}
          >
            <Check />
            {busy ? "Sending…" : "Confirm request"}
          </Button>
        )}
      </div>
    </div>
  );
}
