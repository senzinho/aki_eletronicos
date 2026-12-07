-- Para bancos que já existem (o schema.sql só roda na primeira criação do banco).
-- Rodar UMA vez, ANTES de subir a nova versão da API. Não altera nenhum produto:
-- todos continuam como novos até a tag "Seminovo" ser marcada no painel.
ALTER TABLE products ADD COLUMN is_seminovo TINYINT(1) NOT NULL DEFAULT 0 AFTER is_featured;
