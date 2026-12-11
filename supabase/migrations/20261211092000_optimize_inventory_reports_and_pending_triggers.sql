-- Stage 6 Migration 3:
--   1. Covering indexes across Jintan / Syney Materials / Workshop Misc stock-in, stock-out, and adjustment tables
--      plus Tooling report covering indexes, and pre-aggregated monthly reports
--   2. Unified FOR UPDATE row locking across Jintan / Syney Materials / Workshop Misc stock triggers
--   3. IS DISTINCT FROM dead-tuple reduction in ensure_*_inventory_row
--   4. Statement-level REFERENCING NEW/OLD TABLE pending-stock & audit triggers for Youmai & Tooling (O(N*P) -> O(N))
--   5. New tooling_inventory_adjustments table + trigger + SECURITY DEFINER get_tooling_monthly_summary with adjustment offsets

-- ============================================================
-- 1. Covering Indexes for Index-Only Scans on Monthly Reports
-- ============================================================
create index if not exists idx_jintan_parts_stock_in_created_cover
  on public.jintan_parts_stock_in (created_at) include (inventory_id, quantity);
create index if not exists idx_jintan_parts_stock_out_created_cover
  on public.jintan_parts_stock_out (created_at) include (inventory_id, quantity);
create index if not exists idx_jintan_profiles_stock_in_created_cover
  on public.jintan_profiles_stock_in (created_at) include (inventory_id, quantity);
create index if not exists idx_jintan_profiles_stock_out_created_cover
  on public.jintan_profiles_stock_out (created_at) include (inventory_id, quantity);
create index if not exists idx_jintan_materials_stock_in_created_cover
  on public.jintan_materials_stock_in (created_at) include (inventory_id, quantity);
create index if not exists idx_jintan_materials_stock_out_created_cover
  on public.jintan_materials_stock_out (created_at) include (inventory_id, quantity);

drop index if exists public.idx_jintan_inventory_adjustments_created_at;
create index if not exists idx_jintan_inventory_adjustments_created_cover
  on public.jintan_inventory_adjustments (created_at) include (category, inventory_id, difference);

create index if not exists idx_syney_materials_stock_in_created_cover
  on public.syney_materials_stock_in (created_at) include (inventory_id, quantity);
create index if not exists idx_syney_materials_stock_out_created_cover
  on public.syney_materials_stock_out (created_at) include (inventory_id, quantity);

drop index if exists public.idx_syney_materials_adjustments_created_at;
create index if not exists idx_syney_materials_adjustments_created_cover
  on public.syney_materials_inventory_adjustments (created_at) include (inventory_id, difference);

create index if not exists idx_workshop_misc_materials_stock_in_created_cover
  on public.workshop_misc_materials_stock_in (created_at)
  include (inventory_id, raw_material_quantity, semi_finished_quantity, finished_quantity, total_quantity);
create index if not exists idx_workshop_misc_materials_stock_out_created_cover
  on public.workshop_misc_materials_stock_out (created_at)
  include (inventory_id, raw_material_quantity, semi_finished_quantity, finished_quantity, total_quantity);

drop index if exists public.idx_workshop_misc_materials_adjustments_created_at;
create index if not exists idx_workshop_misc_materials_adjustments_created_cover
  on public.workshop_misc_materials_inventory_adjustments (created_at)
  include (inventory_id, raw_material_diff, semi_finished_diff, finished_diff, total_difference);

create index if not exists idx_tooling_stock_in_audited_created_cover
  on public.tooling_stock_in (created_at)
  include (tooling_data_id, stock_in_quantity)
  where status = '已审核';

create index if not exists idx_tooling_stock_out_audited_date_cover
  on public.tooling_stock_out (stock_out_date)
  include (tooling_data_id, stock_out_quantity)
  where status = '已审核';

