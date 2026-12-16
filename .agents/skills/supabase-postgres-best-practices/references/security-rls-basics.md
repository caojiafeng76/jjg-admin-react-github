---
title: Enable Row Level Security for Multi-Tenant Data
impact: CRITICAL
impactDescription: Database-enforced tenant isolation, prevent data leaks
tags: rls, row-level-security, multi-tenant, security
---

## Enable Row Level Security for Multi-Tenant Data

Row Level Security (RLS) enforces data access at the database level, ensuring users only see their own data.

**Incorrect (application-level filtering only):**

```sql
-- Relying only on application to filter
select * from orders where user_id = $current_user_id;

-- Bug or bypass means all data is exposed!
select * from orders;  -- Returns ALL orders
```

**Correct (database-enforced RLS):**

```sql
-- Enable RLS on the table
alter table orders enable row level security;

-- Example only for an auth user UUID column and an approved self-read rule
create policy orders_user_policy on orders
  for select
  to authenticated
  using (user_id = (select auth.uid()));
```

Check the table grants and all existing policies. In JJG an employee ID can differ from the Auth user ID. Resolve the actual binding and [operation-specific permissions](../../../../.github/skills/supabase-rls-patterns/SKILL.md) before implementing a policy. Test as the intended role. Owners normally bypass RLS unless forced, and superusers or roles with `BYPASSRLS` bypass it even then. See [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

Reference: [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
