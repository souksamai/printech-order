import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { 
  LayoutDashboard, 
  Package, 
  FilePlus2, 
  ListOrdered, 
  Printer, 
  Calendar, 
  Clock, 
  ArrowRight,
  Sparkles,
  Users
} from 'lucide-react';

interface HomeProps {
  userProfile: UserProfile | null;
  onNavigate: (tab: string) => void;
}

export default function Home({ userProfile, onNavigate }: HomeProps) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formatLaoDate = (date: Date) => {
    return date.toLocaleDateString('la-LA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatLaoTime = (date: Date) => {
    return date.toLocaleTimeString('la-LA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  const menuItems = [
    {
      id: 'overview',
      title: 'ພາບລວມລະບົບ',
      engTitle: 'Overview Dashboard',
      icon: LayoutDashboard,
      color: 'from-orange-500 to-amber-600',
      bgColor: 'bg-orange-50',
      iconColor: 'text-orange-600',
      borderColor: 'hover:border-orange-200'
    },
    {
      id: 'customers',
      title: 'ຂໍ້ມູນລູກຄ້າ',
      engTitle: 'Customer Database',
      icon: Users,
      color: 'from-red-500 to-rose-600',
      bgColor: 'bg-red-50',
      iconColor: 'text-red-600',
      borderColor: 'hover:border-red-200'
    },
    {
      id: 'products',
      title: 'ລາຍການສິນຄ້າ',
      engTitle: 'Manage Products',
      icon: Package,
      color: 'from-blue-500 to-indigo-600',
      bgColor: 'bg-blue-50',
      iconColor: 'text-blue-600',
      borderColor: 'hover:border-blue-200'
    },
    {
      id: 'new-order',
      title: 'ສ້າງອໍເດີໃໝ່',
      engTitle: 'Create New Order',
      icon: FilePlus2,
      color: 'from-emerald-500 to-teal-600',
      bgColor: 'bg-emerald-50',
      iconColor: 'text-emerald-600',
      borderColor: 'hover:border-emerald-200'
    },
    {
      id: 'orders-list',
      title: 'ກວດຍອດ',
      engTitle: 'Check Balance & Orders',
      icon: ListOrdered,
      color: 'from-purple-500 to-violet-600',
      bgColor: 'bg-purple-50',
      iconColor: 'text-purple-600',
      borderColor: 'hover:border-purple-200'
    },
    {
      id: 'print-label',
      title: 'ພິມໃບຕິດກ່ອງ',
      engTitle: 'Print Shipping Labels',
      icon: Printer,
      color: 'from-pink-500 to-rose-600',
      bgColor: 'bg-pink-50',
      iconColor: 'text-pink-600',
      borderColor: 'hover:border-pink-200'
    }
  ];

  const allowedMenuItems = menuItems.filter(item => {
    if (userProfile?.role === 'admin') return true;
    const isStaff = !!userProfile?.createdBy;
    if (!isStaff) return true; // Shop Owner gets all feature cards
    if (userProfile?.permissions && Array.isArray(userProfile.permissions)) {
      return userProfile.permissions.includes(item.id);
    }
    return false;
  });

  return (
    <div className="space-y-8 font-sans py-4">
      {/* Welcome & Time Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-red-800 to-red-600 rounded-3xl p-6 md:p-8 text-white shadow-md border border-red-900/10">
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-32 h-32 bg-white/5 rounded-full blur-xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 -mb-8 w-40 h-40 bg-black/5 rounded-full blur-2xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 rounded-full text-[10px] md:text-xs font-bold uppercase tracking-wider backdrop-blur-xs border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" /> ລະບົບພ້ອມໃຊ້ງານ • Live Mode
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight leading-tight">
              ສະບາຍດີ, {userProfile?.displayName || 'ທ່ານຜູ້ໃຊ້ງານ'} 👋
            </h1>
            <p className="text-xs md:text-sm text-red-100 font-medium max-w-xl leading-relaxed">
              ຍິນດີຕ້ອນຮັບເຂົ້າສູ່ລະບົບ <span className="font-bold underline decoration-amber-400">Printech-ປຣິນເທັກ</span>. ລະບົບຈັດການອໍເດີ ແລະ ພິມໃບບິນຕິດກ່ອງພັດສະດຸຄົບວົງຈອນ.
            </p>
          </div>

          {/* Clock Widget */}
          <div className="flex items-center gap-4 bg-white/10 px-5 py-3 rounded-2xl backdrop-blur-xs border border-white/10 shrink-0 self-start md:self-auto">
            <div className="p-2.5 bg-white/10 rounded-xl text-amber-300">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div className="space-y-0.5">
              <div className="font-mono text-xl font-black tracking-widest leading-none text-white">{formatLaoTime(time)}</div>
              <div className="text-[10px] font-semibold text-red-100 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-red-200" /> {formatLaoDate(time)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Displayed in the center */}
      <div className="space-y-6">
        <div className="text-center md:text-left space-y-1">
          <h2 className="text-lg md:text-xl font-extrabold text-gray-950 tracking-tight flex items-center justify-center md:justify-start gap-2">
            🚀 ບໍລິການຫຼັກ ແລະ ເຄື່ອງມືຈັດການອໍເດີ
          </h2>
          <p className="text-xs md:text-sm text-slate-500 font-medium">
            ເລືອກບໍລິການທີ່ທ່ານຕ້ອງການຈັດການໄດ້ທັນທີ
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {allowedMenuItems.map((item) => {
            const Icon = item.icon;
            return (
                <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`group text-left bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-lg ${item.borderColor} transition-all duration-300 cursor-pointer flex flex-col justify-between min-h-[161px] h-auto hover:-translate-y-1 relative overflow-hidden`}
              >
                {/* Background decorative blob */}
                <div className="absolute top-0 right-0 -mt-4 -mr-4 w-20 h-20 bg-slate-50 rounded-full group-hover:scale-125 transition-transform duration-300 ease-out pointer-events-none"></div>

                <div className="flex items-center gap-4 relative z-10">
                  <div className={`p-3 rounded-xl ${item.bgColor} ${item.iconColor} shadow-xs group-hover:scale-110 transition-transform duration-300 shrink-0`}>
                    <Icon className="w-7 h-7" />
                  </div>
                  
                  <div>
                    <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-1.5 group-hover:text-red-700 transition-colors">
                      {item.title}
                    </h3>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-4 relative z-10">
                  <span className="text-[11.5px] md:text-sm font-bold uppercase tracking-wider text-slate-500 group-hover:text-red-600 transition-colors">
                    {item.engTitle}
                  </span>
                  <div className="p-2 bg-slate-50 text-slate-500 group-hover:bg-red-50 group-hover:text-red-600 rounded-lg transition-colors">
                    <ArrowRight className="w-5 h-5 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
