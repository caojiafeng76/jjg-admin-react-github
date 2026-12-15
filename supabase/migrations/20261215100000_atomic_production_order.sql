-- Preserve existing rows. New and edited rows must account for every defect.
alter table public.production_order_items
  add constraint production_items_material_balance check (
    outsource_defect_quantity >= 0 and setup_defect_quantity >= 0
    and incoming_qualified_quantity::bigint >= qualified_quantity::bigint
      + defect_quantity_1 + defect_quantity_2 + outsource_defect_quantity + setup_defect_quantity
  ) not valid;

create function public.save_production_order(
  p_id uuid, p_version timestamptz, p_order jsonb, p_items jsonb, p_removed uuid[]
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  header public.production_orders;
  line public.production_order_items;
  target uuid;
  removed_count integer;
begin
  header := jsonb_populate_record(null::public.production_orders, p_order);
  if header.work_hours is null or header.work_hours < 0 or header.extra_qualified_hours < 0
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception '请检查工单工时及明细';
  end if;
  if p_id is null then
    insert into public.production_orders (employee_id, order_date, work_hours, extra_qualified_hours, shift, remark, is_audited)
    values (header.employee_id, header.order_date, header.work_hours, coalesce(header.extra_qualified_hours, 0),
            header.shift, header.remark, coalesce(header.is_audited, false))
    returning id into target;
  else
    update public.production_orders set
      employee_id = header.employee_id, order_date = header.order_date,
      work_hours = header.work_hours, extra_qualified_hours = coalesce(header.extra_qualified_hours, 0),
      shift = header.shift, remark = header.remark, is_audited = coalesce(header.is_audited, is_audited),
      updated_at = clock_timestamp()
    where id = p_id and updated_at = p_version
    returning id into target;
    if not found then raise exception '工单已变更或不可编辑，请刷新后重试'; end if;
  end if;

  if cardinality(p_removed) > 0 then
    delete from public.production_order_items where order_id = target and id = any(p_removed);
    get diagnostics removed_count = row_count;
    if removed_count <> cardinality(p_removed) then raise exception '删除的明细已发生变化'; end if;
  end if;
  for line in select * from jsonb_populate_recordset(null::public.production_order_items, p_items)
  loop
    if line.id is null then
      insert into public.production_order_items (
        order_id, project_no, product_model, length_mm, customer_model, data_category, operation, standard_seconds, theoretical_seconds, machine_equipment_id, incoming_qualified_quantity, qualified_quantity, defect_reason_1, defect_quantity_1, defect_reason_2, defect_quantity_2, outsource_defect_quantity, outsource_defect_reason, outsource_unit, setup_defect_quantity, setup_responsible, remark
      ) values (
        target, line.project_no, line.product_model, line.length_mm, line.customer_model, line.data_category, line.operation, line.standard_seconds, line.theoretical_seconds, line.machine_equipment_id, line.incoming_qualified_quantity, line.qualified_quantity, line.defect_reason_1, line.defect_quantity_1, line.defect_reason_2, line.defect_quantity_2, line.outsource_defect_quantity, line.outsource_defect_reason, line.outsource_unit, line.setup_defect_quantity, line.setup_responsible, line.remark
      );
    else
      update public.production_order_items set
        project_no = line.project_no,
        product_model = line.product_model,
        length_mm = line.length_mm,
        customer_model = line.customer_model,
        data_category = line.data_category,
        operation = line.operation,
        standard_seconds = line.standard_seconds,
        theoretical_seconds = line.theoretical_seconds,
        machine_equipment_id = line.machine_equipment_id,
        incoming_qualified_quantity = line.incoming_qualified_quantity,
        qualified_quantity = line.qualified_quantity,
        defect_reason_1 = line.defect_reason_1,
        defect_quantity_1 = line.defect_quantity_1,
        defect_reason_2 = line.defect_reason_2,
        defect_quantity_2 = line.defect_quantity_2,
        outsource_defect_quantity = line.outsource_defect_quantity,
        outsource_defect_reason = line.outsource_defect_reason,
        outsource_unit = line.outsource_unit,
        setup_defect_quantity = line.setup_defect_quantity,
        setup_responsible = line.setup_responsible,
        remark = line.remark
      where id = line.id and order_id = target;
      if not found then raise exception '工序明细已变更或不可编辑'; end if;
    end if;
  end loop;
  return target;
end;
$$;
revoke all on function public.save_production_order(uuid, timestamptz, jsonb, jsonb, uuid[]) from public, anon;
grant execute on function public.save_production_order(uuid, timestamptz, jsonb, jsonb, uuid[]) to authenticated;