-- ============================================================
-- 2. Monthly Reports: Per-Category / Per-Table Pre-Aggregation
-- ============================================================
create or replace function public.get_jintan_monthly_inventory_report(p_month date)
returns table(
  category text,
  inventory_id uuid,
  part_category text,
  item_type text,
  item_model text,
  item_name text,
  specification text,
  item_color text,
  material text,
  supplier text,
  opening_quantity bigint,
  stock_in_quantity bigint,
  stock_out_quantity bigint,
  stock_adjust_quantity bigint,
  closing_quantity bigint,
  current_quantity bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end timestamptz;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:jintan-monthly-report'))
      )
    )
  ) then
    raise exception '无权查看金檀月度报表' using errcode = '42501';
  end if;

  if p_month is null then
    raise exception '请选择报表月份' using errcode = '22004';
  end if;

  v_start := date_trunc('month', p_month)::timestamp at time zone 'Asia/Shanghai';
  v_end := (date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Asia/Shanghai';

  return query
  with parts_in as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_parts_stock_in as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  parts_out as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_parts_stock_out as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  profiles_in as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_profiles_stock_in as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  profiles_out as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_profiles_stock_out as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  materials_in as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_materials_stock_in as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  materials_out as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_materials_stock_out as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  adjust_agg as materialized (
    select
      a.category,
      a.inventory_id,
      coalesce(sum(a.difference), 0)::bigint as total_since_start,
      coalesce(sum(a.difference) filter (where a.created_at < v_end), 0)::bigint as month_qty
    from public.jintan_inventory_adjustments as a
    where a.created_at >= v_start
    group by a.category, a.inventory_id
  ),
  parts_rows as (
    select
      1 as category_rank,
      'parts'::text as category,
      i.id as inventory_id,
      i.part_category,
      i.item_type,
      ''::text as item_model,
      i.part_name as item_name,
      i.specification,
      i.color as item_color,
      i.material,
      i.supplier,
      (
        i.quantity::bigint
        - coalesce(si.total_since_start, 0)
        + coalesce(so.total_since_start, 0)
        - coalesce(adj.total_since_start, 0)
      ) as opening_quantity,
      coalesce(si.month_qty, 0) as stock_in_quantity,
      coalesce(so.month_qty, 0) as stock_out_quantity,
      coalesce(adj.month_qty, 0) as stock_adjust_quantity,
      (
        i.quantity::bigint
        - (coalesce(si.total_since_start, 0) - coalesce(si.month_qty, 0))
        + (coalesce(so.total_since_start, 0) - coalesce(so.month_qty, 0))
        - (coalesce(adj.total_since_start, 0) - coalesce(adj.month_qty, 0))
      ) as closing_quantity,
      i.quantity::bigint as current_quantity
    from public.jintan_parts_inventory as i
    left join parts_in as si on si.inventory_id = i.id
    left join parts_out as so on so.inventory_id = i.id
    left join adjust_agg as adj on adj.category = 'parts' and adj.inventory_id = i.id
  ),
  profiles_rows as (
    select
      2 as category_rank,
      'profiles'::text as category,
      i.id as inventory_id,
      ''::text as part_category,
      i.item_type,
      i.profile_model as item_model,
      i.profile_name as item_name,
      i.specification,
      i.color as item_color,
      i.material,
      ''::text as supplier,
      (
        i.quantity::bigint
        - coalesce(si.total_since_start, 0)
        + coalesce(so.total_since_start, 0)
        - coalesce(adj.total_since_start, 0)
      ) as opening_quantity,
      coalesce(si.month_qty, 0) as stock_in_quantity,
      coalesce(so.month_qty, 0) as stock_out_quantity,
      coalesce(adj.month_qty, 0) as stock_adjust_quantity,
      (
        i.quantity::bigint
        - (coalesce(si.total_since_start, 0) - coalesce(si.month_qty, 0))
        + (coalesce(so.total_since_start, 0) - coalesce(so.month_qty, 0))
        - (coalesce(adj.total_since_start, 0) - coalesce(adj.month_qty, 0))
      ) as closing_quantity,
      i.quantity::bigint as current_quantity
    from public.jintan_profiles_inventory as i
    left join profiles_in as si on si.inventory_id = i.id
    left join profiles_out as so on so.inventory_id = i.id
    left join adjust_agg as adj on adj.category = 'profiles' and adj.inventory_id = i.id
  ),
  materials_rows as (
    select
      3 as category_rank,
      'materials'::text as category,
      i.id as inventory_id,
      ''::text as part_category,
      i.item_type,
      i.material_model as item_model,
      i.material_name as item_name,
      i.specification,
      ''::text as item_color,
      i.material,
      ''::text as supplier,
      (
        i.quantity::bigint
        - coalesce(si.total_since_start, 0)
        + coalesce(so.total_since_start, 0)
        - coalesce(adj.total_since_start, 0)
      ) as opening_quantity,
      coalesce(si.month_qty, 0) as stock_in_quantity,
      coalesce(so.month_qty, 0) as stock_out_quantity,
      coalesce(adj.month_qty, 0) as stock_adjust_quantity,
      (
        i.quantity::bigint
        - (coalesce(si.total_since_start, 0) - coalesce(si.month_qty, 0))
        + (coalesce(so.total_since_start, 0) - coalesce(so.month_qty, 0))
        - (coalesce(adj.total_since_start, 0) - coalesce(adj.month_qty, 0))
      ) as closing_quantity,
      i.quantity::bigint as current_quantity
    from public.jintan_materials_inventory as i
    left join materials_in as si on si.inventory_id = i.id
    left join materials_out as so on so.inventory_id = i.id
    left join adjust_agg as adj on adj.category = 'materials' and adj.inventory_id = i.id
  ),
  combined as (
    select * from parts_rows
    union all
    select * from profiles_rows
    union all
    select * from materials_rows
  )
  select
    c.category,
    c.inventory_id,
    c.part_category,
    c.item_type,
    c.item_model,
    c.item_name,
    c.specification,
    c.item_color,
    c.material,
    c.supplier,
    c.opening_quantity,
    c.stock_in_quantity,
    c.stock_out_quantity,
    c.stock_adjust_quantity,
    c.closing_quantity,
    c.current_quantity
  from combined as c
  order by c.category_rank, c.part_category, c.item_model, c.item_name, c.specification, c.item_color, c.item_type;
end;
$function$;

revoke all on function public.get_jintan_monthly_inventory_report(date) from public, anon;
grant execute on function public.get_jintan_monthly_inventory_report(date) to authenticated, service_role;

create or replace function public.get_syney_materials_monthly_report(p_month date)
returns table(
  inventory_id uuid,
  material_name text,
  specification text,
  unit text,
  opening_quantity bigint,
  stock_in_quantity bigint,
  stock_out_quantity bigint,
  stock_adjust_quantity bigint,
  closing_quantity bigint,
  current_quantity bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end timestamptz;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:syney-materials-monthly-report'))
      )
    )
  ) then
    raise exception '无权查看西尼材料月度报表' using errcode = '42501';
  end if;

  if p_month is null then
    raise exception '请选择报表月份' using errcode = '22004';
  end if;

  v_start := date_trunc('month', p_month)::timestamp at time zone 'Asia/Shanghai';
  v_end := (date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Asia/Shanghai';

  return query
  with in_agg as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.syney_materials_stock_in as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  out_agg as (
    select
      s.inventory_id,
      coalesce(sum(s.quantity), 0)::bigint as total_since_start,
      coalesce(sum(s.quantity) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.syney_materials_stock_out as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  adj_agg as (
    select
      a.inventory_id,
      coalesce(sum(a.difference), 0)::bigint as total_since_start,
      coalesce(sum(a.difference) filter (where a.created_at < v_end), 0)::bigint as month_qty
    from public.syney_materials_inventory_adjustments as a
    where a.created_at >= v_start
    group by a.inventory_id
  )
  select
    i.id as inventory_id,
    i.material_name,
    i.specification,
    i.unit,
    (
      i.quantity::bigint
      - coalesce(si.total_since_start, 0)
      + coalesce(so.total_since_start, 0)
      - coalesce(adj.total_since_start, 0)
    ) as opening_quantity,
    coalesce(si.month_qty, 0) as stock_in_quantity,
    coalesce(so.month_qty, 0) as stock_out_quantity,
    coalesce(adj.month_qty, 0) as stock_adjust_quantity,
    (
      i.quantity::bigint
      - (coalesce(si.total_since_start, 0) - coalesce(si.month_qty, 0))
      + (coalesce(so.total_since_start, 0) - coalesce(so.month_qty, 0))
      - (coalesce(adj.total_since_start, 0) - coalesce(adj.month_qty, 0))
    ) as closing_quantity,
    i.quantity::bigint as current_quantity
  from public.syney_materials_inventory as i
  left join in_agg as si on si.inventory_id = i.id
  left join out_agg as so on so.inventory_id = i.id
  left join adj_agg as adj on adj.inventory_id = i.id
  order by i.material_name, i.specification;
end;
$function$;

revoke all on function public.get_syney_materials_monthly_report(date) from public, anon;
grant execute on function public.get_syney_materials_monthly_report(date) to authenticated, service_role;

create or replace function public.get_workshop_misc_materials_monthly_report(
  p_month date,
  p_stage text default 'total'::text
)
returns table(
  inventory_id uuid,
  model text,
  customer_model text,
  specification text,
  category text,
  opening_quantity bigint,
  stock_in_quantity bigint,
  stock_out_quantity bigint,
  stock_adjust_quantity bigint,
  closing_quantity bigint,
  current_quantity bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
#variable_conflict use_column
declare
  v_start timestamptz;
  v_end timestamptz;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:workshop-misc-materials-monthly-report'))
      )
    )
  ) then
    raise exception '无权查看车间杂项材料月度报表' using errcode = '42501';
  end if;

  if p_month is null then
    raise exception '请选择报表月份' using errcode = '22004';
  end if;

  if p_stage is null or p_stage not in ('total', 'raw', 'semi', 'finished') then
    raise exception '不支持的统计维度' using errcode = '22023';
  end if;

  v_start := date_trunc('month', p_month)::timestamp at time zone 'Asia/Shanghai';
  v_end := (date_trunc('month', p_month) + interval '1 month')::timestamp at time zone 'Asia/Shanghai';

  return query
  with in_agg as (
    select
      s.inventory_id,
      coalesce(sum((case p_stage
        when 'raw' then s.raw_material_quantity
        when 'semi' then s.semi_finished_quantity
        when 'finished' then s.finished_quantity
        else s.total_quantity
      end)::bigint), 0)::bigint as total_since_start,
      coalesce(sum((case p_stage
        when 'raw' then s.raw_material_quantity
        when 'semi' then s.semi_finished_quantity
        when 'finished' then s.finished_quantity
        else s.total_quantity
      end)::bigint) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.workshop_misc_materials_stock_in as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  out_agg as (
    select
      s.inventory_id,
      coalesce(sum((case p_stage
        when 'raw' then s.raw_material_quantity
        when 'semi' then s.semi_finished_quantity
        when 'finished' then s.finished_quantity
        else s.total_quantity
      end)::bigint), 0)::bigint as total_since_start,
      coalesce(sum((case p_stage
        when 'raw' then s.raw_material_quantity
        when 'semi' then s.semi_finished_quantity
        when 'finished' then s.finished_quantity
        else s.total_quantity
      end)::bigint) filter (where s.created_at < v_end), 0)::bigint as month_qty
    from public.workshop_misc_materials_stock_out as s
    where s.created_at >= v_start
    group by s.inventory_id
  ),
  adj_agg as (
    select
      a.inventory_id,
      coalesce(sum((case p_stage
        when 'raw' then a.raw_material_diff
        when 'semi' then a.semi_finished_diff
        when 'finished' then a.finished_diff
        else a.total_difference
      end)::bigint), 0)::bigint as total_since_start,
      coalesce(sum((case p_stage
        when 'raw' then a.raw_material_diff
        when 'semi' then a.semi_finished_diff
        when 'finished' then a.finished_diff
        else a.total_difference
      end)::bigint) filter (where a.created_at < v_end), 0)::bigint as month_qty
    from public.workshop_misc_materials_inventory_adjustments as a
    where a.created_at >= v_start
    group by a.inventory_id
  ),
  base_inventory as (
    select
      i.id,
      i.model,
      i.customer_model,
      i.specification,
      i.category,
      (case p_stage
        when 'raw' then i.raw_material_quantity
        when 'semi' then i.semi_finished_quantity
        when 'finished' then i.finished_quantity
        else i.total_quantity
      end)::bigint as stage_current_quantity
    from public.workshop_misc_materials_inventory as i
  )
  select
    i.id as inventory_id,
    i.model,
    i.customer_model,
    i.specification,
    i.category,
    (
      i.stage_current_quantity
      - coalesce(si.total_since_start, 0)
      + coalesce(so.total_since_start, 0)
      - coalesce(adj.total_since_start, 0)
    ) as opening_quantity,
    coalesce(si.month_qty, 0) as stock_in_quantity,
    coalesce(so.month_qty, 0) as stock_out_quantity,
    coalesce(adj.month_qty, 0) as stock_adjust_quantity,
    (
      i.stage_current_quantity
      - (coalesce(si.total_since_start, 0) - coalesce(si.month_qty, 0))
      + (coalesce(so.total_since_start, 0) - coalesce(so.month_qty, 0))
      - (coalesce(adj.total_since_start, 0) - coalesce(adj.month_qty, 0))
    ) as closing_quantity,
    i.stage_current_quantity as current_quantity
  from base_inventory as i
  left join in_agg as si on si.inventory_id = i.id
  left join out_agg as so on so.inventory_id = i.id
  left join adj_agg as adj on adj.inventory_id = i.id
  order by i.model, i.customer_model, i.specification, i.category;
end;
$function$;

revoke all on function public.get_workshop_misc_materials_monthly_report(date, text) from public, anon;
grant execute on function public.get_workshop_misc_materials_monthly_report(date, text) to authenticated, service_role;

-- ============================================================
-- 3. Unified FOR UPDATE Row Locks Across Jintan / Syney / Workshop Misc
-- ============================================================
create or replace function public.handle_jintan_parts_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select part_category, item_type, part_name, specification, color, material, supplier
      into new.part_category, new.item_type, new.part_name, new.specification, new.color, new.material, new.supplier
    from public.jintan_parts_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '配件库存不存在，无法入库';
    end if;

    update public.jintan_parts_inventory
    set quantity = quantity + new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.part_category, new.item_type, new.part_name, new.specification, new.color,
        new.material, new.supplier, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.part_category, old.item_type, old.part_name, old.specification, old.color,
        old.material, old.supplier, old.quantity, old.created_at) then
      raise exception '入库记录仅允许修改备注';
    end if;
    return new;
  end if;

  select quantity
    into v_quantity
  from public.jintan_parts_inventory
  where id = old.inventory_id
  for update;

  if not found or v_quantity < old.quantity then
    raise exception '当前库存不足，无法删除该入库记录';
  end if;

  update public.jintan_parts_inventory
  set quantity = quantity - old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_jintan_parts_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select part_category, item_type, part_name, specification, color, material, supplier, quantity
      into new.part_category, new.item_type, new.part_name, new.specification, new.color, new.material, new.supplier, v_quantity
    from public.jintan_parts_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '配件库存不存在，无法出库';
    end if;

    if v_quantity < new.quantity then
      raise exception '当前库存不足，无法出库';
    end if;

    update public.jintan_parts_inventory
    set quantity = quantity - new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.part_category, new.item_type, new.part_name, new.specification, new.color,
        new.material, new.supplier, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.part_category, old.item_type, old.part_name, old.specification, old.color,
        old.material, old.supplier, old.quantity, old.created_at) then
      raise exception '出库记录仅允许修改备注';
    end if;
    return new;
  end if;

  perform 1
  from public.jintan_parts_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '配件库存不存在，无法回补库存';
  end if;

  update public.jintan_parts_inventory
  set quantity = quantity + old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_jintan_profiles_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select item_type, profile_model, profile_name, specification, color, material
      into new.item_type, new.profile_model, new.profile_name, new.specification, new.color, new.material
    from public.jintan_profiles_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '型材库存不存在，无法入库';
    end if;

    update public.jintan_profiles_inventory
    set quantity = quantity + new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.item_type, new.profile_model, new.profile_name,
        new.specification, new.color, new.material, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.item_type, old.profile_model, old.profile_name,
        old.specification, old.color, old.material, old.quantity, old.created_at) then
      raise exception '入库记录仅允许修改备注';
    end if;
    return new;
  end if;

  select quantity
    into v_quantity
  from public.jintan_profiles_inventory
  where id = old.inventory_id
  for update;

  if not found or v_quantity < old.quantity then
    raise exception '当前库存不足，无法删除该入库记录';
  end if;

  update public.jintan_profiles_inventory
  set quantity = quantity - old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_jintan_profiles_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select item_type, profile_model, profile_name, specification, color, material, quantity
      into new.item_type, new.profile_model, new.profile_name, new.specification, new.color, new.material, v_quantity
    from public.jintan_profiles_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '型材库存不存在，无法出库';
    end if;

    if v_quantity < new.quantity then
      raise exception '当前库存不足，无法出库';
    end if;

    update public.jintan_profiles_inventory
    set quantity = quantity - new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.item_type, new.profile_model, new.profile_name,
        new.specification, new.color, new.material, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.item_type, old.profile_model, old.profile_name,
        old.specification, old.color, old.material, old.quantity, old.created_at) then
      raise exception '出库记录仅允许修改备注';
    end if;
    return new;
  end if;

  perform 1
  from public.jintan_profiles_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '型材库存不存在，无法回补库存';
  end if;

  update public.jintan_profiles_inventory
  set quantity = quantity + old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_jintan_materials_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select item_type, material_model, material_name, specification, material
      into new.item_type, new.material_model, new.material_name, new.specification, new.material
    from public.jintan_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '素材库存不存在，无法入库';
    end if;

    update public.jintan_materials_inventory
    set quantity = quantity + new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.item_type, new.material_model, new.material_name,
        new.specification, new.material, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.item_type, old.material_model, old.material_name,
        old.specification, old.material, old.quantity, old.created_at) then
      raise exception '入库记录仅允许修改备注';
    end if;
    return new;
  end if;

  select quantity
    into v_quantity
  from public.jintan_materials_inventory
  where id = old.inventory_id
  for update;

  if not found or v_quantity < old.quantity then
    raise exception '当前库存不足，无法删除该入库记录';
  end if;

  update public.jintan_materials_inventory
  set quantity = quantity - old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_jintan_materials_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select item_type, material_model, material_name, specification, material, quantity
      into new.item_type, new.material_model, new.material_name, new.specification, new.material, v_quantity
    from public.jintan_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '素材库存不存在，无法出库';
    end if;

    if v_quantity < new.quantity then
      raise exception '当前库存不足，无法出库';
    end if;

    update public.jintan_materials_inventory
    set quantity = quantity - new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.item_type, new.material_model, new.material_name,
        new.specification, new.material, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.item_type, old.material_model, old.material_name,
        old.specification, old.material, old.quantity, old.created_at) then
      raise exception '出库记录仅允许修改备注';
    end if;
    return new;
  end if;

  perform 1
  from public.jintan_materials_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '素材库存不存在，无法回补库存';
  end if;

  update public.jintan_materials_inventory
  set quantity = quantity + old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_syney_materials_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select material_name, specification, unit
      into new.material_name, new.specification, new.unit
    from public.syney_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '材料库存不存在，无法入库';
    end if;

    update public.syney_materials_inventory
    set quantity = quantity + new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.material_name, new.specification,
        new.unit, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.material_name, old.specification,
        old.unit, old.quantity, old.created_at) then
      raise exception '入库记录仅允许修改备注';
    end if;
    return new;
  end if;

  select quantity
    into v_quantity
  from public.syney_materials_inventory
  where id = old.inventory_id
  for update;

  if not found or v_quantity < old.quantity then
    raise exception '当前库存不足，无法删除该入库记录';
  end if;

  update public.syney_materials_inventory
  set quantity = quantity - old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_syney_materials_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_quantity integer;
