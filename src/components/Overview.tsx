import React, { useEffect, useState } from 'react';
import { Product, Order } from '../types';
import { getProducts, getOrders } from '../firebase';
import { 
  TrendingUp, 
  ShoppingBag, 
  Clock, 
  CheckCircle2, 
  DollarSign, 
  Package, 
  ArrowRight,
  AlertCircle,
  Coins,
  BarChart3,
  Percent,
  Wallet
} from 'lucide-react';

interface OverviewProps {
  userId: string;
  onNavigate: (tab: string) => void;
  onSelectOrderForLabel: (order: Order) => void;
}

export default function Overview({ userId, onNavigate, onSelectOrderForLabel }: OverviewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [loadedProducts, loadedOrders] = await Promise.all([
          getProducts(userId),
          getOrders(userId)
        ]);
        setProducts(loadedProducts);
        setOrders(loadedOrders);
      } catch (e) {
        console.error("Error loading overview data", e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [userId]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('lo-LA', { style: 'currency', currency: 'LAK', maximumFractionDigits: 0 }).format(price);
  };

  // Product cost map for quick lookup
  const productCostMap: { [id: string]: number } = {};
  products.forEach(p => {
    if (p.id) {
      productCostMap[p.id] = p.costPrice || 0;
    }
  });

  // Metrics calculations
  const nonCancelledOrders = orders.filter(o => o.status !== 'cancelled');
  
  const totalSales = nonCancelledOrders
    .reduce((sum, o) => sum + o.totalAmount, 0);

  // Calculate Cost of Goods Sold and Profit from Orders
  let totalCostOfSales = 0;
  nonCancelledOrders.forEach(order => {
    order.items.forEach(item => {
      const unitCost = productCostMap[item.productId] || 0;
      totalCostOfSales += unitCost * item.quantity;
    });
  });

  const totalProfit = totalSales - totalCostOfSales;
  const profitMarginPercent = totalSales > 0 ? ((totalProfit / totalSales) * 100).toFixed(1) : '0';

  const pendingOrdersCount = orders.filter(o => o.status === 'pending').length;
  const shippingOrdersCount = orders.filter(o => o.status === 'shipping').length;
  const completedOrdersCount = orders.filter(o => o.status === 'completed').length;
  const cancelledOrdersCount = orders.filter(o => o.status === 'cancelled').length;

  // Top products calculations including profit
  const productSalesMap: { [key: string]: { name: string; count: number; revenue: number; profit: number } } = {};
  nonCancelledOrders.forEach(order => {
    order.items.forEach(item => {
      const unitCost = productCostMap[item.productId] || 0;
      const itemProfit = (item.price - unitCost) * item.quantity;

      if (!productSalesMap[item.productId]) {
        productSalesMap[item.productId] = {
          name: item.productName,
          count: 0,
          revenue: 0,
          profit: 0
        };
      }
      productSalesMap[item.productId].count += item.quantity;
      productSalesMap[item.productId].revenue += item.price * item.quantity;
      productSalesMap[item.productId].profit += itemProfit;
    });
  });

  const topProducts = Object.values(productSalesMap)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const recentOrders = orders.slice(0, 5);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans pb-12">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-red-600 to-red-700 rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <h1 className="text-2xl sm:text-3xl font-bold">ສະບາຍດີ! ຍິນດີຕ້ອນຮັບເຂົ້າສູ່ລະບົບ</h1>
        <p className="mt-2 text-red-100 max-w-xl text-sm sm:text-base">
          ນີ້ແມ່ນພາບລວມການດຳເນີນງານຂອງຮ້ານທ່ານໃນປັດຈຸບັນ. ທ່ານສາມາດຕິດຕາມຍອດຂາຍ, ກຳໄລຈາກອໍເດີ, ສ້າງສິນຄ້າ ແລະ ພິມໃບຕິດກ່ອງພັດສະດຸໄດ້ຢ່າງສະດວກ.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button 
            onClick={() => onNavigate('new-order')}
            className="px-4 py-2 bg-white text-red-600 font-medium rounded-lg text-sm hover:bg-red-50 transition-colors cursor-pointer shadow-sm"
          >
            + ສ້າງອໍເດີໃໝ່
          </button>
          <button 
            onClick={() => onNavigate('products')}
            className="px-4 py-2 bg-red-800 text-white font-medium rounded-lg text-sm hover:bg-red-900 transition-colors cursor-pointer border border-red-500"
          >
            + ເພີ່ມສິນຄ້າ
          </button>
        </div>
      </div>

      {/* Primary Financial Overview Highlight Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-900 text-white p-6 rounded-2xl shadow-lg border border-slate-800">
        {/* Sales Revenue */}
        <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-slate-800 pb-4 md:pb-0 md:pr-4">
          <div className="flex items-center space-x-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <Coins className="w-4 h-4 text-blue-400" />
            <span>ຍອດຂາຍລວມ (Revenue)</span>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-white">{formatPrice(totalSales)}</div>
          <p className="text-[11px] text-slate-400">ຄິດຈາກອໍເດີທີ່ບໍ່ໄດ້ຍົກເລີກ ({nonCancelledOrders.length} ອໍເດີ)</p>
        </div>

        {/* Cost of Sales */}
        <div className="space-y-1.5 border-b md:border-b-0 md:border-r border-slate-800 pb-4 md:pb-0 md:pr-4">
          <div className="flex items-center space-x-2 text-slate-400 text-xs font-semibold uppercase tracking-wider">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>ຕົ້ນທຶນສິນຄ້າລວມ (Cost)</span>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-amber-300">{formatPrice(totalCostOfSales)}</div>
          <p className="text-[11px] text-slate-400">ຄິດຈາກລາຄາຕົ້ນທຶນສິນຄ້າທີ່ຂາຍໄດ້</p>
        </div>

        {/* Net Profit & Margin */}
        <div className="space-y-1.5 pt-2 md:pt-0">
          <div className="flex items-center justify-between">
            <span className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <TrendingUp className="w-4 h-4" />
              <span>ກຳໄລສຸທິ (Net Profit)</span>
            </span>
            <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-extrabold rounded-full border border-emerald-500/30">
              Margin {profitMarginPercent}%
            </span>
          </div>
          <div className="text-2xl lg:text-3xl font-black text-emerald-400">
            +{formatPrice(totalProfit)}
          </div>
          <p className="text-[11px] text-emerald-400/80 font-medium">ກຳໄລຈິງທີ່ໄດ້ຮັບຈາກຍອດຂາຍ</p>
        </div>
      </div>

      {/* Order Status Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 border-l-4 border-l-red-600 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">ອໍເດີທັງໝົດ</p>
            <p className="text-xl font-black text-gray-950 mt-1">{orders.length} ອໍເດີ</p>
          </div>
          <div className="p-3 bg-red-50 text-red-600 rounded-xl">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        {/* Pending Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 border-l-4 border-l-amber-400 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">ລໍຖ້າດຳເນີນການ</p>
            <p className="text-xl font-black text-amber-600 mt-1">{pendingOrdersCount} ອໍເດີ</p>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Shipping Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 border-l-4 border-l-blue-500 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">ກຳລັງຈັດສົ່ງ</p>
            <p className="text-xl font-black text-blue-600 mt-1">{shippingOrdersCount} ອໍເດີ</p>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Package className="w-5 h-5" />
          </div>
        </div>

        {/* Completed Orders */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 border-l-4 border-l-emerald-500 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">ຈັດສົ່ງສຳເລັດ</p>
            <p className="text-xl font-black text-emerald-600 mt-1">{completedOrdersCount} ອໍເດີ</p>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Visual Analytics & Top Selling */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Status Distribution */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm lg:col-span-1">
          <h3 className="text-md font-bold text-gray-900">ສະຖານະອໍເດີ</h3>
          <p className="text-xs text-gray-500 mt-0.5">ການແບ່ງສັດສ່ວນຂອງອໍເດີທັງໝົດ</p>

          <div className="mt-6 flex flex-col justify-center items-center">
            {orders.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-sm">ບໍ່ມີຂໍ້ມູນອໍເດີ</div>
            ) : (
              <>
                <div className="w-full space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                      <span>ລໍຖ້າດຳເນີນການ ({pendingOrdersCount})</span>
                      <span>{Math.round((pendingOrdersCount / orders.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-amber-500 h-full rounded-full" style={{ width: `${(pendingOrdersCount / orders.length) * 100}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                      <span>ກຳລັງຈັດສົ່ງ ({shippingOrdersCount})</span>
                      <span>{Math.round((shippingOrdersCount / orders.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-blue-500 h-full rounded-full" style={{ width: `${(shippingOrdersCount / orders.length) * 100}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                      <span>ຈັດສົ່ງສຳເລັດ ({completedOrdersCount})</span>
                      <span>{Math.round((completedOrdersCount / orders.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${(completedOrdersCount / orders.length) * 100}%` }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-gray-700 mb-1">
                      <span>ຍົກເລີກ ({cancelledOrdersCount})</span>
                      <span>{Math.round((cancelledOrdersCount / orders.length) * 100)}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-red-500 h-full rounded-full" style={{ width: `${(cancelledOrdersCount / orders.length) * 100}%` }}></div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Top Selling Products & Profit Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-md font-bold text-gray-900">ສິນຄ້າຂາຍດີ & ກຳໄລ</h3>
              <p className="text-xs text-gray-500 mt-0.5">ສິນຄ້າທີ່ສ້າງຍອດຂາຍ ແລະ ກຳໄລສູງສຸດ</p>
            </div>
            <button 
              onClick={() => onNavigate('products')}
              className="text-xs font-semibold text-red-600 flex items-center hover:text-red-700 cursor-pointer"
            >
              ເບິ່ງສິນຄ້າທັງໝົດ <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </button>
          </div>

          <div className="mt-4 space-y-4">
            {topProducts.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-sm">ຍັງບໍ່ມີຂໍ້ມູນການຂາຍສິນຄ້າ</div>
            ) : (
              topProducts.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50/80 transition-colors">
                  <div className="flex items-center space-x-3 w-5/12">
                    <div className="flex-shrink-0 w-8 h-8 bg-red-50 rounded-lg flex items-center justify-center text-red-600 font-bold text-xs">
                      #{idx + 1}
                    </div>
                    <div className="truncate">
                      <p className="text-xs font-bold text-gray-900 truncate">{p.name}</p>
                      <p className="text-[10px] text-gray-500">ຂາຍແລ້ວ: {p.count} ຊິ້ນ</p>
                    </div>
                  </div>

                  <div className="w-3/12 px-2 text-right">
                    <p className="text-[10px] text-slate-400">ຍອດຂາຍ</p>
                    <p className="text-xs font-semibold text-gray-900">{formatPrice(p.revenue)}</p>
                  </div>

                  <div className="w-4/12 text-right bg-emerald-50/60 p-2 rounded-lg border border-emerald-100/60">
                    <p className="text-[10px] text-emerald-700 font-medium">ກຳໄລທີ່ໄດ້</p>
                    <p className="text-xs font-bold text-emerald-600">+{formatPrice(p.profit)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders List */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-md font-bold text-gray-900">ອໍເດີຫຼ້າສຸດ</h3>
            <p className="text-xs text-gray-500 mt-0.5">ຕິດຕາມສະຖານະອໍເດີທີ່ເຂົ້າມາຫຼ້າສຸດ 5 ລາຍການ</p>
          </div>
          <button 
            onClick={() => onNavigate('orders-list')}
            className="text-xs font-semibold text-red-600 flex items-center hover:text-red-700 cursor-pointer"
          >
            ເບິ່ງທັງໝົດ <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100">
            <thead>
              <tr className="bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 rounded-l-lg">ລະຫັດອໍເດີ</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">ລູກຄ້າ</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">ວັນທີສັ່ງຊື້</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">ຍອດລວມ</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500">ສະຖານະ</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 rounded-r-lg">ການຈັດການ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 bg-white">
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-400">
                    ຍັງບໍ່ມີອໍເດີໃນລະບົບ
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-xs font-bold text-gray-900 font-mono">
                      {order.id}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-gray-900">{order.customerName}</p>
                      <p className="text-[10px] text-gray-500">{order.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(order.createdAt).toLocaleString('lo-LA', { dateStyle: 'medium', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-gray-900">
                      {formatPrice(order.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${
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
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => {
                          onSelectOrderForLabel(order);
                          onNavigate('print-label');
                        }}
                        className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[11px] font-medium transition-colors cursor-pointer"
                      >
                        ພິມໃບຕິດກ່ອງ
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
