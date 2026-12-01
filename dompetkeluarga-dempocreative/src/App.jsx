import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Send,
  Users,
  PieChart,
  Home,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Check,
  CheckCircle2,
  X,
  ArrowLeft,
  Sparkles,
  Calendar,
  Target,
  ShieldCheck,
  Wifi,
  WifiOff,
  Copy,
  Download,
  LogOut,
  MessageCircle,
  Receipt,
  ShoppingBag,
  Clock,
  CreditCard,
  Smartphone,
  Banknote,
  Zap,
  Award,
  KeyRound,
  RefreshCw,
  UserPlus,
  ChevronRight,
  AlertCircle,
  ExternalLink,
  Code2,
} from 'lucide-react';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  addDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
  arrayUnion,
  writeBatch,
  increment,
  serverTimestamp,
} from 'firebase/firestore';
import {
  getFirebaseServices,
  getSavedFirebaseConfig,
  saveFirebaseConfig,
  clearFirebaseConfig,
} from './firebase';

// ============================================================================
// UTILITIES & CONSTANTS
// ============================================================================
const formatIDR = (num) => {
  const n = Number(num) || 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
};

const formatCompactIDR = (num) => {
  const n = Math.abs(Number(num) || 0);
  if (n >= 1_000_000_000) return `Rp${(n / 1_000_000_000).toFixed(1)}M`;
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(1)}jt`;
  if (n >= 1_000) return `Rp${Math.round(n / 1_000)}rb`;
  return `Rp${n}`;
};

const CATEGORIES = [
  { name: 'Belanja Dapur', color: '#2563EB' },
  { name: 'Tagihan & Listrik', color: '#0EA5E9' },
  { name: 'Makan & Jajan', color: '#6366F1' },
  { name: 'Transport & Bensin', color: '#0284C7' },
  { name: 'Anak & Pendidikan', color: '#14B8A6' },
  { name: 'Kesehatan', color: '#F59E0B' },
  { name: 'Gaji & Pemasukan', color: '#10B981' },
  { name: 'Lainnya', color: '#64748B' },
];

const QUICK_ACTIONS = [
  { title: 'Bensin Motor/Mobil', amount: 50000, category: 'Transport & Bensin', icon: '⛽' },
  { title: 'Makan Siang', amount: 45000, category: 'Makan & Jajan', icon: '🍱' },
  { title: 'Belanja Sayur & Lauk', amount: 85000, category: 'Belanja Dapur', icon: '🛒' },
  { title: 'Token Listrik / Pulsa', amount: 100000, category: 'Tagihan & Listrik', icon: '⚡' },
];

const SMART_PASTE_SAMPLES = [
  {
    label: 'QRIS BCA',
    text: 'Pembayaran QRIS Rp 68.500 di SUPERINDO PALEMBANG berhasil. Ref 9928172.',
  },
  {
    label: 'Transfer Mandiri',
    text: 'Transfer Rp 250.000 ke PLN TOKEN LISTRIK berhasil pada 01/12/2026.',
  },
  {
    label: 'GoPay',
    text: 'Kamu bayar Rp 32.000 pakai GoPay di KOPI KENANGAN. Saldo terpotong.',
  },
];

const WALLET_GRADIENTS = [
  'from-[#0B192C] via-[#1E3A8A] to-[#2563EB]',
  'from-[#0F172A] via-[#1D4ED8] to-[#0284C7]',
  'from-[#172554] via-[#1E40AF] to-[#3B82F6]',
  'from-[#0C4A6E] via-[#0369A1] to-[#0EA5E9]',
];

function parseSmartNotification(rawText) {
  const text = (rawText || '').trim();
  if (!text) return null;
  const amountMatch = text.match(/(?:rp\.?\s*|idr\s*)([\d.,]+)/i);
  let amount = 0;
  if (amountMatch) {
    const cleaned = amountMatch[1].replace(/\./g, '').replace(/,/g, '');
    amount = parseInt(cleaned, 10) || 0;
  }

  let title = 'Transaksi Otomatis';
  const merchantMatch = text.match(/(?:di|ke|merchant|pada)\s+([A-Z0-9\s&.-]{3,30})/i);
  if (merchantMatch) {
    title = merchantMatch[1]
      .replace(/berhasil.*$/i, '')
      .replace(/pada.*$/i, '')
      .trim();
  }

  const lower = text.toLowerCase();
  let type = 'expense';
  if (lower.includes('masuk') || lower.includes('gaji') || lower.includes('diterima') || lower.includes('top up')) {
    type = 'income';
  }

  let category = type === 'income' ? 'Gaji & Pemasukan' : 'Lainnya';
  if (lower.includes('superindo') || lower.includes('indomaret') || lower.includes('alfamart') || lower.includes('pasar')) {
    category = 'Belanja Dapur';
  } else if (lower.includes('pln') || lower.includes('listrik') || lower.includes('wifi') || lower.includes('pdam')) {
    category = 'Tagihan & Listrik';
  } else if (lower.includes('kopi') || lower.includes('makan') || lower.includes('resto') || lower.includes('gofood')) {
    category = 'Makan & Jajan';
  } else if (lower.includes('pertamina') || lower.includes('bensin') || lower.includes('grab') || lower.includes('gojek')) {
    category = 'Transport & Bensin';
  }

  return { amount, title, type, category };
}

function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `FAM-${code}`;
}

// ============================================================================
// DEMO SEED DATA (FOR LOCAL PREVIEW / OFFLINE TRIAL)
// ============================================================================
const DEMO_SEED = {
  householdCode: 'FAM-842K',
  members: [
    { uid: 'demo-suami', name: 'Suami', role: 'Suami', email: 'suami@keluarga.id' },
    { uid: 'demo-istri', name: 'Istri', role: 'Istri', email: 'istri@keluarga.id' },
  ],
  wallets: [
    {
      id: 'w1',
      name: 'Kas Bersama BCA',
      type: 'Bank',
      balance: 14850000,
      scope: 'shared',
      ownerUid: 'demo-suami',
      ownerRole: 'Suami',
      gradient: WALLET_GRADIENTS[0],
      last4: '4829',
    },
    {
      id: 'w2',
      name: 'Dompet Belanja GoPay',
      type: 'E-Wallet',
      balance: 1650000,
      scope: 'shared',
      ownerUid: 'demo-istri',
      ownerRole: 'Istri',
      gradient: WALLET_GRADIENTS[1],
      last4: '9012',
    },
    {
      id: 'w3',
      name: 'Pegangan Pribadi Suami',
      type: 'Bank',
      balance: 3200000,
      scope: 'private',
      ownerUid: 'demo-suami',
      ownerRole: 'Suami',
      gradient: WALLET_GRADIENTS[2],
      last4: '7741',
    },
    {
      id: 'w4',
      name: 'Pegangan Pribadi Istri',
      type: 'Bank',
      balance: 2950000,
      scope: 'private',
      ownerUid: 'demo-istri',
      ownerRole: 'Istri',
      gradient: WALLET_GRADIENTS[3],
      last4: '3318',
    },
  ],
  transactions: [
    {
      id: 't1',
      title: 'Gaji Bulanan Utama',
      amount: 12500000,
      type: 'income',
      category: 'Gaji & Pemasukan',
      walletId: 'w1',
      walletName: 'Kas Bersama BCA',
      scope: 'shared',
      ownerUid: 'demo-suami',
      ownerRole: 'Suami',
      date: '2026-12-01',
    },
    {
      id: 't2',
      title: 'Belanja Mingguan Superindo',
      amount: 640000,
      type: 'expense',
      category: 'Belanja Dapur',
      walletId: 'w1',
      walletName: 'Kas Bersama BCA',
      scope: 'shared',
      ownerUid: 'demo-istri',
      ownerRole: 'Istri',
      date: '2026-12-01',
    },
    {
      id: 't3',
      title: 'Token Listrik & WiFi Rumah',
      amount: 580000,
      type: 'expense',
      category: 'Tagihan & Listrik',
      walletId: 'w1',
      walletName: 'Kas Bersama BCA',
      scope: 'shared',
      ownerUid: 'demo-suami',
      ownerRole: 'Suami',
      date: '2026-11-29',
    },
    {
      id: 't4',
      title: 'Top Up Kas Belanja Harian',
      amount: 1000000,
      type: 'transfer',
      category: 'Mutasi Saldo',
      walletId: 'w1',
      walletName: 'Kas Bersama BCA',
      toWalletId: 'w2',
      toWalletName: 'Dompet Belanja GoPay',
      scope: 'shared',
      ownerUid: 'demo-suami',
      ownerRole: 'Suami',
      date: '2026-11-28',
    },
    {
      id: 't5',
      title: 'Makan Malam Keluarga',
      amount: 245000,
      type: 'expense',
      category: 'Makan & Jajan',
      walletId: 'w2',
      walletName: 'Dompet Belanja GoPay',
      scope: 'shared',
      ownerUid: 'demo-istri',
      ownerRole: 'Istri',
      date: '2026-11-27',
    },
  ],
  budgets: [
    { id: 'b1', category: 'Belanja Dapur', limit: 2500000, color: '#2563EB' },
    { id: 'b2', category: 'Tagihan & Listrik', limit: 1500000, color: '#0EA5E9' },
    { id: 'b3', category: 'Makan & Jajan', limit: 1200000, color: '#6366F1' },
    { id: 'b4', category: 'Transport & Bensin', limit: 1000000, color: '#0284C7' },
  ],
  bills: [
    { id: 'bill1', title: 'Internet Fiber Rumah', amount: 385000, dueDay: 10, paid: false },
    { id: 'bill2', title: 'Iuran Lingkungan & Air', amount: 175000, dueDay: 15, paid: false },
  ],
  goals: [
    {
      id: 'g1',
      title: 'Dana Darurat Keluarga (6x Pengeluaran)',
      target: 30000000,
      current: 18500000,
      deadline: 'Jun 2027',
      suamiContrib: 11000000,
      istriContrib: 7500000,
    },
    {
      id: 'g2',
      title: 'Liburan Keluarga Akhir Tahun',
      target: 8000000,
      current: 5200000,
      deadline: 'Des 2026',
      suamiContrib: 3000000,
      istriContrib: 2200000,
    },
  ],
  recurring: [
    {
      id: 'r1',
      title: 'Gaji Bulanan Suami',
      amount: 12500000,
      type: 'income',
      category: 'Gaji & Pemasukan',
      walletId: 'w1',
      dayOfMonth: 1,
      active: true,
    },
    {
      id: 'r2',
      title: 'Tagihan WiFi Rumah',
      amount: 385000,
      type: 'expense',
      category: 'Tagihan & Listrik',
      walletId: 'w1',
      dayOfMonth: 10,
      active: true,
    },
  ],
  messages: [
    {
      id: 'm1',
      senderUid: 'demo-suami',
      senderRole: 'Suami',
      senderName: 'Suami',
      text: 'Sayang, saldo Kas Bersama bulan ini sudah masuk ya. Silakan dipakai untuk kebutuhan dapur & bulanan.',
      time: '08:15',
      type: 'text',
    },
    {
      id: 'm2',
      senderUid: 'demo-istri',
      senderRole: 'Istri',
      senderName: 'Istri',
      text: 'Siap Mas, barusan aku catat belanja sayur & lauk mingguan. Sekalian mau minta persetujuan beli Air Fryer hemat listrik ya.',
      time: '09:30',
      type: 'text',
    },
    {
      id: 'm3',
      senderUid: 'demo-istri',
      senderRole: 'Istri',
      senderName: 'Istri',
      text: 'Pengajuan Pembelian Rumah Tangga',
      time: '09:31',
      type: 'approval',
      approvalData: {
        item: 'Air Fryer Low Watt 4L',
        amount: 650000,
        category: 'Belanja Dapur',
        walletId: 'w1',
        status: 'pending',
      },
    },
  ],
};

// ============================================================================
// ERROR BOUNDARY
// ============================================================================
class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || 'Terjadi kesalahan tampilan.' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F3F6FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-xl border border-slate-200 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Memulihkan Tampilan</h2>
            <p className="text-xs text-slate-500 mt-1 mb-4">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-2xl bg-[#0B192C] text-white text-sm font-semibold"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// FIREBASE SETUP & AUTH ONBOARDING SCREEN
// ============================================================================
function AuthAndSetupScreen({ onEnterDemo, onFirebaseReady }) {
  const [fbConfig, setFbConfig] = useState(() => getSavedFirebaseConfig());
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [rawJsonInput, setRawJsonInput] = useState('');
  const [configError, setConfigError] = useState('');

  // Auth form states
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [selectedRole, setSelectedRole] = useState('Suami');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const handleSaveConfig = () => {
    setConfigError('');
    try {
      let cleaned = rawJsonInput.trim();
      // Support pasting full JS snippet `const firebaseConfig = { ... };`
      const braceStart = cleaned.indexOf('{');
      const braceEnd = cleaned.lastIndexOf('}');
      if (braceStart !== -1 && braceEnd !== -1) {
        cleaned = cleaned.slice(braceStart, braceEnd + 1);
      }
      // Convert unquoted JS object keys to valid JSON keys
      cleaned = cleaned
        .replace(/(['"])?([a-zA-Z0-9_]+)(['"])?\s*:/g, '"$2":')
        .replace(/'/g, '"')
        .replace(/,\s*}/g, '}');
      const parsed = JSON.parse(cleaned);
      if (!parsed.apiKey || !parsed.projectId) {
        setConfigError('Pastikan apiKey dan projectId tercantum di konfigurasi Firebase.');
        return;
      }
      saveFirebaseConfig(parsed);
      setFbConfig(parsed);
      setShowConfigModal(false);
      onFirebaseReady();
    } catch {
      setConfigError('Format konfigurasi tidak dikenali. Tempel objek { apiKey: "...", projectId: "..." } dari Firebase Console.');
    }
  };

  const handleGoogleLogin = async () => {
    const services = getFirebaseServices();
    if (!services) {
      setShowConfigModal(true);
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      localStorage.setItem('dk_pending_role', selectedRole);
      await signInWithPopup(services.auth, services.googleProvider);
    } catch (err) {
      setAuthError(err?.message || 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    const services = getFirebaseServices();
    if (!services) {
      setShowConfigModal(true);
      return;
    }
    setAuthLoading(true);
    setAuthError('');
    try {
      localStorage.setItem('dk_pending_role', selectedRole);
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(services.auth, email, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
      } else {
        await signInWithEmailAndPassword(services.auth, email, password);
      }
    } catch (err) {
      setAuthError(err?.message || 'Autentikasi gagal. Periksa email dan kata sandi Anda.');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] flex flex-col justify-between p-5">
      <div className="max-w-md w-full mx-auto my-auto space-y-5">
        {/* Brand Header */}
        <div className="bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] rounded-[28px] p-6 text-white shadow-xl relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-sky-400/15 blur-xl" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-sky-200 mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
              <span>Sinkronisasi Pasangan Real-Time</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">DompetKeluarga</h1>
            <p className="text-xs text-blue-100/85 mt-1.5 leading-relaxed">
              Kelola arus kas rumah tangga, dompet bersama maupun pribadi, target tabungan, hingga diskusi anggaran dalam satu aplikasi terpadu.
            </p>
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-sky-200/90">
              <span>Dikembangkan oleh <strong>dempocreative</strong></span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono">v4.0</span>
            </div>
          </div>
        </div>

        {/* Status Koneksi Cloud */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-2.5 h-2.5 rounded-full ${fbConfig ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {fbConfig ? `Terhubung ke Cloud (${fbConfig.projectId})` : 'Server Cloud Belum Dikonfigurasi'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {fbConfig
                    ? 'Siap login akun Suami & Istri secara real-time'
                    : 'Tempel kunci Firebase agar HP Suami & Istri saling terhubung'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition"
            >
              {fbConfig ? 'Ubah Kunci' : 'Atur Cloud'}
            </button>
          </div>

          {/* Role Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Peran Anda di Keluarga
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['Suami', 'Istri'].map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedRole(role)}
                  className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition flex items-center justify-center gap-2 ${
                    selectedRole === role
                      ? 'bg-[#0B192C] text-white border-[#0B192C] shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>{role === 'Suami' ? '👨' : '👩'}</span>
                  <span>Akun {role}</span>
                </button>
              ))}
            </div>
          </div>

          {fbConfig ? (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white text-xs font-bold shadow-md hover:opacity-95 transition flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4 text-sky-300" />
                <span>{authLoading ? 'Menghubungkan...' : `Masuk dengan Google sebagai ${selectedRole}`}</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="flex-shrink mx-3 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  atau gunakan email
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-2.5">
                {isRegister && (
                  <input
                    type="text"
                    required
                    placeholder="Nama Panggilan (misal: Mas Defri)"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
                  />
                )}
                <input
                  type="email"
                  required
                  placeholder="Alamat Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Kata Sandi (minimal 6 karakter)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
                />
                {authError && <p className="text-[11px] text-red-600 font-medium">{authError}</p>}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition"
                >
                  {isRegister ? 'Daftar Akun Baru' : 'Masuk dengan Email'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => setIsRegister(!isRegister)}
                className="w-full text-center text-[11px] text-blue-700 font-semibold"
              >
                {isRegister ? 'Sudah punya akun? Masuk di sini' : 'Belum punya akun? Daftar baru'}
              </button>
            </>
          ) : (
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowConfigModal(true)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white text-xs font-bold shadow-md flex items-center justify-center gap-2"
              >
                <Code2 className="w-4 h-4 text-sky-300" />
                <span>Tempel Kunci Firebase Sekarang</span>
              </button>
              <button
                type="button"
                onClick={onEnterDemo}
                className="w-full py-2.5 rounded-2xl bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200/70 transition"
              >
                Coba Mode Simulasi Lokal (Tanpa Server)
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400 mt-6">
        DompetKeluarga • Dikembangkan oleh <span className="font-semibold text-slate-600">dempocreative</span>
      </p>

      {/* Firebase Config Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Hubungkan Cloud Firebase</h3>
              <button
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Buka <strong>Firebase Console &gt; Project Settings &gt; Your Apps</strong>, lalu salin dan tempel objek{' '}
              <code className="bg-slate-100 px-1 py-0.5 rounded text-[11px]">firebaseConfig</code> di bawah ini:
            </p>
            <textarea
              rows={6}
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
              placeholder={`{\n  apiKey: "AIzaSy...",\n  authDomain: "proyek-anda.firebaseapp.com",\n  projectId: "proyek-anda",\n  storageBucket: "proyek-anda.appspot.com",\n  messagingSenderId: "123456789",\n  appId: "1:123456789:web:abcdef"\n}`}
              className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-[11px] focus:outline-none focus:border-blue-600"
            />
            {configError && <p className="text-[11px] text-red-600 font-medium">{configError}</p>}
            <div className="flex gap-2">
              {fbConfig && (
                <button
                  type="button"
                  onClick={() => {
                    clearFirebaseConfig();
                    setFbConfig(null);
                    setShowConfigModal(false);
                  }}
                  className="px-3 py-2.5 rounded-xl bg-red-50 text-red-600 text-xs font-semibold"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveConfig}
                className="flex-1 py-2.5 rounded-xl bg-[#0B192C] text-white text-xs font-bold"
              >
                Simpan & Aktifkan Cloud
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HOUSEHOLD PAIRING SCREEN (AFTER FIREBASE LOGIN)
// ============================================================================
function HouseholdPairingScreen({ user, onPaired, onLogout }) {
  const [mode, setMode] = useState('create');
  const [role, setRole] = useState(() => localStorage.getItem('dk_pending_role') || 'Suami');
  const [inviteInput, setInviteInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreateHousehold = async () => {
    const services = getFirebaseServices();
    if (!services) return;
    setLoading(true);
    setError('');
    try {
      const code = generateInviteCode();
      const displayName = user.displayName || user.email?.split('@')[0] || role;
      const householdRef = doc(services.db, 'households', code);

      await setDoc(householdRef, {
        code,
        createdAt: serverTimestamp(),
        members: [user.uid],
        memberProfiles: {
          [user.uid]: {
            uid: user.uid,
            name: displayName,
            role,
            email: user.email || '',
          },
        },
        bills: [
          { id: 'bill1', title: 'Internet Fiber Rumah', amount: 385000, dueDay: 10, paid: false },
          { id: 'bill2', title: 'Listrik & Air Bulanan', amount: 450000, dueDay: 20, paid: false },
        ],
      });

      // Seed initial starter wallet & welcome chat
      await addDoc(collection(services.db, 'households', code, 'wallets'), {
        name: 'Kas Bersama Keluarga',
        type: 'Bank',
        balance: 0,
        scope: 'shared',
        ownerUid: user.uid,
        ownerRole: role,
        gradient: WALLET_GRADIENTS[0],
        last4: '1001',
      });

      await addDoc(collection(services.db, 'households', code, 'budgets'), {
        category: 'Belanja Dapur',
        limit: 2500000,
        color: '#2563EB',
      });

      await addDoc(collection(services.db, 'households', code, 'messages'), {
        senderUid: user.uid,
        senderRole: role,
        senderName: displayName,
        text: `Ruang keluarga ${code} berhasil dibuat! Bagikan kode ini ke pasangan untuk mulai sinkronisasi.`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        createdAt: serverTimestamp(),
        type: 'text',
      });

      await setDoc(doc(services.db, 'users', user.uid), {
        householdId: code,
        role,
        name: displayName,
        email: user.email || '',
      });

      onPaired(code, role, displayName);
    } catch (err) {
      setError(err?.message || 'Gagal membuat ruang keluarga.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinHousehold = async (e) => {
    e.preventDefault();
    const services = getFirebaseServices();
    if (!services) return;
    const code = inviteInput.trim().toUpperCase();
    if (!code) return;
    setLoading(true);
    setError('');
    try {
      const householdRef = doc(services.db, 'households', code);
      const snap = await getDoc(householdRef);
      if (!snap.exists()) {
        setError('Kode keluarga tidak ditemukan. Periksa kembali kode dari pasangan Anda.');
        setLoading(false);
        return;
      }

      const displayName = user.displayName || user.email?.split('@')[0] || role;
      await updateDoc(householdRef, {
        members: arrayUnion(user.uid),
        [`memberProfiles.${user.uid}`]: {
          uid: user.uid,
          name: displayName,
          role,
          email: user.email || '',
        },
      });

      await addDoc(collection(services.db, 'households', code, 'messages'), {
        senderUid: user.uid,
        senderRole: role,
        senderName: displayName,
        text: `${displayName} (${role}) telah bergabung ke ruang keluarga!`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        createdAt: serverTimestamp(),
        type: 'text',
      });

      await setDoc(doc(services.db, 'users', user.uid), {
        householdId: code,
        role,
        name: displayName,
        email: user.email || '',
      });

      onPaired(code, role, displayName);
    } catch (err) {
      setError(err?.message || 'Gagal bergabung ke ruang keluarga.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FB] flex items-center justify-center p-5">
      <div className="max-w-md w-full bg-white rounded-[28px] p-6 shadow-xl border border-slate-200/80 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider">Langkah Terakhir</span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">Koneksikan Pasangan</h2>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-slate-100 text-slate-500 hover:text-red-600"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 leading-relaxed">
          Halo <strong>{user.displayName || user.email}</strong>! Pilih peran Anda lalu buat ruang keluarga baru atau masukkan kode undangan dari pasangan.
        </p>

        <div className="grid grid-cols-2 gap-2">
          {['Suami', 'Istri'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                role === r
                  ? 'bg-[#0B192C] text-white border-[#0B192C]'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {r === 'Suami' ? '👨 Saya Suami' : '👩 Saya Istri'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'create' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Buat Ruang Baru
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'join' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
            }`}
          >
            Gabung Kode Pasangan
          </button>
        </div>

        {mode === 'create' ? (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 text-xs text-blue-900 leading-relaxed">
              Sistem akan membuat <strong>Kode Keluarga 6 Karakter</strong> unik yang bisa langsung Anda kirim ke WhatsApp pasangan.
            </div>
            {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
            <button
              type="button"
              disabled={loading}
              onClick={handleCreateHousehold}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white text-xs font-bold shadow-md"
            >
              {loading ? 'Menyiapkan Ruang...' : 'Buat Ruang Keluarga & Dapatkan Kode'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleJoinHousehold} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Masukkan Kode Undangan Pasangan
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: FAM-842K"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-sm font-bold tracking-widest uppercase focus:outline-none focus:border-blue-600"
              />
            </div>
            {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-2xl bg-blue-600 text-white text-xs font-bold shadow-md"
            >
              {loading ? 'Menghubungkan...' : 'Hubungkan dengan Pasangan'}
            </button>
          </form>
        )}

        <p className="text-center text-[11px] text-slate-400 pt-2">
          Dikembangkan oleh <strong>dempocreative</strong>
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================
function MainDompetKeluarga() {
  const [configVersion, setConfigVersion] = useState(0);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Firebase Auth & Household State
  const [fbUser, setFbUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [householdId, setHouseholdId] = useState(null);
  const [userRole, setUserRole] = useState('Suami');
  const [userName, setUserName] = useState('Suami');

  // Demo Switcher State (only used when isDemoMode === true)
  const [demoRole, setDemoRole] = useState('Suami');

  // Navigation & UI States
  const [activeTab, setActiveTab] = useState('beranda');
  const [planSubTab, setPlanSubTab] = useState('anggaran');
  const [showChat, setShowChat] = useState(false);
  const [hideBalances, setHideBalances] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toast, setToast] = useState(null);
  const [selectedSlice, setSelectedSlice] = useState(0);

  // Data States
  const [householdMeta, setHouseholdMeta] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [bills, setBills] = useState([]);
  const [goals, setGoals] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [messages, setMessages] = useState([]);
  const [lastReadCount, setLastReadCount] = useState(3);

  // Modals State
  const [showTxModal, setShowTxModal] = useState(false);
  const [txTab, setTxTab] = useState('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Belanja Dapur');
  const [txWalletId, setTxWalletId] = useState('');
  const [txToWalletId, setTxToWalletId] = useState('');
  const [txScope, setTxScope] = useState('shared');
  const [smartPasteText, setSmartPasteText] = useState('');

  const [showWalletModal, setShowWalletModal] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletType, setNewWalletType] = useState('Bank');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [newWalletScope, setNewWalletScope] = useState('shared');

  const [showGoalModal, setShowGoalModal] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalDeadline, setNewGoalDeadline] = useState('Des 2027');

  const [showGoalDepositModal, setShowGoalDepositModal] = useState(null);
  const [goalDepositAmount, setGoalDepositAmount] = useState('');
  const [goalDepositWalletId, setGoalDepositWalletId] = useState('');

  const [showBudgetModal, setShowBudgetModal] = useState(false);
  const [newBudgetCat, setNewBudgetCat] = useState('Kesehatan');
  const [newBudgetLimit, setNewBudgetLimit] = useState('');

  // Chat Input States
  const [chatText, setChatText] = useState('');
  const [showApprovalForm, setShowApprovalForm] = useState(false);
  const [approvalItem, setApprovalItem] = useState('');
  const [approvalAmount, setApprovalAmount] = useState('');
  const [approvalCategory, setApprovalCategory] = useState('Belanja Dapur');
  const chatEndRef = useRef(null);

  const triggerToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2800);
  };

  // Automatic Scroll-to-Top whenever changing tabs, sub-tabs, or opening chat
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab, planSubTab, showChat]);

  // Monitor browser online/offline status
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      setAuthChecking(false);
      return;
    }
    const unsub = onAuthStateChanged(services.auth, async (user) => {
      setFbUser(user);
      if (user) {
        try {
          const userDoc = await getDoc(doc(services.db, 'users', user.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setHouseholdId(data.householdId || null);
            setUserRole(data.role || 'Suami');
            setUserName(data.name || user.displayName || 'Pasangan');
          } else {
            setHouseholdId(null);
          }
        } catch {
          setHouseholdId(null);
        }
      } else {
        setHouseholdId(null);
      }
      setAuthChecking(false);
    });
    return () => unsub();
  }, [configVersion]);

  // Subscribe to Real-Time Cloud Firestore when paired
  useEffect(() => {
    if (isDemoMode || !fbUser || !householdId) return;
    const services = getFirebaseServices();
    if (!services) return;
    const db = services.db;

    const unsubHouse = onSnapshot(doc(db, 'households', householdId), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setHouseholdMeta(d);
        setBills(d.bills || []);
      }
    });

    const unsubWallets = onSnapshot(collection(db, 'households', householdId, 'wallets'), (snap) => {
      setWallets(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubTx = onSnapshot(
      query(collection(db, 'households', householdId, 'transactions'), orderBy('date', 'desc')),
      (snap) => {
        setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    const unsubBudgets = onSnapshot(collection(db, 'households', householdId, 'budgets'), (snap) => {
      setBudgets(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubGoals = onSnapshot(collection(db, 'households', householdId, 'goals'), (snap) => {
      setGoals(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubRec = onSnapshot(collection(db, 'households', householdId, 'recurring'), (snap) => {
      setRecurring(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });

    const unsubMsg = onSnapshot(
      query(collection(db, 'households', householdId, 'messages'), orderBy('createdAt', 'asc')),
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      }
    );

    return () => {
      unsubHouse();
      unsubWallets();
      unsubTx();
      unsubBudgets();
      unsubGoals();
      unsubRec();
      unsubMsg();
    };
  }, [isDemoMode, fbUser, householdId]);

  // Enter Demo Mode handler
  const handleEnterDemo = () => {
    setIsDemoMode(true);
    setHouseholdId(DEMO_SEED.householdCode);
    setHouseholdMeta({
      code: DEMO_SEED.householdCode,
      memberProfiles: {
        'demo-suami': DEMO_SEED.members[0],
        'demo-istri': DEMO_SEED.members[1],
      },
    });
    setWallets(DEMO_SEED.wallets);
    setTransactions(DEMO_SEED.transactions);
    setBudgets(DEMO_SEED.budgets);
    setBills(DEMO_SEED.bills);
    setGoals(DEMO_SEED.goals);
    setRecurring(DEMO_SEED.recurring);
    setMessages(DEMO_SEED.messages);
    setLastReadCount(DEMO_SEED.messages.length);
  };

  // Current active user context
  const activeRole = isDemoMode ? demoRole : userRole;
  const activeUid = isDemoMode ? (demoRole === 'Suami' ? 'demo-suami' : 'demo-istri') : fbUser?.uid || '';
  const activeDisplayName = isDemoMode ? demoRole : userName;

  // Visible Wallets & Transactions (Shared + Own Private)
  const visibleWallets = useMemo(
    () => wallets.filter((w) => w.scope === 'shared' || w.ownerUid === activeUid),
    [wallets, activeUid]
  );

  const visibleTransactions = useMemo(
    () => transactions.filter((t) => t.scope === 'shared' || t.ownerUid === activeUid),
    [transactions, activeUid]
  );

  // Set default selected wallet when modal opens
  useEffect(() => {
    if (visibleWallets.length > 0 && !txWalletId) {
      setTxWalletId(visibleWallets[0].id);
    }
    if (visibleWallets.length > 1 && !txToWalletId) {
      setTxToWalletId(visibleWallets[1].id);
    }
  }, [visibleWallets, txWalletId, txToWalletId]);

  // Financial Metrics
  const totalBalance = useMemo(
    () => visibleWallets.reduce((sum, w) => sum + (Number(w.balance) || 0), 0),
    [visibleWallets]
  );

  const sharedBalance = useMemo(
    () =>
      visibleWallets
        .filter((w) => w.scope === 'shared')
        .reduce((sum, w) => sum + (Number(w.balance) || 0), 0),
    [visibleWallets]
  );

  const privateBalance = useMemo(
    () =>
      visibleWallets
        .filter((w) => w.scope === 'private')
        .reduce((sum, w) => sum + (Number(w.balance) || 0), 0),
    [visibleWallets]
  );

  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    visibleTransactions.forEach((t) => {
      if (t.type === 'income') income += Number(t.amount) || 0;
      if (t.type === 'expense') expense += Number(t.amount) || 0;
    });
    const savingsRate = income > 0 ? Math.max(0, Math.round(((income - expense) / income) * 100)) : 0;
    return { income, expense, savingsRate };
  }, [visibleTransactions]);

  const categoryBreakdown = useMemo(() => {
    const map = {};
    visibleTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + (Number(t.amount) || 0);
      });
    const entries = Object.entries(map)
      .map(([name, amount]) => {
        const found = CATEGORIES.find((c) => c.name === name);
        return { name, amount, color: found ? found.color : '#2563EB' };
      })
      .sort((a, b) => b.amount - a.amount);
    return entries;
  }, [visibleTransactions]);

  const unreadCount = showChat ? 0 : Math.max(0, messages.length - lastReadCount);

  useEffect(() => {
    if (showChat) {
      setLastReadCount(messages.length);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    }
  }, [showChat, messages.length]);

  // ==========================================================================
  // CRUD OPERATIONS (SUPPORTS BOTH LIVE CLOUD FIRESTORE & DEMO MODE)
  // ==========================================================================
  const recordTransaction = async ({
    title,
    amount,
    type,
    category,
    walletId,
    toWalletId,
    scope,
  }) => {
    const numAmount = Number(amount);
    if (!title || numAmount <= 0 || !walletId) return;

    const srcWallet = wallets.find((w) => w.id === walletId);
    const dstWallet = type === 'transfer' ? wallets.find((w) => w.id === toWalletId) : null;
    if (!srcWallet) return;
    if (type === 'transfer' && (!dstWallet || dstWallet.id === srcWallet.id)) {
      triggerToast('Pilih dompet tujuan yang berbeda');
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const txPayload = {
      title,
      amount: numAmount,
      type,
      category: type === 'transfer' ? 'Mutasi Saldo' : category,
      walletId: srcWallet.id,
      walletName: srcWallet.name,
      toWalletId: dstWallet ? dstWallet.id : null,
      toWalletName: dstWallet ? dstWallet.name : null,
      scope: scope || srcWallet.scope || 'shared',
      ownerUid: activeUid,
      ownerRole: activeRole,
      ownerName: activeDisplayName,
      date: today,
    };

    if (isDemoMode) {
      const newTx = { id: `tx-${Date.now()}`, ...txPayload };
      setTransactions((prev) => [newTx, ...prev]);
      setWallets((prev) =>
        prev.map((w) => {
          if (w.id === srcWallet.id) {
            const delta = type === 'income' ? numAmount : -numAmount;
            return { ...w, balance: Math.max(0, w.balance + delta) };
          }
          if (type === 'transfer' && dstWallet && w.id === dstWallet.id) {
            return { ...w, balance: w.balance + numAmount };
          }
          return w;
        })
      );
      triggerToast(type === 'transfer' ? 'Transfer saldo berhasil dicatat' : 'Transaksi berhasil dicatat');
      return;
    }

    const services = getFirebaseServices();
    if (!services || !householdId) return;
    try {
      const batch = writeBatch(services.db);
      const txRef = doc(collection(services.db, 'households', householdId, 'transactions'));
      batch.set(txRef, { ...txPayload, createdAt: serverTimestamp() });

      const srcRef = doc(services.db, 'households', householdId, 'wallets', srcWallet.id);
      const delta = type === 'income' ? numAmount : -numAmount;
      batch.update(srcRef, { balance: increment(delta) });

      if (type === 'transfer' && dstWallet) {
        const dstRef = doc(services.db, 'households', householdId, 'wallets', dstWallet.id);
        batch.update(dstRef, { balance: increment(numAmount) });
      }
      await batch.commit();
      triggerToast('Tersinkronisasi ke Cloud Keluarga');
    } catch (err) {
      triggerToast('Gagal menyimpan transaksi');
    }
  };

  const handleTxFormSubmit = async (e) => {
    e.preventDefault();
    await recordTransaction({
      title: txTitle.trim(),
      amount: Number(txAmount),
      type: txTab,
      category: txCategory,
      walletId: txWalletId,
      toWalletId: txToWalletId,
      scope: txScope,
    });
    setTxTitle('');
    setTxAmount('');
    setSmartPasteText('');
    setShowTxModal(false);
  };

  const handleApplySmartPaste = (sampleText) => {
    const raw = sampleText !== undefined ? sampleText : smartPasteText;
    if (sampleText !== undefined) setSmartPasteText(sampleText);
    const parsed = parseSmartNotification(raw);
    if (!parsed || !parsed.amount) {
      triggerToast('Nominal tidak terdeteksi dari teks');
      return;
    }
    setTxTab(parsed.type);
    setTxTitle(parsed.title);
    setTxAmount(String(parsed.amount));
    setTxCategory(parsed.category);
    triggerToast('Data transaksi berhasil diekstrak!');
  };

  const handleCreateWallet = async (e) => {
    e.preventDefault();
    if (!newWalletName.trim()) return;
    const payload = {
      name: newWalletName.trim(),
      type: newWalletType,
      balance: Number(newWalletBalance) || 0,
      scope: newWalletScope,
      ownerUid: activeUid,
      ownerRole: activeRole,
      gradient: WALLET_GRADIENTS[wallets.length % WALLET_GRADIENTS.length],
      last4: String(Math.floor(1000 + Math.random() * 9000)),
    };

    if (isDemoMode) {
      setWallets((prev) => [...prev, { id: `w-${Date.now()}`, ...payload }]);
      triggerToast('Dompet baru ditambahkan');
    } else {
      const services = getFirebaseServices();
      await addDoc(collection(services.db, 'households', householdId, 'wallets'), payload);
      triggerToast('Dompet tersimpan di Cloud');
    }
    setNewWalletName('');
    setNewWalletBalance('');
    setShowWalletModal(false);
  };

  const handlePayBill = async (bill) => {
    if (bill.paid || visibleWallets.length === 0) return;
    const defaultWallet = visibleWallets.find((w) => w.scope === 'shared') || visibleWallets[0];
    await recordTransaction({
      title: `Bayar Tagihan: ${bill.title}`,
      amount: bill.amount,
      type: 'expense',
      category: 'Tagihan & Listrik',
      walletId: defaultWallet.id,
      scope: 'shared',
    });

    const updatedBills = bills.map((b) => (b.id === bill.id ? { ...b, paid: true } : b));
    if (isDemoMode) {
      setBills(updatedBills);
    } else {
      const services = getFirebaseServices();
      await updateDoc(doc(services.db, 'households', householdId), { bills: updatedBills });
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    if (!newGoalTitle.trim() || !newGoalTarget) return;
    const payload = {
      title: newGoalTitle.trim(),
      target: Number(newGoalTarget),
      current: 0,
      deadline: newGoalDeadline || 'Des 2027',
      suamiContrib: 0,
      istriContrib: 0,
    };
    if (isDemoMode) {
      setGoals((prev) => [...prev, { id: `g-${Date.now()}`, ...payload }]);
    } else {
      const services = getFirebaseServices();
      await addDoc(collection(services.db, 'households', householdId, 'goals'), payload);
    }
    setNewGoalTitle('');
    setNewGoalTarget('');
    setShowGoalModal(false);
    triggerToast('Target tabungan bersama dibuat');
  };

  const handleGoalDeposit = async (e) => {
    e.preventDefault();
    if (!showGoalDepositModal) return;
    const amt = Number(goalDepositAmount);
    const wId = goalDepositWalletId || visibleWallets[0]?.id;
    const srcWallet = wallets.find((w) => w.id === wId);
    if (!amt || amt <= 0 || !srcWallet) return;

    const goal = showGoalDepositModal;
    if (isDemoMode) {
      setGoals((prev) =>
        prev.map((g) =>
          g.id === goal.id
            ? {
                ...g,
                current: g.current + amt,
                suamiContrib: activeRole === 'Suami' ? g.suamiContrib + amt : g.suamiContrib,
                istriContrib: activeRole === 'Istri' ? g.istriContrib + amt : g.istriContrib,
              }
            : g
        )
      );
      setWallets((prev) =>
        prev.map((w) => (w.id === srcWallet.id ? { ...w, balance: Math.max(0, w.balance - amt) } : w))
      );
      setTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          title: `Setor Target: ${goal.title}`,
          amount: amt,
          type: 'transfer',
          category: 'Tabungan Impian',
          walletId: srcWallet.id,
          walletName: srcWallet.name,
          scope: 'shared',
          ownerUid: activeUid,
          ownerRole: activeRole,
          date: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ]);
    } else {
      const services = getFirebaseServices();
      const batch = writeBatch(services.db);
      const goalRef = doc(services.db, 'households', householdId, 'goals', goal.id);
      batch.update(goalRef, {
        current: increment(amt),
        ...(activeRole === 'Suami' ? { suamiContrib: increment(amt) } : { istriContrib: increment(amt) }),
      });
      const walletRef = doc(services.db, 'households', householdId, 'wallets', srcWallet.id);
      batch.update(walletRef, { balance: increment(-amt) });
      const txRef = doc(collection(services.db, 'households', householdId, 'transactions'));
      batch.set(txRef, {
        title: `Setor Target: ${goal.title}`,
        amount: amt,
        type: 'transfer',
        category: 'Tabungan Impian',
        walletId: srcWallet.id,
        walletName: srcWallet.name,
        scope: 'shared',
        ownerUid: activeUid,
        ownerRole: activeRole,
        date: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }
    setGoalDepositAmount('');
    setShowGoalDepositModal(null);
    triggerToast('Setoran tabungan berhasil dicatat!');
  };

  const handleAddBudget = async (e) => {
    e.preventDefault();
    if (!newBudgetLimit) return;
    const found = CATEGORIES.find((c) => c.name === newBudgetCat);
    const payload = {
      category: newBudgetCat,
      limit: Number(newBudgetLimit),
      color: found ? found.color : '#2563EB',
    };
    if (isDemoMode) {
      setBudgets((prev) => [...prev, { id: `b-${Date.now()}`, ...payload }]);
    } else {
      const services = getFirebaseServices();
      await addDoc(collection(services.db, 'households', householdId, 'budgets'), payload);
    }
    setNewBudgetLimit('');
    setShowBudgetModal(false);
    triggerToast('Pos anggaran ditambahkan');
  };

  const handleToggleRecurring = async (item) => {
    if (isDemoMode) {
      setRecurring((prev) => prev.map((r) => (r.id === item.id ? { ...r, active: !r.active } : r)));
    } else {
      const services = getFirebaseServices();
      await updateDoc(doc(services.db, 'households', householdId, 'recurring', item.id), {
        active: !item.active,
      });
    }
  };

  const handleRunRecurringNow = async (item) => {
    const targetWallet = visibleWallets.find((w) => w.id === item.walletId) || visibleWallets[0];
    if (!targetWallet) return;
    await recordTransaction({
      title: `${item.title} (Otomatis)`,
      amount: item.amount,
      type: item.type,
      category: item.category,
      walletId: targetWallet.id,
      scope: 'shared',
    });
  };

  // Chat Actions
  const sendChatMessage = async (payload) => {
    const base = {
      senderUid: activeUid,
      senderRole: activeRole,
      senderName: activeDisplayName,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      ...payload,
    };
    if (isDemoMode) {
      setMessages((prev) => [...prev, { id: `m-${Date.now()}`, ...base }]);
    } else {
      const services = getFirebaseServices();
      await addDoc(collection(services.db, 'households', householdId, 'messages'), {
        ...base,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleSendText = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const txt = chatText.trim();
    setChatText('');
    await sendChatMessage({ text: txt, type: 'text' });
  };

  const handleSendApprovalRequest = async (e) => {
    e.preventDefault();
    if (!approvalItem.trim() || !approvalAmount) return;
    const sharedW = visibleWallets.find((w) => w.scope === 'shared') || visibleWallets[0];
    await sendChatMessage({
      text: `Pengajuan Pembelian: ${approvalItem.trim()}`,
      type: 'approval',
      approvalData: {
        item: approvalItem.trim(),
        amount: Number(approvalAmount),
        category: approvalCategory,
        walletId: sharedW?.id || '',
        status: 'pending',
      },
    });
    setApprovalItem('');
    setApprovalAmount('');
    setShowApprovalForm(false);
  };

  const handleApprovePurchase = async (msg, approved) => {
    if (!msg.approvalData || msg.approvalData.status !== 'pending') return;
    const newStatus = approved ? 'approved' : 'rejected';

    if (approved) {
      const targetWallet =
        visibleWallets.find((w) => w.id === msg.approvalData.walletId) ||
        visibleWallets.find((w) => w.scope === 'shared') ||
        visibleWallets[0];
      if (targetWallet) {
        await recordTransaction({
          title: msg.approvalData.item,
          amount: msg.approvalData.amount,
          type: 'expense',
          category: msg.approvalData.category || 'Belanja Dapur',
          walletId: targetWallet.id,
          scope: 'shared',
        });
      }
    }

    if (isDemoMode) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id ? { ...m, approvalData: { ...m.approvalData, status: newStatus } } : m
        )
      );
    } else {
      const services = getFirebaseServices();
      await updateDoc(doc(services.db, 'households', householdId, 'messages', msg.id), {
        'approvalData.status': newStatus,
      });
    }
    triggerToast(approved ? 'Disetujui & saldo otomatis dicatat!' : 'Pengajuan ditolak');
  };

  const handleSendMonthlyWrapToChat = async () => {
    await sendChatMessage({
      text: 'Rapor Keuangan Keluarga Bulan Ini',
      type: 'wrap',
      wrapData: {
        income: monthlyStats.income,
        expense: monthlyStats.expense,
        savingsRate: monthlyStats.savingsRate,
        topCategory: categoryBreakdown[0]?.name || 'Belanja Dapur',
      },
    });
    setShowChat(true);
    triggerToast('Rapor bulanan dikirim ke obrolan pasangan');
  };

  const handleExportCSV = () => {
    const header = 'Tanggal,Judul,Jenis,Kategori,Dompet,Visibilitas,Pencatat,Nominal\n';
    const rows = visibleTransactions
      .map(
        (t) =>
          `${t.date},"${(t.title || '').replace(/"/g, '""')}",${t.type},"${t.category}","${t.walletName}",${t.scope},${t.ownerRole},${t.amount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Laporan-DompetKeluarga-${householdId || 'export'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    triggerToast('Laporan CSV berhasil diunduh');
  };

  const handleLogout = async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setHouseholdId(null);
      return;
    }
    const services = getFirebaseServices();
    if (services) {
      await signOut(services.auth);
    }
  };

  // ==========================================================================
  // RENDER GATES (AUTH -> PAIRING -> MAIN APP)
  // ==========================================================================
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#0B192C] text-white flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-sky-400/30 flex items-center justify-center animate-pulse mb-3">
          <Wallet className="w-6 h-6 text-sky-300" />
        </div>
        <p className="text-sm font-bold tracking-wide">DompetKeluarga</p>
        <p className="text-[11px] text-sky-300/80 mt-1">Memuat sesi keluarga...</p>
      </div>
    );
  }

  if (!isDemoMode && !fbUser) {
    return (
      <AuthAndSetupScreen
        onEnterDemo={handleEnterDemo}
        onFirebaseReady={() => setConfigVersion((v) => v + 1)}
      />
    );
  }

  if (!isDemoMode && fbUser && !householdId) {
    return (
      <HouseholdPairingScreen
        user={fbUser}
        onPaired={(code, role, name) => {
          setHouseholdId(code);
          setUserRole(role);
          setUserName(name);
        }}
        onLogout={handleLogout}
      />
    );
  }

  const memberList = householdMeta?.memberProfiles
    ? Object.values(householdMeta.memberProfiles)
    : DEMO_SEED.members;

  // ==========================================================================
  // FULL-SCREEN COUPLE CHAT VIEW
  // ==========================================================================
  if (showChat) {
    return (
      <div className="min-h-screen bg-[#F3F6FB] flex flex-col max-w-md mx-auto shadow-2xl">
        {/* Chat Top Bar */}
        <div className="sticky top-0 z-30 bg-[#0B192C] text-white px-4 py-3.5 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowChat(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 transition"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold">Obrolan Keuangan</h2>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-mono">
                  {householdId}
                </span>
              </div>
              <p className="text-[11px] text-blue-200/80">
                Diskusi anggaran & persetujuan belanja pasangan
              </p>
            </div>
          </div>

          {isDemoMode && (
            <button
              onClick={() => setDemoRole(demoRole === 'Suami' ? 'Istri' : 'Suami')}
              className="px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/30 text-[11px] font-bold text-sky-200"
            >
              {demoRole === 'Suami' ? '👨 Suami' : '👩 Istri'}
            </button>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-4 space-y-3 overflow-y-auto pb-36">
          {messages.map((msg) => {
            const isMine = msg.senderUid === activeUid || msg.senderRole === activeRole;
            const appr = msg.approvalData;
            const wrap = msg.wrapData;

            return (
              <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] text-slate-400 mb-1 px-1">
                  {msg.senderRole === 'Suami' ? '👨' : '👩'} {msg.senderName || msg.senderRole} • {msg.time}
                </span>

                {msg.type === 'approval' && appr ? (
                  <div className="max-w-[85%] w-72 rounded-3xl bg-white border border-blue-200 shadow-sm overflow-hidden">
                    <div className="bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] px-4 py-2.5 text-white flex items-center justify-between">
                      <span className="text-[11px] font-bold flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5 text-sky-300" />
                        Izin Belanja Pasangan
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          appr.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : appr.status === 'rejected'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-400/20 text-amber-200'
                        }`}
                      >
                        {appr.status === 'approved'
                          ? 'Disetujui'
                          : appr.status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu'}
                      </span>
                    </div>
                    <div className="p-4 space-y-2.5">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{appr.item}</p>
                        <p className="text-[11px] text-slate-500">{appr.category}</p>
                      </div>
                      <p className="text-base font-extrabold font-mono text-blue-700 tabular-nums">
                        {formatIDR(appr.amount)}
                      </p>
                      {appr.status === 'pending' && !isMine && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            onClick={() => handleApprovePurchase(msg, false)}
                            className="py-2 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Tolak
                          </button>
                          <button
                            onClick={() => handleApprovePurchase(msg, true)}
                            className="py-2 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm"
                          >
                            <Check className="w-3.5 h-3.5" /> Setuju & Catat
                          </button>
                        </div>
                      )}
                      {appr.status === 'pending' && isMine && (
                        <p className="text-[11px] text-amber-600 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Menunggu persetujuan pasangan...
                        </p>
                      )}
                    </div>
                  </div>
                ) : msg.type === 'wrap' && wrap ? (
                  <div className="max-w-[85%] w-72 rounded-3xl bg-gradient-to-br from-[#0B192C] to-[#1E3A8A] text-white p-4 shadow-md space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-sky-300">Rapor Bulanan Keluarga</span>
                      <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono">
                        Tabungan {wrap.savingsRate}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                      <div className="bg-white/10 rounded-xl p-2">
                        <p className="text-[10px] text-blue-200">Pemasukan</p>
                        <p className="font-mono font-bold text-emerald-300 tabular-nums">
                          {formatCompactIDR(wrap.income)}
                        </p>
                      </div>
                      <div className="bg-white/10 rounded-xl p-2">
                        <p className="text-[10px] text-blue-200">Pengeluaran</p>
                        <p className="font-mono font-bold text-rose-300 tabular-nums">
                          {formatCompactIDR(wrap.expense)}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-blue-100">
                      Pos terbesar: <strong>{wrap.topCategory}</strong>
                    </p>
                  </div>
                ) : (
                  <div
                    className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                      isMine
                        ? 'bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white rounded-br-sm'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={chatEndRef} />
        </div>

        {/* Approval Request Drawer */}
        {showApprovalForm && (
          <form
            onSubmit={handleSendApprovalRequest}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-white rounded-3xl p-4 shadow-2xl border border-blue-200 z-40 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">Minta Izin Belanja ke Pasangan</span>
              <button
                type="button"
                onClick={() => setShowApprovalForm(false)}
                className="p-1 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Nama barang / kebutuhan (misal: Blender Dapur)"
              value={approvalItem}
              onChange={(e) => setApprovalItem(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                placeholder="Nominal (Rp)"
                value={approvalAmount}
                onChange={(e) => setApprovalAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono"
              />
              <select
                value={approvalCategory}
                onChange={(e) => setApprovalCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                {CATEGORIES.filter((c) => c.name !== 'Gaji & Pemasukan').map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
            >
              Kirim Kartu Persetujuan
            </button>
          </form>
        )}

        {/* Chat Input Dock */}
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-slate-200 p-3 space-y-2 z-30">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setShowApprovalForm(!showApprovalForm)}
              className="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center gap-1"
            >
              <ShoppingBag className="w-3 h-3" /> Minta Izin Belanja
            </button>
            {['Sudah kubayar ya 👍', 'Oke setuju sayang', 'Cek saldo kas dulu'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendChatMessage({ text: chip, type: 'text' })}
                className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium hover:bg-slate-200"
              >
                {chip}
              </button>
            ))}
          </div>
          <form onSubmit={handleSendText} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Tulis pesan untuk pasangan..."
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="p-2.5 rounded-2xl bg-[#0B192C] text-white hover:bg-blue-900 transition"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // MAIN TABBED APPLICATION
  // ==========================================================================
  const totalExpensesForDonut = categoryBreakdown.reduce((s, c) => s + c.amount, 0) || 1;
  let cumulativePercent = 0;

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-slate-900 pb-28 max-w-md mx-auto relative shadow-2xl">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#0B192C] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-sky-400/30 text-xs font-semibold flex items-center gap-2 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-[#F3F6FB]/90 backdrop-blur-md px-4 pt-3.5 pb-2.5 border-b border-slate-200/60">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-[#0B192C]">
                DompetKeluarga
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-blue-100 text-blue-800 text-[9px] font-bold">
                by dempocreative
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                {isOnline ? (
                  <Wifi className="w-3 h-3 text-emerald-600" />
                ) : (
                  <WifiOff className="w-3 h-3 text-amber-500" />
                )}
                {isDemoMode ? 'Simulasi Lokal' : `Cloud • ${householdId}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Demo Role Switcher if in Demo Mode */}
            {isDemoMode && (
              <button
                onClick={() => setDemoRole(demoRole === 'Suami' ? 'Istri' : 'Suami')}
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 shadow-sm text-[11px] font-bold text-slate-800 flex items-center gap-1"
                title="Ganti simulasi akun"
              >
                <span>{demoRole === 'Suami' ? '👨' : '👩'}</span>
                <span>{demoRole}</span>
              </button>
            )}

            {/* Chat Button in Top Right */}
            <button
              onClick={() => setShowChat(true)}
              className="relative p-2.5 rounded-2xl bg-[#0B192C] text-white shadow-md hover:bg-blue-900 transition"
              title="Obrolan Pasangan"
            >
              <MessageCircle className="w-4 h-4 text-sky-300" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* TAB 1: BERANDA                                                       */}
      {/* ==================================================================== */}
      {activeTab === 'beranda' && (
        <main className="p-4 space-y-5">
          {/* Hero Obsidian-Navy Vault Card */}
          <section className="rounded-[28px] bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] p-5 text-white shadow-xl relative overflow-hidden">
            <svg
              className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
              viewBox="0 0 400 220"
              fill="none"
            >
              <circle cx="340" cy="30" r="120" stroke="#38BDF8" strokeWidth="1.5" />
              <circle cx="340" cy="30" r="85" stroke="#93C5FD" strokeWidth="1" />
              <path d="M0 175 Q 130 120 260 175 T 420 155" stroke="#38BDF8" strokeWidth="1.5" />
            </svg>

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-sky-200/80 font-semibold">
                    Total Kekayaan Terlihat ({activeRole})
                  </p>
                  <div className="flex items-center gap-2.5 mt-1">
                    <h1 className="text-2xl font-extrabold font-mono tracking-tight tabular-nums">
                      {hideBalances ? 'Rp ••••••••' : formatIDR(totalBalance)}
                    </h1>
                    <button
                      onClick={() => setHideBalances(!hideBalances)}
                      className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200"
                    >
                      {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Shared vs Private Breakdown */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/10">
                  <p className="text-[10px] text-sky-200 font-medium">Kas Bersama (Shared)</p>
                  <p className="text-sm font-bold font-mono mt-0.5 tabular-nums">
                    {hideBalances ? 'Rp ••••••' : formatIDR(sharedBalance)}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/10">
                  <p className="text-[10px] text-sky-200 font-medium">Pegangan {activeRole}</p>
                  <p className="text-sm font-bold font-mono mt-0.5 tabular-nums">
                    {hideBalances ? 'Rp ••••••' : formatIDR(privateBalance)}
                  </p>
                </div>
              </div>

              {/* Monthly Cashflow Mini Summary */}
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-6 h-6 rounded-lg bg-emerald-400/20 flex items-center justify-center">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-300" />
                  </span>
                  <div>
                    <p className="text-[10px] text-blue-200">Masuk</p>
                    <p className="font-mono font-bold text-emerald-300 tabular-nums">
                      {hideBalances ? '••••' : formatCompactIDR(monthlyStats.income)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-6 h-6 rounded-lg bg-rose-400/20 flex items-center justify-center">
                    <TrendingDown className="w-3.5 h-3.5 text-rose-300" />
                  </span>
                  <div>
                    <p className="text-[10px] text-blue-200">Keluar</p>
                    <p className="font-mono font-bold text-rose-300 tabular-nums">
                      {hideBalances ? '••••' : formatCompactIDR(monthlyStats.expense)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-blue-200">Rasio Tabung</p>
                  <p className="font-mono font-bold text-sky-300">{monthlyStats.savingsRate}%</p>
                </div>
              </div>
            </div>
          </section>

          {/* 1-Tap Quick Actions */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Catat Kilat 1-Tap
              </h2>
              <button
                onClick={() => {
                  setTxTab('transfer');
                  setShowTxModal(true);
                }}
                className="text-[11px] font-bold text-blue-700 flex items-center gap-1"
              >
                <ArrowLeftRight className="w-3 h-3" /> Pindah Saldo
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.title}
                  onClick={() => {
                    const defaultW = visibleWallets.find((w) => w.scope === 'shared') || visibleWallets[0];
                    if (!defaultW) return;
                    recordTransaction({
                      title: qa.title,
                      amount: qa.amount,
                      type: 'expense',
                      category: qa.category,
                      walletId: defaultW.id,
                      scope: 'shared',
                    });
                  }}
                  className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm hover:border-blue-300 active:scale-[0.98] transition text-left flex items-center gap-2.5"
                >
                  <span className="text-lg">{qa.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 truncate">{qa.title}</p>
                    <p className="text-[11px] font-mono text-blue-600 font-semibold tabular-nums">
                      {formatCompactIDR(qa.amount)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Monthly Bills Reminder */}
          {bills.length > 0 && (
            <section className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  Pengingat Tagihan Bulanan
                </h2>
                <span className="text-[11px] font-semibold text-blue-600">
                  {bills.filter((b) => !b.paid).length} belum lunas
                </span>
              </div>
              <div className="space-y-2">
                {bills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-50 border border-slate-100"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{bill.title}</p>
                      <p className="text-[11px] text-slate-500">
                        Jatuh tempo tgl {bill.dueDay} •{' '}
                        <span className="font-mono font-semibold text-slate-700">
                          {formatIDR(bill.amount)}
                        </span>
                      </p>
                    </div>
                    {bill.paid ? (
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                        Lunas
                      </span>
                    ) : (
                      <button
                        onClick={() => handlePayBill(bill)}
                        className="px-3 py-1.5 rounded-xl bg-[#0B192C] text-white text-[11px] font-bold hover:bg-blue-900 transition"
                      >
                        Bayar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recent Family Activity Feed */}
          <section className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Aktivitas Keuangan Terbaru
              </h2>
              <button
                onClick={handleExportCSV}
                className="text-[11px] font-bold text-blue-700 flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> CSV
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {visibleTransactions.slice(0, 8).map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-emerald-50 text-emerald-600'
                          : tx.type === 'transfer'
                          ? 'bg-sky-50 text-sky-600'
                          : 'bg-blue-50 text-blue-700'
                      }`}
                    >
                      {tx.type === 'income' ? (
                        <TrendingUp className="w-4 h-4" />
                      ) : tx.type === 'transfer' ? (
                        <ArrowLeftRight className="w-4 h-4" />
                      ) : (
                        <Receipt className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{tx.title}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {tx.ownerRole === 'Suami' ? '👨' : '👩'} {tx.ownerRole} • {tx.walletName}
                        {tx.type === 'transfer' && tx.toWalletName ? ` → ${tx.toWalletName}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-xs font-extrabold font-mono tabular-nums ${
                        tx.type === 'income'
                          ? 'text-emerald-600'
                          : tx.type === 'transfer'
                          ? 'text-sky-600'
                          : 'text-slate-900'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                      {hideBalances ? '••••' : formatIDR(tx.amount)}
                    </p>
                    <p className="text-[10px] text-slate-400">{tx.date}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Developer Credit Footer */}
          <footer className="text-center pt-1 pb-2">
            <p className="text-[11px] text-slate-400">
              DompetKeluarga v4.0 • Dikembangkan oleh{' '}
              <span className="font-bold text-slate-600">dempocreative</span>
            </p>
          </footer>
        </main>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: DOMPET                                                        */}
      {/* ==================================================================== */}
      {activeTab === 'dompet' && (
        <main className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Dompet & Rekening</h2>
              <p className="text-xs text-slate-500">Pisahkan kas bersama & pegangan pribadi</p>
            </div>
            <button
              onClick={() => setShowWalletModal(true)}
              className="px-3 py-2 rounded-2xl bg-[#0B192C] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-sky-300" /> Dompet
            </button>
          </div>

          {/* Metallic Blue Cards */}
          <div className="space-y-3">
            {visibleWallets.map((w, idx) => (
              <div
                key={w.id}
                className={`rounded-[26px] bg-gradient-to-br ${
                  w.gradient || WALLET_GRADIENTS[idx % WALLET_GRADIENTS.length]
                } p-5 text-white shadow-lg relative overflow-hidden`}
              >
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                    {w.scope === 'shared' ? '👥 Kas Bersama' : `🔒 Pribadi ${w.ownerRole}`}
                  </span>
                  <span className="text-xs font-mono text-sky-200">•••• {w.last4 || '8821'}</span>
                </div>
                <div className="mt-4">
                  <p className="text-xs text-blue-100/80">{w.name}</p>
                  <p className="text-xl font-extrabold font-mono mt-0.5 tabular-nums">
                    {hideBalances ? 'Rp ••••••••' : formatIDR(w.balance)}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between">
                  <span className="text-[11px] text-sky-200 flex items-center gap-1">
                    {w.type === 'E-Wallet' ? (
                      <Smartphone className="w-3.5 h-3.5" />
                    ) : w.type === 'Cash' ? (
                      <Banknote className="w-3.5 h-3.5" />
                    ) : (
                      <CreditCard className="w-3.5 h-3.5" />
                    )}
                    {w.type}
                  </span>
                  <button
                    onClick={() => {
                      setTxTab('transfer');
                      setTxWalletId(w.id);
                      setShowTxModal(true);
                    }}
                    className="px-3 py-1 rounded-xl bg-white/15 hover:bg-white/25 text-[11px] font-bold flex items-center gap-1"
                  >
                    <ArrowLeftRight className="w-3 h-3" /> Pindah Saldo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </main>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: RENCANA & ANALITIK                                            */}
      {/* ==================================================================== */}
      {activeTab === 'rencana' && (
        <main className="p-4 space-y-4">
          {/* Sub-tabs */}
          <div className="grid grid-cols-4 p-1 bg-white rounded-2xl border border-slate-200/80 shadow-sm">
            {[
              { id: 'anggaran', label: 'Anggaran' },
              { id: 'impian', label: 'Target' },
              { id: 'rutin', label: 'Rutin' },
              { id: 'rapor', label: 'Rapor' },
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setPlanSubTab(st.id)}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  planSubTab === st.id
                    ? 'bg-[#0B192C] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* SUBTAB A: ANGGARAN */}
          {planSubTab === 'anggaran' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">Batas Anggaran Bulanan</h2>
                <button
                  onClick={() => setShowBudgetModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Tambah
                </button>
              </div>
              {budgets.map((b) => {
                const spent = visibleTransactions
                  .filter((t) => t.type === 'expense' && t.category === b.category)
                  .reduce((s, t) => s + (Number(t.amount) || 0), 0);
                const pct = Math.min(100, Math.round((spent / (b.limit || 1)) * 100));
                return (
                  <div
                    key={b.id}
                    className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{b.category}</span>
                      <span className="text-xs font-mono font-bold text-blue-700">{pct}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>Terpakai: {formatIDR(spent)}</span>
                      <span>Batas: {formatIDR(b.limit)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SUBTAB B: TARGET IMPIAN (SINKING FUNDS) */}
          {planSubTab === 'impian' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900">Target Tabungan Bersama</h2>
                <button
                  onClick={() => setShowGoalModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#0B192C] text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-sky-300" /> Target Baru
                </button>
              </div>
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current / (g.target || 1)) * 100));
                return (
                  <div
                    key={g.id}
                    className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900">{g.title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">Target: {g.deadline}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 font-mono text-xs font-bold">
                        {pct}%
                      </span>
                    </div>

                    <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0B192C] to-[#2563EB]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-slate-900">{formatIDR(g.current)}</span>
                      <span className="text-slate-400">dari {formatIDR(g.target)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50">
                        <span className="text-slate-500">👨 Suami: </span>
                        <span className="font-mono font-bold text-slate-800">
                          {formatCompactIDR(g.suamiContrib)}
                        </span>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50">
                        <span className="text-slate-500">👩 Istri: </span>
                        <span className="font-mono font-bold text-slate-800">
                          {formatCompactIDR(g.istriContrib)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setShowGoalDepositModal(g);
                        setGoalDepositWalletId(visibleWallets[0]?.id || '');
                      }}
                      className="w-full py-2.5 rounded-2xl bg-blue-50 text-blue-700 text-xs font-bold hover:bg-blue-100 transition"
                    >
                      + Setor Tabungan Sekarang
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* SUBTAB C: JADWAL TRANSAKSI BERULANG */}
          {planSubTab === 'rutin' && (
            <div className="space-y-3">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">Jadwal Transaksi Rutin</h2>
                <p className="text-xs text-slate-500">Catat gaji & tagihan tetap tiap bulan sekali klik</p>
              </div>
              {recurring.map((r) => (
                <div
                  key={r.id}
                  className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{r.title}</span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-mono text-slate-600">
                        Tgl {r.dayOfMonth}
                      </span>
                    </div>
                    <p
                      className={`text-xs font-mono font-bold mt-1 tabular-nums ${
                        r.type === 'income' ? 'text-emerald-600' : 'text-blue-700'
                      }`}
                    >
                      {r.type === 'income' ? '+' : '-'}
                      {formatIDR(r.amount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleRecurring(r)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold ${
                        r.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {r.active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    <button
                      onClick={() => handleRunRecurringNow(r)}
                      className="px-3 py-1.5 rounded-xl bg-[#0B192C] text-white text-[11px] font-bold"
                    >
                      Catat
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* SUBTAB D: RAPOR BULANAN & DONUT CHART */}
          {planSubTab === 'rapor' && (
            <div className="space-y-4">
              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900">Komposisi Pengeluaran</h2>
                  <span className="text-xs font-mono font-bold text-blue-700">
                    {formatCompactIDR(monthlyStats.expense)}
                  </span>
                </div>

                {/* Interactive SVG Donut Chart */}
                <div className="flex items-center justify-center py-2">
                  <svg viewBox="0 0 120 120" className="w-44 h-44 -rotate-90">
                    {categoryBreakdown.map((slice, i) => {
                      const pct = slice.amount / totalExpensesForDonut;
                      const strokeDasharray = `${pct * 251.2} 251.2`;
                      const strokeDashoffset = -cumulativePercent * 251.2;
                      cumulativePercent += pct;
                      return (
                        <circle
                          key={slice.name}
                          cx="60"
                          cy="60"
                          r="40"
                          fill="transparent"
                          stroke={slice.color}
                          strokeWidth={selectedSlice === i ? '18' : '14'}
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          className="cursor-pointer transition-all"
                          onClick={() => setSelectedSlice(i)}
                        />
                      );
                    })}
                  </svg>
                </div>

                <div className="space-y-2">
                  {categoryBreakdown.map((c, idx) => (
                    <div
                      key={c.name}
                      onClick={() => setSelectedSlice(idx)}
                      className={`flex items-center justify-between p-2.5 rounded-2xl cursor-pointer transition ${
                        selectedSlice === idx ? 'bg-blue-50 border border-blue-200' : 'bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="text-xs font-bold text-slate-800">{c.name}</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-900 tabular-nums">
                        {formatIDR(c.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleSendMonthlyWrapToChat}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md"
                >
                  <Send className="w-3.5 h-3.5 text-sky-300" />
                  <span>Kirim Rapor Bulanan ke Obrolan Pasangan</span>
                </button>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: KELUARGA & PANDUAN INSTALL HP                                 */}
      {/* ==================================================================== */}
      {activeTab === 'keluarga' && (
        <main className="p-4 space-y-4">
          {/* Invite Code Card */}
          <div className="rounded-[28px] bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] p-5 text-white shadow-lg space-y-3">
            <span className="text-[11px] uppercase tracking-wider text-sky-200 font-bold">
              Kode Koneksi Keluarga
            </span>
            <div className="flex items-center justify-between bg-white/10 rounded-2xl p-3.5 border border-white/15">
              <span className="text-xl font-extrabold font-mono tracking-widest">{householdId}</span>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(householdId || '');
                  setCopiedCode(true);
                  triggerToast('Kode keluarga disalin!');
                  setTimeout(() => setCopiedCode(false), 2000);
                }}
                className="px-3 py-1.5 rounded-xl bg-white text-[#0B192C] text-xs font-bold flex items-center gap-1.5"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>
            <p className="text-[11px] text-blue-100/85 leading-relaxed">
              Pasangan cukup membuka aplikasi yang sama di HP-nya, login dengan akun sendiri, lalu masukkan kode di atas agar data keuangan langsung terhubung.
            </p>
          </div>

          {/* Connected Members */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Anggota Keluarga Terhubung
            </h3>
            <div className="space-y-2">
              {memberList.map((m, idx) => (
                <div
                  key={m.uid || idx}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-blue-100 text-blue-900 flex items-center justify-center text-base">
                      {m.role === 'Suami' ? '👨' : '👩'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{m.name}</p>
                      <p className="text-[11px] text-slate-500">{m.email || m.role}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Install PWA Guide */}
          <div className="bg-white rounded-3xl p-4 border border-slate-200/80 shadow-sm space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-blue-600" />
              Cara Pasang Jadi Aplikasi di HP
            </h3>
            <div className="text-xs text-slate-600 space-y-1.5 leading-relaxed">
              <p>
                <strong>Android (Chrome):</strong> Ketuk ikon titik tiga (⋮) di pojok kanan atas browser &rarr; pilih{' '}
                <strong>Install App / Tambahkan ke Layar Utama</strong>.
              </p>
              <p>
                <strong>iPhone (Safari):</strong> Ketuk tombol <strong>Share</strong> di bawah &rarr; pilih{' '}
                <strong>Add to Home Screen</strong>.
              </p>
            </div>
          </div>

          {/* Official Developer Credit Card */}
          <div className="bg-white rounded-3xl p-4 border border-blue-200/80 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                Pengembang Aplikasi
              </p>
              <p className="text-sm font-extrabold text-slate-900 mt-0.5">dempocreative</p>
              <p className="text-[11px] text-slate-500">DompetKeluarga v4.0 • Keuangan Keluarga Terpadu</p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-[#0B192C] text-sky-300 flex items-center justify-center font-extrabold text-xs">
              DC
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-2xl bg-red-50 text-red-600 text-xs font-bold flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>{isDemoMode ? 'Keluar dari Mode Simulasi' : 'Keluar Akun'}</span>
          </button>
        </main>
      )}

      {/* ==================================================================== */}
      {/* FLOATING BOTTOM NAVIGATION BAR (4 TABS + CENTER ADD BUTTON)          */}
      {/* ==================================================================== */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-slate-200/80 px-3 py-2 z-30">
        <div className="grid grid-cols-5 items-center">
          <button
            onClick={() => setActiveTab('beranda')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'beranda' ? 'text-[#0B192C] font-bold' : 'text-slate-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">Beranda</span>
          </button>

          <button
            onClick={() => setActiveTab('dompet')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'dompet' ? 'text-[#0B192C] font-bold' : 'text-slate-400'
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[10px]">Dompet</span>
          </button>

          {/* Center Floating Add Button */}
          <div className="flex justify-center">
            <button
              onClick={() => {
                setTxTab('expense');
                setShowTxModal(true);
              }}
              className="-mt-7 w-13 h-13 p-3.5 rounded-2xl bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] text-white shadow-xl border-4 border-[#F3F6FB] active:scale-95 transition"
              title="Catat Transaksi"
            >
              <Plus className="w-6 h-6 text-sky-300" />
            </button>
          </div>

          <button
            onClick={() => setActiveTab('rencana')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'rencana' ? 'text-[#0B192C] font-bold' : 'text-slate-400'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span className="text-[10px]">Rencana</span>
          </button>

          <button
            onClick={() => setActiveTab('keluarga')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'keluarga' ? 'text-[#0B192C] font-bold' : 'text-slate-400'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px]">Keluarga</span>
          </button>
        </div>
      </nav>

      {/* ==================================================================== */}
      {/* MODAL: CATAT TRANSAKSI & SMART PASTE                                 */}
      {/* ==================================================================== */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Catat Transaksi</h3>
              <button
                onClick={() => setShowTxModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Type Selector */}
            <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-2xl">
              {[
                { id: 'expense', label: 'Pengeluaran' },
                { id: 'income', label: 'Pemasukan' },
                { id: 'transfer', label: 'Transfer' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTxTab(t.id)}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    txTab === t.id ? 'bg-[#0B192C] text-white shadow-sm' : 'text-slate-500'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Smart Paste Notifikasi QRIS / m-Banking */}
            {txTab !== 'transfer' && (
              <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                    Smart Paste Notifikasi QRIS / m-Banking
                  </span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {SMART_PASTE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleApplySmartPaste(s.text)}
                      className="shrink-0 px-2 py-1 rounded-lg bg-white border border-blue-200 text-[10px] font-semibold text-blue-700"
                    >
                      Contoh {s.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="Tempel SMS/notif m-Banking di sini..."
                    value={smartPasteText}
                    onChange={(e) => setSmartPasteText(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplySmartPaste()}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-[11px] font-bold"
                  >
                    Ekstrak
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleTxFormSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    txTab === 'transfer'
                      ? 'Misal: Transfer Jatah Belanja Bulanan'
                      : 'Misal: Belanja Sayur & Buah'
                  }
                  value={txTitle}
                  onChange={(e) => setTxTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {txTab === 'transfer' ? 'Dari Dompet' : 'Dompet'}
                  </label>
                  <select
                    value={txWalletId}
                    onChange={(e) => setTxWalletId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    {visibleWallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                {txTab === 'transfer' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Ke Dompet
                    </label>
                    <select
                      value={txToWalletId}
                      onChange={(e) => setTxToWalletId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      {visibleWallets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Kategori
                    </label>
                    <select
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Visibilitas Catatan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'shared', label: '👥 Shared (Terlihat Pasangan)' },
                    { id: 'private', label: '🔒 Private (Pribadi)' },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setTxScope(sc.id)}
                      className={`py-2 px-2 rounded-xl text-[11px] font-bold border ${
                        txScope === sc.id
                          ? 'bg-blue-50 border-blue-600 text-blue-800'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white text-xs font-bold shadow-md"
              >
                Simpan Transaksi
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: TAMBAH DOMPET                                                 */}
      {/* ==================================================================== */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWallet}
            className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Tambah Dompet / Rekening</h3>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Nama Dompet (misal: Tabungan Mandiri)"
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newWalletType}
                onChange={(e) => setNewWalletType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                <option value="Bank">Rekening Bank</option>
                <option value="E-Wallet">E-Wallet</option>
                <option value="Cash">Tunai / Cash</option>
              </select>
              <input
                type="number"
                placeholder="Saldo Awal (Rp)"
                value={newWalletBalance}
                onChange={(e) => setNewWalletBalance(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'shared', label: '👥 Kas Bersama' },
                { id: 'private', label: '🔒 Dompet Pribadi' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setNewWalletScope(s.id)}
                  className={`py-2 rounded-xl text-xs font-bold border ${
                    newWalletScope === s.id
                      ? 'bg-blue-50 border-blue-600 text-blue-800'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] text-white text-xs font-bold"
            >
              Simpan Dompet
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: TAMBAH TARGET TABUNGAN                                        */}
      {/* ==================================================================== */}
      {showGoalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGoal}
            className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Buat Target Tabungan</h3>
              <button
                type="button"
                onClick={() => setShowGoalModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Nama Target (misal: Dana Pendidikan Anak)"
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                placeholder="Nominal Target (Rp)"
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs"
              />
              <input
                type="text"
                placeholder="Tenggat (misal: Des 2027)"
                value={newGoalDeadline}
                onChange={(e) => setNewGoalDeadline(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] text-white text-xs font-bold"
            >
              Simpan Target
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: SETOR KE TARGET TABUNGAN                                      */}
      {/* ==================================================================== */}
      {showGoalDepositModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleGoalDeposit}
            className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                Setor: {showGoalDepositModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowGoalDepositModal(null)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="number"
              required
              min={1}
              placeholder="Nominal Setoran (Rp)"
              value={goalDepositAmount}
              onChange={(e) => setGoalDepositAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-sm font-bold"
            />
            <select
              value={goalDepositWalletId}
              onChange={(e) => setGoalDepositWalletId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            >
              {visibleWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  Sumber: {w.name} ({formatCompactIDR(w.balance)})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-blue-600 text-white text-xs font-bold"
            >
              Konfirmasi Setoran
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: TAMBAH POS ANGGARAN                                           */}
      {/* ==================================================================== */}
      {showBudgetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleAddBudget}
            className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Tambah Pos Anggaran</h3>
              <button
                type="button"
                onClick={() => setShowBudgetModal(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={newBudgetCat}
              onChange={(e) => setNewBudgetCat(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            >
              {CATEGORIES.filter((c) => c.name !== 'Gaji & Pemasukan').map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={1}
              placeholder="Batas Maksimal per Bulan (Rp)"
              value={newBudgetLimit}
              onChange={(e) => setNewBudgetLimit(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] text-white text-xs font-bold"
            >
              Simpan Anggaran
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MainDompetKeluarga />
    </AppErrorBoundary>
  );
}
