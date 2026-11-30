CREATE TABLE public.refund_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_no text NOT NULL UNIQUE,
  merchant_id uuid REFERENCES public.merchants(id),
  payment_order_id uuid REFERENCES public.payment_orders(id),
  original_order_no text NOT NULL,
  currency text NOT NULL DEFAULT 'SGD',
  original_amount numeric NOT NULL,
  refund_amount numeric NOT NULL,
  fee_refund_amt numeric NOT NULL DEFAULT 0,
  net_deduct_amt numeric NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'PROCESSING',
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.refund_orders TO anon, authenticated;
GRANT ALL ON public.refund_orders TO service_role;
ALTER TABLE public.refund_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "demo read" ON public.refund_orders FOR SELECT TO anon, authenticated USING (true);

WITH src AS (
  SELECT p.*, row_number() OVER (ORDER BY p.created_at DESC) rn
  FROM payment_orders p JOIN merchants m ON m.id = p.merchant_id
  WHERE m.merchant_code = 'SG88001' AND p.order_no NOT LIKE 'SIM%'
), picked AS (
  SELECT s.*, v.ratio, v.reason, v.status FROM src s
  JOIN (VALUES (2, 1.0, 'Customer cancelled order', 'SUCCESS'),
               (4, 0.5, 'Partial refund – item out of stock', 'SUCCESS'),
               (6, 1.0, 'Duplicate payment', 'SUCCESS'),
               (8, 0.3, 'Service complaint – goodwill refund', 'PROCESSING'),
               (10, 1.0, 'Wrong amount charged', 'PROCESSING'),
               (12, 1.0, 'Card issuer declined refund', 'FAILED')) v(n, ratio, reason, status) ON v.n = s.rn
)
INSERT INTO refund_orders (refund_no, merchant_id, payment_order_id, original_order_no, currency, original_amount, refund_amount, fee_refund_amt, net_deduct_amt, reason, status, created_at, completed_at)
SELECT 'RF' || to_char(created_at + interval '3 hours', 'YYYYMMDDHH24MI') || lpad(rn::text, 3, '0'),
  merchant_id, id, order_no, tx_currency, tx_amount,
  round(tx_amount * ratio, 2),
  round(merchant_fee_amt * ratio, 2),
  round(tx_amount * ratio, 2) - round(merchant_fee_amt * ratio, 2),
  reason, status, created_at + interval '3 hours',
  CASE WHEN status = 'PROCESSING' THEN NULL ELSE created_at + interval '1 day' END
FROM picked;