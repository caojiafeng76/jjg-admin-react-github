-- Keep report creation and its compensating header delete compatible.
revoke update, delete on public."syney-store-report-items" from public, anon, authenticated;
revoke update on public."syney-store-reports" from public, anon, authenticated;
grant update ("Status") on public."syney-store-reports" to authenticated;

create function public.update_syney_report_item_spec(p_no text, p_id bigint, p_param_spec text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_item public."syney-store-report-items"%rowtype;
begin
  if auth.uid() is null or public.current_user_is_viewer()
    or not coalesce(public.current_user_has_permission('page:syney-store-report-list'), false) then
    raise exception '无权修改对账单' using errcode = '42501';
  end if;
  if nullif(btrim(p_param_spec), '') is null then
    raise exception '参数规格不能为空';
  end if;
  update public."syney-store-report-items" set "ParamSpec" = btrim(p_param_spec)
    where id = p_id and "No" = p_no returning * into v_item;
  if not found then raise exception '明细不存在或不属于当前对账单'; end if;
  if nullif(btrim(v_item."PartNo"), '') is null then raise exception '明细缺少件号'; end if;
  insert into public."syney-specs" ("PartNo","PartName","Spec","ParamSpec")
    values (v_item."PartNo",v_item."PartName",v_item."Spec",v_item."ParamSpec")
    on conflict ("PartNo") do nothing;
end;
$$;

create function public.delete_syney_report_items(p_no text, p_ids bigint[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_status text;
  v_count bigint;
  v_amount numeric;
  v_missing boolean;
begin
  if auth.uid() is null or public.current_user_is_viewer()
    or not coalesce(public.current_user_has_permission('page:syney-store-report-list'), false) then
    raise exception '无权删除对账单明细' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_ids),0) = 0 then raise exception '请选择明细'; end if;
  select "Status" into strict v_status from public."syney-store-reports" where "No" = p_no for update;
  if v_status not in ('unconfirmed','未校对') then
    raise exception '请先将对账单 % 标记为未校对', p_no;
  end if;
  delete from public."syney-store-report-items" where "No" = p_no and id = any(p_ids);
  get diagnostics v_count = row_count;
  if v_count <> cardinality(p_ids) then raise exception '明细已变更或不属于当前对账单，请刷新'; end if;

  select count(*), bool_or("TaxTotalPrice" is null or "TaxTotalPrice"::text in ('NaN','Infinity','-Infinity')),
         sum(round("TaxTotalPrice"::text::numeric, 2))
    into v_count, v_missing, v_amount
    from public."syney-store-report-items" where "No" = p_no;
  if v_count = 0 then raise exception '至少保留一条明细，如需清空请删除整单'; end if;
  if v_missing then raise exception '剩余明细存在异常金额，请先核对'; end if;
  update public."syney-store-reports" set "TotalAmount" = v_amount where "No" = p_no;
end;
$$;

-- Also protect direct deletes from older clients. Cascades are intentionally allowed.
create function public.guard_syney_report_delete() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old."Status" not in ('unconfirmed','未校对') then
    raise exception '请先将对账单 % 标记为未校对', old."No";
  end if;
  return old;
end;
$$;
create trigger guard_syney_report_delete before delete on public."syney-store-reports"
  for each row execute function public.guard_syney_report_delete();

create function public.delete_syney_reports(p_nos text[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  v_blocked text;
  v_count bigint;
begin
  if coalesce(cardinality(p_nos),0) = 0 then raise exception '请选择对账单'; end if;
  select count(*), string_agg(s."No", '、') filter (where s."Status" not in ('unconfirmed','未校对'))
    into v_count, v_blocked from (
      select "No","Status" from public."syney-store-reports"
        where "No" = any(p_nos) order by "No" for update
    ) s;
  if v_blocked is not null then raise exception '请先将以下对账单标记为未校对：%', v_blocked; end if;
  if v_count <> cardinality(p_nos) then raise exception '对账单已变更或无权操作，请刷新'; end if;
  delete from public."syney-store-reports" where "No" = any(p_nos);
  get diagnostics v_count = row_count;
  if v_count <> cardinality(p_nos) then raise exception '对账单删除失败，请刷新'; end if;
end;
$$;

revoke all on function public.guard_syney_report_delete() from public, anon, authenticated;
revoke all on function public.update_syney_report_item_spec(text,bigint,text),
  public.delete_syney_report_items(text,bigint[]), public.delete_syney_reports(text[]) from public, anon;
grant execute on function public.update_syney_report_item_spec(text,bigint,text),
  public.delete_syney_report_items(text,bigint[]), public.delete_syney_reports(text[]) to authenticated;
