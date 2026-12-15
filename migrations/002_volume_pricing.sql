-- =============================================================================
-- Migración 002: Precios por volumen en Product (Bon Fragance)
-- =============================================================================
-- Agrega precios escalonados por cantidad (2, 3, 4, 6, 12 y 30 unidades).
-- =============================================================================

ALTER TABLE `Product`
  ADD COLUMN `price_2` INT NULL AFTER `compare_at_price`,
  ADD COLUMN `price_3` INT NULL AFTER `price_2`,
  ADD COLUMN `price_4` INT NULL AFTER `price_3`,
  ADD COLUMN `price_6` INT NULL AFTER `price_4`,
  ADD COLUMN `price_12` INT NULL AFTER `price_6`,
  ADD COLUMN `price_30` INT NULL AFTER `price_12`;

-- Verificación de columnas agregadas
SHOW COLUMNS FROM `Product` LIKE 'price_%';
