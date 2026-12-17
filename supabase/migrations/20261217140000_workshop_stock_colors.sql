-- 空颜色与具体颜色分别建档。旧资料、库存、流水保留空颜色，不按当前订单反推历史。
alter table public.workshop_misc_materials_data
  add column color_name text not null default '' check (color_name = btrim(color_name)),
  drop constraint workshop_misc_materials_data_unique,
  add constraint workshop_misc_materials_data_unique unique (model, customer_model, specification, category, color_name),
  add constraint workshop_misc_materials_data_id_color_key unique (id, color_name);

-- 资料改色时级联更新库存，拒绝库存导入把数量写回已改色的材料。
alter table public.workshop_misc_materials_inventory
  add column color_name text not null default '',
  drop constraint workshop_misc_materials_inventory_material_data_id_fkey,
  add constraint workshop_misc_materials_inventory_material_data_id_fkey
    foreign key (material_data_id, color_name) references public.workshop_misc_materials_data(id, color_name)
    on update cascade on delete cascade;

alter table public.workshop_misc_materials_stock_in
  add column color_name text not null default '',
  drop constraint workshop_misc_stock_in_conversion_complete,
  add constraint workshop_misc_stock_in_conversion_complete check (
    (source_order_id is null and source_project_no is null and converted_by is null)
    or (source_order_id is not null and nullif(btrim(source_project_no), '') is not null
        and converted_by is not null and (
          (category = '原材料' and raw_material_quantity > 0 and semi_finished_quantity = 0 and finished_quantity = 0)
          or (category = '半成品' and raw_material_quantity = 0 and semi_finished_quantity > 0 and finished_quantity = 0)
          or (category = '成品' and raw_material_quantity = 0 and semi_finished_quantity = 0 and finished_quantity > 0)
        ))
  );
alter table public.workshop_misc_materials_stock_out add column color_name text not null default '';
alter table public.workshop_misc_materials_inventory_adjustments add column color_name text not null default '';

create or replace function public.handle_workshop_misc_materials_data_inventory_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.workshop_misc_materials_inventory (
      material_data_id, model, customer_model, specification, category, color_name
    )
    values (new.id, new.model, new.customer_model, new.specification, new.category, new.color_name)
    on conflict (material_data_id) do nothing;
    return new;
  end if;

  update public.workshop_misc_materials_inventory
  set model = new.model,
      customer_model = new.customer_model,
      specification = new.specification,
      category = new.category
  where material_data_id = new.id
    and (model, customer_model, specification, category)
      is distinct from (new.model, new.customer_model, new.specification, new.category);

  return new;
end;
$$;

-- 每笔流水保存当时的库存颜色，后续改备注不能改快照。
create or replace function public.handle_workshop_misc_materials_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raw integer;
  v_semi integer;
  v_finished integer;
begin
  if tg_op = 'INSERT' then
    select model, customer_model, specification, category, color_name
      into new.model, new.customer_model, new.specification, new.category, new.color_name
    from public.workshop_misc_materials_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '材料库存不存在，无法入库';
    end if;

    update public.workshop_misc_materials_inventory
    set raw_material_quantity = raw_material_quantity + new.raw_material_quantity,
        semi_finished_quantity = semi_finished_quantity + new.semi_finished_quantity,
        finished_quantity = finished_quantity + new.finished_quantity
    where id = new.inventory_id;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if (new.id, new.inventory_id, new.model, new.customer_model, new.specification, new.category, new.color_name,
        new.raw_material_quantity, new.semi_finished_quantity, new.finished_quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.model, old.customer_model, old.specification, old.category, old.color_name,
        old.raw_material_quantity, old.semi_finished_quantity, old.finished_quantity, old.created_at) then
      raise exception '入库记录仅允许修改备注';
    end if;
    return new;
  end if;

  select raw_material_quantity, semi_finished_quantity, finished_quantity
    into v_raw, v_semi, v_finished
  from public.workshop_misc_materials_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '材料库存不存在，无法删除该入库记录';
  end if;

  if v_raw < old.raw_material_quantity then
    raise exception '当前原材料库存不足，无法删除该入库记录';
  end if;
  if v_semi < old.semi_finished_quantity then
    raise exception '当前半成品库存不足，无法删除该入库记录';
  end if;
  if v_finished < old.finished_quantity then
    raise exception '当前成品库存不足，无法删除该入库记录';
  end if;

  update public.workshop_misc_materials_inventory
  set raw_material_quantity = raw_material_quantity - old.raw_material_quantity,
      semi_finished_quantity = semi_finished_quantity - old.semi_finished_quantity,
      finished_quantity = finished_quantity - old.finished_quantity
  where id = old.inventory_id;

  return old;
