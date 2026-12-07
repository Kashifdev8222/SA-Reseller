import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Info, MapPin, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./button";
import { products, money, prototypeResult } from "./platform";
import { ProductImage, PageLink } from "./primitives";
import { usePreviewState } from "./preview-state";
const labels = ["Products", "Destination", "Details", "Services", "Review"];
export function FulfilmentWizard() {
  const { addPreviewOrder, previewOrders } = usePreviewState();
  const [step, setStep] = useState(0);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [destination, setDestination] = useState("customer");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [packing, setPacking] = useState("Standard protective packing");
  const [delivery, setDelivery] = useState("Tracked UK delivery");
  const [done, setDone] = useState(false);
  const selected = products.filter((p) => (quantities[p.id] ?? 0) > 0);
  function next() {
    if (step === 0 && !selected.length) {
      toast.error("Select at least one product.");
      return;
    }
    if (
      step === 2 &&
      (!details["Full name"] ||
        !details["Address line 1"] ||
        !details["Town / city"] ||
        !details["UK postcode"] ||
        !details["Phone number"])
    ) {
      toast.error("Complete the required delivery details.");
      return;
    }
    setStep(step + 1);
  }
  if (done)
    return (
      <div className="panel">
        <div className="panel-body empty">
          <CheckCircle2 className="text-primary" />
          <h2>Preview request created</h2>
          <p>
            Your sample fulfilment request is ready to review.
            <br />
            No real shipment, payment or inventory change has occurred.
          </p>
          <PageLink to="/reseller/fulfilment">
            View fulfilment orders <ArrowRight />
          </PageLink>
        </div>
      </div>
    );
  return (
    <div className="workflow">
      <div className="preview-notice">
        <Info size={16} />
        <span>
          Sample-data workflow. Services and charges shown are illustrative; no payment is
          processed.
        </span>
      </div>
      <div className="workflow-steps">
        {labels.map((l, i) => (
          <div
            className={`workflow-step ${i === step ? "current" : i < step ? "done" : ""}`}
            key={l}
          >
            <span>{i < step ? <Check size={12} /> : i + 1}</span>
            {l}
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>
              {
                [
                  "Select your stock",
                  "Where should we deliver?",
                  "Recipient & delivery details",
                  "Packing & delivery services",
                  "Review your request",
                ][step]
              }
            </h3>
            <p>Step {step + 1} of 5</p>
          </div>
        </div>
        <div className="panel-body">
          {step === 0 && (
            <>
              <p className="form-note">
                Choose from your sample purchased stock allocations. Eligibility will be determined
                by the production platform.
              </p>
              {products.slice(0, 4).map((p) => (
                <div className="workflow-product" key={p.id}>
                  <input
                    aria-label={`Select ${p.name}`}
                    type="checkbox"
                    checked={(quantities[p.id] ?? 0) > 0}
                    onChange={(e) =>
                      setQuantities({ ...quantities, [p.id]: e.target.checked ? 1 : 0 })
                    }
                  />
                  <ProductImage product={p} />
                  <div>
                    <h4>{p.name}</h4>
                    <small>{p.sku} · Sample allocation: 12 units</small>
                  </div>
                  <input
                    type="number"
                    className="quantity"
                    aria-label={`${p.name} quantity`}
                    min={0}
                    value={quantities[p.id] ?? 0}
                    onChange={(e) =>
                      setQuantities({ ...quantities, [p.id]: Math.max(0, Number(e.target.value)) })
                    }
                  />
                </div>
              ))}
            </>
          )}
          {step === 1 && (
            <div className="destination-grid">
              {["customer", "own"].map((d) => (
                <label
                  className={`destination-option ${destination === d ? "selected" : ""}`}
                  key={d}
                >
                  <input
                    type="radio"
                    name="destination"
                    value={d}
                    checked={destination === d}
                    onChange={() => setDestination(d)}
                  />
                  {d === "customer" ? <Truck size={22} /> : <MapPin size={22} />}
                  <span>
                    {d === "customer" ? "Deliver to my customer" : "Deliver to my own address"}
                  </span>
                </label>
              ))}
            </div>
          )}
          {step === 2 && (
            <div className="form-grid">
              {[
                "Full name",
                "Phone number",
                "Alternative phone number",
                "Reseller order reference",
                "Address line 1",
                "Address line 2",
                "Town / city",
                "UK postcode",
                "Delivery instructions",
              ].map((f) => (
                <div
                  className={`field ${f.includes("Address") || f === "Delivery instructions" ? "form-full" : ""}`}
                  key={f}
                >
                  <label>
                    {f}
                    {[
                      "Full name",
                      "Phone number",
                      "Address line 1",
                      "Town / city",
                      "UK postcode",
                    ].includes(f)
                      ? " *"
                      : ""}
                  </label>
                  <input
                    aria-label={f}
                    value={details[f] ?? ""}
                    onChange={(e) => setDetails({ ...details, [f]: e.target.value })}
                  />
                </div>
              ))}
            </div>
          )}
          {step === 3 && (
            <>
              <div className="field">
                <label>Packing service</label>
                <select value={packing} onChange={(e) => setPacking(e.target.value)}>
                  <option>Standard protective packing</option>
                  <option>Gift-ready packing</option>
                  <option>Recyclable packaging</option>
                </select>
              </div>
              <div className="field">
                <label>Delivery method</label>
                <select value={delivery} onChange={(e) => setDelivery(e.target.value)}>
                  <option>Tracked UK delivery</option>
                  <option>Express delivery (subject to availability)</option>
                </select>
              </div>
              <label className="check-field">
                <input type="checkbox" defaultChecked />
                Blind packaging — no supplier branding
              </label>
              <div className="summary-line">
                <span>Illustrative packing charge</span>
                <strong>£1.50</strong>
              </div>
              <div className="summary-line">
                <span>Illustrative delivery charge</span>
                <strong>£5.45</strong>
              </div>
              <p className="form-note">
                Final service availability, pricing and tax treatment are subject to configuration.
              </p>
            </>
          )}
          {step === 4 && (
            <>
              <h3>Selected products</h3>
              {selected.map((p) => (
                <div className="summary-line" key={p.id}>
                  <span>{p.name}</span>
                  <strong>× {quantities[p.id]}</strong>
                </div>
              ))}
              <div className="summary-line">
                <span>Destination</span>
                <strong>{destination === "customer" ? "Your customer" : "Your own address"}</strong>
              </div>
              <p>
                {details["Full name"]}
                <br />
                {details["Address line 1"]}, {details["Town / city"]}
                <br />
                {details["UK postcode"]}
              </p>
              <div className="summary-line">
                <span>Packing · {packing}</span>
                <strong>£1.50</strong>
              </div>
              <div className="summary-line">
                <span>Delivery · {delivery}</span>
                <strong>£5.45</strong>
              </div>
              <div className="summary-line">
                <span>Other applicable charges</span>
                <strong>Not configured</strong>
              </div>
              <div className="summary-line">
                <span>VAT</span>
                <strong>Unconfirmed</strong>
              </div>
              <div className="summary-line total">
                <span>Illustrative service subtotal</span>
                <strong>{money(6.95)}</strong>
              </div>
              <p className="form-note">
                Product purchases are separate from packing and delivery charges. This is not an
                invoice or a payment confirmation.
              </p>
            </>
          )}
        </div>
      </div>
      <div className="workflow-footer">
        <Button
          variant="outline"
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
        >
          <ArrowLeft />
          Back
        </Button>
        {step < 4 ? (
          <Button onClick={next}>
            Continue <ArrowRight />
          </Button>
        ) : (
          <Button
            onClick={() => {
              const firstProduct = selected[0];
              if (!firstProduct) return;
              addPreviewOrder({
                id: `PREVIEW-${2049 + previewOrders.length}`,
                reference: details["Reseller order reference"] || "Preview request",
                customer: details["Full name"] || "Preview recipient",
                postcode: `${details["Town / city"]} · ${details["UK postcode"]}`,
                product: selected.map((p) => p.name).join(", "),
                qty: selected.reduce((sum, p) => sum + (quantities[p.id] ?? 0), 0),
                date: "04 Dec 2026",
                status: "Pending",
                total: 6.95,
                staff: "Unassigned",
              });
              setDone(true);
              toast.success(prototypeResult("Fulfilment request"));
            }}
          >
            <Check />
            Confirm preview request
          </Button>
        )}
      </div>
    </div>
  );
}
