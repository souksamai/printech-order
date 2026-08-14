-- ====================================================================
-- MySQL Database Schema for Order Management System
-- Version: 1.0.0
-- Description: Standard MySQL 8.0+ / MariaDB Database DDL Script
-- ====================================================================

-- 1. Create Database (ປິດໄວ້ ເພື່ອໃຫ້ສາມາດ Import ເຂົ້າ Database ໃນ Hosting/cPanel ໄດ້ໂດຍບໍ່ຕິດ Error #1044)
-- CREATE DATABASE IF NOT EXISTS `order_mgmt_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE `order_mgmt_db`;

-- --------------------------------------------------------------------
-- Table: users
-- --------------------------------------------------------------------
DROP TABLE IF EXISTS `order_items`;
DROP TABLE IF EXISTS `orders`;
DROP TABLE IF EXISTS `products`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `uid` VARCHAR(128) NOT NULL UNIQUE,
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `username` VARCHAR(100),
  `password` VARCHAR(255),
  `display_name` VARCHAR(255) NOT NULL,
  `photo_url` TEXT,
  `role` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  `expires_at` DATETIME NULL,
  `status` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  `sender_name` VARCHAR(255) DEFAULT NULL,
  `sender_phone` VARCHAR(50) DEFAULT NULL,
  `sender_address` TEXT DEFAULT NULL,
  `permissions` JSON DEFAULT NULL,
  `created_by` VARCHAR(128) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_users_email` (`email`),
  INDEX `idx_users_role` (`role`),
  INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------
-- Table: products
-- --------------------------------------------------------------------
CREATE TABLE `products` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `cost_price` DECIMAL(12, 2) DEFAULT 0.00,
  `category` VARCHAR(100) DEFAULT 'ທົ່ວໄປ',
  `barcode` VARCHAR(100) DEFAULT NULL,
  `description` TEXT DEFAULT NULL,
  `sku` VARCHAR(100) NOT NULL,
  `stock` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_products_user_id` (`user_id`),
  INDEX `idx_products_sku` (`sku`),
  INDEX `idx_products_barcode` (`barcode`),
  CONSTRAINT `fk_products_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------
-- Table: orders
-- --------------------------------------------------------------------
CREATE TABLE `orders` (
  `id` VARCHAR(128) PRIMARY KEY,
  `user_id` VARCHAR(128) NOT NULL,
  `customer_name` VARCHAR(255) NOT NULL,
  `customer_phone` VARCHAR(50) NOT NULL,
  `customer_address` TEXT NOT NULL,
  `total_amount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `discount` DECIMAL(12, 2) DEFAULT 0.00,
  `status` ENUM('pending', 'shipping', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  `tracking_number` VARCHAR(100) NOT NULL,
  `shipping_company` VARCHAR(100) NOT NULL,
  `payment_method` ENUM('cod', 'transfer') DEFAULT 'cod',
  `payment_status` ENUM('pending', 'paid', 'cod', 'unpaid') DEFAULT 'pending',
  `payment_slip` TEXT DEFAULT NULL,
  `is_printed` TINYINT(1) NOT NULL DEFAULT 0,
  `created_by_name` VARCHAR(255) DEFAULT NULL,
  `created_by_email` VARCHAR(255) DEFAULT NULL,
  `created_by_id` VARCHAR(128) DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_orders_user_id` (`user_id`),
  INDEX `idx_orders_status` (`status`),
  INDEX `idx_orders_tracking` (`tracking_number`),
  INDEX `idx_orders_customer_phone` (`customer_phone`),
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`uid`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------
-- Table: order_items
-- --------------------------------------------------------------------
CREATE TABLE `order_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `order_id` VARCHAR(128) NOT NULL,
  `product_id` VARCHAR(128) NOT NULL,
  `product_name` VARCHAR(255) NOT NULL,
  `price` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `quantity` INT NOT NULL DEFAULT 1,
  `is_custom` TINYINT(1) DEFAULT 0,
  INDEX `idx_order_items_order_id` (`order_id`),
  INDEX `idx_order_items_product_id` (`product_id`),
  CONSTRAINT `fk_order_items_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------------------
-- Seed Initial Admin User
-- --------------------------------------------------------------------
INSERT INTO `users` (
  `uid`, `email`, `username`, `password`, `display_name`, `role`, `status`, `permissions`
) VALUES (
  'admin_system_root', 
  'admin@example.com', 
  'admin', 
  'admin123456', 
  'Super Admin', 
  'admin', 
  'active', 
  '["overview", "customers", "products", "new-order", "orders-list", "print-label", "settings", "user-management"]'
) ON DUPLICATE KEY UPDATE `display_name` = VALUES(`display_name`);
