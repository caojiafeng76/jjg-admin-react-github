-- 成品调至项目，以现有材料出库单为唯一凭证。原出库触发器负责库存快照、扣减和回补。
alter table public.workshop_misc_materials_stock_out
  add column target_order_id uuid references public.sales_orders(id) on delete restrict,
  add column target_project_no text,
  add column assigned_by uuid,
  add constraint workshop_misc_stock_out_assignment_complete check (
    (target_order_id is null and target_project_no is null and assigned_by is null)
    or (target_order_id is not null and nullif(btrim(target_project_no), '') is not null
        and assigned_by is not null and finished_quantity > 0
        and raw_material_quantity = 0 and semi_finished_quantity = 0)
  );

create index workshop_misc_stock_out_target_order_idx
  on public.workshop_misc_materials_stock_out(target_order_id) where target_order_id is not null;

create policy "Manual stock out cannot assign to an order"
  on public.workshop_misc_materials_stock_out as restrictive for insert to authenticated, anon
  with check (target_order_id is null);

create function private.can_assign_workshop_stock()
returns boolean language sql stable security invoker set search_path = ''
as $$
  select auth.uid() is not null and not public.current_user_is_viewer()
    and (public.is_admin() or (
      public.current_user_has_permission('page:workshop-misc-materials-inventory')
      and public.current_user_has_permission('page:workshop-misc-materials-stock-out')
      and public.current_user_has_permission('page:production-scheduling')
    ));
$$;
revoke all on function private.can_assign_workshop_stock() from public, anon, authenticated;
grant execute on function private.can_assign_workshop_stock() to authenticated;

-- 候选与保存共用匹配规则。规格按毫米数值比较，不从混合文本中截取数字。
create function private.workshop_stock_matches_order(
  p_inventory public.workshop_misc_materials_inventory, p_order public.sales_orders
)
returns boolean language sql immutable security invoker set search_path = ''
as $$
  select p_order.status = '生产中'
    and nullif(btrim(p_order.project_no), '') is not null
    and btrim(p_order.product_model) = btrim(p_inventory.model)
    and coalesce(btrim(p_order.customer_model), '') = btrim(p_inventory.customer_model)
    and p_order.length_mm > 0
    and case when btrim(p_inventory.specification) ~ '^[0-9]+([.][0-9]+)?$'
        then btrim(p_inventory.specification)::numeric = p_order.length_mm
        else false end;
$$;
revoke all on function private.workshop_stock_matches_order(public.workshop_misc_materials_inventory, public.sales_orders) from public, anon, authenticated;
grant execute on function private.workshop_stock_matches_order(public.workshop_misc_materials_inventory, public.sales_orders) to authenticated;

create function public.get_workshop_stock_targets(p_inventory_id uuid, p_inventory_updated_at timestamptz)
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_inventory public.workshop_misc_materials_inventory%rowtype;
begin
  if private.can_assign_workshop_stock() is not true then
    raise exception '没有调整到项目号的权限' using errcode = '42501';
  end if;
  select * into v_inventory from public.workshop_misc_materials_inventory where id = p_inventory_id;
  if not found or v_inventory.updated_at is distinct from p_inventory_updated_at
     or v_inventory.finished_quantity <= 0 then
    raise exception '成品库存已变化，请刷新库存后重新选择';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', so.id, 'projectNo', so.project_no, 'customer', so.customer,
      'deliveryDate', so.product_delivery_date
    ) order by so.product_delivery_date, so.project_no), '[]'::jsonb)
    from public.sales_orders so
    where so.status = '生产中' and private.workshop_stock_matches_order(v_inventory, so)
  );
end;
$$;
revoke all on function public.get_workshop_stock_targets(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.get_workshop_stock_targets(uuid, timestamptz) to authenticated;

-- 与反向的「转为库存料」按同样顺序锁定订单、库存。核对版本，避免重复提交或覆盖其他操作。
create function private.assign_workshop_stock_to_order(
  p_inventory_id uuid, p_inventory_updated_at timestamptz,
  p_order_id uuid, p_project_no text, p_quantity numeric
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_inventory public.workshop_misc_materials_inventory%rowtype;
  v_stock_id uuid;
begin
  if private.can_assign_workshop_stock() is not true then
    raise exception '没有调整到项目号的权限' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity > 2147483647 or p_quantity <> trunc(p_quantity) then
    raise exception '调整数量必须为正整数';
  end if;
  select * into v_order from public.sales_orders where id = p_order_id for update;
  if not found or v_order.project_no is distinct from p_project_no then
    raise exception '目标项目已变化，请重新选择';
  end if;
  select * into v_inventory from public.workshop_misc_materials_inventory where id = p_inventory_id for update;
  if not found or v_inventory.updated_at is distinct from p_inventory_updated_at then
    raise exception '成品库存已变化，请刷新库存后重新选择';
  end if;
  if private.workshop_stock_matches_order(v_inventory, v_order) is not true then
    raise exception '项目已结案或材料不匹配，请核对型号、客户型号与长度';
  end if;
  if v_inventory.finished_quantity < p_quantity then
    raise exception '当前成品库存不足，无法调整到项目号';
  end if;

  insert into public.workshop_misc_materials_stock_out(
    inventory_id, finished_quantity, target_order_id, target_project_no, assigned_by, remarks
  ) values (
    v_inventory.id, p_quantity::integer, v_order.id, v_order.project_no, auth.uid(),
    '成品调整到项目号 ' || v_order.project_no
  ) returning id into v_stock_id;
  return v_stock_id;
end;
$$;
revoke all on function private.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) from public, anon, authenticated;
grant execute on function private.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) to authenticated;

