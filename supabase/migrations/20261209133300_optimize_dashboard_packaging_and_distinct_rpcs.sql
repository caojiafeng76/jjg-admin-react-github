-- Phase 3 Migration D: Optimize get_order_status_dashboard_v2 & get_packaging_work_order_batches,
-- and add lightweight SQL distinct / monthly summary RPCs to eliminate browser while-true loops.

-- 1. Optimize get_order_status_dashboard_v2:
--    - Push sales_orders filters before aggregating material_transfers / precision_cutting_transfers / production_order_items
--    - Scope extrusion_summary to paged_orders
--    - Eliminate 2 correlated material_transfers subqueries by deriving them in material_transfer_details
--    - Fold packagingRows into the single RPC response (preserving backward compatibility)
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
language sql
stable
set search_path = ''
as $function$
with normalized_params as (
  select
    greatest(coalesce(p_page, 1), 1) as page,
    least(greatest(coalesce(p_page_size, 20), 1), 200) as page_size,
    nullif(btrim(p_status), '') as status,
    nullif(btrim(p_production_status), '') as production_status,
    nullif(btrim(p_project_no), '') as project_no,
    nullif(btrim(p_material_code), '') as material_code,
    nullif(btrim(p_order_date), '') as order_date,
    nullif(btrim(p_customer), '') as customer,
    coalesce(
      array(
        select nullif(btrim(keyword), '')
        from unnest(coalesce(p_model_keywords, array[]::text[])) as keyword
        where nullif(btrim(keyword), '') is not null
      ),
      array[]::text[]
    ) as model_keywords
),
base_sales_orders as (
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
  cross join normalized_params as params
  where (params.status is null or so.status = params.status)
    and (params.project_no is null or so.project_no ilike '%' || params.project_no || '%')
    and (params.customer is null or so.customer ilike '%' || params.customer || '%')
    and (params.material_code is null or so.material_code ilike '%' || params.material_code || '%')
    and (params.order_date is null or so.product_delivery_date::text ilike '%' || params.order_date || '%')
    and (
      cardinality(params.model_keywords) = 0
      or exists (
        select 1
        from unnest(params.model_keywords) as keyword
        where so.product_model ilike '%' || keyword || '%'
          or so.customer_model ilike '%' || keyword || '%'
      )
    )
),
base_project_nos as (
  select distinct bso.project_no
  from base_sales_orders as bso
  where nullif(btrim(bso.project_no), '') is not null
),
material_transfer_summary as (
  select
    mt.project_no,
    coalesce(sum(mt.transfer_quantity), 0::bigint)::numeric as transfer_quantity,
    coalesce(
      sum(mt.transfer_quantity) filter (
        where nullif(btrim(mt.target_workshop), '') = any(array['仓库'::text, '凉亭仓库'::text])
      ),
      0::bigint
    )::numeric as warehouse_transfer_quantity,
    count(*)::integer as transfer_record_count,
    (array_agg(nullif(btrim(mt.target_workshop), '') order by mt.created_at desc))[1] as latest_transfer_workshop,
    (array_agg(mt.created_at order by mt.created_at desc))[1] as latest_transfer_at
  from public.material_transfers as mt
  join base_project_nos as p
    on p.project_no = mt.project_no
  group by mt.project_no
),
precision_cutting_summary as (
  select
    pct.project_no,
    coalesce(sum(pct.transfer_quantity), 0::bigint)::numeric as precision_cutting_quantity
  from public.precision_cutting_transfers as pct
  join base_project_nos as p
    on p.project_no = pct.project_no
  group by pct.project_no
),
production_summary as (
  select
    poi.project_no,
    count(*)::integer as production_item_count,
    coalesce(sum(poi.incoming_qualified_quantity), 0::bigint)::numeric as total_incoming_quantity,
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
    coalesce(mt.warehouse_transfer_quantity, 0::numeric) as warehouse_transfer_quantity,
    coalesce(mt.transfer_record_count, 0) as transfer_record_count,
    mt.latest_transfer_workshop,
    mt.latest_transfer_at,
    coalesce(pct.precision_cutting_quantity, 0::numeric) as precision_cutting_quantity,
    coalesce(ps.production_item_count, 0) as production_item_count,
    coalesce(ps.total_incoming_quantity, 0::numeric) as total_incoming_quantity,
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
  left join precision_cutting_summary as pct
    on pct.project_no = so.project_no
  left join production_summary as ps
    on ps.project_no = so.project_no
),
summaries_with_status as (
  select
    os.*,
    case
      when nullif(btrim(coalesce(os.status, ''::text)), ''::text) = '已结案'::text
        or coalesce(os.completion_rate, 0::numeric) >= 100::numeric then '正常'::text
      when os.product_delivery_date is not null
        and os.product_delivery_date < current_date then '延期'::text
      when os.product_delivery_date is not null
        and (os.product_delivery_date - current_date) <= 7
        and coalesce(os.completion_rate, 0::numeric) < 100::numeric then '预警'::text
      when os.completion_rate is not null
        and os.completion_rate > 0::numeric
        and os.completion_rate < 50::numeric then '预警'::text
      else '正常'::text
    end as production_status
  from order_summaries as os
),
filtered_orders as (
  select s.*
  from summaries_with_status as s
  cross join normalized_params as params
  where (params.production_status is null or s.production_status = params.production_status)
),
total_count as (
  select count(*)::integer as value
  from filtered_orders
),
kpi_summary as (
  select
    count(*) filter (where production_status = '正常')::integer as normal_order_count,
    count(*) filter (where production_status = '预警')::integer as warning_order_count,
    count(*) filter (where production_status = '延期')::integer as overdue_order_count,
    round(coalesce(avg(completion_rate), 0)::numeric, 1) as avg_completion_rate,
    round(coalesce(avg(yield_rate), 0)::numeric, 1) as avg_yield_rate,
    coalesce(sum(production_item_count), 0)::integer as production_item_count,
    coalesce(sum(transfer_record_count), 0)::integer as material_transfer_count
  from filtered_orders
),
paged_orders as (
  select fo.*
  from filtered_orders as fo
  cross join normalized_params as params
  order by fo.created_at desc, fo.project_no asc
  limit (select page_size from normalized_params)
  offset ((select page from normalized_params) - 1) * (select page_size from normalized_params)
),
extrusion_summary as (
  select
    epi.project_no,
    coalesce(sum(epi.theoretical_output_count), 0)::numeric as extrusion_quantity
  from public.extrusion_production_items as epi
  join public.extrusion_productions as ep
    on ep.id = epi.extrusion_production_id
  join (
    select distinct po.project_no
    from paged_orders as po
    where nullif(btrim(po.project_no), '') is not null
  ) as orders
    on orders.project_no = epi.project_no
  where ep.is_audited = true
  group by epi.project_no
),
extrusion_details as (
  select
    epi.project_no,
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
  join paged_orders as orders
    on orders.project_no = epi.project_no
  group by epi.project_no
),
production_details as (
  select
    poi.project_no,
    count(*)::integer as detail_count,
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
  join paged_orders as orders
    on orders.project_no = poi.project_no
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
  join paged_orders as orders
    on orders.project_no = mt.project_no
  group by mt.project_no
),
precision_cutting_details as (
  select
    pct.project_no,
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
  join paged_orders as orders
    on orders.project_no = pct.project_no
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
  join paged_orders as orders
    on orders.project_no = qrr.project_no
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
  left join public.packaging_employees as pe
    on pe.id = pwo.employee_id
  where pwo.project_no in (
    select distinct po.project_no
    from paged_orders as po
    where nullif(btrim(po.project_no), '') is not null
  )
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
      'totalIncomingQuantity', orders.total_incoming_quantity,
      'totalQualifiedQuantity', orders.total_qualified_quantity,
      'totalDefectQuantity', orders.total_defect_quantity,
      'precisionCuttingQuantity', orders.precision_cutting_quantity,
      'precisionCuttingDetails', coalesce(pct_details.rows, '[]'::jsonb),
      'extrusionQuantity', coalesce(ext_summary.extrusion_quantity, 0),
      'extrusionDetails', coalesce(ext_details.rows, '[]'::jsonb),
      'transferQuantity', orders.transfer_quantity,
      'warehouseTransferQuantity', orders.warehouse_transfer_quantity,
      'transferRecordCount', orders.transfer_record_count,
      'transferWorkshops', coalesce(mt_details.transfer_workshops, '[]'::jsonb),
      'latestTransferWorkshop', orders.latest_transfer_workshop,
      'latestTransferAt', orders.latest_transfer_at,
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
  left join extrusion_summary as ext_summary
    on ext_summary.project_no = orders.project_no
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
  (select value from total_count),
  'productionItemCount',
  coalesce((select sum(production_item_count)::integer from paged_orders), 0),
  'materialTransferCount',
  coalesce((select sum(transfer_record_count)::integer from paged_orders), 0),
  'packagingRows',
  (select rows from packaging_rows_cte),
  'kpis',
  (
    select jsonb_build_object(
      'totalOrderCount', (select value from total_count),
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
);
$function$;

revoke all on function public.get_order_status_dashboard_v2(integer, integer, text, text, text, text, text[], text, text) from public, anon;
grant execute on function public.get_order_status_dashboard_v2(integer, integer, text, text, text, text, text[], text, text) to authenticated, service_role;

-- 2. Optimize get_packaging_work_order_batches: pre-filter candidate input_batch_id before full-table grouping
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
  select nullif(btrim(p_keyword), '') as kw
),
candidate_batches as (
  select distinct pwo.input_batch_id
  from public.packaging_work_orders as pwo
  cross join params
  left join public.packaging_employees as pe
    on pe.id = pwo.employee_id
  where (p_start_date is null or pwo.work_date >= p_start_date)
    and (p_end_date is null or pwo.work_date <= p_end_date)
    and (p_employee_id is null or pwo.employee_id = p_employee_id)
    and (
      params.kw is null
      or position(' ' in params.kw) > 0
      or pwo.product_model ilike '%' || params.kw || '%'
      or coalesce(pwo.project_no, '') ilike '%' || params.kw || '%'
      or coalesce(pwo.part_no, '') ilike '%' || params.kw || '%'
      or coalesce(pe.name, '') ilike '%' || params.kw || '%'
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
  cross join params
  where (
      params.kw is null
      or all_rows.product_model ilike '%' || params.kw || '%'
      or coalesce(all_rows.project_no, '') ilike '%' || params.kw || '%'
      or coalesce(all_rows.part_no, '') ilike '%' || params.kw || '%'
      or coalesce(array_to_string(all_rows.employee_names, ' '), '') ilike '%' || params.kw || '%'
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

-- 3. Tooling monthly summary RPC (replaces 6 paged browser queries)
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
      (
        coalesce(ti.current_stock, 0)::numeric
        - coalesce(si.later_in, 0)::numeric
        + coalesce(so.later_out, 0)::numeric
      ) as raw_closing
    from public.tooling_data as td
    left join public.tooling_inventory as ti
      on ti.tooling_data_id = td.id
    left join stock_in_agg as si
      on si.tooling_data_id = td.id
    left join stock_out_agg as so
      on so.tooling_data_id = td.id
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
    round((c.raw_closing - c.monthly_in + c.monthly_out)::numeric, 3) as opening_quantity,
    round(c.monthly_in::numeric, 3) as stock_in_quantity,
    round(c.monthly_out::numeric, 3) as stock_out_quantity,
    round(c.raw_closing::numeric, 3) as closing_quantity
  from calc as c
  order by c.updated_at desc, c.tool_code asc;
end;
$function$;

revoke all on function public.get_tooling_monthly_summary(text) from public, anon;
grant execute on function public.get_tooling_monthly_summary(text) to authenticated, service_role;

-- 4. Distinct filter option RPCs (replace full-table browser while-true loops)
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

  return jsonb_build_object(
    'projectNos',
    coalesce(
      (
        select jsonb_agg(sub.v order by sub.v)
        from (
          select distinct btrim(mt.project_no) as v
          from public.material_transfers as mt
          where mt.project_no is not null
            and btrim(mt.project_no) <> ''
        ) as sub
      ),
      '[]'::jsonb
    ),
    'productModels',
    coalesce(
      (
        select jsonb_agg(sub.v order by sub.v)
        from (
          select distinct btrim(mt.product_model) as v
          from public.material_transfers as mt
          where mt.product_model is not null
            and btrim(mt.product_model) <> ''
        ) as sub
      ),
      '[]'::jsonb
    ),
    'lengths',
    coalesce(
      (
        select jsonb_agg(sub.v order by sub.v)
        from (
          select distinct mt.length_mm as v
          from public.material_transfers as mt
          where mt.length_mm is not null
        ) as sub
      ),
      '[]'::jsonb
    )
  );
end;
$function$;

revoke all on function public.get_material_transfer_filter_options() from public, anon;
grant execute on function public.get_material_transfer_filter_options() to authenticated, service_role;

create or replace function public.get_production_daily_report_product_models()
returns text[]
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
        or (select public.current_user_has_permission('page:production-daily-report'))
        or (select public.current_user_has_permission('page:production-order'))
      )
    )
  ) then
    raise insufficient_privilege using message = 'Permission denied';
  end if;

  return coalesce(
    array(
      select distinct btrim(poi.product_model)
      from public.production_order_items as poi
      where poi.product_model is not null
        and btrim(poi.product_model) <> ''
      order by 1
    ),
    '{}'::text[]
  );
end;
$function$;

revoke all on function public.get_production_daily_report_product_models() from public, anon;
grant execute on function public.get_production_daily_report_product_models() to authenticated, service_role;

create or replace function public.get_process_standard_models()
returns text[]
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

  return coalesce(
    array(
      select distinct ps.model
      from public.process_standards as ps
      where ps.model is not null
      order by ps.model
    ),
    '{}'::text[]
  );
end;
$function$;

revoke all on function public.get_process_standard_models() from public, anon;
grant execute on function public.get_process_standard_models() to authenticated, service_role;