begin
  if tg_op = 'INSERT' then
    select material_name, specification, unit, quantity
      into new.material_name, new.specification, new.unit, v_quantity
    from public.syney_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '材料库存不存在，无法出库';
    end if;

    if v_quantity < new.quantity then
      raise exception '当前库存不足，无法出库';
    end if;

    update public.syney_materials_inventory
    set quantity = quantity - new.quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.material_name, new.specification,
        new.unit, new.quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.material_name, old.specification,
        old.unit, old.quantity, old.created_at) then
      raise exception '出库记录仅允许修改备注';
    end if;
    return new;
  end if;

  perform 1
  from public.syney_materials_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '材料库存不存在，无法回补库存';
  end if;

  update public.syney_materials_inventory
  set quantity = quantity + old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

create or replace function public.handle_workshop_misc_materials_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_raw integer;
  v_semi integer;
  v_finished integer;
begin
  if tg_op = 'INSERT' then
    select model, customer_model, specification, category,
           raw_material_quantity, semi_finished_quantity, finished_quantity
      into new.model, new.customer_model, new.specification, new.category,
           v_raw, v_semi, v_finished
    from public.workshop_misc_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '材料库存不存在，无法出库';
    end if;

    if v_raw < new.raw_material_quantity then
      raise exception '当前原材料库存不足，无法出库';
    end if;
    if v_semi < new.semi_finished_quantity then
      raise exception '当前半成品库存不足，无法出库';
    end if;
    if v_finished < new.finished_quantity then
      raise exception '当前成品库存不足，无法出库';
    end if;

    update public.workshop_misc_materials_inventory
    set raw_material_quantity = raw_material_quantity - new.raw_material_quantity,
        semi_finished_quantity = semi_finished_quantity - new.semi_finished_quantity,
        finished_quantity = finished_quantity - new.finished_quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.model, new.customer_model, new.specification, new.category,
        new.raw_material_quantity, new.semi_finished_quantity, new.finished_quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.model, old.customer_model, old.specification, old.category,
        old.raw_material_quantity, old.semi_finished_quantity, old.finished_quantity, old.created_at) then
      raise exception '出库记录仅允许修改备注';
    end if;
    return new;
  end if;

  perform 1
  from public.workshop_misc_materials_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '材料库存不存在，无法回补库存';
  end if;

  update public.workshop_misc_materials_inventory
  set raw_material_quantity = raw_material_quantity + old.raw_material_quantity,
      semi_finished_quantity = semi_finished_quantity + old.semi_finished_quantity,
      finished_quantity = finished_quantity + old.finished_quantity
  where id = old.inventory_id;

  return old;
