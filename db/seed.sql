-- 趣缘星球种子数据
USE quyuan_planet;

-- 插入测试用户数据
-- 密码都是 "123456"，已经过bcrypt加密 (实际的bcrypt哈希值)
INSERT INTO users (username, email, password_hash, nickname, location, grade, bio, points, role) VALUES
('admin', 'admin@quyuan.com', '$2b$10$K8BEyIXjyq2aHZxLbVxOa.4kJ8SdGdwjaNb8WQBBkMP6wgukL2uy6', '系统管理员', '北京市', '管理员', '系统管理员账户', 9999, 'admin'),
('testuser', 'test@example.com', '$2b$10$K8BEyIXjyq2aHZxLbVxOa.4kJ8SdGdwjaNb8WQBBkMP6wgukL2uy6', '奋斗的青春', '北京市', '高三理', '热爱学习，追求进步', 1250, 'user'),
('demo', 'demo@quyuan.com', '$2b$10$K8BEyIXjyq2aHZxLbVxOa.4kJ8SdGdwjaNb8WQBBkMP6wgukL2uy6', '学霸小王', '上海市', '高二文', '喜欢阅读和思考', 890, 'user'),
('student123', 'student@school.edu', '$2b$10$K8BEyIXjyq2aHZxLbVxOa.4kJ8SdGdwjaNb8WQBBkMP6wgukL2uy6', '努力学习者', '广州市', '高一', '新手上路，请多指教', 320, 'user');