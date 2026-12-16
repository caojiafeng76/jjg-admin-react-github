---
title: Optimize RLS Policies for Performance
impact: HIGH
impactDescription: Reduce repeated work and verify with representative query plans
tags: rls, performance, security, optimization
---

## Optimize RLS Policies for Performance

Poorly written RLS policies can cause severe performance issues. Use subqueries and indexes strategically.

**Incorrect (function called for every row):**

```sql
create policy orders_policy on orders
  for select to authenticated using (auth.uid() = user_id);
```

**Correct (wrap functions in SELECT):**

```sql
create policy orders_policy on orders
  for select to authenticated using ((select auth.uid()) = user_id);
```

An uncorrelated subquery can be evaluated once per statement. A function depending on the row's team ID still needs a row-specific result.

`SECURITY DEFINER` uses the function owner's privileges. Check whether that role can bypass RLS on the relevant tables. Use a trusted, non-exposed schema and a fixed search path. Set privileges in the same transaction as creation. The policy role needs permission to call its helper. See [JJG access rules](../../../../.github/skills/supabase-rls-patterns/SKILL.md).

```sql
-- Create helper function in a private schema
create function private.is_team_member(p_team_id bigint)
returns boolean
language sql stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_members as m
    -- always check the calling user's identity inside the function
    where m.team_id = p_team_id and m.user_id = (select auth.uid())
  );
$$;

-- Limit the helper to roles that need it
revoke execute on function private.is_team_member(bigint) from PUBLIC, anon, authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on function private.is_team_member(bigint) to authenticated;

-- Separate example for team-scoped reads
create policy team_orders_policy on orders
  for select to authenticated using (private.is_team_member(team_id));
```

Check existing indexes and the query plan before adding an index.

```sql
create index orders_user_id_idx on orders (user_id);
```

Reference: [RLS Performance](https://supabase.com/docs/guides/database/postgres/row-level-security#rls-performance-recommendations)