end;
$function$;

-- ============================================================
-- 4. Tooling & Youmai ensure_* (IS DISTINCT FROM) + Statement-Level Triggers (O(N))
-- ============================================================
create or replace function public.ensure_tooling_inventory_row(
  target_tooling_data_id uuid,
  snapshot_tool_code text,
  snapshot_tool_name text,
  snapshot_tool_spec text,
  snapshot_material text,
  snapshot_unit_price numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.tooling_inventory (
    tooling_data_id,
    tool_code,
    tool_name,
    tool_spec,
    material,
    unit_price
  )
  values (
    target_tooling_data_id,
    snapshot_tool_code,
    snapshot_tool_name,
    snapshot_tool_spec,
    snapshot_material,
    snapshot_unit_price
  )
  on conflict (tooling_data_id) do update
  set tool_code = excluded.tool_code,
      tool_name = excluded.tool_name,
      tool_spec = excluded.tool_spec,
      material = excluded.material,
      unit_price = excluded.unit_price,
      updated_at = now()
  where (
    public.tooling_inventory.tool_code,
    public.tooling_inventory.tool_name,
    public.tooling_inventory.tool_spec,
    public.tooling_inventory.material,
    public.tooling_inventory.unit_price
  ) is distinct from (
    excluded.tool_code,
    excluded.tool_name,
    excluded.tool_spec,
    excluded.material,
    excluded.unit_price
  );
end;
$function$;

revoke all on function public.ensure_tooling_inventory_row(uuid, text, text, text, text, numeric) from public, anon;

create or replace function public.ensure_youmai_finished_goods_inventory_row(
  target_product_data_id uuid,
  snapshot_material_code text,
  snapshot_material_name text,
  snapshot_model text,
  snapshot_specification text,
  snapshot_specific_gravity numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.youmai_finished_goods_inventory (
    product_data_id,
    material_code,
    material_name,
    model,
    specification,
    specific_gravity
  )
  values (
    target_product_data_id,
    snapshot_material_code,
    snapshot_material_name,
    snapshot_model,
    snapshot_specification,
    snapshot_specific_gravity
  )
  on conflict (product_data_id) do update
  set material_code = excluded.material_code,
      material_name = excluded.material_name,
      model = excluded.model,
      specification = excluded.specification,
      specific_gravity = excluded.specific_gravity,
      updated_at = now()
  where (
    public.youmai_finished_goods_inventory.material_code,
    public.youmai_finished_goods_inventory.material_name,
    public.youmai_finished_goods_inventory.model,
    public.youmai_finished_goods_inventory.specification,
    public.youmai_finished_goods_inventory.specific_gravity
  ) is distinct from (
    excluded.material_code,
    excluded.material_name,
    excluded.model,
    excluded.specification,
    excluded.specific_gravity
  );
end;
$function$;

revoke all on function public.ensure_youmai_finished_goods_inventory_row(uuid, text, text, text, text, numeric) from public, anon;

-- Harden helper functions with fixed search_path & SECURITY DEFINER
create or replace function public.refresh_tooling_inventory_pending_stock_in(target_tooling_data_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update public.tooling_inventory
  set pending_stock_in = coalesce(
    (
      select sum(stock_in_quantity)
      from public.tooling_stock_in
      where tooling_data_id = target_tooling_data_id
        and status = '待审核'
    ),
    0::numeric
  )
  where tooling_data_id = target_tooling_data_id;
end;
$function$;

revoke all on function public.refresh_tooling_inventory_pending_stock_in(uuid) from public, anon;

create or replace function public.refresh_tooling_inventory_pending_stock_out(target_tooling_data_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update public.tooling_inventory
  set pending_stock_out = coalesce(
    (
      select sum(stock_out_quantity)
      from public.tooling_stock_out
      where tooling_data_id = target_tooling_data_id
        and status = '待审核'
    ),
    0::numeric
  )
  where tooling_data_id = target_tooling_data_id;
end;
$function$;

revoke all on function public.refresh_tooling_inventory_pending_stock_out(uuid) from public, anon;

create or replace function public.refresh_youmai_inventory_pending_stock_in(target_product_data_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update public.youmai_finished_goods_inventory
  set pending_stock_in = coalesce(
    (
      select sum(stock_in_quantity)
      from public.youmai_finished_goods_stock_in
      where product_data_id = target_product_data_id
        and status = '待审核'
    ),
    0::numeric
  )
  where product_data_id = target_product_data_id;
end;
$function$;

revoke all on function public.refresh_youmai_inventory_pending_stock_in(uuid) from public, anon;

create or replace function public.refresh_youmai_inventory_pending_stock_out(target_product_data_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  update public.youmai_finished_goods_inventory
  set pending_stock_out = coalesce(
    (
      select sum(stock_out_quantity)
      from public.youmai_finished_goods_stock_out
      where product_data_id = target_product_data_id
        and status = '待审核'
    ),
    0::numeric
  )
  where product_data_id = target_product_data_id;
end;
$function$;

revoke all on function public.refresh_youmai_inventory_pending_stock_out(uuid) from public, anon;

-- Replace per-row Tooling stock_in/stock_out sync triggers with statement-level incremental triggers
drop trigger if exists sync_tooling_stock_in_inventory on public.tooling_stock_in;
drop trigger if exists sync_tooling_stock_in_after_insert on public.tooling_stock_in;
drop trigger if exists sync_tooling_stock_in_after_update on public.tooling_stock_in;
drop trigger if exists sync_tooling_stock_in_after_delete on public.tooling_stock_in;

drop trigger if exists sync_tooling_stock_out_inventory on public.tooling_stock_out;
drop trigger if exists sync_tooling_stock_out_after_insert on public.tooling_stock_out;
drop trigger if exists sync_tooling_stock_out_after_update on public.tooling_stock_out;
drop trigger if exists sync_tooling_stock_out_after_delete on public.tooling_stock_out;

create or replace function public.handle_tooling_stock_in_statement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row record;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.tooling_inventory (
      tooling_data_id,
      tool_code,
      tool_name,
      tool_spec,
      material,
      unit_price
    )
    select distinct on (nr.tooling_data_id)
      nr.tooling_data_id,
      nr.tool_code,
      nr.tool_name,
      nr.tool_spec,
      nr.material,
      nr.unit_price
    from new_rows as nr
    order by nr.tooling_data_id, nr.updated_at desc, nr.created_at desc
    on conflict (tooling_data_id) do update
    set tool_code = excluded.tool_code,
        tool_name = excluded.tool_name,
        tool_spec = excluded.tool_spec,
        material = excluded.material,
        unit_price = excluded.unit_price,
        updated_at = now()
    where (
      public.tooling_inventory.tool_code,
      public.tooling_inventory.tool_name,
      public.tooling_inventory.tool_spec,
      public.tooling_inventory.material,
      public.tooling_inventory.unit_price
    ) is distinct from (
      excluded.tool_code,
      excluded.tool_name,
      excluded.tool_spec,
      excluded.material,
      excluded.unit_price
    );
  end if;

  if tg_op = 'INSERT' then
    for v_row in
      with deltas as (
        select
          nr.tooling_data_id,
          coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '已审核'), 0::numeric) as audited_delta,
          coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '待审核'), 0::numeric) as pending_delta
        from new_rows as nr
        group by nr.tooling_data_id
        having coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '已审核'), 0::numeric) <> 0
            or coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '待审核'), 0::numeric) <> 0
      )
      select d.tooling_data_id, d.audited_delta, d.pending_delta, ti.current_stock, ti.pending_stock_in
      from deltas as d
      join public.tooling_inventory as ti
        on ti.tooling_data_id = d.tooling_data_id
      order by d.tooling_data_id
      for update of ti
    loop
      update public.tooling_inventory
      set current_stock = v_row.current_stock + v_row.audited_delta,
          pending_stock_in = v_row.pending_stock_in + v_row.pending_delta
      where tooling_data_id = v_row.tooling_data_id;
    end loop;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    for v_row in
      with events as (
        select
          orow.tooling_data_id,
          case when orow.status = '已审核' then -orow.stock_in_quantity else 0::numeric end as audited_delta,
          case when orow.status = '待审核' then -orow.stock_in_quantity else 0::numeric end as pending_delta
        from old_rows as orow
        union all
        select
          nrow.tooling_data_id,
          case when nrow.status = '已审核' then nrow.stock_in_quantity else 0::numeric end as audited_delta,
          case when nrow.status = '待审核' then nrow.stock_in_quantity else 0::numeric end as pending_delta
        from new_rows as nrow
      ),
      deltas as (
        select
          e.tooling_data_id,
          sum(e.audited_delta) as audited_delta,
          sum(e.pending_delta) as pending_delta
        from events as e
        group by e.tooling_data_id
        having sum(e.audited_delta) <> 0 or sum(e.pending_delta) <> 0
      )
      select d.tooling_data_id, d.audited_delta, d.pending_delta, ti.current_stock, ti.pending_stock_in
      from deltas as d
      join public.tooling_inventory as ti
        on ti.tooling_data_id = d.tooling_data_id
      order by d.tooling_data_id
      for update of ti
    loop
      if v_row.current_stock + v_row.audited_delta < 0::numeric then
        raise exception '刀具库存不足，无法扣减入库库存';
      end if;

      update public.tooling_inventory
      set current_stock = v_row.current_stock + v_row.audited_delta,
          pending_stock_in = case
            when v_row.pending_stock_in + v_row.pending_delta < 0::numeric then coalesce((
              select sum(si.stock_in_quantity)
              from public.tooling_stock_in as si
              where si.tooling_data_id = v_row.tooling_data_id and si.status = '待审核'
            ), 0::numeric)
            else v_row.pending_stock_in + v_row.pending_delta
          end
      where tooling_data_id = v_row.tooling_data_id;
    end loop;
    return null;
  end if;

  for v_row in
    with deltas as (
      select
        orow.tooling_data_id,
        coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '已审核'), 0::numeric) as audited_out,
        coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '待审核'), 0::numeric) as pending_out
      from old_rows as orow
      group by orow.tooling_data_id
      having coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '已审核'), 0::numeric) <> 0
          or coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '待审核'), 0::numeric) <> 0
    )
    select d.tooling_data_id, d.audited_out, d.pending_out, ti.current_stock, ti.pending_stock_in
    from deltas as d
    join public.tooling_inventory as ti
      on ti.tooling_data_id = d.tooling_data_id
    order by d.tooling_data_id
    for update of ti
  loop
    if v_row.current_stock - v_row.audited_out < 0::numeric then
      raise exception '刀具库存不足，无法删除入库记录';
    end if;

    update public.tooling_inventory
    set current_stock = v_row.current_stock - v_row.audited_out,
        pending_stock_in = case
          when v_row.pending_stock_in - v_row.pending_out < 0::numeric then coalesce((
            select sum(si.stock_in_quantity)
            from public.tooling_stock_in as si
            where si.tooling_data_id = v_row.tooling_data_id and si.status = '待审核'
          ), 0::numeric)
          else v_row.pending_stock_in - v_row.pending_out
        end
    where tooling_data_id = v_row.tooling_data_id;
  end loop;
  return null;
