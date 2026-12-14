-- 空库存 ID 只表示明确允许的统计行，仍保留每行来源和订单防重依据。
alter table jintan_bom.sources alter column inventory_id drop not null;
alter table jintan_bom.sources add constraint jintan_bom_statistics_only check (
  inventory_id is not null or (
    coalesce(original->>'fastenerCategory','') = 'purchased'
    and coalesce(original->>'remarks','') = '外购'
    and coalesce(original->>'partName','') in ('D字型橡胶条','润滑油')
    and target = '[]'::jsonb
  )
);

create or replace function jintan_bom.process(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 uid uuid := auth.uid();
 actor_name text;
 bid uuid;
 result jsonb;
 lines jsonb := args->'lines';
 rec record;
 target jsonb;
 saved jintan_bom.mappings%rowtype;
begin
 if uid is null or not (public.is_admin() or public.current_user_has_permission('page:jintan-parts-stock-out')) then
   raise exception '无配件出库权限';
 end if;
 select name into strict actor_name from public.employees where auth_user_id=uid and is_active;
 if op='history' then
   select coalesce(jsonb_agg(to_jsonb(b) order by created_at desc,id),'[]') into result
   from (select * from jintan_bom.batches order by created_at desc,id limit 30 offset greatest(0,(args->>'offset')::int)) b;
   return result;
 elsif op='detail' then
   select to_jsonb(b)||jsonb_build_object('lines',(
     select jsonb_agg(s.original||jsonb_build_object('target',s.target,'inventoryId',s.inventory_id) order by sheet,row_no)
     from jintan_bom.sources s where s.batch_id=b.id
   )) into strict result from jintan_bom.batches b where b.id=(args->>'id')::uuid;
   return result;
 end if;
 if public.current_user_is_viewer() then raise exception '查看员仅可查看数据'; end if;
 if op='preview' then
   return jsonb_build_object('orders',coalesce((
     select jsonb_agg(jsonb_build_object('id',o.batch_id,'orderNo',o.order_no,'lines',(
       select jsonb_agg(s.original) from jintan_bom.sources s where s.batch_id=o.batch_id and s.order_no=o.order_no
     ))) from jintan_bom.orders o where active and order_no in (select jsonb_array_elements_text(args->'orders'))
   ),'[]'),'rules',coalesce((
     select jsonb_object_agg(source_key,jsonb_build_object('inventoryId',inventory_id,'target',m.target,'version',batch_id))
     from jintan_bom.mappings m where source_key in (select jsonb_array_elements_text(args->'keys'))
   ),'{}'));
 end if;
 if op='revoke' then
   bid := (args->>'id')::uuid;
   if coalesce(length(btrim(args->>'reason')),0) not between 1 and 500 then raise exception '请填写撤销原因'; end if;
   update jintan_bom.batches set revoked_at=now(),revoked_by=uid,revoker=actor_name,reason=btrim(args->>'reason')
     where id=bid and revoked_at is null returning to_jsonb(batches) into result;
   if not found then raise exception '批次不存在或已撤销'; end if;
   perform 1 from public.jintan_parts_inventory where id in
     (select inventory_id from public.jintan_parts_stock_out where bom_batch_id=bid) order by id for update;
   delete from public.jintan_parts_stock_out where bom_batch_id=bid;
   update jintan_bom.orders set active=false where batch_id=bid;
   return result;
 end if;
 if op is distinct from 'confirm' or coalesce(jsonb_array_length(lines),0)=0 then raise exception '无有效出库明细'; end if;
 if exists (
   select 1 from jsonb_array_elements(lines) x
   where coalesce(x->'item'->>'sheetCategory','') not in ('140U','220U','通用')
      or coalesce(x->'item'->>'fastenerCategory','') not in ('screw','nut','rivet','purchased')
      or (x->'item'->>'fastenerCategory'='purchased' and x->'item'->>'remarks' is distinct from '外购')
      or (x->>'inventoryId' is null) is distinct from
         (x->'item'->>'fastenerCategory'='purchased' and x->'item'->>'partName' in ('D字型橡胶条','润滑油'))
      or (x->>'inventoryId' is null and (x->'remember' is distinct from 'false'::jsonb or x->'target' is distinct from '[]'::jsonb))
      or (x->'item'->>'partName'='D字型橡胶条'
          and coalesce(x->'item'->>'specification','') !~* '^0*[1-9][0-9]*[[:space:]]*(mm|毫米)?$')
      or nullif(btrim(x->'item'->>'partName'),'') is null
      or nullif(x->>'key','') is null
      or jsonb_typeof(x->'remember') is distinct from 'boolean'
 ) then raise exception '清单来源字段不完整'; end if;
 if exists (
   select 1 from jsonb_array_elements(lines) x
   group by x->>'key' having count(distinct (x->>'inventoryId'))>1
 ) then raise exception '同一配件对应了不同库存'; end if;
 if not exists(select 1 from jsonb_array_elements(lines) x where x->>'inventoryId' is not null)
   then raise exception '仅含统计项，无需出库'; end if;
 insert into jintan_bom.batches(filename,actor,operator,total)
 select args->>'filename',uid,actor_name,sum((x->'item'->>'quantity')::int) from jsonb_array_elements(lines) x
 where x->>'inventoryId' is not null
 returning id into bid;
 insert into jintan_bom.orders(batch_id,order_no)
 select distinct bid,upper(btrim(x->'item'->>'orderNo')) from jsonb_array_elements(lines) x order by 2
 on conflict do nothing;
 if (select count(*) from jintan_bom.orders where batch_id=bid) <>
    (select count(distinct upper(btrim(x->'item'->>'orderNo'))) from jsonb_array_elements(lines) x) then
   raise exception '订单已出库，请重新预检';
 end if;
 -- Acquire rule locks before inventory locks, in a consistent order across imports.
 for rec in select distinct x->>'key' as k from jsonb_array_elements(lines) x where x->>'inventoryId' is not null order by k loop
   perform pg_advisory_xact_lock(hashtextextended(rec.k,0));
 end loop;
 for rec in select distinct x->>'key' as k,(x->>'inventoryId')::uuid as iid,x->'target' as expected,
   (x->>'version')::uuid as ver, (x->>'remember')::boolean as remember
   from jsonb_array_elements(lines) x where x->>'inventoryId' is not null order by iid,k
 loop
   select jsonb_build_array(part_category,item_type,part_name,specification,color,material)
     into target from public.jintan_parts_inventory where id=rec.iid for update;
   if not found or target is distinct from rec.expected then raise exception '库存资料已变化，请重新预检'; end if;
   select * into saved from jintan_bom.mappings where source_key=rec.k;
   if saved.batch_id is distinct from rec.ver then raise exception '共享对应关系已变化，请重新预检'; end if;
   if rec.remember then
     insert into jintan_bom.mappings(source_key,inventory_id,target,actor,batch_id)
     values(rec.k,rec.iid,target,uid,bid)
     on conflict(source_key) do update set inventory_id=excluded.inventory_id,target=excluded.target,
       actor=excluded.actor,batch_id=excluded.batch_id,updated_at=now();
   elsif saved.batch_id is not null and (saved.inventory_id<>rec.iid or saved.target<>target) then
     raise exception '更改共享对应关系需要确认';
   end if;
 end loop;
 insert into jintan_bom.sources
 select bid,upper(btrim(x->'item'->>'orderNo')),x->'item'->>'sheetName',(x->'item'->>'rowNumber')::int,
   x->'item',(x->>'inventoryId')::uuid,x->'target',(x->'item'->>'quantity')::int
 from jsonb_array_elements(lines) x;
 insert into public.jintan_parts_stock_out(bom_batch_id,inventory_id,quantity,remarks)
 select bid,s.inventory_id,sum(s.quantity)::int,'清单导入 · '||left(bid::text,8)||' · '||count(distinct order_no)||' 单'
 from jintan_bom.sources s where s.batch_id=bid and s.inventory_id is not null group by s.inventory_id order by s.inventory_id;
 select to_jsonb(b) into result from jintan_bom.batches b where id=bid;
 return result;
end $$;
