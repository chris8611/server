-- 成长记录表
CREATE TABLE IF NOT EXISTS growth_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    type ENUM('activity', 'community', 'achievement') NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    points_earned INT DEFAULT 0,
    metadata JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_type (user_id, type),
    INDEX idx_created_at (created_at)
);

-- 社区表（如果不存在）
CREATE TABLE IF NOT EXISTS communities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    avatar_url VARCHAR(500),
    cover_image VARCHAR(500),
    member_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 社区成员表
CREATE TABLE IF NOT EXISTS community_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    community_id INT NOT NULL,
    user_id INT NOT NULL,
    status ENUM('active', 'inactive') DEFAULT 'active',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_member (community_id, user_id),
    INDEX idx_user_id (user_id),
    INDEX idx_community_id (community_id)
);

-- 成就表
CREATE TABLE IF NOT EXISTS achievements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    icon VARCHAR(255),
    points INT DEFAULT 0,
    type ENUM('activity', 'community', 'social', 'special') NOT NULL,
    requirements JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 用户成就表
CREATE TABLE IF NOT EXISTS user_achievements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    achievement_id INT NOT NULL,
    earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_achievement (user_id, achievement_id),
    INDEX idx_user_id (user_id),
    INDEX idx_achievement_id (achievement_id)
);

-- 触发器：活动报名时自动创建成长记录
DELIMITER $$
CREATE TRIGGER IF NOT EXISTS after_activity_registration_insert
AFTER INSERT ON activity_registrations
FOR EACH ROW
BEGIN
    DECLARE activity_title VARCHAR(255);
    DECLARE activity_location VARCHAR(255);
    
    SELECT title, location INTO activity_title, activity_location
    FROM activities WHERE id = NEW.activity_id;
    
    INSERT INTO growth_records (user_id, type, title, description, points_earned, metadata)
    VALUES (
        NEW.user_id,
        'activity',
        CONCAT('参加活动：', activity_title),
        CONCAT('在', activity_location, '参加了活动'),
        10,
        JSON_OBJECT('activity_id', NEW.activity_id, 'activity_title', activity_title, 'location', activity_location)
    );
END$$
DELIMITER ;

-- 触发器：加入社区时自动创建成长记录
DELIMITER $$
CREATE TRIGGER IF NOT EXISTS after_community_join_insert
AFTER INSERT ON community_members
FOR EACH ROW
BEGIN
    DECLARE community_name VARCHAR(255);
    
    SELECT name INTO community_name
    FROM communities WHERE id = NEW.community_id;
    
    INSERT INTO growth_records (user_id, type, title, description, points_earned, metadata)
    VALUES (
        NEW.user_id,
        'community',
        CONCAT('加入社区：', community_name),
        CONCAT('成功加入了', community_name, '社区'),
        5,
        JSON_OBJECT('community_id', NEW.community_id, 'community_name', community_name)
    );
END$$
DELIMITER ;

-- 触发器：获得成就时自动创建成长记录
DELIMITER $$
CREATE TRIGGER IF NOT EXISTS after_user_achievement_insert
AFTER INSERT ON user_achievements
FOR EACH ROW
BEGIN
    DECLARE achievement_name VARCHAR(255);
    DECLARE achievement_points INT;
    
    SELECT name, points INTO achievement_name, achievement_points
    FROM achievements WHERE id = NEW.achievement_id;
    
    INSERT INTO growth_records (user_id, type, title, description, points_earned, metadata)
    VALUES (
        NEW.user_id,
        'achievement',
        CONCAT('获得成就：', achievement_name),
        CONCAT('恭喜获得新成就！'),
        achievement_points,
        JSON_OBJECT('achievement_id', NEW.achievement_id, 'achievement_name', achievement_name)
    );
END$$
DELIMITER ;

-- 触发器：更新社区成员数量
DELIMITER $$
CREATE TRIGGER IF NOT EXISTS after_community_member_insert
AFTER INSERT ON community_members
FOR EACH ROW
BEGIN
    UPDATE communities 
    SET member_count = (
        SELECT COUNT(*) 
        FROM community_members 
        WHERE community_id = NEW.community_id AND status = 'active'
    )
    WHERE id = NEW.community_id;
END$$
DELIMITER ;

DELIMITER $$
CREATE TRIGGER IF NOT EXISTS after_community_member_delete
AFTER DELETE ON community_members
FOR EACH ROW
BEGIN
    UPDATE communities 
    SET member_count = (
        SELECT COUNT(*) 
        FROM community_members 
        WHERE community_id = OLD.community_id AND status = 'active'
    )
    WHERE id = OLD.community_id;
END$$
DELIMITER ;