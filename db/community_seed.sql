-- 社群功能测试数据

-- 插入测试社群数据
INSERT INTO communities (name, description, cover_image, category, rating, status, creator_id) VALUES
('摄影爱好者社群', '分享摄影技巧，交流拍摄心得，一起记录生活中的美好瞬间。我们定期组织外拍活动，从基础摄影技巧到高级后期处理，帮助每个成员提升摄影水平。', 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=400&h=200&fit=crop&crop=center', '摄影', 4.8, 'active', 1),
('健身运动社群', '一起挥洒汗水，分享健身心得，互相监督，共同追求健康生活。无论你是健身新手还是资深健身达人，都能在这里找到适合自己的训练方式和志同道合的伙伴。', 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop&crop=center', '运动', 4.6, 'active', 1),
('美食分享社群', '分享美食制作心得，推荐好吃的餐厅，一起探索舌尖上的美味。从家常菜到异国料理，从烘焙甜品到街头小吃，让我们一起发现和创造美食的乐趣。', 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=200&fit=crop&crop=center', '美食', 4.7, 'active', 1),
('读书交流社群', '分享阅读心得，推荐好书，在书香中遇见志同道合的朋友。我们定期举办读书分享会，从经典文学到现代小说，从专业书籍到生活随笔，一起在阅读中成长。', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=200&fit=crop&crop=center', '读书', 4.9, 'active', 1),
('旅行分享社群', '分享旅行攻略，记录美好旅程，一起探索世界的精彩。从周末短途游到长假深度游，从国内风光到海外探险，让我们一起发现这个世界的美好。', 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=200&fit=crop&crop=center', '旅行', 4.5, 'active', 1),
('音乐爱好者社群', '分享音乐心得，推荐好听的歌曲，一起感受音乐的魅力。无论你喜欢古典音乐、流行歌曲还是独立音乐，都能在这里找到知音，一起探讨音乐的无穷魅力。', 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400&h=200&fit=crop&crop=center', '音乐', 4.4, 'active', 1);

-- 插入社群成员数据（假设用户ID为1的用户加入了所有社群）
INSERT INTO community_members (community_id, user_id, role) VALUES
(1, 1, 'owner'),
(2, 1, 'owner'),
(3, 1, 'owner'),
(4, 1, 'owner'),
(5, 1, 'owner'),
(6, 1, 'owner');

-- 插入社群活动数据
INSERT INTO community_activities (community_id, title, description, cover_image, location, start_time, end_time, max_participants, creator_id) VALUES
-- 摄影社群活动
(1, '城市夜景摄影外拍', '一起去拍摄城市夜景，学习夜景摄影技巧，包括长曝光、光轨拍摄等。适合有一定摄影基础的朋友参加。', 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=400&h=200&fit=crop&crop=center', '外滩观景台', '2024-12-25 19:00:00', '2024-12-25 22:00:00', 20, 1),
(1, '人像摄影技巧分享会', '专业摄影师分享人像摄影技巧，包括构图、用光、后期处理等。现场还有模特配合实拍练习。', 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=400&h=200&fit=crop&crop=center', '摄影工作室', '2024-12-28 14:00:00', '2024-12-28 17:00:00', 15, 1),

-- 健身社群活动
(2, '城市夜跑 · 江边5公里挑战', '一起在江边进行5公里夜跑，适合各个水平的跑步爱好者。我们会根据不同水平分组，确保每个人都能跟上节奏。', 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=200&fit=crop&crop=center', '江滨公园东门', '2024-12-25 19:00:00', '2024-12-25 21:00:00', 50, 1),
(2, '周末长跑训练 · 10公里挑战', '针对有一定跑步基础的朋友，进行10公里长跑训练。专业教练全程指导，帮助大家提升跑步技巧和耐力。', 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=200&fit=crop&crop=center', '奥林匹克公园', '2024-12-28 08:00:00', '2024-12-28 10:00:00', 30, 1),
(2, '新年跑步挑战 · 元旦特别活动', '新年第一跑！一起迎接2025年的第一缕阳光，进行特别的新年跑步挑战。完成者将获得纪念奖牌。', 'https://images.unsplash.com/photo-1502904550040-7534597429ae?w=400&h=200&fit=crop&crop=center', '天安门广场', '2025-01-01 07:00:00', '2025-01-01 09:00:00', 100, 1),

-- 美食社群活动
(3, '手工意大利面制作课', '学习制作正宗的手工意大利面，从和面到成型，再到搭配不同的酱料。专业厨师现场指导。', 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&h=200&fit=crop&crop=center', '烹饪学校', '2024-12-26 15:00:00', '2024-12-26 18:00:00', 12, 1),

-- 读书社群活动
(4, '《百年孤独》读书分享会', '一起分享阅读《百年孤独》的心得体会，探讨魔幻现实主义文学的魅力。欢迎已读完或正在阅读的朋友参加。', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=200&fit=crop&crop=center', '市图书馆', '2024-12-27 19:00:00', '2024-12-27 21:00:00', 25, 1),

-- 旅行社群活动
(5, '周末古镇一日游', '前往附近的古镇，体验传统文化，品尝当地美食，拍摄古建筑。适合喜欢人文旅行的朋友。', 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=200&fit=crop&crop=center', '周庄古镇', '2024-12-29 08:00:00', '2024-12-29 18:00:00', 40, 1);

-- 插入活动报名数据
INSERT INTO activity_registrations (activity_id, user_id, status) VALUES
(1, 1, 'registered'),
(2, 1, 'registered'),
(3, 1, 'registered'),
(4, 1, 'registered'),
(5, 1, 'registered'),
(6, 1, 'registered'),
(7, 1, 'registered'),
(8, 1, 'registered');