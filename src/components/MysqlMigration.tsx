import React, { useState } from 'react';
import { 
  Database, 
  Download, 
  FileText, 
  Server, 
  CheckCircle, 
  AlertCircle, 
  Copy, 
  ExternalLink, 
  Terminal, 
  Code, 
  Layers,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  HardDrive
} from 'lucide-react';
import { Product, Order, UserProfile } from '../types';
import { generateMysqlExportSql, downloadSqlFile } from '../services/mysqlExporter';
import { getProducts, getOrders, getAllUserProfiles } from '../firebase';

interface MysqlMigrationProps {
  userProfile?: UserProfile | null;
}

export default function MysqlMigration({ userProfile }: MysqlMigrationProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [exportStats, setExportStats] = useState<{ users: number; products: number; orders: number } | null>(null);

  // MySQL Connection form state for testing or configuring local/remote server
  const [mysqlHost, setMysqlHost] = useState('localhost');
  const [mysqlPort, setMysqlPort] = useState('3306');
  const [mysqlUser, setMysqlUser] = useState('root');
  const [mysqlPassword, setMysqlPassword] = useState('');
  const [mysqlDatabase, setMysqlDatabase] = useState('order_mgmt_db');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testingConnection, setTestingConnection] = useState(false);

  // Download schema.sql file
  const handleDownloadSchema = async () => {
    const fallbackSchema = `-- ====================================================================
-- MySQL Database Schema for Order Management System
-- Version: 1.0.0
-- Description: Standard MySQL 8.0+ / MariaDB Database DDL Script
-- ====================================================================

DROP TABLE IF EXISTS \`order_items\`;
DROP TABLE IF EXISTS \`orders\`;
DROP TABLE IF EXISTS \`products\`;
DROP TABLE IF EXISTS \`users\`;

CREATE TABLE \`users\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`uid\` VARCHAR(128) NOT NULL UNIQUE,
  \`email\` VARCHAR(255) NOT NULL UNIQUE,
  \`username\` VARCHAR(100),
  \`password\` VARCHAR(255),
  \`display_name\` VARCHAR(255) NOT NULL,
  \`photo_url\` TEXT,
  \`role\` ENUM('admin', 'user') NOT NULL DEFAULT 'user',
  \`expires_at\` DATETIME NULL,
  \`status\` ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
  \`sender_name\` VARCHAR(255) DEFAULT NULL,
  \`sender_phone\` VARCHAR(50) DEFAULT NULL,
  \`sender_address\` TEXT DEFAULT NULL,
  \`permissions\` JSON DEFAULT NULL,
  \`created_by\` VARCHAR(128) DEFAULT NULL,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_users_email\` (\`email\`),
  INDEX \`idx_users_role\` (\`role\`),
  INDEX \`idx_users_status\` (\`status\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`products\` (
  \`id\` VARCHAR(128) PRIMARY KEY,
  \`user_id\` VARCHAR(128) NOT NULL,
  \`name\` VARCHAR(255) NOT NULL,
  \`price\` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  \`cost_price\` DECIMAL(12, 2) DEFAULT 0.00,
  \`category\` VARCHAR(100) DEFAULT 'ທົ່ວໄປ',
  \`barcode\` VARCHAR(100) DEFAULT NULL,
  \`description\` TEXT DEFAULT NULL,
  \`sku\` VARCHAR(100) NOT NULL,
  \`stock\` INT NOT NULL DEFAULT 0,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_products_user_id\` (\`user_id\`),
  INDEX \`idx_products_sku\` (\`sku\`),
  INDEX \`idx_products_barcode\` (\`barcode\`),
  CONSTRAINT \`fk_products_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`uid\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`orders\` (
  \`id\` VARCHAR(128) PRIMARY KEY,
  \`user_id\` VARCHAR(128) NOT NULL,
  \`customer_name\` VARCHAR(255) NOT NULL,
  \`customer_phone\` VARCHAR(50) NOT NULL,
  \`customer_address\` TEXT NOT NULL,
  \`total_amount\` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  \`discount\` DECIMAL(12, 2) DEFAULT 0.00,
  \`status\` ENUM('pending', 'shipping', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
  \`tracking_number\` VARCHAR(100) NOT NULL,
  \`shipping_company\` VARCHAR(100) NOT NULL,
  \`payment_method\` ENUM('cod', 'transfer') DEFAULT 'cod',
  \`payment_status\` ENUM('pending', 'paid', 'cod', 'unpaid') DEFAULT 'pending',
  \`payment_slip\` TEXT DEFAULT NULL,
  \`is_printed\` TINYINT(1) NOT NULL DEFAULT 0,
  \`created_by_name\` VARCHAR(255) DEFAULT NULL,
  \`created_by_email\` VARCHAR(255) DEFAULT NULL,
  \`created_by_id\` VARCHAR(128) DEFAULT NULL,
  \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  \`updated_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX \`idx_orders_user_id\` (\`user_id\`),
  INDEX \`idx_orders_status\` (\`status\`),
  INDEX \`idx_orders_tracking\` (\`tracking_number\`),
  INDEX \`idx_orders_customer_phone\` (\`customer_phone\`),
  CONSTRAINT \`fk_orders_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`uid\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE \`order_items\` (
  \`id\` INT AUTO_INCREMENT PRIMARY KEY,
  \`order_id\` VARCHAR(128) NOT NULL,
  \`product_id\` VARCHAR(128) NOT NULL,
  \`product_name\` VARCHAR(255) NOT NULL,
  \`price\` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  \`quantity\` INT NOT NULL DEFAULT 1,
  \`is_custom\` TINYINT(1) DEFAULT 0,
  INDEX \`idx_order_items_order_id\` (\`order_id\`),
  INDEX \`idx_order_items_product_id\` (\`product_id\`),
  CONSTRAINT \`fk_order_items_order\` FOREIGN KEY (\`order_id\`) REFERENCES \`orders\` (\`id\`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO \`users\` (
  \`uid\`, \`email\`, \`username\`, \`password\`, \`display_name\`, \`role\`, \`status\`, \`permissions\`
) VALUES (
  'admin_system_root', 
  'admin@example.com', 
  'admin', 
  'admin123456', 
  'Super Admin', 
  'admin', 
  'active', 
  '["overview", "customers", "products", "new-order", "orders-list", "print-label", "settings", "user-management"]'
) ON DUPLICATE KEY UPDATE \`display_name\` = VALUES(\`display_name\`);
`;

    try {
      const response = await fetch('/schema.sql');
      if (response.ok) {
        const sqlText = await response.text();
        downloadSqlFile('schema.sql', sqlText);
      } else {
        downloadSqlFile('schema.sql', fallbackSchema);
      }
    } catch (err) {
      downloadSqlFile('schema.sql', fallbackSchema);
    }
  };

  // Generate & Download Data Backup SQL file from current system state
  const handleExportDataSql = async () => {
    setIsExporting(true);
    try {
      const [productsList, ordersList, usersList] = await Promise.all([
        getProducts(),
        getOrders(),
        getAllUserProfiles()
      ]);

      setExportStats({
        users: usersList.length,
        products: productsList.length,
        orders: ordersList.length
      });

      const sqlContent = generateMysqlExportSql(usersList, productsList, ordersList);
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadSqlFile(`mysql_data_export_${dateStr}.sql`, sqlContent);
    } catch (err) {
      console.error('Export error:', err);
      alert('ເກີດຂໍ້ຜິດພາດໃນການສ້າງໄຟລ໌ Export SQL');
    } finally {
      setIsExporting(false);
    }
  };

  // Test MySQL Connection via Express Server API
  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/mysql/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          host: mysqlHost,
          port: mysqlPort,
          user: mysqlUser,
          password: mysqlPassword,
          database: mysqlDatabase
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setTestResult({
          success: true,
          message: data.message || 'ເຊື່ອມຕໍ່ກັບ MySQL Server ສຳເລັດແລ້ວ! 🟢'
        });
      } else {
        setTestResult({
          success: false,
          message: data.message || 'ບໍ່ສາມາດເຊື່ອມຕໍ່ກັບ MySQL Server ໄດ້ (ກວດສອບ Host, User, Pass, Database) 🔴'
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: 'ບໍ່ສາມາດຕິດຕໍ່ກັບ Server API ເພື່ອກວດສອບ connection ໄດ້.'
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const envContent = `MYSQL_HOST=${mysqlHost}\nMYSQL_PORT=${mysqlPort}\nMYSQL_USER=${mysqlUser}\nMYSQL_PASSWORD=${mysqlPassword}\nMYSQL_DATABASE=${mysqlDatabase}`;

  const copyToClipboard = (text: string, setCopied: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-md space-y-3">
        <div className="flex items-center space-x-3">
          <div className="p-3 bg-blue-500/20 text-blue-300 rounded-xl border border-blue-400/30">
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-black tracking-tight">🗄️ ລະບົບຍ້າຍຖານຂໍ້ມູນໄປ MySQL (Firebase to MySQL Migration)</h3>
            <p className="text-xs text-blue-200/80 font-medium">
              ດາວໂຫຼດໂຄງສ້າງ Table (DDL) ແລະ Export ຂໍ້ມູນທັງໝົດເປັນ SQL Insert Script ເພື່ອນຳໄປໃຊ້ໃນ MySQL / MariaDB / phpMyAdmin / cPanel
            </p>
          </div>
        </div>
      </div>

      {/* Main Migration Actions: Download Schema & Export Data */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Step 1: Download Schema Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 hover:border-blue-300 transition-all">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2.5">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs">1</span>
              <h4 className="text-sm font-bold text-slate-800">1. ດາວໂຫຼດ ໂຄງສ້າງ Table (schema.sql)</h4>
            </div>
            <FileText className="w-5 h-5 text-blue-600" />
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            ໄຟລ໌ນີ້ປະກອບມີຄຳສັ່ງ <code className="bg-slate-100 px-1.5 py-0.5 rounded text-blue-700 font-mono text-[11px]">CREATE TABLE</code> ສຳລັບ <strong>users</strong>, <strong>products</strong>, <strong>orders</strong>, ແລະ <strong>order_items</strong> ພ້ອມ Primary Keys, Foreign Keys ແລະ Indexes.
          </p>

          <button
            type="button"
            onClick={handleDownloadSchema}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ດາວໂຫຼດ schema.sql (MySQL DDL)</span>
          </button>
        </div>

        {/* Step 2: Export Current Data Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 hover:border-emerald-300 transition-all">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2.5">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs">2</span>
              <h4 className="text-sm font-bold text-slate-800">2. Export ຂໍ້ມູນທັງໝົດ (Data Insert Script)</h4>
            </div>
            <HardDrive className="w-5 h-5 text-emerald-600" />
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            ແປງຂໍ້ມູນສິນຄ້າ, ອໍເດີລູກຄ້າ ແລະ ຜູ້ໃຊ້ງານ ປະຈຸບັນ ໃນ Firebase/Local ໃຫ້ເປັນຄຳສັ່ງ <code className="bg-slate-100 px-1.5 py-0.5 rounded text-emerald-700 font-mono text-[11px]">INSERT INTO</code> ເພື່ອນຳເຂົ້າ MySQL ໄດ້ 100%.
          </p>

          <button
            type="button"
            onClick={handleExportDataSql}
            disabled={isExporting}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>{isExporting ? 'ກຳລັງສ້າງໄຟລ໌ SQL Export...' : 'Export ຂໍ້ມູນເປັນ mysql_data_export.sql'}</span>
          </button>

          {exportStats && (
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-[11px] text-emerald-800 flex justify-around font-semibold">
              <span>👤 ຜູ້ໃຊ້: {exportStats.users}</span>
              <span>📦 ສິນຄ້າ: {exportStats.products}</span>
              <span>📋 ອໍເດີ: {exportStats.orders}</span>
            </div>
          )}
        </div>
      </div>

      {/* Step-by-Step Instructions Accordion/Guide */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
          <Terminal className="w-4 h-4 text-indigo-600" />
          <span>ຄຳແນະນຳຂັ້ນຕອນການນຳໄຟລ໌ SQL ໄປຕິດຕັ້ງໃນ MySQL / phpMyAdmin</span>
        </h4>

        {/* Error #1044 Tip Box */}
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
          <strong className="flex items-center gap-1.5 text-amber-800 font-bold">
            💡 ວິທີແກ້ໄຂ Error #1044 (Access denied for user ... to database 'order_mgmt_db'):
          </strong>
          <p className="text-[11px] leading-relaxed text-amber-800/90">
            Error ນີ້ເກີດຈາກການທີ່ User ໃນ cPanel/Shared Hosting ບໍ່ມີສິດສ້າງ Database ຜ່ານ SQL Script.
            <br />
            <strong>ວິທີແກ້:</strong> ເຂົ້າ cPanel ➡️ ເມນູ MySQL Databases ➡️ ສ້າງ Database ຂອງທ່ານ (ເຊັ່ນ: <code className="bg-amber-100 px-1 rounded">zaorlszw_order_db</code>) ➡️ ຄລິກເລືອກ Database ນັ້ນໃນ phpMyAdmin ກ່ອນ ➡️ ແລ້ວຄ່ອຍຄລິກ <strong>Import</strong> ໄຟລ໌ <code className="bg-amber-100 px-1 rounded">schema.sql</code> ທີ່ອັບເດດໃໝ່ນີ້.
          </p>
        </div>

        <div className="space-y-4 text-xs text-slate-600">
          <div className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs">1</span>
            <div className="space-y-1">
              <strong className="text-slate-800 font-bold">ສ້າງ Database ໃນ MySQL Server / phpMyAdmin:</strong>
              <p className="text-slate-500">ເປີດ phpMyAdmin ຫຼື MySQL CLI ແລ້ວສ້າງ Database ໃໝ່ ຊື່ວ່າ <code className="bg-slate-100 text-indigo-700 font-mono px-1">order_mgmt_db</code> (ຄ່າເລີ່ມຕົ້ນ utf8mb4_unicode_ci).</p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs">2</span>
            <div className="space-y-1">
              <strong className="text-slate-800 font-bold">Import ໄຟລ໌ schema.sql:</strong>
              <p className="text-slate-500">ເຂົ້າໄປທີ່ເມນູ <strong>Import</strong> ໃນ phpMyAdmin ແລ້ວເລືອກໄຟລ໌ <code className="bg-slate-100 text-blue-700 font-mono px-1">schema.sql</code> ທີ່ດາວໂຫຼດໃນຂັ້ນຕອນທີ 1 ເພື່ອສ້າງ Tables.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs">3</span>
            <div className="space-y-1">
              <strong className="text-slate-800 font-bold">Import ໄຟລ໌ mysql_data_export.sql:</strong>
              <p className="text-slate-500">ເລືອກໄຟລ໌ <code className="bg-slate-100 text-emerald-700 font-mono px-1">mysql_data_export.sql</code> ທີ່ດາວໂຫຼດໃນຂັ້ນຕອນທີ 2 ເພື່ອຍ້າຍຂໍ້ມູນເກົ່າທັງໝົດເຂົ້າ MySQL.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs">4</span>
            <div className="space-y-1">
              <strong className="text-slate-800 font-bold">ຄຳສັ່ງ Import ຜ່ານ Command Line (Terminal):</strong>
              <div className="bg-slate-900 text-slate-100 p-3 rounded-xl font-mono text-[11px] relative mt-1 overflow-x-auto">
                <button
                  onClick={() => copyToClipboard('mysql -u root -p order_mgmt_db < schema.sql\nmysql -u root -p order_mgmt_db < mysql_data_export.sql', setCopiedScript)}
                  className="absolute top-2 right-2 text-slate-400 hover:text-white text-[10px] bg-slate-800 px-2 py-1 rounded cursor-pointer"
                >
                  {copiedScript ? 'ກ໋ອບປີ້ແລ້ວ!' : 'Copy'}
                </button>
                <code>
                  # 1. ສ້າງ Table structure<br/>
                  mysql -u root -p order_mgmt_db &lt; schema.sql<br/><br/>
                  # 2. ຍ້າຍຂໍ້ມູນເກົ່າເຂົ້າ MySQL<br/>
                  mysql -u root -p order_mgmt_db &lt; mysql_data_export.sql
                </code>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MySQL Connection Configuration & Live Connection Test */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
        <div className="flex items-center space-x-2.5 border-b border-slate-100 pb-3">
          <Server className="w-5 h-5 text-indigo-600" />
          <div>
            <h4 className="text-sm font-bold text-slate-800">3. ຕັ້ງຄ່າ ແລະ ທົດສອບການເຊື່ອມຕໍ່ MySQL Server (Configuration)</h4>
            <p className="text-[10px] text-slate-400">ກຳນົດ Host, Port, User, Password ເພື່ອທົດສອບການເຊື່ອມຕໍ່ ຫຼື Copy ໄປໃຊ້ໃນ .env</p>
          </div>
        </div>

        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 leading-relaxed">
          <strong>ℹ️ ໝາຍເຫດ ສຳລັບການທົດສອບ:</strong> Applet ນີ້ເຮັດວຽກຢູ່ເທິງ Cloud Container Server. ຫາກທ່ານໃສ່ <code>localhost</code> ຫຼື <code>127.0.0.1</code> ຈະຕິດ <code>ECONNREFUSED</code> ເພາະບໍ່ມີ MySQL daemon ຢູ່ໃນ Container. ຫາກຕ້ອງການທົດສອບການເຊື່ອມຕໍ່ກັບ Hosting / VPS ຈິງ, ໃຫ້ປ່ຽນ Host ເປັນ IP / Hostname ຂອງ Server ຈິງ ແລະ ເປີດ Remote MySQL (Allow IP / %) ຢູ່ Hosting ຂອງທ່ານ.
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Host / Server IP</label>
            <input
              type="text"
              value={mysqlHost}
              onChange={(e) => setMysqlHost(e.target.value)}
              placeholder="localhost ຫຼື 127.0.0.1"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Port</label>
            <input
              type="text"
              value={mysqlPort}
              onChange={(e) => setMysqlPort(e.target.value)}
              placeholder="3306"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Database Name</label>
            <input
              type="text"
              value={mysqlDatabase}
              onChange={(e) => setMysqlDatabase(e.target.value)}
              placeholder="order_mgmt_db"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">MySQL Username</label>
            <input
              type="text"
              value={mysqlUser}
              onChange={(e) => setMysqlUser(e.target.value)}
              placeholder="root"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">MySQL Password</label>
            <input
              type="password"
              value={mysqlPassword}
              onChange={(e) => setMysqlPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="w-full py-2 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {testingConnection ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>{testingConnection ? 'ກຳລັງທົດສອບ...' : 'ທົດສອບການເຊື່ອມຕໍ່ (Test)'}</span>
            </button>
          </div>
        </div>

        {testResult && (
          <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 ${
            testResult.success 
              ? 'bg-green-50 border-green-200 text-green-800' 
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            {testResult.success ? <CheckCircle className="w-4 h-4 text-green-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />}
            <span>{testResult.message}</span>
          </div>
        )}

        {/* Environment variables snippet */}
        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700">.env Configurations ທີ່ຈະນຳໄປໃຊ້ກັບ Node.js Backend:</span>
            <button
              onClick={() => copyToClipboard(envContent, setCopiedEnv)}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedEnv ? 'ກ໋ອບປີ້ແລ້ວ!' : 'Copy .env'}</span>
            </button>
          </div>
          <pre className="bg-slate-900 text-emerald-400 p-3 rounded-xl font-mono text-[11px]">
            {envContent}
          </pre>
        </div>
      </div>
    </div>
  );
}
