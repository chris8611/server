const fs = require('fs');
const path = require('path');
const express = require('express');
const axios = require('axios');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const PORT = process.env.PORT || 3000;
const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_PORT = parseInt(process.env.DB_PORT || '3306', 10);
const DB_USER = process.env.DB_USER || 'root';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'quyuan_planet';
const JWT_SECRET = process.env.JWT_SECRET || 'default_secret_key';
const AUTO_INIT = (process.env.AUTO_INIT || 'true') === 'true';
const AUTO_SEED = (process.env.AUTO_SEED || 'false') === 'true';
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

let pool = null;

// 死锁重试函数
async function retryOnDeadlock(operation, maxRetries = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (error.code === 'ER_LOCK_DEADLOCK' && attempt < maxRetries) {
        console.log(`死锁检测到，第 ${attempt} 次重试...`);
        // 随机延迟 50-200ms 后重试
        await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 150));
        continue;
      }
      throw error;
    }
  }
}

// 校验远程图片URL是否可用（HTTP 200）
async function validateImageUrl(url, timeoutMs = 2500) {
  try {
    const res = await axios.head(url, { timeout: timeoutMs, maxRedirects: 3 });
    return res.status >= 200 && res.status < 300;
  } catch (e) {
    return false;
  }
}

// 为学生用户批量分配已校验通过的 Unsplash 头像直链
async function assignValidAvatars(dbPool) {
  const fallback = `${BASE_URL}/frontend/images/default-avatar.svg`;
  const candidates = [
    'https://images.unsplash.com/photo-1502685104226-ee32379fefbe?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1502791451862-9b983f02a7f9?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1546525848-3ce03ca516f6?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1548946526-f69e2424cf11?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1552055569-84c0d4e2f9f7?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1552374196-c4e7ffc6e126?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1544723795-3fb6469f5b39?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1541534401786-1114a25f3b1f?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1544005314-84f02d9b16c0?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1519345182560-3f2917c472ef?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1527980965255-d3b1178e8cd0?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1511289180175-8fbe98b3ab92?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1ddcefd8aa?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1520813792240-65a7fbdaf0b6?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1520974735194-8d2b1f52f62a?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1544725176-7c40e5a2c9f0?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1494883759339-0d8e9ea1d4ae?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1539572110563-4d5b1ade6471?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1544005313-94ddf0286df2?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1520972319436-1c1a5a4cd4d5?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1544025162-4b1f0b117180?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1546111332-89a4b4a1b1c8?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1545992336-d1eebf094d3b?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1517423440428-a5a00c0c1f24?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80'
  ];

  // 先校验候选URL列表
  const validUrls = [];
  for (const url of candidates) {
    // 为了避免一次性并发过多，逐个校验更稳妥
    // 如果需要更快可以改为 Promise.all 限流并发
    // 但这里按稳妥方式实现
    // eslint-disable-next-line no-await-in-loop
    const ok = await validateImageUrl(url);
    if (ok) validUrls.push(url);
  }

  // 查询学生用户列表
  const [users] = await dbPool.query("SELECT id, username FROM users WHERE username LIKE 'student%' ORDER BY username ASC");
  let idx = 0;
  for (const u of users) {
    const nextUrl = validUrls[idx] || fallback;
    idx = (idx + 1) % validUrls.length;
    // 更新头像链接
    // eslint-disable-next-line no-await-in-loop
    await dbPool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [nextUrl, u.id]);
  }
}

// 清空并重置社群表为20条，插入前校验图片链接是否可用
async function reseedCommunities20(dbPool) {
  const fallbackCover = `${BASE_URL}/frontend/images/qyh.jpg`;
  const fallbackAvatar = `${BASE_URL}/frontend/images/default-avatar.svg`;

  const coverCandidates = [
    'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1519681393784-d120267933ba?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1504196606672-aef5c9cefc92?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1519389950473-47ba0277781c?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1511671782779-c97d3f5d24f0?ixlib=rb-4.0.3&auto=format&fit=crop&crop=center&w=800&h=400&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1520972319436-1c1a5a4cd4d5?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1544025162-4b1f0b117180?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1546111332-89a4b4a1b1c8?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1545992336-d1eebf094d3b?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=800&h=400&fit=crop&crop=center&q=80',
    'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&h=400&fit=crop&crop=center&q=80'
  ];

  const avatarCandidates = [
    'https://images.unsplash.com/photo-1502685104226-ee32379fefbe?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1502791451862-9b983f02a7f9?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1546525848-3ce03ca516f6?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1548946526-f69e2424cf11?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80',
    'https://images.unsplash.com/photo-1552055569-84c0d4e2f9f7?ixlib=rb-4.0.3&auto=format&crop=faces&fit=crop&w=256&h=256&q=80'
  ];

  // 校验图片URL
  const validCoverUrls = [];
  for (const url of coverCandidates) {
    // eslint-disable-next-line no-await-in-loop
    const ok = await validateImageUrl(url);
    if (ok) validCoverUrls.push(url);
  }
  if (validCoverUrls.length === 0) validCoverUrls.push(fallbackCover);

  const validAvatarUrls = [];
  for (const url of avatarCandidates) {
    // eslint-disable-next-line no-await-in-loop
    const ok = await validateImageUrl(url);
    if (ok) validAvatarUrls.push(url);
  }
  if (validAvatarUrls.length === 0) validAvatarUrls.push(fallbackAvatar);

  // 选择20个创建者用户（如不足则循环使用）
  const [users] = await dbPool.query("SELECT id, username FROM users ORDER BY id ASC LIMIT 20");
  if (!users || users.length === 0) throw new Error('没有可用的用户作为创建者');

  // 清空社群相关数据（级联删除成员与活动）
  await dbPool.query('DELETE FROM communities');

  const communityDefs = [
    { name: '前端开发者', category: '技术' },
    { name: '后端工程实践', category: '技术' },
    { name: '校园摄影圈', category: '摄影' },
    { name: '跑步俱乐部', category: '运动' },
    { name: '读书交流社群', category: '读书' },
    { name: '旅行分享社群', category: '旅行' },
    { name: '音乐爱好者社群', category: '音乐' },
    { name: '美食制作社', category: '美食' },
    { name: 'AI学习小组', category: '学习' },
    { name: '产品设计社', category: '设计' },
    { name: '篮球兴趣组', category: '运动' },
    { name: '健身打卡社', category: '运动' },
    { name: '英语口语角', category: '学习' },
    { name: '吉他弹唱社', category: '音乐' },
    { name: 'Python技术分享', category: '技术' },
    { name: '摄影后期交流', category: '摄影' },
    { name: '飞盘俱乐部', category: '运动' },
    { name: '电影放映社', category: '文化' },
    { name: '创业交流社', category: '商业' },
    { name: '插画练习组', category: '艺术' }
  ];

  const descriptions = {
    技术: '专注工程实践与技术交流，分享经验与最佳实践。',
    摄影: '器材交流、拍摄约拍与后期分享，记录美好瞬间。',
    运动: '夜跑打卡、配速训练与体能提升，互相监督共同进步。',
    读书: '主题阅读与分享，拓展视野与思辨，在阅读中成长。',
    旅行: '分享旅行攻略与路线设计，结伴探索自然与人文。',
    音乐: '乐器练习、编曲与合奏排练，寻找同好一起玩音乐。',
    美食: '厨艺交流、烘焙分享与校园美食探店，快乐加倍。',
    学习: '共同学习、打卡与互助提升，构建积极学习氛围。',
    设计: '讨论设计理念与工具实践，交流作品与灵感。',
    文化: '电影与人文主题交流，记录心动与思考。',
    商业: '创业心得与项目交流，连接资源与合作机会。',
    艺术: '插画练习与作品分享，交流技法与创意。'
  };

  for (let i = 0; i < 20; i++) {
    const def = communityDefs[i % communityDefs.length];
    const name = def.name + (i >= communityDefs.length ? ` ${i - communityDefs.length + 1}` : '');
    const category = def.category;
    const description = descriptions[category] || '一起交流与成长。';
    const cover = validCoverUrls[i % validCoverUrls.length] || fallbackCover;
    const avatar = validAvatarUrls[i % validAvatarUrls.length] || fallbackAvatar;
    const rating = 4.5 + Math.round((Math.random() * 5)) / 10; // 4.5~5.0
    const creatorId = users[i % users.length].id;

    // 插入社群记录（避免重复：清空后仅插入唯一名称）
    await dbPool.query(
      'INSERT INTO communities (name, description, cover_image, avatar_url, category, rating, status, creator_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, description, cover, avatar, category, rating, 'active', creatorId]
    );
  }
}

async function initDatabase() {
  try {
    // 1) 以管理连接创建数据库
    const adminConn = await mysql.createConnection({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      multipleStatements: true,
    });
    await adminConn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await adminConn.end();

    // 2) 创建Pool并执行schema
    pool = mysql.createPool({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      multipleStatements: true,
    });

    // 读取并分割schema.sql，分别执行表结构和触发器
    const schemaSql = fs.readFileSync(path.resolve(__dirname, '../db/schema.sql'), 'utf8');
    
    // 分割SQL语句，分别处理表结构和触发器
    const sqlParts = schemaSql.split('-- 创建触发器来自动更新活动参与人数');
    
    // 执行表结构部分
    if (sqlParts[0]) {
      await pool.query(sqlParts[0]);
    }
    
    // 如果有触发器部分，单独处理
    if (sqlParts[1]) {
      const triggerSql = sqlParts[1]
        .replace(/DELIMITER \$\$/g, '')
        .replace(/DELIMITER ;/g, '')
        .replace(/\$\$/g, ';');
      
      // 分割每个触发器并单独执行，使用DROP IF EXISTS避免重复创建
      const triggers = triggerSql.split(/CREATE TRIGGER/).filter(t => t.trim());
      for (const trigger of triggers) {
        if (trigger.trim()) {
          const triggerName = trigger.trim().split(/\s+/)[0];
          try {
            await pool.query(`DROP TRIGGER IF EXISTS ${triggerName}`);
            await pool.query('CREATE TRIGGER' + trigger);
          } catch (triggerErr) {
            console.log(`[DB] 触发器 ${triggerName} 创建跳过:`, triggerErr.message);
          }
        }
      }
    }

    // 执行泡泡功能相关的表结构
    try {
      const bubbleSchemaSql = fs.readFileSync(path.resolve(__dirname, '../db/bubble_schema.sql'), 'utf8');
      
      // 分割SQL语句，分别处理表结构和触发器
      const bubbleSqlParts = bubbleSchemaSql.split('-- 创建触发器来自动更新泡泡的点赞数和评论数');
      
      // 执行表结构部分
      if (bubbleSqlParts[0]) {
        await pool.query(bubbleSqlParts[0]);
      }
      
      // 如果有触发器部分，单独处理
      if (bubbleSqlParts[1]) {
        const bubbleTriggerSql = bubbleSqlParts[1]
          .replace(/DELIMITER \$\$/g, '')
          .replace(/DELIMITER ;/g, '')
          .replace(/\$\$/g, ';');
        
        // 分割每个触发器并单独执行
        const triggerStatements = bubbleTriggerSql.split(/(?=CREATE TRIGGER)/i).filter(t => t.trim());
        for (const triggerStatement of triggerStatements) {
          const trimmedStatement = triggerStatement.trim();
          if (trimmedStatement && trimmedStatement.startsWith('CREATE TRIGGER')) {
            // 提取触发器名称
            const triggerNameMatch = trimmedStatement.match(/CREATE TRIGGER\s+(\w+)/i);
            if (triggerNameMatch) {
              const triggerName = triggerNameMatch[1];
              try {
                await pool.query(`DROP TRIGGER IF EXISTS ${triggerName}`);
                await pool.query(trimmedStatement);
                console.log(`[DB] 泡泡触发器 ${triggerName} 创建成功`);
              } catch (triggerErr) {
                console.log(`[DB] 泡泡触发器 ${triggerName} 创建跳过:`, triggerErr.message);
              }
            }
          }
        }
      }
      
      console.log('[DB] 泡泡功能表结构初始化完成');
    } catch (bubbleErr) {
      console.log('[DB] 泡泡功能表结构初始化跳过:', bubbleErr.message);
    }

    if (AUTO_SEED) {
      const seedSql = fs.readFileSync(path.resolve(__dirname, '../db/seed.sql'), 'utf8');
      await pool.query(seedSql);
    }

    // 添加测试泡泡数据
    try {
      const testBubblesSql = fs.readFileSync(path.resolve(__dirname, '../db/test_bubbles.sql'), 'utf8');
      await pool.query(testBubblesSql);
      console.log('[DB] 测试泡泡数据初始化完成');
    } catch (testErr) {
      console.log('[DB] 测试泡泡数据初始化跳过:', testErr.message);
    }

    // 校验并重新为学生用户分配可用头像URL
    try {
      await assignValidAvatars(pool);
      console.log('[DB] 学生用户头像校验并重新分配完成');
    } catch (avatarErr) {
      console.log('[DB] 学生用户头像校验跳过:', avatarErr.message);
    }

    // 更新泡泡表结构，添加审核功能
    try {
      const updateBubbleSchemaSql = fs.readFileSync(path.resolve(__dirname, '../db/update_bubble_schema.sql'), 'utf8');
      await pool.query(updateBubbleSchemaSql);
      console.log('[DB] 泡泡表结构更新完成');
    } catch (updateErr) {
      console.log('[DB] 泡泡表结构更新跳过:', updateErr.message);
    }

    // 初始化社群功能表结构
    try {
      const communitySchemaSql = fs.readFileSync(path.resolve(__dirname, '../db/community_schema.sql'), 'utf8');
      await pool.query(communitySchemaSql);
      console.log('[DB] 社群功能表结构初始化完成');
    } catch (communityErr) {
      console.log('[DB] 社群功能表结构初始化跳过:', communityErr.message);
    }

    // 添加社群测试数据
    try {
      const communitySeedSql = fs.readFileSync(path.resolve(__dirname, '../db/community_seed.sql'), 'utf8');
      await pool.query(communitySeedSql);
      console.log('[DB] 社群测试数据初始化完成');
    } catch (seedErr) {
      console.log('[DB] 社群测试数据初始化跳过:', seedErr.message);
    }

    // 按需求重置社群为20条，校验图片链接后插入
    try {
      await reseedCommunities20(pool);
      console.log('[DB] 社群20条数据重置完成');
    } catch (reseedErr) {
      console.log('[DB] 社群20条数据重置跳过:', reseedErr.message);
    }

    console.log('[DB] 初始化完成');
  } catch (err) {
    console.error('[DB] 初始化失败:', err.message);
    // 保持服务可启动，接口返回503
    pool = null;
  }
}

