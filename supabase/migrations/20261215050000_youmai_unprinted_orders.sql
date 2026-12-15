-- Only the automatic import creates a print receipt. Keep it off the exposed schemas.
create schema youmai_srm;
revoke all on schema youmai_srm from public, anon;
grant usage on schema youmai_srm to authenticated;

create table youmai_srm.imports (
  order_no text primary key,
  header_id text not null,
  imported_by uuid not null,
  imported_at timestamptz not null default now(),
  inserted_lines text[] not null check (cardinality(inserted_lines) > 0),
  claim_id uuid,
  claim_until timestamptz,
  printed_at timestamptz
);
create index youmai_srm_pending on youmai_srm.imports (order_no) where printed_at is null;
alter table youmai_srm.imports enable row level security;
revoke all on youmai_srm.imports from public, anon, authenticated;
grant select, insert, update on youmai_srm.imports to authenticated;
create policy manage_youmai_imports on youmai_srm.imports to authenticated
  using ((select public.current_user_has_permission('page:youmai-finished-goods-stock-out'))
    and (select public.current_user_has_permission('feature:youmai.manage')))
  with check ((select public.current_user_has_permission('page:youmai-finished-goods-stock-out'))
    and (select public.current_user_has_permission('feature:youmai.manage')));

-- One transaction per order. Never keep DB locks open while calling SRM.
create function public.sync_youmai_unprinted_order(
  p_action text, p_order_no text default null, p_header_id text default null,
  p_claim_id uuid default null, p_lines jsonb default null
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  receipt youmai_srm.imports%rowtype;
  existing public.youmai_finished_goods_stock_out%rowtype;
  line record;
  differences text[] := '{}';
  missing text[] := '{}';
  line_nos text[] := '{}';
  inserted text[];
  result jsonb;
  result_text text;
begin
  if auth.uid() is null or not coalesce(
    public.current_user_has_permission('page:youmai-finished-goods-stock-out')
    and public.current_user_has_permission('feature:youmai.manage'), false
  ) then
    raise insufficient_privilege using message = '无优迈成品出库操作权限';
  end if;

  if p_action = 'pending' then
    select coalesce(jsonb_agg(order_no order by order_no), '[]') into result
      from youmai_srm.imports where printed_at is null;
    return result;
  end if;
  if coalesce(length(btrim(p_order_no)), 0) not between 1 and 64
    or coalesce(length(btrim(p_header_id)), 0) not between 1 and 64
    or p_claim_id is null then
    raise invalid_parameter_value using message = '订单参数不完整';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('youmai-srm:' || p_order_no, 0));
  select * into receipt from youmai_srm.imports where order_no = p_order_no for update;

  if p_action in ('finish', 'release') then
    update youmai_srm.imports set claim_id = null, claim_until = null,
      printed_at = case when p_action = 'finish' then now() end
    where order_no = p_order_no and header_id = p_header_id
      and claim_id = p_claim_id and printed_at is null;
    return jsonb_build_object('updated', found);
  end if;

  if p_action is null or p_action not in ('claim', 'retry', 'verify')
    or jsonb_typeof(p_lines) is distinct from 'array'
    or jsonb_array_length(p_lines) not between 1 and 4000 then
    raise invalid_parameter_value using message = '采购订单明细无效';
  end if;
  if receipt.header_id is not null and receipt.header_id <> p_header_id then
    return jsonb_build_object('status', 'conflict', 'reason', '订单内部编号已变更，请核对');
  end if;
  if p_action = 'verify' and (receipt.claim_id is distinct from p_claim_id
    or receipt.claim_until <= clock_timestamp() or receipt.printed_at is not null) then
    return jsonb_build_object('status', 'busy');
  end if;
  if p_action = 'retry' and (receipt.order_no is null or receipt.printed_at is not null) then
    return jsonb_build_object('status', 'existing');
  end if;
  if p_action <> 'verify' and receipt.claim_until > clock_timestamp() then
    return jsonb_build_object('status', 'busy');
  end if;

  -- Check the complete order before inserting any rows, including already audited rows.
  perform 1 from public.youmai_finished_goods_stock_out
    where purchase_order_no = p_order_no order by id for update;
  for line in
    select * from jsonb_to_recordset(p_lines) as l(
      purchase_order_no text, purchase_order_line_no text, material_code text,
      stock_out_quantity numeric, delivery_date date, contract_no text)
  loop
    if line.purchase_order_no is distinct from p_order_no
      or coalesce(btrim(line.purchase_order_line_no), '') = ''
      or line.purchase_order_line_no = any(line_nos)
      or coalesce(btrim(line.material_code), '') = ''
      or line.delivery_date is null or coalesce(line.stock_out_quantity, 0) <= 0
      or line.stock_out_quantity <> round(line.stock_out_quantity, 3) then
      raise invalid_parameter_value using message = '采购订单明细缺失、重复或数量无效';
    end if;
    line_nos := array_append(line_nos, line.purchase_order_line_no);
    select * into existing from public.youmai_finished_goods_stock_out
      where purchase_order_no = p_order_no and purchase_order_line_no = line.purchase_order_line_no;
    if not found then
      missing := array_append(missing, line.purchase_order_line_no);
    elsif (existing.material_code, existing.stock_out_quantity, existing.delivery_date, existing.contract_no)
      is distinct from (line.material_code, line.stock_out_quantity, line.delivery_date, coalesce(line.contract_no, '')) then
      differences := array_append(differences, format('行 %s（本系统 → 优迈）%s',
        line.purchase_order_line_no, concat_ws('，',
          case when existing.material_code <> line.material_code then format('物料编码 %s → %s', existing.material_code, line.material_code) end,
          case when existing.stock_out_quantity <> line.stock_out_quantity then format('数量 %s → %s', existing.stock_out_quantity, line.stock_out_quantity) end,
          case when existing.delivery_date <> line.delivery_date then format('交货日期 %s → %s', existing.delivery_date, line.delivery_date) end,
          case when existing.contract_no <> coalesce(line.contract_no, '') then format('合同号 %s → %s', coalesce(nullif(existing.contract_no, ''), '空'), coalesce(nullif(line.contract_no, ''), '空')) end)));
    end if;
  end loop;
  select differences || coalesce(array_agg('本系统多出行 ' || purchase_order_line_no), '{}')
    into differences from public.youmai_finished_goods_stock_out
    where purchase_order_no = p_order_no and not (purchase_order_line_no = any(line_nos));
  if cardinality(differences) > 0 then
    return jsonb_build_object('status', 'conflict', 'reason', array_to_string(differences, '；'));
  end if;
  if cardinality(missing) > 0 then
    if p_action <> 'claim' then
      return jsonb_build_object('status', 'conflict', 'reason', '已导入订单缺少行 ' || array_to_string(missing, '、') || '，请核对');
    end if;
    if not coalesce(public.current_user_has_permission('page:youmai-product-data'), false) then
      raise insufficient_privilege using message = '无优迈货品资料查看权限';
    end if;
    select string_agg(format('行 %s 物料 %s', l.purchase_order_line_no, l.material_code), '、') into result_text
      from jsonb_to_recordset(p_lines) as l(purchase_order_line_no text, material_code text)
      left join public.youmai_product_data p on p.material_code = l.material_code
      where l.purchase_order_line_no = any(missing) and p.id is null;
    if result_text is not null then
      return jsonb_build_object('status', 'failed', 'reason', result_text || ' 未维护货品资料');
    end if;
    with added as (
      insert into public.youmai_finished_goods_stock_out (
        product_data_id, material_code, material_name, model, specification, specific_gravity,
        purchase_order_no, purchase_order_line_no, contract_no, delivery_date, stock_out_quantity, status, remarks
      )
      select p.id, p.material_code, p.material_name, p.model, p.specification, p.specific_gravity,
        p_order_no, l.purchase_order_line_no, coalesce(l.contract_no, ''), l.delivery_date,
        l.stock_out_quantity, '待审核', coalesce(l.remarks, '')
      from jsonb_to_recordset(p_lines) as l(purchase_order_line_no text, material_code text,
        contract_no text, delivery_date date, stock_out_quantity numeric, remarks text)
      join public.youmai_product_data p on p.material_code = l.material_code
      where l.purchase_order_line_no = any(missing)
      order by p.id, l.purchase_order_line_no
      returning purchase_order_line_no, material_name
    )
    select array_agg(purchase_order_line_no), jsonb_object_agg(purchase_order_line_no, material_name)
      into inserted, result from added;
    if cardinality(inserted) is distinct from cardinality(missing) then
      raise exception '货品资料已发生变更，请重试';
    end if;
    insert into youmai_srm.imports(order_no, header_id, imported_by, inserted_lines)
      values (p_order_no, p_header_id, auth.uid(), inserted)
      on conflict (order_no) do update set
        imported_by = auth.uid(), imported_at = now(), printed_at = null,
        inserted_lines = excluded.inserted_lines;
  elsif p_action = 'verify' then
    return jsonb_build_object('status', 'verified');
  elsif receipt.order_no is null or receipt.printed_at is not null then
    return jsonb_build_object('status', 'existing');
  end if;
  update youmai_srm.imports set claim_id = p_claim_id, claim_until = clock_timestamp() + interval '90 seconds'
    where order_no = p_order_no;
  return jsonb_build_object('status', 'claimed', 'added', coalesce(result, '{}'::jsonb));
end;
$$;

revoke all on function public.sync_youmai_unprinted_order(text,text,text,uuid,jsonb) from public, anon;
grant execute on function public.sync_youmai_unprinted_order(text,text,text,uuid,jsonb) to authenticated;