create function public.assign_workshop_stock_to_order(
  p_inventory_id uuid, p_inventory_updated_at timestamptz,
  p_order_id uuid, p_project_no text, p_quantity numeric
)
returns uuid language sql security invoker set search_path = ''
as $$
  select private.assign_workshop_stock_to_order(
    p_inventory_id, p_inventory_updated_at, p_order_id, p_project_no, p_quantity
  );
$$;
revoke all on function public.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) to authenticated;

-- 出入库按不可变订单 ID 归集，项目号留作当时的单据快照。看板只读本页合计，不授予流水权限。
create function private.workshop_order_stock_movements(p_order_ids uuid[])
returns table(order_id uuid, net_transfer bigint, converted bigint, surplus bigint)
language sql stable security definer set search_path = ''
as $$
  select so.id,
    coalesce((select sum(t.transfer_quantity) from public.precision_cutting_transfers t
              where t.project_no = so.project_no), 0)
    - coalesce((select sum(t.transfer_quantity) from public.material_transfers t
                where t.project_no = so.project_no), 0),
    coalesce((select sum(s.finished_quantity) from public.workshop_misc_materials_stock_in s
              where s.source_order_id = so.id), 0),
    coalesce((select sum(s.finished_quantity) from public.workshop_misc_materials_stock_out s
              where s.target_order_id = so.id), 0)
  from public.sales_orders so
  where so.id = any(p_order_ids) and nullif(btrim(so.project_no), '') is not null
    and (select auth.uid()) is not null
    and ((select public.is_admin()) or (select public.current_user_has_permission('page:production-scheduling')));
$$;
revoke all on function private.workshop_order_stock_movements(uuid[]) from public, anon, authenticated;
grant execute on function private.workshop_order_stock_movements(uuid[]) to authenticated;

-- 保留原转换函数的接口。转库存料、撤销调入用的净转入总量含结余材料，看板则分列返回。
create or replace function private.workshop_order_stock_totals(p_order_ids uuid[])
returns table(order_id uuid, net_transfer bigint, converted bigint)
language sql stable security invoker set search_path = ''
as $$
  select m.order_id, m.net_transfer + m.surplus, m.converted
  from private.workshop_order_stock_movements(p_order_ids) m;
$$;

create or replace function public.get_order_status_dashboard_with_stock(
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
    'netTransfer', t.net_transfer, 'converted', t.converted, 'surplus', t.surplus
  )) into v_stock
  from private.workshop_order_stock_movements(array(
    select (item->>'id')::uuid from jsonb_array_elements(v_page->'items') as item
  )) t;
  return v_page || jsonb_build_object('stockByOrder', coalesce(v_stock, '{}'::jsonb));
end;
$$;

-- 防止修改备注时改挂项目。删除时先锁定项目并重算可退量，再由已有出库触发器回补成品。
create function private.protect_workshop_stock_target()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.sales_orders%rowtype;
  v_balance bigint;
begin
  if tg_op = 'UPDATE' then
    if (old.target_order_id, old.target_project_no, old.assigned_by)
       is distinct from (new.target_order_id, new.target_project_no, new.assigned_by) then
      raise exception '不能修改出库记录的目标项目';
    end if;
    return new;
  end if;
  if old.target_order_id is null then
    return old;
  end if;
  if private.can_assign_workshop_stock() is not true then
    raise exception '没有撤销项目调整的权限' using errcode = '42501';
  end if;
  select * into v_order from public.sales_orders where id = old.target_order_id for update;
  select t.net_transfer + private.workshop_order_production_balance(v_order) - t.converted
    into v_balance from private.workshop_order_stock_totals(array[old.target_order_id]) t;
  if v_balance is null or v_balance < old.finished_quantity then
    raise exception '项目库存不足，无法撤销该笔成品调整';
  end if;
  return old;
end;
$$;
revoke all on function private.protect_workshop_stock_target() from public, anon, authenticated;
create trigger protect_workshop_stock_target
  before update of target_order_id, target_project_no, assigned_by or delete
  on public.workshop_misc_materials_stock_out
  for each row execute function private.protect_workshop_stock_target();