end;
$function$;

revoke all on function public.handle_tooling_stock_in_statement() from public, anon;

create trigger sync_tooling_stock_in_after_insert
after insert on public.tooling_stock_in
referencing new table as new_rows
for each statement execute function public.handle_tooling_stock_in_statement();

create trigger sync_tooling_stock_in_after_update
after update on public.tooling_stock_in
referencing old table as old_rows new table as new_rows
for each statement execute function public.handle_tooling_stock_in_statement();

create trigger sync_tooling_stock_in_after_delete
after delete on public.tooling_stock_in
referencing old table as old_rows
for each statement execute function public.handle_tooling_stock_in_statement();

create or replace function public.handle_tooling_stock_out_statement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row record;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.tooling_inventory (
      tooling_data_id,
      tool_code,
      tool_name,
      tool_spec,
      material,
      unit_price
    )
    select distinct on (nr.tooling_data_id)
      nr.tooling_data_id,
      nr.tool_code,
      nr.tool_name,
      nr.tool_spec,
      nr.material,
      nr.unit_price
    from new_rows as nr
    order by nr.tooling_data_id, nr.updated_at desc, nr.created_at desc
    on conflict (tooling_data_id) do update
    set tool_code = excluded.tool_code,
        tool_name = excluded.tool_name,
        tool_spec = excluded.tool_spec,
        material = excluded.material,
        unit_price = excluded.unit_price,
        updated_at = now()
    where (
      public.tooling_inventory.tool_code,
      public.tooling_inventory.tool_name,
      public.tooling_inventory.tool_spec,
      public.tooling_inventory.material,
      public.tooling_inventory.unit_price
    ) is distinct from (
      excluded.tool_code,
      excluded.tool_name,
      excluded.tool_spec,
      excluded.material,
      excluded.unit_price
    );
  end if;

  if tg_op = 'INSERT' then
    for v_row in
      with deltas as (
        select
          nr.tooling_data_id,
          coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '已审核'), 0::numeric) as audited_out_delta,
          coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '待审核'), 0::numeric) as pending_delta
        from new_rows as nr
        group by nr.tooling_data_id
        having coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '已审核'), 0::numeric) <> 0
            or coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '待审核'), 0::numeric) <> 0
      )
      select d.tooling_data_id, d.audited_out_delta, d.pending_delta, ti.current_stock, ti.pending_stock_out
      from deltas as d
      join public.tooling_inventory as ti
        on ti.tooling_data_id = d.tooling_data_id
      order by d.tooling_data_id
      for update of ti
    loop
      if v_row.current_stock - v_row.audited_out_delta < 0::numeric then
        raise exception '刀具库存不足，无法审核出库';
      end if;

      update public.tooling_inventory
      set current_stock = v_row.current_stock - v_row.audited_out_delta,
          pending_stock_out = v_row.pending_stock_out + v_row.pending_delta
      where tooling_data_id = v_row.tooling_data_id;
    end loop;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    for v_row in
      with events as (
        select
          orow.tooling_data_id,
          case when orow.status = '已审核' then -orow.stock_out_quantity else 0::numeric end as audited_out_delta,
          case when orow.status = '待审核' then -orow.stock_out_quantity else 0::numeric end as pending_delta
        from old_rows as orow
        union all
        select
          nrow.tooling_data_id,
          case when nrow.status = '已审核' then nrow.stock_out_quantity else 0::numeric end as audited_out_delta,
          case when nrow.status = '待审核' then nrow.stock_out_quantity else 0::numeric end as pending_delta
        from new_rows as nrow
      ),
      deltas as (
        select
          e.tooling_data_id,
          sum(e.audited_out_delta) as audited_out_delta,
          sum(e.pending_delta) as pending_delta
        from events as e
        group by e.tooling_data_id
        having sum(e.audited_out_delta) <> 0 or sum(e.pending_delta) <> 0
      )
      select d.tooling_data_id, d.audited_out_delta, d.pending_delta, ti.current_stock, ti.pending_stock_out
      from deltas as d
      join public.tooling_inventory as ti
        on ti.tooling_data_id = d.tooling_data_id
      order by d.tooling_data_id
      for update of ti
    loop
      if v_row.current_stock - v_row.audited_out_delta < 0::numeric then
        raise exception '刀具库存不足，无法审核出库';
      end if;

      update public.tooling_inventory
      set current_stock = v_row.current_stock - v_row.audited_out_delta,
          pending_stock_out = case
            when v_row.pending_stock_out + v_row.pending_delta < 0::numeric then coalesce((
              select sum(so.stock_out_quantity)
              from public.tooling_stock_out as so
              where so.tooling_data_id = v_row.tooling_data_id and so.status = '待审核'
            ), 0::numeric)
            else v_row.pending_stock_out + v_row.pending_delta
          end
      where tooling_data_id = v_row.tooling_data_id;
    end loop;
    return null;
  end if;

  for v_row in
    with deltas as (
      select
        orow.tooling_data_id,
        coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '已审核'), 0::numeric) as audited_restore,
        coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '待审核'), 0::numeric) as pending_out
      from old_rows as orow
      group by orow.tooling_data_id
      having coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '已审核'), 0::numeric) <> 0
          or coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '待审核'), 0::numeric) <> 0
    )
    select d.tooling_data_id, d.audited_restore, d.pending_out, ti.current_stock, ti.pending_stock_out
    from deltas as d
    join public.tooling_inventory as ti
      on ti.tooling_data_id = d.tooling_data_id
    order by d.tooling_data_id
    for update of ti
  loop
    update public.tooling_inventory
    set current_stock = v_row.current_stock + v_row.audited_restore,
        pending_stock_out = case
          when v_row.pending_stock_out - v_row.pending_out < 0::numeric then coalesce((
            select sum(so.stock_out_quantity)
            from public.tooling_stock_out as so
            where so.tooling_data_id = v_row.tooling_data_id and so.status = '待审核'
          ), 0::numeric)
          else v_row.pending_stock_out - v_row.pending_out
        end
    where tooling_data_id = v_row.tooling_data_id;
  end loop;
  return null;
