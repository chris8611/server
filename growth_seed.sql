-- 插入示例社区数据
INSERT IGNORE INTO communities (id, name, description, avatar_url, member_count) VALUES
(1, '摄影爱好者', '分享摄影技巧，记录美好瞬间', '/uploads/communities/photography.jpg', 0),
(2, '健身达人', '一起运动，保持健康生活', '/uploads/communities/fitness.jpg', 0),
(3, '美食探索', '发现城市美食，分享烹饪心得', '/uploads/communities/food.jpg', 0),
(4, '读书会', '阅读分享，思想碰撞', '/uploads/communities/reading.jpg', 0),
(5, '旅行记录', '记录旅行足迹，分享旅行攻略', '/uploads/communities/travel.jpg', 0);

-- 插入示例成就数据
INSERT IGNORE INTO achievements (id, name, description, icon, points, type, requirements) VALUES
(1, '初来乍到', '完成用户注册', '🎉', 10, 'special', '{"action": "register"}'),
(2, '活跃新人', '参加第一个活动', '🌟', 20, 'activity', '{"activities_count": 1}'),
(3, '社交达人', '加入3个社区', '👥', 30, 'community', '{"communities_count": 3}'),
(4, '活动爱好者', '参加10个活动', '🎯', 50, 'activity', '{"activities_count": 10}'),
(5, '社区领袖', '加入5个社区', '👑', 80, 'community', '{"communities_count": 5}'),
(6, '签到达人', '连续签到7天', '📅', 40, 'special', '{"consecutive_checkins": 7}'),
(7, '积分大户', '累计获得500积分', '💰', 100, 'special', '{"total_points": 500}'),
(8, '摄影新手', '在摄影社区发布第一张照片', '📸', 25, 'community', '{"community_id": 1, "posts_count": 1}'),
(9, '健身新星', '参加健身相关活动', '💪', 25, 'activity', '{"category": "健身运动"}'),
(10, '美食家', '在美食社区分享美食', '🍽️', 25, 'community', '{"community_id": 3, "posts_count": 1}');

-- 为用户ID为1的用户添加示例成长记录
INSERT IGNORE INTO growth_records (user_id, type, title, description, points_earned, metadata, created_at) VALUES
(1, 'achievement', '获得成就：初来乍到', '恭喜获得新成就！', 10, '{"achievement_id": 1, "achievement_name": "初来乍到"}', DATE_SUB(NOW(), INTERVAL 30 DAY)),
(1, 'community', '加入社区：摄影爱好者', '成功加入了摄影爱好者社区', 5, '{"community_id": 1, "community_name": "摄影爱好者"}', DATE_SUB(NOW(), INTERVAL 25 DAY)),
(1, 'activity', '参加活动：周末摄影外拍', '在人民公园参加了活动', 10, '{"activity_id": 1, "activity_title": "周末摄影外拍", "location": "人民公园"}', DATE_SUB(NOW(), INTERVAL 20 DAY)),
(1, 'achievement', '获得成就：活跃新人', '恭喜获得新成就！', 20, '{"achievement_id": 2, "achievement_name": "活跃新人"}', DATE_SUB(NOW(), INTERVAL 20 DAY)),
(1, 'community', '加入社区：健身达人', '成功加入了健身达人社区', 5, '{"community_id": 2, "community_name": "健身达人"}', DATE_SUB(NOW(), INTERVAL 18 DAY)),
(1, 'activity', '参加活动：晨跑团建', '在滨江公园参加了活动', 10, '{"activity_id": 2, "activity_title": "晨跑团建", "location": "滨江公园"}', DATE_SUB(NOW(), INTERVAL 15 DAY)),
(1, 'community', '加入社区：美食探索', '成功加入了美食探索社区', 5, '{"community_id": 3, "community_name": "美食探索"}', DATE_SUB(NOW(), INTERVAL 12 DAY)),
(1, 'achievement', '获得成就：社交达人', '恭喜获得新成就！', 30, '{"achievement_id": 3, "achievement_name": "社交达人"}', DATE_SUB(NOW(), INTERVAL 12 DAY)),
(1, 'activity', '参加活动：美食品鉴会', '在市中心参加了活动', 10, '{"activity_id": 3, "activity_title": "美食品鉴会", "location": "市中心"}', DATE_SUB(NOW(), INTERVAL 10 DAY)),
(1, 'community', '加入社区：读书会', '成功加入了读书会社区', 5, '{"community_id": 4, "community_name": "读书会"}', DATE_SUB(NOW(), INTERVAL 8 DAY)),
(1, 'activity', '参加活动：读书分享会', '在图书馆参加了活动', 10, '{"activity_id": 4, "activity_title": "读书分享会", "location": "图书馆"}', DATE_SUB(NOW(), INTERVAL 5 DAY)),
(1, 'community', '加入社区：旅行记录', '成功加入了旅行记录社区', 5, '{"community_id": 5, "community_name": "旅行记录"}', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 'achievement', '获得成就：社区领袖', '恭喜获得新成就！', 80, '{"achievement_id": 5, "achievement_name": "社区领袖"}', DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 'activity', '参加活动：城市徒步', '在老城区参加了活动', 10, '{"activity_id": 5, "activity_title": "城市徒步", "location": "老城区"}', DATE_SUB(NOW(), INTERVAL 1 DAY));

-- 添加社区成员关系
INSERT IGNORE INTO community_members (community_id, user_id, role, joined_at) VALUES
(1, 1, 'member', DATE_SUB(NOW(), INTERVAL 25 DAY)),
(2, 1, 'member', DATE_SUB(NOW(), INTERVAL 18 DAY)),
(3, 1, 'member', DATE_SUB(NOW(), INTERVAL 12 DAY)),
(4, 1, 'member', DATE_SUB(NOW(), INTERVAL 8 DAY)),
(5, 1, 'member', DATE_SUB(NOW(), INTERVAL 3 DAY));

-- 添加用户成就
INSERT IGNORE INTO user_achievements (user_id, achievement_id, earned_at) VALUES
(1, 1, DATE_SUB(NOW(), INTERVAL 30 DAY)),
(1, 2, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(1, 3, DATE_SUB(NOW(), INTERVAL 12 DAY)),
(1, 5, DATE_SUB(NOW(), INTERVAL 3 DAY)),
(1, 8, DATE_SUB(NOW(), INTERVAL 20 DAY)),
(1, 9, DATE_SUB(NOW(), INTERVAL 15 DAY)),
(1, 10, DATE_SUB(NOW(), INTERVAL 10 DAY));