end;
$$;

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
    select model, customer_model, specification, category, color_name,
           raw_material_quantity, semi_finished_quantity, finished_quantity
      into new.model, new.customer_model, new.specification, new.category, new.color_name,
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
    if (new.id, new.inventory_id, new.model, new.customer_model, new.specification, new.category, new.color_name,
        new.raw_material_quantity, new.semi_finished_quantity, new.finished_quantity, new.created_at)
       is distinct from
       (old.id, old.inventory_id, old.model, old.customer_model, old.specification, old.category, old.color_name,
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

create or replace function public.record_workshop_misc_materials_inventory_adjustment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- 出入库单在自己的触发器里改库存（深度 2），已有流水
  if pg_trigger_depth() > 1 then
    return null;
  end if;

  insert into public.workshop_misc_materials_inventory_adjustments (
    inventory_id, model, customer_model, specification, category, color_name,
    raw_material_before, raw_material_after,
    semi_finished_before, semi_finished_after,
    finished_before, finished_after,
    remarks, operator_name
  )
  values (
    new.id,
    new.model,
    new.customer_model,
    new.specification,
    new.category, new.color_name,
    old.raw_material_quantity,
    new.raw_material_quantity,
    old.semi_finished_quantity,
    new.semi_finished_quantity,
    old.finished_quantity,
    new.finished_quantity,
    new.remarks,
    coalesce(
      (select e.name from public.employees e where e.auth_user_id = auth.uid() limit 1),
      ''
    )
  );

  return null;
end;
$$;

-- 各类转入均扣减项目库存，调回项目仍只统计成品出库。
create or replace function private.workshop_order_stock_movements(p_order_ids uuid[])
returns table(order_id uuid, net_transfer bigint, converted bigint, surplus bigint)
language sql stable security definer set search_path = ''
as $$
  select so.id,
    coalesce((select sum(t.transfer_quantity) from public.precision_cutting_transfers t
              where t.project_no = so.project_no), 0)
    - coalesce((select sum(t.transfer_quantity) from public.material_transfers t
                where t.project_no = so.project_no), 0),
    coalesce((select sum(s.total_quantity) from public.workshop_misc_materials_stock_in s
              where s.source_order_id = so.id), 0),
    coalesce((select sum(s.finished_quantity) from public.workshop_misc_materials_stock_out s
              where s.target_order_id = so.id), 0)
  from public.sales_orders so
  where so.id = any(p_order_ids) and nullif(btrim(so.project_no), '') is not null
    and (select auth.uid()) is not null
    and ((select public.is_admin()) or (select public.current_user_has_permission('page:production-scheduling')));
$$;

create or replace function private.convert_workshop_order_stock(p_order_id uuid, p_expected jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_qty bigint;
  v_converted bigint;
  v_stage text := p_expected ->> 'stage';
  v_color text := btrim(p_expected ->> 'color');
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
  if v_stage is null or v_stage not in ('原材料', '半成品', '成品')
     or jsonb_typeof(p_expected -> 'color') is distinct from 'string' then
    raise exception '请核对库存类型和颜色后重试';
  end if;
  -- 单独比对订单原色，允许本次入库改色或清空，不回写订单。
  if (p_expected - 'stage' - 'color') is distinct from jsonb_build_object(
    'projectNo', v_order.project_no, 'model', v_order.product_model,
    'customerModel', v_order.customer_model, 'lengthMm', v_order.length_mm,
    'orderColor', v_order.color_name, 'quantity', v_qty, 'converted', v_converted
  ) then
    raise exception '订单资料或项目库存已变化，请刷新后重新确认';
  end if;

  v_model := btrim(v_order.product_model);
  v_customer_model := coalesce(btrim(v_order.customer_model), '');
  v_spec := trim_scale(v_order.length_mm)::text;
  insert into public.workshop_misc_materials_data(model, customer_model, specification, category, color_name)
  values (v_model, v_customer_model, v_spec, v_stage, v_color)
  on conflict (model, customer_model, specification, category, color_name) do nothing;

  select id into v_data_id from public.workshop_misc_materials_data
  where (model, customer_model, specification, category, color_name) = (v_model, v_customer_model, v_spec, v_stage, v_color)
  for share;
  if not found then
    raise exception '材料资料已变化，请重新确认';
  end if;

  -- 新资料由既有触发器建库存行，同时兼容历史资料缺少库存行的情况。
  insert into public.workshop_misc_materials_inventory(material_data_id, model, customer_model, specification, category, color_name)
  values (v_data_id, v_model, v_customer_model, v_spec, v_stage, v_color)
  on conflict (material_data_id) do nothing;
  select id into v_inventory_id from public.workshop_misc_materials_inventory
  where material_data_id = v_data_id
    and (model, customer_model, specification, category, color_name) = (v_model, v_customer_model, v_spec, v_stage, v_color)
  for update;
  if not found then
    raise exception '材料库存与资料不一致，请核对后重试';
  end if;

  insert into public.workshop_misc_materials_stock_in(
    inventory_id, raw_material_quantity, semi_finished_quantity, finished_quantity,
    source_order_id, source_project_no, converted_by, remarks
  ) values (
    v_inventory_id,
    case when v_stage = '原材料' then v_qty::integer else 0 end,
    case when v_stage = '半成品' then v_qty::integer else 0 end,
    case when v_stage = '成品' then v_qty::integer else 0 end,
    v_order.id, v_order.project_no, auth.uid(),
    '订单现状转为库存料 · 项目号 ' || v_order.project_no
  ) returning id into v_stock_id;
  return v_stock_id;
end;
$$;

-- 增加月报返回列，保留原鉴权、按库存 ID 汇总和各阶段的倒推规则。
drop function public.get_workshop_misc_materials_monthly_report(date, text);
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
  color_name text,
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
      i.color_name,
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
    i.color_name,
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
  order by i.model, i.customer_model, i.specification, i.category, i.color_name;
end;
$function$;

revoke all on function public.get_workshop_misc_materials_monthly_report(date, text) from public, anon;
grant execute on function public.get_workshop_misc_materials_monthly_report(date, text) to authenticated, service_role;
