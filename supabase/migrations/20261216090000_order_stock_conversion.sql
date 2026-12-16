-- 入库单本身就是项目扣减凭证。沿用原入库触发器增减成品，删除时无需另记反向流水。
alter table public.workshop_misc_materials_stock_in
  add column source_order_id uuid references public.sales_orders(id) on delete restrict,
  add column source_project_no text,
  add column converted_by uuid,
  add constraint workshop_misc_stock_in_conversion_complete check (
    (source_order_id is null and source_project_no is null and converted_by is null)
    or (source_order_id is not null and nullif(btrim(source_project_no), '') is not null
        and converted_by is not null and category = '成品' and finished_quantity > 0
        and raw_material_quantity = 0 and semi_finished_quantity = 0)
  );

create index workshop_misc_stock_in_source_order_idx
  on public.workshop_misc_materials_stock_in(source_order_id) where source_order_id is not null;
create index workshop_misc_stock_in_source_project_idx
  on public.workshop_misc_materials_stock_in(source_project_no) where source_project_no is not null;

-- 普通入库不能伪造转入来源，修改备注不能改变来源。已有触发器保护数量和材料快照。
create policy "Manual stock in cannot set conversion source"
  on public.workshop_misc_materials_stock_in as restrictive for insert to authenticated, anon
  with check (source_order_id is null);

create function private.protect_workshop_stock_source()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if (old.source_order_id, old.source_project_no, old.converted_by)
     is distinct from (new.source_order_id, new.source_project_no, new.converted_by) then
    raise exception '不能修改入库记录的来源项目';
  end if;
  return new;
end;
$$;
revoke all on function private.protect_workshop_stock_source() from public, anon, authenticated;
create trigger protect_workshop_stock_source
  before update of source_order_id, source_project_no, converted_by
  on public.workshop_misc_materials_stock_in
  for each row execute function private.protect_workshop_stock_source();

-- 转移明细有各自的 RLS。只向订单现状提供项目库存所需的净转入数和已转库存料数，
-- 避免仅有看板和入库权限时把未获授权的明细当成 0；不放开其他单据的读取权限。
create function private.workshop_order_stock_totals(p_order_ids uuid[])
returns table(order_id uuid, net_transfer bigint, converted bigint)
language sql stable security definer set search_path = ''
as $$
  select so.id,
    coalesce((select sum(t.transfer_quantity) from public.precision_cutting_transfers t
              where t.project_no = so.project_no), 0)
    - coalesce((select sum(t.transfer_quantity) from public.material_transfers t
                where t.project_no = so.project_no), 0),
    coalesce((select sum(s.finished_quantity) from public.workshop_misc_materials_stock_in s
              where s.source_project_no = so.project_no), 0)
  from public.sales_orders so
  where so.id = any(p_order_ids) and nullif(btrim(so.project_no), '') is not null
    and (select auth.uid()) is not null
    and ((select public.is_admin()) or (select public.current_user_has_permission('page:production-scheduling')));
$$;
revoke all on function private.workshop_order_stock_totals(uuid[]) from public, anon, authenticated;
grant execute on function private.workshop_order_stock_totals(uuid[]) to authenticated;

-- 复用分页、KPI 和岗位明细查询，在同一个快照内只聚合当前页的项目。
create function public.get_order_status_dashboard_with_stock(
  p_page integer default 1, p_page_size integer default 20,
  p_status text default null, p_production_status text default null,
  p_project_no text default null, p_material_code text default null,
  p_model_keywords text[] default null, p_order_date text default null,
  p_customer text default null
)
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_page jsonb;
  v_stock jsonb;
begin
  if auth.uid() is null or not (public.is_admin() or public.current_user_has_permission('page:production-scheduling')) then
    raise exception '没有订单现状查看权限' using errcode = '42501';
  end if;
  v_page := public.get_order_status_dashboard_v2(
    p_page, p_page_size, p_status, p_production_status, p_project_no,
    p_material_code, p_model_keywords, p_order_date, p_customer
  );
  select jsonb_object_agg(t.order_id, jsonb_build_object(
    'netTransfer', t.net_transfer, 'converted', t.converted
  )) into v_stock
  from private.workshop_order_stock_totals(array(
    select (item->>'id')::uuid from jsonb_array_elements(v_page->'items') as item
  )) t;
  return v_page || jsonb_build_object('stockByOrder', coalesce(v_stock, '{}'::jsonb));
