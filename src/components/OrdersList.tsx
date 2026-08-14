import React, { useState, useEffect } from 'react';
import { Order, OrderStatus, UserProfile, OrderItem, Product } from '../types';
import { getOrders, updateOrder, deleteOrder, getAllUserProfiles, getProducts } from '../firebase';
import BarcodeScannerModal from './BarcodeScannerModal';
import BulkUpdateModal from './BulkUpdateModal';
import CodSettlementModal from './CodSettlementModal';
import CodReminderModal from './CodReminderModal';
import { getOverdueCodOrders, getOverdueCodTotalAmount } from '../utils/codReminder';
import { 
  Search, 
  Clock, 
  Truck, 
  CheckCircle2, 
  XCircle, 
  Printer, 
  Edit3, 
  Trash2, 
  Filter, 
  AlertTriangle, 
  ExternalLink,
  DollarSign,
  Eye,
  CreditCard,
  MessageCircle,
  Copy,
  Check,
  FileSpreadsheet,
  Camera,
  ScanLine,
  Bell,
  CheckSquare,
  Square,
  AlertCircle,
  Download,
  Save,
  RotateCcw,
  QrCode,
  Upload,
  Sparkles,
  Image as ImageIcon,
  User,
  UserCheck,
  Plus,
  Minus,
  ShoppingCart,
  Layers,
  FileText,
  LayoutGrid,
  Table as TableIcon
} from 'lucide-react';

interface OrdersListProps {
  userId: string;
  userProfile?: UserProfile | null;
  onNavigate: (tab: string) => void;
  onSelectOrderForLabel: (order: Order) => void;
}

