import { Product, Order, UserProfile } from '../types';

/**
 * Escapes values for SQL insert queries safely
 */
function escapeSqlValue(val: any): string {
  if (val === null || val === undefined) {
    return 'NULL';
  }
  if (typeof val === 'number') {
    return isNaN(val) ? '0' : val.toString();
  }
  if (typeof val === 'boolean') {
    return val ? '1' : '0';
  }
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  const str = String(val);
  return `'${str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;
}

/**
 * Generates full MySQL SQL export file string from users, products, and orders
 */
export function generateMysqlExportSql(
  users: UserProfile[],
  products: Product[],
  orders: Order[]
): string {
  let sql = `-- ====================================================================\n`;
  sql += `-- MySQL Data Export Generated on: ${new Date().toISOString()}\n`;
  sql += `-- System: Order & Logistics Management System\n`;
  sql += `-- ====================================================================\n\n`;

  sql += `-- USE \`order_mgmt_db\`;\n\n`;
  sql += `SET FOREIGN_KEY_CHECKS = 0;\n\n`;

  // 1. Export Users
  if (users.length > 0) {
    sql += `-- --------------------------------------------------------------------\n`;
    sql += `-- Data for Table: users (${users.length} records)\n`;
    sql += `-- --------------------------------------------------------------------\n`;
    users.forEach((u) => {
      const permsJson = u.permissions ? JSON.stringify(u.permissions) : null;
      sql += `INSERT INTO \`users\` (\`uid\`, \`email\`, \`display_name\`, \`photo_url\`, \`role\`, \`status\`, \`expires_at\`, \`sender_name\`, \`sender_phone\`, \`sender_address\`, \`permissions\`, \`created_by\`, \`created_at\`) VALUES (\n`;
      sql += `  ${escapeSqlValue(u.uid)},\n`;
      sql += `  ${escapeSqlValue(u.email)},\n`;
      sql += `  ${escapeSqlValue(u.displayName)},\n`;
      sql += `  ${escapeSqlValue(u.photoURL)},\n`;
      sql += `  ${escapeSqlValue(u.role || 'user')},\n`;
      sql += `  ${escapeSqlValue(u.status || 'active')},\n`;
      sql += `  ${u.expiresAt ? escapeSqlValue(u.expiresAt.replace('T', ' ').substring(0, 19)) : 'NULL'},\n`;
      sql += `  ${escapeSqlValue(u.senderName)},\n`;
      sql += `  ${escapeSqlValue(u.senderPhone)},\n`;
      sql += `  ${escapeSqlValue(u.senderAddress)},\n`;
      sql += `  ${escapeSqlValue(permsJson)},\n`;
      sql += `  ${escapeSqlValue(u.createdBy)},\n`;
      sql += `  ${escapeSqlValue(u.createdAt ? u.createdAt.replace('T', ' ').substring(0, 19) : new Date().toISOString().replace('T', ' ').substring(0, 19))}\n`;
      sql += `) ON DUPLICATE KEY UPDATE \`display_name\` = VALUES(\`display_name\`), \`role\` = VALUES(\`role\`);\n\n`;
    });
  }

  // 2. Export Products
  if (products.length > 0) {
    sql += `-- --------------------------------------------------------------------\n`;
    sql += `-- Data for Table: products (${products.length} records)\n`;
    sql += `-- --------------------------------------------------------------------\n`;
    products.forEach((p) => {
      sql += `INSERT INTO \`products\` (\`id\`, \`user_id\`, \`name\`, \`price\`, \`cost_price\`, \`category\`, \`barcode\`, \`description\`, \`sku\`, \`stock\`, \`created_at\`) VALUES (\n`;
      sql += `  ${escapeSqlValue(p.id)},\n`;
      sql += `  ${escapeSqlValue(p.userId || 'admin_system_root')},\n`;
      sql += `  ${escapeSqlValue(p.name)},\n`;
      sql += `  ${escapeSqlValue(p.price)},\n`;
      sql += `  ${escapeSqlValue(p.costPrice || 0)},\n`;
      sql += `  ${escapeSqlValue(p.category || 'ທົ່ວໄປ')},\n`;
      sql += `  ${escapeSqlValue(p.barcode)},\n`;
      sql += `  ${escapeSqlValue(p.description)},\n`;
      sql += `  ${escapeSqlValue(p.sku)},\n`;
      sql += `  ${escapeSqlValue(p.stock)},\n`;
      sql += `  ${escapeSqlValue(p.createdAt ? p.createdAt.replace('T', ' ').substring(0, 19) : new Date().toISOString().replace('T', ' ').substring(0, 19))}\n`;
      sql += `) ON DUPLICATE KEY UPDATE \`name\` = VALUES(\`name\`), \`price\` = VALUES(\`price\`), \`stock\` = VALUES(\`stock\`);\n\n`;
    });
  }

  // 3. Export Orders & Order Items
  if (orders.length > 0) {
    sql += `-- --------------------------------------------------------------------\n`;
    sql += `-- Data for Table: orders (${orders.length} records)\n`;
    sql += `-- --------------------------------------------------------------------\n`;
    orders.forEach((o) => {
      sql += `INSERT INTO \`orders\` (\`id\`, \`user_id\`, \`customer_name\`, \`customer_phone\`, \`customer_address\`, \`total_amount\`, \`discount\`, \`status\`, \`tracking_number\`, \`shipping_company\`, \`payment_method\`, \`payment_status\`, \`payment_slip\`, \`is_printed\`, \`created_by_name\`, \`created_by_email\`, \`created_by_id\`, \`created_at\`, \`updated_at\`) VALUES (\n`;
      sql += `  ${escapeSqlValue(o.id)},\n`;
      sql += `  ${escapeSqlValue(o.userId || 'admin_system_root')},\n`;
      sql += `  ${escapeSqlValue(o.customerName)},\n`;
      sql += `  ${escapeSqlValue(o.customerPhone)},\n`;
      sql += `  ${escapeSqlValue(o.customerAddress)},\n`;
      sql += `  ${escapeSqlValue(o.totalAmount)},\n`;
      sql += `  ${escapeSqlValue(o.discount || 0)},\n`;
      sql += `  ${escapeSqlValue(o.status || 'pending')},\n`;
      sql += `  ${escapeSqlValue(o.trackingNumber)},\n`;
      sql += `  ${escapeSqlValue(o.shippingCompany)},\n`;
      sql += `  ${escapeSqlValue(o.paymentMethod || 'cod')},\n`;
      sql += `  ${escapeSqlValue(o.paymentStatus || 'pending')},\n`;
      sql += `  ${escapeSqlValue(o.paymentSlip)},\n`;
      sql += `  ${escapeSqlValue(o.isPrinted ? 1 : 0)},\n`;
      sql += `  ${escapeSqlValue(o.createdByName)},\n`;
      sql += `  ${escapeSqlValue(o.createdByEmail)},\n`;
      sql += `  ${escapeSqlValue(o.createdById)},\n`;
      sql += `  ${escapeSqlValue(o.createdAt ? o.createdAt.replace('T', ' ').substring(0, 19) : new Date().toISOString().replace('T', ' ').substring(0, 19))},\n`;
      sql += `  ${escapeSqlValue(o.updatedAt ? o.updatedAt.replace('T', ' ').substring(0, 19) : new Date().toISOString().replace('T', ' ').substring(0, 19))}\n`;
      sql += `) ON DUPLICATE KEY UPDATE \`status\` = VALUES(\`status\`), \`total_amount\` = VALUES(\`total_amount\`);\n\n`;

      if (o.items && o.items.length > 0) {
        o.items.forEach((item) => {
          sql += `INSERT INTO \`order_items\` (\`order_id\`, \`product_id\`, \`product_name\`, \`price\`, \`quantity\`, \`is_custom\`) VALUES (\n`;
          sql += `  ${escapeSqlValue(o.id)},\n`;
          sql += `  ${escapeSqlValue(item.productId)},\n`;
          sql += `  ${escapeSqlValue(item.productName)},\n`;
          sql += `  ${escapeSqlValue(item.price)},\n`;
          sql += `  ${escapeSqlValue(item.quantity)},\n`;
          sql += `  ${escapeSqlValue(item.isCustom ? 1 : 0)}\n`;
          sql += `);\n`;
        });
        sql += `\n`;
      }
    });
  }

  sql += `SET FOREIGN_KEY_CHECKS = 1;\n`;
  return sql;
}

/**
 * Download a file in the browser
 */
export function downloadSqlFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
