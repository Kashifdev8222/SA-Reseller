import assert from 'node:assert/strict';
import test from 'node:test';
import { packingSlip } from './packing-slip.js';

const recipient = {
  recipient_name: 'Jordan Customer',
  phone: '07000000000',
  line1: '1 Market Street',
  line2: null,
  city: 'London',
  region: null,
  postal_code: 'SW1A 1AA',
  country_code: 'GB',
  delivery_instructions: 'Leave by the door',
};

test('a customer parcel shows the reseller brand and hides the wholesale price', () => {
  const slip = packingSlip({
    reseller_order_reference: 'ORD-100',
    destination_type: 'end_customer',
    brand_name_snapshot: 'Ada Goods',
    branding_details_snapshot: 'Plain box',
    logo_storage_path_snapshot: '/brand/ada.png',
    fulfillment_recipients: recipient,
    fulfillment_items: [
      { product_name_snapshot: 'Stoneware mug', quantity: 2, wholesale_net_minor: 1300, sku_snapshot: 'MUG-STONE' },
    ],
  });
  assert.equal(slip.kind, 'reseller_branded');
  assert.equal(slip.brandName, 'Ada Goods');
  assert.equal(slip.brandingDetails, 'Plain box');
  assert.equal(slip.logoPath, '/brand/ada.png');
  assert.equal(slip.resellerOrderReference, 'ORD-100');
  assert.equal(slip.recipient?.recipientName, 'Jordan Customer');
  assert.deepEqual(slip.items, [{ name: 'Stoneware mug', quantity: 2 }]);
  const text = JSON.stringify(slip);
  assert.equal(text.includes('wholesale'), false);
  assert.equal(text.includes('MUG-STONE'), false);
  assert.equal(text.includes('1300'), false);
  assert.equal(text.includes('warehouse'), false);
});

test('a parcel to the reseller is operational and has no brand', () => {
  const slip = packingSlip({
    reseller_order_reference: 'ORD-200',
    destination_type: 'reseller_address',
    brand_name_snapshot: 'Ada Goods',
    branding_details_snapshot: 'Plain box',
    logo_storage_path_snapshot: '/brand/ada.png',
    fulfillment_recipients: { ...recipient, recipient_name: 'Ada Reseller' },
    fulfillment_items: [{ product_name_snapshot: 'Stoneware mug', quantity: 1 }],
  });
  assert.equal(slip.kind, 'operational');
  assert.equal(slip.brandName, null);
  assert.equal(slip.brandingDetails, null);
  assert.equal(slip.logoPath, null);
  assert.equal(slip.recipient?.recipientName, 'Ada Reseller');
  assert.equal(JSON.stringify(slip).includes('wholesale'), false);
});
