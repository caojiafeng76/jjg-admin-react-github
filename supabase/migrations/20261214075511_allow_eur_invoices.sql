alter table public.invoices
  drop constraint invoices_currency_check,
  add constraint invoices_currency_check check (currency in ('CNY', 'USD', 'EUR'));