const app = express();
app.use(cors());
app.use(express.json());

// 创建uploads目录
const uploadsDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置multer用于文件上传
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // 生成唯一文件名：时间戳 + 随机数 + 原始扩展名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'avatar-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB限制
  },
  fileFilter: function (req, file, cb) {
    // 只允许图片文件
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'));
    }
  }
});

// 配置活动图片上传（支持多张图片）
const activityImageStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // 生成唯一文件名：时间戳 + 随机数 + 原始扩展名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'activity-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// 代理微信文章，便于在 WebView 中同源加载
app.get('/proxy/wechat', async (req, res) => {
  try {
    const target = req.query.url;
    if (!target) {
      return res.status(400).send('缺少 url 参数');
    }
    let u;
    try {
      u = new URL(target);
    } catch (e) {
      return res.status(400).send('url 参数无效');
    }
    // 安全白名单：仅允许 mp.weixin.qq.com
    if (u.hostname !== 'mp.weixin.qq.com') {
      return res.status(403).send('仅允许代理 mp.weixin.qq.com 域名');
    }
    const resp = await axios.get(u.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9'
      },
      timeout: 15000,
      // 跟随重定向
      maxRedirects: 5,
      responseType: 'text'
    });
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.send(resp.data);
  } catch (err) {
    console.error('[Proxy] wechat error:', err.message);
    res.status(502).send('代理失败：' + err.message);
  }
});

const uploadActivityImages = multer({
  storage: activityImageStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB限制
    files: 10 // 最多10张图片
  },
  fileFilter: function (req, file, cb) {
    // 只允许图片文件
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'));
    }
  }
});

// 静态文件服务 - 提供上传的头像访问
app.use('/uploads', express.static(uploadsDir));

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ ok: true, db: !!pool });
});

// 用户注册
app.post('/api/auth/register', async (req, res) => {
  if (!requireDB(res)) return;
  
  const { username, email, password, nickname } = req.body;
  
  // 基本验证
  if (!username || !email || !password) {
    return res.status(400).json({ error: '用户名、邮箱和密码不能为空' });
  }
  
  if (password.length < 6) {
    return res.status(400).json({ error: '密码长度至少6位' });
  }
  
  try {
    // 检查用户名和邮箱是否已存在
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    
    if (existingUsers.length > 0) {
      return res.status(409).json({ error: '用户名或邮箱已存在' });
    }
    
    // 加密密码
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    
    // 插入新用户
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, nickname) VALUES (?, ?, ?, ?)',
      [username, email, passwordHash, nickname || username]
    );
    
    const userId = result.insertId;
    
    // 生成JWT token
    const token = jwt.sign(
      { userId, username, email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    // 存储会话
    const tokenHash = await bcrypt.hash(token, 5);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7天后过期
    
    await pool.query(
      'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [userId, tokenHash, expiresAt]
    );
    
    res.status(201).json({
      success: true,
      message: '注册成功',
      token,
      user: {
        id: userId,
        username,
        email,
        nickname: nickname || username
      }
    });
    
  } catch (err) {
    console.error('注册错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 用户注册
app.post('/api/auth/register', async (req, res) => {
  if (!requireDB(res)) return;
  
  const { username, email, password, nickname } = req.body;
  
  // 基本验证
  if (!username || !email || !password || !nickname) {
    return res.status(400).json({ error: '所有字段都是必填的' });
  }
  
  // 用户名验证
  if (username.length < 3) {
    return res.status(400).json({ error: '用户名至少需要3个字符' });
  }
  
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({ error: '用户名只能包含字母、数字和下划线' });
  }
  
  // 邮箱验证
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: '请输入有效的邮箱地址' });
  }
  
  // 密码验证
  if (password.length < 6) {
    return res.status(400).json({ error: '密码至少需要6个字符' });
  }
  
  // 昵称验证
  if (nickname.length < 2) {
    return res.status(400).json({ error: '昵称至少需要2个字符' });
  }
  
  try {
    // 检查用户名是否已存在
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    
    if (existingUsers.length > 0) {
      return res.status(409).json({ error: '用户名或邮箱已存在' });
    }
    
    // 加密密码
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    
    // 插入新用户
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, nickname, points, grade, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)',
      [username, email, passwordHash, nickname, 0, 1, true]
    );
    
    const userId = result.insertId;
    
    res.status(201).json({
      success: true,
      message: '注册成功',
      user: {
        id: userId,
        username,
        email,
        nickname,
        points: 0,
        grade: 1
      }
    });
    
  } catch (err) {
    console.error('注册错误:', err);
    
    // 检查是否是重复键错误
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '用户名或邮箱已存在' });
    }
    
    res.status(500).json({ error: '服务器错误' });
  }
});

// 用户登录
app.post('/api/auth/login', async (req, res) => {
  if (!requireDB(res)) return;
  
  const { username, password } = req.body;
  
  // 基本验证
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }
  
  try {
    // 查找用户（支持用户名或邮箱登录）
    const [users] = await pool.query(
      'SELECT id, username, email, password_hash, nickname, avatar_url, location, grade, points, role, is_active FROM users WHERE username = ? OR email = ?',
      [username, username]
    );
    
    if (users.length === 0) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    const user = users[0];
    
    // 检查账户是否激活
    if (!user.is_active) {
      return res.status(401).json({ error: '账户已被禁用' });
    }
    
    // 验证密码
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: '用户名或密码错误' });
    }
    
    // 生成JWT token
    const token = jwt.sign(
      { userId: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    // 存储会话
    const tokenHash = await bcrypt.hash(token, 5);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7天后过期
    
    await pool.query(
      'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [user.id, tokenHash, expiresAt]
    );
    
    // 更新最后登录时间
    await pool.query(
      'UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
      [user.id]
    );
    
    // 返回用户信息（不包含密码）
    const { password_hash, ...userInfo } = user;
    
    res.json({
      success: true,
      message: '登录成功',
      token,
      user: userInfo
    });
    
  } catch (err) {
    console.error('登录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 重置密码（按手机号，即用户名）为默认值 123456，无需验证码
app.post('/api/auth/reset-password', async (req, res) => {
  if (!requireDB(res)) return;

  const { phone, username, newPassword } = req.body || {};
  const loginName = phone || username;

  if (!loginName) {
    return res.status(400).json({ error: '请输入手机号' });
  }

  // 简单密码校验（用户自定义）
  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ error: '请提供长度至少为6位的新密码' });
  }

  try {
    // 查找用户（手机号即用户名）
    const [users] = await pool.query(
      'SELECT id FROM users WHERE username = ? LIMIT 1',
      [loginName]
    );

    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }

    const userId = users[0].id;

    // 设置为用户提供的新密码
    const passwordHash = await bcrypt.hash(newPassword, 10);

    await pool.query(
      'UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [passwordHash, userId]
    );

    // 删除已有会话，确保用户用新密码重新登录
    await pool.query('DELETE FROM user_sessions WHERE user_id = ?', [userId]);

    return res.json({
      success: true,
      message: '密码已更新，请使用新密码登录'
    });
  } catch (err) {
    console.error('重置密码错误:', err);
    return res.status(500).json({ error: '服务器错误' });
  }
});

// JWT验证中间件
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ error: '访问令牌缺失' });
  }
  
  jwt.verify(token, JWT_SECRET, async (err, decoded) => {
    if (err) {
      return res.status(403).json({ error: '访问令牌无效' });
    }
    
    // 检查会话是否存在且未过期
    try {
      const [sessions] = await pool.query(
        'SELECT id FROM user_sessions WHERE user_id = ? AND expires_at > NOW()',
        [decoded.userId]
      );
      
      if (sessions.length === 0) {
        return res.status(403).json({ error: '会话已过期' });
      }
      
      // 获取用户完整信息，包括角色
      const [users] = await pool.query(
        'SELECT id, username, email, role, is_active FROM users WHERE id = ?',
        [decoded.userId]
      );
      
      if (users.length === 0) {
        return res.status(403).json({ error: '用户不存在' });
      }
      
      req.user = {
        ...decoded,
        ...users[0]
      };
      next();
    } catch (dbErr) {
      console.error('会话验证错误:', dbErr);
      return res.status(500).json({ error: '服务器错误' });
    }
  });
}

// 管理员权限验证中间件
function authenticateAdmin(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: '访问令牌缺失' });
  }

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      return res.status(403).json({ error: '访问令牌无效' });
    }
    
    try {
      // 查询用户角色和完整信息
      const [users] = await pool.query('SELECT id, username, email, role FROM users WHERE id = ?', [user.userId]);
      
      if (users.length === 0 || users[0].role !== 'admin') {
        return res.status(403).json({ error: '需要管理员权限' });
      }
      
      // 设置完整的用户信息
      req.user = {
        id: users[0].id,
        userId: users[0].id,
        username: users[0].username,
        email: users[0].email,
        role: users[0].role
      };
      next();
    } catch (error) {
      console.error('管理员权限验证错误:', error);
      return res.status(500).json({ error: '服务器错误' });
    }
  });
}

