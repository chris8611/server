-- 活动表种子数据
USE quyuan_planet;

-- 插入示例活动数据
INSERT INTO activities (title, description, cover_image, activity_time, location, max_participants, current_participants, fee, status, organizer_id, category, requirements, notes) VALUES
('青年π对交友活动', '在轻松愉快的氛围中认识志同道合的朋友，通过有趣的互动游戏拉近彼此距离。我们将准备各种破冰游戏和交流环节，让大家在轻松的环境中建立友谊。', 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=400&h=200&fit=crop&crop=center', '2024-12-25 19:00:00', '星光咖啡厅', 50, 23, 0.00, 'published', 1, '交友', '年龄18-35岁，性格开朗', '请准时到达，活动全程约2小时'),

('周末户外徒步活动', '走进大自然，呼吸新鲜空气，在徒步中结识热爱运动的朋友们。路线适合初级到中级徒步爱好者，全程约8公里，预计用时3-4小时。', 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=400&h=200&fit=crop&crop=center', '2024-12-28 08:00:00', '香山公园', 30, 15, 0.00, 'published', 1, '户外运动', '身体健康，有一定运动基础', '请穿着舒适的运动鞋，携带水和简单食物'),

('美食品鉴交流会', '品尝各地特色美食，分享烹饪心得，在美食中建立深厚友谊。我们将品尝来自不同地区的特色菜品，并邀请大家分享自己的拿手菜。', 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=200&fit=crop&crop=center', '2025-01-02 18:30:00', '味蕾餐厅', 20, 8, 68.00, 'published', 1, '美食', '热爱美食，愿意分享', '费用包含品鉴套餐，请提前告知过敏食物'),

('读书分享交流会', '分享阅读心得，交流思想感悟，在书香中遇见志同道合的朋友。本期主题为"现代都市生活的思考"，欢迎分享相关书籍的读后感。', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=200&fit=crop&crop=center', '2025-01-05 14:00:00', '静心书屋', 25, 12, 0.00, 'published', 1, '文化', '热爱阅读，善于表达', '请提前准备要分享的书籍和心得'),

('城市夜跑 · 江边5公里挑战', '加入我们的城市夜跑团，一起感受夜晚城市的魅力！本次活动将沿着美丽的江边跑道进行5公里的轻松跑步，适合各个水平的跑步爱好者参与。', 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop&crop=center', '2024-12-25 19:00:00', '江滨公园东门', 50, 28, 0.00, 'published', 1, '运动健身', '身体健康，热爱跑步', '请穿着舒适的运动装备和跑鞋，建议携带水壶和毛巾');