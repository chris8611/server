-- 趣缘星球数据库结构
-- 创建数据库
CREATE DATABASE IF NOT EXISTS quyuan_planet CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE quyuan_planet;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE COMMENT '用户名',
    email VARCHAR(100) NOT NULL UNIQUE COMMENT '邮箱',
    password_hash VARCHAR(255) NOT NULL COMMENT '密码哈希',
    nickname VARCHAR(50) DEFAULT NULL COMMENT '昵称',
    avatar_url VARCHAR(255) DEFAULT NULL COMMENT '头像URL',
    location VARCHAR(100) DEFAULT NULL COMMENT '地址',
    grade VARCHAR(20) DEFAULT NULL COMMENT '年级',
    bio TEXT DEFAULT NULL COMMENT '个人简介',
    points INT DEFAULT 0 COMMENT '积分',
    role ENUM('user', 'admin') DEFAULT 'user' COMMENT '用户角色',
    is_active BOOLEAN DEFAULT TRUE COMMENT '账户是否激活',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    last_login_at TIMESTAMP NULL DEFAULT NULL COMMENT '最后登录时间',
    
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 用户会话表（用于管理JWT token）
CREATE TABLE IF NOT EXISTS user_sessions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL COMMENT 'JWT token哈希',
    expires_at TIMESTAMP NOT NULL COMMENT '过期时间',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_token_hash (token_hash),
    INDEX idx_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户会话表';

-- 活动表
CREATE TABLE IF NOT EXISTS activities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL COMMENT '活动标题',
    description TEXT COMMENT '活动描述',
    cover_image VARCHAR(255) DEFAULT NULL COMMENT '封面图片URL',
    activity_time DATETIME NOT NULL COMMENT '活动时间',
    location VARCHAR(200) NOT NULL COMMENT '活动地点',
    max_participants INT NOT NULL COMMENT '最大参与人数',
    current_participants INT DEFAULT 0 COMMENT '当前报名人数',
    fee DECIMAL(10,2) DEFAULT 0.00 COMMENT '活动费用',
    category VARCHAR(50) NOT NULL COMMENT '活动分类',
    requirements TEXT DEFAULT NULL COMMENT '参与要求',
    notes TEXT DEFAULT NULL COMMENT '注意事项',
    gallery JSON DEFAULT NULL COMMENT '往期活动照片集合',
    status ENUM('draft', 'published', 'cancelled', 'completed') DEFAULT 'draft' COMMENT '活动状态',
    organizer_id INT NOT NULL COMMENT '组织者ID',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    
    FOREIGN KEY (organizer_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_status (status),
    INDEX idx_category (category),
    INDEX idx_activity_time (activity_time),
    INDEX idx_organizer_id (organizer_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='活动表';

-- 活动报名表
CREATE TABLE IF NOT EXISTS activity_registrations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    activity_id INT NOT NULL COMMENT '活动ID',
    user_id INT NOT NULL COMMENT '用户ID',
    registration_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '报名时间',
    notes TEXT DEFAULT NULL COMMENT '报名备注',
    status ENUM('confirmed', 'cancelled', 'attended', 'absent') DEFAULT 'confirmed' COMMENT '报名状态',
    
    FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_registration (activity_id, user_id) COMMENT '同一用户不能重复报名同一活动',
    INDEX idx_activity_id (activity_id),
    INDEX idx_user_id (user_id),
    INDEX idx_registration_time (registration_time),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='活动报名表';

-- 创建触发器来自动更新活动参与人数
DELIMITER $$

CREATE TRIGGER update_activity_participants_on_insert
    AFTER INSERT ON activity_registrations
    FOR EACH ROW
BEGIN
    UPDATE activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = NEW.activity_id AND status = 'confirmed'
    )
    WHERE id = NEW.activity_id;
END$$

CREATE TRIGGER update_activity_participants_on_delete
    AFTER DELETE ON activity_registrations
    FOR EACH ROW
BEGIN
    UPDATE activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = OLD.activity_id AND status = 'confirmed'
    )
    WHERE id = OLD.activity_id;
END$$

CREATE TRIGGER update_activity_participants_on_update
    AFTER UPDATE ON activity_registrations
    FOR EACH ROW
BEGIN
    UPDATE activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = NEW.activity_id AND status = 'confirmed'
    )
    WHERE id = NEW.activity_id;
END$$

DELIMITER ;

-- 积分记录表
CREATE TABLE IF NOT EXISTS point_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL COMMENT '用户ID',
    points INT NOT NULL COMMENT '积分变化（正数为增加，负数为减少）',
    type ENUM('checkin', 'activity', 'reward', 'penalty') NOT NULL COMMENT '积分类型',
    description VARCHAR(255) NOT NULL COMMENT '积分描述',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_type (type),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='积分记录表';

-- 签到记录表
CREATE TABLE IF NOT EXISTS checkin_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL COMMENT '用户ID',
    checkin_date DATE NOT NULL COMMENT '签到日期',
    points_earned INT DEFAULT 5 COMMENT '获得积分',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '签到时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_daily_checkin (user_id, checkin_date) COMMENT '每天只能签到一次',
    INDEX idx_user_id (user_id),
    INDEX idx_checkin_date (checkin_date),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='签到记录表';