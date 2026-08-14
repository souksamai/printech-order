import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Order } from '../types';
import { getOrders, updateOrder } from '../firebase';
import { Printer, User, Package, Check, Square, CheckSquare, Info, HelpCircle, ExternalLink, Smartphone, Laptop, X, AlertTriangle, Wifi, Usb, Bluetooth, RefreshCw, CheckCircle, Flame, FileDown, Search, Filter, CheckCheck } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { 
  connectBluetoothPrinter, 
  connectUsbPrinter, 
  drawLabelToCanvas, 
  compileCanvasToTSPL, 
  compileCanvasToEscPos, 
  isBluetoothSupported, 
  isUsbSupported,
  PrinterConnection 
} from '../utils/printerDriver';

interface PrintLabelProps {
  userId: string;
  selectedOrder: Order | null;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  paperSize: '75x100' | '80x100' | '100x150' | '100x100';
  setPaperSize: (size: '75x100' | '80x100' | '100x150' | '100x100') => void;
  labelScale: number;
  setLabelScale: (scale: number) => void;
}

export default function PrintLabel({ 
  userId, 
  selectedOrder,
  senderName,
  senderPhone,
  senderAddress,
  paperSize,
  setPaperSize,
  labelScale,
  setLabelScale
}: PrintLabelProps) {
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [printFilter, setPrintFilter] = useState<'unprinted' | 'printed' | 'all'>('unprinted');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showPrintGuide, setShowPrintGuide] = useState(false);
  const [activeGuideTab, setActiveGuideTab] = useState<'android' | 'ios' | 'windows'>('android');

  // Direct Printer Integration State
  const [printerConnection, setPrinterConnection] = useState<PrinterConnection | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [printProtocol, setPrintProtocol] = useState<'tspl' | 'escpos'>('tspl');
  const [directPrintError, setDirectPrintError] = useState<string | null>(null);
  const [directPrintSuccess, setDirectPrintSuccess] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState(false);

  const getPaperDimensions = () => {
    switch (paperSize) {
      case '75x100': return { width: '75mm', height: '100mm' };
      case '80x100': return { width: '80mm', height: '100mm' };
      case '100x100': return { width: '100mm', height: '100mm' };
      case '100x150': return { width: '100mm', height: '150mm' };
      default: return { width: '80mm', height: '100mm' };
    }
  };
  const { width: paperW, height: paperH } = getPaperDimensions();

  // Load all orders from Firebase
  useEffect(() => {
    async function load() {
      try {
        const list = await getOrders(userId);
        let mergedList = [...list];

        if (selectedOrder) {
          const exists = mergedList.some(o => o.id === selectedOrder.id);
          if (!exists) {
            mergedList.unshift(selectedOrder);
          }
          // If the selected order is already printed, show all so the user can view it
          if (selectedOrder.isPrinted) {
            setPrintFilter('all');
          }
          const isSelectedUnpaid = selectedOrder.paymentStatus === 'unpaid' || (selectedOrder.paymentStatus === 'pending' && selectedOrder.paymentMethod !== 'cod');
          if (!isSelectedUnpaid) {
            setSelectedOrderIds([selectedOrder.id]);
          }
        }

        setAllOrders(mergedList);

        // If no pre-selected order, select the first unprinted one
        if (!selectedOrder) {
          const firstUnprinted = mergedList.find(o => {
            const isUnpaid = o.paymentStatus === 'unpaid' || (o.paymentStatus === 'pending' && o.paymentMethod !== 'cod');
            return !o.isPrinted && !isUnpaid;
          });
          if (firstUnprinted) {
            setSelectedOrderIds([firstUnprinted.id]);
          }
        }
      } catch (err) {
        console.error(err);
      }
    }
    load();
  }, [userId, selectedOrder]);

  const handlePrint = () => {
    // Show the helpful assistant modal so they can learn how to set up and select the printer properly
    setShowPrintGuide(true);
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(price);
  };

  const formatPrintDate = (dateString: string | number) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(-2);
    return `${day}/${month}/${year}`;
  };

  // Filter orders according to active print status tab and search query
  const displayedOrders = allOrders.filter(o => {
    const isUnpaid = o.paymentStatus === 'unpaid' || (o.paymentStatus === 'pending' && o.paymentMethod !== 'cod');
    
    // Status Filter
    if (printFilter === 'unprinted') {
      if (o.isPrinted || isUnpaid) return false;
    } else if (printFilter === 'printed') {
      if (!o.isPrinted) return false;
    } else if (printFilter === 'all') {
      if (isUnpaid && !o.isPrinted) return false;
    }

    // Search Query Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchId = o.id.toLowerCase().includes(q);
      const matchName = o.customerName?.toLowerCase().includes(q);
      const matchPhone = o.customerPhone?.toLowerCase().includes(q);
      const matchTracking = o.trackingNumber?.toLowerCase().includes(q);
      if (!matchId && !matchName && !matchPhone && !matchTracking) return false;
    }

    return true;
  });

  // Calculate badge counts
  const unprintedCount = allOrders.filter(o => {
    const isUnpaid = o.paymentStatus === 'unpaid' || (o.paymentStatus === 'pending' && o.paymentMethod !== 'cod');
    return !o.isPrinted && !isUnpaid;
  }).length;
  const printedCount = allOrders.filter(o => o.isPrinted).length;

  // Selected orders that will be printed
  const selectedOrders = displayedOrders.filter(o => selectedOrderIds.includes(o.id));

  // Toggle order selection
  const toggleOrderSelection = (id: string) => {
    setSelectedOrderIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Select/Deselect all displayed orders
  const toggleSelectAll = () => {
    const displayedIds = displayedOrders.map(o => o.id);
    const isAllSelected = displayedIds.length > 0 && displayedIds.every(id => selectedOrderIds.includes(id));
    if (isAllSelected) {
      setSelectedOrderIds(prev => prev.filter(id => !displayedIds.includes(id)));
    } else {
      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...displayedIds])));
    }
  };

  const handleConnectBluetooth = async () => {
    setIsConnecting(true);
    setDirectPrintError(null);
    setDirectPrintSuccess(false);
    try {
      if (printerConnection) {
        await printerConnection.disconnect();
      }
      const conn = await connectBluetoothPrinter();
      setPrinterConnection(conn);
      setDirectPrintSuccess(true);
    } catch (err: any) {
      console.error(err);
      setDirectPrintError(err.message || 'ບໍ່ສາມາດເຊື່ອມຕໍ່ Bluetooth ໄດ້. ກະລຸນາເປີດ Bluetooth ແລະ ອະນຸຍາດສິດທິ.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectUsb = async () => {
    setIsConnecting(true);
    setDirectPrintError(null);
    setDirectPrintSuccess(false);
    try {
      if (printerConnection) {
        await printerConnection.disconnect();
      }
      const conn = await connectUsbPrinter();
      setPrinterConnection(conn);
      setDirectPrintSuccess(true);
    } catch (err: any) {
      console.error(err);
      setDirectPrintError(err.message || 'ບໍ່ສາມາດເຊື່ອມຕໍ່ USB ໄດ້. ກະລຸນາກວດສອບສາຍເຊື່ອມຕໍ່ ຫຼື ສິດທິ.');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnectPrinter = async () => {
    if (printerConnection) {
      try {
        await printerConnection.disconnect();
      } catch (err) {
        console.error(err);
      }
      setPrinterConnection(null);
      setDirectPrintSuccess(false);
    }
  };

  const handleDirectPrintOrders = async () => {
    if (!printerConnection) {
      setDirectPrintError('ກະລຸນາເຊື່ອມຕໍ່ເຄື່ອງພິມກ່ອນ');
      return;
    }
    if (selectedOrderIds.length === 0) {
      setDirectPrintError('ກະລຸນາເລືອກອໍເດີຢ່າງໜ້ອຍ 1 ລາຍການ');
      return;
    }

    setIsConnecting(true);
    setDirectPrintError(null);
    setDirectPrintSuccess(false);

    try {
      const printedIds = [...selectedOrderIds];
      
      for (const orderId of printedIds) {
        const order = allOrders.find(o => o.id === orderId);
        if (!order) continue;

        // Render Canvas
        const canvas = drawLabelToCanvas(order, senderName, senderPhone, senderAddress, paperSize);
        
        // Compile to stream
        let stream: Uint8Array;
        if (printProtocol === 'tspl') {
          stream = compileCanvasToTSPL(canvas, paperSize);
        } else {
          stream = compileCanvasToEscPos(canvas);
        }

        // Print stream
        await printerConnection.write(stream);

        // Update database
        await updateOrder(orderId, { isPrinted: true, printedAt: new Date().toISOString() });
        
        // Brief pause between labels
        await new Promise(resolve => setTimeout(resolve, 800));
      }

      setDirectPrintSuccess(true);
      
      // Update local state immediately so printed orders disappear from unprinted view
      setAllOrders(prev => prev.map(o => printedIds.includes(o.id) ? { ...o, isPrinted: true, printedAt: new Date().toISOString() } : o));
      setSelectedOrderIds([]);

    } catch (err: any) {
      console.error(err);
      setDirectPrintError(err.message || 'ເກີດຂໍ້ຜິດພາດໃນລະຫວ່າງການພິມ');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleExportPDF = async () => {
    if (selectedOrders.length === 0) return;
    setIsExporting(true);
    setDirectPrintError(null);
    setDirectPrintSuccess(false);

    try {
      // 1. Determine dimensions in mm
      let wMm = 80;
      let hMm = 100;
      if (paperSize === '75x100') {
        wMm = 75;
        hMm = 100;
      } else if (paperSize === '80x100') {
        wMm = 80;
        hMm = 100;
      } else if (paperSize === '100x100') {
        wMm = 100;
        hMm = 100;
      } else if (paperSize === '100x150') {
        wMm = 100;
        hMm = 150;
      }

      // 2. Initialize jsPDF
      const pdf = new jsPDF({
        orientation: wMm > hMm ? 'landscape' : 'portrait',
        unit: 'mm',
        format: [wMm, hMm],
        compress: true
      });

      const printedIds = [...selectedOrderIds];

      // 3. Draw each selected order to canvas and add to PDF
      for (let i = 0; i < selectedOrders.length; i++) {
        const order = selectedOrders[i];
        if (i > 0) {
          pdf.addPage([wMm, hMm]);
        }

        // Draw label to high resolution canvas with 30% larger text
        const canvas = drawLabelToCanvas(order, senderName, senderPhone, senderAddress, paperSize, true);
        const imgData = canvas.toDataURL('image/png');

        // Add to PDF page with zero margins
        pdf.addImage(imgData, 'PNG', 0, 0, wMm, hMm);
      }

      // 4. Save the PDF file
      const dateStr = new Date().toISOString().slice(0, 10);
      pdf.save(`shipping_labels_${dateStr}_${selectedOrders.length}_pcs.pdf`);

      // 5. Update status in database immediately
      await Promise.all(printedIds.map(orderId => updateOrder(orderId, { isPrinted: true, printedAt: new Date().toISOString() })));

      // 6. Update local state immediately so printed orders disappear from unprinted view
      setAllOrders(prev => prev.map(o => printedIds.includes(o.id) ? { ...o, isPrinted: true, printedAt: new Date().toISOString() } : o));
      setSelectedOrderIds([]);
      setDirectPrintSuccess(true);

    } catch (err: any) {
      console.error('Error exporting PDF:', err);
      setDirectPrintError(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງ ແລະ ດາວໂຫຼດໄຟລ໌ PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 font-sans pb-12 print:pb-0 print:p-0">
      
      {/* Settings / Controls (Hidden during actual print) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4 print:hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">ພິມໃບຕິດກ່ອງພັດສະດຸ</h1>
            <p className="text-sm text-gray-500 mt-1">ເລືອກອໍເດີ ແລະ ພິມສະຕິກເກີຕິດກ່ອງໄດ້ທັນທີ (ລະບົບຈະເຊື່ອງອໍເດີທີ່ພິມແລ້ວອັດຕະໂນມັດ ເພື່ອປ້ອງກັນການພິມຊ້ຳ)</p>
          </div>
        </div>

        {/* Layout Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
          {/* Order Selection List (Left Column) */}
          <div className="lg:col-span-2 space-y-3">
            {/* Filter Tabs & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {/* Tabs */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPrintFilter('unprinted')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    printFilter === 'unprinted'
                      ? 'bg-white text-red-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>⏳ ຍັງບໍ່ທັນພິມ</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    printFilter === 'unprinted' ? 'bg-red-50 text-red-600' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {unprintedCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPrintFilter('printed')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    printFilter === 'printed'
                      ? 'bg-white text-emerald-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>✅ ພິມແລ້ວ</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    printFilter === 'printed' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-200 text-slate-700'
                  }`}>
                    {printedCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPrintFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    printFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>📋 ທັງໝົດ</span>
                </button>
              </div>

              {/* Select all button */}
              <div className="flex items-center justify-between sm:justify-end gap-3">
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  disabled={displayedOrders.length === 0}
                  className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {displayedOrders.length > 0 && displayedOrders.every(o => selectedOrderIds.includes(o.id)) ? 'ຍົກເລີກການເລືອກທັງໝົດ' : 'ເລືອກທັງໝົດ'}
                </button>
              </div>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ຄົ້ນຫາຕາມລະຫັດອໍເດີ, ຊື່ລູກຄ້າ, ເບີໂທ, ຫຼື Tracking..."
                className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            
            <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-xl p-2.5 bg-slate-50/50 space-y-1.5 shadow-inner">
              {displayedOrders.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400 space-y-1">
                  <p className="font-semibold text-slate-500">
                    {printFilter === 'unprinted' ? 'ບໍ່ມີອໍເດີທີ່ຍັງຄ້າງພິມ (ພິມຄົບໝົດແລ້ວ 🎉)' : 'ບໍ່ພົບລາຍການອໍເດີ'}
                  </p>
                  <p className="text-[11px]">
                    {printFilter === 'unprinted' ? 'ທ່ານສາມາດກົດແທັບ "ພິມແລ້ວ" ເພື່ອເບິ່ງ ຫຼື ພິມຄືນໃໝ່ໄດ້' : 'ລອງປ່ຽນຄຳຄົ້ນຫາ ຫຼື ເລືອກແທັບອື່ນ'}
                  </p>
                </div>
              ) : (
                displayedOrders.map(o => {
                  const isSelected = selectedOrderIds.includes(o.id);
                  return (
                    <div 
                      key={o.id} 
                      onClick={() => toggleOrderSelection(o.id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-red-300 bg-red-50/20 ring-1 ring-red-400' 
                          : 'border-slate-200 bg-white hover:bg-slate-50/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0 pr-2">
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-red-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-slate-900">{o.id}</span>
                            <span className="font-bold text-slate-800 truncate">{o.customerName}</span>
                            {o.isPrinted && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                🖨️ ພິມແລ້ວ
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400 font-mono truncate">{o.customerPhone} {o.customerAddress ? `• ${o.customerAddress}` : ''}</span>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2 text-right shrink-0">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold ${
                          o.paymentMethod === 'transfer'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                            : 'bg-amber-50 text-amber-700 border border-amber-100'
                        }`}>
                          {o.paymentMethod === 'transfer' ? 'ຈ່າຍແລ້ວ' : 'COD'}
                        </span>
                        <span className="font-bold text-slate-900">{formatPrice(o.totalAmount)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Configuration Summary & Actions (Right Column) */}
          <div className="space-y-4">
            {/* Print Parameters Info */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-400 block font-semibold">ຂະໜາດເຈ້ຍ:</span>
                <span className="font-bold text-slate-700">{paperSize === '75x100' ? '75mm x 100mm' : '80mm x 100mm'}</span>
              </div>
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
                <span className="text-[10px] text-slate-400 block font-semibold">ຂະໜາດຕົວໜັງສື:</span>
                <span className="font-bold text-slate-700">{labelScale}%</span>
              </div>
            </div>

            {/* Payment override buttons */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-700">ສະຖານະການຊຳລະເງິນ (ສຳລັບພິມ)</label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAllOrders(prev => prev.map(o => 
                      selectedOrderIds.includes(o.id) 
                        ? { ...o, paymentMethod: 'transfer', paymentStatus: 'paid' as any }
                        : o
                    ));
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                    selectedOrders.length > 0 && selectedOrders.every(o => o.paymentMethod === 'transfer')
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  ຈ່າຍແລ້ວ (PAID)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAllOrders(prev => prev.map(o => 
                      selectedOrderIds.includes(o.id) 
                        ? { ...o, paymentMethod: 'cod', paymentStatus: 'cod' as any }
                        : o
                    ));
                  }}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                    selectedOrders.length > 0 && selectedOrders.every(o => o.paymentMethod === 'cod')
                      ? 'bg-amber-50 border-amber-500 text-amber-700 shadow-2xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  ເກັບປາຍທາງ (COD)
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-t border-slate-100 mt-2">
          <div className="text-xs text-slate-500">
            ເລືອກແລ້ວ <span className="font-bold text-red-600">{selectedOrderIds.length}</span> ອໍເດີ {printFilter === 'unprinted' && <span className="text-[11px] text-slate-400">(ຈະເຊື່ອງຫຼັງຈາກພິມ)</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportPDF}
              disabled={selectedOrders.length === 0 || isExporting}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isExporting ? (
                <RefreshCw className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4 mr-1.5" />
              )}
              <span>ບັນທຶກເປັນ PDF (Export PDF)</span>
            </button>
            <button
              onClick={handlePrint}
              disabled={selectedOrders.length === 0}
              className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-red-100 cursor-pointer flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Printer className="w-4 h-4 mr-1.5" /> ພິມໃບຕິດກ່ອງພັດສະດຸ (Print {selectedOrders.length} Labels)
            </button>
          </div>
        </div>
      </div>

      {/* Dynamic Printing Style Injection */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* Hide print portal container on screen preview */
        #print-root-container {
          display: none !important;
        }

        /* Font Scaling for Shipping Stickers */
        .shipping-sticker-item {
          --font-scale: ${labelScale / 100} !important;
        }
        .shipping-sticker-item [class*="text-[9px]"] { font-size: calc(9px * var(--font-scale)) !important; }
        .shipping-sticker-item [class*="text-[10px]"] { font-size: calc(10px * var(--font-scale)) !important; }
        .shipping-sticker-item [class*="text-[11px]"] { font-size: calc(11px * var(--font-scale)) !important; }
        .shipping-sticker-item .text-xs { font-size: calc(0.75rem * var(--font-scale)) !important; }
        .shipping-sticker-item .text-sm { font-size: calc(0.875rem * var(--font-scale)) !important; }
        .shipping-sticker-item .text-base { font-size: calc(1rem * var(--font-scale)) !important; }
        .shipping-sticker-item .text-lg { font-size: calc(1.125rem * var(--font-scale)) !important; }

        @media print {
          @page {
            size: ${paperW} ${paperH};
            margin: 0 !important;
          }
          html, html.dark, body, html.dark body {
            margin: 0 !important;
            padding: 0 !important;
            background-color: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            overflow: visible !important;
            height: auto !important;
          }
          /* Force pure black-and-white and perfect visibility to bypass dark mode during print */
          #print-root-container, 
          #print-root-container * {
            background-color: #ffffff !important;
            color: #000000 !important;
            border-color: #000000 !important;
            visibility: visible !important;
            box-shadow: none !important;
            background-image: none !important;
          }
          /* Hide EVERYTHING under body except our print portal container */
          body > *:not(#print-root-container) {
            display: none !important;
          }
          /* Make ONLY the portal container visible during printing */
          #print-root-container {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${paperW} !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .shipping-sticker-item {
            width: ${paperW} !important;
            height: ${paperH} !important;
            max-height: ${paperH} !important;
            overflow: hidden !important;
            padding: 10px !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background-color: #ffffff !important;
            page-break-after: always !important;
            break-after: page !important;
            box-sizing: border-box !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
          }
          .shipping-sticker-item:last-child {
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}} />

      {/* Printable Area Wrapper */}
      {selectedOrders.length > 0 ? (
        <div className="space-y-4 print:space-y-0 print:hidden">
          <h2 className="text-sm font-bold text-slate-700 px-1">ຕົວຢ່າງກ່ອນພິມ ({selectedOrders.length} ໃບ)</h2>
          <div id="print-preview-container" className="flex flex-col items-center gap-6 print:gap-0 print:bg-white print:block">
            {selectedOrders.map((order, idx) => (
              <div 
                key={order.id}
                className={`shipping-sticker-item bg-white border-2 border-dashed border-slate-400 rounded-2xl p-6 text-black print:border-solid print:border-black print:rounded-none print:shadow-none print:p-3 print:m-0 flex flex-col justify-between ${
                  paperSize === '75x100' ? 'w-full max-w-[375px] aspect-[3/4]' :
                  paperSize === '80x100' ? 'w-full max-w-[400px] aspect-[4/5]' :
                  paperSize === '100x100' ? 'w-full max-w-[400px] aspect-square' :
                  'w-full max-w-[400px] aspect-[2/3]'
                }`}
              >
                
                {/* Top Label Banner (Header) */}
                <div className="flex justify-between items-center border-b-2 border-black pb-2.5">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-black tracking-widest text-red-600 border border-red-200 bg-red-50 px-2 py-0.5 rounded-full print:border-black print:text-black print:bg-white">
                      {order.shippingCompany || 'Standard Shipping'}
                    </span>
                    <div className="text-lg font-black font-mono tracking-wider">{order.id}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] text-gray-400 font-bold uppercase tracking-wider print:text-black">ວັນທີພິມບິນ</div>
                    <div className="text-xs font-black text-slate-800 print:text-black">
                      {formatPrintDate(order.createdAt)}
                    </div>
                  </div>
                </div>

                {/* Sender and Receiver grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 print:grid-cols-2 print:divide-x print:divide-y-0 print:divide-black">
                  
                  {/* SENDER COLUMN */}
                  <div className="space-y-1.5 pb-2.5 md:pb-0">
                    <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 font-bold print:text-black">
                      <User className="w-3.5 h-3.5 text-slate-400 print:text-black" />
                      <span>ຜູ້ສົ່ງ (Sender)</span>
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="text-xs font-black">{senderName}</h3>
                      <p className="text-xs font-bold text-slate-700 font-mono print:text-black">{senderPhone}</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed print:text-black">{senderAddress}</p>
                    </div>
                  </div>

                  {/* RECEIVER COLUMN */}
                  <div className="space-y-1.5 pt-2.5 md:pt-0 md:pl-4 print:pl-4 print:pt-0">
                    <div className="flex items-center space-x-1.5 text-[11px] text-slate-500 font-bold print:text-black">
                      <User className="w-3.5 h-3.5 text-red-600 print:text-black" />
                      <span className="text-red-600 print:text-black font-extrabold">ຜູ້ຮັບ (Receiver) *</span>
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-black text-gray-900 print:text-black">{order.customerName}</h3>
                      <p className="text-xs font-black text-slate-900 font-mono print:text-black">{order.customerPhone}</p>
                      <p className="text-[11px] font-medium text-slate-800 leading-relaxed print:text-black whitespace-pre-line">{order.customerAddress}</p>
                    </div>
                  </div>
                </div>

                {/* Payment Mode Banner on Shipping Sticker */}
                <div className={`p-2.5 rounded-lg border-2 text-center ${
                  order.paymentMethod === 'transfer'
                    ? 'border-emerald-600 bg-emerald-50/50 text-emerald-800 print:border-black print:bg-white print:text-black'
                    : 'border-amber-600 bg-amber-50/50 text-amber-800 print:border-black print:bg-white print:text-black'
                }`}>
                  {order.paymentMethod === 'transfer' ? (
                    <div className="space-y-0.5">
                      <div className="text-xs font-black uppercase tracking-wider text-emerald-700 print:text-black">ຈ່າຍແລ້ວ (PAID)</div>
                      <div className="text-[9px] font-bold text-slate-500 print:text-black">ຫຼັກຖານການໂອນເງິນຖືກຕ້ອງ • ຫ້າມເກັບເງິນປາຍທາງ</div>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      <div className="text-[9px] font-bold text-amber-700 print:text-black uppercase">ຍອດເກັບເງິນປາຍທາງ (COD)</div>
                      <div className="text-base font-black text-red-600 print:text-black leading-none mt-0.5">
                        {formatPrice(order.totalAmount)}
                      </div>
                    </div>
                  )}
                </div>

                {/* Items packing checklist inside sticker */}
                <div className="space-y-1.5">
                  <div className="text-[11px] text-slate-500 font-bold flex items-center justify-between print:text-black">
                    <span className="flex items-center"><Package className="w-3.5 h-3.5 mr-1 text-slate-400 print:text-black" /> ລາຍການສິນຄ້າໃນກ່ອງ (Packing List)</span>
                    <span>ຍອດລວມ: {formatPrice(order.totalAmount)}</span>
                  </div>
                  
                  <div className="border border-slate-200 rounded-lg p-2.5 space-y-1 print:border-black bg-slate-50/30">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs text-slate-800 print:text-black">
                        <div className="flex items-center space-x-2">
                          <span className="w-3.5 h-3.5 border border-slate-400 rounded flex-shrink-0 print:border-black bg-white"></span>
                          <span className="font-medium">{item.productName}</span>
                        </div>
                        <span className="font-bold text-slate-700 print:text-black">x{item.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="text-center py-20 bg-white border border-slate-100 rounded-2xl print:hidden">
          <p className="text-slate-400 text-sm">ກະລຸນາເລືອກອໍເດີກ່ອນຈຶ່ງຈະສາມາດພິມໄດ້</p>
        </div>
      )}

      {/* Hidden print-only container that gets formatted properly for physical print pages */}
      {selectedOrders.length > 0 && typeof document !== 'undefined' && createPortal(
        <div id="print-root-container">
          {selectedOrders.map((order) => (
            <div 
              key={order.id}
              className="shipping-sticker-item bg-white text-black"
            >
              
              {/* Top Label Banner (Header) */}
              <div className="flex justify-between items-center border-b-2 border-black pb-2.5">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-black tracking-widest text-black border border-black px-2 py-0.5 rounded-full">
                    {order.shippingCompany || 'Standard Shipping'}
                  </span>
                  <div className="text-lg font-black font-mono tracking-wider">{order.id}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] text-black font-bold uppercase tracking-wider">ວັນທີພິມບິນ</div>
                  <div className="text-xs font-black text-black">
                    {formatPrintDate(order.createdAt)}
                  </div>
                </div>
              </div>

              {/* Sender and Receiver grid */}
              <div className="grid grid-cols-2 gap-4 divide-x divide-black">
                
                {/* SENDER COLUMN */}
                <div className="space-y-1 pb-1">
                  <div className="flex items-center space-x-1 text-[11px] text-black font-bold">
                    <User className="w-3 h-3 text-black" />
                    <span>ຜູ້ສົ່ງ (Sender)</span>
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-black leading-tight">{senderName}</h3>
                    <p className="text-xs font-bold text-black font-mono">{senderPhone}</p>
                    <p className="text-[11px] text-black leading-tight">{senderAddress}</p>
                  </div>
                </div>

                {/* RECEIVER COLUMN */}
                <div className="space-y-1 pl-3">
                  <div className="flex items-center space-x-1 text-[11px] text-black font-bold">
                    <User className="w-3 h-3 text-black" />
                    <span className="font-extrabold">ຜູ້ຮັບ (Receiver) *</span>
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-black text-black leading-tight">{order.customerName}</h3>
                    <p className="text-xs font-black text-black font-mono">{order.customerPhone}</p>
                    <p className="text-[11px] font-medium text-black leading-tight whitespace-pre-line">{order.customerAddress}</p>
                  </div>
                </div>
              </div>

              {/* Payment Mode Banner on Shipping Sticker */}
              <div className="p-2.5 rounded-lg border-2 text-center border-black bg-white text-black">
                {order.paymentMethod === 'transfer' ? (
                  <div className="space-y-0.5">
                    <div className="text-xs font-black uppercase tracking-wider">ຈ່າຍແລ້ວ (PAID)</div>
                    <div className="text-[9px] font-bold">ຫຼັກຖານການໂອນເງິນຖືກຕ້ອງ • ຫ້າມເກັບເງິນປາຍທາງ</div>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold uppercase">ຍອດເກັບເງິນປາຍທາງ (COD)</div>
                    <div className="text-base font-black leading-none mt-0.5">
                      {formatPrice(order.totalAmount)}
                    </div>
                  </div>
                )}
              </div>

              {/* Items packing checklist inside sticker */}
              <div className="space-y-1">
                <div className="text-[11px] font-bold flex items-center justify-between text-black">
                  <span className="flex items-center"><Package className="w-3.5 h-3.5 mr-1 text-black" /> ລາຍການສິນຄ້າໃນກ່ອງ</span>
                  <span>ຍອດລວມ: {formatPrice(order.totalAmount)}</span>
                </div>
                
                <div className="border border-black rounded-lg p-2 space-y-1 bg-white">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs text-black">
                      <div className="flex items-center space-x-2">
                        <span className="w-3.5 h-3.5 border border-black rounded flex-shrink-0 bg-white"></span>
                        <span className="font-medium">{item.productName}</span>
                      </div>
                      <span className="font-bold">x{item.quantity}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ))}
        </div>,
        document.body
      )}

      {/* Mobile & Desktop Print Assistant Modal */}
      {showPrintGuide && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[999] print:hidden animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-red-50 text-red-600 rounded-xl">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">ຄູ່ມືການພິມ ແລະ ເລືອກເຄື່ອງພິມ</h3>
                  <p className="text-xs text-gray-500">ວິທີການເຊື່ອມຕໍ່ເຄື່ອງພິມ Thermal 75mm/80mm</p>
                </div>
              </div>
              <button 
                onClick={() => setShowPrintGuide(false)}
                className="p-1.5 hover:bg-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Tabs */}
            <div className="flex border-b border-slate-100 bg-slate-50/50 p-2 gap-1">
              <button
                onClick={() => setActiveGuideTab('android')}
                className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                  activeGuideTab === 'android'
                    ? 'bg-white text-red-600 shadow-sm border border-slate-100'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Smartphone className="w-4 h-4 text-emerald-500" />
                <span>ມືຖື Android</span>
              </button>
              <button
                onClick={() => setActiveGuideTab('ios')}
                className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                  activeGuideTab === 'ios'
                    ? 'bg-white text-red-600 shadow-sm border border-slate-100'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Smartphone className="w-4 h-4 text-sky-500" />
                <span>ມືຖື iPhone / iOS</span>
              </button>
              <button
                onClick={() => setActiveGuideTab('windows')}
                className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                  activeGuideTab === 'windows'
                    ? 'bg-white text-red-600 shadow-sm border border-slate-100'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Laptop className="w-4 h-4 text-blue-600" />
                <span>ຄອມພິວເຕີ Windows</span>
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-6 overflow-y-auto space-y-4 text-slate-700 text-sm">
              {/* Iframe Notice */}
              <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-4 flex items-start space-x-3 text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-xs">ຂໍ້ແນະນຳສຳລັບການທົດສອບພິມ</p>
                  <p className="text-xs leading-relaxed text-amber-800">
                    ເນື່ອງຈາກທ່ານກຳລັງໃຊ້ງານໃນໜ້າຈໍ Preview iFrame, ລະບົບພິມຂອງບຣາວເຊີອາດຈະຖືກຈຳກັດ. ແນະນຳໃຫ້ກົດປຸ່ມ <strong className="text-amber-950">"Open in new tab"</strong> ຢູ່ມຸມຂວາເທິງຂອງໜ້າຈໍກ່ອນ ເພື່ອໃຫ້ສາມາດເລືອກເຄື່ອງພິມ ແລະ ພິມໄດ້ຢ່າງສົມບູນ.
                  </p>
                </div>
              </div>

              {activeGuideTab === 'android' && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 text-xs">ວິທີພິມຜ່ານ Bluetooth Thermal Printer ໃນ Android:</h4>
                  <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 leading-relaxed">
                    <li>ດາວໂຫຼດແອັບພິເຄຊັນຊ່ວຍພິມ ເຊັ່ນ <strong className="text-slate-900 font-semibold">RawBT</strong> ຫຼື <strong className="text-slate-900 font-semibold">ESC/POS Print Service</strong> ຈາກ Play Store.</li>
                    <li>ເປີດແອັບ RawBT ແລ້ວເຂົ້າໄປທີ່ຕັ້ງຄ່າ ເພື່ອເຊື່ອມຕໍ່ກັບເຄື່ອງພິມ Bluetooth ຂອງທ່ານ.</li>
                    <li>ເມື່ອເຊື່ອມຕໍ່ສຳເລັດ, ແອັບດັ່ງກ່າວຈະເພີ່ມ <strong className="text-slate-900 font-semibold">"RawBT Printer"</strong> ເຂົ້າໃນລະບົບພິມຂອງ Android.</li>
                    <li>ກົດປຸ່ມ <strong className="text-red-600">"ດຳເນີນການພິມ"</strong> ດ້ານລຸ່ມ, ຈາກນັ້ນໃນໜ້າຈໍເລືອກເຄື່ອງພິມໃຫ້ເລືອກເປັນ <strong className="text-slate-900 font-semibold">RawBT Printer</strong>.</li>
                    <li>ເລືອກຂະໜາດເຈ້ຍໃຫ້ກົງກັນ (ເຊັ່ນ 100x150mm (A6), 80mm x 100mm ຫຼື 75mm x 100mm) ແລ້ວກົດພິມໄດ້ເລີຍ!</li>
                  </ol>
                </div>
              )}

              {activeGuideTab === 'ios' && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 text-xs">ວິທີພິມຜ່ານ iPhone / iPad (iOS):</h4>
                  <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 leading-relaxed">
                    <li>ຖ້າເຄື່ອງພິມຂອງທ່ານຮອງຮັບ <strong className="text-slate-900 font-semibold">AirPrint (Wi-Fi)</strong>, ມັນຈະສະແດງໃຫ້ເລືອກທັນທີໃນໜ້າຈໍພິມຂອງ iOS.</li>
                    <li>ຖ້າໃຊ້ເຄື່ອງພິມ Bluetooth ທົ່ວໄປ, ໃຫ້ກົດພິມແລ້ວເລືອກ <strong className="text-slate-900 font-semibold">"Save as PDF"</strong> ຫຼື <strong className="text-slate-900 font-semibold">"Share"</strong>.</li>
                    <li>ສົ່ງໄຟລ໌ PDF ໄປຍັງແອັບຂອງເຄື່ອງພິມນັ້ນໆ ເຊັ່ນ <strong className="text-slate-900 font-semibold">Xprinter App, Phomemo, Niimbot, Luckypack, PrintHand, ຫຼື Brother iPrint</strong> ເພື່ອສັ່ງພິມອອກມາ.</li>
                    <li>ຕັ້ງຄ່າຂະໜາດເຈ້ຍໃນແອັບໃຫ້ກົງກັບຂະໜາດສະຕິກເກີຂອງທ່ານ (ເຊັ່ນ <strong className="text-slate-900 font-semibold">100mm x 150mm</strong> ຫຼື <strong className="text-slate-900 font-semibold">80mm x 100mm</strong>).</li>
                  </ol>
                </div>
              )}

              {activeGuideTab === 'windows' && (
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-900 text-xs">ວິທີພິມຜ່ານຄອມພິວເຕີ Windows:</h4>
                  <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 leading-relaxed">
                    <li>ຕິດຕັ້ງໄດເວີເຄື່ອງພິມ (Thermal Printer Driver) ໃນ Windows ໃຫ້ຮຽບຮ້ອຍ.</li>
                    <li>ກົດປຸ່ມ <strong className="text-red-600">"ດຳເນີນການພິມ"</strong> ດ້ານລຸ່ມ ເພື່ອເປີດໜ້າຕ່າງພິມຂອງ Windows.</li>
                    <li>ເລືອກເຄື່ອງພິມ Thermal ຂອງທ່ານໃນຊ່ອງ <strong className="text-slate-900 font-semibold">Destination</strong>.</li>
                    <li>ຕັ້ງຄ່າເຈ້ຍ: ເຂົ້າໄປທີ່ <strong className="text-slate-900 font-semibold">More settings</strong> &gt; ເລືອກ Paper size ໃຫ້ກົງກັນ (ເຊັ່ນ <strong className="text-slate-900 font-semibold">100x150mm (A6)</strong>, <strong className="text-slate-900 font-semibold">80x100mm</strong>, ຫຼື 75x100mm ຕາມເຈ້ຍຂອງທ່ານ).</li>
                    <li><strong className="text-slate-950 font-bold">ຈຸດສຳຄັນ:</strong> ຕັ້ງຄ່າ Margins ເປັນ <strong className="text-slate-900 font-semibold">None (ບໍ່ມີຂອບ)</strong> ແລະ ຕິກເລືອກ <strong className="text-slate-900 font-semibold">Background graphics (ຮູບພາບພື້ນຫຼັງ)</strong> ເພື່ອໃຫ້ແຖບສີ ແລະ ຂໍ້ມູນສະແດງຄົບຖ້ວນ.</li>
                  </ol>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => setShowPrintGuide(false)}
                className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all cursor-pointer text-center"
              >
                ປິດໜ້າຕ່າງ
              </button>
              <button
                onClick={async () => {
                  setShowPrintGuide(false);
                  const printedIds = [...selectedOrderIds];
                  
                  // Open browser print dialog first while the print container is fully rendered in the DOM.
                  setTimeout(async () => {
                    window.print();
                    
                    try {
                      // Update printed status in Firestore/local storage
                      await Promise.all(printedIds.map(orderId => updateOrder(orderId, { isPrinted: true, printedAt: new Date().toISOString() })));
                      
                      // Update local state immediately so printed orders disappear from unprinted view
                      setAllOrders(prev => prev.map(o => printedIds.includes(o.id) ? { ...o, isPrinted: true, printedAt: new Date().toISOString() } : o));
                      setSelectedOrderIds([]);
                      setDirectPrintSuccess(true);
                    } catch (err) {
                      console.error("Error marking orders as printed:", err);
                    }
                  }, 300);
                }}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-red-100 cursor-pointer flex items-center justify-center space-x-1.5"
              >
                <Printer className="w-4 h-4" />
                <span>ດຳເນີນການພິມ (Proceed to Print)</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
