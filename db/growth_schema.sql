-- 用户成长记录相关表结构

USE quyuan_planet;

-- 成长记录表
CREATE TABLE IF NOT EXISTS growth_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL COMMENT '用户ID',
    type ENUM('activity', 'community', 'achievement') NOT NULL COMMENT '记录类型：活动、社群、成就',
    title VARCHAR(200) NOT NULL COMMENT '记录标题',
    description TEXT COMMENT '记录描述',
    icon VARCHAR(50) DEFAULT NULL COMMENT '图标emoji',
    points_earned INT DEFAULT 0 COMMENT '获得积分',
    metadata JSON DEFAULT NULL COMMENT '额外数据（如活动地点、参与人数等）',
    reference_id INT DEFAULT NULL COMMENT '关联ID（如活动ID、社群ID等）',
    reference_type VARCHAR(50) DEFAULT NULL COMMENT '关联类型（activity、community等）',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_type (type),
    INDEX idx_created_at (created_at),
    INDEX idx_reference (reference_type, reference_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户成长记录表';

-- 社群表（如果还没有的话）
CREATE TABLE IF NOT EXISTS communities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL COMMENT '社群名称',
    description TEXT COMMENT '社群描述',
    cover_image VARCHAR(255) DEFAULT NULL COMMENT '封面图片',
    category VARCHAR(50) NOT NULL COMMENT '社群分类',
    member_count INT DEFAULT 0 COMMENT '成员数量',
    creator_id INT NOT NULL COMMENT '创建者ID',
    status ENUM('active', 'inactive') DEFAULT 'active' COMMENT '社群状态',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_category (category),
    INDEX idx_status (status),
    INDEX idx_creator_id (creator_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='社群表';

-- 社群成员表
CREATE TABLE IF NOT EXISTS community_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    community_id INT NOT NULL COMMENT '社群ID',
    user_id INT NOT NULL COMMENT '用户ID',
    role ENUM('member', 'admin', 'creator') DEFAULT 'member' COMMENT '成员角色',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '加入时间',
    
    FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_membership (community_id, user_id) COMMENT '用户不能重复加入同一社群',
    INDEX idx_community_id (community_id),
    INDEX idx_user_id (user_id),
    INDEX idx_joined_at (joined_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='社群成员表';

-- 成就表
CREATE TABLE IF NOT EXISTS achievements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL COMMENT '成就名称',
    description TEXT COMMENT '成就描述',
    icon VARCHAR(50) DEFAULT NULL COMMENT '成就图标',
    category VARCHAR(50) NOT NULL COMMENT '成就分类',
    level ENUM('bronze', 'silver', 'gold', 'diamond') DEFAULT 'bronze' COMMENT '成就等级',
    points INT DEFAULT 0 COMMENT '成就积分',
    conditions JSON DEFAULT NULL COMMENT '获得条件',
    is_active BOOLEAN DEFAULT TRUE COMMENT '是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    
    INDEX idx_category (category),
    INDEX idx_level (level),
    INDEX idx_is_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='成就表';

-- 用户成就表
CREATE TABLE IF NOT EXISTS user_achievements (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL COMMENT '用户ID',
    achievement_id INT NOT NULL COMMENT '成就ID',
    earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '获得时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (achievement_id) REFERENCES achievements(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_achievement (user_id, achievement_id) COMMENT '用户不能重复获得同一成就',
    INDEX idx_user_id (user_id),
    INDEX idx_achievement_id (achievement_id),
    INDEX idx_earned_at (earned_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户成就表';

-- 创建触发器：当用户参与活动时自动创建成长记录
DELIMITER $$

CREATE TRIGGER create_growth_record_on_activity_registration
    AFTER INSERT ON activity_registrations
    FOR EACH ROW
BEGIN
    DECLARE activity_title VARCHAR(200);
    DECLARE activity_location VARCHAR(200);
    DECLARE activity_time DATETIME;
    
    -- 获取活动信息
    SELECT title, location, activity_time 
    INTO activity_title, activity_location, activity_time
    FROM activities 
    WHERE id = NEW.activity_id;
    
    -- 创建成长记录
    INSERT INTO growth_records (
        user_id, 
        type, 
        title, 
        description, 
        icon, 
        points_earned,
        metadata,
        reference_id,
        reference_type
    ) VALUES (
        NEW.user_id,
        'activity',
        CONCAT('参与了"', activity_title, '"活动'),
        CONCAT('在', activity_location, '参与了精彩的活动'),
        '🏃‍♂️',
        10,
        JSON_OBJECT(
            'location', activity_location,
            'activity_time', activity_time,
            'registration_time', NEW.registration_time
        ),
        NEW.activity_id,
        'activity'
    );
END$$

-- 创建触发器：当用户加入社群时自动创建成长记录
CREATE TRIGGER create_growth_record_on_community_join
    AFTER INSERT ON community_members
    FOR EACH ROW
BEGIN
    DECLARE community_name VARCHAR(100);
    DECLARE member_count INT;
    
    -- 获取社群信息
    SELECT name, member_count 
    INTO community_name, member_count
    FROM communities 
    WHERE id = NEW.community_id;
    
    -- 创建成长记录
    INSERT INTO growth_records (
        user_id, 
        type, 
        title, 
        description, 
        icon, 
        points_earned,
        metadata,
        reference_id,
        reference_type
    ) VALUES (
        NEW.user_id,
        'community',
        CONCAT('加入了"', community_name, '"社群'),
        '与志同道合的朋友们一起学习和交流',
        '👥',
        5,
        JSON_OBJECT(
            'community_name', community_name,
            'member_count', member_count,
            'role', NEW.role,
            'joined_at', NEW.joined_at
        ),
        NEW.community_id,
        'community'
    );
END$$

-- 创建触发器：当用户获得成就时自动创建成长记录
CREATE TRIGGER create_growth_record_on_achievement
    AFTER INSERT ON user_achievements
    FOR EACH ROW
BEGIN
    DECLARE achievement_name VARCHAR(100);
    DECLARE achievement_level ENUM('bronze', 'silver', 'gold', 'diamond');
    DECLARE achievement_points INT;
    DECLARE achievement_icon VARCHAR(50);
    
    -- 获取成就信息
    SELECT name, level, points, icon
    INTO achievement_name, achievement_level, achievement_points, achievement_icon
    FROM achievements 
    WHERE id = NEW.achievement_id;
    
    -- 创建成长记录
    INSERT INTO growth_records (
        user_id, 
        type, 
        title, 
        description, 
        icon, 
        points_earned,
        metadata,
        reference_id,
        reference_type
    ) VALUES (
        NEW.user_id,
        'achievement',
        CONCAT('获得"', achievement_name, '"成就'),
        '通过努力和坚持获得了珍贵的成就徽章',
        COALESCE(achievement_icon, '🏆'),
        achievement_points,
        JSON_OBJECT(
            'achievement_name', achievement_name,
            'level', achievement_level,
            'points', achievement_points,
            'earned_at', NEW.earned_at
        ),
        NEW.achievement_id,
        'achievement'
    );
END$$

DELIMITER ;

-- 更新社群成员数量的触发器
DELIMITER $$

CREATE TRIGGER update_community_member_count_on_insert
    AFTER INSERT ON community_members
    FOR EACH ROW
BEGIN
    UPDATE communities 
    SET member_count = (
        SELECT COUNT(*) 
        FROM community_members 
        WHERE community_id = NEW.community_id
    )
    WHERE id = NEW.community_id;
END$$

CREATE TRIGGER update_community_member_count_on_delete
    AFTER DELETE ON community_members
    FOR EACH ROW
BEGIN
    UPDATE communities 
    SET member_count = (
        SELECT COUNT(*) 
        FROM community_members 
        WHERE community_id = OLD.community_id
    )
    WHERE id = OLD.community_id;
END$$

DELIMITER ;