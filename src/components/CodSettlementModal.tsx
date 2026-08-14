import React, { useState, useMemo } from 'react';
import { Order, OrderStatus, UserProfile } from '../types';
import { updateOrder } from '../firebase';
import { 
  FileText, 
  Printer, 
  Download, 
  CheckCircle2, 
  XCircle, 
  Filter, 
  Truck, 
  CreditCard, 
  RefreshCw,
  Search,
  Building2,
  Calendar,
  CheckSquare,
  Square
} from 'lucide-react';

interface CodSettlementModalProps {
  orders: Order[];
  selectedOrderIds?: string[];
  userProfile: UserProfile | null;
  onClose: () => void;
  onOrdersUpdated: () => void;
}

export default function CodSettlementModal({
  orders,
  selectedOrderIds = [],
  userProfile,
  onClose,
  onOrdersUpdated
}: CodSettlementModalProps) {
  // Filter States
  const [selectedCourier, setSelectedCourier] = useState<string>('all');
  const [codStatusFilter, setCodStatusFilter] = useState<string>('pending_cod'); // 'pending_cod' | 'paid_cod' | 'all_cod'
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Selection within settlement modal
  const [checkedOrderIds, setCheckedOrderIds] = useState<string[]>(() => {
    if (selectedOrderIds.length > 0) {
      return selectedOrderIds;
    }
    // Default select all COD pending orders
    return orders
      .filter(o => o.paymentStatus === 'cod' || o.paymentMethod === 'cod')
      .map(o => o.id);
  });

  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccessMsg, setUpdateSuccessMsg] = useState<string | null>(null);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('lo-LA').format(amount) + ' ກີບ';
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('lo-LA', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  // Filter logic
  const filteredOrders = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    return orders.filter(order => {
      // Must be a COD order (paymentMethod cod/pending/unpaid, or no explicit transfer slip)
      const isCodOrder = 
        order.paymentMethod === 'cod' || 
        order.paymentStatus === 'cod' || 
        order.paymentStatus === 'unpaid' ||
        order.paymentStatus === 'pending' ||
        (!order.paymentMethod && order.paymentStatus !== 'paid');
      
      if (!isCodOrder && codStatusFilter !== 'all_cod') {
        return false;
      }

      // Courier filter
      if (selectedCourier !== 'all') {
        const orderCo = (order.shippingCompany || '').toLowerCase();
        if (!orderCo.includes(selectedCourier.toLowerCase())) {
          return false;
        }
      }

      // COD status filter
      if (codStatusFilter === 'pending_cod') {
        if (order.paymentStatus === 'paid') return false;
      } else if (codStatusFilter === 'paid_cod') {
        if (order.paymentStatus !== 'paid') return false;
      }

      // Date filter
      if (dateFilter !== 'all') {
        const orderDateStr = new Date(order.createdAt).toISOString().split('T')[0];
        if (dateFilter === 'today' && orderDateStr !== todayStr) return false;
        if (dateFilter === 'yesterday' && orderDateStr !== yesterdayStr) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches = 
          order.id.toLowerCase().includes(q) ||
          order.customerName.toLowerCase().includes(q) ||
          order.customerPhone.includes(q) ||
          order.trackingNumber.toLowerCase().includes(q) ||
          (order.shippingCompany || '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [orders, selectedCourier, codStatusFilter, dateFilter, searchQuery]);

  // Items currently checked for settlement
  const activeSettlementOrders = useMemo(() => {
    if (checkedOrderIds.length === 0) return filteredOrders;
    return filteredOrders.filter(o => checkedOrderIds.includes(o.id));
  }, [filteredOrders, checkedOrderIds]);

  // Calculations
  const totalCodAmount = activeSettlementOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalPendingCodAmount = activeSettlementOrders
    .filter(o => o.paymentStatus !== 'paid')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalPaidCodAmount = activeSettlementOrders
    .filter(o => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const handleToggleSelectAll = () => {
    if (checkedOrderIds.length === filteredOrders.length) {
      setCheckedOrderIds([]);
    } else {
      setCheckedOrderIds(filteredOrders.map(o => o.id));
    }
  };

  const handleToggleItem = (id: string) => {
    if (checkedOrderIds.includes(id)) {
      setCheckedOrderIds(checkedOrderIds.filter(i => i !== id));
    } else {
      setCheckedOrderIds([...checkedOrderIds, id]);
    }
  };

  // Mark selected items as Paid (Settled)
  const handleMarkAsSettled = async () => {
    if (activeSettlementOrders.length === 0) return;

    const confirmText = `ທ່ານຕ້ອງການອັບເດດສະຖານະ ${activeSettlementOrders.length} ອໍເດີ ເປັນ "ຈ່າຍແລ້ວ / ເຄຍເງິນແລ້ວ (Paid)" ແທ້ບໍ?`;
    if (!window.confirm(confirmText)) return;

    setIsUpdating(true);
    setUpdateSuccessMsg(null);

    let updatedCount = 0;
    for (const order of activeSettlementOrders) {
      try {
        await updateOrder(order.id, {
          paymentStatus: 'paid',
          paymentMethod: 'cod',
          status: order.status === 'pending' ? 'completed' : order.status
        }, order);
        updatedCount++;
      } catch (err) {
        console.error(`Error settling order ${order.id}:`, err);
      }
    }

    setIsUpdating(false);
    setUpdateSuccessMsg(`✅ ເຄຍເງິນ COD ສຳເລັດແລ້ວ ${updatedCount} ອໍເດີ!`);
    setCodStatusFilter('all_cod');
    onOrdersUpdated();
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = [
      'ລຳດັບ',
      'ລະຫັດອໍເດີ',
      'ວັນທີ',
      'ຊື່ລູກຄ້າ',
      'ເບີໂທລູກຄ້າ',
      'ບໍລິສັດຂົນສົ່ງ',
      'ເລກ Tracking',
      'ສະຖານະອໍເດີ',
      'ສະຖານະ COD',
      'ຍອດ COD (ກີບ)'
    ];

    const rows = activeSettlementOrders.map((o, idx) => [
      (idx + 1).toString(),
      o.id,
      formatDate(o.createdAt),
      o.customerName,
      o.customerPhone,
      o.shippingCompany || 'ບໍ່ລະບຸ',
      o.trackingNumber || 'ບໍ່ລະບຸ',
      o.status === 'completed' ? 'ຈັດສົ່ງສຳເລັດ' : o.status === 'shipping' ? 'ກຳລັງຈັດສົ່ງ' : o.status === 'cancelled' ? 'ຍົກເລີກ' : 'ລໍຖ້າດຳເນີນການ',
      o.paymentStatus === 'paid' ? 'ເຄຍເງິນແລ້ວ (Paid)' : 'ຄ້າງເຄຍ (COD)',
      o.totalAmount.toString()
    ]);

    // Append summary row
    rows.push([]);
    rows.push(['', '', '', '', '', '', '', '', 'ຍອດລວມ COD ທັງໝົດ:', totalCodAmount.toString()]);
    rows.push(['', '', '', '', '', '', '', '', 'ຍອດຄ້າງເຄຍ:', totalPendingCodAmount.toString()]);
    rows.push(['', '', '', '', '', '', '', '', 'ຍອດເຄຍແລ້ວ:', totalPaidCodAmount.toString()]);

    const csvContent = [
      headers.join(','),
      ...rows.map(e => e.map(val => {
        let str = val || '';
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          str = `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(','))
    ].join('\n');

    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const timestamp = new Date().toISOString().slice(0, 10);
    link.setAttribute('download', `COD_Settlement_Report_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print function
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-fade-in overflow-y-auto">
      {/* Printable Container */}
      <div className="bg-white rounded-2xl max-w-[1400px] w-full min-h-[92vh] max-h-[96vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden my-auto animate-zoom-in print:max-w-none print:w-full print:h-auto print:max-h-none print:shadow-none print:rounded-none print:border-none print:my-0">
        
        {/* Modal Header (Hidden when printing) */}
        <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center space-x-2.5">
            <div className="p-1.5 bg-emerald-600 rounded-lg text-white shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">ໃບສະຫຼຸບເກັບເງິນປາຍທາງ & ເຄຍເງິນ COD</h2>
              <p className="text-[11px] text-slate-300">ລາຍງານຍອດ COD, ພິມໃບເຄຍເງິນ ແລະ ອັບເດດສະຖານະກັບບໍລິສັດຂົນສົ່ງ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Controls Bar (Hidden when printing) */}
        <div className="p-3 bg-slate-50 border-b border-slate-200/80 space-y-2.5 shrink-0 print:hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            {/* Filter 1: Shipping Company */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-blue-600" />
                <span>ບໍລິສັດຂົນສົ່ງ</span>
              </label>
              <select
                value={selectedCourier}
                onChange={(e) => setSelectedCourier(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="all">ທຸກຂົນສົ່ງ (ທັງໝົດ)</option>
                <option value="Anousith">Anousith Express (ອານຸສິດ)</option>
                <option value="HAL">HAL Express (ຮຸ່ງອາລຸນ)</option>
                <option value="Mixay">Mixay Express (ມີໄຊ)</option>
                <option value="J&T">J&T Express (ເຈແອນທີ)</option>
                <option value="Unitel">Unitel Express (ຢູນິເທວ)</option>
              </select>
            </div>

            {/* Filter 2: COD Status */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <CreditCard className="w-3.5 h-3.5 text-amber-600" />
                <span>ສະຖານະ COD</span>
              </label>
              <select
                value={codStatusFilter}
                onChange={(e) => setCodStatusFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="pending_cod">⏳ ຄ້າງເຄຍເງິນ (Pending COD)</option>
                <option value="paid_cod">✅ ເຄຍເງິນແລ້ວ (Settled / Paid)</option>
                <option value="all_cod">ທັງໝົດ (All COD Orders)</option>
              </select>
            </div>

            {/* Filter 3: Date */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>ວັນທີອໍເດີ</span>
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="all">ທຸກວັນທີ</option>
                <option value="today">ມື້ນີ້</option>
                <option value="yesterday">ມື້ວານນີ້</option>
              </select>
            </div>

            {/* Search input */}
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1 flex items-center gap-1">
                <Search className="w-3.5 h-3.5 text-slate-500" />
                <span>ຄົ້ນຫາ (ຊື່/ເບີ/Tracking/ID)</span>
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ຄົ້ນຫາ..."
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {/* Action Header & KPIs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/80 text-xs">
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="flex items-center space-x-1.5 font-bold text-slate-700 hover:text-emerald-700 cursor-pointer bg-white px-2.5 py-1 rounded-md border border-slate-200"
              >
                {checkedOrderIds.length === filteredOrders.length && filteredOrders.length > 0 ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>ເລືອກທັງໝົດ ({activeSettlementOrders.length}/{filteredOrders.length})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1 border border-slate-200"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Export CSV</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1 border border-blue-200"
              >
                <Printer className="w-3.5 h-3.5 text-blue-600" />
                <span>🖨️ ພິມໃບເຄຍເງິນ (Print)</span>
              </button>

              <button
                type="button"
                onClick={handleMarkAsSettled}
                disabled={isUpdating || activeSettlementOrders.length === 0}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white font-bold rounded-lg transition-colors cursor-pointer flex items-center space-x-1 shadow-2xs"
              >
                {isUpdating ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>ອັບເດດເປັນ "ເຄຍເງິນແລ້ວ" ({activeSettlementOrders.length})</span>
              </button>
            </div>
          </div>

          {updateSuccessMsg && (
            <div className="p-2.5 bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-lg font-bold text-xs flex items-center justify-between">
              <span>{updateSuccessMsg}</span>
              <button onClick={() => setUpdateSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-900 cursor-pointer">✕</button>
            </div>
          )}
        </div>

        {/* Printable Area (Styled for screen and A4 Print) */}
        <div className="p-4 sm:p-6 md:p-8 flex-1 min-h-0 overflow-y-auto space-y-5 text-slate-900 bg-white print:p-0 print:overflow-visible print:text-black">
          
          {/* Printable Report Header */}
          <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
            <div>
              <div className="flex items-center space-x-2">
                <Building2 className="w-6 h-6 text-red-600 print:text-black" />
                <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase print:text-black">
                  ໃບສະຫຼຸບເກັບເງິນປາຍທາງ (COD SETTLEMENT SHEET)
                </h1>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-1 print:text-black">
                ຮ້ານ / Shop Sender: {userProfile?.displayName || userProfile?.senderName || 'Printech Express Shop'} | ເບີໂທ: {userProfile?.senderPhone || '-'}
              </p>
            </div>

            <div className="text-right text-xs space-y-1">
              <div className="font-mono font-bold text-slate-700 print:text-black">
                ວັນທີສະຫຼຸບ: {new Date().toLocaleDateString('lo-LA')}
              </div>
              <div className="text-[11px] text-slate-500 print:text-black">
                ບໍລິສັດຂົນສົ່ງ: <span className="font-bold text-slate-900 underline print:text-black">{selectedCourier === 'all' ? 'ທຸກຂົນສົ່ງ' : selectedCourier}</span>
              </div>
              <div className="text-[10px] text-slate-400 print:text-black">
                ພິມໂດຍ: {userProfile?.displayName || 'Admin'}
              </div>
            </div>
          </div>

          {/* Printable KPI Cards */}
          <div className="grid grid-cols-3 gap-3 text-xs print:grid-cols-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl print:border-black print:bg-white">
              <span className="text-[10px] uppercase font-bold text-slate-500 print:text-black">ຈຳນວນອໍເດີລວມ</span>
              <p className="text-lg font-black text-slate-900 mt-0.5 print:text-black">{activeSettlementOrders.length} ອໍເດີ</p>
            </div>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl print:border-black print:bg-white">
              <span className="text-[10px] uppercase font-bold text-amber-700 print:text-black">ຍອດ COD ຍັງຄ້າງເຄຍ</span>
              <p className="text-lg font-black text-amber-700 mt-0.5 print:text-black">{formatPrice(totalPendingCodAmount)}</p>
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl print:border-black print:bg-white">
              <span className="text-[10px] uppercase font-bold text-emerald-700 print:text-black">ຍອດ COD ເຄຍແລ້ວ</span>
              <p className="text-lg font-black text-emerald-700 mt-0.5 print:text-black">{formatPrice(totalPaidCodAmount)}</p>
            </div>
          </div>

          {/* Table of Orders */}
          {activeSettlementOrders.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
              ບໍ່ພົບອໍເດີ COD ຕາມເງື່ອນໄຂທີ່ເລືອກ
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl shadow-2xs print:border-black print:overflow-visible">
              <table className="w-full text-left text-xs border-collapse min-w-[820px]">
                <thead className="sticky top-0 z-10 bg-slate-100 shadow-2xs">
                  <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 print:bg-slate-200 print:text-black print:border-black">
                    <th className="p-2 w-8 text-center print:hidden">
                      <input
                        type="checkbox"
                        checked={checkedOrderIds.length === filteredOrders.length && filteredOrders.length > 0}
                        onChange={handleToggleSelectAll}
                        className="rounded text-emerald-600 cursor-pointer"
                      />
                    </th>
                    <th className="p-2 w-10 text-center">#</th>
                    <th className="p-2">ລະຫັດອໍເດີ</th>
                    <th className="p-2">ວັນທີ</th>
                    <th className="p-2">ຊື່ & ເບີໂທລູກຄ້າ</th>
                    <th className="p-2">ຂົນສົ່ງ</th>
                    <th className="p-2">ເລກ Tracking</th>
                    <th className="p-2 text-center">ສະຖານະ</th>
                    <th className="p-2 text-right">ຍອດ COD (ກີບ)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 print:divide-black">
                  {activeSettlementOrders.map((order, idx) => {
                    const isChecked = checkedOrderIds.includes(order.id);
                    const isPaid = order.paymentStatus === 'paid';

                    return (
                      <tr 
                        key={order.id} 
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isPaid ? 'bg-emerald-50/20' : 'bg-white'
                        } print:bg-white`}
                      >
                        <td className="p-2 text-center print:hidden">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleItem(order.id)}
                            className="rounded text-emerald-600 cursor-pointer"
                          />
                        </td>
                        <td className="p-2 text-center font-mono font-bold text-slate-500 print:text-black">
                          {idx + 1}
                        </td>
                        <td className="p-2 font-mono font-bold text-slate-900 print:text-black">
                          #{order.id}
                        </td>
                        <td className="p-2 text-[11px] text-slate-500 whitespace-nowrap print:text-black">
                          {formatDate(order.createdAt)}
                        </td>
                        <td className="p-2">
                          <div className="font-bold text-slate-900 print:text-black">{order.customerName}</div>
                          <div className="text-[10px] font-mono text-slate-500 print:text-black">{order.customerPhone}</div>
                        </td>
                        <td className="p-2 font-semibold text-slate-800 print:text-black">
                          {order.shippingCompany || 'ບໍ່ລະບຸ'}
                        </td>
                        <td className="p-2 font-mono font-bold text-blue-700 print:text-black">
                          {order.trackingNumber || '-'}
                        </td>
                        <td className="p-2 text-center">
                          {isPaid ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded-full print:border print:border-black print:bg-white print:text-black">
                              ✅ ເຄຍເງິນແລ້ວ
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold text-[10px] rounded-full print:border print:border-black print:bg-white print:text-black">
                              📦 ຄ້າງ COD
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-right font-mono font-black text-red-600 text-sm print:text-black">
                          {formatPrice(order.totalAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-900 text-white font-black text-xs print:bg-white print:text-black print:border-t-2 print:border-black">
                    <td colSpan={7} className="p-3 text-right uppercase tracking-wider print:border-none">
                      ຍອດລວມເກັບເງິນປາຍທາງ (TOTAL COD AMOUNT):
                    </td>
                    <td colSpan={2} className="p-3 text-right font-mono text-base text-yellow-400 print:text-black print:font-bold">
                      {formatPrice(totalCodAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Signature Footer for COD Reconciliation */}
          <div className="pt-8 grid grid-cols-3 gap-6 text-center text-xs mt-8 border-t border-slate-200 print:border-black print:mt-12">
            <div className="space-y-12">
              <p className="font-bold text-slate-700 print:text-black">1. ພະນັກງານຂົນສົ່ງ (Delivery Courier)</p>
              <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-[11px] text-slate-500 print:text-black">ວັນທີ: ....../....../20......</p>
            </div>

            <div className="space-y-12">
              <p className="font-bold text-slate-700 print:text-black">2. ພະນັກງານຮ້ານ (Shop Staff)</p>
              <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-[11px] text-slate-500 print:text-black">ວັນທີ: ....../....../20......</p>
            </div>

            <div className="space-y-12">
              <p className="font-bold text-slate-700 print:text-black">3. ຜູ້ຮັບເງິນ / ເຈົ້າຂອງຮ້ານ (Store Owner)</p>
              <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
              <p className="text-[11px] text-slate-500 print:text-black">ວັນທີ: ....../....../20......</p>
            </div>
          </div>

        </div>

        {/* Modal Footer (Hidden when printing) */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 print:hidden">
          <div className="text-xs text-slate-500 font-medium">
            ເລືອກ: <span className="font-bold text-slate-900">{activeSettlementOrders.length}</span> ອໍເດີ | ຍອດ: <span className="font-black text-red-600">{formatPrice(totalCodAmount)}</span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer text-xs"
            >
              ອັດໜ້າຕ່າງ
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors cursor-pointer flex items-center space-x-1.5 shadow-md text-xs"
            >
              <Printer className="w-4 h-4" />
              <span>🖨️ ພິມໃບເຄຍເງິນ COD</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
