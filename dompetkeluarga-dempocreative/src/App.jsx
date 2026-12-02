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
  CheckCheck,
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
  KeyRound,
  AlertCircle,
  AlertTriangle,
  Code2,
  Trash2,
  Pencil,
  Sun,
  Moon,
  Bell,
  BellRing,
  Settings2,
  RotateCcw,
  Layers,
  Info,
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
  deleteDoc,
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
  { name: 'Cicilan & Angsuran', color: '#8B5CF6' },
  { name: 'Makan & Jajan', color: '#6366F1' },
  { name: 'Transport & Bensin', color: '#0284C7' },
  { name: 'Anak & Pendidikan', color: '#14B8A6' },
  { name: 'Kesehatan', color: '#F59E0B' },
  { name: 'Gaji & Pemasukan', color: '#10B981' },
  { name: 'Lainnya', color: '#64748B' },
];

const DEFAULT_QUICK_ACTIONS = [
  { id: 'qa1', title: 'Bensin Motor/Mobil', amount: 50000, category: 'Transport & Bensin', icon: '⛽', scope: 'shared' },
  { id: 'qa2', title: 'Makan Siang', amount: 45000, category: 'Makan & Jajan', icon: '🍱', scope: 'shared' },
  { id: 'qa3', title: 'Belanja Sayur & Lauk', amount: 85000, category: 'Belanja Dapur', icon: '🛒', scope: 'shared' },
  { id: 'qa4', title: 'Token Listrik / Pulsa', amount: 100000, category: 'Tagihan & Listrik', icon: '⚡', scope: 'shared' },
];

const QUICK_ICON_PRESETS = ['⛽', '🍱', '🛒', '⚡', '☕', '💊', '👶', '🚗', '📶', '🏠', '🎁', '🧾'];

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