end;
$function$;

revoke all on function public.handle_tooling_stock_out_statement() from public, anon;

create trigger sync_tooling_stock_out_after_insert
after insert on public.tooling_stock_out
referencing new table as new_rows
for each statement execute function public.handle_tooling_stock_out_statement();

create trigger sync_tooling_stock_out_after_update
after update on public.tooling_stock_out
referencing old table as old_rows new table as new_rows
for each statement execute function public.handle_tooling_stock_out_statement();

create trigger sync_tooling_stock_out_after_delete
after delete on public.tooling_stock_out
referencing old table as old_rows
for each statement execute function public.handle_tooling_stock_out_statement();

-- Replace per-row Youmai stock_in/stock_out sync triggers with statement-level incremental triggers
drop trigger if exists sync_youmai_finished_goods_stock_in_inventory on public.youmai_finished_goods_stock_in;
drop trigger if exists sync_youmai_finished_goods_stock_in_after_insert on public.youmai_finished_goods_stock_in;
drop trigger if exists sync_youmai_finished_goods_stock_in_after_update on public.youmai_finished_goods_stock_in;
drop trigger if exists sync_youmai_finished_goods_stock_in_after_delete on public.youmai_finished_goods_stock_in;

drop trigger if exists sync_youmai_finished_goods_stock_out_inventory on public.youmai_finished_goods_stock_out;
drop trigger if exists sync_youmai_finished_goods_stock_out_after_insert on public.youmai_finished_goods_stock_out;
drop trigger if exists sync_youmai_finished_goods_stock_out_after_update on public.youmai_finished_goods_stock_out;
drop trigger if exists sync_youmai_finished_goods_stock_out_after_delete on public.youmai_finished_goods_stock_out;

create or replace function public.handle_youmai_finished_goods_stock_in_statement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row record;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.youmai_finished_goods_inventory (
      product_data_id,
      material_code,
      material_name,
      model,
      specification,
      specific_gravity
    )
    select distinct on (nr.product_data_id)
      nr.product_data_id,
      nr.material_code,
      nr.material_name,
      nr.model,
      nr.specification,
      nr.specific_gravity
    from new_rows as nr
    order by nr.product_data_id, nr.updated_at desc, nr.created_at desc
    on conflict (product_data_id) do update
    set material_code = excluded.material_code,
        material_name = excluded.material_name,
        model = excluded.model,
        specification = excluded.specification,
        specific_gravity = excluded.specific_gravity,
        updated_at = now()
    where (
      public.youmai_finished_goods_inventory.material_code,
      public.youmai_finished_goods_inventory.material_name,
      public.youmai_finished_goods_inventory.model,
      public.youmai_finished_goods_inventory.specification,
      public.youmai_finished_goods_inventory.specific_gravity
    ) is distinct from (
      excluded.material_code,
      excluded.material_name,
      excluded.model,
      excluded.specification,
      excluded.specific_gravity
    );
  end if;

  if tg_op = 'INSERT' then
    for v_row in
      with deltas as (
        select
          nr.product_data_id,
          coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '已审核'), 0::numeric) as audited_delta,
          coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '待审核'), 0::numeric) as pending_delta
        from new_rows as nr
        group by nr.product_data_id
        having coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '已审核'), 0::numeric) <> 0
            or coalesce(sum(nr.stock_in_quantity) filter (where nr.status = '待审核'), 0::numeric) <> 0
      )
      select d.product_data_id, d.audited_delta, d.pending_delta, yi.current_stock, yi.pending_stock_in
      from deltas as d
      join public.youmai_finished_goods_inventory as yi
        on yi.product_data_id = d.product_data_id
      order by d.product_data_id
      for update of yi
    loop
      update public.youmai_finished_goods_inventory
      set current_stock = v_row.current_stock + v_row.audited_delta,
          pending_stock_in = v_row.pending_stock_in + v_row.pending_delta
      where product_data_id = v_row.product_data_id;
    end loop;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    for v_row in
      with events as (
        select
          orow.product_data_id,
          case when orow.status = '已审核' then -orow.stock_in_quantity else 0::numeric end as audited_delta,
          case when orow.status = '待审核' then -orow.stock_in_quantity else 0::numeric end as pending_delta
        from old_rows as orow
        union all
        select
          nrow.product_data_id,
          case when nrow.status = '已审核' then nrow.stock_in_quantity else 0::numeric end as audited_delta,
          case when nrow.status = '待审核' then nrow.stock_in_quantity else 0::numeric end as pending_delta
        from new_rows as nrow
      ),
      deltas as (
        select
          e.product_data_id,
          sum(e.audited_delta) as audited_delta,
          sum(e.pending_delta) as pending_delta
        from events as e
        group by e.product_data_id
        having sum(e.audited_delta) <> 0 or sum(e.pending_delta) <> 0
      )
      select d.product_data_id, d.audited_delta, d.pending_delta, yi.current_stock, yi.pending_stock_in
      from deltas as d
      join public.youmai_finished_goods_inventory as yi
        on yi.product_data_id = d.product_data_id
      order by d.product_data_id
      for update of yi
    loop
      if v_row.current_stock + v_row.audited_delta < 0::numeric then
        raise exception '优迈成品库存不足，无法反审入库；请先反审/删除后续出库或补足库存后再操作';
      end if;

      update public.youmai_finished_goods_inventory
      set current_stock = v_row.current_stock + v_row.audited_delta,
          pending_stock_in = case
            when v_row.pending_stock_in + v_row.pending_delta < 0::numeric then coalesce((
              select sum(si.stock_in_quantity)
              from public.youmai_finished_goods_stock_in as si
              where si.product_data_id = v_row.product_data_id and si.status = '待审核'
            ), 0::numeric)
            else v_row.pending_stock_in + v_row.pending_delta
          end
      where product_data_id = v_row.product_data_id;
    end loop;
    return null;
  end if;

  for v_row in
    with deltas as (
      select
        orow.product_data_id,
        coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '已审核'), 0::numeric) as audited_out,
        coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '待审核'), 0::numeric) as pending_out
      from old_rows as orow
      group by orow.product_data_id
      having coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '已审核'), 0::numeric) <> 0
          or coalesce(sum(orow.stock_in_quantity) filter (where orow.status = '待审核'), 0::numeric) <> 0
    )
    select d.product_data_id, d.audited_out, d.pending_out, yi.current_stock, yi.pending_stock_in
    from deltas as d
    join public.youmai_finished_goods_inventory as yi
      on yi.product_data_id = d.product_data_id
    order by d.product_data_id
    for update of yi
  loop
    if v_row.current_stock - v_row.audited_out < 0::numeric then
      raise exception '优迈成品库存不足，无法反审入库；请先反审/删除后续出库或补足库存后再操作';
    end if;

    update public.youmai_finished_goods_inventory
    set current_stock = v_row.current_stock - v_row.audited_out,
        pending_stock_in = case
          when v_row.pending_stock_in - v_row.pending_out < 0::numeric then coalesce((
            select sum(si.stock_in_quantity)
            from public.youmai_finished_goods_stock_in as si
            where si.product_data_id = v_row.product_data_id and si.status = '待审核'
          ), 0::numeric)
          else v_row.pending_stock_in - v_row.pending_out
        end
    where product_data_id = v_row.product_data_id;
  end loop;
  return null;
