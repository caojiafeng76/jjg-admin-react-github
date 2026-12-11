-- Stage 6 Migration 2: Push down production scheduling / delete blockers,
-- optimize distinct option / packaging / machine runtime / syney / permission RPCs.

-- 1. Production scheduling orders page RPC (pushes progressStatus + exact total + 6-digit project_no date check)
create or replace function public.get_production_scheduling_orders_page(
  p_page integer default 1,
  p_page_size integer default 20,
  p_status text default null,
  p_progress_status text default null,
  p_project_no_keywords text[] default null,
  p_material_code_keywords text[] default null,
  p_model_keywords text[] default null,
  p_customer text default null,
  p_length_mms numeric[] default null,
  p_planned_start_date_from date default null,
  p_planned_start_date_to date default null,
  p_order_date_from date default null,
  p_order_date_to date default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 20), 1), 200);
  v_offset integer := (greatest(coalesce(p_page, 1), 1) - 1) * least(greatest(coalesce(p_page_size, 20), 1), 200);
  v_status text := nullif(btrim(p_status), '');
  v_progress_status text := nullif(btrim(p_progress_status), '');
  v_customer text := nullif(
    replace(replace(replace(btrim(coalesce(p_customer, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_project_no_keywords text[] := coalesce(
    array(
      select distinct nullif(
        replace(replace(replace(btrim(kw), '\', '\\'), '%', '\%'), '_', '\_'),
        ''
      )
      from unnest(coalesce(p_project_no_keywords, array[]::text[])) as kw
      where nullif(btrim(kw), '') is not null
    ),
    array[]::text[]
  );
  v_material_code_keywords text[] := coalesce(
    array(
      select distinct nullif(
        replace(replace(replace(btrim(kw), '\', '\\'), '%', '\%'), '_', '\_'),
        ''
      )
      from unnest(coalesce(p_material_code_keywords, array[]::text[])) as kw
      where nullif(btrim(kw), '') is not null
    ),
    array[]::text[]
  );
  v_model_keywords text[] := coalesce(
    array(
      select distinct nullif(
        replace(replace(replace(btrim(kw), '\', '\\'), '%', '\%'), '_', '\_'),
        ''
      )
      from unnest(coalesce(p_model_keywords, array[]::text[])) as kw
      where nullif(btrim(kw), '') is not null
    ),
    array[]::text[]
  );
  v_length_mms numeric[] := coalesce(
    array(
      select distinct l
      from unnest(coalesce(p_length_mms, array[]::numeric[])) as l
      where l is not null
    ),
    array[]::numeric[]
  );
  v_order_date_from_str text := case when p_order_date_from is not null then to_char(p_order_date_from, 'YYMMDD') else null end;
  v_order_date_to_next_str text := case when p_order_date_to is not null then to_char((p_order_date_to + 1), 'YYMMDD') else null end;
  v_can_read_all_transfers boolean;
  v_employee_id uuid;
  v_where_clauses text[] := array[
    '(btrim(coalesce(so.material_code, '''')) like ''01.%'' or btrim(coalesce(so.material_code, '''')) like ''02.%'' or btrim(coalesce(so.material_code, '''')) like ''03.%'')'
  ];
  v_where_sql text;
  v_sql text;
  v_result jsonb;
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:order-scheduling'))
        or (select public.current_user_has_permission('page:production-scheduling'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  v_can_read_all_transfers := (
    (select auth.role()) = 'service_role'
    or (select public.is_admin())
    or (select public.is_team_leader())
    or (select public.current_user_has_permission('page:order-scheduling'))
    or (select public.current_user_has_permission('page:production-scheduling'))
    or (select public.current_user_has_permission('page:workshop-order-production'))
    or (select public.current_user_has_permission('page:workshop-order-closed'))
    or (select public.current_user_has_permission('page:material-transfer'))
  );

  if not v_can_read_all_transfers then
    v_employee_id := (select public.current_employee_id());
  end if;

  if v_status is not null and v_status <> '全部' then
    v_where_clauses := array_append(v_where_clauses, 'so.status = $3');
  end if;
  if cardinality(v_project_no_keywords) > 0 then
    v_where_clauses := array_append(
      v_where_clauses,
      'exists (select 1 from unnest($4) as kw where so.project_no ilike ''%'' || kw || ''%'' escape ''\'')'
    );
  end if;
  if cardinality(v_material_code_keywords) > 0 then
    v_where_clauses := array_append(
      v_where_clauses,
      'exists (select 1 from unnest($5) as kw where so.material_code ilike ''%'' || kw || ''%'' escape ''\'')'
    );
  end if;
  if cardinality(v_model_keywords) > 0 then
    v_where_clauses := array_append(
      v_where_clauses,
      'exists (select 1 from unnest($6) as kw where so.product_model ilike ''%'' || kw || ''%'' escape ''\'' or so.customer_model ilike ''%'' || kw || ''%'' escape ''\'')'
    );
  end if;
  if v_customer is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.customer ilike ''%'' || $7 || ''%'' escape ''\''');
  end if;
  if cardinality(v_length_mms) > 0 then
    v_where_clauses := array_append(v_where_clauses, 'so.length_mm = any($8)');
  end if;
  if p_planned_start_date_from is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.planned_start_date >= $9');
  end if;
  if p_planned_start_date_to is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.planned_start_date <= $10');
  end if;
  if v_order_date_from_str is not null or v_order_date_to_next_str is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.project_no ~ ''^[0-9]{6}''');
  end if;
  if v_order_date_from_str is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.project_no >= $11');
  end if;
  if v_order_date_to_next_str is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.project_no < $12');
  end if;

  v_where_sql := 'where ' || array_to_string(v_where_clauses, ' and ');

  if v_progress_status is null then
    v_sql := format(
      $q$
      with filtered_orders as materialized (
        select
          so.id,
          so.project_no,
          so.customer,
          so.product_model,
          so.customer_model,
          so.material_name,
          so.material_code,
          so.length_mm,
          so.color_name,
          so.order_quantity,
          so.capacity_per_day,
          so.process_flow,
          so.process_schedules,
          so.process_requirement,
          so.order_date,
          so.planned_start_date,
          so.planned_finish_date,
          so.product_delivery_date,
          so.tooling_status,
          so.responsible_person,
          so.responsible_person_ids,
          so.responsible_person_names,
          so.progress_status,
          so.progress_percent,
          so.scheduling_remark,
          so.status
        from public.sales_orders as so
        %s
      ),
      total_cte as (
        select count(*)::bigint as total
        from filtered_orders
      ),
      paged_orders as materialized (
        select fo.*
        from filtered_orders as fo
        order by fo.order_date desc nulls last, fo.project_no asc, fo.id asc
        limit $1
        offset $2
      ),
      paged_project_nos as materialized (
        select distinct nullif(btrim(po.project_no), '') as project_no
        from paged_orders as po
        where nullif(btrim(po.project_no), '') is not null
      ),
      prod_quantities as (
        select
          poi.project_no,
          coalesce(sum(poi.qualified_quantity), 0)::bigint as total_qualified_quantity
        from public.production_order_items as poi
        join paged_project_nos as p
          on p.project_no = poi.project_no
        group by poi.project_no
      ),
      transfer_summaries as (
        select
          mt.project_no,
          count(*)::integer as record_count,
          coalesce(sum(mt.transfer_quantity), 0)::bigint as total_transfer_quantity,
          max(mt.created_at) as latest_created_at,
          (array_agg(mt.target_workshop order by mt.created_at desc))[1] as latest_workshop
        from public.material_transfers as mt
        join paged_project_nos as p
          on p.project_no = mt.project_no
        where $13 or ($14 is not null and mt.operator_employee_ids @> array[$14])
        group by mt.project_no
      ),
      items as (
        select
          jsonb_build_object(
            'id', po.id,
            'project_no', po.project_no,
            'customer', po.customer,
            'product_model', po.product_model,
            'customer_model', po.customer_model,
            'material_name', po.material_name,
            'material_code', po.material_code,
            'length_mm', po.length_mm,
            'color_name', po.color_name,
            'order_quantity', po.order_quantity,
            'capacity_per_day', po.capacity_per_day,
            'process_flow', po.process_flow,
            'process_schedules', po.process_schedules,
            'process_requirement', po.process_requirement,
            'order_date', po.order_date,
            'planned_start_date', po.planned_start_date,
            'planned_finish_date', po.planned_finish_date,
            'product_delivery_date', po.product_delivery_date,
            'tooling_status', po.tooling_status,
            'responsible_person', po.responsible_person,
            'responsible_person_ids', po.responsible_person_ids,
            'responsible_person_names', po.responsible_person_names,
            'progress_status', po.progress_status,
            'progress_percent', po.progress_percent,
            'scheduling_remark', po.scheduling_remark,
            'status', po.status,
            'processed_quantity', coalesce(pq.total_qualified_quantity, 0),
            'transfer_quantity', coalesce(ts.total_transfer_quantity, 0),
            'transfer_record_count', coalesce(ts.record_count, 0),
            'transfer_latest_date', ts.latest_created_at,
            'transfer_latest_workshop', ts.latest_workshop
          ) as row_json,
          po.order_date,
          po.project_no,
          po.id
        from paged_orders as po
        left join prod_quantities as pq
          on pq.project_no = po.project_no
        left join transfer_summaries as ts
          on ts.project_no = po.project_no
      )
      select jsonb_build_object(
        'items',
        coalesce(
          (
            select jsonb_agg(items.row_json order by items.order_date desc nulls last, items.project_no asc, items.id asc)
            from items
          ),
          '[]'::jsonb
        ),
        'total',
        (select total from total_cte)
      )
      $q$,
      v_where_sql
    );

    execute v_sql
    into v_result
    using
      v_page_size,
      v_offset,
      v_status,
      v_project_no_keywords,
      v_material_code_keywords,
      v_model_keywords,
      v_customer,
      v_length_mms,
      p_planned_start_date_from,
      p_planned_start_date_to,
      v_order_date_from_str,
      v_order_date_to_next_str,
      v_can_read_all_transfers,
      v_employee_id;
  else
    v_sql := format(
      $q$
      with filtered_orders as materialized (
        select
          so.id,
          so.project_no,
          so.customer,
          so.product_model,
          so.customer_model,
          so.material_name,
          so.material_code,
          so.length_mm,
          so.color_name,
          so.order_quantity,
          so.capacity_per_day,
          so.process_flow,
          so.process_schedules,
          so.process_requirement,
          so.order_date,
          so.planned_start_date,
          so.planned_finish_date,
          so.product_delivery_date,
          so.tooling_status,
          so.responsible_person,
          so.responsible_person_ids,
          so.responsible_person_names,
          so.progress_status,
          so.progress_percent,
          so.scheduling_remark,
          so.status
        from public.sales_orders as so
        %s
      ),
      filtered_project_nos as materialized (
        select distinct nullif(btrim(fo.project_no), '') as project_no
        from filtered_orders as fo
        where nullif(btrim(fo.project_no), '') is not null
      ),
      transfer_totals as (
        select
          mt.project_no,
          coalesce(sum(mt.transfer_quantity), 0)::bigint as total_transfer_quantity
        from public.material_transfers as mt
        join filtered_project_nos as p
          on p.project_no = mt.project_no
        where $13 or ($14 is not null and mt.operator_employee_ids @> array[$14])
        group by mt.project_no
      ),
      status_filtered_orders as materialized (
        select
          fo.*
        from filtered_orders as fo
        left join transfer_totals as tt
          on tt.project_no = fo.project_no
        where (
          case
            when nullif(btrim(coalesce(fo.progress_status, '')), '') = '延期' then '延期'
            when coalesce(fo.order_quantity, 0) > 0
              and coalesce(tt.total_transfer_quantity, 0)::numeric >= fo.order_quantity::numeric then '已完工'
            when coalesce(tt.total_transfer_quantity, 0) > 0 then '进行中'
            else coalesce(nullif(btrim(coalesce(fo.progress_status, '')), ''), '未开工')
          end
        ) = $15
      ),
      total_cte as (
        select count(*)::bigint as total
        from status_filtered_orders
      ),
      paged_orders as materialized (
        select sfo.*
        from status_filtered_orders as sfo
        order by sfo.order_date desc nulls last, sfo.project_no asc, sfo.id asc
        limit $1
        offset $2
      ),
      paged_project_nos as materialized (
        select distinct nullif(btrim(po.project_no), '') as project_no
        from paged_orders as po
        where nullif(btrim(po.project_no), '') is not null
      ),
      prod_quantities as (
        select
          poi.project_no,
          coalesce(sum(poi.qualified_quantity), 0)::bigint as total_qualified_quantity
        from public.production_order_items as poi
        join paged_project_nos as p
          on p.project_no = poi.project_no
        group by poi.project_no
      ),
      transfer_summaries as (
        select
          mt.project_no,
          count(*)::integer as record_count,
          coalesce(sum(mt.transfer_quantity), 0)::bigint as total_transfer_quantity,
          max(mt.created_at) as latest_created_at,
          (array_agg(mt.target_workshop order by mt.created_at desc))[1] as latest_workshop
        from public.material_transfers as mt
        join paged_project_nos as p
          on p.project_no = mt.project_no
        where $13 or ($14 is not null and mt.operator_employee_ids @> array[$14])
        group by mt.project_no
      ),
      items as (
        select
          jsonb_build_object(
            'id', po.id,
            'project_no', po.project_no,
            'customer', po.customer,
            'product_model', po.product_model,
            'customer_model', po.customer_model,
            'material_name', po.material_name,
            'material_code', po.material_code,
            'length_mm', po.length_mm,
            'color_name', po.color_name,
            'order_quantity', po.order_quantity,
            'capacity_per_day', po.capacity_per_day,
            'process_flow', po.process_flow,
            'process_schedules', po.process_schedules,
            'process_requirement', po.process_requirement,
            'order_date', po.order_date,
            'planned_start_date', po.planned_start_date,
            'planned_finish_date', po.planned_finish_date,
            'product_delivery_date', po.product_delivery_date,
            'tooling_status', po.tooling_status,
            'responsible_person', po.responsible_person,
            'responsible_person_ids', po.responsible_person_ids,
            'responsible_person_names', po.responsible_person_names,
            'progress_status', po.progress_status,
            'progress_percent', po.progress_percent,
            'scheduling_remark', po.scheduling_remark,
            'status', po.status,
            'processed_quantity', coalesce(pq.total_qualified_quantity, 0),
            'transfer_quantity', coalesce(ts.total_transfer_quantity, 0),
            'transfer_record_count', coalesce(ts.record_count, 0),
            'transfer_latest_date', ts.latest_created_at,
            'transfer_latest_workshop', ts.latest_workshop
          ) as row_json,
          po.order_date,
          po.project_no,
          po.id
        from paged_orders as po
        left join prod_quantities as pq
          on pq.project_no = po.project_no
        left join transfer_summaries as ts
          on ts.project_no = po.project_no
      )
      select jsonb_build_object(
        'items',
        coalesce(
          (
            select jsonb_agg(items.row_json order by items.order_date desc nulls last, items.project_no asc, items.id asc)
            from items
          ),
          '[]'::jsonb
        ),
        'total',
        (select total from total_cte)
      )
      $q$,
      v_where_sql
    );

    execute v_sql
    into v_result
    using
      v_page_size,
      v_offset,
      v_status,
      v_project_no_keywords,
      v_material_code_keywords,
      v_model_keywords,
      v_customer,
      v_length_mms,
      p_planned_start_date_from,
      p_planned_start_date_to,
      v_order_date_from_str,
      v_order_date_to_next_str,
      v_can_read_all_transfers,
      v_employee_id,
      v_progress_status;
  end if;

  return v_result;
end;
$function$;

revoke all on function public.get_production_scheduling_orders_page(integer, integer, text, text, text[], text[], text[], text, numeric[], date, date, date, date) from public, anon;
grant execute on function public.get_production_scheduling_orders_page(integer, integer, text, text, text[], text[], text[], text, numeric[], date, date, date, date) to authenticated, service_role;

-- 2. Distinct length options for production scheduling (replaces full-table browser loop)
create or replace function public.get_production_scheduling_length_options()
returns numeric[]
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:order-scheduling'))
        or (select public.current_user_has_permission('page:production-scheduling'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return coalesce(
    array(
      select distinct so.length_mm
      from public.sales_orders as so
      where so.length_mm is not null
        and (
          btrim(coalesce(so.material_code, '')) like '01.%'
          or btrim(coalesce(so.material_code, '')) like '02.%'
          or btrim(coalesce(so.material_code, '')) like '03.%'
        )
      order by so.length_mm asc
    ),
    '{}'::numeric[]
  );
end;
$function$;

revoke all on function public.get_production_scheduling_length_options() from public, anon;
grant execute on function public.get_production_scheduling_length_options() to authenticated, service_role;

-- 3. Server-side delete blocker check for workshop orders
create or replace function public.get_workshop_order_delete_blockers(
  p_project_nos text[]
)
returns table(
  project_no text,
  production_item_count bigint,
  extrusion_production_item_count bigint,
  order_dates text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_project_nos text[] := coalesce(
    array(
      select distinct nullif(btrim(x), '')
      from unnest(coalesce(p_project_nos, array[]::text[])) as x
      where nullif(btrim(x), '') is not null
    ),
    array[]::text[]
  );
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (
        (select public.is_admin())
        or (select public.current_user_has_permission('page:workshop-order-production'))
        or (select public.current_user_has_permission('page:workshop-order-closed'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if coalesce(array_length(v_project_nos, 1), 0) = 0 then
    return;
  end if;

  return query
  with prod_refs as (
    select
      btrim(poi.project_no) as project_no,
      count(*)::bigint as item_count,
      coalesce(
        array_agg(distinct po.order_date::text order by po.order_date::text desc)
          filter (where po.order_date is not null),
        '{}'::text[]
      ) as order_dates
    from public.production_order_items as poi
    left join public.production_orders as po
      on po.id = poi.order_id
    where poi.project_no = any(v_project_nos)
    group by btrim(poi.project_no)
  ),
  ext_refs as (
    select
      btrim(epi.project_no) as project_no,
      count(*)::bigint as item_count
    from public.extrusion_production_items as epi
    where epi.project_no = any(v_project_nos)
    group by btrim(epi.project_no)
  )
  select
    coalesce(pr.project_no, er.project_no)::text as project_no,
    coalesce(pr.item_count, 0)::bigint as production_item_count,
    coalesce(er.item_count, 0)::bigint as extrusion_production_item_count,
    coalesce(pr.order_dates, '{}'::text[]) as order_dates
  from prod_refs as pr
  full outer join ext_refs as er
    on er.project_no = pr.project_no
  order by project_no asc;
end;
$function$;

revoke all on function public.get_workshop_order_delete_blockers(text[]) from public, anon;
grant execute on function public.get_workshop_order_delete_blockers(text[]) to authenticated, service_role;

-- 4. Single-pass GROUPING SETS filter options for material_transfers
create or replace function public.get_material_transfer_filter_options()
returns jsonb
language plpgsql
stable
set search_path = ''
as $function$
begin
  if not (
    (select auth.role()) = 'service_role'
    or (select auth.uid()) is not null
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return (
    with raw_rows as (
      select
        nullif(btrim(mt.project_no), '') as project_no,
        nullif(btrim(mt.product_model), '') as product_model,
        mt.length_mm
      from public.material_transfers as mt
    ),
    grouped as materialized (
      select
        grouping(r.project_no, r.product_model, r.length_mm) as gid,
        r.project_no,
        r.product_model,
        r.length_mm
      from raw_rows as r
      group by grouping sets ((r.project_no), (r.product_model), (r.length_mm))
    )
    select jsonb_build_object(
      'projectNos',
      coalesce(
        (
          select jsonb_agg(g.project_no order by g.project_no)
          from grouped as g
          where g.gid = 3 and g.project_no is not null
        ),
        '[]'::jsonb
      ),
      'productModels',
      coalesce(
        (
          select jsonb_agg(g.product_model order by g.product_model)
          from grouped as g
          where g.gid = 5 and g.product_model is not null
        ),
        '[]'::jsonb
      ),
      'lengths',
      coalesce(
        (
          select jsonb_agg(g.length_mm order by g.length_mm)
          from grouped as g
          where g.gid = 6 and g.length_mm is not null
        ),
        '[]'::jsonb
      )
    )
  );
end;
$function$;

revoke all on function public.get_material_transfer_filter_options() from public, anon;
grant execute on function public.get_material_transfer_filter_options() to authenticated, service_role;

-- 5. Space-tokenized pre-filter in get_packaging_work_order_batches candidate_batches
create or replace function public.get_packaging_work_order_batches(
  p_page integer default 1,
  p_page_size integer default 10,
  p_keyword text default null,
  p_start_date date default null,
  p_end_date date default null,
  p_employee_id uuid default null
)
returns table(
  id uuid,
  input_batch_id uuid,
  employee_ids uuid[],
  employee_names text[],
  work_date date,
  project_no text,
  product_model text,
  color_name text,
  process_name text,
  length_mm numeric,
  part_no text,
  weight_per_meter_kg numeric,
  unit text,
  quantity numeric,
  defective_quantity numeric,
  defective_weight_kg numeric,
  defect_reason text,
  standard_seconds numeric,
  work_hours numeric,
  total_work_hours numeric,
  extra_qualified_hours numeric,
  remark text,
  created_at timestamptz,
  updated_at timestamptz,
  is_historical_inconsistent boolean,
  total_count bigint
)
language sql
stable
set search_path = ''
as $function$
with params as (
  select nullif(btrim(p_keyword), '') as kw_raw
),
tokens as (
  select
    params.kw_raw,
    replace(replace(replace(params.kw_raw, '\', '\\'), '%', '\%'), '_', '\_') as kw_escaped,
    (
      select replace(replace(replace(tok, '\', '\\'), '%', '\%'), '_', '\_')
      from unnest(regexp_split_to_array(params.kw_raw, '\s+')) as tok
      where tok <> ''
      order by char_length(tok) desc, tok asc
      limit 1
    ) as anchor_token
  from params
),
candidate_batches as (
  select distinct pwo.input_batch_id
  from public.packaging_work_orders as pwo
  cross join tokens as t
  left join public.packaging_employees as pe
    on pe.id = pwo.employee_id
  where (p_start_date is null or pwo.work_date >= p_start_date)
    and (p_end_date is null or pwo.work_date <= p_end_date)
    and (p_employee_id is null or pwo.employee_id = p_employee_id)
    and (
      t.anchor_token is null
      or pwo.product_model ilike '%' || t.anchor_token || '%' escape '\'
      or coalesce(pwo.project_no, '') ilike '%' || t.anchor_token || '%' escape '\'
      or coalesce(pwo.part_no, '') ilike '%' || t.anchor_token || '%' escape '\'
      or coalesce(pe.name, '') ilike '%' || t.anchor_token || '%' escape '\'
    )
),
scoped_work_orders as (
  select pwo.*
  from public.packaging_work_orders as pwo
  join candidate_batches as cb
    on cb.input_batch_id = pwo.input_batch_id
),
batch_state as (
  select
    input_batch_id,
    count(
      distinct row(
        work_date,
        project_no,
        product_model,
        color_name,
        process_name,
        length_mm,
        part_no,
        weight_per_meter_kg,
        unit,
        standard_seconds,
        extra_qualified_hours,
        remark,
        defect_reason
      )
    ) > 1 as is_historical_inconsistent
  from scoped_work_orders
  group by input_batch_id
),
consistent_batches as (
  select
    work_order.input_batch_id as id,
    work_order.input_batch_id,
    array_agg(work_order.employee_id order by employee.name) as employee_ids,
    array_agg(employee.name order by employee.name) as employee_names,
    max(work_order.work_date) as work_date,
    max(work_order.project_no) as project_no,
    max(work_order.product_model) as product_model,
    max(work_order.color_name) as color_name,
    max(work_order.process_name) as process_name,
    max(work_order.length_mm) as length_mm,
    max(work_order.part_no) as part_no,
    max(work_order.weight_per_meter_kg) as weight_per_meter_kg,
    max(work_order.unit) as unit,
    coalesce(max(work_order.total_quantity), sum(work_order.quantity)) as quantity,
    coalesce(max(work_order.total_defective_quantity), sum(work_order.defective_quantity)) as defective_quantity,
    sum(work_order.defective_weight_kg) as defective_weight_kg,
    max(work_order.defect_reason) as defect_reason,
    max(work_order.standard_seconds) as standard_seconds,
    sum(work_order.work_hours) / nullif(count(*), 0) as work_hours,
    sum(work_order.work_hours) as total_work_hours,
    max(work_order.extra_qualified_hours) as extra_qualified_hours,
    max(work_order.remark) as remark,
    min(work_order.created_at) as created_at,
    max(work_order.updated_at) as updated_at,
    false as is_historical_inconsistent
  from scoped_work_orders as work_order
  join batch_state
    on batch_state.input_batch_id = work_order.input_batch_id
  left join public.packaging_employees as employee
    on employee.id = work_order.employee_id
  where not batch_state.is_historical_inconsistent
  group by work_order.input_batch_id
),
inconsistent_details as (
  select
    work_order.id,
    work_order.input_batch_id,
    array[work_order.employee_id] as employee_ids,
    array[employee.name] as employee_names,
    work_order.work_date,
    work_order.project_no,
    work_order.product_model,
    work_order.color_name,
    work_order.process_name,
    work_order.length_mm,
    work_order.part_no,
    work_order.weight_per_meter_kg,
    work_order.unit,
    work_order.quantity,
    work_order.defective_quantity,
    work_order.defective_weight_kg,
    work_order.defect_reason,
    work_order.standard_seconds,
    work_order.work_hours,
    work_order.work_hours as total_work_hours,
    work_order.extra_qualified_hours,
    work_order.remark,
    work_order.created_at,
    work_order.updated_at,
    true as is_historical_inconsistent
  from scoped_work_orders as work_order
  join batch_state
    on batch_state.input_batch_id = work_order.input_batch_id
  left join public.packaging_employees as employee
    on employee.id = work_order.employee_id
  where batch_state.is_historical_inconsistent
),
all_rows as (
  select * from consistent_batches
  union all
  select * from inconsistent_details
),
filtered_rows as (
  select all_rows.*
  from all_rows
  cross join tokens as t
  where (
      t.kw_escaped is null
      or all_rows.product_model ilike '%' || t.kw_escaped || '%' escape '\'
      or coalesce(all_rows.project_no, '') ilike '%' || t.kw_escaped || '%' escape '\'
      or coalesce(all_rows.part_no, '') ilike '%' || t.kw_escaped || '%' escape '\'
      or coalesce(array_to_string(all_rows.employee_names, ' '), '') ilike '%' || t.kw_escaped || '%' escape '\'
    )
    and (p_start_date is null or all_rows.work_date >= p_start_date)
    and (p_end_date is null or all_rows.work_date <= p_end_date)
    and (p_employee_id is null or p_employee_id = any(all_rows.employee_ids))
),
numbered_rows as (
  select
    filtered_rows.*,
    count(*) over () as total_count
  from filtered_rows
)
select *
from numbered_rows
order by work_date desc, created_at desc
offset greatest(p_page - 1, 0) * greatest(p_page_size, 1)
limit greatest(p_page_size, 1);
$function$;

revoke all on function public.get_packaging_work_order_batches(integer, integer, text, date, date, uuid) from public, anon;
grant execute on function public.get_packaging_work_order_batches(integer, integer, text, date, date, uuid) to authenticated, service_role;

-- 6. Machine runtime RPCs: switch to INNER JOIN + exact numeric arithmetic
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
  v_unified_device_no text := nullif(
    replace(replace(replace(btrim(coalesce(p_unified_device_no, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_device_operation text := nullif(
    replace(replace(replace(btrim(coalesce(p_device_operation, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_machine_name text := nullif(
    replace(replace(replace(btrim(coalesce(p_machine_name, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_total bigint;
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

  select count(*)::bigint
  into v_total
  from public.production_order_items as poi
  inner join public.production_orders as po
    on po.id = poi.order_id
  inner join public.machine_equipment_maintenances as me
    on me.id = poi.machine_equipment_id
  where poi.machine_equipment_id is not null
    and (p_machine_equipment_id is null or poi.machine_equipment_id = p_machine_equipment_id)
    and (p_date_from is null or po.order_date >= p_date_from)
    and (p_date_to is null or po.order_date <= p_date_to)
    and (v_unified_device_no is null or me.unified_device_no ilike '%' || v_unified_device_no || '%' escape '\')
    and (v_device_operation is null or me.operation ilike '%' || v_device_operation || '%' escape '\')
    and (v_machine_name is null or me.machine_name ilike '%' || v_machine_name || '%' escape '\');

  if v_total = 0 then
    return;
  end if;

  return query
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
      coalesce(poi.incoming_qualified_quantity, 0)::numeric
      * coalesce(poi.theoretical_seconds, 0)::numeric
    )::double precision as runtime_seconds,
    po.order_date,
    po.employee_id,
    e.name::text as operator_name,
    me.unified_device_no,
    me.operation as device_operation,
    me.machine_name,
    v_total as total_count
  from public.production_order_items as poi
  inner join public.production_orders as po
    on po.id = poi.order_id
  inner join public.machine_equipment_maintenances as me
    on me.id = poi.machine_equipment_id
  left join public.employees as e
    on e.id = po.employee_id
  where poi.machine_equipment_id is not null
    and (p_machine_equipment_id is null or poi.machine_equipment_id = p_machine_equipment_id)
    and (p_date_from is null or po.order_date >= p_date_from)
    and (p_date_to is null or po.order_date <= p_date_to)
    and (v_unified_device_no is null or me.unified_device_no ilike '%' || v_unified_device_no || '%' escape '\')
    and (v_device_operation is null or me.operation ilike '%' || v_device_operation || '%' escape '\')
    and (v_machine_name is null or me.machine_name ilike '%' || v_machine_name || '%' escape '\')
  order by po.order_date desc nulls last, poi.id asc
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
  v_unified_device_no text := nullif(
    replace(replace(replace(btrim(coalesce(p_unified_device_no, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_device_operation text := nullif(
    replace(replace(replace(btrim(coalesce(p_device_operation, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_machine_name text := nullif(
    replace(replace(replace(btrim(coalesce(p_machine_name, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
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
    where (v_unified_device_no is null or me.unified_device_no ilike '%' || v_unified_device_no || '%' escape '\')
      and (v_device_operation is null or me.operation ilike '%' || v_device_operation || '%' escape '\')
      and (v_machine_name is null or me.machine_name ilike '%' || v_machine_name || '%' escape '\')
  ),
  runtime_agg as (
    select
      poi.machine_equipment_id,
      coalesce(
        sum(
          coalesce(poi.incoming_qualified_quantity, 0)::numeric
          * coalesce(poi.theoretical_seconds, 0)::numeric
        ),
        0::numeric
      ) as total_runtime_seconds
    from public.production_order_items as poi
    inner join filtered_machines as fm
      on fm.id = poi.machine_equipment_id
    inner join public.production_orders as po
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
    coalesce(ra.total_runtime_seconds, 0::numeric)::double precision as total_runtime_seconds
  from filtered_machines as fm
  left join runtime_agg as ra
    on ra.machine_equipment_id = fm.id
  order by coalesce(ra.total_runtime_seconds, 0::numeric) desc, fm.unified_device_no asc;
end;
$function$;

revoke all on function public.get_machine_runtime_summary(date, date, text, text, text) from public, anon;
grant execute on function public.get_machine_runtime_summary(date, date, text, text, text) to authenticated, service_role;

-- 7. B-Tree index on "syney-pos"("No") + preload existing_so_nos in import_syney_purchase_order
create index if not exists idx_syney_pos_no
  on public."syney-pos" ("No");

create or replace function public.import_syney_purchase_order(p_po_no text, p_groups jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  group_data jsonb;
  production_no text;
  is_loose_parts boolean;
  order_id bigint;
  last_serial bigint;
  assigned_serial bigint;
  serial_consumed boolean := false;
  inserted_items integer;
  created_count integer := 0;
  skipped_count integer := 0;
  v_existing_so_nos text[] := array[]::text[];
begin
  if (select auth.uid()) is null
    or not coalesce((select public.current_user_has_permission('page:syney-po-list')), false)
    or not coalesce((select public.current_user_has_permission('feature:syney-po-list.create')), false)
  then
    raise exception '无权新建西尼订单' using errcode = '42501';
  end if;

  if p_po_no is null or p_po_no !~ '^[A-Za-z0-9_-]{1,64}$'
    or jsonb_typeof(p_groups) is distinct from 'array'
  then
    raise exception '西尼订单参数不正确' using errcode = '22023';
  end if;
  if jsonb_array_length(p_groups) = 0 then
    raise exception '没有可生成的西尼订单' using errcode = '22023';
  end if;

  -- Serialize imports from SCM before reading existing production numbers for this PO.
  select "SyneySerialNo" into last_serial
  from public."syney-serial-no" where id = 1
  for update;
  if last_serial is null then
    raise exception '西尼流水号未配置';
  end if;

  select coalesce(array_agg(distinct coalesce(btrim(sp."SONo"), '')), array[]::text[])
    into v_existing_so_nos
  from public."syney-pos" as sp
  where sp."No" = p_po_no;

  for group_data in select value from jsonb_array_elements(p_groups)
  loop
    is_loose_parts := coalesce((group_data ->> 'isLooseParts')::boolean, false);
    production_no := coalesce(btrim(group_data ->> 'soNo'), '');
    if not is_loose_parts and production_no = '' then
      raise exception '西尼订单缺少生产编号' using errcode = '22023';
    end if;

    if production_no = any(v_existing_so_nos) then
      skipped_count := skipped_count + 1;
      continue;
    end if;

    if nullif(group_data ->> 'endDate', '') is null
      or jsonb_typeof(group_data -> 'items') is distinct from 'array'
    then
      raise exception '西尼订单缺少交货日期或明细' using errcode = '22023';
    end if;
    if jsonb_array_length(group_data -> 'items') = 0 then
      raise exception '西尼订单缺少明细' using errcode = '22023';
    end if;

    if is_loose_parts then
      assigned_serial := null;
    else
      last_serial := last_serial + 1;
      assigned_serial := last_serial;
      serial_consumed := true;
    end if;

    insert into public."syney-pos" (
      "No", "SONo", "SerialNo", "EndDate", "Brand", "Spec", "Technique", "Remark"
    ) values (
      p_po_no,
      production_no,
      assigned_serial,
      (group_data ->> 'endDate')::date,
      case when is_loose_parts then null else group_data ->> 'brand' end,
      case
        when is_loose_parts then coalesce(nullif(btrim(group_data ->> 'spec'), ''), '散件')
        else group_data ->> 'spec'
      end,
      case when is_loose_parts then null else group_data ->> 'technique' end,
      group_data ->> 'remark'
    ) returning id into order_id;

    insert into public."syney-po-items" (
      "PoId", "No", "SONo", "PartNo", "PartName", "Spec", "ParamSpec", "Qty", "Unit",
      "Remark", "PartName2", "PartModel", "PartCode"
    )
    select order_id, p_po_no, production_no, item."PartNo", item."PartName", item."Spec",
      item."ParamSpec", item."Qty", item."Unit", item."Remark",
      case when is_loose_parts then null else item."PartName2" end,
      case when is_loose_parts then null else item."PartModel" end,
      case
        when is_loose_parts or assigned_serial is null then null
        else nullif(item."PartCodePrefix", '') || assigned_serial::text
      end
    from jsonb_to_recordset(group_data -> 'items') as item(
      "PartNo" text, "PartName" text, "Spec" text, "ParamSpec" text, "Qty" integer,
      "Unit" text, "Remark" text, "PartName2" text, "PartModel" text, "PartCodePrefix" text
    )
    where nullif(btrim(item."PartNo"), '') is not null
      and nullif(btrim(item."PartName"), '') is not null
      and nullif(btrim(item."Unit"), '') is not null
      and item."Qty" >= 0;

    get diagnostics inserted_items = row_count;
    if inserted_items <> jsonb_array_length(group_data -> 'items') then
      raise exception '西尼订单明细缺少件号、名称、数量或单位' using errcode = '22023';
    end if;

    v_existing_so_nos := array_append(v_existing_so_nos, production_no);
    created_count := created_count + 1;
  end loop;

  if serial_consumed then
    update public."syney-serial-no" set "SyneySerialNo" = last_serial where id = 1;
  end if;
  return jsonb_build_object('created', created_count, 'skipped', skipped_count);
end;
$function$;

revoke all on function public.import_syney_purchase_order(text, jsonb) from public, anon;
grant execute on function public.import_syney_purchase_order(text, jsonb) to authenticated;

-- 8. Reverse-driven get_my_permissions() + atomic diff RPCs for role_permissions and user_permission_overrides
create or replace function public.get_my_permissions()
returns table(key text, enabled boolean)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_employee_id uuid;
  v_role text;
begin
  select e.id, e.role into v_employee_id, v_role
  from public.employees as e
  where e.auth_user_id = (select auth.uid())
    and e.is_active = true
  limit 1;

  if v_employee_id is null then
    return;
  end if;

  return query
  with rp as (
    select rp_i.permission_id
    from public.role_permissions as rp_i
    where rp_i.role = v_role
  ),
  upo as (
    select upo_i.permission_id, upo_i.enabled
    from public.user_permission_overrides as upo_i
    where upo_i.employee_id = v_employee_id
  ),
  effective as (
    select upo.permission_id, upo.enabled
    from upo
    union all
    select rp.permission_id, true as enabled
    from rp
    where not exists (
      select 1 from upo where upo.permission_id = rp.permission_id
    )
  )
  select
    p.key,
    ef.enabled
  from effective as ef
  join public.permissions as p
    on p.id = ef.permission_id;
end;
$function$;

revoke all on function public.get_my_permissions() from public, anon;
grant execute on function public.get_my_permissions() to authenticated, service_role;

create or replace function public.set_role_permissions(
  p_role text,
  p_permission_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_role text := nullif(btrim(p_role), '');
  v_target_ids uuid[] := coalesce(
    array(
      select distinct pid
      from unnest(coalesce(p_permission_ids, array[]::uuid[])) as pid
      where pid is not null
    ),
    array[]::uuid[]
  );
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (select public.is_admin())
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if v_role is null then
    raise exception '角色名称不能为空' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('role_permissions:' || v_role));

  delete from public.role_permissions as rp
  where rp.role = v_role
    and not (rp.permission_id = any(v_target_ids));

  if coalesce(array_length(v_target_ids, 1), 0) > 0 then
    insert into public.role_permissions (role, permission_id)
    select v_role, pid
    from unnest(v_target_ids) as pid
    on conflict (role, permission_id) do nothing;
  end if;
end;
$function$;

revoke all on function public.set_role_permissions(text, uuid[]) from public, anon;
grant execute on function public.set_role_permissions(text, uuid[]) to authenticated, service_role;

create or replace function public.set_user_permission_overrides(
  p_employee_id uuid,
  p_overrides jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if not (
    (select auth.role()) = 'service_role'
    or (
      (select auth.uid()) is not null
      and (select public.is_admin())
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  if p_employee_id is null then
    raise exception '员工 ID 不能为空' using errcode = '22023';
  end if;

  if p_overrides is not null and jsonb_typeof(p_overrides) is distinct from 'array' then
    raise exception '权限覆盖参数格式不正确' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('user_permission_overrides:' || p_employee_id::text));

  with raw_items as (
    select
      elem.ord,
      coalesce(
        nullif(btrim(elem.val ->> 'permissionId'), '')::uuid,
        nullif(btrim(elem.val ->> 'permission_id'), '')::uuid
      ) as permission_id,
      coalesce((elem.val ->> 'enabled')::boolean, false) as enabled
    from jsonb_array_elements(coalesce(p_overrides, '[]'::jsonb)) with ordinality as elem(val, ord)
    where coalesce(
      nullif(btrim(elem.val ->> 'permissionId'), ''),
      nullif(btrim(elem.val ->> 'permission_id'), '')
    ) is not null
  ),
  dedup_items as (
    select distinct on (permission_id)
      permission_id,
      enabled
    from raw_items
    order by permission_id, ord desc
  )
  delete from public.user_permission_overrides as upo
  where upo.employee_id = p_employee_id
    and not exists (
      select 1
      from dedup_items as d
      where d.permission_id = upo.permission_id
    );

  with raw_items as (
    select
      elem.ord,
      coalesce(
        nullif(btrim(elem.val ->> 'permissionId'), '')::uuid,
        nullif(btrim(elem.val ->> 'permission_id'), '')::uuid
      ) as permission_id,
      coalesce((elem.val ->> 'enabled')::boolean, false) as enabled
    from jsonb_array_elements(coalesce(p_overrides, '[]'::jsonb)) with ordinality as elem(val, ord)
    where coalesce(
      nullif(btrim(elem.val ->> 'permissionId'), ''),
      nullif(btrim(elem.val ->> 'permission_id'), '')
    ) is not null
  ),
  dedup_items as (
    select distinct on (permission_id)
      permission_id,
      enabled
    from raw_items
    order by permission_id, ord desc
  )
  insert into public.user_permission_overrides (employee_id, permission_id, enabled)
  select p_employee_id, d.permission_id, d.enabled
  from dedup_items as d
  on conflict (employee_id, permission_id) do update
  set enabled = excluded.enabled
  where public.user_permission_overrides.enabled is distinct from excluded.enabled;
end;
$function$;

revoke all on function public.set_user_permission_overrides(uuid, jsonb) from public, anon;
grant execute on function public.set_user_permission_overrides(uuid, jsonb) to authenticated, service_role;
