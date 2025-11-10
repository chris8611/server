-- 社群功能相关表结构

-- 社群表
CREATE TABLE IF NOT EXISTS communities (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '社群名称',
    description TEXT COMMENT '社群描述',
    cover_image VARCHAR(255) COMMENT '封面图片URL',
    avatar_url VARCHAR(255) COMMENT '社群头像URL',
    category VARCHAR(50) DEFAULT 'general' COMMENT '社群分类',
    member_count INT DEFAULT 0 COMMENT '成员数量',
    activity_count INT DEFAULT 0 COMMENT '活动数量',
    rating DECIMAL(3,2) DEFAULT 4.5 COMMENT '社群评分',
    status ENUM('active', 'inactive') DEFAULT 'active' COMMENT '社群状态',
    creator_id INT NOT NULL COMMENT '创建者ID',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_category (category),
    INDEX idx_status (status),
    INDEX idx_creator (creator_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='社群表';

-- 社群成员表
CREATE TABLE IF NOT EXISTS community_members (
    id INT PRIMARY KEY AUTO_INCREMENT,
    community_id INT NOT NULL COMMENT '社群ID',
    user_id INT NOT NULL COMMENT '用户ID',
    role ENUM('member', 'admin', 'owner') DEFAULT 'member' COMMENT '成员角色',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_member (community_id, user_id),
    INDEX idx_community (community_id),
    INDEX idx_user (user_id),
    INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='社群成员表';

-- 社群活动表
CREATE TABLE IF NOT EXISTS community_activities (
    id INT PRIMARY KEY AUTO_INCREMENT,
    community_id INT NOT NULL COMMENT '社群ID',
    title VARCHAR(200) NOT NULL COMMENT '活动标题',
    description TEXT COMMENT '活动描述',
    cover_image VARCHAR(255) COMMENT '活动封面图片',
    location VARCHAR(200) COMMENT '活动地点',
    start_time DATETIME NOT NULL COMMENT '开始时间',
    end_time DATETIME COMMENT '结束时间',
    max_participants INT DEFAULT 50 COMMENT '最大参与人数',
    current_participants INT DEFAULT 0 COMMENT '当前参与人数',
    status ENUM('upcoming', 'ongoing', 'completed', 'cancelled') DEFAULT 'upcoming' COMMENT '活动状态',
    creator_id INT NOT NULL COMMENT '创建者ID',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (community_id) REFERENCES communities(id) ON DELETE CASCADE,
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_community (community_id),
    INDEX idx_status (status),
    INDEX idx_start_time (start_time),
    INDEX idx_creator (creator_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='社群活动表';

-- 活动报名表
CREATE TABLE IF NOT EXISTS activity_registrations (
    id INT PRIMARY KEY AUTO_INCREMENT,
    activity_id INT NOT NULL COMMENT '活动ID',
    user_id INT NOT NULL COMMENT '用户ID',
    status ENUM('registered', 'attended', 'cancelled') DEFAULT 'registered' COMMENT '报名状态',
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (activity_id) REFERENCES community_activities(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_registration (activity_id, user_id),
    INDEX idx_activity (activity_id),
    INDEX idx_user (user_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='活动报名表';

-- 创建触发器来自动更新社群成员数量
-- 创建触发器来自动更新社群成员数量

CREATE TRIGGER update_community_member_count_insert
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
END;

CREATE TRIGGER update_community_member_count_delete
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
END;

-- 创建触发器来自动更新社群活动数量
CREATE TRIGGER update_community_activity_count_insert
AFTER INSERT ON community_activities
FOR EACH ROW
BEGIN
    UPDATE communities 
    SET activity_count = (
        SELECT COUNT(*) 
        FROM community_activities 
        WHERE community_id = NEW.community_id
    )
    WHERE id = NEW.community_id;
END;

CREATE TRIGGER update_community_activity_count_delete
AFTER DELETE ON community_activities
FOR EACH ROW
BEGIN
    UPDATE communities 
    SET activity_count = (
        SELECT COUNT(*) 
        FROM community_activities 
        WHERE community_id = OLD.community_id
    )
    WHERE id = OLD.community_id;
END;

-- 创建触发器来自动更新活动参与人数
CREATE TRIGGER update_activity_participants_insert
AFTER INSERT ON activity_registrations
FOR EACH ROW
BEGIN
    UPDATE community_activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = NEW.activity_id AND status = 'registered'
    )
    WHERE id = NEW.activity_id;
END;

CREATE TRIGGER update_activity_participants_update
AFTER UPDATE ON activity_registrations
FOR EACH ROW
BEGIN
    UPDATE community_activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = NEW.activity_id AND status = 'registered'
    )
    WHERE id = NEW.activity_id;
END;

CREATE TRIGGER update_activity_participants_delete
AFTER DELETE ON activity_registrations
FOR EACH ROW
BEGIN
    UPDATE community_activities 
    SET current_participants = (
        SELECT COUNT(*) 
        FROM activity_registrations 
        WHERE activity_id = OLD.activity_id AND status = 'registered'
    )
    WHERE id = OLD.activity_id;
END;