end;
$function$;

revoke all on function public.handle_youmai_finished_goods_stock_in_statement() from public, anon;

create trigger sync_youmai_finished_goods_stock_in_after_insert
after insert on public.youmai_finished_goods_stock_in
referencing new table as new_rows
for each statement execute function public.handle_youmai_finished_goods_stock_in_statement();

create trigger sync_youmai_finished_goods_stock_in_after_update
after update on public.youmai_finished_goods_stock_in
referencing old table as old_rows new table as new_rows
for each statement execute function public.handle_youmai_finished_goods_stock_in_statement();

create trigger sync_youmai_finished_goods_stock_in_after_delete
after delete on public.youmai_finished_goods_stock_in
referencing old table as old_rows
for each statement execute function public.handle_youmai_finished_goods_stock_in_statement();

create or replace function public.handle_youmai_finished_goods_stock_out_statement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_row record;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    insert into public.youmai_finished_goods_inventory (
      product_data_id,
      material_code,
      material_name,
      model,
      specification,
      specific_gravity
    )
    select distinct on (nr.product_data_id)
      nr.product_data_id,
      nr.material_code,
      nr.material_name,
      nr.model,
      nr.specification,
      nr.specific_gravity
    from new_rows as nr
    order by nr.product_data_id, nr.updated_at desc, nr.created_at desc
    on conflict (product_data_id) do update
    set material_code = excluded.material_code,
        material_name = excluded.material_name,
        model = excluded.model,
        specification = excluded.specification,
        specific_gravity = excluded.specific_gravity,
        updated_at = now()
    where (
      public.youmai_finished_goods_inventory.material_code,
      public.youmai_finished_goods_inventory.material_name,
      public.youmai_finished_goods_inventory.model,
      public.youmai_finished_goods_inventory.specification,
      public.youmai_finished_goods_inventory.specific_gravity
    ) is distinct from (
      excluded.material_code,
      excluded.material_name,
      excluded.model,
      excluded.specification,
      excluded.specific_gravity
    );
  end if;

  if tg_op = 'INSERT' then
    for v_row in
      with deltas as (
        select
          nr.product_data_id,
          coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '已审核'), 0::numeric) as audited_out_delta,
          coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '待审核'), 0::numeric) as pending_delta
        from new_rows as nr
        group by nr.product_data_id
        having coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '已审核'), 0::numeric) <> 0
            or coalesce(sum(nr.stock_out_quantity) filter (where nr.status = '待审核'), 0::numeric) <> 0
      )
      select d.product_data_id, d.audited_out_delta, d.pending_delta, yi.current_stock, yi.pending_stock_out
      from deltas as d
      join public.youmai_finished_goods_inventory as yi
        on yi.product_data_id = d.product_data_id
      order by d.product_data_id
      for update of yi
    loop
      if v_row.current_stock - v_row.audited_out_delta < 0::numeric then
        raise exception '优迈成品库存不足，无法审核出库';
      end if;

      update public.youmai_finished_goods_inventory
      set current_stock = v_row.current_stock - v_row.audited_out_delta,
          pending_stock_out = v_row.pending_stock_out + v_row.pending_delta
      where product_data_id = v_row.product_data_id;
    end loop;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    for v_row in
      with events as (
        select
          orow.product_data_id,
          case when orow.status = '已审核' then -orow.stock_out_quantity else 0::numeric end as audited_out_delta,
          case when orow.status = '待审核' then -orow.stock_out_quantity else 0::numeric end as pending_delta
        from old_rows as orow
        union all
        select
          nrow.product_data_id,
          case when nrow.status = '已审核' then nrow.stock_out_quantity else 0::numeric end as audited_out_delta,
          case when nrow.status = '待审核' then nrow.stock_out_quantity else 0::numeric end as pending_delta
        from new_rows as nrow
      ),
      deltas as (
        select
          e.product_data_id,
          sum(e.audited_out_delta) as audited_out_delta,
          sum(e.pending_delta) as pending_delta
        from events as e
        group by e.product_data_id
        having sum(e.audited_out_delta) <> 0 or sum(e.pending_delta) <> 0
      )
      select d.product_data_id, d.audited_out_delta, d.pending_delta, yi.current_stock, yi.pending_stock_out
      from deltas as d
      join public.youmai_finished_goods_inventory as yi
        on yi.product_data_id = d.product_data_id
      order by d.product_data_id
      for update of yi
    loop
      if v_row.current_stock - v_row.audited_out_delta < 0::numeric then
        raise exception '优迈成品库存不足，无法审核出库';
      end if;

      update public.youmai_finished_goods_inventory
      set current_stock = v_row.current_stock - v_row.audited_out_delta,
          pending_stock_out = case
            when v_row.pending_stock_out + v_row.pending_delta < 0::numeric then coalesce((
              select sum(so.stock_out_quantity)
              from public.youmai_finished_goods_stock_out as so
              where so.product_data_id = v_row.product_data_id and so.status = '待审核'
            ), 0::numeric)
            else v_row.pending_stock_out + v_row.pending_delta
          end
      where product_data_id = v_row.product_data_id;
    end loop;
    return null;
  end if;

  for v_row in
    with deltas as (
      select
        orow.product_data_id,
        coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '已审核'), 0::numeric) as audited_restore,
        coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '待审核'), 0::numeric) as pending_out
      from old_rows as orow
      group by orow.product_data_id
      having coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '已审核'), 0::numeric) <> 0
          or coalesce(sum(orow.stock_out_quantity) filter (where orow.status = '待审核'), 0::numeric) <> 0
    )
    select d.product_data_id, d.audited_restore, d.pending_out, yi.current_stock, yi.pending_stock_out
    from deltas as d
    join public.youmai_finished_goods_inventory as yi
      on yi.product_data_id = d.product_data_id
    order by d.product_data_id
    for update of yi
  loop
    update public.youmai_finished_goods_inventory
    set current_stock = v_row.current_stock + v_row.audited_restore,
        pending_stock_out = case
          when v_row.pending_stock_out - v_row.pending_out < 0::numeric then coalesce((
            select sum(so.stock_out_quantity)
            from public.youmai_finished_goods_stock_out as so
            where so.product_data_id = v_row.product_data_id and so.status = '待审核'
          ), 0::numeric)
          else v_row.pending_stock_out - v_row.pending_out
        end
    where product_data_id = v_row.product_data_id;
  end loop;
  return null;
end;
$function$;

revoke all on function public.handle_youmai_finished_goods_stock_out_statement() from public, anon;

create trigger sync_youmai_finished_goods_stock_out_after_insert
after insert on public.youmai_finished_goods_stock_out
referencing new table as new_rows
for each statement execute function public.handle_youmai_finished_goods_stock_out_statement();

create trigger sync_youmai_finished_goods_stock_out_after_update
after update on public.youmai_finished_goods_stock_out
referencing old table as old_rows new table as new_rows
for each statement execute function public.handle_youmai_finished_goods_stock_out_statement();

create trigger sync_youmai_finished_goods_stock_out_after_delete
after delete on public.youmai_finished_goods_stock_out
referencing old table as old_rows
for each statement execute function public.handle_youmai_finished_goods_stock_out_statement();

