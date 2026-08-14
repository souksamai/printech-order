export interface Product {
  id: string;
  name: string;
  price: number;
  costPrice?: number; // ລາຄາຕົ້ນທຶນ ເພື່ອຄຳນວນກຳໄລ
  category?: string;  // ປະເພດສິນຄ້າ
  barcode?: string;   // ລະຫັດບາໂຄດ
  description: string;
  sku: string;
  stock: number;
  createdAt: string;
  userId?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  isCustom?: boolean;
}

export type OrderStatus = 'pending' | 'shipping' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: OrderItem[];
  totalAmount: number;
  discount?: number;
  status: OrderStatus;
  trackingNumber: string;
  shippingCompany: string;
  paymentMethod?: 'cod' | 'transfer';
  paymentStatus?: 'pending' | 'paid' | 'cod' | 'unpaid';
  paymentSlip?: string;
  createdAt: string;
  updatedAt: string;
  userId: string;
  isPrinted?: boolean;
  printedAt?: string;
  createdByName?: string;
  createdByEmail?: string;
  createdById?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'admin' | 'user';
  expiresAt: string | null; // ISO Date String, null for unlimited
  status: 'active' | 'inactive' | 'suspended';
  createdAt: string;
  senderName?: string;
  senderPhone?: string;
  senderAddress?: string;
  permissions?: string[]; // Array of module IDs allowed for access
  createdBy?: string; // Parent Shop Owner UID
}

export const ALL_PERMISSIONS_LIST = [
  { id: 'overview', name: '📊 ພາບລວມລະບົບ (Overview)', description: 'ເບິ່ງສະຖິຕິ ແລະ ຍອດຂາຍ' },
  { id: 'customers', name: '👥 ຂໍ້ມູນລູກຄ້າ (Customers)', description: 'ຈັດການຂໍ້ມູນລູກຄ້າ' },
  { id: 'products', name: '📦 ລາຍການສິນຄ້າ (Products)', description: 'ເພີ່ມ/ແກ້ໄຂ ສິນຄ້າ' },
  { id: 'new-order', name: '📝 ສ້າງອໍເດີໃໝ່ (Create Order)', description: 'ອອກອໍເດີໃໝ່' },
  { id: 'orders-list', name: '📋 ກວດຍອດ / ລາຍການອໍເດີ (Orders List)', description: 'ກວດເບິ່ງອໍເດີ & ອັບເດດສະຖານະ' },
  { id: 'print-label', name: '🖨️ ພິມໃບຕິດກ່ອງ (Print Label)', description: 'ພິມສະຕິກເກີຈັດສົ່ງ' },
  { id: 'settings', name: '⚙️ ການຕັ້ງຄ່າ (Settings)', description: 'ຕັ້ງຄ່າຜູ້ສົ່ງ & ລະບົບ' },
  { id: 'user-management', name: '🛡️ ຈັດການຜູ້ໃຊ້ງານ (User Management)', description: 'ເພີ່ມ, ລົບ ແລະ ກຳນົດສິດ' },
];

