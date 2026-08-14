import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import UserManagement from './UserManagement';
import MysqlMigration from './MysqlMigration';
import { 
  User, 
  Mail, 
  Shield, 
  Calendar, 
  Sun, 
  Moon, 
  LogOut, 
  HelpCircle, 
  CheckCircle,
  Clock,
  Printer,
  FileText,
  Type,
  Save,
  Sparkles,
  Phone,
  MessageSquare,
  Users,
  Key,
  Sliders,
  Database
} from 'lucide-react';

interface SettingsProps {
  user?: any;
  userProfile?: UserProfile | null;
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
  onLogout: () => void;
  senderName: string;
  setSenderName: (val: string) => void;
  senderPhone: string;
  setSenderPhone: (val: string) => void;
  senderAddress: string;
  setSenderAddress: (val: string) => void;
  paperSize: '75x100' | '76x130' | '80x100' | '100x150' | '100x100';
  setPaperSize: (size: '75x100' | '76x130' | '80x100' | '100x150' | '100x100') => void;
  labelScale: number;
  setLabelScale: (scale: number) => void;
  onSaveSenderInfo?: (name: string, phone: string, address: string) => Promise<void>;
}

export default function Settings({ 
  user,
  userProfile,
  darkMode, 
  setDarkMode, 
  onLogout,
  senderName,
  setSenderName,
  senderPhone,
  setSenderPhone,
  senderAddress,
  setSenderAddress,
  paperSize,
  setPaperSize,
  labelScale,
  setLabelScale,
  onSaveSenderInfo
}: SettingsProps) {
  const [activeSubTab, setActiveSubTab] = useState<'general' | 'users' | 'mysql'>('general');
  const [localName, setLocalName] = useState(senderName);
  const [localPhone, setLocalPhone] = useState(senderPhone);
  const [localAddress, setLocalAddress] = useState(senderAddress);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isAdmin = userProfile?.role === 'admin' || userProfile?.permissions?.includes('user-management');

  // Keep local fields in sync with props
  useEffect(() => {
    setLocalName(senderName);
  }, [senderName]);

  useEffect(() => {
    setLocalPhone(senderPhone);
  }, [senderPhone]);

  useEffect(() => {
    setLocalAddress(senderAddress);
  }, [senderAddress]);

  const handleSaveSender = async () => {
    if (!localName.trim() || !localPhone.trim() || !localAddress.trim()) {
      return;
    }
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      if (onSaveSenderInfo) {
        await onSaveSenderInfo(localName.trim(), localPhone.trim(), localAddress.trim());
      } else {
        setSenderName(localName.trim());
        setSenderPhone(localPhone.trim());
        setSenderAddress(localAddress.trim());
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Error saving sender info:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 font-sans pb-12">
      {/* Page Header */}
      <div className="space-y-1">
        <h2 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
          ⚙️ ການຕັ້ງຄ່າລະບົບ (Settings)
        </h2>
        <p className="text-xs text-slate-500">
          ຈັດການຂໍ້ມູນຜູ້ສົ່ງ, ຂະໜາດເຈ້ຍພິມ, ການສະແດງຜົນ ແລະ ກຳນົດສິດຜູ້ໃຊ້ງານ
        </p>
      </div>

      {/* Sub-Tabs Navigation for General Settings & Staff/User Management */}
      <div className="flex border-b border-slate-200 gap-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('general')}
          className={`py-2.5 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'general'
              ? 'border-red-600 text-red-600 bg-red-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>1. ການຕັ້ງຄ່າທົ່ວໄປ & ຜູ້ສົ່ງ</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('users')}
          className={`py-2.5 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'users'
              ? 'border-red-600 text-red-600 bg-red-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <Users className="w-4 h-4 text-indigo-600" />
          <span>
            {userProfile?.role === 'admin' 
              ? '2. ຈັດການຜູ້ໃຊ້ງານ & ກຳນົດສິດ (Permissions)' 
              : '2. ຈັດການພະນັກງານ & ເພີ່ມຜູ້ໃຊ້ງານ (Staff Management)'}
          </span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-bold ${
            userProfile?.role === 'admin' 
              ? 'bg-indigo-100 text-indigo-800' 
              : 'bg-emerald-100 text-emerald-800'
          }`}>
            {userProfile?.role === 'admin' ? 'Admin' : 'Staff'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('mysql')}
          className={`py-2.5 px-4 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            activeSubTab === 'mysql'
              ? 'border-blue-600 text-blue-600 bg-blue-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <Database className="w-4 h-4 text-blue-600" />
          <span>3. ຖານຂໍ້ມູນ MySQL (MySQL Migration)</span>
          <span className="px-2 py-0.5 text-[10px] bg-blue-100 text-blue-800 rounded-full font-bold">
            SQL
          </span>
        </button>
      </div>

      {/* Render Sub Tabs */}
      {activeSubTab === 'mysql' ? (
        <MysqlMigration userProfile={userProfile} />
      ) : activeSubTab === 'users' ? (
        <UserManagement 
          currentUserId={user?.uid || userProfile?.uid || ''} 
          userProfile={userProfile}
          onLogout={onLogout} 
        />
      ) : (
        /* General Settings Content */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left / Main Section: Print & Preferences */}
          <div className="lg:col-span-2 space-y-6">
            {/* Print Label & Sender Configuration Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-5">
              <div className="flex items-center space-x-2.5 pb-2 border-b border-slate-100">
                <div className="p-2 bg-red-50 text-red-700 rounded-xl">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">ການຕັ້ງຄ່າການພິມສະຕິກເກີ & ຜູ້ສົ່ງ</h4>
                  <p className="text-[10px] text-slate-400">ຂໍ້ມູນຜູ້ສົ່ງ ແລະ ຂະໜາດເຈ້ຍທີ່ຈະໄປສະແດງໃນໃບບິນ</p>
                </div>
              </div>

              {/* Sender Information Fields */}
              <div className="space-y-4">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">1. <b>ຂໍ້ມູນຜູ້ສົ່ງ (Sender Profile)</b></h5>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Sender Name */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-gray-700">ຊື່ຜູ້ສົ່ງ (ຮ້ານຂອງທ່ານ)</label>
                    <input
                      type="text"
                      value={localName}
                      onChange={(e) => setLocalName(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 focus:outline-none transition-all dark:bg-white dark:text-slate-900"
                      placeholder="ຊື່ຮ້ານ..."
                    />
                  </div>

                  {/* Sender Phone */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-gray-700">ເບີໂທຜູ້ສົ່ງ</label>
                    <input
                      type="text"
                      value={localPhone}
                      onChange={(e) => setLocalPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 focus:outline-none transition-all font-mono dark:bg-white dark:text-slate-900"
                      placeholder="ເບີໂທ..."
                    />
                  </div>

                  {/* Sender Address */}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700">ທີ່ຢູ່ຜູ້ສົ່ງ</label>
                    <textarea
                      rows={2}
                      value={localAddress}
                      onChange={(e) => setLocalAddress(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-red-500/20 focus:border-red-500 focus:outline-none transition-all resize-none dark:bg-white dark:text-slate-900"
                      placeholder="ທີ່ຢູ່..."
                    />
                  </div>

                  {/* Save Button for Sender Profile */}
                  <div className="md:col-span-2 flex items-center justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleSaveSender}
                      disabled={isSaving || !localName.trim() || !localPhone.trim() || !localAddress.trim()}
                      className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all duration-150 ${
                        saveSuccess
                          ? 'bg-green-600 hover:bg-green-700 text-white border border-green-700'
                          : 'bg-red-600 hover:bg-red-700 text-white border border-red-700 disabled:opacity-50 disabled:cursor-not-allowed'
                      }`}
                    >
                      {isSaving ? (
                        <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                      ) : saveSuccess ? (
                        <CheckCircle className="w-4 h-4 animate-bounce" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      {isSaving ? 'ກຳລັງບັນທຶກ...' : saveSuccess ? 'ບັນທຶກຂໍ້ມູນສຳເລັດແລ້ວ!' : 'ບັນທຶກຂໍ້ມູນຜູ້ສົ່ງ (Save Sender)'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Print Customizations */}
              <div className="space-y-4 pt-2 border-t border-slate-100">
                <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">2. ຂະໜາດເຈ້ຍ & ຕົວໜັງສື (Paper & Font Settings)</h5>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Paper Size Selector */}
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="block text-xs font-semibold text-gray-700 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-slate-400" /> ຂະໜາດເຈ້ຍພິມ (Paper Size)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {[
                        { value: '75x100', label: '75mm x 100mm' },
                        { value: '76x130', label: '76mm x 130mm' },
                        { value: '80x100', label: '80mm x 100mm' },
                        { value: '100x100', label: '100mm x 100mm' },
                        { value: '100x150', label: '100mm x 150mm (A6)' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPaperSize(opt.value as any)}
                          className={`py-2.5 px-2 text-[11px] font-bold rounded-lg border transition-all cursor-pointer text-center ${
                            paperSize === opt.value
                              ? 'bg-red-50 border-red-500 text-red-700 shadow-2xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Size Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-gray-700 flex items-center gap-1">
                      <Type className="w-3.5 h-3.5 text-slate-400" /> ຂະໜາດຕົວໜັງສື (Font Scale)
                    </label>
                    <div className="flex gap-1.5">
                      {[
                        { label: '90%', value: 90 },
                        { label: '100%', value: 100 },
                        { label: '115%', value: 115 },
                        { label: '130%', value: 130 }
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setLabelScale(opt.value)}
                          className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer text-center ${
                            labelScale === opt.value
                              ? 'bg-red-50 border-red-500 text-red-700 shadow-2xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* System Preferences & Interface Theme */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">ການຕັ້ງຄ່າການສະແດງຜົນ</h4>

              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-100">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg">
                    {darkMode ? <Moon className="w-5 h-5 text-indigo-600" /> : <Sun className="w-5 h-5 text-amber-500" />}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800">ໂໝດກາງຄືນ (Dark Mode)</p>
                    <p className="text-[10px] text-slate-400">ປັບປ່ຽນສີພື້ນຫຼັງເພື່ອຖະໜອມສາຍຕາໃນເວລາກາງຄືນ</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    darkMode ? 'bg-indigo-600' : 'bg-slate-200'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${
                      darkMode ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Right Section: Support & Admin Contact */}
          <div className="space-y-6">
            {/* Quick User Management Card inside Settings for Admin */}
            {isAdmin && (
              <div className="bg-gradient-to-br from-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Users className="w-5 h-5 text-indigo-300" />
                    <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-200">ຈັດການຜູ້ໃຊ້ງານ & ກຳນົດສິດ</h4>
                  </div>
                  <span className="px-2 py-0.5 bg-indigo-500/30 text-indigo-200 text-[9px] font-bold rounded-md border border-indigo-400/30">Admin</span>
                </div>
                <p className="text-xs text-indigo-100/80 leading-relaxed font-medium">
                  ທ່ານສາມາດເພີ່ມ User ໃໝ່ ແລະ ກຳນົດສິດການເຂົ້າເຖິງແຕ່ລະເມນູໄດ້ໂດຍກົງ
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSubTab('users')}
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Key className="w-4 h-4" />
                  <span>ເປີດໜ້າຈັດການຜູ້ໃຊ້ & ກຳນົດສິດ</span>
                </button>
              </div>
            )}

            {/* Contact Admin Card */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">📞 ຕິດຕໍ່ຜູ້ດູແລລະບົບ (Contact Admin)</h4>
              
              <div className="space-y-3">
                {/* Phone call link */}
                <a 
                  href="tel:+8562099874789"
                  className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 rounded-xl transition-all group cursor-pointer"
                >
                  <div className="p-2 bg-red-50 text-red-600 rounded-lg group-hover:bg-red-100/80 transition-colors">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 text-left">
                    <span className="text-[10px] text-slate-400 block font-semibold">ເບີໂທຕິດຕໍ່ (Call Admin)</span>
                    <span className="font-mono text-xs font-bold text-slate-700">+856 20 9987 4789</span>
                  </div>
                </a>

                {/* WhatsApp chat link */}
                <a 
                  href="https://wa.me/8562052008574"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100/80 border border-slate-100 rounded-xl transition-all group cursor-pointer"
                >
                  <div className="p-2 bg-emerald-500 text-white rounded-lg group-hover:bg-emerald-600 transition-colors">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5 text-left">
                    <span className="text-[10px] text-slate-400 block font-semibold">WhatsApp Chat</span>
                    <span className="font-mono text-xs font-bold text-slate-700">+856 20 5200 8574</span>
                  </div>
                </a>
              </div>
            </div>

            {/* Help & Support Quick Guide */}
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5"><HelpCircle className="w-4 h-4 text-slate-400" /> ຄຳແນະນຳການພິມໃບບິນ</h4>
              <div className="space-y-2.5 text-[11px] text-slate-500 leading-relaxed font-medium">
                <p>📍 <strong>ຂັ້ນຕອນການພິມ:</strong> ເຂົ້າໄປທີ່ "ພິມໃບບິນຕິດກ່ອງ" ຈາກນັ້ນເລືອກອໍເດີທີ່ຕ້ອງການພິມ, ກວດສອບຂໍ້ມູນ ແລະ ກົດ "ພິມໃບບິນ".</p>
                <p>📍 <strong>ການຕັ້ງຄ່າເຄື່ອງພິມ:</strong> ແນະນຳໃຫ້ເລືອກຂະໜາດເຈ້ຍເປັນ 100x150mm (ຫຼື 4x6 ນິ້ວ) ແລະ ຕັ້ງຄ່າ Margins ເປັນ None ເພື່ອໃຫ້ຮູບພາບ ແລະ ບາໂຄດພິມອອກມາພໍດີ ແລະ ຄົມຊັດທີ່ສຸດ.</p>
              </div>
            </div>

            {/* Logout Action Button */}
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex justify-center items-center gap-2 py-3 px-4 bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-300 text-red-700 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              ອອກຈາກລະບົບ (Logout Account)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
