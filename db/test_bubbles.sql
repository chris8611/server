-- 插入测试用户数据（如果不存在）
INSERT IGNORE INTO users (id, username, email, password_hash, nickname, avatar_url, is_active, created_at) VALUES
(1, 'testuser1', 'test1@example.com', '$2b$10$example1', '小明', NULL, TRUE, NOW()),
(2, 'testuser2', 'test2@example.com', '$2b$10$example2', '小红', NULL, TRUE, NOW()),
(3, 'testuser3', 'test3@example.com', '$2b$10$example3', '小李', NULL, TRUE, NOW());

-- 插入测试泡泡数据
INSERT IGNORE INTO bubbles (user_id, content, images, created_at) VALUES
(1, '今天天气真不错！阳光明媚，适合出去走走 ☀️', NULL, NOW()),
(2, '刚刚完成了一个新项目，感觉很有成就感！💪', NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1, '分享一张美丽的风景照片', JSON_ARRAY('https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=300&fit=crop'), DATE_SUB(NOW(), INTERVAL 5 HOUR)),
(3, '学习新技术真的很有趣，每天都有新的收获 📚', NULL, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, '和朋友们一起聚餐，开心的一天！🍽️', JSON_ARRAY('https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400&h=300&fit=crop'), DATE_SUB(NOW(), INTERVAL 2 DAY));

-- 获取刚插入的泡泡ID并插入点赞数据
SET @bubble1_id = (SELECT id FROM bubbles WHERE content LIKE '%今天天气真不错%' LIMIT 1);
SET @bubble2_id = (SELECT id FROM bubbles WHERE content LIKE '%刚刚完成了一个新项目%' LIMIT 1);
SET @bubble3_id = (SELECT id FROM bubbles WHERE content LIKE '%分享一张美丽的风景照片%' LIMIT 1);
SET @bubble4_id = (SELECT id FROM bubbles WHERE content LIKE '%学习新技术真的很有趣%' LIMIT 1);

-- 插入一些测试点赞数据
INSERT IGNORE INTO bubble_likes (bubble_id, user_id, created_at) VALUES
(@bubble1_id, 2, NOW()),
(@bubble1_id, 3, NOW()),
(@bubble2_id, 1, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(@bubble3_id, 2, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(@bubble3_id, 3, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(@bubble4_id, 1, DATE_SUB(NOW(), INTERVAL 12 HOUR));

-- 插入一些测试评论数据
INSERT IGNORE INTO bubble_comments (bubble_id, user_id, content, created_at) VALUES
(@bubble1_id, 2, '确实是个好天气！', NOW()),
(@bubble1_id, 3, '我也想出去走走', DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
(@bubble2_id, 1, '恭喜恭喜！', DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(@bubble3_id, 2, '照片拍得真美！', DATE_SUB(NOW(), INTERVAL 4 HOUR)),
(@bubble4_id, 1, '一起学习进步！', DATE_SUB(NOW(), INTERVAL 10 HOUR));