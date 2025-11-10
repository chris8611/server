-- 为现有activities表添加gallery字段的迁移脚本
USE quyuan_planet;

-- 添加gallery字段到activities表
ALTER TABLE activities 
ADD COLUMN gallery JSON DEFAULT NULL COMMENT '往期活动照片集合' 
AFTER notes;

-- 验证字段是否添加成功
DESCRIBE activities;