-- =============================================================================
-- Migración 001: Modelo de Producto v2 (Bon Fragance)
-- =============================================================================
-- NOTA: Ejecutar únicamente después de realizar un respaldo completo de MySQL.
-- No elimina ni renombra isActive, notes ni image (transición segura).
-- Sin variantes de tamaño (1 producto = 1 tamaño). Sin quality ni accords.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. INSPECCIÓN PREVIA Y CONTEOS ANTES DE MIGRAR
-- -----------------------------------------------------------------------------
SHOW CREATE TABLE `Product`;

SELECT
  COUNT(*) AS total_productos_antes,
  SUM(CASE WHEN `isActive` = 1 THEN 1 ELSE 0 END) AS activos_antes,
  SUM(CASE WHEN `image` IS NOT NULL AND TRIM(`image`) <> '' THEN 1 ELSE 0 END) AS con_imagen_antes,
  SUM(CASE WHEN `notes` IS NOT NULL AND JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) > 0 THEN 1 ELSE 0 END) AS con_notas_validas_antes
FROM `Product`;

-- -----------------------------------------------------------------------------
-- 2. NUEVAS COLUMNAS EN `Product`
--    (Si weather o popularity ya existen en tu BD actual, omite esas dos líneas)
-- -----------------------------------------------------------------------------
ALTER TABLE `Product`
  ADD COLUMN `slug` VARCHAR(255) NULL AFTER `id`,
  ADD COLUMN `description` TEXT NULL AFTER `name`,
  ADD COLUMN `compare_at_price` INT NULL AFTER `price`,
  ADD COLUMN `top_notes` JSON NULL AFTER `notes`,
  ADD COLUMN `heart_notes` JSON NULL AFTER `top_notes`,
  ADD COLUMN `base_notes` JSON NULL AFTER `heart_notes`,
  ADD COLUMN `weather` VARCHAR(100) NULL AFTER `intensity`,
  ADD COLUMN `popularity` VARCHAR(100) NULL AFTER `weather`,
  ADD COLUMN `is_visible` TINYINT(1) NOT NULL DEFAULT 1 AFTER `isActive`,
  ADD COLUMN `is_out_of_stock` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_visible`;

-- -----------------------------------------------------------------------------
-- 3. SEPARAR VISIBLE DE AGOTADO (manteniendo isActive sincronizado)
-- -----------------------------------------------------------------------------
UPDATE `Product`
SET
  `is_visible` = COALESCE(`isActive`, 1),
  `is_out_of_stock` = 0;

-- -----------------------------------------------------------------------------
-- 4. MIGRAR `notes` ACTUALES A `top_notes`, `heart_notes` Y `base_notes`
-- -----------------------------------------------------------------------------
UPDATE `Product`
SET
  `top_notes` = CASE
    WHEN JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) >= 1
      THEN JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`notes`, '$[0]')))
    ELSE JSON_ARRAY()
  END,
  `heart_notes` = CASE
    WHEN JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) >= 3
      THEN JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`notes`, '$[1]')))
    WHEN JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) = 1
      THEN JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`notes`, '$[0]')))
    ELSE JSON_ARRAY()
  END,
  `base_notes` = CASE
    WHEN JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) = 2
      THEN JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`notes`, '$[1]')))
    WHEN JSON_VALID(`notes`) AND JSON_LENGTH(`notes`) >= 3
      THEN JSON_ARRAY(JSON_UNQUOTE(JSON_EXTRACT(`notes`, '$[2]')))
    ELSE JSON_ARRAY()
  END;

-- -----------------------------------------------------------------------------
-- 5. GENERAR SLUGS ÚNICOS (marca-nombre-tamano) CON SUFIJO NUMÉRICO EN DUPLICADOS
-- -----------------------------------------------------------------------------
UPDATE `Product` p
JOIN (
  SELECT
    `id`,
    `base_slug`,
    ROW_NUMBER() OVER (PARTITION BY `base_slug` ORDER BY `id`) AS `rn`
  FROM (
    SELECT
      `id`,
      TRIM(BOTH '-' FROM
        REPLACE(REPLACE(REPLACE(
          REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
            REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
              REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(
                LOWER(CONCAT_WS('-', NULLIF(TRIM(`brand`), ''), NULLIF(TRIM(`name`), ''), NULLIF(TRIM(`size`), ''))),
              'á', 'a'), 'à', 'a'), 'ä', 'a'),
              'é', 'e'), 'è', 'e'), 'ë', 'e'),
              'í', 'i'), 'ì', 'i'), 'ï', 'i'),
              'ó', 'o'), 'ò', 'o'), 'ö', 'o'),
              'ú', 'u'), 'ù', 'u'), 'ü', 'u'),
              'ñ', 'n'), 'ç', 'c'),
              '''', ''), '´', ''), '’', ''), '‘', ''),
            '&', '-'), '/', '-'), '.', '-'), ',', '-'), '#', '-'), '+', '-'), '(', '-'), ')', '-'), ' ', '-'),
          '--', '-'), '--', '-'), '--', '-')
      ) AS `base_slug`
    FROM `Product`
  ) `normalized`
) `ranked` ON p.`id` = `ranked`.`id`
SET p.`slug` = IF(`ranked`.`rn` = 1, `ranked`.`base_slug`, CONCAT(`ranked`.`base_slug`, '-', `ranked`.`rn`))
WHERE p.`slug` IS NULL OR TRIM(p.`slug`) = '';

ALTER TABLE `Product`
  ADD UNIQUE KEY `uq_product_slug` (`slug`);

-- -----------------------------------------------------------------------------
-- 6. CREAR TABLA `product_images` CON EL MISMO TIPO Y COLLATION DE `Product.id`
-- -----------------------------------------------------------------------------
SELECT
  `COLUMN_TYPE`,
  `COLLATION_NAME`
INTO @prod_id_type, @prod_id_collation
FROM `INFORMATION_SCHEMA`.`COLUMNS`
WHERE `TABLE_SCHEMA` = DATABASE()
  AND `TABLE_NAME` = 'Product'
  AND `COLUMN_NAME` = 'id'
LIMIT 1;

SET @create_images_sql = CONCAT(
  'CREATE TABLE IF NOT EXISTS `product_images` (',
  '  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,',
  '  `product_id` ', @prod_id_type, ' COLLATE ', @prod_id_collation, ' NOT NULL,',
  '  `url` VARCHAR(500) NOT NULL,',
  '  `alt_text` VARCHAR(255) NULL,',
  '  `sort_order` INT NOT NULL DEFAULT 0,',
  '  `is_primary` TINYINT(1) NOT NULL DEFAULT 0,',
  '  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
  '  PRIMARY KEY (`id`),',
  '  INDEX `idx_product_images_product` (`product_id`, `sort_order`),',
  '  CONSTRAINT `fk_product_images_product` FOREIGN KEY (`product_id`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE',
  ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=', @prod_id_collation, ';'
);

PREPARE stmt_create_images FROM @create_images_sql;
EXECUTE stmt_create_images;
DEALLOCATE PREPARE stmt_create_images;

-- Migrar imagen principal actual desde Product.image (evitando duplicados si se re-ejecuta)
INSERT INTO `product_images` (`product_id`, `url`, `alt_text`, `sort_order`, `is_primary`)
SELECT p.`id`, p.`image`, CONCAT(p.`brand`, ' ', p.`name`), 0, 1
FROM `Product` p
LEFT JOIN `product_images` pi
  ON pi.`product_id` = p.`id` AND pi.`is_primary` = 1
WHERE p.`image` IS NOT NULL
  AND TRIM(p.`image`) <> ''
  AND pi.`id` IS NULL;

-- -----------------------------------------------------------------------------
-- 7. CONSULTA DE VERIFICACIÓN DESPUÉS DE MIGRAR
-- -----------------------------------------------------------------------------
SELECT
  COUNT(*) AS total_productos_despues,
  SUM(CASE WHEN `isActive` = 1 THEN 1 ELSE 0 END) AS activos_despues,
  SUM(CASE WHEN `is_visible` = 1 THEN 1 ELSE 0 END) AS visibles_despues,
  SUM(CASE WHEN `is_out_of_stock` = 1 THEN 1 ELSE 0 END) AS agotados_despues,
  SUM(CASE WHEN `slug` IS NOT NULL AND TRIM(`slug`) <> '' THEN 1 ELSE 0 END) AS con_slug_despues,
  COUNT(DISTINCT `slug`) AS slugs_unicos_despues,
  SUM(CASE WHEN JSON_LENGTH(`top_notes`) > 0 OR JSON_LENGTH(`heart_notes`) > 0 OR JSON_LENGTH(`base_notes`) > 0 THEN 1 ELSE 0 END) AS con_piramide_despues,
  (SELECT COUNT(*) FROM `product_images`) AS total_product_images
FROM `Product`;
