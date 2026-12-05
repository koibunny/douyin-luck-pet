USE `myapp`;
CREATE TABLE IF NOT EXISTS `pet_accounts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `owner_hash` CHAR(64) NOT NULL COMMENT '应用内用户身份摘要',
  `state_json` JSON NULL COMMENT '宠物资产和成长存档',
  `revision` BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '存档更新版本',
  `create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pet_owner` (`owner_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='好运宠物账号存档';
CREATE TABLE IF NOT EXISTS `pet_operations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `owner_hash` CHAR(64) NOT NULL COMMENT '应用内用户身份摘要',
  `operation_id` VARCHAR(80) NOT NULL COMMENT '客户端操作幂等标识',
  `action_name` VARCHAR(32) NOT NULL COMMENT '操作名称',
  `result_json` JSON NOT NULL COMMENT '只含成功标记和技术会话号的收据',
  `create_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_pet_operation` (`owner_hash`,`operation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='好运宠物操作幂等收据';
