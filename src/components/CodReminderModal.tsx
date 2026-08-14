import React, { useState } from 'react';
import { Order, UserProfile } from '../types';
import { updateOrder } from '../firebase';
import { getCodDaysElapsed } from '../utils/codReminder';
import { 
  Bell, 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  Truck, 
  PhoneCall, 
  MessageSquare, 
  RefreshCw, 
  FileText, 
  Clock, 
  Search,
  ChevronRight,
  Filter,
  DollarSign
} from 'lucide-react';

interface CodReminderModalProps {
  orders: Order[];
  userProfile: UserProfile | null;
  onClose: () => void;
  onOrdersUpdated: () => void;
  onOpenSettlementModal?: () => void;
}

export default function CodReminderModal({
  orders,
  userProfile,
  onClose,
  onOrdersUpdated,
  onOpenSettlementModal
}: CodReminderModalProps) {
  const [daysThreshold, setDaysThreshold] = useState<number>(5);
  const [selectedCourier, setSelectedCourier] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('lo-LA').format(amount) + ' ກີບ';
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('lo-LA', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  // Filter overdue COD orders
  const overdueOrders = orders.filter(order => {
    if (order.paymentStatus === 'paid') return false;
    if (order.status === 'cancelled') return false;

    const isCod = 
      order.paymentMethod === 'cod' || 
      order.paymentStatus === 'cod' || 
      order.paymentStatus === 'unpaid' ||
      order.paymentStatus === 'pending' ||
      (!order.paymentMethod && order.paymentStatus !== 'paid');

    if (!isCod) return false;

    const days = getCodDaysElapsed(order);
    if (days < daysThreshold) return false;

    if (selectedCourier !== 'all') {
      const co = (order.shippingCompany || '').toLowerCase();
      if (!co.includes(selectedCourier.toLowerCase())) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matches = 
        order.id.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.includes(q) ||
        (order.trackingNumber || '').toLowerCase().includes(q) ||
        (order.shippingCompany || '').toLowerCase().includes(q);
      if (!matches) return false;
    }

    return true;
  });

  const totalOverdueAmount = overdueOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  // Mark single order as settled
  const handleMarkSingleSettled = async (order: Order) => {
    try {
      setIsUpdating(true);
      await updateOrder(order.id, {
        paymentStatus: 'paid',
        paymentMethod: 'cod',
        status: order.status === 'pending' ? 'completed' : order.status
      }, order);

      setSuccessMsg(`✅ ອັບເດດອໍເດີ #${order.id} ເປັນ ເຄຍເງິນແລ້ວ!`);
      onOrdersUpdated();
    } catch (err) {
      console.error('Failed to update order:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  // Mark all filtered overdue as settled
  const handleMarkAllSettled = async () => {
    if (overdueOrders.length === 0) return;
    const confirm = window.confirm(`ທ່ານຕ້ອງການອັບເດດ ${overdueOrders.length} ອໍເດີ ທີ່ກາຍ ${daysThreshold} ມື້ ເປັນ "ຈ່າຍແລ້ວ / ເຄຍເງິນແລ້ວ" ແທ້ບໍ?`);
    if (!confirm) return;

    try {
      setIsUpdating(true);
      let count = 0;
      for (const order of overdueOrders) {
        await updateOrder(order.id, {
          paymentStatus: 'paid',
          paymentMethod: 'cod',
          status: order.status === 'pending' ? 'completed' : order.status
        }, order);
        count++;
      }
      setSuccessMsg(`✅ ເຄຍເງິນ COD ສຳເລັດທັງໝົດ ${count} ອໍເດີ!`);
      onOrdersUpdated();
    } catch (err) {
      console.error('Failed batch update:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  // Open WhatsApp message to customer or courier
  const handleContactWhatsApp = (phone: string, customerName: string, orderId: string, amount: number, courier: string) => {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    let formattedPhone = cleanPhone;
    if (cleanPhone.startsWith('020')) {
      formattedPhone = '85620' + cleanPhone.slice(3);
    } else if (cleanPhone.startsWith('20')) {
      formattedPhone = '856' + cleanPhone;
    }
    const message = encodeURIComponent(
      `ສະບາຍດີ ${customerName}, ແຈ້ງຕິດຕາມອໍເດີ COD #${orderId} (ຂົນສົ່ງ: ${courier || 'ຂົນສົ່ງ'}) ຍອດເງິນ ${formatPrice(amount)}. ຂໍອະນຸຍາດສອບຖາມວ່າໄດ້ຮັບເຄື່ອງ ແລະ ເຄຍເງິນຮຽບຮ້ອຍແລ້ວບໍ? ຂອບໃຈຫຼາຍໆ.`
    );
    window.open(`https://wa.me/${formattedPhone}?text=${message}`, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100 my-auto animate-zoom-in">
        
        {/* Header */}
        <div className="px-5 py-4 bg-red-600 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl text-white shadow-inner">
              <Bell className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-black tracking-tight">ແຈ້ງເຕືອນ COD ຄ້າງເຄຍ (In-App Alert)</h2>
                <span className="bg-white text-red-600 font-black text-xs px-2.5 py-0.5 rounded-full shadow-xs">
                  {overdueOrders.length} ລາຍການ
                </span>
              </div>
              <p className="text-xs text-red-100 mt-0.5">
                ລາຍການອໍເດີ COD ທີ່ຮອດປາຍທາງ/ພິມບິນກາຍ {daysThreshold} ມື້ ແຕ່ຍັງບໍ່ທັນໄດ້ເຄຍເງິນ
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-red-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Stats & Filters Bar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 bg-white border border-red-200/80 rounded-xl shadow-2xs flex items-center space-x-3">
              <div className="p-2.5 bg-red-50 text-red-600 rounded-xl">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">ອໍເດີກາຍ {daysThreshold} ມື້</span>
                <p className="text-base font-black text-red-600">{overdueOrders.length} ອໍເດີ</p>
              </div>
            </div>

            <div className="p-3 bg-white border border-amber-200/80 rounded-xl shadow-2xs flex items-center space-x-3">
              <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500">ຍອດ COD ຕົກຄ້າງ</span>
                <p className="text-base font-black text-amber-700">{formatPrice(totalOverdueAmount)}</p>
              </div>
            </div>

            <div className="p-3 bg-white border border-blue-200/80 rounded-xl shadow-2xs flex items-center space-x-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <Clock className="w-5 h-5" />
              </div>
              <div className="w-full">
                <span className="text-[10px] uppercase font-bold text-slate-500">ກຳນົດເວລາແຈ້ງເຕືອນ</span>
                <select
                  value={daysThreshold}
                  onChange={(e) => setDaysThreshold(Number(e.target.value))}
                  className="w-full mt-0.5 text-xs font-bold text-blue-900 bg-transparent border-none focus:outline-none cursor-pointer"
                >
                  <option value={3}>⏱️ ກາຍ 3 ມື້ (3 Days)</option>
                  <option value={5}>⏱️ ກາຍ 5 ມື້ (5 Days - ແນະນຳ)</option>
                  <option value={7}>⏱️ ກາຍ 7 ມື້ (7 Days)</option>
                  <option value={10}>⏱️ ກາຍ 10 ມື້ (10 Days)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Filter Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ຄົ້ນຫາຊື່ລູກຄ້າ, ເບີໂທ, ລະຫັດ ຫຼື ເລກ Tracking..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500/20 text-xs"
              />
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={selectedCourier}
                onChange={(e) => setSelectedCourier(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-semibold text-slate-800 focus:outline-none text-xs"
              >
                <option value="all">🚚 ທຸກບໍລິສັດຂົນສົ່ງ (All Couriers)</option>
                <option value="Anousith">Anousith Express (ອານຸສິດ)</option>
                <option value="HAL">HAL Express (ຮຸ່ງອາລຸນ)</option>
                <option value="Mixay">Mixay Express (ມີໄຊ)</option>
                <option value="J&T">J&T Express (ເຈແອນທີ)</option>
                <option value="Unitel">Unitel Express (ຢູນິເທວ)</option>
              </select>
            </div>
          </div>

          {successMsg && (
            <div className="p-2.5 bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-xl font-bold text-xs flex items-center justify-between">
              <span>{successMsg}</span>
              <button onClick={() => setSuccessMsg(null)} className="text-emerald-700 hover:text-emerald-900">✕</button>
            </div>
          )}
        </div>

        {/* List Body */}
        <div className="p-4 overflow-y-auto space-y-3 grow">
          {overdueOrders.length === 0 ? (
            <div className="py-12 text-center space-y-3 bg-slate-50 border border-dashed border-slate-200 rounded-2xl">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <div>
                <p className="text-sm font-bold text-slate-800">ບໍ່ມີອໍເດີ COD ຕົກຄ້າງກາຍ {daysThreshold} ມື້!</p>
                <p className="text-xs text-slate-500 mt-0.5">ທຸກອໍເດີ COD ແມ່ນໄດ້ຮັບການເຄຍເງິນ ຫຼື ຍັງບໍ່ທັນຮອດກຳນົດ 5 ມື້.</p>
              </div>
            </div>
          ) : (
            overdueOrders.map((order) => {
              const days = getCodDaysElapsed(order);
              const overdueDays = days - daysThreshold;

              return (
                <div
                  key={order.id}
                  className="p-3.5 bg-white border border-slate-200 rounded-2xl hover:border-red-300 transition-all shadow-2xs hover:shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  {/* Left info */}
                  <div className="space-y-1.5 grow">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-slate-900">#{order.id}</span>
                      
                      <span className="px-2.5 py-0.5 bg-red-100 text-red-800 font-bold text-[11px] rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3 text-red-600" />
                        <span>ພິມບິນມາແລ້ວ {days} ມື້ {overdueDays > 0 ? `(ກາຍກຳນົດ +${overdueDays} ມື້)` : ''}</span>
                      </span>

                      {order.shippingCompany && (
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[11px] rounded-md flex items-center gap-1">
                          <Truck className="w-3 h-3 text-indigo-600" />
                          <span>{order.shippingCompany}</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-600">
                      <div>
                        ລູກຄ້າ: <strong className="text-slate-900">{order.customerName}</strong> ({order.customerPhone})
                      </div>
                      <div>
                        ເລກ Tracking: <span className="font-mono font-bold text-blue-700">{order.trackingNumber || 'ບໍ່ລະບຸ'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ວັນທີອໍເດີ: {formatDate(order.printedAt || order.createdAt)}
                      </div>
                    </div>
                  </div>

                  {/* Right side: Price & Action Buttons */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    <div className="text-left sm:text-right">
                      <div className="text-[10px] text-slate-400 font-bold uppercase">ຍອດເງິນ COD</div>
                      <div className="font-mono font-black text-red-600 text-base">
                        {formatPrice(order.totalAmount)}
                      </div>
                    </div>

                    <div className="flex items-center space-x-1.5 w-full sm:w-auto">
                      {/* Contact button */}
                      <button
                        type="button"
                        onClick={() => handleContactWhatsApp(
                          order.customerPhone,
                          order.customerName,
                          order.id,
                          order.totalAmount,
                          order.shippingCompany
                        )}
                        className="p-2 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl border border-emerald-200 transition-colors cursor-pointer flex items-center justify-center"
                        title="ສົ່ງ WhatsApp ຕິດຕາມ COD"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>

                      <a
                        href={`tel:${order.customerPhone}`}
                        className="p-2 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl border border-blue-200 transition-colors cursor-pointer flex items-center justify-center"
                        title="ໂທຫາລູກຄ້າ"
                      >
                        <PhoneCall className="w-4 h-4" />
                      </a>

                      {/* Settle button */}
                      <button
                        type="button"
                        onClick={() => handleMarkSingleSettled(order)}
                        disabled={isUpdating}
                        className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer flex items-center space-x-1 shadow-2xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>ເຄຍເງິນແລ້ວ</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-600 font-semibold">
            ລວມຄ້າງເຄຍ: <span className="font-black text-red-600">{formatPrice(totalOverdueAmount)}</span> ({overdueOrders.length} ລາຍການ)
          </div>

          <div className="flex items-center space-x-2">
            {onOpenSettlementModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettlementModal();
                }}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors cursor-pointer text-xs flex items-center space-x-1.5 shadow-xs"
              >
                <FileText className="w-4 h-4 text-emerald-400" />
                <span>📑 ເປີດໃບເຄຍເງິນ COD (Print Sheet)</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleMarkAllSettled}
              disabled={isUpdating || overdueOrders.length === 0}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white rounded-xl font-bold transition-colors cursor-pointer text-xs flex items-center space-x-1.5 shadow-xs"
            >
              {isUpdating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>ເຄຍເງິນທັງໝົດ ({overdueOrders.length})</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
