-- Para bancos que já existem (o schema.sql só roda na primeira criação do banco).
-- Rodar UMA vez, ANTES de subir a nova versão da API.
ALTER TABLE products ADD COLUMN sku VARCHAR(40) NULL AFTER slug;

-- Numera os produtos que já existem, do mais antigo para o mais novo: 001, 002, ...
UPDATE products p
  JOIN (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM products) r ON r.id = p.id
  SET p.sku = LPAD(r.n, GREATEST(3, CHAR_LENGTH(r.n)), '0'), p.updated_at = p.updated_at;

ALTER TABLE products ADD UNIQUE KEY uq_products_sku (sku);

-- Último número usado: os próximos cadastros continuam daqui.
INSERT INTO site_settings (setting_key, setting_value)
  SELECT 'sku_ultimo', COUNT(*) FROM products
  ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
