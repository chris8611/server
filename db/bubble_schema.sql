-- 泡泡功能相关表结构
USE quyuan_planet;

-- 泡泡动态表
CREATE TABLE IF NOT EXISTS bubbles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL COMMENT '发布用户ID',
    content TEXT NOT NULL COMMENT '泡泡内容',
    images JSON DEFAULT NULL COMMENT '图片URL数组',
    location VARCHAR(200) DEFAULT NULL COMMENT '发布地点',
    visibility ENUM('public', 'friends', 'private') DEFAULT 'public' COMMENT '可见性',
    status ENUM('active', 'deleted') DEFAULT 'active' COMMENT '状态',
    like_count INT DEFAULT 0 COMMENT '点赞数',
    comment_count INT DEFAULT 0 COMMENT '评论数',
    share_count INT DEFAULT 0 COMMENT '分享数',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_user_id (user_id),
    INDEX idx_status (status),
    INDEX idx_visibility (visibility),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='泡泡动态表';

-- 泡泡点赞表
CREATE TABLE IF NOT EXISTS bubble_likes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bubble_id INT NOT NULL COMMENT '泡泡ID',
    user_id INT NOT NULL COMMENT '点赞用户ID',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '点赞时间',
    
    FOREIGN KEY (bubble_id) REFERENCES bubbles(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_like (bubble_id, user_id) COMMENT '同一用户不能重复点赞同一泡泡',
    INDEX idx_bubble_id (bubble_id),
    INDEX idx_user_id (user_id),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='泡泡点赞表';

-- 泡泡评论表
CREATE TABLE IF NOT EXISTS bubble_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bubble_id INT NOT NULL COMMENT '泡泡ID',
    user_id INT NOT NULL COMMENT '评论用户ID',
    parent_id INT DEFAULT NULL COMMENT '父评论ID（用于回复）',
    content TEXT NOT NULL COMMENT '评论内容',
    status ENUM('active', 'deleted') DEFAULT 'active' COMMENT '状态',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '评论时间',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    
    FOREIGN KEY (bubble_id) REFERENCES bubbles(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (parent_id) REFERENCES bubble_comments(id) ON DELETE CASCADE,
    INDEX idx_bubble_id (bubble_id),
    INDEX idx_user_id (user_id),
    INDEX idx_parent_id (parent_id),
    INDEX idx_status (status),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='泡泡评论表';

-- 创建触发器来自动更新泡泡的点赞数和评论数
DELIMITER $$

-- 点赞数触发器
CREATE TRIGGER update_bubble_like_count_on_insert
    AFTER INSERT ON bubble_likes
    FOR EACH ROW
BEGIN
    UPDATE bubbles 
    SET like_count = (
        SELECT COUNT(*) 
        FROM bubble_likes 
        WHERE bubble_id = NEW.bubble_id
    )
    WHERE id = NEW.bubble_id;
END$$

CREATE TRIGGER update_bubble_like_count_on_delete
    AFTER DELETE ON bubble_likes
    FOR EACH ROW
BEGIN
    UPDATE bubbles 
    SET like_count = (
        SELECT COUNT(*) 
        FROM bubble_likes 
        WHERE bubble_id = OLD.bubble_id
    )
    WHERE id = OLD.bubble_id;
END$$

-- 评论数触发器
CREATE TRIGGER update_bubble_comment_count_on_insert
    AFTER INSERT ON bubble_comments
    FOR EACH ROW
BEGIN
    UPDATE bubbles 
    SET comment_count = (
        SELECT COUNT(*) 
        FROM bubble_comments 
        WHERE bubble_id = NEW.bubble_id AND status = 'active'
    )
    WHERE id = NEW.bubble_id;
END$$

CREATE TRIGGER update_bubble_comment_count_on_delete
    AFTER DELETE ON bubble_comments
    FOR EACH ROW
BEGIN
    UPDATE bubbles 
    SET comment_count = (
        SELECT COUNT(*) 
        FROM bubble_comments 
        WHERE bubble_id = OLD.bubble_id AND status = 'active'
    )
    WHERE id = OLD.bubble_id;
END$$

CREATE TRIGGER update_bubble_comment_count_on_update
    AFTER UPDATE ON bubble_comments
    FOR EACH ROW
BEGIN
    UPDATE bubbles 
    SET comment_count = (
        SELECT COUNT(*) 
        FROM bubble_comments 
        WHERE bubble_id = NEW.bubble_id AND status = 'active'
    )
    WHERE id = NEW.bubble_id;
END$$

DELIMITER ;