-- 激活码发放追踪：注册链接复制时间
-- experience_codes.link_copied_at：后台点「复制注册链接」时打点（重复复制刷新为最新一次），
-- 列表以「已复制 M-d HH:mm」绿色徽章展示，用于区分「已发出 / 还没发」。
-- 幂等：ER_DUP_FIELDNAME 由启动迁移器忽略（同 migrate_admin_backoffice.sql）
ALTER TABLE experience_codes ADD COLUMN link_copied_at DATETIME NULL DEFAULT NULL COMMENT '注册链接最近复制时间（发放追踪）' AFTER issued_note;
