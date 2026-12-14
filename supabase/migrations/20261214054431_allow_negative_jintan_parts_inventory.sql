-- 允许金檀木业配件库存变为负数（配件出库及删除配件入库回退不再因库存不足拦截）

alter table public.jintan_parts_inventory
  drop constraint if exists jintan_parts_inventory_quantity_non_negative;

create or replace function public.handle_jintan_parts_stock_out()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    select part_category, item_type, part_name, specification, color, material, supplier
      into new.part_category, new.item_type, new.part_name, new.specification, new.color, new.material, new.supplier
    from public.jintan_parts_inventory
    where id = new.inventory_id
    for update;

    if not found then
      raise exception '配件库存不存在，无法出库';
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

create or replace function public.handle_jintan_parts_stock_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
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

  perform 1
  from public.jintan_parts_inventory
  where id = old.inventory_id
  for update;

  if not found then
    raise exception '配件库存不存在，无法回退库存';
  end if;

  update public.jintan_parts_inventory
  set quantity = quantity - old.quantity
  where id = old.inventory_id;

  return old;
end;
$function$;