export default function OrdersList({ userId, userProfile, onNavigate, onSelectOrderForLabel }: OrdersListProps) {
  const canViewSales = userProfile?.role === 'admin' || !userProfile?.permissions || userProfile.permissions.includes('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(() => {
    const saved = localStorage.getItem('printech_orders_view_mode');
    return saved === 'cards' ? 'cards' : 'table';
  });

  // Date filter state
  const [dateFilterType, setDateFilterType] = useState<string>('all');
  const [customDate, setCustomDate] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const getLocalDateString = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const todayStr = getLocalDateString(new Date());
  
  const getYesterdayStr = () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return getLocalDateString(yesterday);
  };
  const yesterdayStr = getYesterdayStr();

  // Slip modal state
  const [activeSlipUrl, setActiveSlipUrl] = useState<string | null>(null);

  // Quick Status Modal States
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [newStatus, setNewStatus] = useState<OrderStatus>('pending');
  const [newPaymentStatus, setNewPaymentStatus] = useState<'paid' | 'cod' | 'unpaid'>('cod');
  const [trackingNo, setTrackingNo] = useState('');
  const [shippingCo, setShippingCo] = useState('');
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState<string | null>(null);
  const [isBarcodeScannerOpen, setIsBarcodeScannerOpen] = useState(false);

  // Full Edit Order Modal States
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editCustomerName, setEditCustomerName] = useState('');
  const [editCustomerPhone, setEditCustomerPhone] = useState('');
  const [editCustomerAddress, setEditCustomerAddress] = useState('');
  const [editShippingCompany, setEditShippingCompany] = useState('');
  const [editTrackingNumber, setEditTrackingNumber] = useState('');
  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('pending');
  const [editPaymentStatus, setEditPaymentStatus] = useState<'paid' | 'cod' | 'unpaid'>('cod');
  const [editItems, setEditItems] = useState<OrderItem[]>([]);
  const [editDiscount, setEditDiscount] = useState<number>(0);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Products selection for Edit Order Modal
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [addItemTab, setAddItemTab] = useState<'store' | 'custom'>('store');
  const [customProductName, setCustomProductName] = useState('');
  const [customProductPrice, setCustomProductPrice] = useState('');
  const [customProductQty, setCustomProductQty] = useState('1');

  // Batch Selection States & Modals
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [isBatchDeleteConfirmOpen, setIsBatchDeleteConfirmOpen] = useState(false);
  const [isBulkUpdateOpen, setIsBulkUpdateOpen] = useState(false);
  const [isCodSettlementOpen, setIsCodSettlementOpen] = useState(false);
  const [isCodReminderOpen, setIsCodReminderOpen] = useState(false);

  // Payment Reminder Modal State
  const [reminderOrder, setReminderOrder] = useState<Order | null>(null);
  const [reminderPhone, setReminderPhone] = useState('');
  const [reminderMessage, setReminderMessage] = useState('');
  const [isEditingReminder, setIsEditingReminder] = useState(false);
  const [isReminderCopied, setIsReminderCopied] = useState(false);
  const [isReminderSaved, setIsReminderSaved] = useState(false);
  const [reminderQrImage, setReminderQrImage] = useState<string>(() => {
    return localStorage.getItem('payment_reminder_qr_code') || '';
  });
  const qrFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setReminderQrImage(result);
        localStorage.setItem('payment_reminder_qr_code', result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveQrImage = () => {
    setReminderQrImage('');
    localStorage.removeItem('payment_reminder_qr_code');
    if (qrFileInputRef.current) {
      qrFileInputRef.current.value = '';
    }
  };

  const [isQrCopied, setIsQrCopied] = useState(false);

  const handleCopyQrImage = async () => {
    if (!reminderQrImage) return;
    try {
      const res = await fetch(reminderQrImage);
      const blob = await res.blob();
      let imageBlob = blob;
      if (blob.type !== 'image/png') {
        const img = new Image();
        img.src = reminderQrImage;
        await new Promise((resolve) => { img.onload = resolve; });
        const canvas = document.createElement('canvas');
        canvas.width = img.width || 300;
        canvas.height = img.height || 300;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0);
        imageBlob = await new Promise<Blob>((resolve) => 
          canvas.toBlob((b) => resolve(b || blob), 'image/png')
        );
      }
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': imageBlob })
      ]);
      setIsQrCopied(true);
      setTimeout(() => setIsQrCopied(false), 3000);
    } catch (err) {
      console.error("Error copying QR image to clipboard:", err);
      // Fallback download if direct clipboard write fails in some browsers
      const a = document.createElement('a');
      a.href = reminderQrImage;
      a.download = `QR_Payment_${reminderOrder?.orderNumber || 'code'}.png`;
      a.click();
      alert("ດາວໂຫຼດຮູບ QR ລົງໃນເຄື່ອງສຳເລັດແລ້ວ! ທ່ານສາມາດເລືອກຮູບແນບສົ່ງໃນ WhatsApp ໄດ້ເລີຍ.");
    }
  };

  // Unpaid Warning Alert Modal State
  const [unpaidAlertOrder, setUnpaidAlertOrder] = useState<Order | null>(null);

  // WhatsApp Share Modal State
  const [whatsappOrder, setWhatsappOrder] = useState<Order | null>(null);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    loadOrders();
  }, [userId]);

  async function loadOrders() {
    setLoading(true);
    try {
      const [data, profiles] = await Promise.all([
        getOrders(userId),
        getAllUserProfiles().catch(() => [])
      ]);
      setOrders(data);
      setAllProfiles(profiles);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  // Helper to determine creator name and staff status for an order
  const getCreatorInfo = (order: Order) => {
    let name = order.createdByName;
    let email = order.createdByEmail;
    let isStaff = false;

    const targetUid = order.createdById || order.userId;
    const match = allProfiles.find(p => p.uid === targetUid || (email && p.email?.toLowerCase() === email.toLowerCase()));

    if (match) {
      if (!name || name === 'Staff') {
        name = match.displayName || match.email.split('@')[0];
      }
      isStaff = !!(match.createdBy && match.role !== 'admin');
    } else if (!name && email) {
      name = email.split('@')[0];
    }

    if (!name) {
      if (userProfile && (order.userId === userProfile.uid || order.createdById === userProfile.uid)) {
        name = userProfile.displayName || 'ເຈົ້າຂອງຮ້ານ';
        isStaff = !!(userProfile.createdBy && userProfile.role !== 'admin');
      } else {
        name = 'ເຈົ້າຂອງຮ້ານ / Shop Owner';
      }
    }

    return { name, isStaff, uid: match?.uid || targetUid, email: match?.email || email };
  };

  const handleOpenStatusModal = (order: Order) => {
    setUpdatingOrderId(order.id);
    setNewStatus(order.status);
    setTrackingNo(order.trackingNumber || '');
    setShippingCo(order.shippingCompany || '');
    const currentPayStatus = order.paymentStatus || (order.paymentMethod === 'cod' ? 'cod' : 'paid');
    setNewPaymentStatus(currentPayStatus as any);
  };

  const handleOpenEditModal = async (order: Order) => {
    setEditingOrder(order);
    setEditCustomerName(order.customerName || '');
    setEditCustomerPhone(order.customerPhone || '');
    setEditCustomerAddress(order.customerAddress || '');
    setEditShippingCompany(order.shippingCompany || '');
    setEditTrackingNumber(order.trackingNumber || '');
    setEditOrderStatus(order.status || 'pending');
    setEditPaymentStatus((order.paymentStatus || (order.paymentMethod === 'cod' ? 'cod' : 'paid')) as any);
    setEditItems(order.items ? order.items.map(i => ({ ...i })) : []);
    setEditDiscount(order.discount || 0);

    try {
      const prods = await getProducts(userId);
      setAvailableProducts(prods);
    } catch (err) {
      console.error("Error loading products for edit modal:", err);
    }
  };

  const handleUpdateItemQty = (index: number, delta: number) => {
    setEditItems(prev => {
      const next = [...prev];
      const newQty = Math.max(1, next[index].quantity + delta);
      next[index] = { ...next[index], quantity: newQty };
      return next;
    });
  };

  const handleUpdateItemPrice = (index: number, price: number) => {
    setEditItems(prev => {
      const next = [...prev];
      next[index] = { ...next[index], price: Math.max(0, price) };
      return next;
    });
  };

  const handleRemoveItem = (index: number) => {
    setEditItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddItemFromStore = () => {
    if (!selectedProductId) return;
    const prod = availableProducts.find(p => p.id === selectedProductId);
    if (!prod) return;

    const existingIdx = editItems.findIndex(i => i.productId === prod.id);
    if (existingIdx !== -1) {
      handleUpdateItemQty(existingIdx, 1);
    } else {
      setEditItems(prev => [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          price: prod.price,
          quantity: 1,
          isCustom: false
        }
      ]);
    }
    setSelectedProductId('');
  };

  const handleAddCustomItem = () => {
    if (!customProductName.trim()) return;
    const price = parseFloat(customProductPrice) || 0;
    const qty = parseInt(customProductQty) || 1;

    setEditItems(prev => [
      ...prev,
      {
        productId: `custom_${Date.now()}`,
        productName: customProductName.trim(),
        price: price,
        quantity: qty,
        isCustom: true
      }
    ]);

    setCustomProductName('');
    setCustomProductPrice('');
    setCustomProductQty('1');
  };

  const handleSaveEditOrder = async () => {
    if (!editingOrder) return;
    if (!editCustomerName.trim() || !editCustomerPhone.trim()) {
      alert('ກະລຸນາປ້ອນຊື່ ແລະ ເບີໂທລູກຄ້າ');
      return;
    }
    if (editItems.length === 0) {
      alert('ກະລຸນາເພີ່ມສິນຄ້າຢ່າງນ້ອຍ 1 ລາຍການ');
      return;
    }

    setIsSavingEdit(true);
    try {
      const subtotal = editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
      const finalTotal = Math.max(0, subtotal - editDiscount);

      const updatePayload: Partial<Order> = {
        customerName: editCustomerName.trim(),
        customerPhone: editCustomerPhone.trim(),
        customerAddress: editCustomerAddress.trim(),
        shippingCompany: editShippingCompany.trim(),
        trackingNumber: editTrackingNumber.trim(),
        status: editOrderStatus,
        paymentStatus: editPaymentStatus,
        paymentMethod: editPaymentStatus === 'cod' ? 'cod' : 'transfer',
        items: editItems,
        discount: editDiscount,
        totalAmount: finalTotal
      };

      await updateOrder(editingOrder.id, updatePayload, editingOrder);
      setEditingOrder(null);
      loadOrders();
    } catch (err) {
      console.error("Error saving order edit:", err);
      alert('ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກການແກ້ໄຂອໍເດີ');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleTrackingChange = (value: string) => {
    setTrackingNo(value);
    if (value.trim().length > 0) {
      setNewStatus('shipping');
    }
  };

  const handleScanSuccess = (scannedCode: string) => {
    const cleanCode = scannedCode.trim();
    if (!cleanCode) return;

    if (updatingOrderId) {
      setTrackingNo(cleanCode);
      setNewStatus('shipping');
    } else {
      // Find order by ID or tracking or phone
      const matchedOrder = orders.find(
        o => o.id.toLowerCase() === cleanCode.toLowerCase() || 
             (o.trackingNumber && o.trackingNumber.toLowerCase() === cleanCode.toLowerCase()) ||
             o.customerPhone.includes(cleanCode)
      );

      if (matchedOrder) {
        handleOpenStatusModal(matchedOrder);
        setTrackingNo(cleanCode);
        setNewStatus('shipping');
      } else {
        const pendingOrder = orders.find(o => o.status === 'pending');
        if (pendingOrder) {
          handleOpenStatusModal(pendingOrder);
          setTrackingNo(cleanCode);
          setNewStatus('shipping');
        } else {
          setSearchQuery(cleanCode);
        }
      }
    }
  };

  const handleUpdateStatus = async () => {
    if (!updatingOrderId) return;
    try {
      const targetOrder = orders.find(o => o.id === updatingOrderId);
      await updateOrder(updatingOrderId, {
        status: newStatus,
        trackingNumber: trackingNo.trim(),
        shippingCompany: shippingCo.trim(),
        paymentStatus: newPaymentStatus,
        paymentMethod: newPaymentStatus === 'cod' ? 'cod' : 'transfer'
      }, targetOrder);
      setUpdatingOrderId(null);
      loadOrders();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const targetOrder = orders.find(o => o.id === id);
      await deleteOrder(id, targetOrder);
      setIsDeleteConfirmOpen(null);
      setSelectedOrderIds(prev => prev.filter(itemId => itemId !== id));
      loadOrders();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSelectOrder = (id: string) => {
    setSelectedOrderIds(prev => 
      prev.includes(id) ? prev.filter(itemId => itemId !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (selectedOrderIds.length === filteredOrders.length && filteredOrders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(filteredOrders.map(o => o.id));
    }
  };

  const handleBatchDelete = async () => {
    if (selectedOrderIds.length === 0) return;
    try {
      for (const id of selectedOrderIds) {
        const targetOrder = orders.find(o => o.id === id);
        await deleteOrder(id, targetOrder);
      }
      setSelectedOrderIds([]);
      setIsBatchDeleteConfirmOpen(false);
      loadOrders();
    } catch (err) {
      console.error(err);
    }
  };

  const formatReminderMessage = (order: Order) => {
    const amountFormatted = new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(order.totalAmount);
    return `ສະບາຍດີ ${order.customerName},\n\nຂໍແຈ້ງທວງຍອດຊຳລະເງິນສຳລັບອໍເດີເລກທີ: #${order.id}\n• ຍອດລວມທັງໝົດ: *${amountFormatted}*\n\nກະລຸນາໂອນເງິນເຂົ້າບັນຊີ ແລ້ວສົ່ງ Slip ໂອນເງິນໃຫ້ທາງເຮົາດ້ວຍເດີ.\nຂອບໃຈຫຼາຍໆ! 🙏`;
  };

  const formatWhatsappMessage = (order: Order) => {
    const dateFormatted = new Date(order.createdAt).toLocaleDateString('lo-LA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const paymentText = order.paymentMethod === 'transfer' ? '💵 ໂອນເງິນແລ້ວ' : '📦 ເກັບເງິນປາຍທາງ (COD)';
    const amountFormatted = new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(order.totalAmount);
    
    const itemsText = order.items.map(item => `• ${item.productName} x ${item.quantity} = ${new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(item.price * item.quantity)}`).join('\n');
    
    const trackingNo = order.trackingNumber ? `*${order.trackingNumber}*` : '_ລໍຖ້າອັບເດດຈາກຂົນສົ່ງ_';
    const shippingCo = order.shippingCompany ? `*${order.shippingCompany}*` : '_ບໍ່ລະບຸ_';

    return `━━━━━━━━━━━━━━━━━━\n📦 *ບິນຝາກເຄື່ອງ / TRACKING NUMBER*\n━━━━━━━━━━━━━━━━━━\n\n*ຮຽນທ່ານ:* ${order.customerName}\n*ເບີໂທ:* ${order.customerPhone}\n*ລະຫັດອໍເດີ:* #${order.id}\n*ວັນທີ:* ${dateFormatted}\n\n📋 *ລາຍການສິນຄ້າ:*\n${itemsText}\n\n💵 *ຍອດລວມທັງໝົດ:* *${amountFormatted}*\n💳 *ການຊຳລະເງິນ:* ${paymentText}\n\n🚚 *ສະຖານະ & ຂໍ້ມູນການຈັດສົ່ງ:*\n• ບໍລິສັດຂົນສົ່ງ: ${shippingCo}\n• Tracking No.: ${trackingNo}\n\n🙏 ຂໍຂອບໃຈຢ່າງສູງທີ່ອຸດໜູນ ແລະ ໃຊ້ບໍລິການກັບພວກເຮົາ!\n━━━━━━━━━━━━━━━━━━`;
  };

  const getWhatsAppLink = (phone: string, text: string) => {
    let cleanPhone = phone.replace(/\D/g, '');
    
    if (cleanPhone.startsWith('020')) {
      cleanPhone = '85620' + cleanPhone.substring(3);
    } else if (cleanPhone.startsWith('20') && cleanPhone.length === 10) {
      cleanPhone = '856' + cleanPhone;
    } else if (cleanPhone.startsWith('856') && cleanPhone.length === 11 && cleanPhone.startsWith('8560')) {
      cleanPhone = '85620' + cleanPhone.substring(5);
    } else if (cleanPhone.startsWith('9') || cleanPhone.startsWith('7') || cleanPhone.startsWith('5')) {
      if (cleanPhone.length === 8) {
        cleanPhone = '85620' + cleanPhone;
      }
    } else if (cleanPhone.length === 8) {
      cleanPhone = '85620' + cleanPhone;
    }
    
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleCopyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(price);
  };

  const handleExportCSV = (onlySelected: boolean = false) => {
    const ordersToExport = onlySelected && selectedOrderIds.length > 0
      ? filteredOrders.filter(o => selectedOrderIds.includes(o.id))
      : filteredOrders;

    if (ordersToExport.length === 0) {
      alert('ບໍ່ມີຂໍ້ມູນອໍເດີທີ່ຈະດາວໂຫຼດ');
      return;
    }

    // CSV Header row
    const headers = [
      'ລະຫັດອໍເດີ',
      'ຊື່ລູກຄ້າ',
      'ເບີໂທລະສັບ',
      'ທີ່ຢູ່ຈັດສົ່ງ',
      'ລາຍການສິນຄ້າ',
      'ຍອດລວມທັງໝົດ (LAK)',
      'ວິທີການຊຳລະເງິນ',
      'ສະຖານະການຊຳລະ',
      'ສະຖານະອໍເດີ',
      'ບໍລິສັດຂົນສົ່ງ',
      'Tracking',
      'ຜູ້ສ້າງອໍເດີ (Created By)',
      'ວັນທີສ້າງອໍເດີ'
    ];

    const rows = ordersToExport.map(order => {
      // Format items string
      const itemsList = order.items.map(item => `${item.productName} (x${item.quantity})`).join('; ');

      // Translate status
      let statusLao = '';
      if (order.status === 'pending') statusLao = 'ລໍຖ້າດຳເນີນການ';
      else if (order.status === 'shipping') statusLao = 'ກຳລັງຈັດສົ່ງ';
      else if (order.status === 'completed') statusLao = 'ຈັດສົ່ງສຳເລັດ';
      else if (order.status === 'cancelled') statusLao = 'ຍົກເລີກແລ້ວ';

      // Translate payment method
      let payMethodLao = '';
      if (order.paymentMethod === 'transfer') payMethodLao = 'ໂອນເງິນ';
      else if (order.paymentMethod === 'cod') payMethodLao = 'ເກັບເງິນປາຍທາງ (COD)';
      else payMethodLao = 'ບໍ່ລະບຸ';

      // Translate payment status
      let payStatusLao = '';
      if (order.paymentStatus === 'paid') payStatusLao = 'ຈ່າຍແລ້ວ';
      else if (order.paymentStatus === 'cod') payStatusLao = 'ເກັບເງິນປາຍທາງ';
      else if (order.paymentStatus === 'unpaid' || order.paymentStatus === 'pending') payStatusLao = 'ຄ້າງຈ່າຍ';
      else payStatusLao = 'ບໍ່ລະບຸ';

      // Creator info
      const creator = getCreatorInfo(order);
      const creatorText = creator.isStaff ? `[ພະນັກງານ] ${creator.name}` : `[ເຈົ້າຂອງຮ້ານ] ${creator.name}`;

      // Format date
      const dateStr = new Date(order.createdAt).toLocaleString('lo-LA');

      return [
        order.id,
        order.customerName,
        order.customerPhone,
        order.customerAddress,
        itemsList,
        order.totalAmount,
        payMethodLao,
        payStatusLao,
        statusLao,
        order.shippingCompany || '',
        order.trackingNumber || '',
        creatorText,
        dateStr
      ];
    });

    // Generate CSV content
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => {
        // Escape cell contents for CSV compliance
        if (cell === undefined || cell === null) return '';
        let str = String(cell);
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
          str = `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(','))
    ].join('\n');

    // Add UTF-8 BOM to ensure Excel opens Lao language properly
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    // Create a descriptive file name
    const timestamp = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `orders_export_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredOrders = orders.filter(order => {
    const creator = getCreatorInfo(order);
    const matchesSearch = 
      order.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.customerPhone.includes(searchQuery) ||
      order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      creator.name.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesStatus = false;
    if (statusFilter === 'all') {
      matchesStatus = true;
    } else if (statusFilter === 'payment_paid') {
      matchesStatus = order.paymentStatus === 'paid';
    } else if (statusFilter === 'payment_cod') {
      matchesStatus = order.paymentStatus === 'cod' || order.paymentMethod === 'cod';
    } else if (statusFilter === 'payment_unpaid') {
      matchesStatus = order.paymentStatus === 'unpaid' || order.paymentStatus === 'pending';
    } else {
      matchesStatus = order.status === statusFilter;
    }

    let matchesStaff = true;
    if (staffFilter === 'staff_only') {
      matchesStaff = creator.isStaff;
    } else if (staffFilter === 'owner_only') {
      matchesStaff = !creator.isStaff;
    } else if (staffFilter !== 'all') {
      matchesStaff = creator.uid === staffFilter || order.createdById === staffFilter;
    }

    let matchesDate = true;
    if (dateFilterType !== 'all') {
      const orderDate = new Date(order.createdAt);
      const orderDateStr = getLocalDateString(orderDate);

      if (dateFilterType === 'today') {
        matchesDate = orderDateStr === todayStr;
      } else if (dateFilterType === 'yesterday') {
        matchesDate = orderDateStr === yesterdayStr;
      } else if (dateFilterType === 'custom') {
        matchesDate = orderDateStr === customDate;
      }
    }

    return matchesSearch && matchesStatus && matchesStaff && matchesDate;
  });

  // Calculate dynamic metrics for currently filtered orders
  const activeOrders = filteredOrders.filter(o => o.status !== 'cancelled');
  const totalOrdersCount = filteredOrders.length;
  const totalSalesAmount = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const transferOrders = activeOrders.filter(o => o.paymentMethod === 'transfer');
  const totalTransferAmount = transferOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const codOrders = activeOrders.filter(o => o.paymentMethod === 'cod');
  const totalCodAmount = codOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const cancelledCount = filteredOrders.filter(o => o.status === 'cancelled').length;

  // COD Overdue (> 5 days) Alerts
  const overdueCodOrders = getOverdueCodOrders(orders, 5);
  const overdueCodTotal = getOverdueCodTotalAmount(orders, 5);

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* In-App COD Alert Banner (Shows when there are COD orders overdue >= 5 days) */}
      {overdueCodOrders.length > 0 && (
        <div className="bg-gradient-to-r from-red-600 via-red-700 to-rose-800 text-white p-4 rounded-2xl shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in border border-red-500">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl text-white shadow-xs shrink-0">
              <Bell className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-black tracking-tight uppercase">⚠️ ແຈ້ງເຕືອນ COD ຄ້າງເຄຍກາຍ 5 ມື້ (In-App COD Alert)</h2>
                <span className="bg-white text-red-700 font-black text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
                  {overdueCodOrders.length} ລາຍການ
                </span>
              </div>
              <p className="text-xs text-red-100 mt-0.5">
                ມີອໍເດີ COD ຍອດລວມຕົກຄ້າງ <strong className="text-yellow-300 font-mono text-sm">{formatPrice(overdueCodTotal)}</strong> ທີ່ພິມບິນກາຍ 5 ມື້ແລ້ວ ຍັງບໍ່ທັນເຄຍເງິນ!
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsCodReminderOpen(true)}
            className="w-full sm:w-auto px-4 py-2.5 bg-white text-red-700 hover:bg-red-50 font-black rounded-xl text-xs transition-all shadow-md flex items-center justify-center space-x-1.5 cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4 text-red-600" />
            <span>⚡ ກວດເບິ່ງ ແລະ ເຄຍເງິນ COD ທັນທີ</span>
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">ລາຍການອໍເດີທັງໝົດ</h1>
          <p className="text-sm text-gray-500 mt-1">ຄົ້ນຫາ, ຈັດການສະຖານະອໍເດີ ແລະ ສັ່ງພິມໃບຕິດກ່ອງພັດສະດຸ</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setIsCodReminderOpen(true)}
            className={`w-full sm:w-auto px-3.5 py-2.5 font-bold rounded-xl text-sm flex items-center justify-center transition-all shadow-xs cursor-pointer ${
              overdueCodOrders.length > 0 
                ? 'bg-red-600 text-white hover:bg-red-700 animate-pulse' 
                : 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
            }`}
            title="ແຈ້ງເຕືອນ COD ຄ້າງເຄຍກາຍ 5 ມື້"
          >
            <Bell className="w-4 h-4 mr-1.5" />
            <span>🔔 ແຈ້ງເຕືອນ COD ({overdueCodOrders.length})</span>
          </button>
          <button
            onClick={() => setIsCodSettlementOpen(true)}
            className="w-full sm:w-auto px-4 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold rounded-xl text-sm flex items-center justify-center hover:bg-emerald-100 transition-all shadow-xs cursor-pointer"
            title="ເປີດໃບສະຫຼຸບເກັບເງິນປາຍທາງ COD ແລະ ພິມໃບເຄຍເງິນ"
          >
            <FileText className="w-4 h-4 mr-2 text-emerald-600" />
            📑 ໃບເຄຍເງິນ COD
          </button>
          <button
            onClick={() => handleExportCSV(false)}
            className="w-full sm:w-auto px-4 py-2.5 bg-white border border-slate-200 text-gray-700 font-medium rounded-xl text-sm flex items-center justify-center hover:bg-slate-50 hover:border-slate-300 transition-all shadow-xs cursor-pointer"
            title="ດາວໂຫຼດອໍເດີທັງໝົດເປັນໄຟລ໌ CSV/Excel"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-600" />
            ດາວໂຫຼດ Excel (CSV)
          </button>
          <button
            onClick={() => onNavigate('new-order')}
            className="w-full sm:w-auto px-4 py-2.5 bg-red-600 text-white font-medium rounded-xl text-sm flex items-center justify-center hover:bg-red-700 transition-colors shadow-sm cursor-pointer"
          >
            + ສ້າງອໍເດີໃໝ່
          </button>
        </div>
      </div>

      {/* Search and Quick Filters */}
      <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Search Box */}
          <div className="lg:col-span-4 relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              placeholder="ຄົ້ນຫາດ້ວຍ ຊື່ລູກຄ້າ, ເບີໂທ, ຜູ້ສ້າງ ຫຼື ລະຫັດ..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
            />
          </div>

          {/* Status Select Filter */}
          <div className="lg:col-span-3 flex items-center space-x-1.5">
            <span className="text-xs text-slate-500 flex items-center whitespace-nowrap"><Filter className="w-3.5 h-3.5 mr-1" /> ສະຖານະ:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
            >
              <option value="all">ທຸກສະຖານະ</option>
              <option value="pending">ລໍຖ້າດຳເນີນການ</option>
              <option value="shipping">ກຳລັງຈັດສົ່ງ</option>
              <option value="completed">ຈັດສົ່ງສຳເລັດ</option>
              <option value="cancelled">ຍົກເລີກແລ້ວ</option>
              <option value="payment_paid">💸 ຈ່າຍແລ້ວ (Paid)</option>
              <option value="payment_cod">📦 ເກັບເງິນປາຍທາງ (COD)</option>
              <option value="payment_unpaid">⏳ ຄ້າງຈ່າຍ (Unpaid)</option>
            </select>
          </div>

          {/* Staff Select Filter */}
          <div className="lg:col-span-2.5 sm:col-span-1 flex items-center space-x-1.5">
            <span className="text-xs text-slate-500 flex items-center whitespace-nowrap"><User className="w-3.5 h-3.5 mr-1 text-slate-400" /> ຜູ້ສ້າງ:</span>
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="w-full px-2 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white"
            >
              <option value="all">ທຸກຄົນ (ທັງໝົດ)</option>
              <option value="staff_only">👤 ພະນັກງານທັງໝົດ</option>
              <option value="owner_only">👑 ເຈົ້າຂອງຮ້ານ</option>
              {allProfiles.filter(p => p.createdBy || p.role === 'staff').map(p => (
                <option key={p.uid} value={p.uid}>
                  👤 {p.displayName || p.email.split('@')[0]}
                </option>
              ))}
            </select>
          </div>

          {/* Date Select Filter */}
          <div className="lg:col-span-2.5 sm:col-span-1 flex flex-col sm:flex-row gap-2 items-center">
            <div className="flex items-center space-x-1.5 w-full">
              <span className="text-xs text-slate-500 whitespace-nowrap">📅 ວັນທີ:</span>
              <select
                value={dateFilterType}
                onChange={(e) => setDateFilterType(e.target.value)}
                className="w-full px-2 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
              >
                <option value="all">ທຸກວັນທີ</option>
                <option value="today">ມື້ນີ້</option>
                <option value="yesterday">ມື້ວານນີ້</option>
                <option value="custom">ກຳນົດເອງ</option>
              </select>
            </div>
            {dateFilterType === 'custom' && (
              <input
                type="date"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="w-full sm:w-auto px-2 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
              />
            )}
          </div>
        </div>

        {/* Desktop Filter Pills */}
        <div className="hidden sm:flex flex-wrap gap-2 pt-1 border-t border-slate-50">
          {[
            { id: 'all', label: 'ທັງໝົດ', count: orders.length, color: 'bg-slate-100 text-slate-700' },
            { id: 'pending', label: 'ລໍຖ້າດຳເນີນການ', count: orders.filter(o => o.status === 'pending').length, color: 'bg-amber-50 text-amber-700 border border-amber-200' },
            { id: 'shipping', label: 'ກຳລັງຈັດສົ່ງ', count: orders.filter(o => o.status === 'shipping').length, color: 'bg-blue-50 text-blue-700 border border-blue-200' },
            { id: 'completed', label: 'ຈັດສົ່ງສຳເລັດ', count: orders.filter(o => o.status === 'completed').length, color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
            { id: 'cancelled', label: 'ຍົກເລີກແລ້ວ', count: orders.filter(o => o.status === 'cancelled').length, color: 'bg-red-50 text-red-700 border border-red-200' },
            { id: 'payment_paid', label: '💸 ຈ່າຍແລ້ວ', count: orders.filter(o => o.paymentMethod === 'transfer' || o.paymentStatus === 'paid').length, color: 'bg-emerald-50 text-emerald-700 border border-emerald-200' },
            { id: 'payment_pending', label: '⏳ ຄ້າງຈ່າຍ / COD', count: orders.filter(o => o.paymentMethod === 'cod' || o.paymentStatus === 'pending' || o.paymentStatus === 'cod').length, color: 'bg-amber-50 text-amber-700 border border-amber-200' }
          ].map(p => (
            <button
              key={p.id}
              onClick={() => setStatusFilter(p.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-medium transition-all flex items-center space-x-1.5 cursor-pointer ${
                statusFilter === p.id 
                  ? 'bg-red-600 text-white border-transparent' 
                  : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span>{p.label}</span>
              <span className={`px-1.5 py-0.2 text-[9px] rounded-full ${statusFilter === p.id ? 'bg-white text-red-600' : 'bg-slate-200 text-slate-700'}`}>
                {p.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Sales Summary / Totals Dashboard for currently filtered items */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Sales Revenue */}
        <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">ຍອດຂາຍລວມ (Active)</span>
              {!canViewSales && (
                <span className="px-1.5 py-0.2 bg-amber-100 text-amber-800 text-[9px] rounded-md font-bold">🔒 ເຊື່ອງຍອດ</span>
              )}
            </div>
            <div className="text-md font-black text-red-600">
              {canViewSales ? formatPrice(totalSalesAmount) : '*** ກີບ'}
            </div>
            <p className="text-[9px] text-slate-400">
              {canViewSales ? 'ບໍ່ລວມອໍເດີທີ່ຍົກເລີກແລ້ວ' : 'ຖືກຈຳກັດສິດການເບິ່ງຍອດຂາຍ'}
            </p>
          </div>
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Total Orders count */}
        <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">ອໍເດີທັງໝົດ</span>
            <div className="text-md font-black text-gray-800">{totalOrdersCount} ອໍເດີ</div>
            <p className="text-[9px] text-slate-400">ຍົກເລີກແລ້ວ: {cancelledCount} ອໍເດີ</p>
          </div>
          <div className="p-3 bg-slate-50 text-slate-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Paid/Transfer totals */}
        <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">ຍອດຮັບໂອນ (Paid)</span>
            <div className="text-md font-black text-emerald-600">
              {canViewSales ? formatPrice(totalTransferAmount) : '*** ກີບ'}
            </div>
            <p className="text-[9px] text-emerald-600 font-medium">ຊຳລະຜ່ານການໂອນ</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <Check className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: COD pending totals */}
        <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-xs flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">ຍອດເກັບປາຍທາງ (COD)</span>
            <div className="text-md font-black text-amber-600">
              {canViewSales ? formatPrice(totalCodAmount) : '*** ກີບ'}
            </div>
            <p className="text-[9px] text-amber-600 font-medium font-sans">ລໍຖ້າເກັບປາຍທາງ</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <CreditCard className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Orders List Table / Grid */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-red-600"></div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white text-center py-16 px-4 rounded-xl border border-slate-100 shadow-sm">
          <div className="mx-auto w-12 h-12 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center mb-3">
            <Clock className="w-6 h-6" />
          </div>
          <p className="text-slate-500 font-medium">ບໍ່ພົບລາຍການອໍເດີ</p>
          <p className="text-slate-400 text-xs mt-1">ລອງປ່ຽນຄຳຄົ້ນຫາ ຫຼື ສ້າງອໍເດີໃໝ່</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top Selection Toolbar */}
          <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
            <button
              onClick={handleToggleSelectAll}
              className="flex items-center space-x-2 text-slate-700 font-bold hover:text-red-600 cursor-pointer"
            >
              {selectedOrderIds.length === filteredOrders.length && filteredOrders.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-red-600" />
              ) : (
                <Square className="w-4 h-4 text-slate-400" />
              )}
              <span>
                {selectedOrderIds.length === filteredOrders.length && filteredOrders.length > 0
                  ? 'ຍົກເລີກການເລືອກທັງໝົດ'
                  : 'ເລືອກທັງໝົດ (' + filteredOrders.length + ')'}
              </span>
            </button>

            {selectedOrderIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 animate-fade-in">
                <span className="font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg border border-red-100">
                  ເລືອກແລ້ວ {selectedOrderIds.length} ລາຍການ
                </span>

                <button
                  onClick={() => setIsBulkUpdateOpen(true)}
                  className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg transition-colors flex items-center space-x-1 cursor-pointer shadow-2xs"
                  title="ປ່ຽນສະຖານະ COD / ການຈັດສົ່ງ ຫຼາຍອໍເດີພ້ອມກັນ"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>⚡ ປ່ຽນສະຖານະ (Bulk Update)</span>
                </button>

                <button
                  onClick={() => setIsCodSettlementOpen(true)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors flex items-center space-x-1 cursor-pointer shadow-2xs"
                  title="ສ້າງໃບສະຫຼຸບເຄຍເງິນ COD ສຳລັບອໍເດີທີ່ເລືອກ"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>📑 ໃບເຄຍເງິນ COD</span>
                </button>

                <button
                  onClick={() => handleExportCSV(true)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg border border-slate-200 transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>ສົ່ງອອກ CSV</span>
                </button>

                <button
                  onClick={() => setIsBatchDeleteConfirmOpen(true)}
                  className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-bold rounded-lg border border-red-200 transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  <span>ລົບ</span>
                </button>
              </div>
            )}
          </div>

          {/* Card View for better responsiveness */}
          {filteredOrders.map((order) => {
            const isUnpaid = order.paymentStatus === 'unpaid' || (order.paymentStatus === 'pending' && order.paymentMethod !== 'cod');
            const isSelected = selectedOrderIds.includes(order.id);
            const creatorInfo = getCreatorInfo(order);

            return (
              <div 
                key={order.id} 
                className={`bg-white rounded-xl border p-5 shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                  isSelected ? 'ring-2 ring-red-500/30 border-red-300 bg-red-50/20' :
                  order.status === 'pending' ? 'border-amber-100 bg-gradient-to-r from-amber-50/10 to-transparent' :
                  order.status === 'shipping' ? 'border-blue-100 bg-gradient-to-r from-blue-50/10 to-transparent' :
                  order.status === 'completed' ? 'border-emerald-100' :
                  'border-red-100'
                }`}
              >
                {/* Select Checkbox & Order ID & Customer Details */}
                <div className="flex items-start space-x-3 md:w-1/3">
                  <button
                    onClick={() => handleToggleSelectOrder(order.id)}
                    className="mt-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    title={isSelected ? 'ຍົກເລີກການເລືອກ' : 'ເລືອກອໍເດີນີ້'}
                  >
                    {isSelected ? (
                      <CheckSquare className="w-5 h-5 text-red-600" />
                    ) : (
                      <Square className="w-5 h-5 text-slate-300" />
                    )}
                  </button>

                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-xs font-black text-gray-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        {order.id}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        order.status === 'pending' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                        order.status === 'shipping' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                        order.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                        'bg-red-50 text-red-700 border border-red-200'
                      }`}>
                        {order.status === 'pending' && 'ລໍຖ້າດຳເນີນການ'}
                        {order.status === 'shipping' && 'ກຳລັງຈັດສົ່ງ'}
                        {order.status === 'completed' && 'ຈັດສົ່ງສຳເລັດ'}
                        {order.status === 'cancelled' && 'ຍົກເລີກແລ້ວ'}
                      </span>
                      {order.isPrinted && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          🖨️ ພິມແລ້ວ
                        </span>
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-gray-900">{order.customerName}</h4>
                      <p className="text-xs text-gray-500 font-mono mt-0.5">{order.customerPhone}</p>
                      <p className="text-[11px] text-gray-400 mt-1 line-clamp-1" title={order.customerAddress}>
                        {order.customerAddress}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Items & Price details */}
                <div className="space-y-1.5 md:w-1/3 border-t border-b border-slate-50 py-2 md:py-0 md:border-none">
                  <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wider">ລາຍການສິນຄ້າ</div>
                  <div className="space-y-0.5">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="text-xs text-slate-700 flex justify-between">
                        <span className="truncate pr-4">• {item.productName}</span>
                        <span className="font-semibold text-slate-500 whitespace-nowrap">x{item.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-between items-center pt-1 text-xs">
                    <span className="text-slate-500">ຍອດລວມ:</span>
                    <span className="font-black text-red-600">{formatPrice(order.totalAmount)}</span>
                  </div>
                  
                  {/* Payment status badge */}
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-100/50 mt-1">
                    <span className="text-[10px] text-slate-400 font-medium">ການຊຳລະເງິນ:</span>
                    {order.paymentStatus === 'paid' ? (
                      <div className="flex items-center space-x-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                          💸 ຈ່າຍແລ້ວ
                        </span>
                        {order.paymentSlip ? (
                          <button
                            type="button"
                            onClick={() => setActiveSlipUrl(order.paymentSlip || null)}
                            className="p-0.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
                            title="ເບິ່ງ Slip ໂອນເງິນ"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[9px] text-slate-400 font-medium">(ບໍ່ມີ Slip)</span>
                        )}
                      </div>
                    ) : order.paymentStatus === 'cod' || order.paymentMethod === 'cod' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                        📦 ເກັບເງິນປາຍທາງ COD
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-50 text-red-700 text-[10px] font-bold border border-red-200 animate-pulse">
                        ⏳ ຄ້າງຈ່າຍ
                      </span>
                    )}
                  </div>
                </div>

                {/* Shipping company, date & creator badge */}
                <div className="space-y-1.5 md:w-1/4 text-xs">
                  <div>
                    <span className="text-slate-400">ຂົນສົ່ງ: </span>
                    <span className="font-semibold text-slate-800">{order.shippingCompany || 'ບໍ່ລະບຸ'}</span>
                  </div>
                  {order.trackingNumber && (
                    <div>
                      <span className="text-slate-400">Tracking: </span>
                      <span className="font-mono font-bold text-slate-700">{order.trackingNumber}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400">ວັນທີສັ່ງ: </span>
                    <span className="text-slate-500">
                      {new Date(order.createdAt).toLocaleString('lo-LA', { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  </div>

                  {/* Creator Info / Created By Staff Badge */}
                  <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-400 text-[11px] font-medium flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ຜູ້ບັນທຶກ:
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                      creatorInfo.isStaff 
                        ? 'bg-purple-50 text-purple-700 border border-purple-200' 
                        : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                    }`}>
                      {creatorInfo.isStaff ? '👤 ພະນັກງານ: ' : '👑 ເຈົ້າຂອງຮ້ານ: '}
                      {creatorInfo.name}
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-1.5 justify-end md:w-44">
                  {/* Edit Order button */}
                  <button
                    onClick={() => handleOpenEditModal(order)}
                    className="w-full px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/80 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center shadow-2xs"
                    title="ແກ້ໄຂຂໍ້ມູນອໍເດີ, ລູກຄ້າ, ການຈັດສົ່ງ ແລະ ລາຍການສິນຄ້າ"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1 text-blue-600" /> ແກ້ໄຂອໍເດີ
                  </button>

                  {/* Status Update */}
                  <button
                    onClick={() => handleOpenStatusModal(order)}
                    className="w-full px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center"
                  >
                    <Clock className="w-3.5 h-3.5 mr-1 text-slate-500" /> ອັບເດດສະຖານະ
                  </button>

                  {/* Payment Reminder Button (If Unpaid) or WhatsApp Share */}
                  {isUnpaid ? (
                    <button
                      onClick={() => {
                        setReminderOrder(order);
                        setReminderPhone(order.customerPhone);
                        setReminderMessage(formatReminderMessage(order));
                        setIsEditingReminder(false);
                        setIsReminderCopied(false);
                        setIsReminderSaved(false);
                      }}
                      className="w-full px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center shadow-2xs"
                      title="ທວງຍອດຊຳລະເງິນກັບລູກຄ້າ"
                    >
                      <Bell className="w-3.5 h-3.5 mr-1" /> 🔔 ທວງຍອດ
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setWhatsappOrder(order);
                        setWhatsappPhone(order.customerPhone);
                        setIsCopied(false);
                      }}
                      className="w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center"
                      title="ສົ່ງບິນຝາກເຄື່ອງ ແລະ Tracking ຜ່ານ WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5 mr-1" /> ສົ່ງບິນ WhatsApp
                    </button>
                  )}

                  {/* Print / Delete Row */}
                  <div className="flex gap-1 w-full">
                    <button
                      onClick={() => {
                        if (isUnpaid) {
                          setUnpaidAlertOrder(order);
                        } else {
                          onSelectOrderForLabel(order);
                          onNavigate('print-label');
                        }
                      }}
                      className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${
                        isUnpaid 
                          ? 'bg-slate-100 hover:bg-amber-100 text-slate-400 border border-slate-200' 
                          : 'bg-red-600 hover:bg-red-700 text-white shadow-2xs'
                      }`}
                      title={isUnpaid ? 'ບໍ່ສາມາດພິມໄດ້ເນື່ອງຈາກຍັງຄ້າງຈ່າຍ' : 'ພິມໃບຕິດກ່ອງ'}
                    >
                      <Printer className="w-3.5 h-3.5 mr-1" />
                      <span>{isUnpaid ? 'ຄ້າງຈ່າຍ (ພິມບໍ່ໄດ້)' : 'ພິມໃບຕິດກ່ອງ'}</span>
                    </button>

                    <button
                      onClick={() => setIsDeleteConfirmOpen(order.id)}
                      className="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg transition-colors cursor-pointer shrink-0"
                      title="ລົບອໍເດີ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Update Status Modal */}
      {updatingOrderId && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 animate-zoom-in">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-xs font-bold text-gray-900">ອັບເດດສະຖານະອໍເດີ: {updatingOrderId}</h2>
              <button onClick={() => setUpdatingOrderId(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ສະຖານະການຊຳລະເງິນ (Payment Status)</label>
                <select
                  value={newPaymentStatus}
                  onChange={(e) => setNewPaymentStatus(e.target.value as 'paid' | 'cod' | 'unpaid')}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-bold"
                >
                  <option value="paid">💸 ຈ່າຍແລ້ວ (Paid)</option>
                  <option value="cod">📦 ເກັບເງິນປາຍທາງ (COD)</option>
                  <option value="unpaid">⏳ ຄ້າງຈ່າຍ (Unpaid - ພິມໃບຕິດກ່ອງບໍ່ໄດ້)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ປ່ຽນສະຖານະການຈັດສົ່ງ (Order Status)</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                >
                  <option value="pending">ລໍຖ້າດຳເນີນການ (Pending)</option>
                  <option value="shipping">ກຳລັງຈັດສົ່ງ (Shipping)</option>
                  <option value="completed">ຈັດສົ່ງສຳເລັດ (Completed)</option>
                  <option value="cancelled">ຍົກເລີກແລ້ວ (Cancelled)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ບໍລິສັດຂົນສົ່ງ</label>
                <input
                  type="text"
                  value={shippingCo}
                  onChange={(e) => setShippingCo(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                  placeholder="ຕົວຢ່າງ: Anousith Express, Unitel Express"
                  list="shippingCoOptions"
                />
                <datalist id="shippingCoOptions">
                  <option value="Anousith Express (ອານຸສິດ)" />
                  <option value="HAL Express (ຮຸ່ງອາລຸນ)" />
                  <option value="Mixay Express (ມີໄຊ)" />
                  <option value="J&T Express (ເຈແອນທີ)" />
                  <option value="Unitel Express (ຢູນິເທວ)" />
                </datalist>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-gray-700">Tracking Number</label>
                  {trackingNo.trim().length > 0 && (
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center space-x-1">
                      <span>⚡ ປ່ຽນເປັນ &quot;ກຳລັງຈັດສົ່ງ&quot; ອັດຕະໂນມັດ</span>
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={trackingNo}
                    onChange={(e) => handleTrackingChange(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                    placeholder="ຕົວຢ່າງ: ANS9988112"
                  />
                  <button
                    type="button"
                    onClick={() => setIsBarcodeScannerOpen(true)}
                    className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors flex items-center space-x-1.5 cursor-pointer shadow-xs whitespace-nowrap"
                    title="ສະແກນ Barcode ດ້ວຍກ້ອງ"
                  >
                    <Camera className="w-3.5 h-3.5 text-red-400" />
                    <span>ສະແກນ</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 flex justify-end space-x-2 border-t border-slate-100">
                <button
                  onClick={() => setUpdatingOrderId(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  ຍົກເລີກ
                </button>
                <button
                  onClick={handleUpdateStatus}
                  className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
                >
                  ຢືນຢັນການປ່ຽນແປງ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 p-6 space-y-4 animate-zoom-in">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="w-8 h-8" />
              <h3 className="text-md font-bold">ຢືນຢັນການລົບອໍເດີ</h3>
            </div>
            <p className="text-sm text-slate-600">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບອໍເດີນີ້ອອກຈາກລະບົບ? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsDeleteConfirmOpen(null)}
                className="px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={() => handleDelete(isDeleteConfirmOpen)}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
              >
                ຢືນຢັນການລົບ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {isBatchDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 p-6 space-y-4 animate-zoom-in">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertTriangle className="w-8 h-8" />
              <h3 className="text-md font-bold">ຢືນຢັນການລົບລາຍການທີ່ເລືອກ</h3>
            </div>
            <p className="text-sm text-slate-600">
              ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລົບອໍເດີທັງໝົດ <span className="font-bold text-red-600">{selectedOrderIds.length} ລາຍການ</span> ທີ່ເລືອກໄວ້ອອກຈາກລະບົບ? ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
            </p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setIsBatchDeleteConfirmOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleBatchDelete}
                className="px-4 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer"
              >
                ຢືນຢັນການລົບ ({selectedOrderIds.length})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Reminder Modal */}
      {reminderOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 animate-zoom-in">
            {/* Header */}
            <div className="px-6 py-4 bg-amber-500 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Bell className="w-5 h-5" />
                <h2 className="text-sm font-bold">🔔 ທວງຍອດຊຳລະເງິນ (Payment Reminder)</h2>
              </div>
              <button 
                onClick={() => setReminderOrder(null)} 
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ເບີໂທລະສັບລູກຄ້າ</label>
                <input
                  type="text"
                  value={reminderPhone}
                  onChange={(e) => setReminderPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 font-mono"
                  placeholder="020 XXXXXXXX"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-gray-700">ຂໍ້ຄວາມທວງຍອດທີ່ຈະສົ່ງ:</label>
                  <div className="flex items-center space-x-1">
                    {!isEditingReminder ? (
                      <button
                        type="button"
                        onClick={() => setIsEditingReminder(true)}
                        className="px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-[11px] font-bold transition-colors flex items-center space-x-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>ແກ້ໄຂ</span>
                      </button>
                    ) : (
                      <div className="flex items-center space-x-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (reminderOrder) {
                              setReminderMessage(formatReminderMessage(reminderOrder));
                            }
                          }}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg text-[11px] font-medium transition-colors flex items-center space-x-1 cursor-pointer"
                          title="ຣີເຊັດເປັນຂໍ້ຄວາມເດີມ"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ຣີເຊັດ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsEditingReminder(false);
                            setIsReminderSaved(true);
                            setTimeout(() => setIsReminderSaved(false), 2500);
                          }}
                          className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-colors flex items-center space-x-1 cursor-pointer shadow-2xs"
                        >
                          <Save className="w-3 h-3" />
                          <span>ບັນທຶກ</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {isEditingReminder ? (
                  <textarea
                    rows={6}
                    value={reminderMessage}
                    onChange={(e) => setReminderMessage(e.target.value)}
                    className="w-full bg-white border border-amber-400 focus:border-amber-600 focus:ring-2 focus:ring-amber-500/20 rounded-xl p-3.5 text-[11px] font-mono text-slate-800 leading-relaxed focus:outline-none transition-all shadow-inner"
                    placeholder="ພິມຂໍ້ຄວາມທວງຍອດ..."
                  />
                ) : (
                  <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 text-[11px] font-mono text-slate-800 whitespace-pre-wrap leading-relaxed shadow-inner">
                    {reminderMessage}
                  </div>
                )}

                {isReminderSaved && (
                  <p className="text-[11px] text-emerald-600 font-bold mt-1.5 flex items-center space-x-1 animate-fade-in">
                    <Check className="w-3.5 h-3.5" />
                    <span>ບັນທຶກຂໍ້ຄວາມສຳເລັດແລ້ວ!</span>
                  </p>
                )}
              </div>

              {/* QR Code Section */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-gray-700 flex items-center space-x-1">
                    <QrCode className="w-4 h-4 text-amber-600" />
                    <span>QR Code ໂອນເງິນ (Payment QR):</span>
                  </label>
                  
                  <div className="flex items-center space-x-1">
                    <input
                      type="file"
                      ref={qrFileInputRef}
                      accept="image/*"
                      onChange={handleQrImageUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => qrFileInputRef.current?.click()}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-[11px] font-bold transition-colors flex items-center space-x-1 cursor-pointer shadow-2xs"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{reminderQrImage ? 'ປ່ຽນ QR' : 'ອັບໂຫຼດ QR'}</span>
                    </button>
                    {reminderQrImage && (
                      <button
                        type="button"
                        onClick={handleRemoveQrImage}
                        className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[11px] font-medium transition-colors flex items-center space-x-1 cursor-pointer"
                        title="ລົບ QR Code"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>ລົບ</span>
                      </button>
                    )}
                  </div>
                </div>

                {reminderQrImage ? (
                  <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center space-x-3">
                        <img
                          src={reminderQrImage}
                          alt="Payment QR"
                          className="w-16 h-16 object-contain rounded-xl border border-amber-200 bg-white shadow-2xs shrink-0"
                        />
                        <div className="text-xs space-y-0.5">
                          <p className="font-bold text-slate-800 flex items-center space-x-1">
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>ອັບໂຫຼດ QR Code ສຳເລັດ</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            ພ້ອມຄັດລອກ ຫຼື ດາວໂຫຼດໄປສົ່ງໃຫ້ລູກຄ້າ
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={handleCopyQrImage}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-all flex items-center justify-center space-x-1 cursor-pointer shadow-2xs"
                          title="ຄັດລອກຮູບ QR ລົງ Clipboard ເພື່ອນຳໄປ Paste ໃນ WhatsApp"
                        >
                          {isQrCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-white" />
                              <span>ຄັດລອກຮູບແລ້ວ!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>ຄັດລອກຮູບ QR</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const a = document.createElement('a');
                            a.href = reminderQrImage;
                            a.download = `QR_Payment_${reminderOrder?.orderNumber || 'code'}.png`;
                            a.click();
                          }}
                          className="px-3 py-1 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-[11px] font-medium transition-colors flex items-center justify-center space-x-1 cursor-pointer shadow-2xs"
                        >
                          <Download className="w-3.5 h-3.5 text-amber-600" />
                          <span>ດາວໂຫຼດ QR</span>
                        </button>
                      </div>
                    </div>

                    {/* Tip box explaining how WhatsApp image sending works */}
                    <div className="bg-white/80 border border-amber-200/80 rounded-xl p-2.5 text-[11px] text-slate-700 space-y-1">
                      <p className="font-bold text-amber-900 flex items-center space-x-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>ວິທີສົ່ງ QR Code ໃນ WhatsApp:</span>
                      </p>
                      <p className="text-slate-600 leading-normal pl-4">
                        1. ກົດປຸ່ມ <strong className="text-amber-800">&quot;ຄັດລອກຮູບ QR&quot;</strong> ຂ້າງເທິງນີ້<br />
                        2. ກົດປຸ່ມ <strong className="text-amber-800">&quot;ສົ່ງທວງຍອດທາງ WhatsApp&quot;</strong> ດ້ານລຸ່ມ<br />
                        3. ໃນ WhatsApp, ໃຫ້ກົດ <strong>Paste (ວາງ / Ctrl+V)</strong> ເພື່ອສົ່ງຮູບ QR ທັນທີ!
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => qrFileInputRef.current?.click()}
                    className="border-2 border-dashed border-amber-200 hover:border-amber-400 bg-amber-50/20 hover:bg-amber-50/50 rounded-xl p-3 text-center cursor-pointer transition-all flex items-center justify-center space-x-2"
                  >
                    <Upload className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-bold text-amber-900">ຄລິກເພື່ອອັບໂຫຼດ QR Code ໂອນເງິນ</span>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-4 flex flex-col sm:flex-row justify-end gap-2 border-t border-slate-100">
                <button
                  onClick={() => setReminderOrder(null)}
                  className="order-last sm:order-first px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  ປິດ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(reminderMessage);
                    setIsReminderCopied(true);
                    setTimeout(() => setIsReminderCopied(false), 2000);
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1"
                >
                  {isReminderCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ຄັດລອກຂໍ້ຄວາມແລ້ວ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>ຄັດລອກຂໍ້ຄວາມ</span>
                    </>
                  )}
                </button>
                <a
                  href={getWhatsAppLink(reminderPhone, reminderMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1 text-center shadow-xs"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>ສົ່ງທວງຍອດທາງ WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unpaid Warning Alert Modal */}
      {unpaidAlertOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-red-100 animate-zoom-in p-6 space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertCircle className="w-8 h-8 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">ບໍ່ສາມາດພິມໃບຕິດກ່ອງໄດ້!</h3>
                <p className="text-xs text-red-600 font-semibold">ອໍເດີນີ້ຍັງຢູ່ໃນສະຖານະ &quot;ຄ້າງຈ່າຍ&quot;</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-100">
              ລະບົບລັອກບໍ່ໃຫ້ພິມໃບຕິດກ່ອງ ສຳລັບອໍເດີທີ່ຍັງບໍ່ທັນຊຳລະເງິນ. ກະລຸນາອັບເດດສະຖານະການຈ່າຍເງິນເປັນ <span className="font-bold text-emerald-600">&quot;ຈ່າຍແລ້ວ&quot;</span> ຫຼື <span className="font-bold text-amber-600">&quot;COD (ເກັບເງິນປາຍທາງ)&quot;</span> ກ່ອນ.
            </p>

            <div className="pt-2 flex flex-col space-y-2">
              <button
                onClick={async () => {
                  try {
                    await updateOrder(unpaidAlertOrder.id, {
                      paymentStatus: 'paid',
                      paymentMethod: 'transfer'
                    });
                    const targetOrder = { ...unpaidAlertOrder, paymentStatus: 'paid' as const };
                    setUnpaidAlertOrder(null);
                    loadOrders();
                    onSelectOrderForLabel(targetOrder);
                    onNavigate('print-label');
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center space-x-1"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>ອັບເດດເປັນ &quot;ຈ່າຍແລ້ວ&quot; & ພິມເລີຍ</span>
              </button>

              <button
                onClick={async () => {
                  try {
                    await updateOrder(unpaidAlertOrder.id, {
                      paymentStatus: 'cod',
                      paymentMethod: 'cod'
                    });
                    const targetOrder = { ...unpaidAlertOrder, paymentStatus: 'cod' as const, paymentMethod: 'cod' as const };
                    setUnpaidAlertOrder(null);
                    loadOrders();
                    onSelectOrderForLabel(targetOrder);
                    onNavigate('print-label');
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center justify-center space-x-1"
              >
                <Truck className="w-4 h-4" />
                <span>ອັບເດດເປັນ &quot;COD (ເກັບເງິນປາຍທາງ)&quot; & ພິມເລີຍ</span>
              </button>

              <button
                onClick={() => setUnpaidAlertOrder(null)}
                className="w-full py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Slip Modal */}
      {activeSlipUrl && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in"
          onClick={() => setActiveSlipUrl(null)}
        >
          <div 
            className="relative max-w-sm w-full bg-white rounded-2xl overflow-hidden shadow-2xl p-2 animate-zoom-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setActiveSlipUrl(null)} 
              className="absolute top-4 right-4 bg-black/60 text-white hover:bg-black/80 p-2 rounded-full cursor-pointer transition-colors z-10"
              title="ປິດ"
            >
              <XCircle className="w-5 h-5" />
            </button>
            <div className="p-1 max-h-[80vh] overflow-y-auto flex items-center justify-center bg-slate-50 rounded-lg">
              <img 
                src={activeSlipUrl} 
                alt="Payment Slip Zoomed" 
                className="max-w-full h-auto rounded-lg object-contain shadow-xs"
              />
            </div>
            <div className="p-3 text-center text-xs font-bold text-slate-600 bg-white border-t border-slate-100">
              ຫຼັກຖານການໂອນເງິນ (Payment Slip)
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Share Modal */}
      {whatsappOrder && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 animate-zoom-in">
            {/* Header */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2 text-emerald-600">
                <MessageCircle className="w-5 h-5" />
                <h2 className="text-sm font-bold text-gray-900">ສົ່ງບິນ ແລະ Tracking (WhatsApp)</h2>
              </div>
              <button 
                onClick={() => setWhatsappOrder(null)} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ເບີໂທລະສັບລູກຄ້າ</label>
                <div className="relative">
                  <input
                    type="text"
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono"
                    placeholder="ຕົວຢ່າງ: 020 XXXXXXXX"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  * ລະບົບຈະປ່ຽນເບີໂທເປັນລະຫັດປະເທດລາວ (+856) ໂດຍອັດຕະໂນມັດເມື່ອກົດສົ່ງ
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">ຕົວຢ່າງຂໍ້ຄວາມທີ່ຈະສົ່ງ:</label>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-[11px] font-mono text-slate-700 whitespace-pre-wrap max-h-60 overflow-y-auto leading-relaxed shadow-inner">
                  {formatWhatsappMessage(whatsappOrder)}
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 flex flex-col sm:flex-row justify-end gap-2 border-t border-slate-100">
                <button
                  onClick={() => setWhatsappOrder(null)}
                  className="order-last sm:order-first px-4 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  ປິດໜ້າຕ່າງ
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyMessage(formatWhatsappMessage(whatsappOrder))}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1"
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>ຄັດລອກແລ້ວ!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>ຄັດລອກຂໍ້ຄວາມ</span>
                    </>
                  )}
                </button>
                <a
                  href={getWhatsAppLink(whatsappPhone, formatWhatsappMessage(whatsappOrder))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer flex items-center justify-center space-x-1 text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>ເປີດສົ່ງທາງ WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Edit Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 md:p-4 z-50 animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100 my-auto animate-zoom-in">
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-blue-600 rounded-lg">
                  <Edit3 className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">ແກ້ໄຂອໍເດີ: #{editingOrder.id}</h2>
                  <p className="text-[10px] text-slate-300">ປ່ຽນແປງຂໍ້ມູນລູກຄ້າ, ການຈັດສົ່ງ, ສະຖານະ ແລະ ລາຍການສິນຄ້າ</p>
                </div>
              </div>
              <button 
                onClick={() => setEditingOrder(null)} 
                className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* Section 1: ຂໍ້ມູນລູກຄ້າ */}
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                <div className="font-bold text-slate-800 flex items-center space-x-1.5">
                  <User className="w-4 h-4 text-blue-600" />
                  <span>1. ຂໍ້ມູນລູກຄ້າ (Customer Details)</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ຊື່ລູກຄ້າ *</label>
                    <input
                      type="text"
                      value={editCustomerName}
                      onChange={(e) => setEditCustomerName(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-semibold bg-white"
                      placeholder="ຊື່ ແລະ ນາມສະກຸນ"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ເບີໂທລູກຄ້າ *</label>
                    <input
                      type="text"
                      value={editCustomerPhone}
                      onChange={(e) => setEditCustomerPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono bg-white"
                      placeholder="020 XXXXXXXX"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block font-medium text-slate-700 mb-1">ທີ່ຢູ່ຈັດສົ່ງ</label>
                    <textarea
                      value={editCustomerAddress}
                      onChange={(e) => setEditCustomerAddress(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                      placeholder="ບ້ານ, ເມືອງ, ແຂວງ / ຈຸດນັດຮັບ"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: ການຈັດສົ່ງ & ສະຖານະ */}
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                <div className="font-bold text-slate-800 flex items-center space-x-1.5">
                  <Truck className="w-4 h-4 text-blue-600" />
                  <span>2. ຂໍ້ມູນການຈັດສົ່ງ & ສະຖານະອໍເດີ (Shipping & Status)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ບໍລິສັດຂົນສົ່ງ</label>
                    <input
                      type="text"
                      value={editShippingCompany}
                      onChange={(e) => setEditShippingCompany(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-white"
                      placeholder="Anousith Express, Unitel Express, ..."
                      list="editShippingCoDatalist"
                    />
                    <datalist id="editShippingCoDatalist">
                      <option value="Anousith Express (ອານຸສິດ)" />
                      <option value="HAL Express (ຮຸ່ງອາລຸນ)" />
                      <option value="Mixay Express (ມີໄຊ)" />
                      <option value="J&T Express (ເຈແອນທີ)" />
                      <option value="Unitel Express (ຢູນິເທວ)" />
                    </datalist>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Tracking Number (ເລກຝາກ)</label>
                    <input
                      type="text"
                      value={editTrackingNumber}
                      onChange={(e) => {
                        setEditTrackingNumber(e.target.value);
                        if (e.target.value.trim().length > 0 && editOrderStatus === 'pending') {
                          setEditOrderStatus('shipping');
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono bg-white"
                      placeholder="ຕົວຢ່າງ: ANS9988112"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ສະຖານະອໍເດີ</label>
                    <select
                      value={editOrderStatus}
                      onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-bold bg-white"
                    >
                      <option value="pending">ລໍຖ້າດຳເນີນການ (Pending)</option>
                      <option value="shipping">ກຳລັງຈັດສົ່ງ (Shipping)</option>
                      <option value="completed">ຈັດສົ່ງສຳເລັດ (Completed)</option>
                      <option value="cancelled">ຍົກເລີກອໍເດີ (Cancelled)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">ສະຖານະການຊຳລະເງິນ</label>
                    <select
                      value={editPaymentStatus}
                      onChange={(e) => setEditPaymentStatus(e.target.value as 'paid' | 'cod' | 'unpaid')}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-bold bg-white"
                    >
                      <option value="paid">💸 ຈ່າຍແລ້ວ (Paid)</option>
                      <option value="cod">📦 ເກັບເງິນປາຍທາງ (COD)</option>
                      <option value="unpaid">⏳ ຄ້າງຈ່າຍ (Unpaid)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: ລາຍການສິນຄ້າ */}
              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-800 flex items-center space-x-1.5">
                    <ShoppingCart className="w-4 h-4 text-blue-600" />
                    <span>3. ລາຍການສິນຄ້າອໍເດີ ({editItems.length} ລາຍການ)</span>
                  </div>
                </div>

                {/* Items List */}
                {editItems.length === 0 ? (
                  <div className="p-4 text-center bg-white border border-dashed border-slate-300 rounded-xl text-slate-400">
                    ຍັງບໍ່ມີສິນຄ້າໃນອໍເດີນີ້, ກະລຸນາເພີ່ມສິນຄ້າດ້ານລຸ່ມ
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {editItems.map((item, idx) => (
                      <div key={idx} className="p-2.5 bg-white border border-slate-200 rounded-lg flex items-center justify-between gap-2 shadow-2xs">
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-slate-800 truncate">{item.productName}</p>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-[10px] text-slate-400">ລາຄາ:</span>
                            <input
                              type="number"
                              value={item.price}
                              onChange={(e) => handleUpdateItemPrice(idx, parseFloat(e.target.value) || 0)}
                              className="w-24 px-1.5 py-0.5 text-xs border border-slate-200 rounded font-semibold text-slate-700 bg-slate-50 focus:bg-white"
                            />
                            <span className="text-[10px] text-slate-400">ກີບ</span>
                          </div>
                        </div>

                        {/* Quantity Controls */}
                        <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-lg">
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, -1)}
                            className="w-6 h-6 bg-white hover:bg-slate-200 text-slate-700 rounded flex items-center justify-center font-bold text-xs shadow-2xs cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-8 text-center font-bold text-slate-800">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(idx, 1)}
                            className="w-6 h-6 bg-white hover:bg-slate-200 text-slate-700 rounded flex items-center justify-center font-bold text-xs shadow-2xs cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Item Total & Remove */}
                        <div className="text-right min-w-20">
                          <p className="font-black text-blue-700">{formatPrice(item.price * item.quantity)}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                          title="ລົບລາຍການ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Item Controls */}
                <div className="pt-2 border-t border-slate-200">
                  <div className="flex items-center space-x-2 mb-2">
                    <button
                      type="button"
                      onClick={() => setAddItemTab('store')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                        addItemTab === 'store' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      + ເລືອກຈາກຄັງສິນຄ້າ
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddItemTab('custom')}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                        addItemTab === 'custom' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                      }`}
                    >
                      + ເພີ່ມສິນຄ້າກຳນົດເອງ
                    </button>
                  </div>

                  {addItemTab === 'store' ? (
                    <div className="flex gap-2 items-center">
                      <select
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      >
                        <option value="">-- ເລືອກສິນຄ້າຈາກຄັງ --</option>
                        {availableProducts.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({formatPrice(p.price)}) [ຄັງ: {p.stock}]
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddItemFromStore}
                        disabled={!selectedProductId}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer shrink-0"
                      >
                        ເພີ່ມ
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                      <div className="md:col-span-2">
                        <label className="block text-[10px] text-slate-500 font-medium mb-0.5">ຊື່ສິນຄ້າ Custom</label>
                        <input
                          type="text"
                          value={customProductName}
                          onChange={(e) => setCustomProductName(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                          placeholder="ຊື່ສິນຄ້າ..."
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-500 font-medium mb-0.5">ລາຄາ (ກີບ)</label>
                        <input
                          type="number"
                          value={customProductPrice}
                          onChange={(e) => setCustomProductPrice(e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                          placeholder="0"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddCustomItem}
                        className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer shrink-0"
                      >
                        ເພີ່ມ
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 4: ສ່ວນຫຼຸດ & ຍອດລວມ */}
              <div className="p-3.5 bg-blue-50/50 border border-blue-200/60 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-600">
                  <span>ຍອດລວມສິນຄ້າ (Subtotal):</span>
                  <span className="font-bold text-slate-800">{formatPrice(editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0))}</span>
                </div>

                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-600 font-medium">ສ່ວນຫຼຸດ (Discount):</span>
                  <div className="flex items-center space-x-1">
                    <input
                      type="number"
                      value={editDiscount}
                      onChange={(e) => setEditDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-28 px-2 py-1 border border-slate-300 rounded text-right font-bold text-slate-800 bg-white"
                    />
                    <span className="text-slate-500 font-semibold">ກີບ</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-blue-200 flex justify-between items-center text-sm">
                  <span className="font-extrabold text-slate-900">ຍອດລວມສຸດທິ (Total Amount):</span>
                  <span className="font-black text-lg text-red-600">
                    {formatPrice(Math.max(0, editItems.reduce((sum, item) => sum + (item.price * item.quantity), 0) - editDiscount))}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer text-xs"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                onClick={handleSaveEditOrder}
                disabled={isSavingEdit}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-xl font-bold transition-colors cursor-pointer flex items-center space-x-1.5 shadow-md text-xs"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingEdit ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກການແກ້ໄຂ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Update Modal */}
      {isBulkUpdateOpen && (
        <BulkUpdateModal
          selectedOrders={filteredOrders.filter(o => selectedOrderIds.includes(o.id))}
          onClose={() => setIsBulkUpdateOpen(false)}
          onSuccess={() => {
            setIsBulkUpdateOpen(false);
            setSelectedOrderIds([]);
            loadOrders();
          }}
        />
      )}

      {/* COD Settlement Sheet Modal */}
      {isCodSettlementOpen && (
        <CodSettlementModal
          orders={orders}
          selectedOrderIds={selectedOrderIds}
          userProfile={userProfile}
          onClose={() => setIsCodSettlementOpen(false)}
          onOrdersUpdated={() => {
            loadOrders();
          }}
        />
      )}

      {/* COD Reminder / Alert Modal */}
      {isCodReminderOpen && (
        <CodReminderModal
          orders={orders}
          userProfile={userProfile}
          onClose={() => setIsCodReminderOpen(false)}
          onOrdersUpdated={() => {
            loadOrders();
          }}
          onOpenSettlementModal={() => {
            setIsCodSettlementOpen(true);
          }}
        />
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isBarcodeScannerOpen}
        onClose={() => setIsBarcodeScannerOpen(false)}
        onScanSuccess={handleScanSuccess}
      />
    </div>
  );
}
