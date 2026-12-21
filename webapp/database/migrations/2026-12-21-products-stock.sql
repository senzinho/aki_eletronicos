-- Para bancos que já existem (o schema.sql só roda na primeira criação do banco).
-- Rodar UMA vez, ANTES de subir a nova versão da API. Não altera nenhum produto:
-- o estoque começa vazio (não informado) até ser preenchido no painel.
ALTER TABLE products ADD COLUMN stock INT UNSIGNED NULL AFTER price_pix;
