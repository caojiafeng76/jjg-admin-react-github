-- Stage 6 Migration 1: Optimize get_order_status_dashboard_v2 and Attendance RPCs

-- 1. Order status dashboard v2:
--    - Deduplicate paged_project_nos (and filter blank project_no) before joining detail CTEs
--    - Drop redundant full-table precision_cutting_summary & duplicate extrusion_summary
--    - Push warehouse_transfer_quantity, latest_transfer_*, total_incoming_quantity down to paged_orders
--    - Merge total_count and kpi_summary into a single scan of filtered_orders
--    - Replace rounded completion_rate >= 100 with exact transfer_quantity >= order_quantity
--    - Escape ILIKE wildcards on dynamic search parameters
create or replace function public.get_order_status_dashboard_v2(
  p_page integer default 1,
  p_page_size integer default 20,
  p_status text default null,
  p_production_status text default null,
  p_project_no text default null,
  p_material_code text default null,
  p_model_keywords text[] default null,
  p_order_date text default null,
  p_customer text default null
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $function$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 20), 1), 200);
  v_status text := nullif(btrim(p_status), '');
  v_production_status text := nullif(btrim(p_production_status), '');
  v_project_no text := nullif(
    replace(replace(replace(btrim(coalesce(p_project_no, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_material_code text := nullif(
    replace(replace(replace(btrim(coalesce(p_material_code, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_order_date text := nullif(
    replace(replace(replace(btrim(coalesce(p_order_date, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_customer text := nullif(
    replace(replace(replace(btrim(coalesce(p_customer, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
  v_model_keywords text[] := coalesce(
    array(
      select distinct nullif(
        replace(replace(replace(btrim(keyword), '\', '\\'), '%', '\%'), '_', '\_'),
        ''
      )
      from unnest(coalesce(p_model_keywords, array[]::text[])) as keyword
      where nullif(btrim(keyword), '') is not null
    ),
    array[]::text[]
  );
  v_where_clauses text[] := array[]::text[];
  v_sales_where text := '';
  v_prod_status_where text := '';
  v_sql text;
  v_result jsonb;
begin
  if v_status is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.status = $3');
  end if;
  if v_project_no is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.project_no ilike ''%'' || $5 || ''%'' escape ''\''');
  end if;
  if v_customer is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.customer ilike ''%'' || $9 || ''%'' escape ''\''');
  end if;
  if v_material_code is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.material_code ilike ''%'' || $6 || ''%'' escape ''\''');
  end if;
  if v_order_date is not null then
    v_where_clauses := array_append(v_where_clauses, 'so.product_delivery_date::text ilike ''%'' || $8 || ''%'' escape ''\''');
  end if;
  if cardinality(v_model_keywords) > 0 then
    v_where_clauses := array_append(
      v_where_clauses,
      'exists (select 1 from unnest($7) as keyword where so.product_model ilike ''%'' || keyword || ''%'' escape ''\'' or so.customer_model ilike ''%'' || keyword || ''%'' escape ''\'')'
    );
  end if;

  if coalesce(array_length(v_where_clauses, 1), 0) > 0 then
    v_sales_where := 'where ' || array_to_string(v_where_clauses, ' and ');
  end if;

  if v_production_status is not null then
    v_prod_status_where := 'where s.production_status = $4';
  end if;

  v_sql := format(
    $q$
    with base_sales_orders as materialized (
      select
        so.id,
        so.product_delivery_date,
        so.project_no,
        so.product_model,
        so.length_mm,
        so.customer_model,
        so.order_quantity,
        so.weight_per_meter_kg,
        so.color_name,
        so.package_name,
        so.product_category,
        so.material_name,
        so.material_code,
        so.created_at,
        so.updated_at,
        so.customer,
        so.status,
        so.process_flow,
        so.length_tolerance,
        so.row_remark
      from public.sales_orders as so
      %s
    ),
    base_project_nos as materialized (
      select distinct bso.project_no
      from base_sales_orders as bso
      where nullif(btrim(bso.project_no), '') is not null
    ),
    material_transfer_summary as (
      select
        mt.project_no,
        coalesce(sum(mt.transfer_quantity), 0::bigint)::numeric as transfer_quantity,
        count(*)::integer as transfer_record_count
      from public.material_transfers as mt
      join base_project_nos as p
        on p.project_no = mt.project_no
      group by mt.project_no
    ),
    production_summary as (
      select
        poi.project_no,
        count(*)::integer as production_item_count,
        coalesce(sum(poi.qualified_quantity), 0::bigint)::numeric as total_qualified_quantity,
        coalesce(
          sum(
            coalesce(poi.defect_quantity_1, 0)
            + coalesce(poi.defect_quantity_2, 0)
            + coalesce(poi.outsource_defect_quantity, 0)
            + coalesce(poi.setup_defect_quantity, 0)
          ),
          0::bigint
        )::numeric as total_defect_quantity
      from public.production_order_items as poi
      join base_project_nos as p
        on p.project_no = poi.project_no
      where poi.data_category <> 'B'::text
      group by poi.project_no
    ),
    order_summaries as (
      select
        so.id,
        so.product_delivery_date,
        so.project_no,
        so.product_model,
        so.length_mm,
        so.customer_model,
        so.order_quantity,
        so.weight_per_meter_kg,
        so.color_name,
        so.package_name,
        so.product_category,
        so.material_name,
        so.material_code,
        so.created_at,
        so.updated_at,
        so.customer,
        so.status,
        so.process_flow,
        so.length_tolerance,
        so.row_remark,
        coalesce(mt.transfer_quantity, 0::numeric) as transfer_quantity,
        coalesce(mt.transfer_record_count, 0) as transfer_record_count,
        coalesce(ps.production_item_count, 0) as production_item_count,
        coalesce(ps.total_qualified_quantity, 0::numeric) as total_qualified_quantity,
        coalesce(ps.total_defect_quantity, 0::numeric) as total_defect_quantity,
        case
          when coalesce(so.order_quantity, 0) > 0
            then round(coalesce(mt.transfer_quantity, 0::numeric) / so.order_quantity::numeric * 100::numeric, 1)
          else null::numeric
        end as completion_rate,
        case
          when (coalesce(ps.total_qualified_quantity, 0::numeric) + coalesce(ps.total_defect_quantity, 0::numeric)) > 0::numeric
            then round(
              coalesce(ps.total_qualified_quantity, 0::numeric)
              / (coalesce(ps.total_qualified_quantity, 0::numeric) + coalesce(ps.total_defect_quantity, 0::numeric))
              * 100::numeric,
              1
            )
          else null::numeric
        end as yield_rate
      from base_sales_orders as so
      left join material_transfer_summary as mt
        on mt.project_no = so.project_no
      left join production_summary as ps
        on ps.project_no = so.project_no
    ),
    summaries_with_status as (
      select
        os.*,
        case
          when nullif(btrim(coalesce(os.status, ''::text)), ''::text) = '已结案'::text
            or (coalesce(os.order_quantity, 0) > 0 and os.transfer_quantity >= os.order_quantity::numeric) then '正常'::text
          when os.product_delivery_date is not null
            and os.product_delivery_date < current_date then '延期'::text
          when os.product_delivery_date is not null
            and (os.product_delivery_date - current_date) <= 7 then '预警'::text
          when coalesce(os.order_quantity, 0) > 0
            and os.transfer_quantity > 0::numeric
            and os.transfer_quantity * 2::numeric < os.order_quantity::numeric then '预警'::text
          else '正常'::text
        end as production_status
      from order_summaries as os
    ),
    filtered_orders as materialized (
      select s.*
      from summaries_with_status as s
      %s
    ),
    kpi_summary as (
      select
        count(*)::integer as total_order_count,
        count(*) filter (where production_status = '正常')::integer as normal_order_count,
        count(*) filter (where production_status = '预警')::integer as warning_order_count,
        count(*) filter (where production_status = '延期')::integer as overdue_order_count,
        round(coalesce(avg(completion_rate), 0)::numeric, 1) as avg_completion_rate,
        round(coalesce(avg(yield_rate), 0)::numeric, 1) as avg_yield_rate,
        coalesce(sum(production_item_count), 0)::integer as production_item_count,
        coalesce(sum(transfer_record_count), 0)::integer as material_transfer_count
      from filtered_orders
    ),
    paged_orders as materialized (
      select fo.*
      from filtered_orders as fo
      order by fo.created_at desc, fo.project_no asc
      limit $2
      offset ($1 - 1) * $2
    ),
    paged_project_nos as materialized (
      select distinct po.project_no
      from paged_orders as po
      where nullif(btrim(po.project_no), '') is not null
    ),
    extrusion_details as (
      select
        epi.project_no,
        coalesce(
          sum(epi.theoretical_output_count) filter (where ep.is_audited = true),
          0
        )::numeric as extrusion_quantity,
        jsonb_agg(
          jsonb_build_object(
            'createdAt', ep.created_at,
            'productionDate', ep.production_date,
            'shift', ep.shift,
            'shiftLeaderName', ep.shift_leader_name,
            'isAudited', ep.is_audited,
            'actualOutputLengthMm', epi.actual_output_length_mm,
            'orderLengthMm', epi.order_length_mm,
            'actualQuantity', epi.actual_quantity,
            'theoreticalOutputCount', epi.theoretical_output_count,
            'actualOutputWeightKg', epi.actual_output_weight_kg,
            'materialYield', epi.material_yield
          )
          order by ep.created_at desc
        ) as rows
      from public.extrusion_production_items as epi
      join public.extrusion_productions as ep
        on ep.id = epi.extrusion_production_id
      join paged_project_nos as p
        on p.project_no = epi.project_no
      group by epi.project_no
    ),
    production_details as (
      select
        poi.project_no,
        count(*)::integer as detail_count,
        coalesce(sum(poi.incoming_qualified_quantity), 0::bigint)::numeric as total_incoming_quantity,
        jsonb_agg(
          jsonb_build_object(
            'id', poi.id,
            'created_at', poi.created_at,
            'updated_at', poi.updated_at,
            'data_category', poi.data_category,
            'project_no', poi.project_no,
            'product_model', poi.product_model,
            'customer_model', poi.customer_model,
            'length_mm', poi.length_mm,
            'operation', poi.operation,
            'incoming_qualified_quantity', poi.incoming_qualified_quantity,
            'qualified_quantity', poi.qualified_quantity,
            'qualified_hours', poi.qualified_hours,
            'defect_quantity_1', poi.defect_quantity_1,
            'defect_quantity_2', poi.defect_quantity_2,
            'defect_reason_1', poi.defect_reason_1,
            'defect_reason_2', poi.defect_reason_2,
            'defect_hours', poi.defect_hours,
            'outsource_defect_quantity', poi.outsource_defect_quantity,
            'outsource_defect_reason', poi.outsource_defect_reason,
            'outsource_unit', poi.outsource_unit,
            'setup_defect_quantity', poi.setup_defect_quantity,
            'setup_responsible', poi.setup_responsible,
            'standard_seconds', poi.standard_seconds,
            'theoretical_seconds', poi.theoretical_seconds,
            'remark', poi.remark,
            'order_id', poi.order_id,
            'machine_equipment_id', poi.machine_equipment_id,
            'production_orders',
            case
              when po.id is null then null
              else jsonb_build_object(
                'id', po.id,
                'order_date', po.order_date,
                'shift', po.shift,
                'work_hours', po.work_hours,
                'employee',
                case
                  when employee.id is null then null
                  else jsonb_build_object('name', employee.name)
                end
              )
            end,
            'machine_equipment_maintenances',
            case
              when machine.id is null then null
              else jsonb_build_object(
                'unified_device_no', machine.unified_device_no,
                'machine_name', machine.machine_name
              )
            end
          )
          order by coalesce(po.order_date::text, poi.created_at::text) desc, poi.created_at desc
        ) as rows
      from public.production_order_items as poi
      join paged_project_nos as p
        on p.project_no = poi.project_no
      left join public.production_orders as po
        on po.id = poi.order_id
      left join public.employees as employee
        on employee.id = po.employee_id
      left join public.machine_equipment_maintenances as machine
        on machine.id = poi.machine_equipment_id
      where poi.data_category <> 'B'
      group by poi.project_no
    ),
    material_transfer_details as (
      select
        mt.project_no,
        count(*)::integer as detail_count,
        coalesce(
          sum(mt.transfer_quantity) filter (
            where nullif(btrim(mt.target_workshop), '') = any(array['仓库'::text, '凉亭仓库'::text])
          ),
          0::bigint
        )::numeric as warehouse_transfer_quantity,
        (array_agg(nullif(btrim(mt.target_workshop), '') order by mt.created_at desc))[1] as latest_transfer_workshop,
        max(mt.created_at) as latest_transfer_at,
        coalesce(
          jsonb_agg(
            distinct nullif(btrim(mt.target_workshop), '')
            order by nullif(btrim(mt.target_workshop), '')
          ) filter (where nullif(btrim(mt.target_workshop), '') is not null),
          '[]'::jsonb
        ) as transfer_workshops,
        coalesce(
          to_jsonb((array_agg(mt.operator_names order by mt.created_at desc))[1]),
          '[]'::jsonb
        ) as latest_transfer_operator_names,
        jsonb_agg(
          jsonb_build_object(
            'createdAt', mt.created_at,
            'isAudited', mt.is_audited,
            'operatorNames', coalesce(to_jsonb(mt.operator_names), '[]'::jsonb),
            'recipientName', mt.recipient_name,
            'targetWorkshop', mt.target_workshop,
            'transferQuantity', coalesce(mt.transfer_quantity, 0)
          )
          order by mt.created_at desc
        ) as rows
      from public.material_transfers as mt
      join paged_project_nos as p
        on p.project_no = mt.project_no
      group by mt.project_no
    ),
    precision_cutting_details as (
      select
        pct.project_no,
        coalesce(sum(pct.transfer_quantity), 0::bigint)::numeric as precision_cutting_quantity,
        jsonb_agg(
          jsonb_build_object(
            'createdAt', pct.created_at,
            'defectReason', pct.defect_reason,
            'id', pct.id,
            'isAudited', pct.is_audited,
            'lengthMm', pct.length_mm,
            'longMaterialLengthMm', coalesce(pct.long_material_length_mm, 0),
            'longMaterialQuantity', coalesce(pct.long_material_quantity, 0),
            'operatorNames', coalesce(to_jsonb(pct.operator_names), '[]'::jsonb),
            'outsourceDefectQuantity', coalesce(pct.outsource_defect_quantity, 0),
            'outsourceDefectReason', pct.outsource_defect_reason,
            'outsourceUnit', pct.outsource_unit,
            'processOwner', pct.process_owner,
            'processingDefectCount', coalesce(pct.processing_defect_count, 0),
            'rawMaterialDefectCount', coalesce(pct.raw_material_defect_count, 0),
            'recipientName', pct.recipient_name,
            'remark', pct.remark,
            'responsibleProcess', pct.responsible_process,
            'targetWorkshop', pct.target_workshop,
            'transferQuantity', coalesce(pct.transfer_quantity, 0)
          )
          order by pct.created_at desc
        ) as rows
      from public.precision_cutting_transfers as pct
      join paged_project_nos as p
        on p.project_no = pct.project_no
      group by pct.project_no
    ),
    rework_repair_details as (
      select
        qrr.project_no,
        jsonb_agg(
          jsonb_build_object(
            'workflow_status', qrr.workflow_status,
            'quantity', coalesce(qrr.quantity, 0)
          )
          order by qrr.created_at desc
        ) as rows
      from public.quality_rework_repairs as qrr
      join paged_project_nos as p
        on p.project_no = qrr.project_no
      group by qrr.project_no
    ),
    packaging_rows_cte as (
      select
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', pwo.id,
              'work_date', pwo.work_date,
              'employee_id', pwo.employee_id,
              'employee_name', pe.name,
              'project_no', pwo.project_no,
              'product_model', pwo.product_model,
              'color_name', pwo.color_name,
              'process_name', pwo.process_name,
              'length_mm', pwo.length_mm,
              'part_no', pwo.part_no,
              'weight_per_meter_kg', pwo.weight_per_meter_kg,
              'quantity', pwo.quantity,
              'defective_quantity', pwo.defective_quantity,
              'defective_weight_kg', pwo.defective_weight_kg,
              'defect_reason', pwo.defect_reason,
              'standard_seconds', pwo.standard_seconds,
              'work_hours', pwo.work_hours,
              'extra_qualified_hours', pwo.extra_qualified_hours,
              'remark', pwo.remark
            )
            order by pwo.work_date desc, pwo.created_at desc
          ),
          '[]'::jsonb
        ) as rows
      from public.packaging_work_orders as pwo
      join paged_project_nos as p
        on p.project_no = pwo.project_no
      left join public.packaging_employees as pe
        on pe.id = pwo.employee_id
    ),
    items as (
      select
        orders.created_at,
        orders.project_no,
        jsonb_build_object(
          'id', orders.id,
          'product_delivery_date', orders.product_delivery_date,
          'project_no', orders.project_no,
          'product_model', orders.product_model,
          'length_mm', orders.length_mm,
          'customer_model', orders.customer_model,
          'order_quantity', orders.order_quantity,
          'weight_per_meter_kg', orders.weight_per_meter_kg,
          'color_name', orders.color_name,
          'package_name', orders.package_name,
          'product_category', orders.product_category,
          'material_name', orders.material_name,
          'material_code', orders.material_code,
          'created_at', orders.created_at,
          'updated_at', orders.updated_at,
          'customer', orders.customer,
          'status', orders.status,
          'process_flow', orders.process_flow,
          'length_tolerance', orders.length_tolerance,
          'row_remark', orders.row_remark,
          'totalIncomingQuantity', coalesce(prod_details.total_incoming_quantity, 0),
          'totalQualifiedQuantity', orders.total_qualified_quantity,
          'totalDefectQuantity', orders.total_defect_quantity,
          'precisionCuttingQuantity', coalesce(pct_details.precision_cutting_quantity, 0),
          'precisionCuttingDetails', coalesce(pct_details.rows, '[]'::jsonb),
          'extrusionQuantity', coalesce(ext_details.extrusion_quantity, 0),
          'extrusionDetails', coalesce(ext_details.rows, '[]'::jsonb),
          'transferQuantity', orders.transfer_quantity,
          'warehouseTransferQuantity', coalesce(mt_details.warehouse_transfer_quantity, 0),
          'transferRecordCount', orders.transfer_record_count,
          'transferWorkshops', coalesce(mt_details.transfer_workshops, '[]'::jsonb),
          'latestTransferWorkshop', mt_details.latest_transfer_workshop,
          'latestTransferAt', mt_details.latest_transfer_at,
          'latestTransferOperatorNames', coalesce(mt_details.latest_transfer_operator_names, '[]'::jsonb),
          'transferDetails', coalesce(mt_details.rows, '[]'::jsonb),
          'finishedQuantity', orders.transfer_quantity,
          'completionRate', orders.completion_rate,
          'yieldRate', orders.yield_rate,
          'productionStatus', orders.production_status,
          'productionRows', coalesce(prod_details.rows, '[]'::jsonb),
          'reworkRepairRows', coalesce(rwr_details.rows, '[]'::jsonb)
        ) as value
      from paged_orders as orders
      left join production_details as prod_details
        on prod_details.project_no = orders.project_no
      left join material_transfer_details as mt_details
        on mt_details.project_no = orders.project_no
      left join precision_cutting_details as pct_details
        on pct_details.project_no = orders.project_no
      left join rework_repair_details as rwr_details
        on rwr_details.project_no = orders.project_no
      left join extrusion_details as ext_details
        on ext_details.project_no = orders.project_no
    )
    select jsonb_build_object(
      'items',
      coalesce(
        (
          select jsonb_agg(items.value order by items.created_at desc, items.project_no asc)
          from items
        ),
        '[]'::jsonb
      ),
      'total',
      (select total_order_count from kpi_summary),
      'productionItemCount',
      coalesce((select sum(production_item_count)::integer from paged_orders), 0),
      'materialTransferCount',
      coalesce((select sum(transfer_record_count)::integer from paged_orders), 0),
      'packagingRows',
      (select rows from packaging_rows_cte),
      'kpis',
      (
        select jsonb_build_object(
          'totalOrderCount', kpi_summary.total_order_count,
          'normalOrderCount', kpi_summary.normal_order_count,
          'warningOrderCount', kpi_summary.warning_order_count,
          'overdueOrderCount', kpi_summary.overdue_order_count,
          'avgCompletionRate', kpi_summary.avg_completion_rate,
          'avgYieldRate', kpi_summary.avg_yield_rate,
          'productionItemCount', kpi_summary.production_item_count,
          'materialTransferCount', kpi_summary.material_transfer_count
        )
        from kpi_summary
      )
    )
    $q$,
    v_sales_where,
    v_prod_status_where
  );

  execute v_sql
  into v_result
  using
    v_page,
    v_page_size,
    v_status,
    v_production_status,
    v_project_no,
    v_material_code,
    v_model_keywords,
    v_order_date,
    v_customer;

  return v_result;
end;
$function$;

revoke all on function public.get_order_status_dashboard_v2(integer, integer, text, text, text, text, text[], text, text) from public, anon;
grant execute on function public.get_order_status_dashboard_v2(integer, integer, text, text, text, text, text[], text, text) to authenticated, service_role;

-- 2. Attendance details page: avoid double scan when empty + lateral LIMIT 1 anti-fanout + ILIKE wildcard escape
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
  v_name text := nullif(
    replace(replace(replace(btrim(coalesce(p_name, '')), '\', '\\'), '%', '\%'), '_', '\_'),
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
        or (select public.current_user_has_permission('page:attendance-detail'))
        or (select public.current_user_has_permission('page:attendance-summary'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  select count(*)::bigint
  into v_total
  from public.attendance_details as ad
  where (v_name is null or ad.name ilike '%' || v_name || '%' escape '\')
    and (p_start_date is null or ad.date >= p_start_date)
    and (p_end_date is null or ad.date <= p_end_date);

  if v_total = 0 then
    return;
  end if;

  return query
  with paged as (
    select
      ad.id,
      ad.name,
      ad.date,
      ad."time",
      ad.created_at,
      ad.updated_at
    from public.attendance_details as ad
    where (v_name is null or ad.name ilike '%' || v_name || '%' escape '\')
      and (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= p_end_date)
    order by ad.name asc, ad.date asc, ad."time" asc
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
    v_total as total_count
  from paged as p
  left join public.employees as e
    on e.name::text = p.name::text
  left join lateral (
    select po_inner.shift
    from public.production_orders as po_inner
    where po_inner.employee_id = e.id
      and po_inner.order_date = p.date
    order by po_inner.created_at desc
    limit 1
  ) as po on true
  order by p.name asc, p.date asc, p."time" asc;
end;
$function$;

revoke all on function public.get_attendance_details_page(text, date, date, integer, integer) from public, anon;
grant execute on function public.get_attendance_details_page(text, date, date, integer, integer) to authenticated, service_role;

-- 3. Attendance shift stats: pre-aggregate distinct (name, date) before joining employees/orders with LIMIT 1 anti-fanout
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
  v_name text := nullif(
    replace(replace(replace(btrim(coalesce(p_name, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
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
  with distinct_days as (
    select distinct
      ad.name,
      ad.date
    from public.attendance_details as ad
    where (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= p_end_date)
      and (v_name is null or ad.name ilike '%' || v_name || '%' escape '\')
  ),
  day_shifts as (
    select
      dd.name,
      dd.date,
      coalesce(po.shift, '白班') as shift
    from distinct_days as dd
    left join public.employees as e
      on e.name::text = dd.name::text
    left join lateral (
      select po_inner.shift
      from public.production_orders as po_inner
      where po_inner.employee_id = e.id
        and po_inner.order_date = dd.date
      order by po_inner.created_at desc
      limit 1
    ) as po on true
  )
  select
    ds.name,
    count(*)::bigint as total_days,
    count(*) filter (where ds.shift = '白班')::bigint as day_shift_days,
    count(*) filter (where ds.shift = '夜班')::bigint as night_shift_days
  from day_shifts as ds
  group by ds.name
  order by ds.name asc;
end;
$function$;

revoke all on function public.get_attendance_shift_stats(date, date, text) from public, anon;
grant execute on function public.get_attendance_shift_stats(date, date, text) to authenticated, service_role;

-- 4. Attendance late/early stats:
--    - Single pass over [p_start_date, p_end_date + 1] grouped by (name, date)
--    - Night shift clock-in uses evening_first_punch (time >= 12:00)
--    - Night shift clock-out uses continuous timeline [D 12:00, D+1 12:00)
--    - Skip non-positive work_hours (<= 0) for early-leave evaluation
--    - Single final aggregation pass per employee name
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
  v_name text := nullif(
    replace(replace(replace(btrim(coalesce(p_name, '')), '\', '\\'), '%', '\%'), '_', '\_'),
    ''
  );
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
  with day_punches as (
    select
      ad.name,
      ad.date,
      min(ad."time"::time) as first_punch,
      max(ad."time"::time) as last_punch,
      min(ad."time"::time) filter (where ad."time"::time >= '12:00:00'::time) as evening_first_punch,
      max(ad."time"::time) filter (where ad."time"::time >= '12:00:00'::time) as evening_last_punch,
      min(ad."time"::time) filter (where ad."time"::time < '12:00:00'::time) as morning_first_punch
    from public.attendance_details as ad
    where (p_start_date is null or ad.date >= p_start_date)
      and (p_end_date is null or ad.date <= (p_end_date + 1))
      and (v_name is null or ad.name ilike '%' || v_name || '%' escape '\')
    group by ad.name, ad.date
  ),
  base as (
    select
      dp.name,
      dp.date,
      coalesce(po.shift, '白班') as shift,
      po.work_hours::numeric as work_hours,
      dp.first_punch,
      dp.last_punch,
      dp.evening_first_punch,
      (
        dp.evening_first_punch is not null
        and (
          (dp.evening_last_punch is not null and dp.evening_last_punch > dp.evening_first_punch)
          or next_dp.morning_first_punch is not null
        )
      ) as has_night_checkout,
      greatest(
        dp.date::timestamp + dp.evening_last_punch,
        next_dp.date::timestamp + next_dp.morning_first_punch
      ) as night_checkout_ts
    from day_punches as dp
    left join day_punches as next_dp
      on next_dp.name = dp.name
      and next_dp.date = (dp.date + 1)
    left join public.employees as e
      on e.name::text = dp.name::text
    left join lateral (
      select po_inner.shift, po_inner.work_hours
      from public.production_orders as po_inner
      where po_inner.employee_id = e.id
        and po_inner.order_date = dp.date
      order by po_inner.created_at desc
      limit 1
    ) as po on true
    where (p_start_date is null or dp.date >= p_start_date)
      and (p_end_date is null or dp.date <= p_end_date)
  ),
  evaluated as (
    select
      b.name,
      b.date,
      (
        (b.shift = '白班' and b.first_punch > '07:05:00'::time)
        or (b.shift = '夜班' and coalesce(b.evening_first_punch > '19:05:00'::time, false))
      ) as is_late,
      (
        b.work_hours is not null
        and b.work_hours > 0
        and (
          (
            b.shift = '白班'
            and b.last_punch < '07:00:00'::time
              + (b.work_hours * interval '1 hour')
              - interval '5 minutes'
          )
          or (
            b.shift = '夜班'
            and b.has_night_checkout
            and b.night_checkout_ts < (
              b.date::timestamp
              + interval '19 hours'
              + (b.work_hours * interval '1 hour')
              - interval '5 minutes'
            )
          )
        )
      ) as is_early_leave
    from base as b
  )
  select
    ev.name,
    count(*) filter (where ev.is_late)::bigint as late_count,
    coalesce(array_agg(ev.date::text order by ev.date) filter (where ev.is_late), '{}'::text[]) as late_dates,
    count(*) filter (where ev.is_early_leave)::bigint as early_leave_count,
    coalesce(array_agg(ev.date::text order by ev.date) filter (where ev.is_early_leave), '{}'::text[]) as early_leave_dates
  from evaluated as ev
  group by ev.name
  order by ev.name asc;
end;
$function$;

revoke all on function public.get_attendance_late_early_stats(date, date, text) from public, anon;
grant execute on function public.get_attendance_late_early_stats(date, date, text) to authenticated, service_role;
