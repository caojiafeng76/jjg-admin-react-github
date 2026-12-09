-- Phase 3 Migration B: Parameterized reporting RPCs for machine runtime & attendance,
-- server-side quantity/status aggregation RPCs (replacing PGRST123 / while-true loops),
-- and attendance stats permission + date-range hardening.

-- 1. Machine Runtime: parameterized paged detail RPC & server-side summary RPC (fixes PGRST123)
create or replace function public.get_machine_runtime_items_page(
  p_date_from date default null,
  p_date_to date default null,
  p_unified_device_no text default null,
  p_device_operation text default null,
  p_machine_name text default null,
  p_machine_equipment_id uuid default null,
  p_page integer default 1,
  p_page_size integer default 50
)
returns table(
  id uuid,
  order_id uuid,
  project_no text,
  product_model text,
  customer_model text,
  length_mm numeric,
  operation text,
  incoming_qualified_quantity integer,
  theoretical_seconds double precision,
  machine_equipment_id uuid,
  runtime_seconds double precision,
  order_date date,
  employee_id uuid,
  operator_name text,
  unified_device_no text,
  device_operation text,
  machine_name text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := greatest(coalesce(p_page_size, 50), 1);
  v_offset integer := (greatest(coalesce(p_page, 1), 1) - 1) * greatest(coalesce(p_page_size, 50), 1);
  v_unified_device_no text := nullif(btrim(p_unified_device_no), '');
  v_device_operation text := nullif(btrim(p_device_operation), '');
  v_machine_name text := nullif(btrim(p_machine_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:machine-runtime'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return query
  with filtered as (
    select
      poi.id,
      poi.order_id,
      poi.project_no,
      poi.product_model,
      poi.customer_model,
      poi.length_mm::numeric(10, 2) as length_mm,
      poi.operation,
      poi.incoming_qualified_quantity,
      poi.theoretical_seconds::double precision as theoretical_seconds,
      poi.machine_equipment_id,
      (
        poi.incoming_qualified_quantity::double precision
        * poi.theoretical_seconds::double precision
      )::double precision as runtime_seconds,
      po.order_date,
      po.employee_id,
      e.name::text as operator_name,
      me.unified_device_no,
      me.operation as device_operation,
      me.machine_name
    from public.production_order_items as poi
    left join public.production_orders as po
      on po.id = poi.order_id
    left join public.employees as e
      on e.id = po.employee_id
    left join public.machine_equipment_maintenances as me
      on me.id = poi.machine_equipment_id
    where poi.machine_equipment_id is not null
      and (p_machine_equipment_id is null or poi.machine_equipment_id = p_machine_equipment_id)
      and (p_date_from is null or po.order_date >= p_date_from)
      and (p_date_to is null or po.order_date <= p_date_to)
      and (v_unified_device_no is null or me.unified_device_no ilike '%' || v_unified_device_no || '%')
      and (v_device_operation is null or me.operation ilike '%' || v_device_operation || '%')
      and (v_machine_name is null or me.machine_name ilike '%' || v_machine_name || '%')
  ),
  total_cte as (
    select count(*)::bigint as cnt from filtered
  )
  select
    f.id,
    f.order_id,
    f.project_no,
    f.product_model,
    f.customer_model,
    f.length_mm,
    f.operation,
    f.incoming_qualified_quantity,
    f.theoretical_seconds,
    f.machine_equipment_id,
    f.runtime_seconds,
    f.order_date,
    f.employee_id,
    f.operator_name,
    f.unified_device_no,
    f.device_operation,
    f.machine_name,
    t.cnt as total_count
  from filtered as f
  cross join total_cte as t
  order by f.order_date desc nulls last, f.id asc
  limit v_page_size
  offset v_offset;
end;
$function$;

revoke all on function public.get_machine_runtime_items_page(date, date, text, text, text, uuid, integer, integer) from public, anon;
grant execute on function public.get_machine_runtime_items_page(date, date, text, text, text, uuid, integer, integer) to authenticated, service_role;

create or replace function public.get_machine_runtime_summary(
  p_date_from date default null,
  p_date_to date default null,
  p_unified_device_no text default null,
  p_device_operation text default null,
  p_machine_name text default null
)
returns table(
  machine_equipment_id uuid,
  unified_device_no text,
  device_operation text,
  machine_name text,
  total_runtime_seconds double precision
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_unified_device_no text := nullif(btrim(p_unified_device_no), '');
  v_device_operation text := nullif(btrim(p_device_operation), '');
  v_machine_name text := nullif(btrim(p_machine_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:machine-runtime'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return query
  with filtered_machines as (
    select
      me.id,
      coalesce(me.unified_device_no, '')::text as unified_device_no,
      coalesce(me.operation, '')::text as device_operation,
      coalesce(me.machine_name, '')::text as machine_name
    from public.machine_equipment_maintenances as me
    where (v_unified_device_no is null or me.unified_device_no ilike '%' || v_unified_device_no || '%')
      and (v_device_operation is null or me.operation ilike '%' || v_device_operation || '%')
      and (v_machine_name is null or me.machine_name ilike '%' || v_machine_name || '%')
  ),
  runtime_agg as (
    select
      poi.machine_equipment_id,
      coalesce(
        sum(
          poi.incoming_qualified_quantity::double precision
          * poi.theoretical_seconds::double precision
        ),
        0
      )::double precision as total_runtime_seconds
    from public.production_order_items as poi
    join filtered_machines as fm
      on fm.id = poi.machine_equipment_id
    left join public.production_orders as po
      on po.id = poi.order_id
    where poi.machine_equipment_id is not null
      and (p_date_from is null or po.order_date >= p_date_from)
      and (p_date_to is null or po.order_date <= p_date_to)
    group by poi.machine_equipment_id
  )
  select
    fm.id as machine_equipment_id,
    fm.unified_device_no,
    fm.device_operation,
    fm.machine_name,
    coalesce(ra.total_runtime_seconds, 0)::double precision as total_runtime_seconds
  from filtered_machines as fm
  left join runtime_agg as ra
    on ra.machine_equipment_id = fm.id
  order by coalesce(ra.total_runtime_seconds, 0) desc, fm.unified_device_no asc;
end;
$function$;

revoke all on function public.get_machine_runtime_summary(date, date, text, text, text) from public, anon;
grant execute on function public.get_machine_runtime_summary(date, date, text, text, text) to authenticated, service_role;

-- 2. Attendance Details: parameterized paged RPC + hardened shift/late-early stats RPCs
create or replace function public.get_attendance_details_page(
  p_name text default null,
  p_start_date date default null,
  p_end_date date default null,
  p_page integer default 1,
  p_page_size integer default 50
)
returns table(
  id uuid,
  name text,
  date date,
  "time" time without time zone,
  created_at timestamptz,
  updated_at timestamptz,
  shift text,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := greatest(coalesce(p_page_size, 50), 1);
  v_offset integer := (greatest(coalesce(p_page, 1), 1) - 1) * greatest(coalesce(p_page_size, 50), 1);
  v_name text := nullif(btrim(p_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:attendance-detail'))
        or (select public.current_user_has_permission('page:attendance-summary'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return query
  with base as (
    select
      ad.id,
      ad.name,
      ad.date,
      ad."time",
      ad.created_at,
      ad.updated_at
    from public.attendance_details as ad
    where (v_name is null or ad.name ilike '%' || v_name || '%')
      and (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= p_end_date)
  ),
  total_cte as (
    select count(*)::bigint as cnt from base
  ),
  paged as (
    select b.*
    from base as b
    order by b.name asc, b.date asc, b."time" asc
    limit v_page_size
    offset v_offset
  )
  select
    p.id,
    p.name,
    p.date,
    p."time",
    p.created_at,
    p.updated_at,
    coalesce(po.shift, '白班')::text as shift,
    t.cnt as total_count
  from paged as p
  cross join total_cte as t
  left join public.employees as e
    on e.name::text = p.name::text
  left join public.production_orders as po
    on po.employee_id = e.id
    and po.order_date = p.date
  order by p.name asc, p.date asc, p."time" asc;
end;
$function$;

revoke all on function public.get_attendance_details_page(text, date, date, integer, integer) from public, anon;
grant execute on function public.get_attendance_details_page(text, date, date, integer, integer) to authenticated, service_role;

create or replace function public.get_attendance_shift_stats(
  p_start_date date default null,
  p_end_date date default null,
  p_name text default null
)
returns table(
  name text,
  total_days bigint,
  day_shift_days bigint,
  night_shift_days bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_name text := nullif(btrim(p_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:attendance-detail'))
        or (select public.current_user_has_permission('page:attendance-summary'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return query
  select
    sub.name,
    count(distinct sub.date) as total_days,
    count(distinct case when sub.shift = '白班' then sub.date end) as day_shift_days,
    count(distinct case when sub.shift = '夜班' then sub.date end) as night_shift_days
  from (
    select
      ad.name,
      ad.date,
      coalesce(po.shift, '白班') as shift
    from public.attendance_details as ad
    left join public.employees as e
      on e.name::text = ad.name::text
    left join public.production_orders as po
      on po.employee_id = e.id
      and po.order_date = ad.date
    where (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= p_end_date)
      and (v_name is null or ad.name ilike '%' || v_name || '%')
  ) as sub
  group by sub.name
  order by sub.name asc;
end;
$function$;

revoke all on function public.get_attendance_shift_stats(date, date, text) from public, anon;
grant execute on function public.get_attendance_shift_stats(date, date, text) to authenticated, service_role;

create or replace function public.get_attendance_late_early_stats(
  p_start_date date default null,
  p_end_date date default null,
  p_name text default null
)
returns table(
  name text,
  late_count bigint,
  late_dates text[],
  early_leave_count bigint,
  early_leave_dates text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_name text := nullif(btrim(p_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:attendance-detail'))
        or (select public.current_user_has_permission('page:attendance-summary'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return query
  with base as (
    select
      ad.name,
      ad.date,
      coalesce(po.shift, '白班') as shift,
      po.work_hours::numeric as work_hours,
      min(ad."time"::time) as first_punch,
      max(ad."time"::time) as last_punch
    from public.attendance_details as ad
    left join public.employees as e
      on e.name::text = ad.name::text
    left join lateral (
      select po_inner.shift, po_inner.work_hours
      from public.production_orders as po_inner
      where po_inner.employee_id = e.id
        and po_inner.order_date = ad.date
      order by po_inner.created_at desc
      limit 1
    ) as po on true
    where (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= p_end_date)
      and (v_name is null or ad.name ilike '%' || v_name || '%')
    group by ad.name, ad.date, po.shift, po.work_hours
  ),
  next_morning as (
    select
      ad.name,
      ad.date,
      min(ad."time"::time) as checkout
    from public.attendance_details as ad
    where ad."time"::time < '12:00:00'::time
      and (p_start_date is null or ad.date >= (p_start_date + 1))
      and (p_end_date is null or ad.date <= (p_end_date + 1))
      and (v_name is null or ad.name ilike '%' || v_name || '%')
    group by ad.name, ad.date
  ),
  late_records as (
    select b.name, b.date
    from base as b
    where (b.shift = '白班' and b.first_punch > '07:05:00'::time)
      or (b.shift = '夜班' and b.last_punch > '19:05:00'::time)
  ),
  early_leave_records as (
    select b.name, b.date
    from base as b
    where b.work_hours is not null
      and (
        (
          b.shift = '白班'
          and b.last_punch < '07:00:00'::time
            + (b.work_hours * interval '1 hour')
            - interval '5 minutes'
        )
        or (
          b.shift = '夜班'
          and b.work_hours > 5
          and exists (
            select 1
            from next_morning as nm
            where nm.name = b.name
              and nm.date = (b.date + interval '1 day')::date
              and extract(epoch from nm.checkout)
                < (19 + b.work_hours) * 3600 - 86400 - 300
          )
        )
        or (
          b.shift = '夜班'
          and b.work_hours <= 5
          and b.last_punch < '19:00:00'::time
            + (b.work_hours * interval '1 hour')
            - interval '5 minutes'
        )
      )
  ),
  all_names as (
    select distinct b.name from base as b
  )
  select
    n.name,
    coalesce(l.cnt, 0) as late_count,
    coalesce(l.dates, '{}'::text[]) as late_dates,
    coalesce(el.cnt, 0) as early_leave_count,
    coalesce(el.dates, '{}'::text[]) as early_leave_dates
  from all_names as n
  left join (
    select lr.name, count(*) as cnt, array_agg(lr.date::text order by lr.date) as dates
    from late_records as lr
    group by lr.name
  ) as l on l.name = n.name
  left join (
    select er.name, count(*) as cnt, array_agg(er.date::text order by er.date) as dates
    from early_leave_records as er
    group by er.name
  ) as el on el.name = n.name
  order by n.name;
end;
$function$;

revoke all on function public.get_attendance_late_early_stats(date, date, text) from public, anon;
grant execute on function public.get_attendance_late_early_stats(date, date, text) to authenticated, service_role;

-- 3. Jintan Parts Inventory: merge 4 count queries into 1 RPC
create or replace function public.get_jintan_parts_inventory_status_summary(
  p_name text default null,
  p_specification text default null,
  p_color text default null,
  p_material text default null,
  p_supplier text default null,
  p_part_category text default null,
  p_item_type text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_name text := nullif(replace(replace(replace(btrim(coalesce(p_name, '')), '\', '\\'), '%', '\%'), '_', '\_'), '');
  v_spec text := nullif(replace(replace(replace(btrim(coalesce(p_specification, '')), '\', '\\'), '%', '\%'), '_', '\_'), '');
  v_color text := nullif(replace(replace(replace(btrim(coalesce(p_color, '')), '\', '\\'), '%', '\%'), '_', '\_'), '');
  v_material text := nullif(replace(replace(replace(btrim(coalesce(p_material, '')), '\', '\\'), '%', '\%'), '_', '\_'), '');
  v_supplier text := nullif(replace(replace(replace(btrim(coalesce(p_supplier, '')), '\', '\\'), '%', '\%'), '_', '\_'), '');
  v_part_category text := nullif(btrim(coalesce(p_part_category, '')), '');
  v_item_type text := nullif(btrim(coalesce(p_item_type, '')), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:jintan-parts-inventory'))
        or (select public.current_user_has_permission('page:jintan-parts-stock-in'))
        or (select public.current_user_has_permission('page:jintan-parts-stock-out'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return (
    select jsonb_build_object(
      'danger', coalesce(count(*) filter (where jpi.stock_status = 'danger'), 0),
      'warning', coalesce(count(*) filter (where jpi.stock_status = 'warning'), 0),
      'safe', coalesce(count(*) filter (where jpi.stock_status = 'safe'), 0),
      'unset', coalesce(count(*) filter (where jpi.stock_status = 'unset'), 0)
    )
    from public.jintan_parts_inventory as jpi
    where (v_name is null or jpi.part_name ilike '%' || v_name || '%' escape '\')
      and (v_spec is null or jpi.specification ilike '%' || v_spec || '%' escape '\')
      and (v_color is null or jpi.color ilike '%' || v_color || '%' escape '\')
      and (v_material is null or jpi.material ilike '%' || v_material || '%' escape '\')
      and (v_supplier is null or jpi.supplier ilike '%' || v_supplier || '%' escape '\')
      and (v_part_category is null or jpi.part_category = v_part_category)
      and (v_item_type is null or jpi.item_type = v_item_type)
  );
end;
$function$;

revoke all on function public.get_jintan_parts_inventory_status_summary(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.get_jintan_parts_inventory_status_summary(text, text, text, text, text, text, text) to authenticated, service_role;

-- 4. Server-side quantity statistics RPCs with strict RLS parity
create or replace function public.get_material_transfer_quantity_stats(
  p_ids uuid[] default null,
  p_has_filters boolean default false,
  p_start_date timestamptz default null,
  p_end_date_exclusive timestamptz default null,
  p_project_nos text[] default null,
  p_product_models text[] default null,
  p_customer_models text[] default null,
  p_lengths numeric[] default null,
  p_employee_id uuid default null,
  p_target_workshop text default null,
  p_recipient_name text default null,
  p_is_audited boolean default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_can_read_all boolean;
  v_employee_id uuid;
  v_target_workshop text := nullif(btrim(p_target_workshop), '');
  v_recipient_name text := nullif(btrim(p_recipient_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.is_team_leader())
        or (select public.current_user_has_permission('page:material-transfer'))
        or (select public.current_employee_id()) is not null
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  v_can_read_all := (
    (select auth.role()) = 'service_role'
    or (select public.is_admin())
    or (select public.is_team_leader())
    or (select public.current_user_has_permission('page:material-transfer'))
  );

  if not v_can_read_all then
    v_employee_id := (select public.current_employee_id());
    if v_employee_id is null then
      return jsonb_build_object('totalQuantity', 0, 'totalRecords', 0);
    end if;
  end if;

  if coalesce(array_length(p_ids, 1), 0) > 0 then
    return (
      select jsonb_build_object(
        'totalQuantity', coalesce(sum(mt.transfer_quantity), 0),
        'totalRecords', count(*)
      )
      from public.material_transfers as mt
      where mt.id = any(p_ids)
        and (v_can_read_all or mt.operator_employee_ids @> array[v_employee_id])
    );
  end if;

  if not coalesce(p_has_filters, false) then
    return jsonb_build_object('totalQuantity', 0, 'totalRecords', 0);
  end if;

  return (
    select jsonb_build_object(
      'totalQuantity', coalesce(sum(mt.transfer_quantity), 0),
      'totalRecords', count(*)
    )
    from public.material_transfers as mt
    where (v_can_read_all or mt.operator_employee_ids @> array[v_employee_id])
      and (p_start_date is null or mt.created_at >= p_start_date)
      and (p_end_date_exclusive is null or mt.created_at < p_end_date_exclusive)
      and (
        coalesce(array_length(p_project_nos, 1), 0) = 0
        or exists (
          select 1
          from unnest(p_project_nos) as kw
          where mt.project_no ilike '%' || kw || '%'
        )
      )
      and (
        coalesce(array_length(p_product_models, 1), 0) = 0
        or exists (
          select 1
          from unnest(p_product_models) as kw
          where mt.product_model ilike '%' || kw || '%'
        )
      )
      and (
        coalesce(array_length(p_customer_models, 1), 0) = 0
        or exists (
          select 1
          from unnest(p_customer_models) as kw
          where mt.customer_model ilike '%' || kw || '%'
        )
      )
      and (coalesce(array_length(p_lengths, 1), 0) = 0 or mt.length_mm = any(p_lengths))
      and (p_employee_id is null or mt.operator_employee_ids @> array[p_employee_id])
      and (v_target_workshop is null or mt.target_workshop = v_target_workshop)
      and (v_recipient_name is null or mt.recipient_name ilike '%' || v_recipient_name || '%')
      and (p_is_audited is null or mt.is_audited = p_is_audited)
  );
end;
$function$;

revoke all on function public.get_material_transfer_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text[], text[], text[], numeric[], uuid, text, text, boolean) from public, anon;
grant execute on function public.get_material_transfer_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text[], text[], text[], numeric[], uuid, text, text, boolean) to authenticated, service_role;

create or replace function public.get_precision_cutting_transfer_quantity_stats(
  p_ids uuid[] default null,
  p_has_filters boolean default false,
  p_start_date timestamptz default null,
  p_end_date_exclusive timestamptz default null,
  p_project_no text default null,
  p_product_model text default null,
  p_operator_name text default null,
  p_target_workshop text default null,
  p_recipient_name text default null,
  p_is_audited boolean default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_project_no text := nullif(btrim(p_project_no), '');
  v_product_model text := nullif(btrim(p_product_model), '');
  v_operator_name text := nullif(btrim(p_operator_name), '');
  v_target_workshop text := nullif(btrim(p_target_workshop), '');
  v_recipient_name text := nullif(btrim(p_recipient_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.is_precision_cutting_admin())
        or (select public.current_user_has_permission('page:precision-cutting-transfer'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if coalesce(array_length(p_ids, 1), 0) > 0 then
    return (
      select jsonb_build_object(
        'totalQuantity', coalesce(sum(pct.transfer_quantity), 0),
        'totalRecords', count(*)
      )
      from public.precision_cutting_transfers as pct
      where pct.id = any(p_ids)
    );
  end if;

  if not coalesce(p_has_filters, false) then
    return jsonb_build_object('totalQuantity', 0, 'totalRecords', 0);
  end if;

  return (
    select jsonb_build_object(
      'totalQuantity', coalesce(sum(pct.transfer_quantity), 0),
      'totalRecords', count(*)
    )
    from public.precision_cutting_transfers as pct
    where (p_start_date is null or pct.created_at >= p_start_date)
      and (p_end_date_exclusive is null or pct.created_at < p_end_date_exclusive)
      and (v_project_no is null or pct.project_no ilike '%' || v_project_no || '%')
      and (v_product_model is null or pct.product_model ilike '%' || v_product_model || '%')
      and (v_operator_name is null or pct.operator_names @> array[v_operator_name])
      and (v_target_workshop is null or pct.target_workshop = v_target_workshop)
      and (v_recipient_name is null or pct.recipient_name ilike '%' || v_recipient_name || '%')
      and (p_is_audited is null or pct.is_audited = p_is_audited)
  );
end;
$function$;

revoke all on function public.get_precision_cutting_transfer_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.get_precision_cutting_transfer_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text, text, text, text, text, boolean) to authenticated, service_role;

create or replace function public.get_precision_finishing_cutting_quantity_stats(
  p_ids uuid[] default null,
  p_has_filters boolean default false,
  p_start_date timestamptz default null,
  p_end_date_exclusive timestamptz default null,
  p_project_no text default null,
  p_product_model text default null,
  p_employee_id uuid default null,
  p_target_workshop text default null,
  p_recipient_name text default null,
  p_is_audited boolean default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_can_read_all boolean;
  v_employee_id uuid;
  v_project_no text := nullif(btrim(p_project_no), '');
  v_product_model text := nullif(btrim(p_product_model), '');
  v_target_workshop text := nullif(btrim(p_target_workshop), '');
  v_recipient_name text := nullif(btrim(p_recipient_name), '');
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.is_team_leader())
        or (select public.current_user_has_permission('page:precision-finishing-cutting'))
        or (select public.current_employee_id()) is not null
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  v_can_read_all := (
    (select auth.role()) = 'service_role'
    or (select public.is_admin())
    or (select public.is_team_leader())
    or (select public.current_user_has_permission('page:precision-finishing-cutting'))
  );

  if not v_can_read_all then
    v_employee_id := (select public.current_employee_id());
    if v_employee_id is null then
      return jsonb_build_object('totalQuantity', 0, 'totalRecords', 0);
    end if;
  end if;

  if coalesce(array_length(p_ids, 1), 0) > 0 then
    return (
      select jsonb_build_object(
        'totalQuantity', coalesce(sum(pfc.transfer_quantity), 0),
        'totalRecords', count(*)
      )
      from public.precision_finishing_cuttings as pfc
      where pfc.id = any(p_ids)
        and (v_can_read_all or pfc.operator_employee_ids @> array[v_employee_id])
    );
  end if;

  if not coalesce(p_has_filters, false) then
    return jsonb_build_object('totalQuantity', 0, 'totalRecords', 0);
  end if;

  return (
    select jsonb_build_object(
      'totalQuantity', coalesce(sum(pfc.transfer_quantity), 0),
      'totalRecords', count(*)
    )
    from public.precision_finishing_cuttings as pfc
    where (v_can_read_all or pfc.operator_employee_ids @> array[v_employee_id])
      and (p_start_date is null or pfc.created_at >= p_start_date)
      and (p_end_date_exclusive is null or pfc.created_at < p_end_date_exclusive)
      and (v_project_no is null or pfc.project_no ilike '%' || v_project_no || '%')
      and (v_product_model is null or pfc.product_model ilike '%' || v_product_model || '%')
      and (p_employee_id is null or pfc.operator_employee_ids @> array[p_employee_id])
      and (v_target_workshop is null or pfc.target_workshop = v_target_workshop)
      and (v_recipient_name is null or pfc.recipient_name ilike '%' || v_recipient_name || '%')
      and (p_is_audited is null or pfc.is_audited = p_is_audited)
  );
end;
$function$;

revoke all on function public.get_precision_finishing_cutting_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text, text, uuid, text, text, boolean) from public, anon;
grant execute on function public.get_precision_finishing_cutting_quantity_stats(uuid[], boolean, timestamptz, timestamptz, text, text, uuid, text, text, boolean) to authenticated, service_role;
