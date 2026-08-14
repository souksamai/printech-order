import React, { useState } from 'react';
import { Order, OrderStatus } from '../types';
import { updateOrder } from '../firebase';
import { Layers, XCircle, CheckCircle2, AlertCircle, RefreshCw, Truck, CreditCard, Clock } from 'lucide-react';

interface BulkUpdateModalProps {
  selectedOrders: Order[];
  onClose: () => void;
  onSuccess: () => void;
}

export default function BulkUpdateModal({ selectedOrders, onClose, onSuccess }: BulkUpdateModalProps) {
  const [targetPaymentStatus, setTargetPaymentStatus] = useState<string>('keep');
  const [targetOrderStatus, setTargetOrderStatus] = useState<string>('keep');
  const [targetShippingCo, setTargetShippingCo] = useState<string>('keep');
  const [customShippingCo, setCustomShippingCo] = useState<string>('');
  
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const totalSelectedAmount = selectedOrders.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalSelectedCod = selectedOrders
    .filter(o => o.paymentStatus === 'cod' || o.paymentMethod === 'cod')
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('lo-LA').format(amount) + ' ກີບ';
  };

  const handleApplyBulkUpdate = async () => {
    if (targetPaymentStatus === 'keep' && targetOrderStatus === 'keep' && targetShippingCo === 'keep') {
      setErrorMessage('ກະລຸນາເລືອກຢ່າງນ້ອຍ 1 ຢ່າງທີ່ຕ້ອງການປ່ຽນແປງ');
      return;
    }

    setErrorMessage(null);
    setIsUpdating(true);
    setProgress(0);

    const shippingToSave = targetShippingCo === 'custom' 
      ? customShippingCo.trim() 
      : targetShippingCo;

    let updatedCount = 0;

    for (let i = 0; i < selectedOrders.length; i++) {
      const order = selectedOrders[i];
      const updateData: Partial<Order> = {};

      if (targetPaymentStatus !== 'keep') {
        updateData.paymentStatus = targetPaymentStatus as any;
        if (targetPaymentStatus === 'cod') {
          updateData.paymentMethod = 'cod';
        } else if (targetPaymentStatus === 'paid') {
          updateData.paymentMethod = order.paymentMethod || 'cod';
        }
      }

      if (targetOrderStatus !== 'keep') {
        updateData.status = targetOrderStatus as OrderStatus;
      }

      if (targetShippingCo !== 'keep' && shippingToSave) {
        updateData.shippingCompany = shippingToSave;
      }

      try {
        await updateOrder(order.id, updateData, order);
      } catch (err) {
        console.error(`Error updating order ${order.id}:`, err);
      }

      updatedCount++;
      setProgress(Math.round((updatedCount / selectedOrders.length) * 100));
    }

    setIsUpdating(false);
    onSuccess();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 md:p-4 z-50 animate-fade-in overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 my-auto animate-zoom-in">
        {/* Header */}
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-red-600 rounded-xl text-white shadow-xs">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">ປ່ຽນສະຖານະຫຼາຍອໍເດີ (Bulk Update)</h2>
              <p className="text-[11px] text-slate-300">ອັບເດດສະຖານະ COD / ການຈັດສົ່ງ ພ້ອມກັນ {selectedOrders.length} ອໍເດີ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isUpdating}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 text-xs">
          {/* Summary Box */}
          <div className="p-3.5 bg-red-50/60 border border-red-100 rounded-xl space-y-2">
            <div className="flex justify-between items-center font-bold text-slate-800">
              <span>ຈຳນວນອໍເດີທີ່ເລືອກ:</span>
              <span className="text-red-600 text-sm">{selectedOrders.length} ອໍເດີ</span>
            </div>
            <div className="flex justify-between items-center text-slate-600">
              <span>ຍອດລວມອໍເດີ:</span>
              <span className="font-bold text-slate-800">{formatPrice(totalSelectedAmount)}</span>
            </div>
            <div className="flex justify-between items-center text-slate-600">
              <span>ຍອດ COD (ເກັບເງິນປາຍທາງ):</span>
              <span className="font-black text-amber-600">{formatPrice(totalSelectedCod)}</span>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 bg-red-100 border border-red-200 text-red-700 rounded-xl flex items-center space-x-2 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-3">
            {/* 1. Payment Status */}
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                <span>1. ສະຖານະການຊຳລະ / COD</span>
              </label>
              <select
                value={targetPaymentStatus}
                onChange={(e) => setTargetPaymentStatus(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-semibold bg-white"
              >
                <option value="keep">-- ບໍ່ປ່ຽນແປງ (ຄົງໄວ້ຄືເກົ່າ) --</option>
                <option value="paid">💸 ຈ່າຍແລ້ວ / ເຄຍເງິນແລ້ວ (Paid / Settled)</option>
                <option value="cod">📦 ເກັບເງິນປາຍທາງ (COD Pending)</option>
                <option value="unpaid">⏳ ຄ້າງຈ່າຍ (Unpaid)</option>
              </select>
            </div>

            {/* 2. Order Status */}
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>2. ສະຖານະອໍເດີ (Order Status)</span>
              </label>
              <select
                value={targetOrderStatus}
                onChange={(e) => setTargetOrderStatus(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-semibold bg-white"
              >
                <option value="keep">-- ບໍ່ປ່ຽນແປງ (ຄົງໄວ້ຄືເກົ່າ) --</option>
                <option value="pending">📦 ລໍຖ້າດຳເນີນການ (Pending)</option>
                <option value="shipping">🚚 ກຳລັງຈັດສົ່ງ (Shipping)</option>
                <option value="completed">✅ ຈັດສົ່ງສຳເລັດ (Completed)</option>
                <option value="cancelled">❌ ຍົກເລີກອໍເດີ (Cancelled)</option>
              </select>
            </div>

            {/* 3. Shipping Company */}
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-indigo-600" />
                <span>3. ບໍລິສັດຂົນສົ່ງ (Shipping Company)</span>
              </label>
              <select
                value={targetShippingCo}
                onChange={(e) => setTargetShippingCo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-semibold bg-white mb-2"
              >
                <option value="keep">-- ບໍ່ປ່ຽນແປງ (ຄົງໄວ້ຄືເກົ່າ) --</option>
                <option value="Anousith Express">Anousith Express (ອານຸສິດ)</option>
                <option value="HAL Express">HAL Express (ຮຸ່ງອາລຸນ)</option>
                <option value="Mixay Express">Mixay Express (ມີໄຊ)</option>
                <option value="J&T Express">J&T Express (ເຈແອນທີ)</option>
                <option value="Unitel Express">Unitel Express (ຢູນິເທວ)</option>
                <option value="custom">ອື່ນໆ (ປ້ອນເອງ)</option>
              </select>

              {targetShippingCo === 'custom' && (
                <input
                  type="text"
                  value={customShippingCo}
                  onChange={(e) => setCustomShippingCo(e.target.value)}
                  placeholder="ປ້ອນຊື່ບໍລິສັດຂົນສົ່ງ..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 bg-white"
                />
              )}
            </div>
          </div>

          {/* Progress Indicator */}
          {isUpdating && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-1.5">
              <div className="flex justify-between items-center font-bold text-blue-800 text-xs">
                <span className="flex items-center space-x-1.5">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  <span>ກຳລັງອັບເດດຂໍ້ມູນ...</span>
                </span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-blue-200 h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-blue-600 h-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end space-x-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            className="px-4 py-2 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl font-bold transition-colors cursor-pointer text-xs"
          >
            ຍົກເລີກ
          </button>
          <button
            type="button"
            onClick={handleApplyBulkUpdate}
            disabled={isUpdating}
            className="px-5 py-2 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white rounded-xl font-bold transition-colors cursor-pointer flex items-center space-x-1.5 shadow-md text-xs"
          >
            {isUpdating ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>ກຳລັງອັບເດດ...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>ຢືນຢັນອັບເດດ ({selectedOrders.length} ອໍເດີ)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
