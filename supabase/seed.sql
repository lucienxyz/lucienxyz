-- LOCAL TEST FIXTURES ONLY. Every institution here is fictional. Never run this against production.
insert into public.institutions (id, slug, name, kind, website, brand_color) values
  ('00000000-0000-4000-8000-000000000001', 'example-national', 'Example National Bank', 'bank', 'https://bank.example.com', '#1d4e89'),
  ('00000000-0000-4000-8000-000000000002', 'sample-credit-union', 'Sample Credit Union', 'credit_union', 'https://cu.example.com', '#8a3b12'),
  ('00000000-0000-4000-8000-000000000003', 'placeholder-invest', 'Placeholder Invest', 'brokerage', 'https://invest.example.com', '#4b3a8f'),
  ('00000000-0000-4000-8000-000000000004', 'demo-savings', 'Demo Savings Bank', 'bank', 'https://demo.example.com', '#0f6b6b');
insert into public.offers (id, slug, institution_id, category_id, name, summary, status, bonus_amount, bonus_type, bonus_is_up_to, tiers, min_opening_deposit,
  direct_deposit_required, direct_deposit_amount, required_balance, balance_hold_days, required_transactions, qualification_days, payout_days, monthly_fee, fee_waiver,
  early_closure_fee, nationwide, states, new_customer_only, repeat_months, inquiry, chexsystems, online_opening, promo_code, expires_on, official_url, verification, last_verified_at) values
  ('00000000-0000-4000-9000-000000000001', 'example-checking-300', '00000000-0000-4000-8000-000000000001', 'personal-checking', 'Everyday Checking welcome bonus', 'Fictional: open an account and set up direct deposit.', 'active', 300, 'cash', false, '[]', 25,
    true, 1000, 0, null, 0, 90, 15, 12, 'Keep $1,500 in the account or receive $500 in direct deposits each month', 25, true, '{}', true, 24, 'soft', 'yes', true, 'TEST300', current_date + 30, 'https://bank.example.com/checking', 'verified', now()),
  ('00000000-0000-4000-9000-000000000002', 'example-business-750', '00000000-0000-4000-8000-000000000001', 'business-checking', 'Business Checking bonus', 'Fictional: deposit new money and complete transactions.', 'active', 750, 'cash', true, '[{"amount":400,"requirement":"Deposit $5,000"},{"amount":750,"requirement":"Deposit $20,000"}]', 0,
    false, null, 20000, 60, 5, 60, 30, 15, 'Keep a $2,000 daily balance', null, false, '{TX,CA,NY}', true, 24, 'none', 'unknown', false, null, current_date + 9, 'https://bank.example.com/business', 'verified', now()),
  ('00000000-0000-4000-9000-000000000003', 'sample-cu-200', '00000000-0000-4000-8000-000000000002', 'credit-union', 'New member checking bonus', 'Fictional: join and use your debit card.', 'active', 200, 'cash', false, '[]', 5,
    false, null, 0, null, 10, 60, 30, 0, null, null, false, '{TX}', true, null, 'hard', 'unknown', true, null, null, 'https://cu.example.com/join', 'partial', now()),
  ('00000000-0000-4000-9000-000000000004', 'placeholder-invest-1000', '00000000-0000-4000-8000-000000000003', 'brokerage', 'Funding bonus', 'Fictional: move money to a new investment account.', 'active', 1000, 'cash', true, '[{"amount":100,"requirement":"Deposit $5,000"},{"amount":1000,"requirement":"Deposit $250,000"}]', 5000,
    false, null, 250000, 90, null, 45, 7, 0, null, null, true, '{}', null, null, 'none', 'no', true, null, current_date + 60, 'https://invest.example.com/bonus', 'verified', now()),
  ('00000000-0000-4000-9000-000000000005', 'demo-savings-150', '00000000-0000-4000-8000-000000000004', 'high-yield-savings', 'Savings starter bonus', 'Fictional: some details are deliberately unknown.', 'active', 150, 'cash', false, '[]', null,
    null, null, 10000, 90, null, 90, 30, null, null, null, null, '{}', null, null, 'unknown', 'unknown', null, null, current_date + 3, 'https://demo.example.com/save', 'partial', now()),
  ('00000000-0000-4000-9000-000000000006', 'example-ended-100', '00000000-0000-4000-8000-000000000001', 'personal-checking', 'Ended checking offer', 'Fictional and ended.', 'expired', 100, 'cash', false, '[]', 0,
    true, 500, 0, null, 0, 60, 30, 0, null, null, true, '{}', true, null, 'soft', 'yes', true, null, current_date - 20, 'https://bank.example.com/old', 'verified', now()),
  ('00000000-0000-4000-9000-000000000007', 'example-draft', '00000000-0000-4000-8000-000000000001', 'personal-checking', 'Unreleased draft offer', '', 'draft', 999, 'cash', false, '[]', null,
    null, null, null, null, null, null, null, null, null, null, null, '{}', null, null, 'unknown', 'unknown', null, null, null, 'https://bank.example.com/draft', 'unverified', null);
-- One offer in two categories.
update public.offers set extra_categories = '{personal-checking}' where slug = 'sample-cu-200';
insert into public.offer_sources (offer_id, institution_id, url, kind) values
  ('00000000-0000-4000-9000-000000000001', '00000000-0000-4000-8000-000000000001', 'https://bank.example.com/checking', 'official');
-- Lets the database call the local edge function, as pg_cron does in production.
select vault.create_secret('http://kong:8000/functions/v1', 'functions_url');
