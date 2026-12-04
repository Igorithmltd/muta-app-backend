/**
 * Single source of truth for order pricing so the checkout screen, the
 * created order and the Paystack charge always agree, and every naira added
 * to the item total is labelled (fixes "unexplained additional amount").
 *
 * Optional charges are configured through env and default to 0:
 *   ORDER_VAT_PERCENT        e.g. 7.5
 *   ORDER_SERVICE_CHARGE     flat amount in Naira, e.g. 200
 */
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function unitPrice(item) {
  const product = item.product || {};
  const itemVar = item.variation || {};

  const variation = (product.variations || []).find(
    (v) =>
      (itemVar._id && String(v._id) === String(itemVar._id)) ||
      (v.color === (itemVar.color ?? item.color) &&
       v.size === (itemVar.size ?? item.size))
  );

  return (
    variation?.price ??
    itemVar.price ??
    item.price ??
    product.price
  );
  // return variation && variation.price ? variation.price : product.price;
}

function calculateDelivery(items) {
  const baseRate = 50; // base delivery charge per line
  const weightFactor = 50; // per kg
  const priceFactor = 0.01; // 1% of product price (handling/insurance)

  let totalDelivery = 0;
  for (const item of items) {
    const product = item.product || {};
    const variation = (product.variations || []).find(
      (v) => v.color === item.color && v.size === item.size
    );
    const price = unitPrice(item);
    // Variations have no weight field; fall back to the product weight.
    const weight = Number(variation?.weight ?? product.weight ?? 0);
    totalDelivery += baseRate + weight * weightFactor + price * priceFactor;
  }
  return round2(totalDelivery);
}

function priceCart(items) {
  let subtotal = 0;
  const lines = items.map((item) => {
    const price = unitPrice(item);
    subtotal += price * item.quantity;
    return {
      product: item.product._id,
      quantity: item.quantity,
      price,
      size: item.size,
      color: item.color,
    };
  });
  subtotal = round2(subtotal);

  const deliveryFee = calculateDelivery(items);
  const vatPercent = Number(process.env.ORDER_VAT_PERCENT || 0);
  const vat = round2((subtotal * vatPercent) / 100);
  const serviceCharge = round2(Number(process.env.ORDER_SERVICE_CHARGE || 0));
  const totalAmount = round2(subtotal + deliveryFee + vat + serviceCharge);

  const breakdown = [
    { key: "subtotal", label: "Items subtotal", amount: subtotal },
    { key: "delivery", label: "Delivery fee", amount: deliveryFee },
  ];
  if (vat > 0) breakdown.push({ key: "vat", label: `VAT (${vatPercent}%)`, amount: vat });
  if (serviceCharge > 0)
    breakdown.push({ key: "service", label: "Service charge", amount: serviceCharge });

  return { lines, subtotal, deliveryFee, vat, vatPercent, serviceCharge, totalAmount, breakdown };
}

module.exports = { priceCart, calculateDelivery, unitPrice, round2 };
