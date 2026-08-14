import React, { useState, useEffect } from 'react';
import { UserProfile, ALL_PERMISSIONS_LIST } from '../types';
import { getAllUserProfiles, updateUserProfile, deleteUserProfile, createNewUserAccount } from '../firebase';
import { 
  Users, 
  Search, 
  Calendar, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Shield, 
  UserCheck, 
  Plus, 
  CalendarDays,
  Sparkles,
  RefreshCw,
  SearchCode,
  LogOut,
  Trash2,
  Key,
  UserPlus,
  Check,
  X,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';

interface UserManagementProps {
  currentUserId: string;
  userProfile?: UserProfile | null;
  onLogout?: () => void;
}

export default function UserManagement({ currentUserId, userProfile, onLogout }: UserManagementProps) {
  const isSystemAdmin = userProfile?.role === 'admin';
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expired' | 'suspended'>('all');
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserProfile | null>(null);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Add User Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('123456');
  const [newRole, setNewRole] = useState<'admin' | 'user'>('user');
  const [newExpiryOption, setNewExpiryOption] = useState<'30' | '365' | 'unlimited'>('unlimited');
  const [newPermissions, setNewPermissions] = useState<string[]>([
    'customers', 'products', 'new-order', 'orders-list', 'print-label', 'settings'
  ]);
  const [isSavingNewUser, setIsSavingNewUser] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Permission Editor Modal State
  const [editingPermissionsUser, setEditingPermissionsUser] = useState<UserProfile | null>(null);
  const [tempPermissions, setTempPermissions] = useState<string[]>([]);
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);
    try {
      const data = await getAllUserProfiles();
      setProfiles(data);
    } catch (e) {
      console.error("Error loading profiles", e);
    } finally {
      setLoading(false);
    }
  }

  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) return;
    setUpdatingUserId(deletingUser.uid);
    setMessage(null);
    try {
      await deleteUserProfile(deletingUser.uid);
      setProfiles(prev => prev.filter(p => p.uid !== deletingUser.uid));
      setMessage({ text: `ລົບຜູ້ໃຊ້ງານ ${deletingUser.displayName} ສຳເລັດແລ້ວ!`, type: 'success' });
      setDeletingUser(null);
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error("Error deleting user:", err);
      setMessage({ text: 'ບໍ່ສາມາດລົບຜູ້ໃຊ້ງານໄດ້ ກະລຸນາລອງໃໝ່', type: 'error' });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleUpdateUser = async (uid: string, updates: Partial<UserProfile>) => {
    setUpdatingUserId(uid);
    setMessage(null);
    try {
      await updateUserProfile(uid, updates);

      // If updating expiration date for a shop owner, cascade to staff members
      if (updates.expiresAt !== undefined) {
        const staffMembers = profiles.filter(p => p.createdBy === uid);
        for (const staff of staffMembers) {
          try {
            await updateUserProfile(staff.uid, { expiresAt: updates.expiresAt });
          } catch (staffErr) {
            console.error(`Error updating staff ${staff.uid} expiration:`, staffErr);
          }
        }
      }

      setProfiles(prev => prev.map(p => {
        if (p.uid === uid) return { ...p, ...updates };
        if (p.createdBy === uid && updates.expiresAt !== undefined) return { ...p, expiresAt: updates.expiresAt };
        return p;
      }));
      setMessage({ text: 'ອັບເດດຂໍ້ມູນຜູ້ໃຊ້ງານສຳເລັດແລ້ວ!', type: 'success' });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error(err);
      setMessage({ text: 'ບໍ່ສາມາດອັບເດດຂໍ້ມູນໄດ້ ກະລຸນາລອງໃໝ່', type: 'error' });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleExtendDays = async (user: UserProfile, days: number) => {
    let newExpiresAt: string | null = null;
    
    if (days === -1) {
      newExpiresAt = null;
    } else {
      const baseDate = user.expiresAt && new Date(user.expiresAt) > new Date() 
        ? new Date(user.expiresAt) 
        : new Date();
      newExpiresAt = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
    }

    await handleUpdateUser(user.uid, { 
      expiresAt: newExpiresAt,
      status: user.status === 'suspended' ? 'suspended' : 'active'
    });
  };

  // Add New User Handler
  const handleCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDisplayName.trim() || !newEmail.trim()) {
      setMessage({ text: 'ກະລຸນາປ້ອນຊື່ ແລະ ອີເມວຜູ້ໃຊ້ງານ', type: 'error' });
      return;
    }

    setIsSavingNewUser(true);
    setMessage(null);

    try {
      let expiresAt: string | null = null;

      if (!isSystemAdmin) {
        // Staff member automatically inherits the exact expiration date of the shop owner
        expiresAt = userProfile?.expiresAt || null;
      } else if (newRole === 'user') {
        if (newExpiryOption === '30') {
          expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        } else if (newExpiryOption === '365') {
          expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
        } else {
          expiresAt = null;
        }
      }

      const created = await createNewUserAccount({
        displayName: newDisplayName,
        email: newEmail,
        password: newPassword || '123456',
        role: isSystemAdmin ? newRole : 'user',
        expiresAt,
        permissions: newPermissions,
        createdBy: currentUserId
      });

      setProfiles(prev => [created, ...prev]);
      // Reload users to update staff list
      await loadUsers();
      setStatusFilter('all');
      setSearchQuery('');

      setMessage({ text: `ເພີ່ມຜູ້ໃຊ້ງານ ${created.displayName} ສຳເລັດແລ້ວ!`, type: 'success' });
      
      // Reset form
      setNewDisplayName('');
      setNewEmail('');
      setNewPassword('123456');
      setNewRole('user');
      setNewExpiryOption('30');
      setNewPermissions(['overview', 'customers', 'products', 'new-order', 'orders-list', 'print-label', 'settings']);
      setIsAddModalOpen(false);

      setTimeout(() => setMessage(null), 3000);
    } catch (err: any) {
      console.error("Error creating user:", err);
      setMessage({ text: err?.message || 'ບໍ່ສາມາດເພີ່ມຜູ້ໃຊ້ງານໄດ້ ກະລຸນາລອງໃໝ່', type: 'error' });
    } finally {
      setIsSavingNewUser(false);
    }
  };

  // Open Permission Editor
  const handleOpenPermissionsModal = (user: UserProfile) => {
    setEditingPermissionsUser(user);
    const defaultPerms = user.role === 'admin'
      ? ALL_PERMISSIONS_LIST.map(p => p.id)
      : (user.permissions || ALL_PERMISSIONS_LIST.filter(p => p.id !== 'user-management').map(p => p.id));
    setTempPermissions(defaultPerms);
  };

  // Toggle individual permission
  const handleTogglePermission = (permId: string) => {
    setTempPermissions(prev => 
      prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]
    );
  };

  // Save Permissions
  const handleSavePermissions = async () => {
    if (!editingPermissionsUser) return;
    setIsSavingPermissions(true);
    try {
      await handleUpdateUser(editingPermissionsUser.uid, { permissions: tempPermissions });
      setEditingPermissionsUser(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingPermissions(false);
    }
  };

  // Helper to calculate days remaining
  const getDaysRemainingInfo = (user: UserProfile) => {
    if (user.role === 'admin') {
      return { text: 'ຜູ້ດູແລລະບົບ (ບໍ່ຈຳກັດ)', color: 'text-amber-600 bg-amber-50 border-amber-200', isExpired: false, days: Infinity };
    }
    const isStaff = !!user.createdBy;
    if (!user.expiresAt) {
      return { 
        text: isStaff ? 'ອາຍຸຕາມຮ້ານ (ບໍ່ຈຳກັດ)' : 'ຕະຫຼອດຊີບ / ບໍ່ຈຳກັດ', 
        color: 'text-emerald-600 bg-emerald-50 border-emerald-200', 
        isExpired: false, 
        days: Infinity 
      };
    }

    const expiryDate = new Date(user.expiresAt);
    const today = new Date();
    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return { 
        text: isStaff ? `ອາຍຸຕາມຮ້ານ: ໝົດອາຍຸແລ້ວ (${Math.abs(diffDays)} ວັນກ່ອນ)` : `ໝົດອາຍຸແລ້ວ (${Math.abs(diffDays)} ວັນກ່ອນ)`, 
        color: 'text-red-600 bg-red-50 border-red-200', 
        isExpired: true, 
        days: diffDays 
      };
    } else if (diffDays === 0) {
      return { 
        text: isStaff ? 'ອາຍຸຕາມຮ້ານ: ໝົດອາຍຸມື້ນີ້!' : 'ໝົດອາຍຸມື້ນີ້!', 
        color: 'text-amber-600 bg-amber-50 border-amber-200 animate-pulse', 
        isExpired: false, 
        days: 0 
      };
    } else {
      return { 
        text: isStaff ? `ອາຍຸຕາມຮ້ານ: ເຫຼືອອີກ ${diffDays} ວັນ` : `ເຫຼືອອີກ ${diffDays} ວັນ`, 
        color: diffDays <= 7 ? 'text-amber-600 bg-amber-50 border-amber-200 animate-pulse' : 'text-indigo-600 bg-indigo-50 border-indigo-200', 
        isExpired: false, 
        days: diffDays 
      };
    }
  };

  // Visible Profiles for current user context (System Admin sees all, Shop Owner sees only staff created by them)
  const visibleProfiles = isSystemAdmin 
    ? profiles 
    : profiles.filter(p => p.createdBy === currentUserId || p.uid === currentUserId);

  // Filter & Search Logic
  const filteredProfiles = visibleProfiles.filter(user => {
    const matchesSearch = 
      user.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());

    const daysInfo = getDaysRemainingInfo(user);
    const isUserExpired = daysInfo.isExpired;

    if (statusFilter === 'all') return matchesSearch;
    if (statusFilter === 'active') return matchesSearch && user.status === 'active' && !isUserExpired;
    if (statusFilter === 'expired') return matchesSearch && isUserExpired && user.role !== 'admin';
    if (statusFilter === 'suspended') return matchesSearch && user.status === 'suspended';
    return matchesSearch;
  });

  // Calculate statistics
  const totalUsersCount = visibleProfiles.length;
  const activeUsersCount = visibleProfiles.filter(u => u.status === 'active' && !getDaysRemainingInfo(u).isExpired).length;
  const expiredUsersCount = visibleProfiles.filter(u => getDaysRemainingInfo(u).isExpired && u.role !== 'admin').length;
  const suspendedUsersCount = visibleProfiles.filter(u => u.status === 'suspended').length;

  return (
    <div className="space-y-6 font-sans">
      {/* Upper Title Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-red-50 text-red-600 rounded-2xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
              {isSystemAdmin 
                ? 'ຈັດການຜູ້ໃຊ້ງານ & ກຳນົດສິດ (Permissions)' 
                : '👥 ຈັດການພະນັກງານ & ກຳນົດສິດ (Staff Management)'}
              <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                isSystemAdmin ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {isSystemAdmin ? 'Admin Only' : 'Shop Staff'}
              </span>
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              {isSystemAdmin 
                ? 'ເພີ່ມຜູ້ໃຊ້ງານໃໝ່, ກຳນົດສິດການເຂົ້າເຖິງ, ແລະ ຕໍ່ອາຍຸການໃຊ້ງານ' 
                : 'ເພີ່ມບັນຊີພະນັກງານ, ກຳນົດສິດການເຂົ້າເຖິງຟັງຊັນ ແລະ ປິດ/ເປີດການເຫັນຍອດຂາຍ'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition duration-150 cursor-pointer shadow-sm hover:shadow-md"
          >
            <UserPlus className="w-4 h-4" />
            <span>{isSystemAdmin ? 'ເພີ່ມຜູ້ໃຊ້ງານໃໝ່' : 'ເພີ່ມພະນັກງານໃໝ່ (Add Staff)'}</span>
          </button>

          <button
            type="button"
            onClick={loadUsers}
            className="flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 bg-white hover:bg-slate-50 transition duration-150 cursor-pointer shadow-2xs"
            title="ໂຫຼດຂໍ້ມູນຄືນໃໝ່"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stats Board (Admin Only) */}
      {isSystemAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Total Users */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ຜູ້ໃຊ້ງານທັງໝົດ</p>
              <p className="text-lg font-extrabold text-slate-900 mt-0.5">{totalUsersCount} ບັນຊີ</p>
            </div>
          </div>

          {/* Active Users */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ກຳລັງໃຊ້ງານ</p>
              <p className="text-lg font-extrabold text-emerald-600 mt-0.5">{activeUsersCount} ບັນຊີ</p>
            </div>
          </div>

          {/* Expired Users */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
            <div className="p-2.5 bg-red-50 text-red-600 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ໝົດອາຍຸແລ້ວ</p>
              <p className="text-lg font-extrabold text-red-600 mt-0.5">{expiredUsersCount} ບັນຊີ</p>
            </div>
          </div>

          {/* Suspended Users */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-3">
            <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ຖືກລະງັບໃຊ້ງານ</p>
              <p className="text-lg font-extrabold text-amber-600 mt-0.5">{suspendedUsersCount} ບັນຊີ</p>
            </div>
          </div>
        </div>
      )}

      {/* Control Filters and Search */}
      <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
        {message && (
          <div className={`p-4 rounded-xl border ${
            message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'
          } text-xs font-bold`}>
            {message.text}
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-50 rounded-xl border border-slate-100 shrink-0">
            {[
              { id: 'all', label: 'ທັງໝົດ' },
              { id: 'active', label: 'ກຳລັງໃຊ້ງານ (Active)' },
              { id: 'expired', label: 'ໝົດອາຍຸ (Expired)' },
              { id: 'suspended', label: 'ຖືກລະງັບ (Suspended)' }
            ].map((filter) => (
              <button
                key={filter.id}
                onClick={() => setStatusFilter(filter.id as any)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  statusFilter === filter.id
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>

          {/* Search bar */}
          <div className="relative flex-grow max-w-md">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ຄົ້ນຫາດ້ວຍຊື່, Email ຜູ້ໃຊ້ງານ..."
              className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
            />
          </div>
        </div>

        {/* Loading Spinner */}
        {loading ? (
          <div className="py-20 text-center flex flex-col items-center justify-center space-y-3">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-red-600"></div>
            <p className="text-xs text-slate-400 font-bold">ກຳລັງໂຫຼດລາຍຊື່ຜູ້ໃຊ້ງານ...</p>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="py-16 text-center border-2 border-dashed border-slate-100 rounded-2xl bg-slate-50/50">
            <AlertTriangle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-500">ບໍ່ພົບຂໍ້ມູນຜູ້ໃຊ້ງານຕາມເງື່ອນໄຂ</p>
            <p className="text-xs text-slate-400">ລອງປ່ຽນຄຳຄົ້ນຫາ ຫຼື ເລືອກຕົວກອງອື່ນ</p>
          </div>
        ) : (
          /* Users Grid */
          <div className="space-y-4">
            {filteredProfiles.map((user) => {
              const daysInfo = getDaysRemainingInfo(user);
              const isSelf = user.uid === currentUserId;
              
              const userPerms = user.role === 'admin' 
                ? ALL_PERMISSIONS_LIST.map(p => p.id) 
                : (user.permissions || ALL_PERMISSIONS_LIST.filter(p => p.id !== 'user-management').map(p => p.id));
              
              return (
                <div 
                  key={user.uid}
                  className={`p-5 rounded-2xl border transition-all hover:shadow-md bg-white ${
                    daysInfo.isExpired 
                      ? 'border-red-100 hover:border-red-200 bg-red-50/5' 
                      : user.status === 'suspended'
                        ? 'border-slate-100 bg-slate-50/10 opacity-75'
                        : 'border-slate-200/60 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* User Profile Main Info */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-red-600 flex items-center justify-center text-white text-sm font-extrabold uppercase shrink-0 overflow-hidden shadow-2xs">
                        {user.photoURL ? (
                          <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span>{user.displayName.substring(0, 2)}</span>
                        )}
                      </div>
                      
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-xs font-bold text-slate-900 truncate">
                            {user.displayName}
                          </h3>
                          {user.role === 'admin' ? (
                            <span className="flex items-center gap-0.5 px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-extrabold rounded-md border border-amber-200">
                              <Shield className="w-2.5 h-2.5" />
                              Admin
                            </span>
                          ) : user.createdBy ? (
                            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[10px] font-extrabold rounded-md border border-indigo-200">
                              Staff / ພະນັກງານ
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold rounded-md border border-emerald-200">
                              Owner / ເຈົ້າຂອງຮ້ານ
                            </span>
                          )}
                          
                          {isSelf && (
                            <span className="px-1.5 py-0.5 bg-red-50 text-red-600 text-[9px] font-bold rounded-md border border-red-100">
                              ບັນຊີຂອງທ່ານ
                            </span>
                          )}

                          {/* Permissions Count Badge */}
                          <button
                            type="button"
                            onClick={() => handleOpenPermissionsModal(user)}
                            className="flex items-center gap-1 px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold rounded-md border border-indigo-200 transition-colors cursor-pointer"
                            title="ກລິກເພື່ອແກ້ໄຂສິດການເຂົ້າເຖິງ"
                          >
                            <Key className="w-2.5 h-2.5" />
                            <span>ສິດເຂົ້າເຖິງ: {userPerms.length}/{ALL_PERMISSIONS_LIST.length}</span>
                          </button>
                        </div>
                        
                        <p className="text-[11px] text-slate-400 font-mono truncate">{user.email}</p>
                        
                        <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium flex-wrap">
                          <span>ສະໝັກເມື່ອ: {new Date(user.createdAt).toLocaleDateString('la-LA', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                          <span>•</span>
                          <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold ${daysInfo.color}`}>
                            {daysInfo.text}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Controls panel */}
                    <div className="flex flex-wrap items-center gap-3.5 lg:justify-end">
                      
                      {/* Permission Edit Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenPermissionsModal(user)}
                        className="px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition duration-150 cursor-pointer flex items-center space-x-1 shadow-2xs"
                      >
                        <Key className="w-3.5 h-3.5 text-indigo-600" />
                        <span>ກຳນົດສິດ (Permissions)</span>
                      </button>

                      {/* Only allow non-self accounts to be managed to prevent Admin locking themselves out */}
                      {!isSelf ? (
                        <>
                          {/* Role toggler - Only editable by System Admin */}
                          {isSystemAdmin ? (
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400">ຕຳແໜ່ງ (Role)</span>
                              <select
                                value={user.role}
                                disabled={updatingUserId === user.uid}
                                onChange={(e) => handleUpdateUser(user.uid, { role: e.target.value as any })}
                                className="text-[11px] font-bold text-slate-600 border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-500 bg-white cursor-pointer"
                              >
                                <option value="user">User (ທົ່ວໄປ)</option>
                                <option value="admin">Admin (ຜູ້ດູແລ)</option>
                              </select>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400">ຕຳແໜ່ງ (Role)</span>
                              <div className="text-[11px] font-bold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                                ພະນັກງານ (Staff)
                              </div>
                            </div>
                          )}

                          {/* Status toggler */}
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-bold text-slate-400">ສະຖານະ (Status)</span>
                            <select
                              value={user.status}
                              disabled={updatingUserId === user.uid}
                              onChange={(e) => handleUpdateUser(user.uid, { status: e.target.value as any })}
                              className="text-[11px] font-bold text-slate-600 border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-red-500 bg-white cursor-pointer"
                            >
                              <option value="active">Active (ປົກກະຕິ)</option>
                              <option value="suspended">Suspended (ລະງັບ)</option>
                            </select>
                          </div>

                          {/* Quick Extend Actions - System Admin Only */}
                          {isSystemAdmin && user.role !== 'admin' && (
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400">ເພີ່ມ/ຕໍ່ອາຍຸການໃຊ້ງານ (Extend Time)</span>
                              <div className="flex gap-1">
                                {[
                                  { label: '+7 ວັນ', val: 7 },
                                  { label: '+30 ວັນ', val: 30 },
                                  { label: '+365 ວັນ', val: 365 },
                                  { label: 'ບໍ່ຈຳກັດ', val: -1 }
                                ].map((opt) => (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    disabled={updatingUserId === user.uid}
                                    onClick={() => handleExtendDays(user, opt.val)}
                                    className="px-2 py-1.5 text-[10px] font-extrabold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition duration-150 cursor-pointer disabled:opacity-50"
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Custom Expiry Date picker - System Admin Only */}
                          {isSystemAdmin && user.role !== 'admin' && (
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-bold text-slate-400">ວັນໝົດອາຍຸ (Custom Expiration)</span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="date"
                                  disabled={updatingUserId === user.uid}
                                  value={user.expiresAt ? user.expiresAt.substring(0, 10) : ''}
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      const date = new Date(e.target.value);
                                      date.setHours(23, 59, 59, 999);
                                      handleUpdateUser(user.uid, { expiresAt: date.toISOString() });
                                    } else {
                                      handleUpdateUser(user.uid, { expiresAt: null });
                                    }
                                  }}
                                  className="text-[10px] font-semibold text-slate-600 border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-red-500 bg-white cursor-pointer"
                                />
                                {user.expiresAt && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateUser(user.uid, { expiresAt: null })}
                                    className="text-[10px] font-bold text-red-500 hover:text-red-700 cursor-pointer px-1"
                                    title="ຍົກເລີກການຈຳກັດເວລາ"
                                  >
                                    ຍົກເລີກ
                                  </button>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Delete User Button */}
                          <div className="flex flex-col gap-1 justify-end">
                            <button
                              type="button"
                              disabled={updatingUserId === user.uid}
                              onClick={() => setDeletingUser(user)}
                              className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 rounded-lg transition duration-150 cursor-pointer flex items-center space-x-1 shadow-2xs self-end mt-auto"
                              title="ລົບຜູ້ໃຊ້ງານນີ້ອອກຈາກລະບົບ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{isSystemAdmin ? 'ລົບຜູ້ໃຊ້ງານ' : 'ລົບພະນັກງານ'}</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-[11px] font-extrabold text-slate-400 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-100">
                          ບັນຊີຂອງທ່ານເອງ (ບໍ່ສາມາດປ່ຽນແປງໄດ້)
                        </div>
                      )}

                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Guide Card */}
      <div className="p-5 bg-gradient-to-r from-red-50 to-amber-50 rounded-2xl border border-red-100 flex gap-3.5">
        <Sparkles className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-xs font-bold text-red-950">ລະບົບກວດສອບເວລາ ແລະ ກຳນົດສິດ (Permissions) ເຮັດວຽກແນວໃດ?</h4>
          <p className="text-[11px] text-red-800 leading-relaxed font-medium">
            1. <strong>ເພີ່ມຜູ້ໃຊ້ໃໝ່:</strong> ສາມາດເພີ່ມ User ໃໝ່ ແລະ ກຳນົດສິດການເຂົ້າເຖິງແຕ່ລະເມນູໄດ້ຕາມຕ້ອງການ.<br />
            2. <strong>ກຳນົດສິດ (Permissions):</strong> Admin ສາມາດຕິກເລືອກ ຫຼື ຍົກເລີກສິດການເຂົ້າເຖິງແຕ່ລະເມນູ (ເຊັ່ນ: ສ້າງອໍເດີ, ພິມໃບບິນ, ເບິ່ງລູກຄ້າ) ຂອງ User ໄດ້ທຸກເວລາ.<br />
            3. <strong>ໄລຍະເວລາທົດລອງ:</strong> ເມື່ອຜູ້ໃຊ້ໃໝ່ສະໝັກ ຫຼື ເພີ່ມເຂົ້າລະບົບ ເຂົາເຈົ້າຈະໄດ້ຮັບເວລາທົດລອງໃຊ້ງານຟຣີ (ເຊັ່ນ 30 ວັນ). ຖ້າໝົດອາຍຸ ລະບົບຈະແຈ້ງເຕືອນໃຫ້ຕິດຕໍ່ Admin.
          </p>
        </div>
      </div>

      {/* Out / Logout Button at bottom */}
      {onLogout && (
        <div className="pt-4 pb-6 flex justify-center">
          <button
            type="button"
            onClick={onLogout}
            className="w-full sm:w-auto px-8 py-3 bg-red-600 hover:bg-red-700 text-white font-bold text-sm rounded-xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center space-x-2 cursor-pointer border border-red-700"
          >
            <LogOut className="w-4 h-4 text-white" />
            <span>Out / ອອກຈາກລະບົບ</span>
          </button>
        </div>
      )}

      {/* Add New User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 pb-4 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center space-x-3 text-red-600">
                <div className="p-2.5 bg-red-100 rounded-2xl shrink-0">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {isSystemAdmin ? 'ເພີ່ມຜູ້ໃຊ້ງານໃໝ່ (Add New User)' : 'ເພີ່ມພະນັກງານໃໝ່ (Add Shop Staff)'}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {isSystemAdmin ? 'ສ້າງບັນຊີຜູ້ໃຊ້ງານ ແລະ ກຳນົດສິດການເຂົ້າເຖິງລະບົບ' : 'ສ້າງບັນຊີພະນັກງານປະຈຳຮ້ານ ແລະ ກຳນົດສິດການນຳໃຊ້'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body - Scrollable Form */}
            <form onSubmit={handleCreateNewUser} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 overflow-y-auto space-y-4 flex-1">
                {/* Display Name */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ຊື່ຜູ້ໃຊ້ງານ / ຊື່ພະນັກງານ (Display Name) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newDisplayName}
                    onChange={(e) => setNewDisplayName(e.target.value)}
                    placeholder="ຕົວຢ່າງ: ສົມຈິດ ວິໄລສັກ"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                  />
                </div>

                {/* Email / Username */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ອີເມວ ຫຼື ຊື່ເຂົ້າລະບົບ (Email/Username) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="somchit@gmail.com ຫຼື somchit"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium font-mono"
                  />
                </div>

                {/* Password */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">ລະຫັດຜ່ານ (Password)</label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="ລະຫັດຜ່ານເຂົ້າລະບົບ (ເລີ່ມຕົ້ນ 123456)"
                      className="w-full pl-3 pr-10 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-400">ລະຫັດຜ່ານເລີ່ມຕົ້ນແມ່ນ: <span className="font-mono font-bold text-slate-600">123456</span></p>
                </div>

                {/* Role & Expiration (Shown only to System Admins) */}
                {isSystemAdmin ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">ຕຳແໜ່ງ (Role)</label>
                      <select
                        value={newRole}
                        onChange={(e) => setNewRole(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-bold bg-white"
                      >
                        <option value="user">User (ຜູ້ໃຊ້ທົ່ວໄປ)</option>
                        <option value="admin">Admin (ຜູ້ດູແລລະບົບ)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-slate-700">ອາຍຸການໃຊ້ງານ (Trial/Time)</label>
                      <select
                        value={newExpiryOption}
                        onChange={(e) => setNewExpiryOption(e.target.value as any)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-bold bg-white"
                      >
                        <option value="30">30 ວັນ (ທົດລອງ)</option>
                        <option value="365">1 ປີ (365 ວັນ)</option>
                        <option value="unlimited">ຕະຫຼອດຊີບ (ບໍ່ຈຳກັດ)</option>
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-700">ຕຳແໜ່ງ (Role) & ອາຍຸການໃຊ້ງານ</label>
                    <div className="p-3 border border-indigo-100 bg-indigo-50/50 text-slate-800 rounded-2xl space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold flex-wrap gap-1">
                        <span className="text-indigo-950 font-extrabold">ພະນັກງານປະຈຳຮ້ານ (Shop Staff)</span>
                        <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full font-bold border border-indigo-200">
                          ອາຍຸການໃຊ້ງານ: ອີງຕາມອາຍຸຮ້ານ (Owner Account)
                        </span>
                      </div>
                      <p className="text-[10px] text-indigo-900/80 font-medium leading-relaxed">
                        * ອາຍຸການໃຊ້ງານຂອງພະນັກງານຈະຂຶ້ນກັບໄລຍະເວລາການໃຊ້ງານຂອງເຈົ້າຂອງຮ້ານ. ເມື່ອເຈົ້າຂອງຮ້ານໝົດອາຍຸ, ພະນັກງານຈະບໍ່ສາມາດເຂົ້າໃຊ້ງານໄດ້ ຈົນກວ່າເຈົ້າຂອງຮ້ານຈະຕໍ່ອາຍຸກັບ Admin.
                      </p>
                    </div>
                  </div>
                )}

                {/* Permission Checkboxes Section */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  {/* Special Sales Privacy Tip for Shop Owners */}
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">💡 ຄວບຄຸມການເຫັນຍອດຂາຍຂອງພະນັກງານ:</p>
                      <p className="text-[11px] text-amber-800 leading-relaxed font-medium">
                        ຖ້າທ່ານ <strong>uncheck / ຍົກເລີກສິດ "📊 ພາບລວມລະບົບ (Overview)"</strong>, ພະນັກງານຈະ <strong>ບໍ່ເຫັນຍອດຂາຍລວມ</strong>, ລາຍຮັບ ແລະ ສະຖິຕິການເງິນຂອງຮ້ານ.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Key className="w-3.5 h-3.5 text-indigo-600" />
                      <span>ກຳນົດສິດການເຂົ້າເຖິງ (Permissions)</span>
                    </label>
                    <div className="flex gap-2 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setNewPermissions(ALL_PERMISSIONS_LIST.map(p => p.id))}
                        className="text-indigo-600 hover:underline font-bold cursor-pointer"
                      >
                        ເລືອກທັງໝົດ
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setNewPermissions([])}
                        className="text-slate-500 hover:underline font-bold cursor-pointer"
                      >
                        ຍົກເລີກທັງໝົດ
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-48 overflow-y-auto">
                    {ALL_PERMISSIONS_LIST.map((perm) => {
                      const isChecked = newPermissions.includes(perm.id);
                      return (
                        <label
                          key={perm.id}
                          className={`flex items-start space-x-2.5 p-2 rounded-xl border transition-all cursor-pointer ${
                            isChecked 
                              ? 'bg-white border-indigo-300 shadow-2xs text-indigo-950 font-semibold' 
                              : 'bg-white/50 border-slate-200 text-slate-500 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setNewPermissions(prev => prev.filter(p => p !== perm.id));
                              } else {
                                setNewPermissions(prev => [...prev, perm.id]);
                              }
                            }}
                            className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="text-[11px] leading-tight">
                            <p className="font-bold">{perm.name}</p>
                            <p className="text-[10px] text-slate-400 font-normal">{perm.description}</p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end space-x-2 p-4 bg-slate-50/80 border-t border-slate-100 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  ຍົກເລີກ
                </button>
                <button
                  type="submit"
                  disabled={isSavingNewUser || !newDisplayName.trim() || !newEmail.trim()}
                  className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSavingNewUser ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>{isSavingNewUser ? 'ກຳລັງບັນທຶກ...' : (isSystemAdmin ? 'ບັນທຶກສ້າງ User ໃໝ່' : 'ບັນທຶກເພີ່ມພະນັກງານ')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Permissions Modal */}
      {editingPermissionsUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-3 sm:p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 pb-4 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center space-x-3 text-indigo-600">
                <div className="p-2.5 bg-indigo-100 rounded-2xl shrink-0">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    ກຳນົດສິດການເຂົ້າເຖິງ (Edit Permissions)
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    ຜູ້ໃຊ້: <strong className="text-slate-800">{editingPermissionsUser.displayName}</strong> ({editingPermissionsUser.email})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPermissionsUser(null)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="flex items-center justify-between bg-indigo-50/60 border border-indigo-100 rounded-2xl p-3">
                <div className="text-xs text-indigo-900">
                  <span className="font-bold">ເລືອກສິດການເຂົ້າເຖິງເມນູ:</span> {tempPermissions.length}/{ALL_PERMISSIONS_LIST.length} ເມນູ
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTempPermissions(ALL_PERMISSIONS_LIST.map(p => p.id))}
                    className="text-[11px] font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition-colors cursor-pointer"
                  >
                    ເລືອກທັງໝົດ
                  </button>
                  <button
                    type="button"
                    onClick={() => setTempPermissions([])}
                    className="text-[11px] font-bold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    ຍົກເລີກທັງໝົດ
                  </button>
                </div>
              </div>

              {/* Grid of Checkboxes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1">
                {ALL_PERMISSIONS_LIST.map((perm) => {
                  const isChecked = tempPermissions.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      onClick={() => handleTogglePermission(perm.id)}
                      className={`flex items-start space-x-3 p-3 rounded-2xl border transition-all cursor-pointer select-none ${
                        isChecked 
                          ? 'bg-indigo-50/80 border-indigo-400 shadow-2xs text-indigo-950 font-semibold' 
                          : 'bg-slate-50/60 border-slate-200 text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                        isChecked ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'
                      }`}>
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <div className="text-xs leading-tight space-y-0.5">
                        <p className="font-bold text-slate-800">{perm.name}</p>
                        <p className="text-[10px] text-slate-400 font-normal">{perm.description}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end space-x-2 p-4 bg-slate-50/80 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setEditingPermissionsUser(null)}
                className="px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                disabled={isSavingPermissions}
                onClick={handleSavePermissions}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingPermissions ? (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{isSavingPermissions ? 'ກຳລັງບັນທຶກ...' : 'ບັນທຶກສິດການເຂົ້າເຖິງ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      {deletingUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-100">
            <div className="flex items-center space-x-3 text-red-600">
              <div className="p-3 bg-red-100 rounded-2xl">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">ຢືນຢັນການລົບຜູ້ໃຊ້ງານ</h3>
                <p className="text-xs text-slate-500 font-medium">ການດຳເນີນການນີ້ບໍ່ສາມາດຍົກເລີກໄດ້</p>
              </div>
            </div>

            <div className="bg-red-50/60 border border-red-100 rounded-2xl p-4 text-xs text-red-900 space-y-1">
              <p className="font-bold">ທ່ານຕ້ອງການລົບຜູ້ໃຊ້ງານນີ້ແທ້ຫຼືບໍ່?</p>
              <p className="text-slate-700">ຊື່: <span className="font-bold text-slate-900">{deletingUser.displayName}</span></p>
              <p className="text-slate-700">Email: <span className="font-mono text-slate-900">{deletingUser.email}</span></p>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingUser(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                disabled={updatingUserId === deletingUser.uid}
                onClick={handleConfirmDeleteUser}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{updatingUserId === deletingUser.uid ? 'ກຳລັງລົບ...' : 'ຢືນຢັນລົບຜູ້ໃຊ້ງານ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