-- ============================================================
-- 5. Tooling Inventory Adjustments Table, Trigger & Upgraded Monthly Summary RPC
-- ============================================================
create table if not exists public.tooling_inventory_adjustments (
  id              uuid primary key default gen_random_uuid(),
  inventory_id    uuid not null,
  tooling_data_id uuid not null,
  tool_code       text not null default '',
  tool_name       text not null default '',
  tool_spec       text not null default '',
  material        text not null default '',
  quantity_before numeric(12, 3) not null,
  quantity_after  numeric(12, 3) not null,
  difference      numeric(12, 3) generated always as (quantity_after - quantity_before) stored,
  remarks         text not null default '',
  operator_name   text not null default '',
  created_at      timestamptz not null default now()
);

comment on table public.tooling_inventory_adjustments is '刀具库存调整流水（直接修改现有库存时由触发器写入）';
comment on column public.tooling_inventory_adjustments.inventory_id is '对应刀具库存行 ID';
comment on column public.tooling_inventory_adjustments.tooling_data_id is '关联刀具资料 ID';
comment on column public.tooling_inventory_adjustments.difference is '差额 = 调整后 - 调整前';
comment on column public.tooling_inventory_adjustments.operator_name is '操作人姓名快照，非员工账号或后台操作时为空';

create index if not exists idx_tooling_inventory_adjustments_tooling_created_at
  on public.tooling_inventory_adjustments (tooling_data_id, created_at desc);
create index if not exists idx_tooling_inventory_adjustments_inventory_created_at
  on public.tooling_inventory_adjustments (inventory_id, created_at desc);
create index if not exists idx_tooling_inventory_adjustments_created_cover
  on public.tooling_inventory_adjustments (created_at) include (tooling_data_id, difference);

alter table public.tooling_inventory_adjustments enable row level security;
revoke all on table public.tooling_inventory_adjustments from public, anon, authenticated;
grant select on table public.tooling_inventory_adjustments to authenticated, service_role;

drop policy if exists "Tooling inventory adjustments select" on public.tooling_inventory_adjustments;
create policy "Tooling inventory adjustments select"
on public.tooling_inventory_adjustments
for select
to authenticated
using (
  (select public.is_admin())
  or (select public.current_user_has_permission('page:tooling-inventory'))
  or (select public.current_user_has_permission('page:tooling-data'))
  or (select public.current_user_has_permission('page:tooling-stock-out'))
);

create or replace function public.record_tooling_inventory_adjustment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  -- 出入库审核/反审触发器修改 current_stock 时深度 > 1，已有出入库单流水，不重复记账
  if pg_trigger_depth() > 1 then
    return null;
  end if;

  insert into public.tooling_inventory_adjustments (
    inventory_id,
    tooling_data_id,
    tool_code,
    tool_name,
    tool_spec,
    material,
    quantity_before,
    quantity_after,
    remarks,
    operator_name
  )
  values (
    new.id,
    new.tooling_data_id,
    coalesce(new.tool_code, ''),
    coalesce(new.tool_name, ''),
    coalesce(new.tool_spec, ''),
    coalesce(new.material, ''),
    old.current_stock,
    new.current_stock,
    coalesce(new.remarks, ''),
    coalesce(
      (select e.name from public.employees as e where e.auth_user_id = (select auth.uid()) limit 1),
      ''
    )
  );

  return null;
end;
$function$;

revoke all on function public.record_tooling_inventory_adjustment() from public, anon;

drop trigger if exists tooling_inventory_record_adjustment on public.tooling_inventory;
create trigger tooling_inventory_record_adjustment
after update of current_stock on public.tooling_inventory
for each row
when (old.current_stock is distinct from new.current_stock)
execute function public.record_tooling_inventory_adjustment();

-- Upgrade get_tooling_monthly_summary to SECURITY DEFINER with adjustment offset calculation
create or replace function public.get_tooling_monthly_summary(p_month text)
returns table(
  id uuid,
  tool_code text,
  tool_name text,
  tool_spec text,
  material text,
  unit_price numeric,
  usage text,
  remarks text,
  created_at timestamptz,
  updated_at timestamptz,
  opening_quantity numeric,
  stock_in_quantity numeric,
  stock_out_quantity numeric,
  closing_quantity numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_month_start_date date;
  v_next_month_start_date date;
  v_month_start_ts timestamptz;
  v_next_month_start_ts timestamptz;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:tooling-data'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if p_month is null or p_month !~ '^\d{4}-\d{2}$' then
    raise exception '导出月份格式无效';
  end if;

  v_month_start_date := to_date(p_month || '-01', 'YYYY-MM-DD');
  if to_char(v_month_start_date, 'YYYY-MM') <> p_month then
    raise exception '导出月份格式无效';
  end if;

  v_next_month_start_date := (v_month_start_date + interval '1 month')::date;
  v_month_start_ts := v_month_start_date::timestamp at time zone 'Asia/Shanghai';
  v_next_month_start_ts := v_next_month_start_date::timestamp at time zone 'Asia/Shanghai';

  return query
  with stock_in_agg as (
    select
      si.tooling_data_id,
      coalesce(
        sum(si.stock_in_quantity) filter (
          where si.created_at >= v_month_start_ts and si.created_at < v_next_month_start_ts
        ),
        0
      )::numeric as monthly_in,
      coalesce(
        sum(si.stock_in_quantity) filter (where si.created_at >= v_next_month_start_ts),
        0
      )::numeric as later_in
    from public.tooling_stock_in as si
    where si.status = '已审核'
      and si.created_at >= v_month_start_ts
    group by si.tooling_data_id
  ),
  stock_out_agg as (
    select
      so.tooling_data_id,
      coalesce(
        sum(so.stock_out_quantity) filter (
          where so.stock_out_date >= v_month_start_date and so.stock_out_date < v_next_month_start_date
        ),
        0
      )::numeric as monthly_out,
      coalesce(
        sum(so.stock_out_quantity) filter (where so.stock_out_date >= v_next_month_start_date),
        0
      )::numeric as later_out
    from public.tooling_stock_out as so
    where so.status = '已审核'
      and so.stock_out_date >= v_month_start_date
    group by so.tooling_data_id
  ),
  adjust_agg as (
    select
      a.tooling_data_id,
      coalesce(
        sum(a.difference) filter (
          where a.created_at >= v_month_start_ts and a.created_at < v_next_month_start_ts
        ),
        0
      )::numeric as monthly_adjust,
      coalesce(
        sum(a.difference) filter (where a.created_at >= v_next_month_start_ts),
        0
      )::numeric as later_adjust
    from public.tooling_inventory_adjustments as a
    where a.created_at >= v_month_start_ts
    group by a.tooling_data_id
  ),
  calc as (
    select
      td.id,
      td.tool_code,
      td.tool_name,
      td.tool_spec,
      td.material,
      td.unit_price,
      td.usage,
      td.remarks,
      td.created_at,
      td.updated_at,
      coalesce(si.monthly_in, 0)::numeric as monthly_in,
      coalesce(so.monthly_out, 0)::numeric as monthly_out,
      coalesce(adj.monthly_adjust, 0)::numeric as monthly_adjust,
      (
        coalesce(ti.current_stock, 0)::numeric
        - coalesce(si.later_in, 0)::numeric
        + coalesce(so.later_out, 0)::numeric
        - coalesce(adj.later_adjust, 0)::numeric
      ) as raw_closing
    from public.tooling_data as td
    left join public.tooling_inventory as ti
      on ti.tooling_data_id = td.id
    left join stock_in_agg as si
      on si.tooling_data_id = td.id
    left join stock_out_agg as so
      on so.tooling_data_id = td.id
    left join adjust_agg as adj
      on adj.tooling_data_id = td.id
  )
  select
    c.id,
    c.tool_code,
    c.tool_name,
    c.tool_spec,
    c.material,
    c.unit_price,
    c.usage,
    c.remarks,
    c.created_at,
    c.updated_at,
    round((c.raw_closing - c.monthly_in + c.monthly_out - c.monthly_adjust)::numeric, 3) as opening_quantity,
    round(c.monthly_in::numeric, 3) as stock_in_quantity,
    round(c.monthly_out::numeric, 3) as stock_out_quantity,
    round(c.raw_closing::numeric, 3) as closing_quantity
  from calc as c
  order by c.updated_at desc, c.tool_code asc;
end;
$function$;

revoke all on function public.get_tooling_monthly_summary(text) from public, anon;
grant execute on function public.get_tooling_monthly_summary(text) to authenticated, service_role;
