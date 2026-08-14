import React, { useState } from 'react';
import { auth, isFirebaseConfigured } from '../firebase';
import { LogIn, ShieldAlert, User, Lock, UserPlus, Sparkles, Eye, EyeOff, CheckCircle2, Phone } from 'lucide-react';
import PrintechLogo from './PrintechLogo';

interface LoginProps {
  onLoginSuccess: (user: any) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Form inputs
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Handles normal Username/Email & Password Login or Register
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'forgot') {
      if (!username.trim()) {
        setError('ກະລຸນາປ້ອນ Email ຫຼື Username ຂອງທ່ານ');
        return;
      }

      setLoading(true);
      setError(null);
      setSuccess(null);

      try {
        const isEmail = username.includes('@');
        const email = isEmail ? username : `${username.toLowerCase()}@demo.com`;
        await auth.sendPasswordResetEmail(email);
        setSuccess(`ສົ່ງລິ້ງກູ້ຄືນລະຫັດຜ່ານໄປທີ່ ${email} ແລ້ວ! ກະລຸນາກວດສອບກ່ອງຈົດໝາຍ (Inbox/Spam) ຂອງທ່ານ.`);
      } catch (err: any) {
        console.error(err);
        setError(err?.message || 'ບໍ່ສາມາດສົ່ງລິ້ງກູ້ຄືນລະຫັດຜ່ານໄດ້, ກະລຸນາກວດສອບອີເມລອີກຄັ້ງ');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!username.trim() || !password.trim()) {
      setError('ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນ');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (mode === 'login') {
        const user = await auth.signInWithEmailAndPassword(username, password);
        onLoginSuccess(user);
      } else {
        if (!displayName.trim()) {
          setError('ກະລຸນາປ້ອນເບີໂທລະສັບ');
          return;
        }
        if (password.length < 3) {
          setError('ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 3 ຕົວອັກສອນ');
          return;
        }
        const user = await auth.signUpWithEmailAndPassword(username, password, displayName);
        setSuccess('ລົງທະບຽນສຳເລັດແລ້ວ! ກຳລັງເຂົ້າສູ່ລະບົບ...');
        setTimeout(() => {
          onLoginSuccess(user);
        }, 1200);
      }
    } catch (err: any) {
      console.error(err);
      const msg = err?.message || '';
      if (
        msg.includes('ຍັງບໍ່ໄດ້ລົງທະບຽນ') || 
        msg.includes('user-not-found') || 
        msg.includes('invalid-credential') ||
        msg.includes('not-found')
      ) {
        setError('ຊື່ຜູ້ໃຊ້ ຫຼື Email ນີ້ ຍັງບໍ່ໄດ້ລົງທະບຽນໃນລະບົບ! ກະລຸນາກົດປຸ່ມ "ລົງທະບຽນໃໝ່" ດ້ານເທິງກ່ອນເຂົ້າໃຊ້ງານ.');
      } else if (msg.includes('wrong-password') || msg.includes('ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ')) {
        setError('ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ! ກະລຸນາກວດສອບລະຫັດຜ່ານຂອງທ່ານອີກຄັ້ງ.');
      } else {
        setError(msg || 'ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານ ບໍ່ຖືກຕ້ອງ');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handles Instant Demo Mode
  const handleInstantDemo = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      if (isFirebaseConfigured) {
        // Sign in using a standard non-admin demo email and password instantly
        // This avoids any Google Sign-in popup and ensures they remain a normal user
        const user = await auth.signInWithEmailAndPassword('demo@demo.com', 'demo1234');
        onLoginSuccess(user);
      } else {
        // Local fallback
        const user = await auth.signInWithGoogle('demo@demo.com');
        onLoginSuccess(user);
      }
    } catch (err: any) {
      console.error(err);
      setError('ບໍ່ສາມາດເຂົ້າສູ່ໂໝດທົດລອງໄດ້');
    } finally {
      setLoading(false);
    }
  };

  // Handles Google Sign-In
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const user = await auth.signInWithGoogle();
      onLoginSuccess(user);
    } catch (err: any) {
      console.error(err);
      if (err?.code === 'auth/popup-blocked' || err?.message?.includes('popup-blocked') || err?.message?.includes('ບລັອກ')) {
        setError('ປັອບອັບ (Popup) ຖືກບລັອກໂດຍບຣາວເຊີ/iFrame. ກະລຸນາເຂົ້າສູ່ລະບົບດ້ວຍ Username/Email & ລະຫັດຜ່ານ ຫຼື ກົດ "ເຂົ້າສູ່ໂໝດທົດລອງ"');
      } else if (err?.code === 'auth/popup-closed-by-user' || err?.message?.includes('popup-closed-by-user')) {
        setError('ທ່ານໄດ້ອັດໜ້າຕ່າງລົງທະບຽນ/ເຂົ້າສູ່ລະບົບ Google ກ່ອນສຳເລັດ. ກະລຸນາລອງໃໝ່ ຫຼື ເຂົ້າສູ່ລະບົບດ້ວຍ Username/Email & ລະຫັດຜ່ານ.');
      } else {
        setError(err?.message || 'ບໍ່ສາມາດເຂົ້າສູ່ລະບົບດ້ວຍ Google ໄດ້');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        {/* Brand Header */}
        <div className="flex justify-center">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-amber-500 rounded-full blur opacity-25 group-hover:opacity-75 transition duration-1000 group-hover:duration-200"></div>
            <PrintechLogo className="relative w-24 h-24 shadow-xl rounded-full cursor-pointer transform hover:scale-105 transition-all duration-300" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900 tracking-tight">
          ລະບົບຈັດການອໍເດີລູກຄ້າ
        </h2>
        <p className="mt-2 text-center text-sm text-gray-500 font-medium">
          ຈັດການສິນຄ້າ, ອໍເດີ ແລະ ພິມໃບຕິດກ່ອງພັດສະດຸໃນບ່ອນດຽວ
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-100 rounded-3xl sm:px-10 border border-slate-100 space-y-6">
          
          {/* Custom Tabs */}
          <div className="flex bg-slate-50 p-1.5 rounded-xl gap-1 border border-slate-100">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setSuccess(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                mode === 'login'
                  ? 'bg-white text-red-600 shadow-xs border border-slate-200/50'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>ເຂົ້າສູ່ລະບົບ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setSuccess(null);
              }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center space-x-1.5 ${
                mode === 'register'
                  ? 'bg-white text-red-600 shadow-xs border border-slate-200/50'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>ລົງທະບຽນໃໝ່</span>
            </button>
          </div>

          {/* Error and Success states */}
          {error && (
            <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl">
              <div className="flex">
                <ShieldAlert className="h-5 h-5 text-red-500 shrink-0 mr-2.5" />
                <p className="text-xs text-red-700 font-bold leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          {success && (
            <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-r-xl">
              <div className="flex">
                <CheckCircle2 className="h-5 h-5 text-emerald-500 shrink-0 mr-2.5" />
                <p className="text-xs text-emerald-700 font-bold leading-relaxed">{success}</p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleAuthSubmit} className="space-y-4">
            
            {/* Username/Email Input */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-gray-700">
                {mode === 'forgot' ? 'ປ້ອນ Email ຫຼື Username' : (mode === 'login' ? 'ຊື່ເຂົ້າໃຊ້ງານ ຫຼື Email' : 'ຕັ້ງຊື່ເຂົ້າໃຊ້ງານ ຫຼື Email')} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <User className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium font-mono"
                  placeholder={mode === 'forgot' ? "ຕົວຢ່າງ: Souksamai907182@gmail.com" : (mode === 'login' ? "Username ຫຼື Email" : "ຕັ້ງຊື່ Username ຫຼື Email")}
                />
              </div>
            </div>

            {/* Password Input (Only when not in forgot mode) */}
            {mode !== 'forgot' && (
              <div className="space-y-1">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold text-gray-700">
                    {mode === 'login' ? 'ລະຫັດຜ່ານ' : 'ຕັ້ງລະຫັດຜ່ານ'} <span className="text-red-500">*</span>
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError(null);
                        setSuccess(null);
                      }}
                      className="text-[10px] font-bold text-red-600 hover:text-red-700 hover:underline cursor-pointer"
                    >
                      ລືມລະຫັດຜ່ານ?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full pl-9 pr-10 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium font-mono"
                    placeholder="••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Phone Number (Only during registration, placed below password) */}
            {mode === 'register' && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-700">
                  ເບີໂທລະສັບ <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    type="tel"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 font-medium font-mono"
                    placeholder="ຕົວຢ່າງ: 020 99874561"
                  />
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-xl shadow-md text-xs font-bold text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all cursor-pointer disabled:opacity-50"
            >
              {loading ? 'ກຳລັງປະມວນຜົນ...' : mode === 'forgot' ? 'ສົ່ງລິ້ງກູ້ຄືນລະຫັດຜ່ານ (Reset Password)' : mode === 'login' ? 'ເຂົ້າສູ່ລະບົບ (Login)' : 'ລົງທະບຽນໃໝ່ (Register)'}
            </button>

            {/* Google Sign-In Button */}
            {mode === 'login' && isFirebaseConfigured && (
              <div className="space-y-3 pt-1">
                <div className="relative flex py-1 items-center">
                  <div className="flex-grow border-t border-slate-100"></div>
                  <span className="flex-shrink mx-3 text-slate-400 text-[10px] uppercase font-bold tracking-wider">ຫຼື ເຂົ້າສູ່ລະບົບດ້ວຍ</span>
                  <div className="flex-grow border-t border-slate-100"></div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full flex justify-center items-center py-2.5 px-4 border border-slate-200 rounded-xl shadow-xs text-xs font-bold text-gray-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 transition-all cursor-pointer disabled:opacity-50 space-x-2"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
                    <g transform="matrix(1, 0, 0, 1, 0, 0)">
                      <path d="M21.35,11.1H12v2.7h5.38c-0.24,1.28 -0.96,2.37 -2.04,3.1v2.58h3.3c1.93,-1.78 3.04,-4.4 3.04,-7.4C21.68,11.75 21.56,11.4 21.35,11.1z" fill="#4285F4" />
                      <path d="M12,20.6c2.43,0 4.47,-0.8 5.96,-2.18l-3.3,-2.58c-0.91,0.61 -2.08,0.98 -3.3,0.98 -2.34,0 -4.33,-1.58 -5.04,-3.71h-3.4v2.66c1.49,2.96 4.54,4.83 7.74,4.83z" fill="#34A853" />
                      <path d="M6.96,13.11c-0.18,-0.54 -0.28,-1.11 -0.28,-1.7c0,-0.59 0.1,-1.16 0.28,-1.7V7.05h-3.4c-0.61,1.22 -0.96,2.59 -0.96,4.03s0.35,2.81 0.96,4.03l3.4,-2.66z" fill="#FBBC05" />
                      <path d="M12,6.13c1.32,0 2.51,0.45 3.44,1.35l2.58,-2.58C16.46,3.46 14.43,2.6 12,2.6c-3.2,0 -6.25,1.87 -7.74,4.83l3.4,2.66c0.71,-2.13 2.7,-3.71 5.04,-3.71z" fill="#EA4335" />
                    </g>
                  </svg>
                  <span>ເຂົ້າສູ່ລະບົບດ້ວຍ Google</span>
                </button>
              </div>
            )}

            {/* Back to Login Link for forgot mode */}
            {mode === 'forgot' && (
              <div className="text-center mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccess(null);
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer"
                >
                  ກັບຄືນໄປໜ້າເຂົ້າສູ່ລະບົບ (Back to Login)
                </button>
              </div>
            )}
          </form>

          {/* Separator */}
          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-100" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-white text-slate-400 font-semibold text-[10px] uppercase tracking-wider">ຫຼື ທົດລອງລະບົບທັນທີ</span>
            </div>
          </div>

          {/* Quick Demo Mode Box */}
          <div className="bg-red-50/50 border border-red-100/75 rounded-2xl p-4 space-y-3">
            <div className="flex items-start space-x-2.5">
              <div className="p-1.5 bg-red-500 text-white rounded-lg shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">ໂໝດທົດລອງລະບົບ (Instant Demo)</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  ເຂົ້າທົດສອບລະບົບທັນທີໃນຖານະຜູ້ໃຊ້ທົ່ວໄປ (Demo User) ໂດຍບໍ່ມີສິດເຂົ້າເຖິງການຈັດການຜູ້ໃຊ້ງານຂອງ Admin ເພື່ອຄວາມປອດໄພ.
                </p>
              </div>
            </div>
            
            <button
              type="button"
              onClick={handleInstantDemo}
              disabled={loading}
              className="w-full flex justify-center items-center py-2 px-4 border-2 border-red-500 rounded-xl text-xs font-extrabold text-red-600 bg-white hover:bg-red-50 transition-all cursor-pointer shadow-xs"
            >
              ເຂົ້າສູ່ໂໝດທົດລອງ (Demo Mode)
            </button>
          </div>

          {/* Footer Metadata */}
          <div className="text-center text-[10px] text-slate-400 font-medium space-y-1">
            <p>ໂທນສີແດງ-ຂາວ | ຟອນ Noto Sans Lao</p>
            <p className="font-mono text-[9px] text-slate-300">v1.1.0 • {isFirebaseConfigured ? 'Firebase Mode' : 'Local Sandbox Mode'}</p>
          </div>

        </div>
      </div>
    </div>
  );
}