function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc1.frequency.setValueAtTime(880, ctx.currentTime + 0.11); // A5
    gain1.gain.setValueAtTime(0.08, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start();
    osc1.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restriction errors
  }
}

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
  } else if (lower.includes('cicilan') || lower.includes('angsuran') || lower.includes('kpr') || lower.includes('leasing')) {
    category = 'Cicilan & Angsuran';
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
    { id: 'bill1', title: 'Internet Fiber Rumah', amount: 385000, dueDay: 10, paid: false, walletId: 'w1' },
    { id: 'bill2', title: 'Iuran Lingkungan & Air', amount: 175000, dueDay: 15, paid: false, walletId: 'w1' },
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
  installments: [
    {
      id: 'ins1',
      title: 'Cicilan Motor Keluarga',
      monthlyAmount: 1150000,
      totalTenor: 24,
      paidCount: 14,
      dueDay: 12,
      walletId: 'w1',
      scope: 'shared',
    },
    {
      id: 'ins2',
      title: 'Cicilan Kulkas 2 Pintu (0%)',
      monthlyAmount: 550000,
      totalTenor: 12,
      paidCount: 9,
      dueDay: 25,
      walletId: 'w1',
      scope: 'shared',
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
      scope: 'shared',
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
      scope: 'shared',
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
      readBy: ['demo-suami', 'demo-istri'],
    },
    {
      id: 'm2',
      senderUid: 'demo-istri',
      senderRole: 'Istri',
      senderName: 'Istri',
      text: 'Siap Mas, barusan aku catat belanja sayur & lauk mingguan. Sekalian mau minta persetujuan beli Air Fryer hemat listrik ya.',
      time: '09:30',
      type: 'text',
      readBy: ['demo-istri', 'demo-suami'],
    },
    {
      id: 'm3',
      senderUid: 'demo-istri',
      senderRole: 'Istri',
      senderName: 'Istri',
      text: 'Pengajuan Pembelian Rumah Tangga',
      time: '09:31',
      type: 'approval',
      readBy: ['demo-istri'],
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
        <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#060D1A] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#0F172A] rounded-3xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/10 text-red-600 flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Memulihkan Tampilan</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">{this.state.message}</p>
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
// REUSABLE CONFIRMATION MODAL FOR DESTRUCTIVE / DELETE ACTIONS
// ============================================================================
function ConfirmDeleteModal({ pendingDelete, onCancel, onConfirm }) {
  if (!pendingDelete) return null;
  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {pendingDelete.title || 'Konfirmasi Penghapusan'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {pendingDelete.description}
            </p>
          </div>
        </div>

        {pendingDelete.impact && (
          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed font-medium">
            {pendingDelete.impact}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="py-2.5 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="py-2.5 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Ya, Hapus</span>
          </button>
        </div>
      </div>
    </div>
  );
}


// ============================================================================
// FIREBASE SETUP & AUTH ONBOARDING SCREEN
// ============================================================================
function AuthAndSetupScreen({ onEnterDemo, onFirebaseReady, theme, onToggleTheme }) {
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
      const braceStart = cleaned.indexOf('{');
      const braceEnd = cleaned.lastIndexOf('}');
      if (braceStart !== -1 && braceEnd !== -1) {
        cleaned = cleaned.slice(braceStart, braceEnd + 1);
      }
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
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#060D1A] flex flex-col justify-between p-5 transition-colors">
      <div className="max-w-md w-full mx-auto my-auto space-y-5">
        {/* Top Theme Toggle */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleTheme}
            className="px-3 py-1.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shadow-sm"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>Tema Terang</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-700" />
                <span>Tema Gelap</span>
              </>
            )}
          </button>
        </div>

        {/* Brand Header */}
        <div className="bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] rounded-[28px] p-6 text-white shadow-xl relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-sky-400/15 blur-xl" />
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-medium text-sky-200">
                <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
                <span>Sinkronisasi Pasangan Real-Time</span>
              </div>
              <img
                src="/icon-192.png"
                alt="DompetKeluarga"
                className="w-11 h-11 rounded-2xl shadow-lg border border-white/20 object-cover"
              />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">DompetKeluarga</h1>
            <p className="text-xs text-blue-100/85 mt-1.5 leading-relaxed">
              Kelola arus kas rumah tangga, dompet bersama maupun pribadi, cicilan, target tabungan, hingga diskusi anggaran dalam satu aplikasi terpadu.
            </p>
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-sky-200/90">
              <span>Dikembangkan oleh <strong>dempocreative</strong></span>
              <span className="px-2 py-0.5 rounded-md bg-white/10 font-mono">v4.2</span>
            </div>
          </div>
        </div>

        {/* Status Koneksi Cloud */}
        <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className={`w-2.5 h-2.5 rounded-full ${fbConfig ? 'bg-emerald-500' : 'bg-amber-400'}`} />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {fbConfig ? `Terhubung ke Cloud (${fbConfig.projectId})` : 'Server Cloud Belum Dikonfigurasi'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {fbConfig
                    ? 'Siap login akun Suami & Istri secara real-time'
                    : 'Tempel kunci Firebase agar HP Suami & Istri saling terhubung'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowConfigModal(true)}
              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 text-xs font-semibold hover:bg-blue-100 transition"
            >
              {fbConfig ? 'Ubah Kunci' : 'Atur Cloud'}
            </button>
          </div>

          {/* Role Selector */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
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
                      ? 'bg-[#0B192C] dark:bg-blue-600 text-white border-[#0B192C] dark:border-blue-500 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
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
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="flex-shrink mx-3 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  atau gunakan email
                </span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-2.5">
                {isRegister && (
                  <input
                    type="text"
                    required
                    placeholder="Nama Panggilan (misal: Mas Defri)"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                  />
                )}
                <input
                  type="email"
                  required
                  placeholder="Alamat Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Kata Sandi (minimal 6 karakter)"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
                {authError && <p className="text-[11px] text-red-600 dark:text-rose-400 font-medium">{authError}</p>}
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
                className="w-full text-center text-[11px] text-blue-700 dark:text-sky-400 font-semibold"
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
                className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200/70 transition"
              >
                Coba Mode Simulasi Lokal (Tanpa Server)
              </button>
            </div>
          )}
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400 mt-6">
        DompetKeluarga • Dikembangkan oleh <span className="font-semibold text-slate-600 dark:text-slate-300">dempocreative</span>
      </p>

      {/* Firebase Config Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Hubungkan Cloud Firebase</h3>
              <button
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Buka <strong>Firebase Console &gt; Project Settings &gt; Your Apps</strong>, lalu salin dan tempel objek{' '}
              <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[11px]">firebaseConfig</code> di bawah ini:
            </p>
            <textarea
              rows={6}
              value={rawJsonInput}
              onChange={(e) => setRawJsonInput(e.target.value)}
              placeholder={`{\n  apiKey: "AIzaSy...",\n  authDomain: "proyek-anda.firebaseapp.com",\n  projectId: "proyek-anda",\n  storageBucket: "proyek-anda.appspot.com",\n  messagingSenderId: "123456789",\n  appId: "1:123456789:web:abcdef"\n}`}
              className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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
                  className="px-3 py-2.5 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-rose-400 text-xs font-semibold"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveConfig}
                className="flex-1 py-2.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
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
        quickTemplates: DEFAULT_QUICK_ACTIONS,
        bills: [
          { id: 'bill1', title: 'Internet Fiber Rumah', amount: 385000, dueDay: 10, paid: false },
          { id: 'bill2', title: 'Listrik & Air Bulanan', amount: 450000, dueDay: 20, paid: false },
        ],
      });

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
        readBy: [user.uid],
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
        readBy: [user.uid],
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
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#060D1A] flex items-center justify-center p-5">
      <div className="max-w-md w-full bg-white dark:bg-[#0F172A] rounded-[28px] p-6 shadow-xl border border-slate-200/80 dark:border-slate-800 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-blue-600 dark:text-sky-400 uppercase tracking-wider">Langkah Terakhir</span>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">Koneksikan Pasangan</h2>
          </div>
          <button
            onClick={onLogout}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-red-600"
            title="Keluar"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Halo <strong className="text-slate-800 dark:text-white">{user.displayName || user.email}</strong>! Pilih peran Anda lalu buat ruang keluarga baru atau masukkan kode undangan dari pasangan.
        </p>

        <div className="grid grid-cols-2 gap-2">
          {['Suami', 'Istri'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`py-2.5 rounded-2xl text-xs font-bold border transition ${
                role === r
                  ? 'bg-[#0B192C] dark:bg-blue-600 text-white border-[#0B192C] dark:border-blue-500'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {r === 'Suami' ? '👨 Saya Suami' : '👩 Saya Istri'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'create' ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            Buat Ruang Baru
          </button>
          <button
            type="button"
            onClick={() => setMode('join')}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              mode === 'join' ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
            }`}
          >
            Gabung Kode Pasangan
          </button>
        </div>

        {mode === 'create' ? (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 text-xs text-blue-900 dark:text-sky-200 leading-relaxed">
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
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Masukkan Kode Undangan Pasangan
              </label>
              <input
                type="text"
                required
                placeholder="Contoh: FAM-842K"
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-bold tracking-widest uppercase text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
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

  // Theme State (Light / Dark)
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('dk_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('dk_theme', theme);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', isDark ? '#060D1A' : '#0B192C');
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Firebase Auth & Household State
  const [fbUser, setFbUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [householdId, setHouseholdId] = useState(null);
  const [userRole, setUserRole] = useState('Suami');
  const [userName, setUserName] = useState('Suami');

  // Demo Switcher State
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

  // Transaction History Filters & View
  const [txFilterType, setTxFilterType] = useState('all');
  const [showAllTransactions, setShowAllTransactions] = useState(false);

  // Data States
  const [householdMeta, setHouseholdMeta] = useState(null);
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [bills, setBills] = useState([]);
  const [goals, setGoals] = useState([]);
  const [installments, setInstallments] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const [quickTemplates, setQuickTemplates] = useState(DEFAULT_QUICK_ACTIONS);
  const [messages, setMessages] = useState([]);

  // Chat Notifications & Sound State
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('dk_chat_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [newMsgBanner, setNewMsgBanner] = useState(null);
  const knownMsgIdsRef = useRef(null);

  // Universal Delete Confirmation State
  const [pendingDelete, setPendingDelete] = useState(null);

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

  // Quick Templates Editor Modal State
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState(null);
  const [tplIcon, setTplIcon] = useState('⛽');
  const [tplTitle, setTplTitle] = useState('');
  const [tplAmount, setTplAmount] = useState('');
  const [tplCategory, setTplCategory] = useState('Belanja Dapur');
  const [tplScope, setTplScope] = useState('shared');

  // Monthly Bill Modal State
  const [showBillModal, setShowBillModal] = useState(false);
  const [editingBillId, setEditingBillId] = useState(null);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('10');
  const [billWalletId, setBillWalletId] = useState('');

  // Recurring Transaction Modal State
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [editingRecurringId, setEditingRecurringId] = useState(null);
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recType, setRecType] = useState('expense');
  const [recCategory, setRecCategory] = useState('Tagihan & Listrik');
  const [recDay, setRecDay] = useState('1');
  const [recWalletId, setRecWalletId] = useState('');
  const [recScope, setRecScope] = useState('shared');
  const [recActive, setRecActive] = useState(true);

  // Installment (Cicilan) Modal States
  const [showInstallmentModal, setShowInstallmentModal] = useState(false);
  const [editingInstallmentId, setEditingInstallmentId] = useState(null);
  const [insTitle, setInsTitle] = useState('');
  const [insMonthlyAmount, setInsMonthlyAmount] = useState('');
  const [insTotalTenor, setInsTotalTenor] = useState('12');
  const [insPaidCount, setInsPaidCount] = useState('0');
  const [insDueDay, setInsDueDay] = useState('10');
  const [insWalletId, setInsWalletId] = useState('');
  const [insScope, setInsScope] = useState('shared');

  const [showPayInstallmentModal, setShowPayInstallmentModal] = useState(null);
  const [payInsAmount, setPayInsAmount] = useState('');
  const [payInsWalletId, setPayInsWalletId] = useState('');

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

  // Helper: Always return cleanly to Beranda
  const goToBeranda = () => {
    setShowChat(false);
    setActiveTab('beranda');
  };

  // Automatic Scroll-to-Top whenever changing tabs, sub-tabs, or opening chat
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab, planSubTab, showChat]);

  // Intercept browser/Android hardware Back button to navigate back to Beranda instead of exiting PWA
  useEffect(() => {
    if (!householdId) return;
    if (showChat || activeTab !== 'beranda') {
      try {
        window.history.pushState({ dkView: showChat ? 'chat' : activeTab }, '');
      } catch {
        // ignore
      }
    }
  }, [showChat, activeTab, householdId]);

  useEffect(() => {
    const handlePopState = () => {
      if (pendingDelete) {
        setPendingDelete(null);
        return;
      }
      if (showChat) {
        setShowChat(false);
        setActiveTab('beranda');
        return;
      }
      if (activeTab !== 'beranda') {
        setActiveTab('beranda');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showChat, activeTab, pendingDelete]);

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

    knownMsgIdsRef.current = null;

    const unsubHouse = onSnapshot(doc(db, 'households', householdId), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        setHouseholdMeta(d);
        setBills(Array.isArray(d.bills) ? d.bills : []);
        if (Array.isArray(d.quickTemplates) && d.quickTemplates.length > 0) {
          setQuickTemplates(d.quickTemplates);
        } else {
          setQuickTemplates(DEFAULT_QUICK_ACTIONS);
        }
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

    const unsubInstallments = onSnapshot(collection(db, 'households', householdId, 'installments'), (snap) => {
      setInstallments(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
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
      unsubInstallments();
      unsubRec();
      unsubMsg();
    };
  }, [isDemoMode, fbUser, householdId]);

  // Enter Demo Mode handler
  const handleEnterDemo = () => {
    knownMsgIdsRef.current = null;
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
    setInstallments(DEMO_SEED.installments);
    setRecurring(DEMO_SEED.recurring);
    setQuickTemplates(DEFAULT_QUICK_ACTIONS);
    setMessages(DEMO_SEED.messages);
  };

  // Current active user context
  const activeRole = isDemoMode ? demoRole : userRole;
  const activeUid = isDemoMode ? (demoRole === 'Suami' ? 'demo-suami' : 'demo-istri') : fbUser?.uid || '';
  const activeDisplayName = isDemoMode ? demoRole : userName;

  // Visible Wallets, Transactions & Installments (Shared + Own Private)
  const visibleWallets = useMemo(
    () => wallets.filter((w) => w.scope === 'shared' || w.ownerUid === activeUid),
    [wallets, activeUid]
  );

  const visibleTransactions = useMemo(
    () => transactions.filter((t) => t.scope === 'shared' || t.ownerUid === activeUid),
    [transactions, activeUid]
  );

  const filteredTransactions = useMemo(() => {
    if (txFilterType === 'all') return visibleTransactions;
    return visibleTransactions.filter((t) => t.type === txFilterType);
  }, [visibleTransactions, txFilterType]);

  const visibleInstallments = useMemo(
    () => installments.filter((ins) => !ins.scope || ins.scope === 'shared' || ins.ownerUid === activeUid),
    [installments, activeUid]
  );

  // Set default selected wallet when modal opens
  useEffect(() => {
    if (visibleWallets.length > 0 && (!txWalletId || !visibleWallets.some((w) => w.id === txWalletId))) {
      setTxWalletId(visibleWallets[0].id);
    }
    if (visibleWallets.length > 1 && (!txToWalletId || !visibleWallets.some((w) => w.id === txToWalletId))) {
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
    return Object.entries(map)
      .map(([name, amount]) => {
        const found = CATEGORIES.find((c) => c.name === name);
        return { name, amount, color: found ? found.color : '#2563EB' };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [visibleTransactions]);

  // ==========================================================================
  // MESSAGE NOTIFICATIONS & READ RECEIPTS (REVISI #1 & #2)
  // ==========================================================================
  const unreadMessages = useMemo(() => {
    if (!activeUid) return [];
    return messages.filter((m) => {
      const isFromPartner = m.senderUid ? m.senderUid !== activeUid : m.senderRole !== activeRole;
      const alreadyRead = Array.isArray(m.readBy) && m.readBy.includes(activeUid);
      return isFromPartner && !alreadyRead;
    });
  }, [messages, activeUid, activeRole]);

  const unreadCount = showChat ? 0 : unreadMessages.length;

  // Detect newly arrived messages from partner & trigger in-app + sound + browser notification
  useEffect(() => {
    if (!activeUid || messages.length === 0) {
      if (messages.length === 0 && knownMsgIdsRef.current === null) {
        knownMsgIdsRef.current = new Set();
      }
      return;
    }

    if (knownMsgIdsRef.current === null) {
      knownMsgIdsRef.current = new Set(messages.map((m) => m.id));
      return;
    }

    const newlyArrived = messages.filter((m) => !knownMsgIdsRef.current.has(m.id));
    messages.forEach((m) => knownMsgIdsRef.current.add(m.id));

    if (newlyArrived.length > 0 && !showChat) {
      const latestFromPartner = [...newlyArrived]
        .reverse()
        .find((m) => (m.senderUid ? m.senderUid !== activeUid : m.senderRole !== activeRole));

      if (latestFromPartner) {
        setNewMsgBanner(latestFromPartner);
        if (soundEnabled) {
          playNotificationChime();
        }
        if (
          typeof Notification !== 'undefined' &&
          Notification.permission === 'granted' &&
          document.hidden
        ) {
          try {
            new Notification(`Pesan dari ${latestFromPartner.senderName || latestFromPartner.senderRole}`, {
              body: latestFromPartner.text,
              icon: '/icon-192.png',
            });
          } catch {
            // ignore
          }
        }
      }
    }
  }, [messages, activeUid, activeRole, showChat, soundEnabled]);

  // Auto-hide floating message banner after 6 seconds
  useEffect(() => {
    if (!newMsgBanner) return;
    const t = setTimeout(() => setNewMsgBanner(null), 6000);
    return () => clearTimeout(t);
  }, [newMsgBanner]);

  // Mark messages as read when Chat is open
  useEffect(() => {
    if (!showChat || !activeUid) return;
    setNewMsgBanner(null);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);

    const toMarkRead = messages.filter(
      (m) => !(Array.isArray(m.readBy) && m.readBy.includes(activeUid))
    );
    if (toMarkRead.length === 0) return;

    if (isDemoMode) {
      setMessages((prev) =>
        prev.map((m) =>
          toMarkRead.some((u) => u.id === m.id)
            ? { ...m, readBy: Array.from(new Set([...(m.readBy || []), activeUid])) }
            : m
        )
      );
      return;
    }

    const services = getFirebaseServices();
    if (!services || !householdId) return;
    const batch = writeBatch(services.db);
    toMarkRead.forEach((m) => {
      const mRef = doc(services.db, 'households', householdId, 'messages', m.id);
      batch.update(mRef, { readBy: arrayUnion(activeUid) });
    });
    batch.commit().catch(() => {});
  }, [showChat, messages, activeUid, isDemoMode, householdId]);

  const handleRequestBrowserNotification = async () => {
    if (typeof Notification === 'undefined') {
      triggerToast('Browser ini tidak mendukung notifikasi sistem');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      triggerToast('Notifikasi pesan aktif!');
    } else {
      triggerToast('Izin notifikasi ditolak browser');
    }
  };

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
    } catch {
      triggerToast('Gagal menyimpan transaksi');
    }
  };

  // REVISI #4: Hapus riwayat transaksi yang salah + kembalikan saldo dompet otomatis
  const handleDeleteTransaction = async (tx) => {
    const numAmount = Number(tx.amount) || 0;
    const srcWallet = wallets.find((w) => w.id === tx.walletId);
    const dstWallet = tx.type === 'transfer' ? wallets.find((w) => w.id === tx.toWalletId) : null;

    if (isDemoMode) {
      setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
      setWallets((prev) =>
        prev.map((w) => {
          if (srcWallet && w.id === srcWallet.id) {
            const reverseDelta = tx.type === 'income' ? -numAmount : numAmount;
            return { ...w, balance: Math.max(0, (Number(w.balance) || 0) + reverseDelta) };
          }
          if (tx.type === 'transfer' && dstWallet && w.id === dstWallet.id) {
            return { ...w, balance: Math.max(0, (Number(w.balance) || 0) - numAmount) };
          }
          return w;
        })
      );
      triggerToast('Riwayat dihapus & saldo dompet disesuaikan');
      return;
    }

    const services = getFirebaseServices();
    if (!services || !householdId) return;
    try {
      const batch = writeBatch(services.db);
      const txRef = doc(services.db, 'households', householdId, 'transactions', tx.id);
      batch.delete(txRef);

      if (srcWallet) {
        const srcRef = doc(services.db, 'households', householdId, 'wallets', srcWallet.id);
        const reverseDelta = tx.type === 'income' ? -numAmount : numAmount;
        batch.update(srcRef, { balance: increment(reverseDelta) });
      }
      if (tx.type === 'transfer' && dstWallet) {
        const dstRef = doc(services.db, 'households', householdId, 'wallets', dstWallet.id);
        batch.update(dstRef, { balance: increment(-numAmount) });
      }
      await batch.commit();
      triggerToast('Riwayat dihapus & saldo dompet disesuaikan');
    } catch {
      triggerToast('Gagal menghapus riwayat transaksi');
    }
  };

  // REVISI #3: Hapus dompet
  const handleDeleteWallet = async (wallet) => {
    if (isDemoMode) {
      setWallets((prev) => prev.filter((w) => w.id !== wallet.id));
      triggerToast(`Dompet "${wallet.name}" dihapus`);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    try {
      await deleteDoc(doc(services.db, 'households', householdId, 'wallets', wallet.id));
      triggerToast(`Dompet "${wallet.name}" dihapus`);
    } catch {
      triggerToast('Gagal menghapus dompet');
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

  // REVISI #5: Modifikasi Template Catat Kilat
  const saveQuickTemplatesList = async (updatedList, successMsg = 'Template Catat Kilat diperbarui') => {
    setQuickTemplates(updatedList);
    if (isDemoMode) {
      triggerToast(successMsg);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    try {
      await updateDoc(doc(services.db, 'households', householdId), {
        quickTemplates: updatedList,
      });
      triggerToast(successMsg);
    } catch {
      triggerToast('Gagal menyimpan template ke Cloud');
    }
  };

  const handleSaveTemplateForm = async (e) => {
    e.preventDefault();
    if (!tplTitle.trim() || Number(tplAmount) <= 0) return;
    const item = {
      id: editingTemplateId || `qa-${Date.now()}`,
      icon: tplIcon || '⚡',
      title: tplTitle.trim(),
      amount: Number(tplAmount),
      category: tplCategory,
      scope: tplScope,
    };
    const updated = editingTemplateId
      ? quickTemplates.map((q) => (q.id === editingTemplateId ? item : q))
      : [...quickTemplates, item];
    await saveQuickTemplatesList(
      updated,
      editingTemplateId ? 'Template diperbarui!' : 'Template baru ditambahkan!'
    );
    setEditingTemplateId(null);
    setTplTitle('');
    setTplAmount('');
  };

  const handleEditTemplateStart = (qa) => {
    setEditingTemplateId(qa.id || qa.title);
    setTplIcon(qa.icon || '⚡');
    setTplTitle(qa.title);
    setTplAmount(String(qa.amount));
    setTplCategory(qa.category || 'Belanja Dapur');
    setTplScope(qa.scope || 'shared');
  };

  const handleDeleteTemplate = async (qa) => {
    const updated = quickTemplates.filter((q) => (q.id || q.title) !== (qa.id || qa.title));
    await saveQuickTemplatesList(updated, 'Template Catat Kilat dihapus');
  };

  // REVISI #9: Pengingat Tagihan Bulanan (Tambah, Edit, Bayar, Reset Bulan Baru, Hapus)
  const saveBillsList = async (updatedBills, toastMsg) => {
    if (isDemoMode) {
      setBills(updatedBills);
      if (toastMsg) triggerToast(toastMsg);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await updateDoc(doc(services.db, 'households', householdId), { bills: updatedBills });
    if (toastMsg) triggerToast(toastMsg);
  };

  const handleOpenBillForm = (bill = null) => {
    if (bill) {
      setEditingBillId(bill.id);
      setBillTitle(bill.title);
      setBillAmount(String(bill.amount));
      setBillDueDay(String(bill.dueDay || 10));
      setBillWalletId(bill.walletId || visibleWallets[0]?.id || '');
    } else {
      setEditingBillId(null);
      setBillTitle('');
      setBillAmount('');
      setBillDueDay('10');
      setBillWalletId(visibleWallets.find((w) => w.scope === 'shared')?.id || visibleWallets[0]?.id || '');
    }
    setShowBillModal(true);
  };

  const handleSaveBillForm = async (e) => {
    e.preventDefault();
    if (!billTitle.trim() || Number(billAmount) <= 0) return;
    const existing = editingBillId ? bills.find((b) => b.id === editingBillId) : null;
    const payload = {
      id: editingBillId || `bill-${Date.now()}`,
      title: billTitle.trim(),
      amount: Number(billAmount),
      dueDay: Math.min(31, Math.max(1, Number(billDueDay) || 10)),
      walletId: billWalletId || visibleWallets[0]?.id || '',
      paid: existing ? Boolean(existing.paid) : false,
    };
    const updated = editingBillId
      ? bills.map((b) => (b.id === editingBillId ? payload : b))
      : [...bills, payload];
    await saveBillsList(updated, editingBillId ? 'Pengingat tagihan diperbarui' : 'Pengingat tagihan ditambahkan');
    setShowBillModal(false);
    setEditingBillId(null);
  };

  const handlePayBill = async (bill) => {
    if (bill.paid) return;
    if (visibleWallets.length === 0) {
      triggerToast('Buat dompet terlebih dahulu sebelum membayar tagihan');
      return;
    }
    const targetWallet =
      visibleWallets.find((w) => w.id === bill.walletId) ||
      visibleWallets.find((w) => w.scope === 'shared') ||
      visibleWallets[0];

    await recordTransaction({
      title: `Bayar Tagihan: ${bill.title}`,
      amount: bill.amount,
      type: 'expense',
      category: 'Tagihan & Listrik',
      walletId: targetWallet.id,
      scope: 'shared',
    });

    const updatedBills = bills.map((b) => (b.id === bill.id ? { ...b, paid: true } : b));
    await saveBillsList(updatedBills, `Tagihan "${bill.title}" lunas & tercatat!`);
  };

  const handleResetAllBills = async () => {
    const updatedBills = bills.map((b) => ({ ...b, paid: false }));
    await saveBillsList(updatedBills, 'Status tagihan di-reset untuk bulan baru');
  };

  const handleDeleteBill = async (bill) => {
    const updatedBills = bills.filter((b) => b.id !== bill.id);
    await saveBillsList(updatedBills, `Tagihan "${bill.title}" dihapus`);
  };

  // Goals CRUD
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

  const handleDeleteGoal = async (goal) => {
    if (isDemoMode) {
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
      triggerToast(`Target "${goal.title}" dihapus`);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await deleteDoc(doc(services.db, 'households', householdId, 'goals', goal.id));
    triggerToast(`Target "${goal.title}" dihapus`);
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

  // Budgets CRUD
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

  const handleDeleteBudget = async (budget) => {
    if (isDemoMode) {
      setBudgets((prev) => prev.filter((b) => b.id !== budget.id));
      triggerToast(`Anggaran "${budget.category}" dihapus`);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await deleteDoc(doc(services.db, 'households', householdId, 'budgets', budget.id));
    triggerToast(`Anggaran "${budget.category}" dihapus`);
  };

  // ==========================================================================
  // REVISI #8: MENU RUTIN BISA DIATUR (TAMBAH, EDIT, AKTIF/NONAKTIF, HAPUS)
  // ==========================================================================
  const handleOpenRecurringForm = (item = null) => {
    if (item) {
      setEditingRecurringId(item.id);
      setRecTitle(item.title);
      setRecAmount(String(item.amount));
      setRecType(item.type || 'expense');
      setRecCategory(item.category || 'Tagihan & Listrik');
      setRecDay(String(item.dayOfMonth || 1));
      setRecWalletId(item.walletId || visibleWallets[0]?.id || '');
      setRecScope(item.scope || 'shared');
      setRecActive(item.active !== false);
    } else {
      setEditingRecurringId(null);
      setRecTitle('');
      setRecAmount('');
      setRecType('expense');
      setRecCategory('Tagihan & Listrik');
      setRecDay('1');
      setRecWalletId(visibleWallets.find((w) => w.scope === 'shared')?.id || visibleWallets[0]?.id || '');
      setRecScope('shared');
      setRecActive(true);
    }
    setShowRecurringModal(true);
  };

  const handleSaveRecurringForm = async (e) => {
    e.preventDefault();
    if (!recTitle.trim() || Number(recAmount) <= 0) return;
    const payload = {
      title: recTitle.trim(),
      amount: Number(recAmount),
      type: recType,
      category: recType === 'income' ? 'Gaji & Pemasukan' : recCategory,
      dayOfMonth: Math.min(31, Math.max(1, Number(recDay) || 1)),
      walletId: recWalletId || visibleWallets[0]?.id || '',
      scope: recScope,
      active: recActive,
    };

    if (isDemoMode) {
      if (editingRecurringId) {
        setRecurring((prev) =>
          prev.map((r) => (r.id === editingRecurringId ? { ...r, ...payload } : r))
        );
      } else {
        setRecurring((prev) => [...prev, { id: `r-${Date.now()}`, ...payload }]);
      }
      triggerToast(editingRecurringId ? 'Jadwal rutin diperbarui' : 'Jadwal rutin ditambahkan');
    } else {
      const services = getFirebaseServices();
      if (!services || !householdId) return;
      if (editingRecurringId) {
        await updateDoc(
          doc(services.db, 'households', householdId, 'recurring', editingRecurringId),
          payload
        );
        triggerToast('Jadwal rutin diperbarui');
      } else {
        await addDoc(collection(services.db, 'households', householdId, 'recurring'), payload);
        triggerToast('Jadwal rutin ditambahkan');
      }
    }
    setShowRecurringModal(false);
    setEditingRecurringId(null);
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
    if (!targetWallet) {
      triggerToast('Buat dompet terlebih dahulu');
      return;
    }
    await recordTransaction({
      title: `${item.title} (Rutin)`,
      amount: item.amount,
      type: item.type,
      category: item.category,
      walletId: targetWallet.id,
      scope: item.scope || 'shared',
    });
  };

  const handleDeleteRecurring = async (item) => {
    if (isDemoMode) {
      setRecurring((prev) => prev.filter((r) => r.id !== item.id));
      triggerToast(`Jadwal rutin "${item.title}" dihapus`);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await deleteDoc(doc(services.db, 'households', householdId, 'recurring', item.id));
    triggerToast(`Jadwal rutin "${item.title}" dihapus`);
  };

  // ==========================================================================
  // REVISI #11: FITUR PEMBAYARAN CICILAN (TAMBAH, EDIT, BAYAR ANGSURAN, HAPUS)
  // ==========================================================================
  const handleOpenInstallmentForm = (item = null) => {
    if (item) {
      setEditingInstallmentId(item.id);
      setInsTitle(item.title);
      setInsMonthlyAmount(String(item.monthlyAmount));
      setInsTotalTenor(String(item.totalTenor));
      setInsPaidCount(String(item.paidCount || 0));
      setInsDueDay(String(item.dueDay || 10));
      setInsWalletId(item.walletId || visibleWallets[0]?.id || '');
      setInsScope(item.scope || 'shared');
    } else {
      setEditingInstallmentId(null);
      setInsTitle('');
      setInsMonthlyAmount('');
      setInsTotalTenor('12');
      setInsPaidCount('0');
      setInsDueDay('10');
      setInsWalletId(visibleWallets.find((w) => w.scope === 'shared')?.id || visibleWallets[0]?.id || '');
      setInsScope('shared');
    }
    setShowInstallmentModal(true);
  };

  const handleSaveInstallmentForm = async (e) => {
    e.preventDefault();
    if (!insTitle.trim() || Number(insMonthlyAmount) <= 0) return;
    const totalT = Math.max(1, Number(insTotalTenor) || 12);
    const paidC = Math.min(totalT, Math.max(0, Number(insPaidCount) || 0));
    const payload = {
      title: insTitle.trim(),
      monthlyAmount: Number(insMonthlyAmount),
      totalTenor: totalT,
      paidCount: paidC,
      dueDay: Math.min(31, Math.max(1, Number(insDueDay) || 10)),
      walletId: insWalletId || visibleWallets[0]?.id || '',
      scope: insScope,
      ownerUid: activeUid,
      ownerRole: activeRole,
    };

    if (isDemoMode) {
      if (editingInstallmentId) {
        setInstallments((prev) =>
          prev.map((ins) => (ins.id === editingInstallmentId ? { ...ins, ...payload } : ins))
        );
      } else {
        setInstallments((prev) => [...prev, { id: `ins-${Date.now()}`, ...payload }]);
      }
      triggerToast(editingInstallmentId ? 'Data cicilan diperbarui' : 'Cicilan baru ditambahkan');
    } else {
      const services = getFirebaseServices();
      if (!services || !householdId) return;
      if (editingInstallmentId) {
        await updateDoc(
          doc(services.db, 'households', householdId, 'installments', editingInstallmentId),
          payload
        );
        triggerToast('Data cicilan diperbarui');
      } else {
        await addDoc(collection(services.db, 'households', householdId, 'installments'), payload);
        triggerToast('Cicilan baru ditambahkan');
      }
    }
    setShowInstallmentModal(false);
    setEditingInstallmentId(null);
  };

  const handleOpenPayInstallment = (ins) => {
    setShowPayInstallmentModal(ins);
    setPayInsAmount(String(ins.monthlyAmount));
    setPayInsWalletId(
      visibleWallets.find((w) => w.id === ins.walletId)?.id ||
        visibleWallets.find((w) => w.scope === 'shared')?.id ||
        visibleWallets[0]?.id ||
        ''
    );
  };

  const handleConfirmPayInstallment = async (e) => {
    e.preventDefault();
    const ins = showPayInstallmentModal;
    if (!ins) return;
    const amt = Number(payInsAmount);
    const srcWallet = wallets.find((w) => w.id === payInsWalletId);
    if (amt <= 0 || !srcWallet) {
      triggerToast('Pilih dompet dan nominal pembayaran yang valid');
      return;
    }

    const nextInstallmentNo = Math.min(ins.totalTenor, (Number(ins.paidCount) || 0) + 1);
    const today = new Date().toISOString().slice(0, 10);

    if (isDemoMode) {
      setInstallments((prev) =>
        prev.map((item) =>
          item.id === ins.id ? { ...item, paidCount: nextInstallmentNo } : item
        )
      );
      setWallets((prev) =>
        prev.map((w) =>
          w.id === srcWallet.id ? { ...w, balance: Math.max(0, w.balance - amt) } : w
        )
      );
      setTransactions((prev) => [
        {
          id: `tx-${Date.now()}`,
          title: `Cicilan: ${ins.title} (Ke-${nextInstallmentNo}/${ins.totalTenor})`,
          amount: amt,
          type: 'expense',
          category: 'Cicilan & Angsuran',
          walletId: srcWallet.id,
          walletName: srcWallet.name,
          scope: ins.scope || 'shared',
          ownerUid: activeUid,
          ownerRole: activeRole,
          ownerName: activeDisplayName,
          date: today,
        },
        ...prev,
      ]);
    } else {
      const services = getFirebaseServices();
      if (!services || !householdId) return;
      const batch = writeBatch(services.db);
      const insRef = doc(services.db, 'households', householdId, 'installments', ins.id);
      batch.update(insRef, { paidCount: nextInstallmentNo });

      const walletRef = doc(services.db, 'households', householdId, 'wallets', srcWallet.id);
      batch.update(walletRef, { balance: increment(-amt) });

      const txRef = doc(collection(services.db, 'households', householdId, 'transactions'));
      batch.set(txRef, {
        title: `Cicilan: ${ins.title} (Ke-${nextInstallmentNo}/${ins.totalTenor})`,
        amount: amt,
        type: 'expense',
        category: 'Cicilan & Angsuran',
        walletId: srcWallet.id,
        walletName: srcWallet.name,
        scope: ins.scope || 'shared',
        ownerUid: activeUid,
        ownerRole: activeRole,
        ownerName: activeDisplayName,
        date: today,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }

    setShowPayInstallmentModal(null);
    triggerToast(
      nextInstallmentNo >= ins.totalTenor
        ? `Selamat! Cicilan "${ins.title}" LUNAS!`
        : `Angsuran ke-${nextInstallmentNo} berhasil dibayar!`
    );
  };

  const handleDeleteInstallment = async (ins) => {
    if (isDemoMode) {
      setInstallments((prev) => prev.filter((item) => item.id !== ins.id));
      triggerToast(`Cicilan "${ins.title}" dihapus`);
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await deleteDoc(doc(services.db, 'households', householdId, 'installments', ins.id));
    triggerToast(`Cicilan "${ins.title}" dihapus`);
  };

  // ==========================================================================
  // CHAT ACTIONS
  // ==========================================================================
  const sendChatMessage = async (payload) => {
    const base = {
      senderUid: activeUid,
      senderRole: activeRole,
      senderName: activeDisplayName,
      time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      readBy: [activeUid],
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

  const handleDeleteChatMessage = async (msg) => {
    if (isDemoMode) {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      triggerToast('Pesan dihapus');
      return;
    }
    const services = getFirebaseServices();
    if (!services || !householdId) return;
    await deleteDoc(doc(services.db, 'households', householdId, 'messages', msg.id));
    triggerToast('Pesan dihapus');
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
        <img
          src="/icon-192.png"
          alt="DompetKeluarga"
          className="w-14 h-14 rounded-2xl shadow-lg border border-sky-400/30 animate-pulse mb-3"
        />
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
        theme={theme}
        onToggleTheme={toggleTheme}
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
      <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#060D1A] flex flex-col max-w-md mx-auto shadow-2xl">
        {/* Universal Delete Confirmation Modal */}
        <ConfirmDeleteModal
          pendingDelete={pendingDelete}
          onCancel={() => setPendingDelete(null)}
          onConfirm={async () => {
            if (pendingDelete?.onConfirm) await pendingDelete.onConfirm();
            setPendingDelete(null);
          }}
        />

        {/* Chat Top Bar — Back button always returns to Beranda */}
        <div className="sticky top-0 z-30 bg-[#0B192C] text-white px-4 py-3.5 flex items-center justify-between shadow-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={goToBeranda}
              className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 transition flex items-center gap-1 text-xs font-bold shrink-0"
              title="Kembali ke Beranda"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Beranda</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold truncate">Obrolan</h2>
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-[10px] font-mono">
                  {householdId}
                </span>
              </div>
              <p className="text-[10px] text-blue-200/80 truncate">
                Diskusi anggaran & izin belanja
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRequestBrowserNotification}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200"
              title="Aktifkan Notifikasi Push Browser"
            >
              <BellRing className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                try {
                  localStorage.setItem('dk_chat_sound', next ? 'on' : 'off');
                } catch {
                  // ignore
                }
                triggerToast(next ? 'Suara notif pesan aktif' : 'Suara notif pesan dimatikan');
              }}
              className="px-2 py-1.5 rounded-xl bg-white/10 text-[10px] font-bold text-sky-200"
              title="Suara Notifikasi"
            >
              {soundEnabled ? '🔔' : '🔕'}
            </button>

            {isDemoMode && (
              <button
                onClick={() => setDemoRole(demoRole === 'Suami' ? 'Istri' : 'Suami')}
                className="px-2 py-1.5 rounded-xl bg-sky-500/20 border border-sky-400/30 text-[11px] font-bold text-sky-200"
              >
                {demoRole === 'Suami' ? '👨' : '👩'}
              </button>
            )}
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-4 space-y-3 overflow-y-auto pb-40">
          {messages.map((msg) => {
            const isMine = msg.senderUid ? msg.senderUid === activeUid : msg.senderRole === activeRole;
            const appr = msg.approvalData;
            const wrap = msg.wrapData;
            const readByList = Array.isArray(msg.readBy) ? msg.readBy : [];
            const isReadByPartner = readByList.some((uid) => uid !== (msg.senderUid || activeUid));

            return (
              <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                <div className="flex items-center gap-1.5 mb-1 px-1">
                  <span className="text-[10px] text-slate-400">
                    {msg.senderRole === 'Suami' ? '👨' : '👩'} {msg.senderName || msg.senderRole} • {msg.time}
                  </span>
                  {isMine && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                        isReadByPartner
                          ? 'text-blue-600 dark:text-sky-400'
                          : 'text-slate-400'
                      }`}
                      title={isReadByPartner ? 'Sudah dibaca pasangan' : 'Terkirim'}
                    >
                      {isReadByPartner ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5" />
                          <span>Dibaca</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Terkirim</span>
                        </>
                      )}
                    </span>
                  )}
                  {isMine && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          title: 'Hapus Pesan Ini?',
                          description: `Pesan "${msg.text}" akan dihapus dari ruang obrolan keluarga.`,
                          onConfirm: () => handleDeleteChatMessage(msg),
                        })
                      }
                      className="p-0.5 text-slate-400 hover:text-rose-500 transition"
                      title="Hapus pesan"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {msg.type === 'approval' && appr ? (
                  <div className="max-w-[85%] w-72 rounded-3xl bg-white dark:bg-[#0F172A] border border-blue-200 dark:border-slate-800 shadow-sm overflow-hidden">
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
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{appr.item}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{appr.category}</p>
                      </div>
                      <p className="text-base font-extrabold font-mono text-blue-700 dark:text-sky-400 tabular-nums">
                        {formatIDR(appr.amount)}
                      </p>
                      {appr.status === 'pending' && !isMine && (
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            onClick={() => handleApprovePurchase(msg, false)}
                            className="py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-1"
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
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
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
                        : 'bg-white dark:bg-[#0F172A] text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-sm'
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
            className="fixed bottom-24 left-1/2 -translate-x-1/2 w-[92%] max-w-md bg-white dark:bg-[#0F172A] rounded-3xl p-4 shadow-2xl border border-blue-200 dark:border-slate-700 z-40 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Minta Izin Belanja ke Pasangan</span>
              <button
                type="button"
                onClick={() => setShowApprovalForm(false)}
                className="p-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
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
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                placeholder="Nominal (Rp)"
                value={approvalAmount}
                onChange={(e) => setApprovalAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
              />
              <select
                value={approvalCategory}
                onChange={(e) => setApprovalCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
        <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 p-3 space-y-2 z-30">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setShowApprovalForm(!showApprovalForm)}
              className="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-blue-500/30 text-[11px] font-bold flex items-center gap-1"
            >
              <ShoppingBag className="w-3 h-3" /> Minta Izin Belanja
            </button>
            {['Sudah kubayar ya 👍', 'Oke setuju sayang', 'Cek saldo kas dulu'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => sendChatMessage({ text: chip, type: 'text' })}
                className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium hover:bg-slate-200 dark:hover:bg-slate-700"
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
              className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="p-2.5 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white hover:bg-blue-900 transition"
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
  const activeInstallmentsList = visibleInstallments.filter(
    (ins) => (Number(ins.paidCount) || 0) < (Number(ins.totalTenor) || 1)
  );

  return (
    <div className="min-h-screen bg-[#F3F6FB] dark:bg-[#060D1A] text-slate-900 dark:text-slate-100 pb-28 max-w-md mx-auto relative shadow-2xl transition-colors duration-200">
      {/* Universal Delete Confirmation Modal */}
      <ConfirmDeleteModal
        pendingDelete={pendingDelete}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (pendingDelete?.onConfirm) await pendingDelete.onConfirm();
          setPendingDelete(null);
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] bg-[#0B192C] text-white px-4 py-2.5 rounded-2xl shadow-xl border border-sky-400/30 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* REVISI #1: Floating Incoming Message Notification Banner */}
      {newMsgBanner && !showChat && (
        <div
          onClick={() => {
            setNewMsgBanner(null);
            setShowChat(true);
          }}
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[60] w-[92%] max-w-md bg-gradient-to-r from-[#0B192C] to-[#1E3A8A] text-white p-3.5 rounded-2xl shadow-2xl border border-sky-400/40 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-300/30 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4 text-sky-300 animate-bounce" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-sky-300">
                Pesan Baru dari {newMsgBanner.senderName || newMsgBanner.senderRole}
              </p>
              <p className="text-xs text-white truncate">{newMsgBanner.text}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2.5 py-1 rounded-xl bg-white text-[#0B192C] text-[11px] font-extrabold">
              Buka
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setNewMsgBanner(null);
              }}
              className="p-1 rounded-lg bg-white/10 text-white/80"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-[#F3F6FB]/90 dark:bg-[#060D1A]/90 backdrop-blur-md px-4 pt-3.5 pb-2.5 border-b border-slate-200/60 dark:border-slate-800/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* REVISI #6: Tombol Kembali Wajib ke Beranda saat tidak di tab Beranda */}
            {activeTab !== 'beranda' ? (
              <button
                type="button"
                onClick={goToBeranda}
                className="px-3 py-2 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-sky-300 dark:text-white" />
                <span>Beranda</span>
              </button>
            ) : (
              <img
                src="/icon-192.png"
                alt="Logo"
                className="w-8 h-8 rounded-xl object-cover shadow-sm shrink-0"
              />
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-extrabold tracking-tight text-[#0B192C] dark:text-white truncate">
                  DompetKeluarga
                </span>
                <span className="hidden sm:inline px-1.5 py-0.5 rounded-md bg-blue-100 dark:bg-blue-500/20 text-blue-800 dark:text-sky-300 text-[9px] font-bold">
                  by dempocreative
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                  {isOnline ? (
                    <Wifi className="w-3 h-3 text-emerald-500" />
                  ) : (
                    <WifiOff className="w-3 h-3 text-amber-500" />
                  )}
                  {isDemoMode ? 'Simulasi Lokal' : `Cloud • ${householdId}`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Demo Role Switcher */}
            {isDemoMode && (
              <button
                onClick={() => setDemoRole(demoRole === 'Suami' ? 'Istri' : 'Suami')}
                className="px-2 py-1.5 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 shadow-sm text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1"
                title="Ganti simulasi akun"
              >
                <span>{demoRole === 'Suami' ? '👨' : '👩'}</span>
                <span>{demoRole}</span>
              </button>
            )}

            {/* REVISI #10: Dark / Light Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-amber-300 shadow-sm hover:opacity-90 transition"
              title={theme === 'dark' ? 'Beralih ke Tema Terang' : 'Beralih ke Tema Gelap'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Chat Button with Real-Time Unread Badge */}
            <button
              onClick={() => setShowChat(true)}
              className="relative p-2.5 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white shadow-md hover:opacity-95 transition"
              title="Obrolan Pasangan"
            >
              <MessageCircle className="w-4 h-4 text-sky-300 dark:text-white" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow">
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

          {/* REVISI #5: Catat Kilat 1-Tap (Dapat Dimodifikasi) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Catat Kilat 1-Tap
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTemplateId(null);
                    setTplIcon('⛽');
                    setTplTitle('');
                    setTplAmount('');
                    setShowTemplateModal(true);
                  }}
                  className="text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0F172A] px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-1"
                >
                  <Settings2 className="w-3 h-3 text-blue-600 dark:text-sky-400" />
                  <span>Atur Template</span>
                </button>
                <button
                  onClick={() => {
                    setTxTab('transfer');
                    setShowTxModal(true);
                  }}
                  className="text-[11px] font-bold text-blue-700 dark:text-sky-400 flex items-center gap-1"
                >
                  <ArrowLeftRight className="w-3 h-3" /> Pindah
                </button>
              </div>
            </div>

            {quickTemplates.length === 0 ? (
              <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                  Belum ada tombol catat kilat.
                </p>
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                >
                  + Buat Template Catat Kilat
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {quickTemplates.map((qa) => (
                  <button
                    key={qa.id || qa.title}
                    onClick={() => {
                      const defaultW =
                        qa.scope === 'private'
                          ? visibleWallets.find((w) => w.scope === 'private') || visibleWallets[0]
                          : visibleWallets.find((w) => w.scope === 'shared') || visibleWallets[0];
                      if (!defaultW) {
                        triggerToast('Buat dompet terlebih dahulu di tab Dompet');
                        return;
                      }
                      recordTransaction({
                        title: qa.title,
                        amount: qa.amount,
                        type: 'expense',
                        category: qa.category,
                        walletId: defaultW.id,
                        scope: qa.scope || 'shared',
                      });
                    }}
                    className="bg-white dark:bg-[#0F172A] p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm hover:border-blue-300 dark:hover:border-blue-500/50 active:scale-[0.98] transition text-left flex items-center gap-2.5"
                  >
                    <span className="text-lg">{qa.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {qa.title}
                      </p>
                      <p className="text-[11px] font-mono text-blue-600 dark:text-sky-400 font-semibold tabular-nums">
                        {formatCompactIDR(qa.amount)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* REVISI #11: Ringkasan Cicilan Aktif di Beranda */}
          {activeInstallmentsList.length > 0 && (
            <section className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                  Cicilan Berjalan ({activeInstallmentsList.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('rencana');
                    setPlanSubTab('cicilan');
                  }}
                  className="text-[11px] font-bold text-blue-700 dark:text-sky-400"
                >
                  Kelola Semua →
                </button>
              </div>
              <div className="space-y-2">
                {activeInstallmentsList.slice(0, 2).map((ins) => {
                  const pct = Math.min(
                    100,
                    Math.round(((Number(ins.paidCount) || 0) / (Number(ins.totalTenor) || 1)) * 100)
                  );
                  return (
                    <div
                      key={ins.id}
                      className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/70 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {ins.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Angsuran ke-{(Number(ins.paidCount) || 0) + 1} dari {ins.totalTenor} bln •{' '}
                            <span className="font-mono font-bold text-violet-700 dark:text-violet-300">
                              {formatIDR(ins.monthlyAmount)}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenPayInstallment(ins)}
                          className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold shrink-0"
                        >
                          Bayar
                        </button>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-violet-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* REVISI #9: Pengingat Tagihan Bulanan (Penjelasan Jelas + Tambah, Edit, Reset, Hapus) */}
          <section className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                  Pengingat Tagihan Bulanan
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {bills.some((b) => b.paid) && (
                  <button
                    type="button"
                    onClick={handleResetAllBills}
                    className="px-2 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold flex items-center gap-1"
                    title="Reset status lunas untuk bulan baru"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenBillForm(null)}
                  className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Tambah
                </button>
              </div>
            </div>

            <div className="p-2.5 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 flex items-start gap-2 text-[11px] text-blue-900 dark:text-sky-200 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <span>
                Daftar pengingat tagihan wajib tiap bulan (WiFi, listrik, air, dll). Klik{' '}
                <strong>Bayar</strong> untuk otomatis memotong saldo Kas Bersama &amp; menandai lunas bulan ini.
              </span>
            </div>

            {bills.length === 0 ? (
              <div className="text-center py-4 text-xs text-slate-400">
                Belum ada pengingat tagihan bulanan. Klik <strong>+ Tambah</strong> di atas untuk membuat jadwal.
              </div>
            ) : (
              <div className="space-y-2">
                {bills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-700/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {bill.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Jatuh tempo tgl {bill.dueDay} •{' '}
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {formatIDR(bill.amount)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {bill.paid ? (
                        <span className="px-2.5 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                          Lunas
                        </span>
                      ) : (
                        <button
                          onClick={() => handlePayBill(bill)}
                          className="px-2.5 py-1.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-[11px] font-bold hover:opacity-90 transition"
                        >
                          Bayar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleOpenBillForm(bill)}
                        className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600"
                        title="Ubah tagihan"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({
                            title: 'Hapus Pengingat Tagihan?',
                            description: `Pengingat tagihan "${bill.title}" (${formatIDR(bill.amount)}) akan dihapus dari daftar.`,
                            onConfirm: () => handleDeleteBill(bill),
                          })
                        }
                        className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                        title="Hapus tagihan"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* REVISI #4 & #7: Recent Family Activity Feed dengan Hapus Riwayat + Penyesuaian Saldo */}
          <section className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Aktivitas Keuangan
              </h2>
              <button
                onClick={handleExportCSV}
                className="text-[11px] font-bold text-blue-700 dark:text-sky-400 flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> CSV
              </button>
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'expense', label: 'Keluar' },
                { id: 'income', label: 'Masuk' },
                { id: 'transfer', label: 'Transfer' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTxFilterType(f.id)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition ${
                    txFilterType === f.id
                      ? 'bg-[#0B192C] dark:bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredTransactions.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-6">
                Belum ada riwayat transaksi pada kategori ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(showAllTransactions ? filteredTransactions : filteredTransactions.slice(0, 8)).map(
                  (tx) => (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${
                            tx.type === 'income'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : tx.type === 'transfer'
                              ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400'
                              : 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300'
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
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {tx.title}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {tx.ownerRole === 'Suami' ? '👨' : '👩'} {tx.ownerRole} • {tx.walletName}
                            {tx.type === 'transfer' && tx.toWalletName ? ` → ${tx.toWalletName}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p
                            className={`text-xs font-extrabold font-mono tabular-nums ${
                              tx.type === 'income'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : tx.type === 'transfer'
                                ? 'text-sky-600 dark:text-sky-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}
                            {hideBalances ? '••••' : formatIDR(tx.amount)}
                          </p>
                          <p className="text-[10px] text-slate-400">{tx.date}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Hapus Riwayat Transaksi?',
                              description: `Catatan "${tx.title}" (${formatIDR(tx.amount)}) pada ${tx.date} akan dihapus.`,
                              impact:
                                tx.type === 'income'
                                  ? `Saldo dompet "${tx.walletName}" akan otomatis dikurangi sebesar ${formatIDR(tx.amount)}.`
                                  : tx.type === 'transfer'
                                  ? `Saldo "${tx.walletName}" dikembalikan +${formatIDR(tx.amount)} dan "${tx.toWalletName}" dikurangi -${formatIDR(tx.amount)}.`
                                  : `Saldo dompet "${tx.walletName}" akan otomatis dikembalikan sebesar +${formatIDR(tx.amount)}.`,
                              onConfirm: () => handleDeleteTransaction(tx),
                            })
                          }
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition"
                          title="Hapus riwayat yang salah"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {filteredTransactions.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllTransactions(!showAllTransactions)}
                className="w-full py-2 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold"
              >
                {showAllTransactions
                  ? 'Tampilkan Lebih Ringkas'
                  : `Lihat Semua Riwayat (${filteredTransactions.length})`}
              </button>
            )}
          </section>

          {/* Developer Credit Footer */}
          <footer className="text-center pt-1 pb-2">
            <p className="text-[11px] text-slate-400">
              DompetKeluarga v4.2 • Dikembangkan oleh{' '}
              <span className="font-bold text-slate-600 dark:text-slate-300">dempocreative</span>
            </p>
          </footer>
        </main>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: DOMPET (REVISI #3: HAPUS DOMPET DENGAN KONFIRMASI)            */}
      {/* ==================================================================== */}
      {activeTab === 'dompet' && (
        <main className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">Dompet & Rekening</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Pisahkan kas bersama & pegangan pribadi</p>
            </div>
            <button
              onClick={() => setShowWalletModal(true)}
              className="px-3 py-2 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 text-sky-300 dark:text-white" /> Dompet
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
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[10px] font-bold uppercase tracking-wider">
                    {w.scope === 'shared' ? '👥 Kas Bersama' : `🔒 Pribadi ${w.ownerRole}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-sky-200">•••• {w.last4 || '8821'}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          title: `Hapus Dompet "${w.name}"?`,
                          description: `Dompet "${w.name}" dengan saldo saat ini ${formatIDR(w.balance)} akan dihapus dari daftar dompet.`,
                          impact:
                            'Riwayat transaksi lama tetap tersimpan untuk arsip laporan, namun dompet ini tidak lagi masuk dalam total saldo aktif.',
                          onConfirm: () => handleDeleteWallet(w),
                        })
                      }
                      className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-500/80 text-white/90 transition"
                      title="Hapus dompet"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
      {/* TAB 3: RENCANA, CICILAN, RUTIN & RAPOR                               */}
      {/* ==================================================================== */}
      {activeTab === 'rencana' && (
        <main className="p-4 space-y-4">
          {/* 5 Sub-tabs including Cicilan */}
          <div className="grid grid-cols-5 p-1 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            {[
              { id: 'anggaran', label: 'Anggaran' },
              { id: 'impian', label: 'Target' },
              { id: 'cicilan', label: 'Cicilan' },
              { id: 'rutin', label: 'Rutin' },
              { id: 'rapor', label: 'Rapor' },
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => setPlanSubTab(st.id)}
                className={`py-2 rounded-xl text-[11px] font-bold transition ${
                  planSubTab === st.id
                    ? 'bg-[#0B192C] dark:bg-blue-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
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
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Batas Anggaran Bulanan</h2>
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
                    className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{b.category}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-blue-700 dark:text-sky-400">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Hapus Pos Anggaran?',
                              description: `Batas anggaran bulanan untuk kategori "${b.category}" (${formatIDR(b.limit)}) akan dihapus.`,
                              onConfirm: () => handleDeleteBudget(b),
                            })
                          }
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600"
                          title="Hapus anggaran"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          pct >= 90 ? 'bg-rose-500' : pct >= 75 ? 'bg-amber-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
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
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Target Tabungan Bersama</h2>
                <button
                  onClick={() => setShowGoalModal(true)}
                  className="px-3 py-1.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5 text-sky-300 dark:text-white" /> Target Baru
                </button>
              </div>
              {goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current / (g.target || 1)) * 100));
                return (
                  <div
                    key={g.id}
                    className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">{g.title}</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Target: {g.deadline}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 font-mono text-xs font-bold">
                          {pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Hapus Target Tabungan?',
                              description: `Target tabungan "${g.title}" akan dihapus dari daftar impian keluarga.`,
                              onConfirm: () => handleDeleteGoal(g),
                            })
                          }
                          className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                          title="Hapus target"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0B192C] to-[#2563EB]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-slate-900 dark:text-white">{formatIDR(g.current)}</span>
                      <span className="text-slate-400">dari {formatIDR(g.target)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">👨 Suami: </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                          {formatCompactIDR(g.suamiContrib)}
                        </span>
                      </div>
                      <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">👩 Istri: </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                          {formatCompactIDR(g.istriContrib)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setShowGoalDepositModal(g);
                        setGoalDepositWalletId(visibleWallets[0]?.id || '');
                      }}
                      className="w-full py-2.5 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-sky-300 text-xs font-bold hover:bg-blue-100 transition"
                    >
                      + Setor Tabungan Sekarang
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* REVISI #11: SUBTAB C: FITUR PEMBAYARAN CICILAN */}
          {planSubTab === 'cicilan' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Pembayaran Cicilan</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pantau tenor &amp; bayar angsuran bulanan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenInstallmentForm(null)}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Cicilan
                </button>
              </div>

              {visibleInstallments.length === 0 ? (
                <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada daftar cicilan atau angsuran yang dicatat.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenInstallmentForm(null)}
                    className="px-4 py-2 rounded-2xl bg-violet-600 text-white text-xs font-bold"
                  >
                    + Tambah Cicilan Baru
                  </button>
                </div>
              ) : (
                visibleInstallments.map((ins) => {
                  const paidC = Number(ins.paidCount) || 0;
                  const totalT = Math.max(1, Number(ins.totalTenor) || 1);
                  const isCompleted = paidC >= totalT;
                  const pct = Math.min(100, Math.round((paidC / totalT) * 100));
                  const remainingMonths = Math.max(0, totalT - paidC);
                  const remainingTotal = remainingMonths * (Number(ins.monthlyAmount) || 0);

                  return (
                    <div
                      key={ins.id}
                      className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                              {ins.title}
                            </h3>
                            {isCompleted && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                                LUNAS 🎉
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            Jatuh tempo tgl {ins.dueDay} • {ins.scope === 'private' ? '🔒 Pribadi' : '👥 Bersama'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenInstallmentForm(ins)}
                            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-600"
                            title="Edit cicilan"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPendingDelete({
                                title: 'Hapus Data Cicilan?',
                                description: `Cicilan "${ins.title}" (${paidC}/${totalT} bulan) akan dihapus dari daftar.`,
                                impact: 'Riwayat pembayaran angsuran sebelumnya di buku kas tidak akan terhapus.',
                                onConfirm: () => handleDeleteInstallment(ins),
                              })
                            }
                            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600"
                            title="Hapus cicilan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isCompleted ? 'bg-emerald-500' : 'bg-violet-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80">
                          <p className="text-slate-500 dark:text-slate-400">Angsuran / Bulan</p>
                          <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                            {formatIDR(ins.monthlyAmount)}
                          </p>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80">
                          <p className="text-slate-500 dark:text-slate-400">
                            Sisa ({remainingMonths}x lagi)
                          </p>
                          <p className="font-mono font-bold text-violet-700 dark:text-violet-300 mt-0.5">
                            {formatIDR(remainingTotal)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>
                          Progres: {paidC} dari {totalT} bulan
                        </span>
                        <span className="font-bold text-violet-600 dark:text-violet-400">{pct}%</span>
                      </div>

                      {!isCompleted && (
                        <button
                          type="button"
                          onClick={() => handleOpenPayInstallment(ins)}
                          className="w-full py-2.5 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition"
                        >
                          Bayar Angsuran Ke-{paidC + 1} ({formatCompactIDR(ins.monthlyAmount)})
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* REVISI #8: SUBTAB D: JADWAL TRANSAKSI BERULANG (DAPAT DIATUR LENGKAP) */}
          {planSubTab === 'rutin' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Jadwal Transaksi Rutin</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Atur gaji &amp; pengeluaran tetap tiap bulan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenRecurringForm(null)}
                  className="px-3 py-1.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-sky-300 dark:text-white" /> Tambah Rutin
                </button>
              </div>

              {recurring.length === 0 ? (
                <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-6 border border-slate-200/80 dark:border-slate-800 text-center space-y-2.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada jadwal transaksi rutin. Buat jadwal gaji bulanan atau belanja tetap agar tinggal 1-klik catat.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenRecurringForm(null)}
                    className="px-4 py-2 rounded-2xl bg-blue-600 text-white text-xs font-bold"
                  >
                    + Buat Jadwal Rutin Pertama
                  </button>
                </div>
              ) : (
                recurring.map((r) => (
                  <div
                    key={r.id}
                    className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{r.title}</span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                            Tgl {r.dayOfMonth}
                          </span>
                        </div>
                        <p
                          className={`text-xs font-mono font-bold mt-1 tabular-nums ${
                            r.type === 'income'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-blue-700 dark:text-sky-400'
                          }`}
                        >
                          {r.type === 'income' ? '+' : '-'}
                          {formatIDR(r.amount)}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{r.category}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenRecurringForm(r)}
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-blue-600"
                          title="Edit jadwal rutin"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              title: 'Hapus Jadwal Rutin?',
                              description: `Jadwal rutin "${r.title}" (${formatIDR(r.amount)}) akan dihapus.`,
                              onConfirm: () => handleDeleteRecurring(r),
                            })
                          }
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600"
                          title="Hapus jadwal rutin"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleRecurring(r)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold ${
                          r.active
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}
                      >
                        {r.active ? '● Aktif' : '○ Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRunRecurringNow(r)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-[11px] font-bold"
                      >
                        Catat Sekarang
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* SUBTAB E: RAPOR BULANAN & DONUT CHART */}
          {planSubTab === 'rapor' && (
            <div className="space-y-4">
              <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">Komposisi Pengeluaran</h2>
                  <span className="text-xs font-mono font-bold text-blue-700 dark:text-sky-400">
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
                        selectedSlice === idx
                          ? 'bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30'
                          : 'bg-slate-50 dark:bg-slate-800/70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: c.color }}
                        />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{c.name}</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums">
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
      {/* TAB 4: KELUARGA, TEMA & PANDUAN INSTALL HP                           */}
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

          {/* REVISI #10: Pengaturan Tema Terang & Gelap */}
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tampilan Tema Aplikasi
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`py-3 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-2 transition ${
                  theme === 'light'
                    ? 'bg-[#0B192C] text-white border-[#0B192C] shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Tema Terang</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`py-3 px-3 rounded-2xl text-xs font-bold border flex items-center justify-center gap-2 transition ${
                  theme === 'dark'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                <Moon className="w-4 h-4 text-sky-300" />
                <span>Tema Gelap</span>
              </button>
            </div>
          </div>

          {/* Connected Members */}
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Anggota Keluarga Terhubung
            </h3>
            <div className="space-y-2">
              {memberList.map((m, idx) => (
                <div
                  key={m.uid || idx}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-blue-100 dark:bg-blue-500/20 text-blue-900 dark:text-sky-300 flex items-center justify-center text-base">
                      {m.role === 'Suami' ? '👨' : '👩'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{m.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.email || m.role}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    {m.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Install PWA Guide */}
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              Cara Pasang Jadi Aplikasi di HP
            </h3>
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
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
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl p-4 border border-blue-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
                Pengembang Aplikasi
              </p>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">dempocreative</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">DompetKeluarga v4.2 • Keuangan Keluarga Terpadu</p>
            </div>
            <img
              src="/icon-192.png"
              alt="DompetKeluarga"
              className="w-10 h-10 rounded-2xl object-cover shadow"
            />
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-3 rounded-2xl bg-red-50 dark:bg-rose-500/15 text-red-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>{isDemoMode ? 'Keluar dari Mode Simulasi' : 'Keluar Akun'}</span>
          </button>
        </main>
      )}

      {/* ==================================================================== */}
      {/* FLOATING BOTTOM NAVIGATION BAR (4 TABS + CENTER ADD BUTTON)          */}
      {/* ==================================================================== */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-3 py-2 z-30">
        <div className="grid grid-cols-5 items-center">
          <button
            onClick={() => setActiveTab('beranda')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'beranda'
                ? 'text-[#0B192C] dark:text-sky-400 font-bold'
                : 'text-slate-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px]">Beranda</span>
          </button>

          <button
            onClick={() => setActiveTab('dompet')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'dompet'
                ? 'text-[#0B192C] dark:text-sky-400 font-bold'
                : 'text-slate-400'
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
              className="-mt-7 w-13 h-13 p-3.5 rounded-2xl bg-gradient-to-br from-[#0B192C] via-[#1E3A8A] to-[#2563EB] text-white shadow-xl border-4 border-[#F3F6FB] dark:border-[#060D1A] active:scale-95 transition"
              title="Catat Transaksi"
            >
              <Plus className="w-6 h-6 text-sky-300" />
            </button>
          </div>

          <button
            onClick={() => setActiveTab('rencana')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'rencana'
                ? 'text-[#0B192C] dark:text-sky-400 font-bold'
                : 'text-slate-400'
            }`}
          >
            <PieChart className="w-5 h-5" />
            <span className="text-[10px]">Rencana</span>
          </button>

          <button
            onClick={() => setActiveTab('keluarga')}
            className={`flex flex-col items-center gap-1 py-1 ${
              activeTab === 'keluarga'
                ? 'text-[#0B192C] dark:text-sky-400 font-bold'
                : 'text-slate-400'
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
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Catat Transaksi</h3>
              <button
                onClick={() => setShowTxModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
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
                    txTab === t.id
                      ? 'bg-[#0B192C] dark:bg-blue-600 text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {txTab !== 'transfer' && (
              <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-100 dark:border-blue-500/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-blue-900 dark:text-sky-300 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
                    Smart Paste Notifikasi QRIS / m-Banking
                  </span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {SMART_PASTE_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => handleApplySmartPaste(s.text)}
                      className="shrink-0 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-[10px] font-semibold text-blue-700 dark:text-sky-300"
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
                    className="flex-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-700 text-[11px] text-slate-900 dark:text-white"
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
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="0"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    {txTab === 'transfer' ? 'Dari Dompet' : 'Dompet'}
                  </label>
                  <select
                    value={txWalletId}
                    onChange={(e) => setTxWalletId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Ke Dompet
                    </label>
                    <select
                      value={txToWalletId}
                      onChange={(e) => setTxToWalletId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Kategori
                    </label>
                    <select
                      value={txCategory}
                      onChange={(e) => setTxCategory(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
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
                          ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-600 text-blue-800 dark:text-sky-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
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
      {/* REVISI #5: MODAL KELOLA TEMPLATE CATAT KILAT                         */}
      {/* ==================================================================== */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Atur Template Catat Kilat
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowTemplateModal(false);
                  setEditingTemplateId(null);
                }}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Existing Templates List */}
            <div className="space-y-2">
              {quickTemplates.map((qa) => (
                <div
                  key={qa.id || qa.title}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-base">{qa.icon}</span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{qa.title}</p>
                      <p className="text-[10px] font-mono text-blue-600 dark:text-sky-400">
                        {formatIDR(qa.amount)} • {qa.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditTemplateStart(qa)}
                      className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600"
                      title="Edit template"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({
                          title: 'Hapus Template Catat Kilat?',
                          description: `Tombol cepat "${qa.title}" (${formatIDR(qa.amount)}) akan dihapus dari Beranda.`,
                          onConfirm: () => handleDeleteTemplate(qa),
                        })
                      }
                      className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                      title="Hapus template"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add / Edit Template Form */}
            <form
              onSubmit={handleSaveTemplateForm}
              className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {editingTemplateId ? 'Ubah Template Terpilih' : '+ Tambah Template Baru'}
                </span>
                {editingTemplateId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTemplateId(null);
                      setTplTitle('');
                      setTplAmount('');
                    }}
                    className="text-[11px] font-bold text-blue-600 dark:text-sky-400"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              {/* Icon Presets */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {QUICK_ICON_PRESETS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setTplIcon(ic)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0 border ${
                      tplIcon === ic
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {ic}
                  </button>
                ))}
              </div>

              <input
                type="text"
                required
                placeholder="Nama Tombol (misal: Kopi Susu / Parkir)"
                value={tplTitle}
                onChange={(e) => setTplTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Nominal (Rp)"
                  value={tplAmount}
                  onChange={(e) => setTplAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                />
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                className="w-full py-2.5 rounded-xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
              >
                {editingTemplateId ? 'Simpan Perubahan Template' : 'Tambahkan Template'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => saveQuickTemplatesList(DEFAULT_QUICK_ACTIONS, 'Template dikembalikan ke bawaan')}
              className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold"
            >
              Reset ke 4 Template Bawaan
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* REVISI #9: MODAL TAMBAH / EDIT PENGINGAT TAGIHAN BULANAN             */}
      {/* ==================================================================== */}
      {showBillModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveBillForm}
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingBillId ? 'Ubah Pengingat Tagihan' : 'Tambah Pengingat Tagihan Bulanan'}
              </h3>
              <button
                type="button"
                onClick={() => setShowBillModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Nama Tagihan (misal: Listrik PLN / WiFi)"
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={1}
                placeholder="Nominal Tagihan (Rp)"
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                required
                min={1}
                max={31}
                placeholder="Tgl Jatuh Tempo (1-31)"
                value={billDueDay}
                onChange={(e) => setBillDueDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Dompet Pembayar Default
              </label>
              <select
                value={billWalletId}
                onChange={(e) => setBillWalletId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {visibleWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
            >
              Simpan Pengingat Tagihan
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* REVISI #8: MODAL TAMBAH / EDIT JADWAL TRANSAKSI RUTIN                */}
      {/* ==================================================================== */}
      {showRecurringModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRecurringForm}
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingRecurringId ? 'Ubah Jadwal Rutin' : 'Tambah Jadwal Transaksi Rutin'}
              </h3>
              <button
                type="button"
                onClick={() => setShowRecurringModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
              {[
                { id: 'expense', label: 'Pengeluaran Rutin' },
                { id: 'income', label: 'Pemasukan Rutin' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRecType(t.id)}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    recType === t.id
                      ? 'bg-[#0B192C] dark:bg-blue-600 text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              placeholder={recType === 'income' ? 'Misal: Gaji Bulanan' : 'Misal: SPP Sekolah / Beras Bulanan'}
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                min={1}
                placeholder="Nominal (Rp)"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                required
                min={1}
                max={31}
                placeholder="Tanggal tiap bulan (1-31)"
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={recWalletId}
                onChange={(e) => setRecWalletId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {visibleWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>

              <select
                value={recType === 'income' ? 'Gaji & Pemasukan' : recCategory}
                onChange={(e) => setRecCategory(e.target.value)}
                disabled={recType === 'income'}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
            >
              Simpan Jadwal Rutin
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* REVISI #11: MODAL TAMBAH / EDIT CICILAN                              */}
      {/* ==================================================================== */}
      {showInstallmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveInstallmentForm}
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingInstallmentId ? 'Ubah Data Cicilan' : 'Tambah Cicilan / Angsuran'}
              </h3>
              <button
                type="button"
                onClick={() => setShowInstallmentModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              required
              placeholder="Nama Cicilan (misal: Cicilan Motor / KPR Rumah)"
              value={insTitle}
              onChange={(e) => setInsTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Angsuran per Bulan (Rp)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="1000000"
                  value={insMonthlyAmount}
                  onChange={(e) => setInsMonthlyAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Tgl Jatuh Tempo (1-31)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={31}
                  value={insDueDay}
                  onChange={(e) => setInsDueDay(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Total Tenor (Bulan)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={insTotalTenor}
                  onChange={(e) => setInsTotalTenor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Sudah Dibayar (Bulan)
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={insPaidCount}
                  onChange={(e) => setInsPaidCount(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={insWalletId}
                onChange={(e) => setInsWalletId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {visibleWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <select
                value={insScope}
                onChange={(e) => setInsScope(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                <option value="shared">👥 Cicilan Bersama</option>
                <option value="private">🔒 Cicilan Pribadi</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-violet-600 text-white text-xs font-bold"
            >
              Simpan Data Cicilan
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* REVISI #11: MODAL KONFIRMASI BAYAR ANGSURAN CICILAN                  */}
      {/* ==================================================================== */}
      {showPayInstallmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPayInstallment}
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Bayar Angsuran Ke-{(Number(showPayInstallmentModal.paidCount) || 0) + 1}
              </h3>
              <button
                type="button"
                onClick={() => setShowPayInstallmentModal(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-violet-50 dark:bg-violet-500/15 border border-violet-200 dark:border-violet-500/30 text-xs text-violet-950 dark:text-violet-200">
              <p className="font-bold">{showPayInstallmentModal.title}</p>
              <p className="text-[11px] mt-0.5">
                Tenor: {(Number(showPayInstallmentModal.paidCount) || 0) + 1} dari{' '}
                {showPayInstallmentModal.totalTenor} bulan
              </p>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Nominal Pembayaran (Rp)
              </label>
              <input
                type="number"
                required
                min={1}
                value={payInsAmount}
                onChange={(e) => setPayInsAmount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-bold text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Sumber Dompet
              </label>
              <select
                value={payInsWalletId}
                onChange={(e) => setPayInsWalletId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              >
                {visibleWallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({formatCompactIDR(w.balance)})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md"
            >
              Konfirmasi &amp; Catat Pembayaran
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: TAMBAH DOMPET                                                 */}
      {/* ==================================================================== */}
      {showWalletModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateWallet}
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Tambah Dompet / Rekening</h3>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newWalletType}
                onChange={(e) => setNewWalletType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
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
                      ? 'bg-blue-50 dark:bg-blue-500/20 border-blue-600 text-blue-800 dark:text-sky-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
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
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Buat Target Tabungan</h3>
              <button
                type="button"
                onClick={() => setShowGoalModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                placeholder="Nominal Target (Rp)"
                value={newGoalTarget}
                onChange={(e) => setNewGoalTarget(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
              />
              <input
                type="text"
                placeholder="Tenggat (misal: Des 2027)"
                value={newGoalDeadline}
                onChange={(e) => setNewGoalDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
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
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Setor: {showGoalDepositModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setShowGoalDepositModal(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-sm font-bold text-slate-900 dark:text-white"
            />
            <select
              value={goalDepositWalletId}
              onChange={(e) => setGoalDepositWalletId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
            className="bg-white dark:bg-[#0F172A] rounded-3xl max-w-md w-full p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Tambah Pos Anggaran</h3>
              <button
                type="button"
                onClick={() => setShowBudgetModal(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={newBudgetCat}
              onChange={(e) => setNewBudgetCat(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#0B192C] dark:bg-blue-600 text-white text-xs font-bold"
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