// 验证JWT token
app.get('/api/auth/verify', authenticateToken, (req, res) => {
  // 如果能到达这里，说明token验证通过
  res.json({
    success: true,
    message: 'Token有效',
    user: req.user
  });
});

// 获取用户信息
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const [users] = await pool.query(
      'SELECT id, username, email, nickname, avatar_url, location, grade, points, created_at, last_login_at FROM users WHERE id = ?',
      [req.user.userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json({
      success: true,
      user: users[0]
    });
  } catch (error) {
    console.error('获取用户信息错误:', error);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新用户信息
app.put('/api/user/profile', authenticateToken, upload.single('avatar'), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { nickname } = req.body;
    const userId = req.user.userId;
    
    // 验证昵称
    if (!nickname || nickname.trim().length < 2 || nickname.trim().length > 20) {
      return res.status(400).json({ 
        success: false, 
        message: '昵称长度应为2-20个字符' 
      });
    }
    
    // 准备更新数据
    let updateFields = [];
    let updateValues = [];
    
    // 更新昵称
    updateFields.push('nickname = ?');
    updateValues.push(nickname.trim());
    
    // 处理头像上传
    let avatarUrl = null;
    if (req.file) {
      // 只存储相对路径，不包含BASE_URL
      avatarUrl = `/uploads/${req.file.filename}`;
      updateFields.push('avatar_url = ?');
      updateValues.push(avatarUrl);
      
      // 删除旧头像文件（如果存在且不是默认头像）
      try {
        const [oldUser] = await pool.query('SELECT avatar_url FROM users WHERE id = ?', [userId]);
        if (oldUser.length > 0 && oldUser[0].avatar_url) {
          const oldAvatarUrl = oldUser[0].avatar_url;
          if (oldAvatarUrl.includes('/uploads/')) {
            const oldFilename = path.basename(oldAvatarUrl);
            const oldFilePath = path.join(uploadsDir, oldFilename);
            if (fs.existsSync(oldFilePath)) {
              fs.unlinkSync(oldFilePath);
            }
          }
        }
      } catch (error) {
        console.error('删除旧头像文件失败:', error);
        // 不影响主流程，继续执行
      }
    }
    
    // 执行更新
    updateValues.push(userId);
    const updateSql = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    
    await pool.query(updateSql, updateValues);
    
    res.json({
      success: true,
      message: '用户信息更新成功',
      avatarUrl: avatarUrl
    });
    
  } catch (error) {
    console.error('更新用户信息错误:', error);
    
    // 如果上传了文件但更新失败，删除已上传的文件
    if (req.file) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (unlinkError) {
        console.error('删除上传文件失败:', unlinkError);
      }
    }
    
    res.status(500).json({ 
      success: false, 
      message: '服务器错误，请稍后重试' 
    });
  }
});

