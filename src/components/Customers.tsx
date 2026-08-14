import React, { useState, useEffect } from 'react';
import { getOrders, updateCustomerOrdersInfo, deleteOrder } from '../firebase';
import { Order } from '../types';
import * as XLSX from 'xlsx';
import { 
  Users, 
  Search, 
  ShoppingBag, 
  TrendingUp, 
  DollarSign, 
  Phone, 
  MapPin, 
  Calendar, 
  ChevronRight, 
  X,
  UserCheck,
  ArrowLeft,
  Download,
  Trash2,
  Edit3,
  CheckSquare,
  Square,
  AlertTriangle,
  Save,
  Check
} from 'lucide-react';

interface CustomersProps {
  userId: string;
}

interface CustomerSummary {
  name: string;
  phone: string;
  address: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
  orders: Order[];
}

export default function Customers({ userId }: CustomersProps) {
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSummary | null>(null);

  // Batch selection state
  const [selectedCustomerPhones, setSelectedCustomerPhones] = useState<string[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Edit customer state
  const [editingCustomer, setEditingCustomer] = useState<CustomerSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    loadCustomers();
  }, [userId]);

  async function loadCustomers() {
    try {
      setLoading(true);
      const orders = await getOrders(userId);
      
      // Group orders by phone number to extract unique customers
      const customerMap: { [phone: string]: CustomerSummary } = {};
      
      orders.forEach(order => {
        const phone = (order.customerPhone || 'N/A').trim();
        const name = order.customerName || 'ບໍ່ລະບຸຊື່';
        const address = order.customerAddress || 'ບໍ່ລະບຸທີ່ຢູ່';
        
        if (!customerMap[phone]) {
          customerMap[phone] = {
            name,
            phone,
            address,
            ordersCount: 0,
            totalSpent: 0,
            lastOrderDate: order.createdAt,
            orders: []
          };
        }
        
        const current = customerMap[phone];
        current.ordersCount += 1;
        current.totalSpent += order.totalAmount || 0;
        current.orders.push(order);
        
        if (new Date(order.createdAt) > new Date(current.lastOrderDate)) {
          current.lastOrderDate = order.createdAt;
          current.name = name;
          current.address = address;
        }
      });
      
      const customerList = Object.values(customerMap).sort((a, b) => b.totalSpent - a.totalSpent);
      setCustomers(customerList);

      // Keep selected customer in sync if updated
      if (selectedCustomer) {
        const updated = customerList.find(c => c.phone === selectedCustomer.phone);
        if (updated) {
          setSelectedCustomer(updated);
        }
      }
    } catch (err) {
      console.error("Error loading customers:", err);
    } finally {
      setLoading(false);
    }
  }

  const formatKip = (val: number) => {
    return val.toLocaleString('lo-LA') + ' ₭';
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('la-LA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  // Filter customers based on search query
  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.phone.includes(searchQuery) ||
    c.address.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Selection helpers
  const handleToggleSelectCustomer = (phone: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedCustomerPhones(prev => 
      prev.includes(phone) ? prev.filter(p => p !== phone) : [...prev, phone]
    );
  };

  const handleSelectAll = () => {
    if (selectedCustomerPhones.length === filteredCustomers.length && filteredCustomers.length > 0) {
      setSelectedCustomerPhones([]);
    } else {
      setSelectedCustomerPhones(filteredCustomers.map(c => c.phone));
    }
  };

  // Edit customer handlers
  const handleOpenEdit = (customer: CustomerSummary, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditAddress(customer.address);
  };

  const handleSaveCustomerEdit = async () => {
    if (!editingCustomer) return;
    if (!editName.trim() || !editPhone.trim()) {
      alert('ກະລຸນາປ້ອນຊື່ ແລະ ເບີໂທລູກຄ້າ');
      return;
    }
    try {
      setIsSavingEdit(true);
      await updateCustomerOrdersInfo(userId, editingCustomer.phone, {
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim()
      });
      setEditingCustomer(null);
      await loadCustomers();
    } catch (err) {
      console.error("Error updating customer info:", err);
      alert('ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກຂໍ້ມູນ');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Delete selected customers handlers
  const handleBatchDeleteCustomers = async () => {
    if (selectedCustomerPhones.length === 0) return;
    try {
      setIsDeleting(true);
      const customersToDelete = customers.filter(c => selectedCustomerPhones.includes(c.phone));
      for (const cust of customersToDelete) {
        for (const order of cust.orders) {
          await deleteOrder(order.id, order);
        }
      }
      setSelectedCustomerPhones([]);
      setIsDeleteModalOpen(false);
      if (selectedCustomer && selectedCustomerPhones.includes(selectedCustomer.phone)) {
        setSelectedCustomer(null);
      }
      await loadCustomers();
    } catch (err) {
      console.error("Error deleting selected customers:", err);
      alert('ເກີດຂໍ້ຜິດພາດໃນການລົບລູກຄ້າ');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDownloadExcel = () => {
    const dataToExport = customers.map(c => ({
      'ຊື່ລູກຄ້າ (Name)': c.name,
      'ເບີໂທ (Phone)': c.phone,
      'ທີ່ຢູ່ (Address)': c.address,
      'ຈຳນວນອໍເດີ (Orders)': c.ordersCount,
      'ຍອດຊື້ລວມ (Total Spent)': c.totalSpent,
      'ອໍເດີຫຼ້າສຸດ (Last Order)': formatDate(c.lastOrderDate)
    }));

    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wscols = [
      { wch: 25 },
      { wch: 15 },
      { wch: 40 },
      { wch: 15 },
      { wch: 20 },
      { wch: 20 },
    ];
    ws['!cols'] = wscols;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Customers");
    XLSX.writeFile(wb, `Customer_Data_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // Stats calculations
  const totalCustomers = customers.length;
  const totalOrdersCount = customers.reduce((acc, c) => acc + c.ordersCount, 0);
  const totalSpentAll = customers.reduce((acc, c) => acc + c.totalSpent, 0);
  const avgSpent = totalCustomers > 0 ? Math.round(totalSpentAll / totalCustomers) : 0;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-4">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-red-600"></div>
        <p className="text-xs font-semibold text-slate-500">ກຳລັງໂຫຼດຂໍ້ມູນລູກຄ້າ...</p>
      </div>
    );
  }

  const isAllSelected = filteredCustomers.length > 0 && selectedCustomerPhones.length === filteredCustomers.length;

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Users className="w-6 h-6 text-red-600" /> ຂໍ້ມູນລູກຄ້າ
          </h2>
          <p className="text-xs md:text-sm text-slate-500 font-medium">
            ຈັດການ ແລະ ຕິດຕາມລາຍຊື່ລູກຄ້າ ພ້ອມປະຫວັດການສັ່ງຊື້
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {selectedCustomerPhones.length > 0 && (
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer animate-fade-in"
            >
              <Trash2 className="w-4 h-4" />
              <span>ລົບລາຍຊື່ທີ່ເລືອກ ({selectedCustomerPhones.length})</span>
            </button>
          )}

          <button
            onClick={handleDownloadExcel}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            ດາວໂຫຼດ Excel
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ລູກຄ້າທັງໝົດ</p>
            <h3 className="text-lg font-black text-slate-900">{totalCustomers} ຄົນ</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ອໍເດີລວມ</p>
            <h3 className="text-lg font-black text-slate-900">{totalOrdersCount} ອໍເດີ</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ຍອດຂາຍລວມ</p>
            <h3 className="text-lg font-black text-slate-900">{formatKip(totalSpentAll)}</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ສະເລ່ຍຕໍ່ຄົນ</p>
            <h3 className="text-lg font-black text-slate-900">{formatKip(avgSpent)}</h3>
          </div>
        </div>
      </div>

      {/* Main content split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer List Column */}
        <div className="lg:col-span-2 space-y-4">
          {/* Search bar & Selection Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-grow w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ຄົ້ນຫາລູກຄ້າ ດ້ວຍຊື່, ເບີໂທ ຫຼື ທີ່ຢູ່..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 transition-all"
              />
            </div>

            {filteredCustomers.length > 0 && (
              <button
                type="button"
                onClick={handleSelectAll}
                className="w-full sm:w-auto px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shrink-0 cursor-pointer"
              >
                {isAllSelected ? (
                  <CheckSquare className="w-4 h-4 text-red-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>{isAllSelected ? 'ຍົກເລີກການເລືອກ' : 'ເລືອກທັງໝົດ'}</span>
              </button>
            )}
          </div>

          {/* Customers Card Grid */}
          {filteredCustomers.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-100 shadow-xs text-center space-y-3">
              <Users className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-500">ບໍ່ພົບຂໍ້ມູນລູກຄ້າທີ່ຄົ້ນຫາ</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredCustomers.map((customer) => {
                const isSelected = selectedCustomer?.phone === customer.phone;
                const isChecked = selectedCustomerPhones.includes(customer.phone);

                return (
                  <div
                    key={customer.phone}
                    onClick={() => setSelectedCustomer(customer)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isSelected 
                        ? 'bg-red-50/50 border-red-200 shadow-xs' 
                        : isChecked
                          ? 'bg-amber-50/30 border-amber-200'
                          : 'bg-white border-slate-100 hover:border-slate-200 hover:shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Checkbox for selection */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleSelectCustomer(customer.phone, e)}
                        className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer shrink-0 p-1"
                        title="ເລືອກລູກຄ້າ"
                      >
                        {isChecked ? (
                          <CheckSquare className="w-5 h-5 text-red-600" />
                        ) : (
                          <Square className="w-5 h-5 text-slate-300 hover:text-slate-400" />
                        )}
                      </button>

                      {/* Avatar Circle */}
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-red-600 to-amber-500 flex items-center justify-center text-white font-black text-sm shrink-0 shadow-xs">
                        {customer.name ? customer.name.substring(0, 2) : 'LC'}
                      </div>
                      
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs truncate max-w-[150px]">{customer.name}</span>
                          <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                            <Phone className="w-2.5 h-2.5" /> {customer.phone}
                          </span>
                        </div>
                        
                        <p className="text-[11px] text-slate-500 truncate flex items-center gap-0.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{customer.address}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right space-y-0.5">
                        <div className="text-xs font-black text-slate-900">{formatKip(customer.totalSpent)}</div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{customer.ordersCount} ອໍເດີ</div>
                      </div>

                      {/* Quick Edit button */}
                      <button
                        type="button"
                        onClick={(e) => handleOpenEdit(customer, e)}
                        className="p-2 text-amber-600 bg-amber-50 hover:bg-amber-100 rounded-xl transition-colors cursor-pointer ml-1"
                        title="ແກ້ໄຂຂໍ້ມູນລູກຄ້າ"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <ChevronRight className={`w-5 h-5 text-slate-400 transition-transform ${isSelected ? 'translate-x-1 text-red-600' : ''}`} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Customer Details Section */}
        <div className="space-y-4">
          {selectedCustomer ? (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-5 sticky top-4">
              <div className="flex items-start justify-between">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">ລາຍລະອຽດລູກຄ້າ</h3>
                <button 
                  onClick={() => setSelectedCustomer(null)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Main Avatar & General Info */}
              <div className="flex flex-col items-center text-center space-y-2 pb-4 border-b border-slate-100">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-red-600 to-amber-500 flex items-center justify-center text-white font-black text-xl shadow-md">
                  {selectedCustomer.name ? selectedCustomer.name.substring(0, 2) : 'LC'}
                </div>
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm">{selectedCustomer.name}</h4>
                  <p className="text-xs font-mono font-bold text-slate-500 mt-0.5">{selectedCustomer.phone}</p>
                </div>

                {/* Edit Button in Side Panel */}
                <button
                  type="button"
                  onClick={() => handleOpenEdit(selectedCustomer)}
                  className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold transition-all flex items-center space-x-1 cursor-pointer mt-2 shadow-2xs"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>ແກ້ໄຂຂໍ້ມູນລູກຄ້າ</span>
                </button>
              </div>

              {/* Contact & Location */}
              <div className="space-y-3 text-xs">
                <div className="flex gap-2 items-start">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">ທີ່ຢູ່ຈັດສົ່ງ:</span>
                    <span className="text-slate-700 font-medium leading-relaxed">{selectedCustomer.address}</span>
                  </div>
                </div>

                <div className="flex gap-2 items-center">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">ອໍເດີຫຼ້າສຸດເມື່ອ:</span>
                    <span className="text-slate-700 font-semibold">{formatDate(selectedCustomer.lastOrderDate)}</span>
                  </div>
                </div>
              </div>

              {/* Order History */}
              <div className="space-y-3">
                <h5 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                  ປະຫວັດການສັ່ງຊື້ ({selectedCustomer.ordersCount})
                </h5>

                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {selectedCustomer.orders.map(order => (
                    <div 
                      key={order.id}
                      className="p-3 bg-slate-50 border border-slate-100 rounded-xl space-y-1.5"
                    >
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-mono font-bold text-slate-700">{order.id}</span>
                        <span className={`px-1.5 py-0.5 rounded-full font-bold text-[9px] ${
                          order.status === 'completed' ? 'bg-emerald-100 text-emerald-800' :
                          order.status === 'shipping' ? 'bg-blue-100 text-blue-800' :
                          order.status === 'cancelled' ? 'bg-red-100 text-red-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {order.status === 'completed' ? 'ສຳເລັດແລ້ວ' :
                           order.status === 'shipping' ? 'ກຳລັງຈັດສົ່ງ' :
                           order.status === 'cancelled' ? 'ຍົກເລີກ' :
                           'ລໍຖ້າດຳເນີນການ'}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-500 font-medium truncate">
                        {order.items.map(item => `${item.productName} (x${item.quantity})`).join(', ')}
                      </div>

                      <div className="flex justify-between items-center pt-1 border-t border-slate-200/50">
                        <span className="text-[10px] font-bold text-slate-400">{formatDate(order.createdAt)}</span>
                        <span className="text-xs font-black text-red-700">{formatKip(order.totalAmount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-8 text-center space-y-3 sticky top-4">
              <UserCheck className="w-12 h-12 text-slate-300 mx-auto" />
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-500">ເລືອກລູກຄ້າໃນລາຍການ</p>
                <p className="text-[10px] text-slate-400 font-medium">ເພື່ອເບິ່ງລາຍລະອຽດ, ທີ່ຢູ່ ແລະ ປະຫວັດການສັ່ງຊື້ທັງໝົດ</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Edit Customer Information */}
      {editingCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2 text-amber-600">
                <Edit3 className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-slate-900">ແກ້ໄຂຂໍ້ມູນລູກຄ້າ</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="p-1 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-bold mb-1">ຊື່ລູກຄ້າ:</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  placeholder="ປ້ອນຊື່ລູກຄ້າ..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">ເບີໂທຕິດຕໍ່:</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  placeholder="ປ້ອນເບີໂທລູກຄ້າ..."
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">ທີ່ຢູ່ຈັດສົ່ງ:</label>
                <textarea
                  rows={3}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  placeholder="ປ້ອນທີ່ຢູ່..."
                />
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                disabled={isSavingEdit}
                onClick={handleSaveCustomerEdit}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingEdit ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກການແກ້ໄຂ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Batch Delete Selected Customers */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-100">
            <div className="flex items-center space-x-3 text-red-600">
              <div className="p-3 bg-red-100 rounded-2xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">ຢືນຢັນການລົບລູກຄ້າທີ່ເລືອກ</h3>
                <p className="text-xs text-slate-500 font-medium">ການດຳເນີນການນີ້ບໍ່ສາມາດຍົກເລີກໄດ້</p>
              </div>
            </div>

            <div className="bg-red-50/60 border border-red-100 rounded-2xl p-4 text-xs text-red-900 space-y-1">
              <p className="font-bold">ທ່ານຕ້ອງການລົບລູກຄ້າທີ່ເລືອກໄວ້ <span className="text-red-700 text-sm font-black">{selectedCustomerPhones.length}</span> ຄົນ ແທ້ຫຼືບໍ່?</p>
              <p className="text-slate-600 text-[11px] leading-relaxed">
                * ການລົບລາຍຊື່ລູກຄ້າຈະລົບປະຫວັດອໍເດີທັງໝົດຂອງລູກຄ້າເຫຼົ່ານີ້ອອກຈາກລະບົບໂດຍອັດຕະໂນມັດ.
              </p>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleBatchDeleteCustomers}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'ກຳລັງລົບ...' : 'ຢືນຢັນລົບລາຍຊື່ທີ່ເລືອກ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

