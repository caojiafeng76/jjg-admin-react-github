-- 仅供获准的隔离测试库使用。需要已绑定的有效管理员，全部测试数据回滚。
begin;
do $$
declare
  pid uuid;
  inv public.jintan_parts_inventory%rowtype;
  sample jsonb;
  line jsonb;
  payload jsonb;
  actor uuid;
  oil jsonb;
begin
  if has_function_privilege('anon','public.jintan_bom_stock_out(text,jsonb)','execute') then
    raise exception '匿名访问未阻断';
  end if;
  select auth_user_id into strict actor from public.employees
    where role='admin' and is_active and auth_user_id is not null limit 1;
  insert into public.jintan_parts_data(part_name) values ('__清单验证__'||gen_random_uuid()) returning id into pid;
  select * into strict inv from public.jintan_parts_inventory where part_data_id=pid;
  sample:=jsonb_build_object('orderNo',pid||'-1','sheetName','test','sheetCategory','220U',
    'fastenerCategory','screw','partName','测试螺钉','quantity',2,'rowNumber',1);
  line:=jsonb_build_object('item',sample,'key',pid,'inventoryId',inv.id,'remember',true,
    'target',jsonb_build_array(inv.part_category,inv.item_type,inv.part_name,inv.specification,inv.color,inv.material));
  oil:=jsonb_build_object('item',sample||jsonb_build_object('partName','润滑油','remarks','外购','fastenerCategory','purchased','rowNumber',3,'quantity',1),
    'inventoryId',null,'target','[]'::jsonb,'key','oil','remember',false);
  payload:=jsonb_build_object('filename','test.xlsx','lines',jsonb_build_array(line,jsonb_set(line,'{item,rowNumber}','2'),oil));
  perform set_config('test.bom_payload',payload::text,true);
  perform set_config('test.bom_actor',actor::text,true);
end $$;
set local role authenticated;
do $$
declare
  payload jsonb:=current_setting('test.bom_payload')::jsonb;
  iid uuid:=(payload#>>'{lines,0,inventoryId}')::uuid;
  bid uuid;
  initial int;
  detail jsonb;
  preview jsonb;
begin
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  begin
    perform public.jintan_bom_stock_out('confirm',payload);
    raise exception '未绑定账号不应允许写入';
  exception when raise_exception then
    if sqlerrm <> '无配件出库权限' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub',current_setting('test.bom_actor'),true);
  select quantity into strict initial from public.jintan_parts_inventory where id=iid;
  begin
    perform public.jintan_bom_stock_out('confirm',jsonb_set(payload,'{lines,2,item,partName}','"毛巾"'));
    raise exception '错误放行了普通外购统计项';
  exception when raise_exception then
    if sqlerrm <> '清单来源字段不完整' then raise; end if;
  end;
  bid:=(public.jintan_bom_stock_out('confirm',payload)->>'id')::uuid;
  preview:=public.jintan_bom_stock_out('preview',jsonb_build_object(
    'orders',jsonb_build_array(payload#>>'{lines,0,item,orderNo}'),
    'keys',jsonb_build_array(payload#>>'{lines,0,key}')));
  if jsonb_array_length(preview->'orders')<>1 or preview->'rules'='{}'::jsonb then raise exception '预检未找到订单或规则'; end if;
  begin
    perform public.jintan_bom_stock_out('confirm',payload);
    raise exception '重复导入未阻止';
  exception when raise_exception then
    if sqlerrm <> '订单已出库，请重新预检' then raise; end if;
  end;
  if (select quantity from public.jintan_parts_inventory where id=iid)<>initial-4 or
    (select count(*) from public.jintan_parts_stock_out where bom_batch_id=bid)<>1 then raise exception '汇总扣减不一致'; end if;
  begin
    delete from public.jintan_parts_stock_out where bom_batch_id=bid;
    raise exception '单删未阻止';
  exception when raise_exception then
    if sqlerrm <> '清单出库必须整批撤销' then raise; end if;
  end;
  perform public.jintan_bom_stock_out('revoke',jsonb_build_object('id',bid,'reason','验证'));
  detail:=public.jintan_bom_stock_out('detail',jsonb_build_object('id',bid));
  if detail->>'reason' is distinct from '验证' or jsonb_array_length(detail->'lines')<>3 or (detail->>'total')::int<>4 or detail#>>'{lines,2,inventoryId}' is not null or
    (select quantity from public.jintan_parts_inventory where id=iid)<>initial then raise exception '撤销或来源保留异常'; end if;
  payload:=jsonb_set(jsonb_set(payload,'{lines,0,version}',to_jsonb(bid)),'{lines,1,version}',to_jsonb(bid));
  perform public.jintan_bom_stock_out('confirm',payload);
end $$;
rollback;