end;
$$;
revoke all on function public.get_order_status_dashboard_with_stock(integer, integer, text, text, text, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.get_order_status_dashboard_with_stock(integer, integer, text, text, text, text, text[], text, text) to authenticated;

-- 与 orderStatusDashboard/jobMatching.ts 的 buildOperationMatchKey 保持一致。
create function private.workshop_operation_key(p_operation text)
returns text language sql immutable strict security invoker set search_path = ''
as $$
  with compact as (select regexp_replace(p_operation, '\s+', '', 'g') as op),
  cleaned as (select op, regexp_replace(op, '[（(][^（）()]*[）)]', '', 'g') as name from compact)
  select coalesce(nullif(regexp_replace(name, '[上下左右]+$', ''), ''), nullif(name, ''), op) from cleaned;
$$;
revoke all on function private.workshop_operation_key(text) from public, anon, authenticated;

-- 自切合格 - 工序报废。按工序合并后匹配标准；岗位名和末道标记的回退顺序不同。
-- 同级岗位名有歧义时向下匹配，末道标记有歧义时按非末道处理。
create function private.workshop_order_production_balance(p_order public.sales_orders)
returns bigint language sql stable security invoker set search_path = ''
as $$
  with production as materialized (
    select btrim(i.operation) as op, nullif(btrim(i.product_model), '') as model,
      coalesce(p_order.length_mm, i.length_mm) as len, private.workshop_operation_key(btrim(i.operation)) as op_key,
      sum(coalesce(i.qualified_quantity, 0)) as qualified,
      sum(coalesce(i.defect_quantity_1, 0) + coalesce(i.defect_quantity_2, 0)
        + coalesce(i.outsource_defect_quantity, 0) + coalesce(i.setup_defect_quantity, 0)) as defects
    from public.production_order_items i
    where i.project_no = p_order.project_no and i.data_category <> 'B'
    group by 1, 2, 3, 4
  ), standards as materialized (
    select btrim(operation) as op, private.workshop_operation_key(operation) as op_key,
      btrim(model) as model, record_type, coalesce(btrim(part_no), '') as part_no,
      greatest(length, 0) as len, btrim(job_name) as job, coalesce(is_last_process, false) as last_step
    from public.process_standards
    where nullif(btrim(job_name), '') is not null and nullif(btrim(operation), '') is not null
  )
  select coalesce(sum(
    case when matched.last_step and matched.job in ('切割', '自动切')
              and matched.job in (select job from standards where last_step)
      then p.qualified else 0 end - p.defects
  ), 0)::bigint
  from production p
  cross join lateral (
    select (array_agg(job order by job_rank) filter (where job is not null))[1] as job,
           (array_agg(last_step order by last_rank))[1] as last_step
    from (
      select job_rank, last_rank, case when min(s.job) = max(s.job) then min(s.job) end as job,
             bool_and(s.last_step) as last_step
      from standards s
      cross join lateral (values
        -- 岗位顺序、末道顺序（分别为原工序名、归一化工序名）、匹配条件
        (1, 2, 1, 2, s.record_type = 'A' and s.model = p.model
                     and s.part_no = coalesce(btrim(p_order.material_code), '') and s.len = greatest(p.len, 0)),
        (3, 4, 3, 5, s.record_type = 'B' and s.model = p.model),
        (5, 6, 4, 6, s.model = p.model),
        (7, 8, 7, 8, true)
      ) as scope(job_exact, job_normalized, last_exact, last_normalized, applies)
      cross join lateral (values
        (job_exact, last_exact, s.op = p.op),
        (job_normalized, last_normalized, true)
      ) as priority(job_rank, last_rank, matches)
      where applies and matches and s.op_key = p.op_key
      group by job_rank, last_rank
    ) ranked
  ) matched;
$$;
revoke all on function private.workshop_order_production_balance(public.sales_orders) from public, anon, authenticated;

-- 只有此窄入口可代建材料资料。不信任客户端传入的数量和材料字段，仅用于检查确认时的快照。
create function private.convert_workshop_order_stock(p_order_id uuid, p_expected jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_qty bigint;
  v_converted bigint;
  v_model text;
  v_customer_model text;
  v_spec text;
  v_data_id uuid;
  v_inventory_id uuid;
  v_stock_id uuid;
begin
  if auth.uid() is null or public.current_user_is_viewer() or not (
    public.is_admin() or (
      public.current_user_has_permission('page:production-scheduling')
      and public.current_user_has_permission('page:workshop-misc-materials-stock-in')
    )
  ) then
    raise exception '没有转为库存料的权限' using errcode = '42501';
  end if;

  -- 同一订单串行处理，等锁后再读取最新流水，防止双击、多人并发和请求重放。
  select * into v_order from public.sales_orders where id = p_order_id for update;
  if not found or nullif(btrim(v_order.project_no), '') is null
               or nullif(btrim(v_order.product_model), '') is null then
    raise exception '订单不存在或缺少项目号、型号，请刷新后重试';
  end if;
  if v_order.length_mm is null or v_order.length_mm <= 0 or v_order.length_mm >= 'Infinity'::numeric then
    raise exception '请先在订单管理中补全有效长度，再转为库存料';
  end if;
  select t.net_transfer + private.workshop_order_production_balance(v_order) - t.converted, t.converted
    into v_qty, v_converted
  from private.workshop_order_stock_totals(array[p_order_id]) t;

  if v_qty is null or v_qty <= 0 or v_qty > 2147483647 then
    raise exception '当前项目库存无法转入，请刷新后核对库存';
  end if;
  if p_expected is distinct from jsonb_build_object(
    'projectNo', v_order.project_no, 'model', v_order.product_model,
    'customerModel', v_order.customer_model, 'lengthMm', v_order.length_mm,
    'quantity', v_qty, 'converted', v_converted
  ) then
    raise exception '订单资料或项目库存已变化，请刷新后重新确认';
  end if;

  v_model := btrim(v_order.product_model);
  v_customer_model := coalesce(btrim(v_order.customer_model), '');
  v_spec := trim_scale(v_order.length_mm)::text;
  insert into public.workshop_misc_materials_data(model, customer_model, specification, category)
  values (v_model, v_customer_model, v_spec, '成品')
  on conflict (model, customer_model, specification, category) do nothing;

  select id into v_data_id from public.workshop_misc_materials_data
  where (model, customer_model, specification, category) = (v_model, v_customer_model, v_spec, '成品')
  for share;
  if not found then
    raise exception '材料资料已变化，请重新确认';
  end if;

  -- 新资料由既有触发器建库存行，同时兼容历史资料缺少库存行的情况。
  insert into public.workshop_misc_materials_inventory(material_data_id, model, customer_model, specification, category)
  values (v_data_id, v_model, v_customer_model, v_spec, '成品')
  on conflict (material_data_id) do nothing;
  select id into v_inventory_id from public.workshop_misc_materials_inventory
  where material_data_id = v_data_id
    and (model, customer_model, specification, category) = (v_model, v_customer_model, v_spec, '成品')
  for update;
  if not found then
    raise exception '材料库存与资料不一致，请核对后重试';
  end if;

  insert into public.workshop_misc_materials_stock_in(
    inventory_id, finished_quantity, source_order_id, source_project_no, converted_by, remarks
  ) values (
    v_inventory_id, v_qty::integer, v_order.id, v_order.project_no, auth.uid(),
    '订单现状转为库存料 · 项目号 ' || v_order.project_no
  ) returning id into v_stock_id;
  return v_stock_id;
end;
$$;
revoke all on function private.convert_workshop_order_stock(uuid, jsonb) from public, anon, authenticated;
grant execute on function private.convert_workshop_order_stock(uuid, jsonb) to authenticated;

create function public.convert_workshop_order_stock(p_order_id uuid, p_expected jsonb)
returns uuid language sql security invoker set search_path = ''
as $$
  select private.convert_workshop_order_stock(p_order_id, p_expected);
$$;
revoke all on function public.convert_workshop_order_stock(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.convert_workshop_order_stock(uuid, jsonb) to authenticated;
