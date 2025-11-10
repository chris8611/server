-- 成长记录示例数据

USE quyuan_planet;

-- 插入示例社群数据
INSERT INTO communities (name, description, cover_image, category, creator_id) VALUES
('前端开发者', '专注于前端技术交流与学习的社群', NULL, '技术', 1),
('AI学习小组', '一起探索人工智能的奥秘', NULL, '学习', 1),
('摄影爱好者', '分享摄影技巧，记录美好瞬间', NULL, '兴趣', 2),
('读书会', '每月一本好书，一起成长', NULL, '文化', 2),
('运动健身', '健康生活，快乐运动', NULL, '运动', 3);

-- 插入示例成就数据
INSERT INTO achievements (name, description, icon, category, level, points, conditions) VALUES
('新手上路', '完成第一次签到', '🌟', 'basic', 'bronze', 10, '{"type": "checkin", "count": 1}'),
('签到达人', '连续签到7天', '📅', 'checkin', 'silver', 50, '{"type": "consecutive_checkin", "days": 7}'),
('活动积极分子', '参与5个活动', '🏃‍♂️', 'activity', 'silver', 100, '{"type": "activity_participation", "count": 5}'),
('社交达人', '加入3个社群', '👥', 'community', 'bronze', 30, '{"type": "community_join", "count": 3}'),
('技术分享达人', '发布技术文章获得好评', '💡', 'contribution', 'gold', 200, '{"type": "content_share", "likes": 50}'),
('积分大户', '累计获得1000积分', '💰', 'points', 'gold', 500, '{"type": "total_points", "amount": 1000}');

-- 为用户1添加一些成长记录（模拟历史数据）
INSERT INTO growth_records (user_id, type, title, description, icon, points_earned, metadata, reference_id, reference_type, created_at) VALUES
(1, 'achievement', '获得"新手上路"成就', '完成了第一次签到，开启成长之旅', '🌟', 10, 
 '{"achievement_name": "新手上路", "level": "bronze", "points": 10}', 1, 'achievement', '2024-01-01 09:00:00'),

(1, 'activity', '参与了"编程马拉松"活动', '在24小时编程挑战中完成了一个完整的Web应用项目', '🏃‍♂️', 10,
 '{"location": "线上活动", "activity_time": "2024-01-15 14:30:00", "participants": 156, "achievement": "获得最佳创意奖"}', NULL, 'activity', '2024-01-15 14:30:00'),

(1, 'community', '加入了"前端开发者"社群', '与志同道合的开发者们一起学习和交流技术', '👥', 5,
 '{"community_name": "前端开发者", "member_count": 1250, "role": "member", "contributions": "发布了3篇技术分享"}', 1, 'community', '2024-01-10 09:15:00'),

(1, 'achievement', '获得"技术分享达人"成就', '连续一个月每周分享技术文章，帮助他人成长', '💡', 200,
 '{"achievement_name": "技术分享达人", "level": "gold", "points": 200, "description": "通过知识分享影响了100+开发者"}', 5, 'achievement', '2024-01-08 16:45:00'),

(1, 'activity', '参与了"开源贡献日"', '为开源项目贡献代码，提交了多个PR', '💻', 10,
 '{"location": "线上活动", "project": "Vue.js生态项目", "contributions": "修复了2个bug，新增1个功能", "impact": "影响了1000+用户"}', NULL, 'activity', '2024-01-05 10:20:00'),

(1, 'community', '创建了"AI学习小组"', '组织同学们一起学习人工智能相关技术', '🤖', 5,
 '{"community_name": "AI学习小组", "member_count": 25, "role": "creator", "activities": "已组织5次学习活动"}', 2, 'community', '2024-01-01 20:00:00');

-- 为用户2添加一些成长记录
INSERT INTO growth_records (user_id, type, title, description, icon, points_earned, metadata, reference_id, reference_type, created_at) VALUES
(2, 'achievement', '获得"新手上路"成就', '完成了第一次签到，开启成长之旅', '🌟', 10,
 '{"achievement_name": "新手上路", "level": "bronze", "points": 10}', 1, 'achievement', '2024-01-02 10:00:00'),

(2, 'community', '加入了"摄影爱好者"社群', '与摄影爱好者们分享拍摄技巧和作品', '📸', 5,
 '{"community_name": "摄影爱好者", "member_count": 89, "role": "member"}', 3, 'community', '2024-01-12 15:30:00'),

(2, 'activity', '参与了"户外摄影活动"', '在美丽的自然风光中学习摄影技巧', '📷', 10,
 '{"location": "西湖公园", "participants": 25, "weather": "晴朗"}', NULL, 'activity', '2024-01-20 08:00:00'),

(2, 'achievement', '获得"社交达人"成就', '加入了3个不同的兴趣社群', '👥', 30,
 '{"achievement_name": "社交达人", "level": "bronze", "points": 30}', 4, 'achievement', '2024-01-25 14:20:00');

-- 添加一些社群成员关系（这会触发成长记录的创建）
INSERT INTO community_members (community_id, user_id, role, joined_at) VALUES
(1, 1, 'member', '2024-01-10 09:15:00'),
(2, 1, 'creator', '2024-01-01 20:00:00'),
(3, 2, 'member', '2024-01-12 15:30:00'),
(4, 2, 'member', '2024-01-18 11:00:00'),
(5, 2, 'member', '2024-01-25 14:00:00');

-- 添加一些用户成就关系
INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES
(1, 1, '2024-01-01 09:00:00'),
(1, 5, '2024-01-08 16:45:00'),
(2, 1, '2024-01-02 10:00:00'),
(2, 4, '2024-01-25 14:20:00');