// 用户登出
app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    // 删除用户的所有会话
    await pool.query('DELETE FROM user_sessions WHERE user_id = ?', [req.user.userId]);
    
    res.json({
      success: true,
      message: '登出成功'
    });
    
  } catch (err) {
    console.error('登出错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 列出所有社群
// 获取社群排行榜（前3名）
app.get('/api/communities/ranking', async (req, res) => {
  if (!requireDB(res)) return;
  try {
    const [rows] = await pool.query(`
      SELECT c.*, 
             (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS members_count,
             (SELECT COUNT(*) FROM community_activities ca WHERE ca.community_id = c.id) AS activity_count
      FROM communities c 
      ORDER BY activity_count DESC, members_count DESC 
      LIMIT 3
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 获取用户加入的社群
app.get('/api/user/communities', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  try {
    const [rows] = await pool.query(`
      SELECT c.*, 
             (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS member_count,
             (SELECT COUNT(*) FROM community_activities ca WHERE ca.community_id = c.id) AS activity_count,
             cm.joined_at
      FROM communities c
      INNER JOIN community_members cm ON c.id = cm.community_id
      WHERE cm.user_id = ?
      ORDER BY c.created_at DESC
    `, [req.user.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 发现社群（推荐社群）
app.get('/api/communities/discover', async (req, res) => {
  if (!requireDB(res)) return;
  try {
    let userId = null;
    
    // 尝试从token获取用户ID，但不强制登录
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.id;
      } catch (err) {
        // Token无效，继续执行但不过滤用户已加入的社群
      }
    }
    
    let query = `
      SELECT c.*, 
             (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS members_count
      FROM communities c
    `;
    let params = [];
    
    if (userId) {
      query += `
        WHERE c.id NOT IN (
          SELECT community_id FROM community_members WHERE user_id = ?
        )
      `;
      params.push(userId);
    }
    
    query += ` ORDER BY members_count DESC LIMIT 10`;
    
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/communities', async (req, res) => {
  if (!requireDB(res)) return;
  try {
    const [rows] = await pool.query(
      'SELECT c.*, (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS members_count FROM communities c ORDER BY c.created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

function requireDB(res) {
  if (!pool) {
    res.status(503).json({ error: 'Database not initialized' });
    return false;
  }
  return true;
}

// 获取社群详情
app.get('/api/communities/:id', async (req, res) => {
  if (!requireDB(res)) return;
  const id = parseInt(req.params.id, 10);
  try {
    const [commRows] = await pool.query('SELECT * FROM communities WHERE id = ?', [id]);
    if (commRows.length === 0) return res.status(404).json({ error: 'Community not found' });
    const community = commRows[0];

    const [[members]] = await pool.query('SELECT COUNT(*) AS count FROM community_members WHERE community_id = ?', [id]);
    const [[upcoming]] = await pool.query('SELECT COUNT(*) AS count FROM community_activities WHERE community_id = ? AND status = "upcoming" AND start_time >= NOW()', [id]);
    const [[past]] = await pool.query('SELECT COUNT(*) AS count FROM community_activities WHERE community_id = ? AND (status = "completed" OR status = "cancelled" OR (end_time IS NOT NULL AND end_time < NOW()) OR start_time < NOW())', [id]);

    res.json({
      ...community,
      stats: {
        members: members.count,
        upcoming_activities: upcoming.count,
        past_activities: past.count,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 获取社群的活动列表（status=upcoming|past，可选）
app.get('/api/communities/:id/activities', async (req, res) => {
  if (!requireDB(res)) return;
  const id = parseInt(req.params.id, 10);
  const { status } = req.query;
  try {
    let sql = 'SELECT * FROM community_activities WHERE community_id = ?';
    const params = [id];
    if (status === 'upcoming') {
      sql += ' AND status = "upcoming" AND start_time >= NOW() ORDER BY start_time ASC';
    } else if (status === 'past') {
      sql += ' AND (status = "completed" OR status = "cancelled" OR (end_time IS NOT NULL AND end_time < NOW()) OR start_time < NOW()) ORDER BY start_time DESC';
    } else {
      sql += ' ORDER BY start_time DESC';
    }
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// 检查用户是否已加入社群
app.get('/api/communities/:id/membership', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  const communityId = parseInt(req.params.id, 10);
  const userId = req.user.userId;
  
  try {
    const [member] = await pool.query(
      'SELECT id, role, joined_at FROM community_members WHERE community_id = ? AND user_id = ?',
      [communityId, userId]
    );
    
    res.json({
      success: true,
      is_member: member.length > 0,
      membership: member.length > 0 ? member[0] : null
    });
    
  } catch (err) {
    console.error('检查社群成员状态错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 加入社群
app.post('/api/communities/:id/join', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  const communityId = parseInt(req.params.id, 10);
  const userId = req.user.userId;
  
  try {
    // 检查社群是否存在
    const [community] = await pool.query('SELECT id, name FROM communities WHERE id = ?', [communityId]);
    if (community.length === 0) {
      return res.status(404).json({ error: '社群不存在' });
    }
    
    // 检查是否已经是成员
    const [existingMember] = await pool.query(
      'SELECT id FROM community_members WHERE community_id = ? AND user_id = ?',
      [communityId, userId]
    );
    
    if (existingMember.length > 0) {
      return res.status(400).json({ error: '您已经是该社群的成员' });
    }
    
    // 加入社群
    await pool.query(
      'INSERT INTO community_members (community_id, user_id, role) VALUES (?, ?, "member")',
      [communityId, userId]
    );
    
    res.json({ 
      success: true,
      message: `成功加入社群：${community[0].name}` 
    });
    
  } catch (err) {
    console.error('加入社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 退出社群
app.delete('/api/communities/:id/join', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  const communityId = parseInt(req.params.id, 10);
  const userId = req.user.userId;
  
  try {
    // 检查是否是社群成员
    const [member] = await pool.query(
      'SELECT id FROM community_members WHERE community_id = ? AND user_id = ?',
      [communityId, userId]
    );
    
    if (member.length === 0) {
      return res.status(400).json({ error: '您不是该社群的成员' });
    }
    
    // 退出社群
    const result = await pool.query(
      'DELETE FROM community_members WHERE community_id = ? AND user_id = ?', 
      [communityId, userId]
    );
    
    if (result[0].affectedRows > 0) {
      res.json({ 
        success: true,
        message: '成功退出社群' 
      });
    } else {
      res.status(400).json({ error: '退出社群失败' });
    }
    
  } catch (err) {
    console.error('退出社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 退出社群 (新的API端点)
app.post('/api/communities/:id/leave', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  const communityId = parseInt(req.params.id, 10);
  const userId = req.user.userId;
  
  try {
    // 检查是否是社群成员
    const [member] = await pool.query(
      'SELECT id FROM community_members WHERE community_id = ? AND user_id = ?',
      [communityId, userId]
    );
    
    if (member.length === 0) {
      return res.status(400).json({ error: '您不是该社群的成员' });
    }
    
    // 退出社群
    const result = await pool.query(
      'DELETE FROM community_members WHERE community_id = ? AND user_id = ?', 
      [communityId, userId]
    );
    
    if (result[0].affectedRows > 0) {
      res.json({ 
        success: true,
        message: '成功退出社群' 
      });
    } else {
      res.status(400).json({ error: '退出社群失败' });
    }
    
  } catch (err) {
    console.error('退出社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 用户管理API ====================

// 获取仪表盘统计数据（管理员功能）
app.get('/api/admin/stats', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    // 获取用户总数
    const [userCountResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM users'
    );
    const userCount = userCountResult[0].total;

    // 获取活动总数
    const [activityCountResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM activities'
    );
    const activityCount = activityCountResult[0].total;

    // 获取社群总数（暂时设为0，因为还没有社群表）
    const communityCount = 0;

    // 计算活跃度（这里简单计算为有报名记录的用户比例）
    const [activeUsersResult] = await pool.execute(
      'SELECT COUNT(DISTINCT user_id) as active FROM activity_registrations WHERE status = "confirmed"'
    );
    const activeUsers = activeUsersResult[0].active;
    const activityRate = userCount > 0 ? Math.round((activeUsers / userCount) * 100) : 0;

    res.json({
      success: true,
      data: {
        userCount,
        activityCount,
        communityCount,
        activityRate: `${activityRate}%`
      }
    });
  } catch (error) {
    console.error('获取统计数据失败:', error);
    res.status(500).json({
      success: false,
      error: '获取统计数据失败'
    });
  }
});

// 获取最近活动（管理员功能）
app.get('/api/admin/recent-activities', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const [activities] = await pool.execute(`
      SELECT 
        a.id,
        a.title,
        a.created_at,
        a.current_participants,
        a.max_participants,
        a.activity_time,
        a.status
      FROM activities a
      ORDER BY a.created_at DESC
      LIMIT 3
    `);

    res.json({
      success: true,
      data: activities
    });
  } catch (error) {
    console.error('获取最近活动失败:', error);
    res.status(500).json({
      success: false,
      error: '获取最近活动失败'
    });
  }
});

// 获取用户列表（管理员功能）
app.get('/api/admin/users', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const search = req.query.search || '';
    const offset = (page - 1) * limit;
    
    let whereClause = '';
    let queryParams = [];
    
    if (search) {
      whereClause = 'WHERE username LIKE ? OR email LIKE ? OR nickname LIKE ?';
      const searchPattern = `%${search}%`;
      queryParams = [searchPattern, searchPattern, searchPattern];
    }
    
    // 获取用户列表
    const [users] = await pool.query(
      `SELECT id, username, email, nickname, avatar_url, location, grade, bio, points, role, is_active, created_at, updated_at, last_login_at 
       FROM users ${whereClause} 
       ORDER BY 
         CASE WHEN role = 'admin' THEN 0 ELSE 1 END,
         created_at ASC
       LIMIT ? OFFSET ?`,
      [...queryParams, limit, offset]
    );
    
    // 获取总数
    const [countResult] = await pool.query(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      queryParams
    );
    
    const total = countResult[0].total;
    const totalPages = Math.ceil(total / limit);
    
    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1
        }
      }
    });
    
  } catch (err) {
    console.error('获取用户列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取当前用户资料（需要登录）
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    
    const [users] = await pool.query(
      'SELECT id, username, email, nickname, avatar_url, location, grade, bio, points, is_active, created_at, updated_at, last_login_at FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json({
      success: true,
      data: users[0]
    });
    
  } catch (err) {
    console.error('获取用户资料错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户积分信息
app.get('/api/user/points', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    
    // 获取用户当前积分
    const [users] = await pool.query(
      'SELECT points FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    // 获取积分记录
    const [records] = await pool.query(
      'SELECT points, type, description, created_at FROM point_records WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [userId]
    );
    
    res.json({
      success: true,
      data: {
        totalPoints: users[0].points,
        records: records
      }
    });
    
  } catch (err) {
    console.error('获取积分信息错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户成长记录
app.get('/api/user/growth', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    const { type, limit = 50 } = req.query;
    
    let whereClause = 'WHERE user_id = ?';
    let params = [userId];
    
    if (type && ['activity', 'community', 'achievement'].includes(type)) {
      whereClause += ' AND type = ?';
      params.push(type);
    }
    
    // 获取成长记录
    const [records] = await pool.query(
      `SELECT id, type, title, description, points_earned, created_at, metadata 
       FROM growth_records 
       ${whereClause} 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [...params, parseInt(limit)]
    );
    
    // 解析metadata JSON字段
    const processedRecords = records.map(record => ({
      ...record,
      metadata: record.metadata ? JSON.parse(record.metadata) : null
    }));
    
    res.json({
      success: true,
      data: processedRecords
    });
    
  } catch (err) {
    console.error('获取成长记录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户成长统计
app.get('/api/user/growth/stats', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    
    // 获取各类型记录数量
    const [stats] = await pool.query(
      `SELECT 
         type,
         COUNT(*) as count,
         COALESCE(SUM(points_earned), 0) as total_points
       FROM growth_records 
       WHERE user_id = ? 
       GROUP BY type`,
      [userId]
    );
    
    // 获取总统计
    const [totalStats] = await pool.query(
      `SELECT 
         COUNT(*) as total_records,
         COALESCE(SUM(points_earned), 0) as total_points
       FROM growth_records 
       WHERE user_id = ?`,
      [userId]
    );
    
    // 获取最近30天的活跃度
    const [recentActivity] = await pool.query(
      `SELECT 
         DATE(created_at) as date,
         COUNT(*) as count
       FROM growth_records 
       WHERE user_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
       GROUP BY DATE(created_at)
       ORDER BY date DESC`,
      [userId]
    );
    
    const statsMap = {};
    stats.forEach(stat => {
      statsMap[stat.type] = {
        count: stat.count,
        points: stat.total_points
      };
    });
    
    res.json({
      success: true,
      data: {
        total: totalStats[0] || { total_records: 0, total_points: 0 },
        byType: {
          activity: statsMap.activity || { count: 0, points: 0 },
          community: statsMap.community || { count: 0, points: 0 },
          achievement: statsMap.achievement || { count: 0, points: 0 }
        },
        recentActivity: recentActivity
      }
    });
    
  } catch (err) {
    console.error('获取成长统计错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户社区记录
app.get('/api/user/communities/history', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    
    // 获取用户加入的社区历史
    const [communities] = await pool.query(
      `SELECT 
         c.id,
         c.name,
         c.description,
         c.avatar_url,
         c.member_count,
         cm.joined_at,
         cm.status
       FROM community_members cm
       JOIN communities c ON cm.community_id = c.id
       WHERE cm.user_id = ?
       ORDER BY cm.joined_at DESC`,
      [userId]
    );
    
    res.json({
      success: true,
      data: communities
    });
    
  } catch (err) {
    console.error('获取社区历史错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户成就记录
app.get('/api/user/achievements', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    
    // 获取用户获得的成就
    const [userAchievements] = await pool.query(
      `SELECT 
         a.id,
         a.name,
         a.description,
         a.icon,
         a.points,
         a.type,
         ua.earned_at
       FROM user_achievements ua
       JOIN achievements a ON ua.achievement_id = a.id
       WHERE ua.user_id = ?
       ORDER BY ua.earned_at DESC`,
      [userId]
    );
    
    // 获取所有可用成就（用于显示进度）
    const [allAchievements] = await pool.query(
      `SELECT 
         a.id,
         a.name,
         a.description,
         a.icon,
         a.points,
         a.type,
         a.requirements,
         CASE WHEN ua.user_id IS NOT NULL THEN 1 ELSE 0 END as earned
       FROM achievements a
       LEFT JOIN user_achievements ua ON a.id = ua.achievement_id AND ua.user_id = ?
       ORDER BY earned DESC, a.points DESC`,
      [userId]
    );
    
    res.json({
      success: true,
      data: {
        earned: userAchievements,
        all: allAchievements.map(achievement => ({
          ...achievement,
          requirements: achievement.requirements ? JSON.parse(achievement.requirements) : null,
          earned: Boolean(achievement.earned)
        }))
      }
    });
    
  } catch (err) {
    console.error('获取成就记录错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取用户签到信息
app.get('/api/user/checkin', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    const today = new Date().toISOString().split('T')[0];
    
    // 检查今天是否已签到
    const [todayCheckin] = await pool.query(
      'SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?',
      [userId, today]
    );
    
    // 获取本月签到记录
    const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const [monthlyCheckins] = await pool.query(
      'SELECT checkin_date FROM checkin_records WHERE user_id = ? AND checkin_date LIKE ? ORDER BY checkin_date',
      [userId, `${currentMonth}%`]
    );
    
    // 获取连续签到天数
    const [recentCheckins] = await pool.query(
      'SELECT checkin_date FROM checkin_records WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 30',
      [userId]
    );
    
    let consecutiveDays = 0;
    if (recentCheckins.length > 0) {
      const dates = recentCheckins.map(r => new Date(r.checkin_date));
      const todayDate = new Date(today);
      
      // 如果今天已签到，从今天开始计算
      let checkDate = todayCheckin.length > 0 ? todayDate : new Date(todayDate.getTime() - 24 * 60 * 60 * 1000);
      
      for (const date of dates) {
        if (date.getTime() === checkDate.getTime()) {
          consecutiveDays++;
          checkDate = new Date(checkDate.getTime() - 24 * 60 * 60 * 1000);
        } else {
          break;
        }
      }
    }
    
    res.json({
      success: true,
      data: {
        hasCheckedToday: todayCheckin.length > 0,
        consecutiveDays: consecutiveDays,
        monthlyCheckins: monthlyCheckins.map(r => r.checkin_date),
        todayCheckin: todayCheckin.length > 0 ? todayCheckin[0] : null
      }
    });
    
  } catch (err) {
    console.error('获取签到信息错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 用户签到
app.post('/api/user/checkin', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = req.user.userId;
    const today = new Date().toISOString().split('T')[0];
    const pointsEarned = 5; // 每次签到获得5积分
    
    // 检查今天是否已签到
    const [existingCheckin] = await pool.query(
      'SELECT * FROM checkin_records WHERE user_id = ? AND checkin_date = ?',
      [userId, today]
    );
    
    if (existingCheckin.length > 0) {
      return res.status(400).json({ error: '今天已经签到过了' });
    }
    
    // 开始事务
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    
    try {
      // 插入签到记录
      await connection.query(
        'INSERT INTO checkin_records (user_id, checkin_date, points_earned) VALUES (?, ?, ?)',
        [userId, today, pointsEarned]
      );
      
      // 更新用户积分
      await connection.query(
        'UPDATE users SET points = points + ? WHERE id = ?',
        [pointsEarned, userId]
      );
      
      // 插入积分记录
      await connection.query(
        'INSERT INTO point_records (user_id, points, type, description) VALUES (?, ?, ?, ?)',
        [userId, pointsEarned, 'checkin', '每日签到奖励']
      );
      
      await connection.commit();
      
      // 获取更新后的用户积分
      const [users] = await connection.query(
        'SELECT points FROM users WHERE id = ?',
        [userId]
      );
      
      res.json({
        success: true,
        message: '签到成功！',
        data: {
          pointsEarned: pointsEarned,
          totalPoints: users[0].points,
          checkinDate: today
        }
      });
      
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
    
  } catch (err) {
    console.error('签到错误:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: '今天已经签到过了' });
    } else {
      res.status(500).json({ error: '服务器错误' });
    }
  }
});

// 获取单个用户详情（管理员功能）
app.get('/api/admin/users/:id', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = parseInt(req.params.id);
    
    const [users] = await pool.query(
      'SELECT id, username, email, nickname, avatar_url, location, grade, bio, points, is_active, created_at, updated_at, last_login_at FROM users WHERE id = ?',
      [userId]
    );
    
    if (users.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    res.json({
      success: true,
      data: users[0]
    });
    
  } catch (err) {
    console.error('获取用户详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 创建用户（管理员功能）
app.post('/api/admin/users', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { username, email, password, nickname, location, grade, bio } = req.body;
    
    // 验证必填字段
    if (!username || !email || !password) {
      return res.status(400).json({ error: '用户名、邮箱和密码不能为空' });
    }
    
    if (password.length < 6) {
      return res.status(400).json({ error: '密码长度至少6位' });
    }
    
    // 检查用户名和邮箱是否已存在
    const [existingUsers] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    
    if (existingUsers.length > 0) {
      return res.status(409).json({ error: '用户名或邮箱已存在' });
    }
    
    // 加密密码
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    
    // 插入新用户
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash, nickname, location, grade, bio) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [username, email, passwordHash, nickname || username, location, grade, bio]
    );
    
    const newUserId = result.insertId;
    
    // 获取新创建的用户信息
    const [newUser] = await pool.query(
      'SELECT id, username, email, nickname, avatar_url, location, grade, bio, points, is_active, created_at FROM users WHERE id = ?',
      [newUserId]
    );
    
    res.status(201).json({
      success: true,
      message: '用户创建成功',
      data: newUser[0]
    });
    
  } catch (err) {
    console.error('创建用户错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新用户信息（管理员功能）
app.put('/api/admin/users/:id', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = parseInt(req.params.id);
    const { username, email, nickname, location, grade, bio, points, is_active, role } = req.body;
    
    // 检查用户是否存在
    const [existingUser] = await pool.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (existingUser.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    // 检查用户名和邮箱是否被其他用户使用
    if (username || email) {
      const [duplicateUsers] = await pool.query(
        'SELECT id FROM users WHERE (username = ? OR email = ?) AND id != ?',
        [username, email, userId]
      );
      
      if (duplicateUsers.length > 0) {
        return res.status(409).json({ error: '用户名或邮箱已被其他用户使用' });
      }
    }
    
    // 构建更新字段
    const updateFields = [];
    const updateValues = [];
    
    if (username !== undefined) {
      updateFields.push('username = ?');
      updateValues.push(username);
    }
    if (email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(email);
    }
    if (nickname !== undefined) {
      updateFields.push('nickname = ?');
      updateValues.push(nickname);
    }
    if (location !== undefined) {
      updateFields.push('location = ?');
      updateValues.push(location);
    }
    if (grade !== undefined) {
      updateFields.push('grade = ?');
      updateValues.push(grade);
    }
    if (bio !== undefined) {
      updateFields.push('bio = ?');
      updateValues.push(bio);
    }
    if (points !== undefined) {
      updateFields.push('points = ?');
      updateValues.push(parseInt(points));
    }
    if (is_active !== undefined) {
      updateFields.push('is_active = ?');
      updateValues.push(Boolean(is_active));
    }
    if (role !== undefined) {
      // 验证角色值
      if (!['user', 'admin'].includes(role)) {
        return res.status(400).json({ error: '无效的角色值' });
      }
      updateFields.push('role = ?');
      updateValues.push(role);
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({ error: '没有提供要更新的字段' });
    }
    
    updateValues.push(userId);
    
    // 执行更新
    await pool.query(
      `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );
    
    // 获取更新后的用户信息
    const [updatedUser] = await pool.query(
      'SELECT id, username, email, nickname, avatar_url, location, grade, bio, points, role, is_active, created_at, updated_at FROM users WHERE id = ?',
      [userId]
    );
    
    res.json({
      success: true,
      message: '用户信息更新成功',
      data: updatedUser[0]
    });
    
  } catch (err) {
    console.error('更新用户错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除用户（管理员功能）
app.delete('/api/admin/users/:id', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const userId = parseInt(req.params.id);
    
    // 检查用户是否存在
    const [existingUser] = await pool.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (existingUser.length === 0) {
      return res.status(404).json({ error: '用户不存在' });
    }
    
    // 删除用户（会级联删除相关的会话记录）
    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    
    res.json({
      success: true,
      message: '用户删除成功'
    });
    
  } catch (err) {
    console.error('删除用户错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 批量操作用户状态（管理员功能）
app.patch('/api/admin/users/batch-status', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { userIds, is_active } = req.body;
    
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: '请提供有效的用户ID列表' });
    }
    
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ error: '请提供有效的状态值' });
    }
    
    // 批量更新用户状态
    const placeholders = userIds.map(() => '?').join(',');
    await pool.query(
      `UPDATE users SET is_active = ? WHERE id IN (${placeholders})`,
      [is_active, ...userIds]
    );
    
    res.json({
      success: true,
      message: `成功${is_active ? '启用' : '禁用'}${userIds.length}个用户`
    });
    
  } catch (err) {
    console.error('批量更新用户状态错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 活动管理 API ====================

// 获取活动列表（公开接口）
app.get('/api/activities', async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { status = 'published', category, limit = 20, offset = 0 } = req.query;
    
    let query = `
      SELECT a.*, u.nickname as organizer_name 
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE a.status = ?
    `;
    const params = [status];
    
    if (category) {
      query += ' AND a.category = ?';
      params.push(category);
    }
    
    query += ' ORDER BY a.activity_time ASC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [activities] = await pool.query(query, params);
    
    res.json({
      success: true,
      data: activities
    });
    
  } catch (err) {
    console.error('获取活动列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取单个活动详情（公开接口，可选登录）
app.get('/api/activities/:id', async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    let userId = null;
    
    // 尝试获取用户信息（可选登录）
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        userId = decoded.userId;
      } catch (err) {
        // 忽略token验证错误，继续作为未登录用户处理
      }
    }
    
    const [activities] = await pool.query(`
      SELECT a.*, u.nickname as organizer_name, u.avatar_url as organizer_avatar
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE a.id = ?
    `, [activityId]);
    
    if (activities.length === 0) {
      return res.status(404).json({ error: '活动不存在' });
    }
    
    const activity = activities[0];
    
    // 如果用户已登录，检查报名状态
    let isRegistered = false;
    if (userId) {
      const [registrations] = await pool.query(`
        SELECT id FROM activity_registrations 
        WHERE activity_id = ? AND user_id = ? AND status = 'confirmed'
      `, [activityId, userId]);
      
      isRegistered = registrations.length > 0;
    }
    
    res.json({
      success: true,
      data: {
        ...activity,
        isRegistered: isRegistered
      }
    });
    
  } catch (err) {
    console.error('获取活动详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 活动报名（需要登录）
app.post('/api/activities/:id/register', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    const userId = req.user.userId;
    const { notes = '' } = req.body;
    
    console.log(`[报名请求] 用户 ${userId} 尝试报名活动 ${activityId}`);
    
    // 检查活动是否存在且可报名
    const [activities] = await pool.query(`
      SELECT id, title, max_participants, current_participants, status, activity_time
      FROM activities 
      WHERE id = ? AND status = 'published'
    `, [activityId]);
    
    if (activities.length === 0) {
      console.log(`[报名失败] 活动 ${activityId} 不存在或不可报名`);
      return res.status(404).json({ error: '活动不存在或不可报名' });
    }
    
    const activity = activities[0];
    console.log(`[活动状态] 活动 ${activityId}: 当前人数 ${activity.current_participants}/${activity.max_participants}`);
    
    // 检查活动是否已满员
    if (activity.current_participants >= activity.max_participants) {
      console.log(`[报名失败] 活动 ${activityId} 已满员`);
      return res.status(400).json({ error: '活动已满员' });
    }
    
    // 检查活动是否已过期
    if (new Date(activity.activity_time) < new Date()) {
      console.log(`[报名失败] 活动 ${activityId} 已过期`);
      return res.status(400).json({ error: '活动已过期' });
    }
    
    // 检查是否已报名（状态为confirmed的记录）
    const [existingRegistration] = await pool.query(`
      SELECT id FROM activity_registrations 
      WHERE activity_id = ? AND user_id = ? AND status = 'confirmed'
    `, [activityId, userId]);

    if (existingRegistration.length > 0) {
      console.log(`[报名失败] 用户 ${userId} 已报名活动 ${activityId}`);
      return res.status(400).json({ error: '您已报名此活动' });
    }

    console.log(`[开始事务] 用户 ${userId} 报名活动 ${activityId}`);
    
    // 开始事务
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // 插入新的报名记录（因为取消报名时已经删除了记录）
      const [insertResult] = await connection.query(`
        INSERT INTO activity_registrations (activity_id, user_id, notes, status)
        VALUES (?, ?, ?, 'confirmed')
      `, [activityId, userId, notes]);
      
      console.log(`[插入记录] 报名记录插入成功，ID: ${insertResult.insertId}`);
      console.log(`[触发器] 数据库触发器将自动更新活动参与人数`);
      
      await connection.commit();
      console.log(`[事务提交] 用户 ${userId} 报名活动 ${activityId} 成功`);
      
      res.json({
        success: true,
        message: '报名成功'
      });
      
    } catch (err) {
      await connection.rollback();
      console.error(`[事务回滚] 用户 ${userId} 报名活动 ${activityId} 失败:`, err);
      throw err;
    } finally {
      connection.release();
    }
    
  } catch (err) {
    console.error('活动报名错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 取消活动报名（需要登录）
app.delete('/api/activities/:id/register', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    const userId = req.user.userId; // 修正字段名，使用userId而不是id
    
    // 检查是否已报名此活动（状态为confirmed）
    const [existingRegistration] = await pool.query(`
      SELECT id FROM activity_registrations 
      WHERE activity_id = ? AND user_id = ? AND status = 'confirmed'
    `, [activityId, userId]);
    
    if (existingRegistration.length === 0) {
      return res.status(404).json({ error: '未找到报名记录' });
    }
    
    // 开始事务
    const connection = await pool.getConnection();
    await connection.beginTransaction();
    
    try {
      // 直接删除报名记录
      await connection.query(`
        DELETE FROM activity_registrations 
        WHERE activity_id = ? AND user_id = ? AND status = 'confirmed'
      `, [activityId, userId]);
      
      console.log(`[删除记录] 报名记录删除成功`);
      console.log(`[触发器] 数据库触发器将自动更新活动参与人数`);
      
      await connection.commit();
      
      res.json({
        success: true,
        message: '取消报名成功'
      });
      
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
    
  } catch (err) {
    console.error('取消报名错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 管理员活动管理 API ====================

// 获取所有管理员活动
app.get('/api/admin/activities', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { status, category, limit = 50, offset = 0 } = req.query;
    
    let query = `
      SELECT a.*, u.nickname as organizer_name 
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE 1=1
    `;
    const params = [];
    
    if (status) {
      query += ' AND a.status = ?';
      params.push(status);
    }
    
    if (category) {
      query += ' AND a.category = ?';
      params.push(category);
    }
    
    query += ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [activities] = await pool.query(query, params);
    
    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM activities WHERE 1=1';
    const countParams = [];
    
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    
    if (category) {
      countQuery += ' AND category = ?';
      countParams.push(category);
    }
    
    const [countResult] = await pool.query(countQuery, countParams);
    
    res.json({
      success: true,
      data: activities,
      total: countResult[0].total
    });
    
  } catch (err) {
    console.error('获取活动列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 创建活动（管理员）
// 创建活动的multer配置，支持封面图片和精彩回顾图片
const uploadActivityWithCover = multer({
  storage: activityImageStorage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB限制
    files: 16 // 最多16张图片（1张封面 + 10张精彩回顾 + 5张描述图片）
  },
  fileFilter: function (req, file, cb) {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'), false);
    }
  }
});

app.post('/api/admin/activities', authenticateAdmin, uploadActivityWithCover.fields([
  { name: 'cover_image', maxCount: 1 },
  { name: 'gallery', maxCount: 10 },
  { name: 'description_images', maxCount: 5 }
]), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const {
      title, description, activity_time, location,
      max_participants, fee = 0, category, requirements, notes, status = 'draft'
    } = req.body;
    
    // 验证必填字段
    if (!title || !activity_time || !location || !max_participants) {
      return res.status(400).json({ error: '请填写所有必填字段' });
    }
    
    const organizerId = req.user.id;
    
    // 处理封面图片
    let coverImageUrl = null;
    if (req.files && req.files.cover_image && req.files.cover_image.length > 0) {
      const coverFile = req.files.cover_image[0];
      coverImageUrl = `${BASE_URL}/uploads/${coverFile.filename}`;
    }
    
    // 处理精彩回顾图片
    let galleryImages = null;
    if (req.files && req.files.gallery && req.files.gallery.length > 0) {
      galleryImages = req.files.gallery.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        url: `${BASE_URL}/uploads/${file.filename}`,
        size: file.size
      }));
    }
    
    // 处理活动描述图片
    let descriptionImages = null;
    if (req.files && req.files.description_images && req.files.description_images.length > 0) {
      descriptionImages = req.files.description_images.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        url: `${BASE_URL}/uploads/${file.filename}`,
        size: file.size
      }));
    }
    
    // 转换日期时间格式
    const formattedDateTime = new Date(activity_time).toISOString().slice(0, 19).replace('T', ' ');
    
    const [result] = await pool.query(`
      INSERT INTO activities (
        title, description, cover_image, activity_time, location,
        max_participants, fee, organizer_id, category, requirements, notes, status, gallery, description_images
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      title, description, coverImageUrl, formattedDateTime, location,
      max_participants, fee, organizerId, category, requirements, notes, status,
      galleryImages ? JSON.stringify(galleryImages) : null,
      descriptionImages ? JSON.stringify(descriptionImages) : null
    ]);
    
    // 获取创建的活动
    const [newActivity] = await pool.query(`
      SELECT a.*, u.nickname as organizer_name 
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE a.id = ?
    `, [result.insertId]);
    
    res.status(201).json({
      success: true,
      data: newActivity[0],
      message: '活动创建成功'
    });
    
  } catch (err) {
    console.error('创建活动错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取单个活动详情（管理员）
app.get('/api/admin/activities/:id', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    
    const [activities] = await pool.query(`
      SELECT a.*, u.nickname as organizer_name, u.avatar_url as organizer_avatar
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE a.id = ?
    `, [activityId]);
    
    if (activities.length === 0) {
      return res.status(404).json({ error: '活动不存在' });
    }
    
    res.json({
      success: true,
      data: activities[0]
    });
    
  } catch (err) {
    console.error('获取活动详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新活动（管理员）
app.put('/api/admin/activities/:id', authenticateAdmin, uploadActivityWithCover.fields([
  { name: 'cover_image', maxCount: 1 },
  { name: 'gallery', maxCount: 10 },
  { name: 'description_images', maxCount: 5 }
]), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    const {
      title, description, activity_time, location,
      max_participants, fee, status, category, requirements, notes
    } = req.body;
    
    // 检查活动是否存在
    const [existingActivity] = await pool.query('SELECT id, gallery, cover_image FROM activities WHERE id = ?', [activityId]);
    if (existingActivity.length === 0) {
      return res.status(404).json({ error: '活动不存在' });
    }
    
    // 构建更新字段
    const updateFields = [];
    const updateValues = [];
    
    if (title !== undefined) {
      updateFields.push('title = ?');
      updateValues.push(title);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    
    // 处理封面图片上传
    if (req.files && req.files.cover_image && req.files.cover_image.length > 0) {
      const coverFile = req.files.cover_image[0];
      const coverImageUrl = `${BASE_URL}/uploads/${coverFile.filename}`;
      updateFields.push('cover_image = ?');
      updateValues.push(coverImageUrl);
    }
    
    if (activity_time !== undefined) {
      updateFields.push('activity_time = ?');
      // 转换日期时间格式
      const formattedDateTime = new Date(activity_time).toISOString().slice(0, 19).replace('T', ' ');
      updateValues.push(formattedDateTime);
    }
    if (location !== undefined) {
      updateFields.push('location = ?');
      updateValues.push(location);
    }
    if (max_participants !== undefined) {
      updateFields.push('max_participants = ?');
      updateValues.push(max_participants);
    }
    if (fee !== undefined) {
      updateFields.push('fee = ?');
      updateValues.push(fee);
    }
    if (status !== undefined) {
      updateFields.push('status = ?');
      updateValues.push(status);
    }
    if (category !== undefined) {
      updateFields.push('category = ?');
      updateValues.push(category);
    }
    if (requirements !== undefined) {
      updateFields.push('requirements = ?');
      updateValues.push(requirements);
    }
    if (notes !== undefined) {
      updateFields.push('notes = ?');
      updateValues.push(notes);
    }
    
    // 处理精彩回顾图片上传
    console.log('🔍 [Backend Gallery] 开始检查图片上传');
    console.log('📋 [Backend Gallery] req.files:', req.files ? Object.keys(req.files) : 'null');
    console.log('📋 [Backend Gallery] req.files.gallery存在:', !!(req.files && req.files.gallery));
    console.log('📋 [Backend Gallery] req.files.gallery长度:', req.files && req.files.gallery ? req.files.gallery.length : 0);
    console.log('📋 [Backend Gallery] req.body.existingGalleryImages:', req.body.existingGalleryImages);
    
    if (req.files && req.files.gallery && req.files.gallery.length > 0) {
      console.log('🖼️ [Backend Gallery] 接收到精彩回顾图片上传请求');
      console.log('📁 [Backend Gallery] 上传的图片数量:', req.files.gallery.length);
      console.log('📁 [Backend Gallery] 图片详情:', req.files.gallery.map(f => ({
        filename: f.filename,
        originalname: f.originalname,
        size: f.size,
        mimetype: f.mimetype
      })));
      
      // 获取现有的gallery数据
      const currentGallery = existingActivity[0].gallery;
      console.log('📋 [Backend Gallery] 现有gallery数据:', currentGallery);
      
      // 获取前端发送的现有图片信息
      let existingImages = [];
      if (req.body.existingGalleryImages) {
        try {
          existingImages = JSON.parse(req.body.existingGalleryImages);
          console.log('📤 [Backend Gallery] 前端发送的现有图片:', existingImages);
        } catch (e) {
          console.error('❌ [Backend Gallery] 解析现有图片信息失败:', e);
        }
      } else {
        console.log('📋 [Backend Gallery] 没有现有图片信息');
      }
      
      // 新上传的图片
      const newImages = req.files.gallery.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        url: `${BASE_URL}/uploads/${file.filename}`,
        size: file.size
      }));
      
      console.log('✨ [Backend Gallery] 新图片数据:', newImages);
      
      // 合并现有图片和新图片
      const finalImages = [...existingImages, ...newImages];
      console.log('🔗 [Backend Gallery] 合并后的图片数据:', finalImages);
      
      updateFields.push('gallery = ?');
      updateValues.push(JSON.stringify(finalImages));
      
      console.log('💾 [Backend Gallery] 将要存储的JSON数据:', JSON.stringify(finalImages));
    } else if (req.body.existingGalleryImages) {
      // 只有现有图片，没有新上传的图片
      console.log('📋 [Backend Gallery] 只处理现有图片，没有新上传');
      try {
        const existingImages = JSON.parse(req.body.existingGalleryImages);
        console.log('📋 [Backend Gallery] 仅保存现有图片:', existingImages);
        
        updateFields.push('gallery = ?');
        updateValues.push(JSON.stringify(existingImages));
        
        console.log('💾 [Backend Gallery] 将要存储的JSON数据:', JSON.stringify(existingImages));
      } catch (e) {
        console.error('❌ [Backend Gallery] 解析现有图片信息失败:', e);
      }
    } else {
      console.log('⚠️ [Backend Gallery] 没有图片上传，也没有现有图片信息');
    }
    
    // 处理活动描述图片上传
    console.log('🔍 [Backend Description] 开始检查描述图片上传');
    console.log('📋 [Backend Description] req.files.description_images存在:', !!(req.files && req.files.description_images));
    console.log('📋 [Backend Description] req.files.description_images长度:', req.files && req.files.description_images ? req.files.description_images.length : 0);
    console.log('📋 [Backend Description] req.body.existingDescriptionImages:', req.body.existingDescriptionImages);
    
    if (req.files && req.files.description_images && req.files.description_images.length > 0) {
      console.log('🖼️ [Backend Description] 接收到活动描述图片上传请求');
      console.log('📁 [Backend Description] 上传的图片数量:', req.files.description_images.length);
      console.log('📁 [Backend Description] 图片详情:', req.files.description_images.map(f => ({
        filename: f.filename,
        originalname: f.originalname,
        size: f.size,
        mimetype: f.mimetype
      })));
      
      // 获取现有的description_images数据
      const currentDescriptionImages = existingActivity[0].description_images;
      console.log('📋 [Backend Description] 现有description_images数据:', currentDescriptionImages);
      
      // 获取前端发送的现有图片信息
      let existingDescImages = [];
      if (req.body.existingDescriptionImages) {
        try {
          existingDescImages = JSON.parse(req.body.existingDescriptionImages);
          console.log('📤 [Backend Description] 前端发送的现有描述图片:', existingDescImages);
        } catch (e) {
          console.error('❌ [Backend Description] 解析现有描述图片信息失败:', e);
        }
      } else {
        console.log('📋 [Backend Description] 没有现有描述图片信息');
      }
      
      // 新上传的描述图片
      const newDescImages = req.files.description_images.map(file => ({
        filename: file.filename,
        originalname: file.originalname,
        url: `${BASE_URL}/uploads/${file.filename}`,
        size: file.size
      }));
      
      console.log('✨ [Backend Description] 新描述图片数据:', newDescImages);
      
      // 合并现有图片和新图片
      const finalDescImages = [...existingDescImages, ...newDescImages];
      console.log('🔗 [Backend Description] 合并后的描述图片数据:', finalDescImages);
      
      updateFields.push('description_images = ?');
      updateValues.push(JSON.stringify(finalDescImages));
      
      console.log('💾 [Backend Description] 将要存储的JSON数据:', JSON.stringify(finalDescImages));
    } else if (req.body.existingDescriptionImages) {
      // 只有现有图片，没有新上传的图片
      console.log('📋 [Backend Description] 只处理现有描述图片，没有新上传');
      try {
        const existingDescImages = JSON.parse(req.body.existingDescriptionImages);
        console.log('📋 [Backend Description] 仅保存现有描述图片:', existingDescImages);
        
        updateFields.push('description_images = ?');
        updateValues.push(JSON.stringify(existingDescImages));
        
        console.log('💾 [Backend Description] 将要存储的JSON数据:', JSON.stringify(existingDescImages));
      } catch (e) {
        console.error('❌ [Backend Description] 解析现有描述图片信息失败:', e);
      }
    } else {
      console.log('⚠️ [Backend Description] 没有描述图片上传，也没有现有描述图片信息');
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({ error: '没有提供要更新的字段' });
    }
    
    updateValues.push(activityId);
    
    console.log('🔍 [Backend Update] 准备执行SQL更新');
    console.log('📝 [Backend Update] SQL语句:', `UPDATE activities SET ${updateFields.join(', ')} WHERE id = ?`);
    console.log('📋 [Backend Update] 参数值:', updateValues);
    
    const updateResult = await pool.query(
      `UPDATE activities SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );
    
    console.log('✅ [Backend Update] SQL执行结果:', updateResult[0]);
    console.log('📊 [Backend Update] 影响行数:', updateResult[0].affectedRows);
    
    // 获取更新后的活动
    const [updatedActivity] = await pool.query(`
      SELECT a.*, u.nickname as organizer_name 
      FROM activities a 
      LEFT JOIN users u ON a.organizer_id = u.id 
      WHERE a.id = ?
    `, [activityId]);
    
    console.log('🔍 [Backend Update] 查询更新后的活动数据');
    console.log('📋 [Backend Update] 更新后的活动:', updatedActivity[0]);
    console.log('🖼️ [Backend Update] 更新后的gallery字段:', updatedActivity[0]?.gallery);
    
    res.json({
      success: true,
      data: updatedActivity[0],
      message: '活动更新成功'
    });
    
  } catch (err) {
    console.error('更新活动错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除活动（管理员）
app.delete('/api/admin/activities/:id', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    
    // 检查活动是否存在
    const [existingActivity] = await pool.query('SELECT id FROM activities WHERE id = ?', [activityId]);
    if (existingActivity.length === 0) {
      return res.status(404).json({ error: '活动不存在' });
    }
    
    // 删除活动（会级联删除相关的报名记录）
    await pool.query('DELETE FROM activities WHERE id = ?', [activityId]);
    
    res.json({
      success: true,
      message: '活动删除成功'
    });
    
  } catch (err) {
    console.error('删除活动错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取活动报名列表（管理员）
app.get('/api/admin/activities/:id/registrations', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const activityId = parseInt(req.params.id);
    
    const [registrations] = await pool.query(`
      SELECT 
        ar.*,
        u.username, u.nickname, u.email, u.avatar_url
      FROM activity_registrations ar
      LEFT JOIN users u ON ar.user_id = u.id
      WHERE ar.activity_id = ?
      ORDER BY ar.registration_time DESC
    `, [activityId]);
    
    res.json({
      success: true,
      data: registrations
    });
    
  } catch (err) {
    console.error('获取报名列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 管理员泡泡管理 API ====================

// 获取所有泡泡（管理员）
app.get('/api/admin/bubbles', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { status, user_id, limit = 50, offset = 0, search } = req.query;
    
    let query = `
      SELECT b.*, u.nickname, u.avatar_url,
             COALESCE(like_stats.like_count, 0) as like_count,
             COALESCE(comment_stats.comment_count, 0) as comment_count
      FROM bubbles b 
      LEFT JOIN users u ON b.user_id = u.id 
      LEFT JOIN (
        SELECT bubble_id, COUNT(*) as like_count 
        FROM bubble_likes 
        GROUP BY bubble_id
      ) like_stats ON b.id = like_stats.bubble_id
      LEFT JOIN (
        SELECT bubble_id, COUNT(*) as comment_count 
        FROM bubble_comments 
        WHERE status = 'active'
        GROUP BY bubble_id
      ) comment_stats ON b.id = comment_stats.bubble_id
      WHERE 1=1
    `;
    const params = [];
    
    if (status) {
      query += ' AND b.status = ?';
      params.push(status);
    }
    
    if (user_id) {
      query += ' AND b.user_id = ?';
      params.push(user_id);
    }
    
    if (search) {
      query += ' AND (b.content LIKE ? OR u.nickname LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    
    query += ' ORDER BY b.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [bubbles] = await pool.query(query, params);
    
    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM bubbles b LEFT JOIN users u ON b.user_id = u.id WHERE 1=1';
    const countParams = [];
    
    if (status) {
      countQuery += ' AND b.status = ?';
      countParams.push(status);
    }
    
    if (user_id) {
      countQuery += ' AND b.user_id = ?';
      countParams.push(user_id);
    }
    
    if (search) {
      countQuery += ' AND (b.content LIKE ? OR u.nickname LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }
    
    const [countResult] = await pool.query(countQuery, countParams);
    
    res.json({
      success: true,
      data: bubbles,
      total: countResult[0].total
    });
    
  } catch (err) {
    console.error('获取泡泡列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 审核泡泡（管理员）
app.patch('/api/admin/bubbles/:id/approve', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { id } = req.params;
    
    const [result] = await pool.query(
      'UPDATE bubbles SET status = "approved", updated_at = NOW() WHERE id = ?',
      [id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    res.json({ success: true, message: '泡泡已通过审核' });
    
  } catch (err) {
    console.error('审核泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 拒绝泡泡（管理员）
app.patch('/api/admin/bubbles/:id/reject', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { id } = req.params;
    
    const [result] = await pool.query(
      'UPDATE bubbles SET status = "rejected", updated_at = NOW() WHERE id = ?',
      [id]
    );
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    res.json({ success: true, message: '泡泡已被拒绝' });
    
  } catch (err) {
    console.error('拒绝泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 置顶/取消置顶泡泡（管理员）
app.patch('/api/admin/bubbles/:id/pin', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { id } = req.params;
    const { pinned } = req.body;
    
    let query, params;
    if (pinned) {
      // 置顶时设置 pinned_at 为当前时间
      query = 'UPDATE bubbles SET is_pinned = 1, pinned_at = NOW(), updated_at = NOW() WHERE id = ?';
      params = [id];
    } else {
      // 取消置顶时清空 pinned_at
      query = 'UPDATE bubbles SET is_pinned = 0, pinned_at = NULL, updated_at = NOW() WHERE id = ?';
      params = [id];
    }
    
    const [result] = await pool.query(query, params);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    res.json({ 
      success: true, 
      message: pinned ? '泡泡已置顶' : '泡泡已取消置顶' 
    });
    
  } catch (err) {
    console.error('置顶泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除泡泡（管理员）
app.delete('/api/admin/bubbles/:id', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { id } = req.params;
    
    // 先获取泡泡信息，用于删除相关图片
    const [bubbles] = await pool.query('SELECT images FROM bubbles WHERE id = ?', [id]);
    
    if (bubbles.length === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    // 删除泡泡记录
    const [result] = await pool.query('DELETE FROM bubbles WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    // 删除相关图片文件
    if (bubbles[0].images) {
      try {
        const images = JSON.parse(bubbles[0].images);
        images.forEach(imagePath => {
          const fullPath = path.join(uploadsDir, path.basename(imagePath));
          if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
          }
        });
      } catch (parseErr) {
        console.error('解析图片路径错误:', parseErr);
      }
    }
    
    res.json({ success: true, message: '泡泡已删除' });
    
  } catch (err) {
    console.error('删除泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 管理员社群管理 API ====================

// 获取所有社群（管理员）
app.get('/api/admin/communities', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { status, creator_id, limit = 50, offset = 0, search } = req.query;
    
    let query = `
      SELECT c.*, u.nickname as creator_name, u.avatar_url as creator_avatar,
             (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS members_count,
             (SELECT COUNT(*) FROM community_activities ca WHERE ca.community_id = c.id) AS activities_count
      FROM communities c 
      LEFT JOIN users u ON c.creator_id = u.id 
      WHERE 1=1
    `;
    const params = [];
    
    if (status) {
      query += ' AND c.status = ?';
      params.push(status);
    }
    
    if (creator_id) {
      query += ' AND c.creator_id = ?';
      params.push(creator_id);
    }
    
    if (search) {
      query += ' AND (c.name LIKE ? OR c.description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    
    query += ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const [rows] = await pool.query(query, params);
    
    // 获取总数
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM communities c 
      WHERE 1=1
    `;
    const countParams = [];
    
    if (status) {
      countQuery += ' AND c.status = ?';
      countParams.push(status);
    }
    
    if (creator_id) {
      countQuery += ' AND c.creator_id = ?';
      countParams.push(creator_id);
    }
    
    if (search) {
      countQuery += ' AND (c.name LIKE ? OR c.description LIKE ?)';
      countParams.push(`%${search}%`, `%${search}%`);
    }
    
    const [[{ total }]] = await pool.query(countQuery, countParams);
    
    res.json({
      communities: rows,
      total,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
    
  } catch (err) {
    console.error('获取社群列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取单个社群详情（管理员）
app.get('/api/admin/communities/:id', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const id = parseInt(req.params.id, 10);
    
    const [rows] = await pool.query(`
      SELECT c.*, u.nickname as creator_name, u.avatar_url as creator_avatar,
             (SELECT COUNT(*) FROM community_members cm WHERE cm.community_id = c.id) AS members_count,
             (SELECT COUNT(*) FROM community_activities ca WHERE ca.community_id = c.id) AS activities_count
      FROM communities c 
      LEFT JOIN users u ON c.creator_id = u.id 
      WHERE c.id = ?
    `, [id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: '社群不存在' });
    }
    
    res.json(rows[0]);
    
  } catch (err) {
    console.error('获取社群详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 创建社群（管理员）
app.post('/api/admin/communities', authenticateAdmin, upload.fields([
  { name: 'cover_image', maxCount: 1 },
  { name: 'avatar_url', maxCount: 1 }
]), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { name, description, category = 'general' } = req.body;
    const creator_id = req.user.userId;
    
    if (!name || !description) {
      return res.status(400).json({ error: '社群名称和描述不能为空' });
    }
    
    // 处理上传的图片
    let cover_image = null;
    let avatar_url = null;
    
    if (req.files) {
      if (req.files.cover_image && req.files.cover_image[0]) {
        cover_image = `${BASE_URL}/uploads/${req.files.cover_image[0].filename}`;
      }
      if (req.files.avatar_url && req.files.avatar_url[0]) {
        avatar_url = `${BASE_URL}/uploads/${req.files.avatar_url[0].filename}`;
      }
    }
    
    const [result] = await pool.query(`
      INSERT INTO communities (name, description, cover_image, avatar_url, category, creator_id, status)
      VALUES (?, ?, ?, ?, ?, ?, 'active')
    `, [name, description, cover_image, avatar_url, category, creator_id]);
    
    // 自动将创建者加入社群作为管理员
    await pool.query(`
      INSERT INTO community_members (community_id, user_id, role)
      VALUES (?, ?, 'admin')
    `, [result.insertId, creator_id]);
    
    res.json({ 
      success: true, 
      message: '社群创建成功',
      community_id: result.insertId
    });
    
  } catch (err) {
    console.error('创建社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 更新社群（管理员）
app.put('/api/admin/communities/:id', authenticateAdmin, upload.fields([
  { name: 'cover_image', maxCount: 1 },
  { name: 'avatar_url', maxCount: 1 }
]), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const id = parseInt(req.params.id, 10);
    const { name, description, category, status } = req.body;
    
    // 检查社群是否存在
    const [existing] = await pool.query('SELECT * FROM communities WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: '社群不存在' });
    }
    
    let updateFields = [];
    let updateValues = [];
    
    if (name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    
    if (category !== undefined) {
      updateFields.push('category = ?');
      updateValues.push(category);
    }
    
    if (status !== undefined) {
      updateFields.push('status = ?');
      updateValues.push(status);
    }
    
    // 处理上传的图片
    if (req.files) {
      if (req.files.cover_image && req.files.cover_image[0]) {
        updateFields.push('cover_image = ?');
        updateValues.push(`${BASE_URL}/uploads/${req.files.cover_image[0].filename}`);
      }
      if (req.files.avatar_url && req.files.avatar_url[0]) {
        updateFields.push('avatar_url = ?');
        updateValues.push(`${BASE_URL}/uploads/${req.files.avatar_url[0].filename}`);
      }
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({ error: '没有要更新的字段' });
    }
    
    updateFields.push('updated_at = CURRENT_TIMESTAMP');
    updateValues.push(id);
    
    await pool.query(`
      UPDATE communities 
      SET ${updateFields.join(', ')}
      WHERE id = ?
    `, updateValues);
    
    res.json({ success: true, message: '社群更新成功' });
    
  } catch (err) {
    console.error('更新社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除社群（管理员）
app.delete('/api/admin/communities/:id', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const id = parseInt(req.params.id, 10);
    
    // 检查社群是否存在
    const [existing] = await pool.query('SELECT * FROM communities WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: '社群不存在' });
    }
    
    // 删除相关数据（级联删除）
    await pool.query('DELETE FROM community_members WHERE community_id = ?', [id]);
    await pool.query('DELETE FROM community_activities WHERE community_id = ?', [id]);
    await pool.query('DELETE FROM communities WHERE id = ?', [id]);
    
    res.json({ success: true, message: '社群已删除' });
    
  } catch (err) {
    console.error('删除社群错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取社群成员列表（管理员）
app.get('/api/admin/communities/:id/members', authenticateAdmin, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const id = parseInt(req.params.id, 10);
    const { limit = 50, offset = 0 } = req.query;
    
    const [rows] = await pool.query(`
      SELECT cm.*, u.nickname, u.avatar_url, u.email
      FROM community_members cm
      LEFT JOIN users u ON cm.user_id = u.id
      WHERE cm.community_id = ?
      ORDER BY cm.joined_at DESC
      LIMIT ? OFFSET ?
    `, [id, parseInt(limit), parseInt(offset)]);
    
    const [[{ total }]] = await pool.query(
      'SELECT COUNT(*) as total FROM community_members WHERE community_id = ?', 
      [id]
    );
    
    res.json({
      members: rows,
      total,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
    
  } catch (err) {
    console.error('获取社群成员错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// ==================== 泡泡功能 API ====================

// 泡泡图片上传配置
const bubbleImageStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'bubble-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const uploadBubbleImages = multer({
  storage: bubbleImageStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB限制
    files: 9 // 最多9张图片
  },
  fileFilter: function (req, file, cb) {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片文件'), false);
    }
  }
});

// 获取泡泡列表（支持分页和筛选）
app.get('/api/bubbles', async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { page = 1, limit = 10, user_id, visibility = 'public' } = req.query;
    const offset = (page - 1) * limit;
    
    let whereClause = '';
    let params = [];
    
    if (user_id) {
      // 我的泡：显示用户自己的active和approved状态泡泡
      whereClause = 'WHERE b.user_id = ? AND b.status IN ("active", "approved")';
      params.push(user_id);
    } else {
      // 泡泡墙：只显示管理员审核通过的泡泡
      whereClause = 'WHERE b.status = "approved" AND b.visibility = ?';
      params.push(visibility);
    }
    
    const [bubbles] = await pool.query(`
      SELECT 
        b.id,
        b.content,
        b.images,
        b.location,
        b.visibility,
        b.like_count,
        b.comment_count,
        b.share_count,
        b.created_at,
        b.is_pinned,
        b.pinned_at,
        u.id as user_id,
        u.nickname,
        u.avatar_url,
        EXISTS(SELECT 1 FROM bubble_likes bl WHERE bl.bubble_id = b.id AND bl.user_id = ?) as is_liked
      FROM bubbles b
      LEFT JOIN users u ON b.user_id = u.id
      ${whereClause}
      ORDER BY 
        b.is_pinned DESC,
        CASE WHEN b.is_pinned = 1 THEN b.pinned_at END DESC,
        b.created_at DESC
      LIMIT ? OFFSET ?
    `, [req.user?.id || 0, ...params, parseInt(limit), parseInt(offset)]);
    
    // 处理图片URL
    const processedBubbles = bubbles.map(bubble => {
      let processedImages = [];
      if (bubble.images) {
        try {
          const imagesData = typeof bubble.images === 'string' ? JSON.parse(bubble.images) : bubble.images;
          processedImages = Array.isArray(imagesData) ? imagesData.map(img => `${BASE_URL}/${img}`) : [];
        } catch (err) {
          console.error('解析泡泡图片数据错误:', err);
          processedImages = [];
        }
      }
      
      return {
        ...bubble,
        images: processedImages,
        avatar_url: bubble.avatar_url ? (bubble.avatar_url.startsWith('http') ? bubble.avatar_url : `${BASE_URL}${bubble.avatar_url}`) : null
      };
    });
    
    res.json({
      success: true,
      data: processedBubbles,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: bubbles.length
      }
    });
    
  } catch (err) {
    console.error('获取泡泡列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 发布泡泡
app.post('/api/bubbles', authenticateToken, uploadBubbleImages.array('images', 9), async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const { content, location, visibility = 'public' } = req.body;
    
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: '泡泡内容不能为空' });
    }
    
    if (content.length > 500) {
      return res.status(400).json({ error: '泡泡内容不能超过500字' });
    }
    
    // 处理上传的图片
    let images = [];
    if (req.files && req.files.length > 0) {
      images = req.files.map(file => `uploads/${file.filename}`);
    }
    
    const [result] = await pool.query(`
      INSERT INTO bubbles (user_id, content, images, location, visibility, status)
      VALUES (?, ?, ?, ?, ?, 'active')
    `, [req.user.id, content.trim(), JSON.stringify(images), location, visibility]);
    
    // 获取刚创建的泡泡详情
    const [bubble] = await pool.query(`
      SELECT 
        b.id,
        b.content,
        b.images,
        b.location,
        b.visibility,
        b.like_count,
        b.comment_count,
        b.share_count,
        b.created_at,
        u.id as user_id,
        u.nickname,
        u.avatar_url
      FROM bubbles b
      LEFT JOIN users u ON b.user_id = u.id
      WHERE b.id = ?
    `, [result.insertId]);
    
    // 安全处理images字段
    let processedImages = [];
    if (bubble[0].images) {
      try {
        const imagesData = typeof bubble[0].images === 'string' ? JSON.parse(bubble[0].images) : bubble[0].images;
        processedImages = Array.isArray(imagesData) ? imagesData.map(img => `${BASE_URL}/${img}`) : [];
      } catch (err) {
        console.error('解析泡泡图片数据错误:', err);
        processedImages = [];
      }
    }

    const processedBubble = {
      ...bubble[0],
      images: processedImages,
      avatar_url: bubble[0].avatar_url ? (bubble[0].avatar_url.startsWith('http') ? bubble[0].avatar_url : `${BASE_URL}${bubble[0].avatar_url}`) : null,
      is_liked: false
    };
    
    res.status(201).json({
      success: true,
      message: '泡泡发布成功',
      data: processedBubble
    });
    
  } catch (err) {
    console.error('发布泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取单个泡泡详情
app.get('/api/bubbles/:id', async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const bubbleId = req.params.id;
    
    const [bubble] = await pool.query(`
      SELECT 
        b.id,
        b.content,
        b.images,
        b.location,
        b.visibility,
        b.like_count,
        b.comment_count,
        b.share_count,
        b.created_at,
        u.id as user_id,
        u.nickname,
        u.avatar_url,
        EXISTS(SELECT 1 FROM bubble_likes bl WHERE bl.bubble_id = b.id AND bl.user_id = ?) as is_liked
      FROM bubbles b
      LEFT JOIN users u ON b.user_id = u.id
      WHERE b.id = ? AND b.status IN ('active', 'approved')
    `, [req.user?.id || 0, bubbleId]);
    
    if (bubble.length === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    // 安全处理images字段
    let processedImages = [];
    if (bubble[0].images) {
      try {
        const imagesData = typeof bubble[0].images === 'string' ? JSON.parse(bubble[0].images) : bubble[0].images;
        processedImages = Array.isArray(imagesData) ? imagesData.map(img => `${BASE_URL}/${img}`) : [];
      } catch (err) {
        console.error('解析泡泡图片数据错误:', err);
        processedImages = [];
      }
    }

    const processedBubble = {
      ...bubble[0],
      images: processedImages,
      avatar_url: bubble[0].avatar_url ? (bubble[0].avatar_url.startsWith('http') ? bubble[0].avatar_url : `${BASE_URL}${bubble[0].avatar_url}`) : null
    };
    
    res.json({
      success: true,
      bubble: processedBubble
    });
    
  } catch (err) {
    console.error('获取泡泡详情错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 点赞/取消点赞泡泡
app.post('/api/bubbles/:id/like', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const bubbleId = req.params.id;
    const userId = req.user.id;
    
    // 检查泡泡是否存在
    const [bubble] = await pool.query('SELECT id FROM bubbles WHERE id = ? AND status IN ("active", "approved")', [bubbleId]);
    if (bubble.length === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    // 检查是否已经点赞
    const [existingLike] = await pool.query('SELECT id FROM bubble_likes WHERE bubble_id = ? AND user_id = ?', [bubbleId, userId]);
    
    let liked = false;
    if (existingLike.length > 0) {
      // 取消点赞
      await retryOnDeadlock(async () => {
        await pool.query('DELETE FROM bubble_likes WHERE bubble_id = ? AND user_id = ?', [bubbleId, userId]);
      });
      liked = false;
    } else {
      // 点赞
      await retryOnDeadlock(async () => {
        await pool.query('INSERT INTO bubble_likes (bubble_id, user_id) VALUES (?, ?)', [bubbleId, userId]);
      });
      liked = true;
    }
    
    // 获取最新的点赞数量
    const [likeCount] = await pool.query('SELECT like_count FROM bubbles WHERE id = ?', [bubbleId]);
    
    res.json({
      success: true,
      message: liked ? '点赞成功' : '取消点赞成功',
      liked: liked,
      likes_count: likeCount[0].like_count
    });
    
  } catch (err) {
    console.error('点赞操作错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 获取泡泡评论列表
app.get('/api/bubbles/:id/comments', async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const bubbleId = req.params.id;
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    
    const [comments] = await pool.query(`
      SELECT 
        c.id,
        c.content,
        c.parent_id,
        c.created_at,
        u.id as user_id,
        u.nickname,
        u.avatar_url,
        parent_u.nickname as parent_user_nickname
      FROM bubble_comments c
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN bubble_comments parent_c ON c.parent_id = parent_c.id
      LEFT JOIN users parent_u ON parent_c.user_id = parent_u.id
      WHERE c.bubble_id = ? AND c.status = 'active'
      ORDER BY c.created_at ASC
      LIMIT ? OFFSET ?
    `, [bubbleId, parseInt(limit), parseInt(offset)]);
    
    const processedComments = comments.map(comment => ({
      ...comment,
      avatar_url: comment.avatar_url ? (comment.avatar_url.startsWith('http') ? comment.avatar_url : `${BASE_URL}${comment.avatar_url}`) : null
    }));
    
    res.json({
      success: true,
      data: processedComments
    });
    
  } catch (err) {
    console.error('获取评论列表错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 发表评论
app.post('/api/bubbles/:id/comments', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const bubbleId = req.params.id;
    const { content, parent_id } = req.body;
    
    if (!content || content.trim().length === 0) {
      return res.status(400).json({ error: '评论内容不能为空' });
    }
    
    if (content.length > 200) {
      return res.status(400).json({ error: '评论内容不能超过200字' });
    }
    
    // 检查泡泡是否存在
    const [bubble] = await pool.query('SELECT id FROM bubbles WHERE id = ? AND status IN ("active", "approved")', [bubbleId]);
    if (bubble.length === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    // 如果是回复评论，检查父评论是否存在
    if (parent_id) {
      const [parentComment] = await pool.query('SELECT id FROM bubble_comments WHERE id = ? AND bubble_id = ? AND status = "active"', [parent_id, bubbleId]);
      if (parentComment.length === 0) {
        return res.status(404).json({ error: '父评论不存在' });
      }
    }
    
    // 使用死锁重试机制插入评论
    const result = await retryOnDeadlock(async () => {
      const [insertResult] = await pool.query(`
        INSERT INTO bubble_comments (bubble_id, user_id, parent_id, content)
        VALUES (?, ?, ?, ?)
      `, [bubbleId, req.user.id, parent_id || null, content.trim()]);
      return insertResult;
    });

    // 获取刚创建的评论详情
    const [comment] = await pool.query(`
      SELECT 
        c.id,
        c.content,
        c.parent_id,
        c.created_at,
        u.id as user_id,
        u.nickname,
        u.avatar_url
      FROM bubble_comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id = ?
    `, [result.insertId]);
    
    const processedComment = {
      ...comment[0],
      avatar_url: comment[0].avatar_url ? (comment[0].avatar_url.startsWith('http') ? comment[0].avatar_url : `${BASE_URL}${comment[0].avatar_url}`) : null
    };
    
    res.status(201).json({
      success: true,
      message: '评论发表成功',
      data: processedComment
    });
    
  } catch (err) {
    console.error('发表评论错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 删除泡泡（仅作者可删除）
app.delete('/api/bubbles/:id', authenticateToken, async (req, res) => {
  if (!requireDB(res)) return;
  
  try {
    const bubbleId = req.params.id;
    const userId = req.user.id;
    
    // 检查泡泡是否存在且属于当前用户
    const [bubble] = await pool.query('SELECT user_id FROM bubbles WHERE id = ? AND status = "active"', [bubbleId]);
    if (bubble.length === 0) {
      return res.status(404).json({ error: '泡泡不存在' });
    }
    
    if (bubble[0].user_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: '无权删除此泡泡' });
    }
    
    // 软删除泡泡
    await pool.query('UPDATE bubbles SET status = "deleted" WHERE id = ?', [bubbleId]);
    
    res.json({
      success: true,
      message: '泡泡删除成功'
    });
    
  } catch (err) {
    console.error('删除泡泡错误:', err);
    res.status(500).json({ error: '服务器错误' });
  }
});

// 静态文件服务 - 提供前端页面访问
app.use(express.static(path.resolve(__dirname, '../../')));

// 启动
(async () => {
  if (AUTO_INIT) {
    await initDatabase();
  }
  app.listen(PORT, () => {
    console.log(`[Server] running at http://localhost:${PORT}/`);
  });
})();