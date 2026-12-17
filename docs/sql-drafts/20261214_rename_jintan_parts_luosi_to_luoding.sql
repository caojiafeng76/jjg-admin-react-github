-- 将金檀木业配件资料及关联历史流水中后缀为「螺丝」的名称统一改为「螺钉」
-- 目标库：jjg-admin-react (mlcptrkvkseyqxxlfcme)
-- 口径：
--   1. public.jintan_parts_data：part_name 后缀「螺丝」->「螺钉」（预期 10 行），
--      由触发器 jintan_parts_data_inventory_sync 自动同步 public.jintan_parts_inventory（10 行）及月度报表
--   2. public.jintan_parts_stock_in：事务内临时停用并恢复 jintan_parts_stock_in_apply，
--      仅更新「替换后缀后等于当前库存名称」的关联流水（预期 4 行；保留 4 条旧的钻尾/盘头钻尾入库快照）
--   3. public.jintan_parts_stock_out：事务内临时停用并恢复 jintan_parts_stock_out_apply，
--      仅更新「替换后缀后等于当前库存名称」的关联流水（预期 15 行）
--   4. public.jintan_inventory_adjustments：更新 category = 'parts' 且替换后缀后等于当前库存名称的调整快照（预期 7 行）
--   5. 不改动采购厂家（如「南浔螺丝店」）、规格、材质、颜色、备注及型材/素材表

BEGIN;

-- 1. 更新配件资料主表（触发器自动同步 jintan_parts_inventory，且不改数量、不产生调整流水）
UPDATE public.jintan_parts_data
SET part_name = regexp_replace(part_name, '螺丝$', '螺钉')
WHERE part_name LIKE '%螺丝';

-- 2. 同步关联的配件入库流水快照
ALTER TABLE public.jintan_parts_stock_in
  DISABLE TRIGGER jintan_parts_stock_in_apply;

UPDATE public.jintan_parts_stock_in AS s
SET part_name = i.part_name
FROM public.jintan_parts_inventory AS i
WHERE s.inventory_id = i.id
  AND s.part_name LIKE '%螺丝'
  AND regexp_replace(s.part_name, '螺丝$', '螺钉') = i.part_name;

ALTER TABLE public.jintan_parts_stock_in
  ENABLE TRIGGER jintan_parts_stock_in_apply;

-- 3. 同步关联的配件出库流水快照
ALTER TABLE public.jintan_parts_stock_out
  DISABLE TRIGGER jintan_parts_stock_out_apply;

UPDATE public.jintan_parts_stock_out AS s
SET part_name = i.part_name
FROM public.jintan_parts_inventory AS i
WHERE s.inventory_id = i.id
  AND s.part_name LIKE '%螺丝'
  AND regexp_replace(s.part_name, '螺丝$', '螺钉') = i.part_name;

ALTER TABLE public.jintan_parts_stock_out
  ENABLE TRIGGER jintan_parts_stock_out_apply;

-- 4. 同步关联的配件库存调整流水快照
UPDATE public.jintan_inventory_adjustments AS a
SET item_name = i.part_name
FROM public.jintan_parts_inventory AS i
WHERE a.category = 'parts'
  AND a.inventory_id = i.id
  AND a.item_name LIKE '%螺丝'
  AND regexp_replace(a.item_name, '螺丝$', '螺钉') = i.part_name;

COMMIT;
