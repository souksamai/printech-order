import React, { useState, useEffect } from 'react';
import { auth, getUserProfile, createUserProfile, updateUserProfile, getOrders } from './firebase';
import { Order, UserProfile } from './types';
import Login from './components/Login';
import PrintechLogo from './components/PrintechLogo';
import Home from './components/Home';
import Settings from './components/Settings';
import Profile from './components/Profile';
import Overview from './components/Overview';
import Products from './components/Products';
import NewOrder from './components/NewOrder';
import OrdersList from './components/OrdersList';
import PrintLabel from './components/PrintLabel';
import UserManagement from './components/UserManagement';
import Customers from './components/Customers';
import CodReminderModal from './components/CodReminderModal';
import { getOverdueCodOrders } from './utils/codReminder';
import { 
  Home as HomeIcon,
  Settings as SettingsIcon,
  User as UserIcon,
  LayoutDashboard, 
  Package, 
  FilePlus2, 
  ListOrdered, 
  Printer, 
  LogOut, 
  Menu, 
  X,
  ShoppingBag,
  UserCheck,
  Sun,
  Moon,
  Clock,
  ArrowLeft,
  Users,
  ShieldAlert,
  Bell
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [parentProfile, setParentProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const [selectedOrderForLabel, setSelectedOrderForLabel] = useState<Order | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [isHeaderCodReminderOpen, setIsHeaderCodReminderOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('printech_dark_mode');
    return saved === 'true';
  });

  // Print & Sender Settings
  const [senderName, setSenderName] = useState(() => {
    return localStorage.getItem('printech_sender_name') || 'ຮ້ານ Printech-ປຣິນເທັກ (Souksamai)';
  });
  const [senderPhone, setSenderPhone] = useState(() => {
    return localStorage.getItem('printech_sender_phone') || '020 99881122';
  });
  const [senderAddress, setSenderAddress] = useState(() => {
    return localStorage.getItem('printech_sender_address') || 'ບ້ານດົງປ່າແຫຼບ, ເມືອງຈັນທະບູລີ, ນະຄອນຫຼວງວຽງຈັນ';
  });
  const [paperSize, setPaperSize] = useState<'75x100' | '76x130' | '80x100' | '100x150' | '100x100'>(() => {
    return (localStorage.getItem('printech_paper_size') as any) || '80x100';
  });
  const [labelScale, setLabelScale] = useState<number>(() => {
    const saved = localStorage.getItem('printech_label_scale');
    return saved ? parseInt(saved, 10) : 100;
  });

  // Sync to localStorage
  useEffect(() => {
    localStorage.setItem('printech_sender_name', senderName);
  }, [senderName]);

  useEffect(() => {
    localStorage.setItem('printech_sender_phone', senderPhone);
  }, [senderPhone]);

  useEffect(() => {
    localStorage.setItem('printech_sender_address', senderAddress);
  }, [senderAddress]);

  useEffect(() => {
    localStorage.setItem('printech_paper_size', paperSize);
  }, [paperSize]);

  useEffect(() => {
    localStorage.setItem('printech_label_scale', labelScale.toString());
  }, [labelScale]);

  // Dark Mode effect
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('printech_dark_mode', 'true');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('printech_dark_mode', 'false');
    }
  }, [darkMode]);

  // Auth State Listener
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser: any) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Fetch or Create User Profile on Login
  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      return;
    }

    async function loadOrCreateProfile() {
      setProfileLoading(true);
      try {
        let profile = await getUserProfile(user.uid, user.email || user.displayName);
        const email = user.email || `${user.uid.substring(0, 8)}@demo.com`;
        
        // Determine if they are admin based on standard admin email pattern or exact developer address
        const lowerEmail = email.toLowerCase();
        const isAdmin = 
          lowerEmail === 'souksamai907182@gmail.com' || 
          lowerEmail === 'souksamai907182@demo.com' ||
          lowerEmail.startsWith('souksamai907182') ||
          lowerEmail.startsWith('souksamai') ||
          lowerEmail === 'admin@example.com' ||
          user.uid === 'admin_uid_123';

        if (!profile) {
          // Create new user profile with 30-day default expiration
          const displayName = user.displayName || email.split('@')[0];
          
          profile = {
            uid: user.uid,
            email: email,
            displayName: displayName.charAt(0).toUpperCase() + displayName.slice(1),
            photoURL: user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`,
            role: isAdmin ? 'admin' : 'user',
            // Default 30-day trial for user, or null (unlimited) for admin
            expiresAt: isAdmin ? null : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            status: 'active',
            createdAt: new Date().toISOString()
          };
          await createUserProfile(profile);
        } else if (isAdmin && profile.role !== 'admin') {
          // Proactively upgrade existing profile if the user should be admin but isn't
          profile.role = 'admin';
          profile.expiresAt = null;
          await createUserProfile(profile);
        }
        setUserProfile(profile);
        if (profile) {
          if (profile.senderName) setSenderName(profile.senderName);
          if (profile.senderPhone) setSenderPhone(profile.senderPhone);
          if (profile.senderAddress) setSenderAddress(profile.senderAddress);

          if (profile.createdBy) {
            try {
              const parent = await getUserProfile(profile.createdBy);
              setParentProfile(parent);
            } catch (pErr) {
              console.error("Error fetching parent shop owner profile:", pErr);
              setParentProfile(null);
            }
          } else {
            setParentProfile(null);
          }
        }
      } catch (err) {
        console.error("Error loading or creating user profile:", err);
      } finally {
        setProfileLoading(false);
      }
    }

    loadOrCreateProfile();
  }, [user]);

  // Fetch Orders for Top Header COD Alerts
  useEffect(() => {
    if (!user) return;
    const fetchOrdersForHeader = async () => {
      try {
        const isStaff = !!(userProfile?.createdBy && parentProfile && parentProfile.role !== 'admin');
        const effectiveId = isStaff ? userProfile!.createdBy! : user.uid;
        const list = await getOrders(effectiveId);
        setAllOrders(list);
      } catch (err) {
        console.error('Error fetching orders for header alert:', err);
      }
    };

    fetchOrdersForHeader();
    const interval = setInterval(fetchOrdersForHeader, 25000);
    return () => clearInterval(interval);
  }, [user, userProfile, parentProfile]);

  const handleSaveSenderInfo = async (name: string, phone: string, address: string) => {
    setSenderName(name);
    setSenderPhone(phone);
    setSenderAddress(address);
    localStorage.setItem('printech_sender_name', name);
    localStorage.setItem('printech_sender_phone', phone);
    localStorage.setItem('printech_sender_address', address);

    if (user && userProfile) {
      try {
        await updateUserProfile(user.uid, {
          senderName: name,
          senderPhone: phone,
          senderAddress: address
        });
        setUserProfile({
          ...userProfile,
          senderName: name,
          senderPhone: phone,
          senderAddress: address
        });
      } catch (err) {
        console.error("Error saving sender info to Firestore profile:", err);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await auth.signOut();
      setActiveTab('home');
      setSelectedOrderForLabel(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleNavigate = (tab: string) => {
    if (tab === 'logout') {
      handleLogout();
      return;
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const selectOrderForLabelAndNavigate = (order: Order) => {
    setSelectedOrderForLabel(order);
    setActiveTab('print-label');
  };

  if (authLoading || (user && !userProfile && profileLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex justify-center items-center font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-600"></div>
          <p className="text-sm font-semibold text-slate-600">ກຳລັງກວດສອບສິດເຂົ້າໃຊ້ງານ...</p>
        </div>
      </div>
    );
  }

  // Not logged in -> Show Login view
  if (!user) {
    return <Login onLoginSuccess={(u) => setUser(u)} />;
  }

  // Staff vs Shop Owner check (User is staff only if createdBy is set AND parent is not system admin)
  const isStaffUser = !!(userProfile?.createdBy && parentProfile && parentProfile.role !== 'admin');

  // Effective User ID (Staff members inherit parent shop owner UID for shared shop data)
  const effectiveUserId = isStaffUser ? userProfile!.createdBy! : user.uid;

  // Permission Check Helper
  const hasPermission = (tabId: string) => {
    if (['home', 'profile', 'logout'].includes(tabId)) return true;
    if (userProfile?.role === 'admin') return true;

    if (!isStaffUser) return true; // Shop Owner has full access to all feature tabs

    if (userProfile?.permissions && Array.isArray(userProfile.permissions)) {
      return userProfile.permissions.includes(tabId);
    }

    return false;
  };

  const tabs = [
    { id: 'home', label: 'ໜ້າຫຼັກ', icon: HomeIcon, engLabel: 'Home' },
    { id: 'settings', label: 'ການຕັ້ງຄ່າ', icon: SettingsIcon, engLabel: 'Settings' },
    { id: 'profile', label: 'ໂປຣໄຟລ໌', icon: UserIcon, engLabel: 'Profile' },
    ...((userProfile?.role === 'admin' || !isStaffUser || userProfile?.permissions?.includes('user-management'))
      ? [{ id: 'user-management', label: userProfile?.role === 'admin' ? 'ຈັດການຜູ້ໃຊ້' : 'ຈັດການພະນັກງານ', icon: UserCheck, engLabel: 'Staff' }]
      : [])
  ].filter(t => hasPermission(t.id));

  // Check access restriction (including parent shop owner for staff users)
  const isParentExpired = parentProfile && parentProfile.role !== 'admin' && parentProfile.expiresAt && new Date() > new Date(parentProfile.expiresAt);
  const isParentSuspended = parentProfile && parentProfile.status === 'suspended';

  const isOwnExpired = userProfile?.role !== 'admin' && userProfile?.expiresAt && new Date() > new Date(userProfile.expiresAt);
  const isOwnSuspended = userProfile?.status === 'suspended';

  const isExpired = isOwnExpired || isParentExpired;
  const isSuspended = isOwnSuspended || isParentSuspended;
  const isAccessDenied = isExpired || isSuspended;

  // Access is blocked/expired -> Show restricted lock screen
  if (isAccessDenied) {
    const activeExpiresAt = (isParentExpired ? parentProfile?.expiresAt : userProfile?.expiresAt) || null;

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-4">
          <div className="flex justify-center">
            <div className="p-4 bg-red-100 text-red-600 rounded-full animate-pulse shadow-md border border-red-200">
              <Clock className="w-12 h-12" />
            </div>
          </div>
          <h2 className="mt-4 text-center text-2xl font-extrabold text-gray-950 tracking-tight">
            {isSuspended 
              ? 'ບັນຊີຖືກລະງັບການເຂົ້າໃຊ້ງານ' 
              : isParentExpired
                ? 'ອາຍຸການໃຊ້ງານຂອງຮ້ານໝົດແລ້ວ'
                : 'ໄລຍະເວລາການໃຊ້ງານໝົດແລ້ວ'}
          </h2>
          <p className="text-sm text-gray-500 font-medium leading-relaxed">
            {isSuspended 
              ? 'ຂໍອະໄພ, ບັນຊີຂອງທ່ານຖືກລະງັບການໃຊ້ງານຊົ່ວຄາວໂດຍຜູ້ດູແລລະບົບ.' 
              : isParentExpired
                ? 'ຂໍອະໄພ, ໄລຍະເວລາການໃຊ້ງານຂອງເຈົ້າຂອງຮ້ານ (Shop Owner) ໝົດອາຍຸແລ້ວ. ພະນັກງານຈະບໍ່ສາມາດເຂົ້າໃຊ້ງານໄດ້ ຈົນກວ່າເຈົ້າຂອງຮ້ານຈະຕໍ່ອາຍຸກັບ Admin.'
                : 'ຂໍອະໄພ, ໄລຍະເວລາທົດລອງໃຊ້ງານ (Trial Period) ຂອງບັນຊີນີ້ໝົດອາຍຸແລ້ວ.'}
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-white py-8 px-6 shadow-xl rounded-3xl sm:px-10 border border-slate-100 space-y-6">
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2 text-xs text-slate-600 font-medium">
                <div className="flex justify-between"><span>ຊື່ຜູ້ໃຊ້:</span> <span className="font-bold text-slate-800">{userProfile?.displayName}</span></div>
                <div className="flex justify-between"><span>Email:</span> <span className="font-bold text-slate-800">{userProfile?.email}</span></div>
                {userProfile?.createdBy && parentProfile && (
                  <div className="flex justify-between"><span>ເຈົ້າຂອງຮ້ານ:</span> <span className="font-bold text-indigo-700">{parentProfile.displayName}</span></div>
                )}
                {activeExpiresAt && (
                  <div className="flex justify-between">
                    <span>{isParentExpired ? 'ວັນໝົດອາຍຸຂອງຮ້ານ:' : 'ວັນໝົດອາຍຸ:'}</span> 
                    <span className="font-bold text-red-600">{new Date(activeExpiresAt).toLocaleDateString('la-LA', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                )}
              </div>

              <div className="bg-red-50 text-red-800 p-4 rounded-2xl text-xs font-bold leading-relaxed border border-red-100 text-center">
                ກະລຸນາຕິດຕໍ່ຜູ້ດູແລລະບົບ(ເບີໂທ: +8562099874789, Whatapp: +562052008574) ເພື່ອທຳການຕໍ່ອາຍຸການນຳໃຊ້ລະບົບ
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex-1 flex justify-center items-center py-2.5 px-4 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 bg-white hover:bg-slate-50 transition-all cursor-pointer"
                >
                  <LogOut className="w-4 h-4 mr-2 text-red-600" />
                  ອອກຈາກລະບົບ
                </button>
                <a
                  href="mailto:Souksamai907182@gmail.com"
                  className="flex-1 flex justify-center items-center py-2.5 px-4 border border-transparent rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 transition-all cursor-pointer text-center shadow-xs"
                >
                  ຕິດຕໍ່ Admin
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main Layout
  const headerOverdueCodOrders = getOverdueCodOrders(allOrders, 5);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-800 font-sans antialiased overflow-x-hidden pb-20 md:pb-24">
      
      {/* Unified Top Header Bar (Hidden when printing!) */}
      <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 md:px-8 shadow-sm print:hidden shrink-0 z-20">
        <div className="flex items-center gap-3">
          <PrintechLogo className="w-10 h-10 shadow-sm rounded-full cursor-pointer hover:scale-105 transition-transform" />
          <div className="flex flex-col">
            <span className="text-gray-950 font-black text-lg md:text-xl tracking-tight leading-none">Printech-ປຣິນເທັກ</span>
          </div>
        </div>

        {/* User Info & Connection Status */}
        <div className="flex items-center gap-2 md:gap-4">
          
          <div className="hidden sm:flex items-center gap-2 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-100">
            <div className="w-5 h-5 rounded-full bg-red-600 flex items-center justify-center text-white text-[9px] font-bold uppercase overflow-hidden shrink-0">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <span>{user.displayName ? user.displayName.substring(0, 2) : (user.email ? user.email.substring(0, 2) : 'US')}</span>
              )}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-gray-700 truncate max-w-[100px] leading-tight">{userProfile?.displayName || user.displayName || 'Somsak B.'}</span>
              <span className="text-[8px] font-extrabold text-amber-600 uppercase leading-none">
                {userProfile?.role === 'admin' ? 'Admin' : userProfile?.createdBy ? 'Staff/ພະນັກງານ' : 'Owner/ເຈົ້າຂອງຮ້ານ'}
              </span>
            </div>
          </div>

          {/* COD Overdue Bell Notification Button */}
          <button
            onClick={() => setIsHeaderCodReminderOpen(true)}
            className={`relative flex items-center justify-center w-8 h-8 md:w-9 md:h-9 rounded-lg transition-all cursor-pointer border ${
              headerOverdueCodOrders.length > 0
                ? 'bg-red-50 border-red-300 text-red-600 hover:bg-red-100 shadow-2xs'
                : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
            }`}
            title={`ແຈ້ງເຕືອນ COD ຄ້າງເຄຍກາຍ 5 ມື້ (${headerOverdueCodOrders.length} ລາຍການ)`}
          >
            <Bell className={`w-4 h-4 ${headerOverdueCodOrders.length > 0 ? 'text-red-600 animate-bounce' : 'text-slate-600'}`} />
            {headerOverdueCodOrders.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-xs border border-white animate-pulse">
                {headerOverdueCodOrders.length}
              </span>
            )}
          </button>

          {/* Dark Mode Switch Button */}
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="flex items-center justify-center w-8 h-8 md:w-9 md:h-9 bg-gray-50 border border-gray-200 rounded-lg text-gray-600 hover:text-amber-500 hover:bg-amber-50/20 hover:border-amber-300 dark:hover:text-amber-400 transition-colors duration-150 cursor-pointer"
            title={darkMode ? "ປ່ຽນເປັນໂໝດສະຫວ່າງ (Light Mode)" : "ປ່ຽນເປັນໂໝດກາງຄືນ (Dark Mode)"}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-500 animate-spin-slow" /> : <Moon className="w-4 h-4 text-indigo-600" />}
          </button>

          <button 
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 hover:border-red-300 hover:bg-red-50/50 px-2.5 py-1.5 md:px-3.5 md:py-1.5 rounded-lg text-xs font-bold text-gray-600 hover:text-red-600 transition-colors duration-150 cursor-pointer"
            title="ອອກຈາກລະບົບ"
          >
            <LogOut className="w-3.5 h-3.5 text-red-600" /> 
            <span className="hidden md:inline">Out / ອອກ</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-grow flex flex-col min-w-0 overflow-hidden bg-slate-100">
        
        {/* DESKTOP/MOBILE Navigation Title Header (Hidden when printing!) */}
        <div className="bg-gray-100/50 border-b border-gray-200/50 px-4 md:px-8 py-2 flex items-center justify-between text-xs font-medium text-gray-500 print:hidden shrink-0 relative">
          <div className="flex items-center gap-2">
            {activeTab !== 'home' && (
              <div className="relative">
                <button
                  id="btn-nav-menu"
                  onClick={() => setNavDropdownOpen(!navDropdownOpen)}
                  className="flex items-center justify-center p-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold transition-all shadow-xs cursor-pointer focus:outline-none h-8 w-8"
                  title="ເມນູຟັງຊັນ / Menu"
                >
                  {navDropdownOpen ? <X className="w-4 h-4 text-red-600" /> : <Menu className="w-4.5 h-4.5" />}
                </button>
                
                {navDropdownOpen && (
                  <>
                    {/* Backdrop to close the menu when clicking outside */}
                    <div 
                      className="fixed inset-0 z-40 cursor-default" 
                      onClick={() => setNavDropdownOpen(false)}
                    />
                    
                    <div className="absolute left-0 mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                      <div className="px-3 py-1.5 border-b border-slate-100 mb-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ເລືອກຟັງຊັນ / Choose Function</span>
                      </div>
                      
                      {[
                        { id: 'home', title: 'ໜ້າຫຼັກ / Home', icon: HomeIcon, color: 'text-slate-600' },
                        { id: 'overview', title: 'ພາບລວມລະບົບ', icon: LayoutDashboard, color: 'text-orange-500' },
                        { id: 'customers', title: 'ຂໍ້ມູນລູກຄ້າ', icon: Users, color: 'text-red-500' },
                        { id: 'products', title: 'ລາຍການສິນຄ້າ', icon: Package, color: 'text-blue-500' },
                        { id: 'new-order', title: 'ສ້າງອໍເດີໃໝ່', icon: FilePlus2, color: 'text-emerald-500' },
                        { id: 'orders-list', title: 'ກວດຍອດ', icon: ListOrdered, color: 'text-purple-500' },
                        { id: 'print-label', title: 'ພິມໃບຕິດກ່ອງ', icon: Printer, color: 'text-pink-500' },
                        { id: 'settings', title: 'ການຕັ້ງຄ່າ', icon: SettingsIcon, color: 'text-slate-500' },
                        { id: 'profile', title: 'ໂປຣໄຟລ໌', icon: UserIcon, color: 'text-slate-500' },
                        ...((userProfile?.role === 'admin' || !userProfile?.createdBy || userProfile?.permissions?.includes('user-management'))
                          ? [{ id: 'user-management', title: userProfile?.role === 'admin' ? 'ຈັດການຜູ້ໃຊ້ງານ' : 'ຈັດການພະນັກງານ', icon: UserCheck, color: 'text-indigo-500' }]
                          : []),
                        { id: 'logout', title: 'Out / ອອກຈາກລະບົບ', icon: LogOut, color: 'text-red-600' }
                      ].filter((item) => hasPermission(item.id)).map((item) => {
                        const IconComponent = item.icon;
                        const isCurrent = activeTab === item.id;
                        const isLogout = item.id === 'logout';
                        return (
                          <React.Fragment key={item.id}>
                            {isLogout && <div className="border-t border-slate-100 my-1"></div>}
                            <button
                              onClick={() => {
                                handleNavigate(item.id);
                                setNavDropdownOpen(false);
                              }}
                              className={`w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer ${
                                isLogout
                                  ? 'text-red-600 hover:bg-red-50 font-bold'
                                  : isCurrent 
                                    ? 'bg-red-50 text-red-600' 
                                    : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                              }`}
                            >
                              <IconComponent className={`w-4 h-4 ${item.color}`} />
                              <span>{item.title}</span>
                            </button>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
            <span className="text-red-600 font-bold uppercase">
              {activeTab === 'home' && 'ໜ້າຫຼັກ / Home'}
              {activeTab === 'settings' && 'ການຕັ້ງຄ່າ / Settings'}
              {activeTab === 'profile' && 'ໂປຣໄຟລ໌ / Profile'}
              {activeTab === 'overview' && 'ພາບລວມ / Overview'}
              {activeTab === 'customers' && 'ຂໍ້ມູນລູກຄ້າ / Customer Database'}
              {activeTab === 'products' && 'ລາຍການສິນຄ້າ / Products List'}
              {activeTab === 'new-order' && 'ສ້າງອໍເດີໃໝ່ / New Order'}
              {activeTab === 'orders-list' && 'ກວດຍອດ / Check Balance'}
              {activeTab === 'print-label' && 'ພິມໃບຕິດກ່ອງ / Shipping Label'}
              {activeTab === 'user-management' && 'ຈັດການເວລາ ແລະ ຜູ້ໃຊ້ / Time & User Management'}
            </span>
          </div>
          <div className="text-[10px] font-sans text-gray-400">
            User: {userProfile?.displayName || user.displayName || user.email} ({userProfile?.role === 'admin' ? 'Admin' : userProfile?.createdBy ? 'Staff/ພະນັກງານ' : 'Shop Owner'})
          </div>
        </div>

        {/* Content Scroll Container */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 print:p-0 print:m-0">
          <div className="w-full max-w-[1700px] mx-auto">
            {!hasPermission(activeTab) ? (
              <div className="bg-white p-8 rounded-3xl border border-red-100 shadow-sm text-center max-w-lg mx-auto my-12 space-y-4">
                <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center mx-auto">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-slate-900">ຂໍອະໄພ, ທ່ານບໍ່ມີສິດເຂົ້າເຖິງເມນູນີ້</h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    ບັນຊີພະນັກງານຂອງທ່ານບໍ່ໄດ້ຮັບສິດເຂົ້າເຖິງຟັງຊັນນີ້. ກະລຸນາຕິດຕໍ່ "ເຈົ້າຂອງຮ້ານ" ເພື່ອກຳນົດສິດເພີ່ມເຕີມ.
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('home')}
                  className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  ກັບຄືນໜ້າຫຼັກ (Go to Home)
                </button>
              </div>
            ) : (
              <>
                {activeTab === 'home' && (
                  <Home 
                    userProfile={userProfile} 
                    onNavigate={handleNavigate} 
                  />
                )}
            {activeTab === 'settings' && (
              <Settings 
                user={user}
                userProfile={userProfile}
                darkMode={darkMode} 
                setDarkMode={setDarkMode} 
                onLogout={handleLogout} 
                senderName={senderName}
                setSenderName={setSenderName}
                senderPhone={senderPhone}
                setSenderPhone={setSenderPhone}
                senderAddress={senderAddress}
                setSenderAddress={setSenderAddress}
                paperSize={paperSize}
                setPaperSize={setPaperSize}
                labelScale={labelScale}
                setLabelScale={setLabelScale}
                onSaveSenderInfo={handleSaveSenderInfo}
              />
            )}
            {activeTab === 'profile' && (
              <Profile 
                user={user} 
                userProfile={userProfile} 
                onLogout={handleLogout} 
              />
            )}
            {activeTab === 'overview' && (
              <Overview 
                userId={effectiveUserId} 
                onNavigate={handleNavigate} 
                onSelectOrderForLabel={selectOrderForLabelAndNavigate} 
              />
            )}
            {activeTab === 'customers' && (
              <Customers userId={effectiveUserId} />
            )}
            {activeTab === 'products' && (
              <Products userId={effectiveUserId} />
            )}
            {activeTab === 'new-order' && (
              <NewOrder userId={effectiveUserId} userProfile={userProfile} onNavigate={handleNavigate} />
            )}
            {activeTab === 'orders-list' && (
              <OrdersList 
                userId={effectiveUserId} 
                userProfile={userProfile}
                onNavigate={handleNavigate} 
                onSelectOrderForLabel={selectOrderForLabelAndNavigate} 
              />
            )}
            {activeTab === 'print-label' && (
              <PrintLabel 
                userId={effectiveUserId} 
                selectedOrder={selectedOrderForLabel} 
                senderName={senderName}
                senderPhone={senderPhone}
                senderAddress={senderAddress}
                paperSize={paperSize}
                setPaperSize={setPaperSize}
                labelScale={labelScale}
                setLabelScale={setLabelScale}
              />
            )}
            {activeTab === 'user-management' && (
              <UserManagement currentUserId={user.uid} userProfile={userProfile} onLogout={handleLogout} />
            )}
          </>
        )}
          </div>
        </div>

        {/* FOOTER (Hidden when printing!) */}
        <footer className="bg-white border-t border-gray-200 py-4 text-center text-xs text-gray-400 print:hidden shrink-0 mt-auto">
          <div className="max-w-6xl mx-auto px-4 flex flex-col items-center justify-center gap-2 text-center">
            <p>@2026 Printech. ສະຫງວນລິຂະສິດທັງໝົດ</p>
            <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-mono text-gray-400">
              <span className="px-2 py-0.5 bg-gray-100 text-gray-400 font-bold rounded-sm border border-gray-200">Version: v2.2.0-Production</span>
            </div>
          </div>
        </footer>

      </main>

      {/* STICKY BOTTOM NAVIGATION BAR - Inspired by high-end consumer mobile & hybrid web apps */}
      <div className="fixed bottom-0 left-0 right-0 bg-red-700 border-t border-red-800 shadow-2xl print:hidden z-30">
        <div className="max-w-4xl mx-auto px-2 md:px-6">
          <nav className="flex justify-between items-center h-16 md:h-20">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              let isActive = activeTab === tab.id;
              if (tab.id === 'home') {
                isActive = ['home', 'overview', 'customers', 'products', 'new-order', 'orders-list', 'print-label'].includes(activeTab);
              }
              return (
                <button
                  key={tab.id}
                  onClick={() => handleNavigate(tab.id)}
                  className={`flex flex-col items-center justify-center flex-grow py-1 px-1 md:px-3 rounded-xl transition-all duration-150 cursor-pointer ${
                    isActive 
                      ? 'text-white font-bold bg-red-800 shadow-inner scale-105 border-b-2 border-white' 
                      : 'text-red-100 hover:text-white hover:bg-red-600'
                  }`}
                >
                  <Icon className={`w-5 h-5 mb-0.5 md:mb-1 ${isActive ? 'text-white' : 'text-red-200/80'}`} />
                  <span className="text-[9px] md:text-xs font-semibold leading-tight truncate max-w-[72px] md:max-w-none text-center">
                    {tab.label}
                  </span>
                  <span className="hidden md:inline text-[8px] opacity-60 font-light font-sans mt-0.5">
                    {tab.engLabel}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* In-App COD Alert / Reminder Modal */}
      {isHeaderCodReminderOpen && (
        <CodReminderModal
          orders={allOrders}
          userProfile={userProfile}
          onClose={() => setIsHeaderCodReminderOpen(false)}
          onOrdersUpdated={async () => {
            try {
              const isStaff = !!(userProfile?.createdBy && parentProfile && parentProfile.role !== 'admin');
              const effectiveId = isStaff ? userProfile!.createdBy! : user.uid;
              const list = await getOrders(effectiveId);
              setAllOrders(list);
            } catch (err) {
              console.error(err);
            }
          }}
          onOpenSettlementModal={() => {
            setIsHeaderCodReminderOpen(false);
            setActiveTab('orders-list');
          }}
        />
      )}

    </div>
  );
}
