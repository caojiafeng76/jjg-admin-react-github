-- 为曹佳峰（caojiafeng@ydly.cn）幂等补录 2026-11-01 ~ 2026-11-30 生产工单
-- 口径：
--   1. 全月白班、已审核（is_audited = true，触发器自动回填 audited_at / total_qualified_hours / efficiency）
--   2. 正常日（23 天）：出勤 9h、零工 9h、备注 NULL
--   3. 每周六（11-07/14/21/28，4 天）：出勤 0h、零工 0h、备注 '休息'
--   4. 病假（11-24/25/27，3 天）：出勤 0h、零工 0h、备注 '病假（请假）'（兼容月度考勤导出关键词）

BEGIN;

WITH target_employee AS (
  SELECT e.id AS employee_id
  FROM public.employees e
  JOIN auth.users u ON u.id = e.auth_user_id
  WHERE e.id = '8725a803-0e40-4f6a-927f-0f5e95751af0'::uuid
    AND e.name = '曹佳峰'
    AND LOWER(u.email) = 'caojiafeng@ydly.cn'
),
planned_rows AS (
  SELECT
    te.employee_id,
    d::date AS order_date,
    '白班'::text AS shift,
    CASE
      WHEN EXTRACT(ISODOW FROM d) = 6 THEN 0::numeric
      WHEN d::date IN ('2026-11-24'::date, '2026-11-25'::date, '2026-11-27'::date) THEN 0::numeric
      ELSE 9::numeric
    END AS work_hours,
    CASE
      WHEN EXTRACT(ISODOW FROM d) = 6 THEN 0::numeric
      WHEN d::date IN ('2026-11-24'::date, '2026-11-25'::date, '2026-11-27'::date) THEN 0::numeric
      ELSE 9::numeric
    END AS extra_qualified_hours,
    CASE
      WHEN EXTRACT(ISODOW FROM d) = 6 THEN '休息'::text
      WHEN d::date IN ('2026-11-24'::date, '2026-11-25'::date, '2026-11-27'::date) THEN '病假（请假）'::text
      ELSE NULL::text
    END AS remark,
    TRUE AS is_audited
  FROM target_employee te
  CROSS JOIN generate_series('2026-11-01'::date, '2026-11-30'::date, interval '1 day') AS d
)
INSERT INTO public.production_orders (
  employee_id,
  order_date,
  shift,
  work_hours,
  extra_qualified_hours,
  remark,
  is_audited
)
SELECT
  p.employee_id,
  p.order_date,
  p.shift,
  p.work_hours,
  p.extra_qualified_hours,
  p.remark,
  p.is_audited
FROM planned_rows p
WHERE NOT EXISTS (
  SELECT 1
  FROM public.production_orders po
  WHERE po.employee_id = p.employee_id
    AND po.order_date = p.order_date
)
RETURNING
  id,
  order_date,
  shift,
  work_hours,
  extra_qualified_hours,
  is_audited,
  audited_at,
  remark;

COMMIT;
