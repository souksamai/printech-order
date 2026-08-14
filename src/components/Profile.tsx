import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { 
  Mail, 
  Shield, 
  CheckCircle, 
  Calendar, 
  LogOut, 
  User, 
  Clock, 
  Database, 
  Info,
  Phone,
  MessageSquare
} from 'lucide-react';

interface ProfileProps {
  user: any;
  userProfile: UserProfile | null;
  onLogout: () => void;
}

export default function Profile({ user, userProfile, onLogout }: ProfileProps) {
  const isExpired = userProfile?.role !== 'admin' && userProfile?.expiresAt && new Date() > new Date(userProfile.expiresAt);
  const [timeLeft, setTimeLeft] = useState<string>('');

  useEffect(() => {
    if (userProfile?.role === 'admin') {
      setTimeLeft('ບໍ່ມີກຳນົດອາຍຸ (ຖາວອນ)');
      return;
    }
    if (!userProfile?.expiresAt) {
      setTimeLeft('ບໍ່ມີກຳນົດອາຍຸ (ຖາວອນ)');
      return;
    }

    const updateTimer = () => {
      const expires = new Date(userProfile.expiresAt!).getTime();
      const now = Date.now();
      const diff = expires - now;

      if (diff <= 0) {
        setTimeLeft('ໝົດອາຍຸແລ້ວ (Expired)');
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      if (days > 0) {
        setTimeLeft(`ເຫຼືອເວລາອີກ ${days} ມື້ ${hours} ຊົ່ວໂມງ ${minutes} ນາທີ`);
      } else if (hours > 0) {
        setTimeLeft(`ເຫຼືອເວລາອີກ ${hours} ຊົ່ວໂມງ ${minutes} ນາທີ ${seconds} ວິນາທີ`);
      } else {
        setTimeLeft(`ເຫຼືອເວລາອີກ ${minutes} ນາທີ ${seconds} ວິນາທີ`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [userProfile]);

  const getRoleName = () => {
    if (userProfile?.role === 'admin') return 'ຜູ້ດູແລລະບົບ (System Admin)';
    if (userProfile?.createdBy) return 'ພະນັກງານປະຈຳຮ້ານ (Shop Staff)';
    return 'ເຈົ້າຂອງຮ້ານ (Shop Owner)';
  };

  const getStatusName = (status?: string) => {
    if (status === 'suspended') return 'ຖືກລະງັບຊົ່ວຄາວ';
    return 'ເປີດໃຊ້ງານປົກກະຕິ';
  };

  const getFormattedDate = (dateString?: string | null) => {
    if (!dateString) return 'ບໍ່ມີຂໍ້ມູນ';
    return new Date(dateString).toLocaleDateString('la-LA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* Page Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
          👤 ໂປຣໄຟລ໌ຜູ້ໃຊ້ງານ (User Profile)
        </h2>
        <p className="text-xs text-slate-500">
          ຂໍ້ມູນບັນຊີ ແລະ ສະຖານະການໃຊ້ງານຂອງທ່ານໃນລະບົບ
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {/* Red Hero Banner with avatar */}
            <div className="bg-red-700 px-6 py-8 text-white relative">
              <div className="absolute top-4 right-4 bg-red-800/40 text-red-100 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border border-white/10">
                {userProfile?.role === 'admin' ? 'Admin' : userProfile?.createdBy ? 'Staff / ພະນັກງານ' : 'Owner / ເຈົ້າຂອງຮ້ານ'}
              </div>
              <div className="flex items-center space-x-4">
                <div className="w-20 h-20 rounded-2xl bg-white text-red-700 flex items-center justify-center font-black text-3xl shadow-md border-2 border-white/20 overflow-hidden shrink-0">
                  {userProfile?.photoURL ? (
                    <img 
                      src={userProfile.photoURL} 
                      alt="Avatar" 
                      className="w-full h-full object-cover" 
                      referrerPolicy="no-referrer" 
                    />
                  ) : (
                    <span>{userProfile?.displayName ? userProfile.displayName.substring(0, 2).toUpperCase() : 'US'}</span>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-extrabold truncate">{userProfile?.displayName || 'Somsak B.'}</h3>
                  <p className="text-xs text-red-100/90 truncate flex items-center mt-1">
                    <Mail className="w-4 h-4 mr-1.5 shrink-0" /> {userProfile?.email || user.email}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">ລາຍລະອຽດບັນຊີຜູ້ໃຊ້</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Role */}
                <div className="flex items-center space-x-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <Shield className="w-5 h-5 text-red-600 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">ຕຳແໜ່ງ (Role)</p>
                    <p className="text-xs font-bold text-slate-800">{getRoleName()}</p>
                  </div>
                </div>

                {/* Status */}
                <div className="flex items-center space-x-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">ສະຖານະບັນຊີ</p>
                    <p className="text-xs font-bold text-emerald-600">{getStatusName(userProfile?.status)}</p>
                  </div>
                </div>

                {/* Registration Date */}
                <div className="flex items-center space-x-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <Calendar className="w-5 h-5 text-blue-600 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">ວັນທີລົງທະບຽນ (Registration Date)</p>
                    <p className="text-xs font-bold text-slate-800">
                      {getFormattedDate(userProfile?.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Expiration Date */}
                <div className="flex items-center space-x-3 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <Clock className="w-5 h-5 text-amber-500 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-[10px] text-slate-400 font-bold uppercase">ວັນໝົດອາຍຸ (Expiration Date)</p>
                    <p className="text-xs font-bold text-slate-800">
                      {userProfile?.expiresAt 
                        ? getFormattedDate(userProfile.expiresAt)
                        : 'ບໍ່ມີກຳນົດອາຍຸ (ຖາວອນ)'}
                    </p>
                  </div>
                </div>

                {/* Live Countdown Timer */}
                <div className="flex items-center space-x-3 p-4 bg-red-50/50 rounded-xl border border-red-100 md:col-span-2">
                  <Clock className="w-5 h-5 text-red-600 shrink-0 animate-pulse" />
                  <div className="space-y-0.5 w-full flex justify-between items-center pr-2">
                    <div>
                      <p className="text-[10px] text-red-500 font-bold uppercase">ເວລານັບຖອຍຫຼັງ (Remaining Countdown)</p>
                      <p className="text-sm font-black text-red-700 tracking-tight">
                        {timeLeft}
                      </p>
                    </div>
                    {userProfile?.expiresAt && (
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold shadow-xs ${isExpired ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'}`}>
                        {isExpired ? 'ໝົດອາຍຸແລ້ວ' : 'ກຳລັງໃຊ້ງານ'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Staff Permissions Badge Section */}
                {userProfile?.createdBy && (
                  <div className="p-4 bg-indigo-50/70 rounded-xl border border-indigo-100 md:col-span-2 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-indigo-600" />
                        <span className="text-xs font-bold text-indigo-950">ສິດການເຂົ້າເຖິງທີ່ໄດ້ຮັບ (Staff Permissions)</span>
                      </div>
                      <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full border border-indigo-200">
                        {userProfile.permissions ? userProfile.permissions.length : 0} ຟັງຊັນ
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {userProfile.permissions && userProfile.permissions.length > 0 ? (
                        userProfile.permissions.map(perm => (
                          <span key={perm} className="px-2.5 py-1 bg-white text-indigo-900 text-[11px] font-bold rounded-lg border border-indigo-200 shadow-2xs">
                            {perm === 'overview' && '📊 ພາບລວມລະບົບ'}
                            {perm === 'customers' && '👥 ຂໍ້ມູນລູກຄ້າ'}
                            {perm === 'products' && '📦 ລາຍການສິນຄ້າ'}
                            {perm === 'new-order' && '➕ ສ້າງອໍເດີໃໝ່'}
                            {perm === 'orders-list' && '📋 ກວດຍອດ'}
                            {perm === 'print-label' && '🖨️ ພິມໃບຕິດກ່ອງ'}
                            {perm === 'settings' && '⚙️ ການຕັ້ງຄ່າ'}
                            {perm === 'user-management' && '🔑 ຈັດການພະນັກງານ'}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-red-600 font-medium">ບໍ່ມີສິດເຂົ້າເຖິງຟັງຊັນໃດໆ (ກະລຸນາຕິດຕໍ່ເຈົ້າຂອງຮ້ານ)</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Section: System Info & Log out */}
        <div className="space-y-6">
          {/* App Info Metadata */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">ຂໍ້ມູນການເຊື່ອມຕໍ່ (Connection Info)</h4>
            
            <div className="space-y-3.5 text-xs text-slate-600 font-medium">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="flex items-center gap-1.5"><Database className="w-4 h-4 text-slate-400" /> ຖານຂໍ້ມູນ:</span>
                <span className="font-mono text-[10px] bg-slate-100 px-2 py-0.5 rounded text-slate-700">Firestore (Live)</span>
              </div>
              
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="flex items-center gap-1.5"><Info className="w-4 h-4 text-slate-400" /> ເວີຊັນແອັບ (Version):</span>
                <span className="font-mono text-[11px] font-bold text-red-600">v2.1.0-Production</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-400" /> ເວລາເຊີເວີ:</span>
                <span className="font-mono text-[10px] text-slate-500">Asia/Bangkok</span>
              </div>
            </div>
          </div>

          {/* Logout Action Button */}
          <button
            onClick={onLogout}
            className="w-full flex justify-center items-center gap-2 py-3.5 px-4 bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-300 text-red-700 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            ອອກຈາກລະບົບ (Logout Account)
          </button>
        </div>
      </div>
    </div>
  );
}
