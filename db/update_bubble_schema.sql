-- 更新泡泡表结构，添加审核状态和置顶功能
USE quyuan_planet;

-- 修改status字段，添加审核状态
ALTER TABLE bubbles MODIFY COLUMN status ENUM('pending', 'approved', 'rejected', 'active', 'deleted') DEFAULT 'pending';

-- 添加置顶时间字段
ALTER TABLE bubbles ADD COLUMN pinned_at TIMESTAMP NULL DEFAULT NULL AFTER is_pinned;

-- 将现有的active状态改为approved（已审核通过）
UPDATE bubbles SET status = 'approved' WHERE status = 'active';