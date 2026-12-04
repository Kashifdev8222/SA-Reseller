export type PackingSlipSource = {
  reseller_order_reference: string;
  destination_type: string;
  brand_name_snapshot: string | null;
  branding_details_snapshot: string | null;
  logo_storage_path_snapshot: string | null;
  fulfillment_recipients: unknown;
  fulfillment_items: unknown;
};

export type PackingSlip = {
  kind: 'reseller_branded' | 'operational';
  resellerOrderReference: string;
  brandName: string | null;
  brandingDetails: string | null;
  logoPath: string | null;
  recipient: {
    recipientName: string;
    phone: string | null;
    line1: string;
    line2: string | null;
    city: string;
    region: string | null;
    postalCode: string;
    countryCode: string;
    deliveryInstructions: string | null;
  } | null;
  items: { name: string; quantity: number }[];
};

/** Customer parcel uses the reseller brand. A parcel to the reseller does not. Wholesale fields are omitted. */
export function packingSlip(row: PackingSlipSource): PackingSlip {
  const branded = row.destination_type === 'end_customer';
  const recipient = asArray<{
    recipient_name: string;
    phone: string | null;
    line1: string;
    line2: string | null;
    city: string;
    region: string | null;
    postal_code: string;
    country_code: string;
    delivery_instructions: string | null;
  }>(row.fulfillment_recipients)[0];
  const items = asArray<{ product_name_snapshot: string; quantity: number }>(row.fulfillment_items);
  return {
    kind: branded ? 'reseller_branded' : 'operational',
    resellerOrderReference: row.reseller_order_reference,
    brandName: branded ? row.brand_name_snapshot : null,
    brandingDetails: branded ? row.branding_details_snapshot : null,
    logoPath: branded ? row.logo_storage_path_snapshot : null,
    recipient: recipient
      ? {
          recipientName: recipient.recipient_name,
          phone: recipient.phone,
          line1: recipient.line1,
          line2: recipient.line2,
          city: recipient.city,
          region: recipient.region,
          postalCode: recipient.postal_code,
          countryCode: recipient.country_code,
          deliveryInstructions: recipient.delivery_instructions,
        }
      : null,
    items: items.map((item) => ({ name: item.product_name_snapshot, quantity: item.quantity })),
  };
}

function asArray<T>(value: unknown): T[] {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value]) as T[];
}
