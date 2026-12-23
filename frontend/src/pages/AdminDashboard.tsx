import { Dialog } from '@base-ui/react/dialog';
import {
  Apple,
  BarChart3,
  Bell,
  CalendarCheck,
  CalendarDays,
  CreditCard,
  FileHeart,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Palette,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  ShieldAlert,
  Star,
  Trash2,
  Trophy,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { MemberPlansAdminPanel } from '../components/admin/MemberPlansAdminPanel';
import { ScheduleAdminPanel } from '../components/admin/ScheduleAdminPanel';
import { WebsiteCustomizerPanel } from '../components/admin/WebsiteCustomizerPanel';
import { useAuth } from '../context/useAuth';
import { useSiteConfig } from '../context/useSiteConfig';
import { apiRequest } from '../services/api';
import type {
  MedicalRecordData,
  MonthlyFinancialSummary,
  PeriodSummary,
  UserRole,
} from '../types/auth';
import type { CoachAchievement, MembershipPlan, TrainerProfile } from '../types/site';

type AdminTab =
  | 'overview'
  | 'members'
  | 'plans'
  | 'trainers'
  | 'payments'
  | 'attendance'
  | 'memberPlans'
  | 'schedule'
  | 'finance'
  | 'achievements'
  | 'reviews'
  | 'medical'
  | 'notifications'
  | 'inquiries'
  | 'customize'
  | 'audit'
  | 'settings';

interface FinanceReportResponse {
  year: number;
  formula: string;
  monthly: MonthlyFinancialSummary[];
  quarterly: PeriodSummary[];
  yearly: PeriodSummary;
  rentSettings: { id: string; amountInr: number; effectiveFrom: string; notes: string | null }[];
}

interface AdminMemberRow {
  id: string;
  role?: UserRole;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string | null;
  address?: string | null;
  profileImageUrl?: string | null;
  isActive: boolean;
  subscriptions: { status: string; expiryDate: string; plan: { label: string } }[];
}

interface ExpenseRow {
  id: string;
  category: string;
  title: string;
  amountInr: number;
  expenseDate: string;
  monthKey: string;
  notes: string | null;
}

interface ReviewRow {
  id: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
  user: { fullName: string; email: string };
}

interface PaymentRow {
  id: string;
  amountInr: number;
  status: string;
  receiptNumber: string;
  paymentMethod: string;
  createdAt: string;
  user: { fullName: string; email: string };
  plan: { label: string };
}

interface AttendanceRow {
  id: string;
  checkInTime: string;
  notes: string | null;
  user: { id: string; fullName: string; phone: string };
}

interface AuditLogRow {
  id: string;
  action: string;
  entityType: string;
  actorRole: string | null;
  createdAt: string;
  actor?: { fullName: string } | null;
}

interface EmailTemplateRow {
  id: string;
  key: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}

interface InquiryRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  message: string;
  type?: 'CONTACT' | 'FREE_TRIAL';
  preferredDate?: string | null;
  createdAt: string;
}

export function AdminDashboard() {
  const { user, logout, hasRole } = useAuth();
  const { config } = useSiteConfig();
  const navigate = useNavigate();
  const isSuperAdmin = hasRole('SUPER_ADMIN');
  const isManagerOrAbove = hasRole('SUPER_ADMIN', 'MANAGER');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<{
    totalMembers: number;
    activeMemberships: number;
    todayAttendance: number;
    pendingReviews: number;
    newInquiries: number;
    currentMonth: MonthlyFinancialSummary;
  } | null>(null);

  const [members, setMembers] = useState<AdminMemberRow[]>([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [debouncedMemberSearch, setDebouncedMemberSearch] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedMemberSearch(memberSearch), 300);
    return () => window.clearTimeout(timer);
  }, [memberSearch]);
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [trainers, setTrainers] = useState<TrainerProfile[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [financeYear, setFinanceYear] = useState(() => new Date().getFullYear());
  const [financeView, setFinanceView] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');
  const [financeReport, setFinanceReport] = useState<FinanceReportResponse | null>(null);
  const [achievements, setAchievements] = useState<(CoachAchievement & { eventDate?: string })[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateRow[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRow[]>([]);

  // Edit / Create User Modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uRole, setURole] = useState<UserRole>('MEMBER');
  const [uDob, setUDob] = useState('');
  const [uAddress, setUAddress] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uPassword, setUPassword] = useState('');

  // Edit / Create Plan Modal (Fees Details)
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [pLabel, setPLabel] = useState('');
  const [pDuration, setPDuration] = useState<1 | 2 | 3 | 6 | 12>(1);
  const [pPrice, setPPrice] = useState('1000');
  const [pTagline, setPTagline] = useState('');
  const [pFeaturesText, setPFeaturesText] = useState('');
  const [pPopular, setPPopular] = useState(false);
  const [pActive, setPActive] = useState(true);
  const [pOrder, setPOrder] = useState('1');

  // Edit / Create Trainer Modal
  const [trainerModalOpen, setTrainerModalOpen] = useState(false);
  const [editingTrainerId, setEditingTrainerId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tRole, setTRole] = useState('Personal Trainer');
  const [tSpecialty, setTSpecialty] = useState('');
  const [tBio, setTBio] = useState('');
  const [tImage, setTImage] = useState('/images/coach-training.jpg');
  const [tHead, setTHead] = useState(false);
  const [tActive, setTActive] = useState(true);
  const [tOrder, setTOrder] = useState('1');

  // Manual Payment Form
  const [mpUserId, setMpUserId] = useState('');
  const [mpPlanId, setMpPlanId] = useState('');
  const [mpMethod, setMpMethod] = useState<'CASH' | 'UPI' | 'BANK_TRANSFER'>('CASH');
  const [mpNotes, setMpNotes] = useState('');

  // Edit Email Template Modal
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplateRow | null>(null);

  // Monthly Gym Rent form
  const [rentAmount, setRentAmount] = useState('');
  const [rentEffectiveFrom, setRentEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 7));
  const [rentNotes, setRentNotes] = useState('');

  // Other expense form
  const [expCategory, setExpCategory] = useState('ELECTRICITY');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Coach Ajay Achievement form
  const [achTitle, setAchTitle] = useState('');
  const [achComp, setAchComp] = useState('');
  const [achCat, setAchCat] = useState('Bodybuilding');
  const [achAward, setAchAward] = useState('');
  const [achDate, setAchDate] = useState('');
  const [achDesc, setAchDesc] = useState('');
  const [achPhotoUrl, setAchPhotoUrl] = useState('');
  const [achCertUrl, setAchCertUrl] = useState('');
  const [achPublished, setAchPublished] = useState(false);

  // Restricted Medical lookup
  const [medMemberId, setMedMemberId] = useState('');
  const [medReason, setMedReason] = useState('');
  const [medResult, setMedResult] = useState<(MedicalRecordData & { member?: { fullName: string } }) | null>(null);

  // Broadcast notification form
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [bSendEmail, setBSendEmail] = useState(false);

  // Password change
  const [currPwd, setCurrPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest<NonNullable<typeof overview>>('/admin/overview');
      setOverview(res);
    } catch {
      // ignore
    }
  }, []);

  const loadTab = useCallback(
    async (target: AdminTab) => {
      try {
        if (target === 'overview') {
          await loadOverview();
          if (isManagerOrAbove) {
            const rep = await apiRequest<FinanceReportResponse>(
              `/admin/finance/report?year=${financeYear}`,
            );
            setFinanceReport(rep);
          }
        } else if (target === 'members') {
          const scopeQuery = isSuperAdmin ? '&scope=all' : '';
          const res = await apiRequest<{ members: AdminMemberRow[] }>(
            `/admin/members?search=${encodeURIComponent(debouncedMemberSearch)}${scopeQuery}`,
          );
          setMembers(res.members);
        } else if (target === 'plans' && isManagerOrAbove) {
          const res = await apiRequest<{ plans: MembershipPlan[] }>('/admin/plans');
          setPlans(res.plans);
        } else if (target === 'trainers') {
          const res = await apiRequest<{ trainers: TrainerProfile[] }>('/admin/trainers');
          setTrainers(res.trainers);
        } else if (target === 'payments' && isManagerOrAbove) {
          const [payRes, memRes, planRes] = await Promise.all([
            apiRequest<{ payments: PaymentRow[] }>('/admin/payments'),
            apiRequest<{ members: AdminMemberRow[] }>('/admin/members'),
            apiRequest<{ plans: MembershipPlan[] }>('/admin/plans'),
          ]);
          setPayments(payRes.payments);
          setMembers(memRes.members);
          setPlans(planRes.plans);
        } else if (target === 'attendance') {
          const [attRes, memRes] = await Promise.all([
            apiRequest<{ records: AttendanceRow[] }>(`/admin/attendance?date=${attendanceDate}`),
            apiRequest<{ members: AdminMemberRow[] }>('/admin/members'),
          ]);
          setAttendance(attRes.records);
          setMembers(memRes.members);
        } else if (target === 'finance' && isManagerOrAbove) {
          const [expRes, repRes] = await Promise.all([
            apiRequest<{ expenses: ExpenseRow[] }>('/admin/expenses'),
            apiRequest<FinanceReportResponse>(`/admin/finance/report?year=${financeYear}`),
          ]);
          setExpenses(expRes.expenses);
          setFinanceReport(repRes);
        } else if (target === 'achievements' && isSuperAdmin) {
          const res = await apiRequest<{ achievements: (CoachAchievement & { eventDate?: string })[] }>(
            '/admin/achievements',
          );
          setAchievements(res.achievements);
        } else if (target === 'reviews' && isManagerOrAbove) {
          const res = await apiRequest<{ reviews: ReviewRow[] }>('/admin/reviews');
          setReviews(res.reviews);
        } else if (target === 'medical' && isSuperAdmin) {
          const memRes = await apiRequest<{ members: AdminMemberRow[] }>('/admin/members');
          setMembers(memRes.members);
        } else if (target === 'notifications' && isSuperAdmin) {
          const res = await apiRequest<{ templates: EmailTemplateRow[] }>('/admin/email-templates');
          setTemplates(res.templates);
        } else if (target === 'inquiries' && isManagerOrAbove) {
          const res = await apiRequest<{ inquiries: InquiryRow[] }>('/admin/inquiries');
          setInquiries(res.inquiries);
        } else if (target === 'audit' && isSuperAdmin) {
          const res = await apiRequest<{ logs: AuditLogRow[] }>('/admin/audit-logs');
          setAuditLogs(res.logs);
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load section.');
      }
    },
    [attendanceDate, debouncedMemberSearch, financeYear, isManagerOrAbove, isSuperAdmin, loadOverview],
  );

  useEffect(() => {
    void loadTab(tab);
  }, [tab, loadTab]);

  // --- User Modal helpers ---
  const openCreateUser = () => {
    setEditingUserId(null);
    setUName('');
    setUEmail('');
    setUPhone('');
    setURole('MEMBER');
    setUDob('');
    setUAddress('');
    setUActive(true);
    setUPassword('');
    setUserModalOpen(true);
  };

  const openEditUser = (m: AdminMemberRow) => {
    setEditingUserId(m.id);
    setUName(m.fullName);
    setUEmail(m.email);
    setUPhone(m.phone);
    setURole(m.role ?? 'MEMBER');
    setUDob(m.dateOfBirth ? m.dateOfBirth.slice(0, 10) : '');
    setUAddress(m.address ?? '');
    setUActive(m.isActive);
    setUPassword('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingUserId) {
        await apiRequest(`/admin/members/${editingUserId}`, {
          method: 'PUT',
          body: JSON.stringify({
            fullName: uName.trim(),
            email: uEmail.trim(),
            phone: uPhone.trim(),
            role: uRole,
            dateOfBirth: uDob || null,
            address: uAddress.trim() || null,
            isActive: uActive,
            newPassword: uPassword || '',
          }),
        });
        toast.success('User details updated.');
      } else {
        await apiRequest('/admin/members', {
          method: 'POST',
          body: JSON.stringify({
            fullName: uName.trim(),
            email: uEmail.trim(),
            phone: uPhone.trim(),
            role: uRole,
            dateOfBirth: uDob || null,
            address: uAddress.trim() || null,
            isActive: uActive,
            password: uPassword,
          }),
        });
        toast.success('New user created.');
      }
      setUserModalOpen(false);
      void loadTab('members');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save user.');
    }
  };

  // --- Plan / Fees Modal helpers ---
  const openCreatePlan = () => {
    setEditingPlanId(null);
    setPLabel('1 Month');
    setPDuration(1);
    setPPrice('1000');
    setPTagline('');
    setPFeaturesText('Full gym floor access\nBMI & body-fat tracking\nDigital payment receipt');
    setPPopular(false);
    setPActive(true);
    setPOrder(String(plans.length + 1));
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: MembershipPlan) => {
    setEditingPlanId(plan.id);
    setPLabel(plan.label);
    setPDuration(plan.durationMonths);
    setPPrice(String(plan.priceInr ?? 1000));
    setPTagline(plan.tagline);
    setPFeaturesText((plan.features ?? []).join('\n'));
    setPPopular(Boolean(plan.popular));
    setPActive(plan.active);
    setPOrder(String(plan.displayOrder ?? 1));
    setPlanModalOpen(true);
  };

  const handleSavePlan = async (e: FormEvent) => {
    e.preventDefault();
    const features = pFeaturesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (features.length === 0) {
      toast.error('Add at least one feature bullet line.');
      return;
    }
    const payload = {
      label: pLabel.trim(),
      durationMonths: pDuration,
      priceInr: Number(pPrice),
      tagline: pTagline.trim(),
      features,
      popular: pPopular,
      active: pActive,
      displayOrder: Number(pOrder) || 0,
    };
    try {
      if (editingPlanId) {
        await apiRequest(`/admin/plans/${editingPlanId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Membership plan & fees updated.');
      } else {
        await apiRequest('/admin/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Membership plan created.');
      }
      setPlanModalOpen(false);
      void loadTab('plans');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Only Super Admin can edit plans & fees.');
    }
  };

  // --- Trainer Modal helpers ---
  const openCreateTrainer = () => {
    setEditingTrainerId(null);
    setTName('');
    setTRole('Personal Trainer');
    setTSpecialty('');
    setTBio('');
    setTImage('/images/coach-training.jpg');
    setTHead(false);
    setTActive(true);
    setTOrder(String(trainers.length + 1));
    setTrainerModalOpen(true);
  };

  const openEditTrainer = (t: TrainerProfile) => {
    setEditingTrainerId(t.id);
    setTName(t.name);
    setTRole(t.role);
    setTSpecialty(t.specialty);
    setTBio(t.bio);
    setTImage(t.imageUrl);
    setTHead(Boolean(t.isHeadCoach));
    setTActive(t.active !== false);
    setTOrder(String(t.displayOrder ?? 1));
    setTrainerModalOpen(true);
  };

  const handleSaveTrainer = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: tName.trim(),
      role: tRole.trim(),
      specialty: tSpecialty.trim(),
      bio: tBio.trim(),
      imageUrl: tImage.trim(),
      isHeadCoach: tHead,
      active: tActive,
      displayOrder: Number(tOrder) || 0,
    };
    try {
      if (editingTrainerId) {
        await apiRequest(`/admin/trainers/${editingTrainerId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        toast.success('Trainer profile updated.');
      } else {
        await apiRequest('/admin/trainers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success('Trainer added.');
      }
      setTrainerModalOpen(false);
      void loadTab('trainers');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Only Super Admin can edit trainers.');
    }
  };

  const handleRecordManualPayment = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/payments/manual', {
        method: 'POST',
        body: JSON.stringify({
          userId: mpUserId,
          planId: mpPlanId,
          paymentMethod: mpMethod,
          notes: mpNotes.trim() || undefined,
        }),
      });
      setMpNotes('');
      toast.success('Verified manual payment recorded & membership activated.');
      void loadTab('payments');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not record payment.');
    }
  };

  const handleSetRent = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/rent-settings', {
        method: 'POST',
        body: JSON.stringify({
          amountInr: Number(rentAmount),
          effectiveFrom: rentEffectiveFrom,
          notes: rentNotes.trim() || undefined,
        }),
      });
      setRentAmount('');
      setRentNotes('');
      toast.success(`Recurring monthly gym rent saved (effective ${rentEffectiveFrom}).`);
      void loadTab('finance');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save rent setting.');
    }
  };

  const handleAddExpense = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: expCategory,
          title: expTitle.trim(),
          amountInr: Number(expAmount),
          expenseDate: expDate,
        }),
      });
      setExpTitle('');
      setExpAmount('');
      toast.success('Expense recorded.');
      void loadTab('finance');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add expense.');
    }
  };

  const handleMarkAttendance = async (userId: string) => {
    try {
      await apiRequest('/admin/attendance', {
        method: 'POST',
        body: JSON.stringify({ userId, dateKey: attendanceDate }),
      });
      toast.success('Attendance marked.');
      void loadTab('attendance');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to mark attendance.');
    }
  };

  const handleUploadAsset = async (
    e: ChangeEvent<HTMLInputElement>,
    folder: 'achievements' | 'certificates' | 'trainers',
    setter: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('folder', folder);
    try {
      const res = await apiRequest<{ url: string }>('/admin/upload', { method: 'POST', body: fd });
      setter(res.url);
      toast.success('File uploaded.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleAddAchievement = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/achievements', {
        method: 'POST',
        body: JSON.stringify({
          title: achTitle.trim(),
          competitionName: achComp.trim(),
          category: achCat.trim(),
          awardOrMedal: achAward.trim(),
          eventDate: achDate,
          description: achDesc.trim(),
          photoUrl: achPhotoUrl || null,
          certificateUrl: achCertUrl || null,
          published: achPublished,
          displayOrder: achievements.length + 1,
        }),
      });
      setAchTitle('');
      setAchComp('');
      setAchAward('');
      setAchDate('');
      setAchDesc('');
      setAchPhotoUrl('');
      setAchCertUrl('');
      toast.success('Coach achievement saved.');
      void loadTab('achievements');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save achievement.');
    }
  };

  const handleModerateReview = async (id: string, approved: boolean) => {
    try {
      await apiRequest(`/admin/reviews/${id}/moderate`, {
        method: 'PATCH',
        body: JSON.stringify({ approved }),
      });
      toast.success(approved ? 'Review published.' : 'Review hidden.');
      void loadTab('reviews');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Moderation failed.');
    }
  };

  const handleFetchMedical = async (e: FormEvent) => {
    e.preventDefault();
    if (!medMemberId || medReason.trim().length < 5) {
      toast.error('Select a member and enter an explicit authorized purpose (min 5 chars).');
      return;
    }
    try {
      const res = await apiRequest<{
        medical: (MedicalRecordData & { member?: { fullName: string } }) | null;
        message?: string;
      }>(`/admin/medical/${medMemberId}?reason=${encodeURIComponent(medReason.trim())}`);
      setMedResult(res.medical);
      if (!res.medical) toast.info(res.message ?? 'No medical record found.');
      else toast.success('Medical record decrypted (access logged).');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Access denied.');
    }
  };

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/notifications/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title: bTitle, message: bMessage, sendEmail: bSendEmail }),
      });
      setBTitle('');
      setBMessage('');
      toast.success('Announcement broadcast sent.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Broadcast failed.');
    }
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingTemplate) return;
    try {
      await apiRequest(`/admin/email-templates/${editingTemplate.key}`, {
        method: 'PUT',
        body: JSON.stringify({
          subject: editingTemplate.subject,
          htmlBody: editingTemplate.htmlBody,
          textBody: editingTemplate.textBody,
        }),
      });
      toast.success('Email template updated.');
      setEditingTemplate(null);
      void loadTab('notifications');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save template.');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currPwd, newPassword: newPwd }),
      });
      setCurrPwd('');
      setNewPwd('');
      toast.success('Password updated securely.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not change password.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, visible: true },
    { id: 'members', label: isSuperAdmin ? 'Users & Members' : 'Members', icon: Users, visible: true },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck, visible: true },
    { id: 'memberPlans', label: 'Workout & Diet', icon: Apple, visible: true },
    { id: 'schedule', label: 'Class Schedule', icon: CalendarDays, visible: true },
    { id: 'trainers', label: 'Trainers', icon: UserCog, visible: true },
    { id: 'plans', label: 'Plans & Fees', icon: CreditCard, visible: isManagerOrAbove },
    { id: 'payments', label: 'Payments', icon: BarChart3, visible: isManagerOrAbove },
    { id: 'finance', label: 'Rent & Profit', icon: ReceiptIndianRupee, visible: isManagerOrAbove },
    { id: 'reviews', label: 'Reviews', icon: Star, visible: isManagerOrAbove },
    { id: 'inquiries', label: 'Inquiries', icon: Mail, visible: isManagerOrAbove },
    { id: 'achievements', label: 'Achievements', icon: Trophy, visible: isSuperAdmin },
    { id: 'medical', label: 'Medical Access', icon: FileHeart, visible: isSuperAdmin },
    { id: 'notifications', label: 'Emails & Alerts', icon: Bell, visible: isSuperAdmin },
    { id: 'customize', label: 'Website Builder', icon: Palette, visible: isSuperAdmin },
    { id: 'audit', label: 'Audit Logs', icon: ShieldAlert, visible: isSuperAdmin },
    { id: 'settings', label: 'Security', icon: Lock, visible: true },
  ];

  return (
    <div className="min-h-dvh bg-[var(--color-bg)] text-[var(--color-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="font-display text-2xl font-bold uppercase">
              {config.logoText}
            </Link>
            <span className="rounded-full bg-[var(--color-primary)]/20 px-2.5 py-0.5 text-xs font-semibold text-[var(--color-secondary)]">
              {user?.role.replace('_', ' ')}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              className="btn-press hidden min-h-9 items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-white sm:inline-flex"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" /> Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="btn-press inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 text-xs font-semibold text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="lg:col-span-3">
          <nav
            aria-label="Admin sections"
            className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2 lg:flex-col"
          >
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`btn-press flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium sm:text-sm lg:w-full ${
                      tab === item.id
                        ? 'bg-[var(--color-primary)] font-bold text-[var(--color-on-primary)]'
                        : 'text-[var(--color-muted)] hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
          </nav>
        </aside>

        <main className="min-w-0 lg:col-span-9">
          {!isSuperAdmin && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/10 p-4 text-sm text-white">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-secondary)]" aria-hidden="true" />
              <p>
                Signed in as <strong>{user?.role.replace('_', ' ')}</strong>. Full website editing, per-line color/font/text controls, user editing, and fee controls require signing in with the <strong>Super Admin</strong> account.
              </p>
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              {isSuperAdmin && (
                <div className="rounded-2xl border border-[var(--color-primary)]/40 bg-[var(--color-surface)] p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-bold uppercase text-white">
                        Quick Edit Controls
                      </h2>
                      <p className="text-xs text-[var(--color-muted)]">
                        Jump straight to editing colors, fonts, Home page sentences, users, fees, or rent.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setTab('customize')}
                      className="btn-press flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/15 p-4 text-left hover:bg-[var(--color-primary)]/25"
                    >
                      <Palette className="h-5 w-5 text-[var(--color-secondary)]" aria-hidden="true" />
                      <span className="text-sm font-bold text-white">Edit Full Website</span>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        Colors, fonts, per-line text, logo &amp; animation
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('members')}
                      className="btn-press flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-left hover:border-[var(--color-secondary)]"
                    >
                      <Users className="h-5 w-5 text-[var(--color-secondary)]" aria-hidden="true" />
                      <span className="text-sm font-bold text-white">Edit Users &amp; Roles</span>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        Add, edit all details, disable or delete users
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('plans')}
                      className="btn-press flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-left hover:border-[var(--color-secondary)]"
                    >
                      <CreditCard className="h-5 w-5 text-[var(--color-secondary)]" aria-hidden="true" />
                      <span className="text-sm font-bold text-white">Edit Plans &amp; Fees</span>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        Change ₹ prices, taglines &amp; plan features
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('finance')}
                      className="btn-press flex cursor-pointer flex-col items-start gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-left hover:border-[var(--color-secondary)]"
                    >
                      <ReceiptIndianRupee className="h-5 w-5 text-[var(--color-secondary)]" aria-hidden="true" />
                      <span className="text-sm font-bold text-white">Rent &amp; Profit</span>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        Monthly gym rent, expenses &amp; net profit
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Total Members', value: overview?.totalMembers ?? '—' },
                  { label: 'Active Memberships', value: overview?.activeMemberships ?? '—' },
                  { label: 'Today Attendance', value: overview?.todayAttendance ?? '—' },
                  { label: 'Pending Reviews', value: overview?.pendingReviews ?? '—' },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                  >
                    <p className="text-xs text-[var(--color-muted)] uppercase">{kpi.label}</p>
                    <p className="font-display tabular-nums mt-1 text-3xl font-bold text-white">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {overview && isManagerOrAbove && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {[
                    ['Month Revenue', overview.currentMonth.totalRevenue, 'text-[var(--color-accent)]'],
                    ['Monthly Gym Rent', overview.currentMonth.monthlyGymRent, 'text-[var(--color-secondary)]'],
                    ['Other Expenses', overview.currentMonth.otherExpenses, 'text-slate-300'],
                    ['Total Expenses', overview.currentMonth.totalExpenses, 'text-red-300'],
                    [
                      'Net Profit',
                      overview.currentMonth.netProfit,
                      overview.currentMonth.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400',
                    ],
                  ].map(([label, val, cls]) => (
                    <div
                      key={String(label)}
                      className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    >
                      <p className="text-[11px] text-[var(--color-muted)] uppercase">{label}</p>
                      <p className={`font-display tabular-nums mt-1 text-2xl font-bold ${cls}`}>
                        ₹{Number(val).toLocaleString('en-IN')}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {financeReport && isManagerOrAbove && (
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                  <h2 className="font-display text-2xl font-bold uppercase">
                    {financeYear} Revenue vs Rent &amp; Expenses vs Net Profit
                  </h2>
                  <div className="mt-4 h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={financeReport.monthly}>
                        <CartesianGrid stroke="rgba(148,163,184,0.12)" />
                        <XAxis dataKey="monthKey" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0B101A',
                            border: '1px solid rgba(148,163,184,0.2)',
                            borderRadius: '12px',
                          }}
                        />
                        <Legend />
                        <Bar dataKey="totalRevenue" name="Revenue" fill="#2563EB" />
                        <Bar dataKey="monthlyGymRent" name="Gym Rent" fill="#60A5FA" />
                        <Bar dataKey="otherExpenses" name="Other Expenses" fill="#64748B" />
                        <Bar dataKey="netProfit" name="Net Profit" fill="#38BDF8" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'members' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search users by name, email, or phone..."
                  className="min-h-11 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => void loadTab('members')}
                  className="btn-press min-h-11 cursor-pointer rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 text-sm font-semibold text-white"
                >
                  Search
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={openCreateUser}
                    className="btn-press inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
                  >
                    <Plus className="h-4 w-4" /> Add User
                  </button>
                )}
              </div>
              {/* Mobile cards so Edit & Delete are always visible without horizontal scrolling */}
              <div className="space-y-3 md:hidden">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-base font-bold text-white">{m.fullName}</p>
                        <p className="mt-0.5 text-xs font-semibold text-[var(--color-secondary)]">
                          {(m.role ?? 'MEMBER').replace('_', ' ')}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          m.isActive
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {m.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[var(--color-muted)]">
                      <p className="tabular-nums break-all">Phone: <span className="text-slate-200">{m.phone}</span></p>
                      <p className="break-all">Email: <span className="text-slate-200">{m.email}</span></p>
                    </div>
                    {isSuperAdmin && (
                      <div className="mt-3 flex gap-2 border-t border-[var(--color-border)] pt-3">
                        <button
                          type="button"
                          onClick={() => openEditUser(m)}
                          className="btn-press inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 text-xs font-bold text-[var(--color-on-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit Full Details
                        </button>
                        {m.id !== user?.id && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm('Delete this member account? This cannot be undone.')) return;
                              await apiRequest(`/admin/members/${m.id}`, { method: 'DELETE' });
                              toast.success('User deleted.');
                              void loadTab('members');
                            }}
                            className="btn-press inline-flex min-h-10 cursor-pointer items-center justify-center rounded-xl border border-red-500/40 px-3 text-xs font-semibold text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span className="sr-only">Delete</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table with Actions right next to Name so Edit is always immediately visible */}
              <div className="hidden overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                    <tr>
                      <th className="px-4 py-3">Name</th>
                      {isSuperAdmin && <th className="px-4 py-3">Actions</th>}
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Phone</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {members.map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3 font-semibold text-white">{m.fullName}</td>
                        {isSuperAdmin && (
                          <td className="px-4 py-3">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditUser(m)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[var(--color-primary)]/20 px-2.5 py-1 text-xs font-semibold text-[var(--color-secondary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-on-primary)]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                              </button>
                              {m.id !== user?.id && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!window.confirm('Delete this member account? This cannot be undone.')) return;
                              await apiRequest(`/admin/members/${m.id}`, { method: 'DELETE' });
                                    toast.success('User deleted.');
                                    void loadTab('members');
                                  }}
                                  className="cursor-pointer rounded-lg border border-red-500/40 px-2.5 py-1 text-xs text-red-300"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                        <td className="px-4 py-3 text-xs text-[var(--color-secondary)]">
                          {(m.role ?? 'MEMBER').replace('_', ' ')}
                        </td>
                        <td className="tabular-nums px-4 py-3">{m.phone}</td>
                        <td className="px-4 py-3">{m.email}</td>
                        <td className="px-4 py-3">
                          {m.isActive ? (
                            <span className="text-emerald-400">Active</span>
                          ) : (
                            <span className="text-red-400">Disabled</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'plans' && isManagerOrAbove && (
            <div className="space-y-4">
              {isSuperAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openCreatePlan}
                    className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
                  >
                    <Plus className="h-4 w-4" /> Add Membership Plan
                  </button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-2xl font-bold uppercase">{plan.label}</h3>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${plan.active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/5 text-[var(--color-muted)]'}`}>
                          {plan.active ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-muted)]">{plan.tagline}</p>
                      <p className="font-display tabular-nums mt-3 text-3xl font-bold text-[var(--color-secondary)]">
                        ₹{(plan.priceInr ?? 0).toLocaleString('en-IN')}
                      </p>
                      <ul className="mt-3 space-y-1 text-xs text-slate-300">
                        {(plan.features ?? []).map((f, i) => (
                          <li key={i}>• {f}</li>
                        ))}
                      </ul>
                    </div>
                    {isSuperAdmin && (
                      <div className="mt-4 space-y-2">
                        <button
                          type="button"
                          onClick={() => openEditPlan(plan)}
                          className="btn-press inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-3 py-2 text-xs font-bold text-[var(--color-on-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit Fee &amp; Details
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete the ${plan.label} plan? If members have paid for it, it will be hidden instead so receipts stay valid.`,
                              )
                            )
                              return;
                            try {
                              const res = await apiRequest<{ message: string }>(
                                `/admin/plans/${plan.id}`,
                                { method: 'DELETE' },
                              );
                              toast.success(res.message);
                              void loadTab('plans');
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : 'Could not delete plan.',
                              );
                            }
                          }}
                          className="btn-press inline-flex min-h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-red-500/40 px-3 py-2 text-xs font-semibold text-red-300"
                        >
                          Delete / Hide Plan
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'trainers' && (
            <div className="space-y-4">
              {isSuperAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={openCreateTrainer}
                    className="btn-press inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
                  >
                    <Plus className="h-4 w-4" /> Add Trainer
                  </button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {trainers.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                  >
                    <div className="flex gap-4">
                      <img
                        src={t.imageUrl}
                        alt={t.name}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover"
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold uppercase">{t.name}</h3>
                        <p className="text-xs text-[var(--color-secondary)]">{t.role}</p>
                        <p className="mt-1 text-xs text-[var(--color-muted)]">{t.specialty}</p>
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-3">
                        <button
                          type="button"
                          onClick={() => openEditTrainer(t)}
                          className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm('Delete this trainer profile? This cannot be undone.')) return;
                              await apiRequest(`/admin/trainers/${t.id}`, { method: 'DELETE' });
                            toast.success('Trainer deleted.');
                            void loadTab('trainers');
                          }}
                          className="cursor-pointer rounded-lg border border-red-500/40 px-3 py-1 text-xs text-red-300"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'memberPlans' && <MemberPlansAdminPanel />}

          {tab === 'schedule' && <ScheduleAdminPanel canEdit={isManagerOrAbove} />}

          {tab === 'finance' && isManagerOrAbove && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[var(--color-primary)]/40 bg-[var(--color-surface)] p-6">
                <h2 className="font-display text-2xl font-bold uppercase">
                  Monthly Gym Rent Setting (Recurring)
                </h2>
                <p className="mt-1 text-xs text-[var(--color-muted)]">
                  Formula: <strong>Net Profit = Total Verified Revenue − (Other Operating Expenses + Monthly Gym Rent)</strong>.
                  Configured rent applies automatically from its effective date and prevents double-counting.
                </p>

                {isSuperAdmin && (
                  <form onSubmit={handleSetRent} className="mt-4 grid gap-3 sm:grid-cols-4">
                    <input
                      type="number"
                      min="0"
                      required
                      value={rentAmount}
                      onChange={(e) => setRentAmount(e.target.value)}
                      placeholder="Rent ₹ (e.g. 15000)"
                      className="tabular-nums min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                    />
                    <input
                      type="month"
                      required
                      value={rentEffectiveFrom}
                      onChange={(e) => setRentEffectiveFrom(e.target.value)}
                      className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                    />
                    <input
                      type="text"
                      value={rentNotes}
                      onChange={(e) => setRentNotes(e.target.value)}
                      placeholder="Notes (optional)"
                      className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
                    >
                      Save Rent Setting
                    </button>
                  </form>
                )}

                {financeReport && financeReport.rentSettings.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {financeReport.rentSettings.map((s) => (
                      <span
                        key={s.id}
                        className="tabular-nums rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs text-white"
                      >
                        From <strong>{s.effectiveFrom}</strong>: ₹{s.amountInr.toLocaleString('en-IN')}/mo
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleAddExpense}
                className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
              >
                <h3 className="font-display text-xl font-bold uppercase">Add Operating Expense</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-5">
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  >
                    {['ELECTRICITY', 'SALARIES', 'EQUIPMENT', 'REPAIRS', 'MAINTENANCE', 'RENT', 'OTHER'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    placeholder="Expense description"
                    className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  />
                  <input
                    type="number"
                    min="1"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="Amount ₹"
                    className="tabular-nums min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  />
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  />
                  <button
                    type="submit"
                    className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]"
                  >
                    Record Expense
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    {(['monthly', 'quarterly', 'yearly'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setFinanceView(mode)}
                        className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold uppercase ${
                          financeView === mode
                            ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                            : 'border border-[var(--color-border)] text-[var(--color-muted)]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    value={financeYear}
                    onChange={(e) => setFinanceYear(Number(e.target.value))}
                    className="tabular-nums min-h-10 w-28 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                  />
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Period</th>
                        <th className="px-3 py-2.5">Total Revenue</th>
                        <th className="px-3 py-2.5">Gym Rent</th>
                        <th className="px-3 py-2.5">Other Expenses</th>
                        <th className="px-3 py-2.5">Total Expenses</th>
                        <th className="px-3 py-2.5">Net Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]">
                      {financeReport &&
                        (financeView === 'monthly'
                          ? financeReport.monthly
                          : financeView === 'quarterly'
                            ? financeReport.quarterly
                            : [financeReport.yearly]
                        ).map((row) => {
                          const label = 'monthKey' in row ? row.monthKey : row.label;
                          return (
                            <tr key={label}>
                              <td className="tabular-nums px-3 py-2.5 font-semibold text-white">{label}</td>
                              <td className="tabular-nums px-3 py-2.5 text-[var(--color-accent)]">₹{row.totalRevenue.toLocaleString('en-IN')}</td>
                              <td className="tabular-nums px-3 py-2.5 text-[var(--color-secondary)]">₹{row.monthlyGymRent.toLocaleString('en-IN')}</td>
                              <td className="tabular-nums px-3 py-2.5">₹{row.otherExpenses.toLocaleString('en-IN')}</td>
                              <td className="tabular-nums px-3 py-2.5">₹{row.totalExpenses.toLocaleString('en-IN')}</td>
                              <td className={`tabular-nums px-3 py-2.5 font-bold ${row.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                                ₹{row.netProfit.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                <table className="w-full min-w-[580px] text-left text-sm">
                  <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Amount</th>
                      {isSuperAdmin && <th className="px-4 py-3 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {expenses.map((exp) => (
                      <tr key={exp.id}>
                        <td className="tabular-nums px-4 py-3">{exp.expenseDate.slice(0, 10)}</td>
                        <td className="px-4 py-3 text-xs font-semibold">{exp.category}</td>
                        <td className="px-4 py-3">{exp.title}</td>
                        <td className="tabular-nums px-4 py-3">₹{exp.amountInr.toLocaleString('en-IN')}</td>
                        {isSuperAdmin && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm('Delete this expense entry? This cannot be undone.')) return;
                              await apiRequest(`/admin/expenses/${exp.id}`, { method: 'DELETE' });
                                toast.success('Expense deleted.');
                                void loadTab('finance');
                              }}
                              className="cursor-pointer p-1 text-[var(--color-muted)] hover:text-red-400"
                              aria-label="Delete expense"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'attendance' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
                <input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                  className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
                />
                <span className="text-xs text-[var(--color-muted)]">
                  Manual check-in (QR entry intentionally excluded)
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {members.map((m) => {
                  const present = attendance.some((a) => a.user.id === m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{m.fullName}</p>
                        <p className="tabular-nums text-xs text-[var(--color-muted)]">{m.phone}</p>
                      </div>
                      <button
                        type="button"
                        disabled={present}
                        onClick={() => handleMarkAttendance(m.id)}
                        className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold ${
                          present
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        }`}
                      >
                        {present ? 'Present' : 'Mark Present'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'payments' && isManagerOrAbove && (
            <div className="space-y-5">
              {isSuperAdmin && (
                <form
                  onSubmit={handleRecordManualPayment}
                  className="grid gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:grid-cols-5"
                >
                  <select
                    required
                    value={mpUserId}
                    onChange={(e) => setMpUserId(e.target.value)}
                    className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  >
                    <option value="">Select Member...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName}</option>
                    ))}
                  </select>
                  <select
                    required
                    value={mpPlanId}
                    onChange={(e) => setMpPlanId(e.target.value)}
                    className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  >
                    <option value="">Select Plan...</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} — ₹{p.priceInr}
                      </option>
                    ))}
                  </select>
                  <select
                    value={mpMethod}
                    onChange={(e) => setMpMethod(e.target.value as 'CASH' | 'UPI' | 'BANK_TRANSFER')}
                    className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  >
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  </select>
                  <input
                    type="text"
                    value={mpNotes}
                    onChange={(e) => setMpNotes(e.target.value)}
                    placeholder="Notes (opt)"
                    className="min-h-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="btn-press min-h-10 cursor-pointer rounded-xl bg-[var(--color-primary)] px-3 text-xs font-bold text-[var(--color-on-primary)]"
                  >
                    Record Payment
                  </button>
                </form>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-muted)] uppercase">
                    <tr>
                      <th className="px-4 py-3">Receipt</th>
                      <th className="px-4 py-3">Member</th>
                      <th className="px-4 py-3">Plan</th>
                      <th className="px-4 py-3">Amount</th>
                      <th className="px-4 py-3">Method</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-border)]">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="tabular-nums px-4 py-3 font-semibold">{p.receiptNumber}</td>
                        <td className="px-4 py-3">{p.user.fullName}</td>
                        <td className="px-4 py-3">{p.plan.label}</td>
                        <td className="tabular-nums px-4 py-3">₹{p.amountInr.toLocaleString('en-IN')}</td>
                        <td className="px-4 py-3">{p.paymentMethod}</td>
                        <td className="px-4 py-3">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'achievements' && isSuperAdmin && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddAchievement}
                className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
              >
                <h2 className="font-display text-2xl font-bold uppercase">
                  Add Verified Coach Ajay Achievement
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input required value={achTitle} onChange={(e) => setAchTitle(e.target.value)} placeholder="Achievement title" className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <input required value={achComp} onChange={(e) => setAchComp(e.target.value)} placeholder="Competition name" className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <input required value={achCat} onChange={(e) => setAchCat(e.target.value)} placeholder="Category" className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <input required value={achAward} onChange={(e) => setAchAward(e.target.value)} placeholder="Award or Medal" className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <input required type="date" value={achDate} onChange={(e) => setAchDate(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 text-xs text-white">
                      <Upload className="h-3.5 w-3.5" /> Photo
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadAsset(e, 'achievements', setAchPhotoUrl)} />
                    </label>
                    <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-3 text-xs text-white">
                      <Upload className="h-3.5 w-3.5" /> Certificate
                      <input type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => handleUploadAsset(e, 'certificates', setAchCertUrl)} />
                    </label>
                  </div>
                </div>
                <textarea required rows={2} value={achDesc} onChange={(e) => setAchDesc(e.target.value)} placeholder="Description..." className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white" />
                <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                  <input type="checkbox" checked={achPublished} onChange={(e) => setAchPublished(e.target.checked)} className="accent-[var(--color-primary)]" />
                  Publish immediately on public Coach Achievements page
                </label>
                <button type="submit" className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 text-sm font-bold text-[var(--color-on-primary)]">
                  Save Achievement
                </button>
              </form>

              <div className="space-y-3">
                {achievements.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                    <div>
                      <p className="font-semibold text-white">{a.title}</p>
                      <p className="text-xs text-[var(--color-muted)]">{a.competitionName} • {a.awardOrMedal}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/admin/achievements/${a.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({ published: !a.published }),
                          });
                          void loadTab('achievements');
                        }}
                        className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs text-white"
                      >
                        {a.published ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm('Delete this achievement? This cannot be undone.')) return;
                              await apiRequest(`/admin/achievements/${a.id}`, { method: 'DELETE' });
                          void loadTab('achievements');
                        }}
                        className="cursor-pointer rounded-lg border border-red-500/40 px-3 py-1 text-xs text-red-300"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'reviews' && isManagerOrAbove && (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div>
                    <p className="text-sm font-semibold text-white">{rev.user.fullName} • {rev.rating}/5</p>
                    <p className="mt-1 text-xs text-[var(--color-muted)]">{rev.comment}</p>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleModerateReview(rev.id, !rev.approved)} className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 text-xs font-semibold text-white">
                      {rev.approved ? 'Hide' : 'Approve & Publish'}
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm('Delete this review? This cannot be undone.')) return;
                              await apiRequest(`/admin/reviews/${rev.id}`, { method: 'DELETE' });
                          void loadTab('reviews');
                        }}
                        className="cursor-pointer rounded-lg border border-red-500/40 px-3 py-1 text-xs text-red-300"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'inquiries' && isManagerOrAbove && (
            <div className="space-y-3">
              {inquiries.length === 0 ? (
                <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center text-sm text-[var(--color-muted)]">
                  No contact inquiries submitted yet.
                </div>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="flex flex-wrap items-center gap-2 font-bold text-white">
                        {inq.name} • {inq.phone}
                        {inq.type === 'FREE_TRIAL' && (
                          <span className="rounded-full bg-[var(--color-primary)]/20 px-2 py-0.5 text-[11px] font-bold text-[var(--color-secondary)] uppercase">
                            Free trial
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-[var(--color-muted)]">{inq.createdAt.slice(0, 10)}</span>
                    </div>
                    {inq.email && <p className="text-xs text-[var(--color-secondary)]">{inq.email}</p>}
                    {inq.preferredDate && (
                      <p className="tabular-nums text-xs text-[var(--color-muted)]">
                        Preferred date: {inq.preferredDate.slice(0, 10)}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-slate-300">{inq.message}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'medical' && isSuperAdmin && (
            <div className="space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 p-4 text-xs text-blue-200">
                Super Admin restricted access only. Every decryption request requires an explicit
                authorized purpose and is permanently written to <code>MedicalAccessLog</code>.
              </div>
              <form onSubmit={handleFetchMedical} className="grid gap-3 sm:grid-cols-3">
                <select required value={medMemberId} onChange={(e) => setMedMemberId(e.target.value)} className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white">
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.fullName} ({m.phone})</option>
                  ))}
                </select>
                <input required value={medReason} onChange={(e) => setMedReason(e.target.value)} placeholder="Authorized access reason (min 5 chars)" className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <button type="submit" className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-4 text-sm font-bold text-[var(--color-on-primary)]">
                  Decrypt &amp; View (Logged)
                </button>
              </form>
              {medResult && (
                <dl className="grid gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs text-[var(--color-muted)]">Conditions</dt><dd>{medResult.conditions || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Injuries</dt><dd>{medResult.injuries || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Medications</dt><dd>{medResult.medications || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Allergies</dt><dd>{medResult.allergies || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Limitations</dt><dd>{medResult.limitations || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Restrictions</dt><dd>{medResult.restrictions || 'None'}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Emergency Contact</dt><dd>{medResult.emergencyName} — {medResult.emergencyPhone}</dd></div>
                  <div><dt className="text-xs text-[var(--color-muted)]">Notes</dt><dd>{medResult.notes || 'None'}</dd></div>
                </dl>
              )}
            </div>
          )}

          {tab === 'notifications' && isSuperAdmin && (
            <div className="space-y-6">
              <form onSubmit={handleBroadcast} className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold uppercase">Broadcast Announcement &amp; Reminders</h2>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiRequest('/admin/notifications/run-expiry-reminders', { method: 'POST' });
                      toast.success('7-day / 1-day expiry reminder check executed.');
                    }}
                    className="cursor-pointer rounded-xl border border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Run Expiry Job Now
                  </button>
                </div>
                <input required value={bTitle} onChange={(e) => setBTitle(e.target.value)} placeholder="Announcement title" className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-white" />
                <textarea required rows={3} value={bMessage} onChange={(e) => setBMessage(e.target.value)} placeholder="Message..." className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-sm text-white" />
                <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
                  <input type="checkbox" checked={bSendEmail} onChange={(e) => setBSendEmail(e.target.checked)} className="accent-[var(--color-primary)]" />
                  Also deliver via Amazon SES email
                </label>
                <button type="submit" className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 text-sm font-bold text-[var(--color-on-primary)]">
                  Send Announcement
                </button>
              </form>

              <div className="space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
                <h3 className="font-display text-xl font-bold uppercase">Email Templates (Editable)</h3>
                {templates.map((tpl) => (
                  <div key={tpl.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-xs">
                    <div>
                      <p className="font-bold text-white">{tpl.name}</p>
                      <p className="mt-0.5 text-[var(--color-muted)]">Subject: {tpl.subject}</p>
                    </div>
                    <button type="button" onClick={() => setEditingTemplate(tpl)} className="cursor-pointer rounded-lg border border-[var(--color-border)] px-3 py-1 font-semibold text-[var(--color-secondary)]">
                      Edit Template
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'customize' && isSuperAdmin && <WebsiteCustomizerPanel />}

          {tab === 'audit' && isSuperAdmin && (
            <div className="overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="border-b border-[var(--color-border)] text-[var(--color-muted)] uppercase">
                  <tr>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {auditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="tabular-nums px-4 py-2.5">{l.createdAt.slice(0, 19).replace('T', ' ')}</td>
                      <td className="px-4 py-2.5">{l.actor?.fullName ?? 'System'}</td>
                      <td className="px-4 py-2.5">{l.actorRole ?? '—'}</td>
                      <td className="px-4 py-2.5 font-semibold text-white">{l.action}</td>
                      <td className="px-4 py-2.5">{l.entityType}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'settings' && (
            <form onSubmit={handleChangePassword} className="max-w-md space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
              <h2 className="font-display text-2xl font-bold uppercase">Account Security</h2>
              <input type="password" required value={currPwd} onChange={(e) => setCurrPwd(e.target.value)} placeholder="Current password" className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-white" />
              <input type="password" required minLength={8} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="New password (min 8 characters)" className="min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 text-sm text-white" />
              <button type="submit" className="btn-press min-h-11 cursor-pointer rounded-xl bg-[var(--color-primary)] px-5 text-sm font-bold text-[var(--color-on-primary)]">
                Update Password
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Edit / Create User Modal */}
      <Dialog.Root open={userModalOpen} onOpenChange={setUserModalOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-display text-2xl font-bold uppercase">
                {editingUserId ? 'Edit User Details' : 'Create New User'}
              </Dialog.Title>
              <Dialog.Close className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white"><X className="h-4 w-4" /></Dialog.Close>
            </div>
            <form onSubmit={handleSaveUser} className="mt-4 space-y-3">
              <input required value={uName} onChange={(e) => setUName(e.target.value)} placeholder="Full Name" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              <div className="grid gap-3 sm:grid-cols-2">
                <input required type="email" value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="Email" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <input required value={uPhone} onChange={(e) => setUPhone(e.target.value)} placeholder="Phone" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <select value={uRole} onChange={(e) => setURole(e.target.value as UserRole)} className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white">
                  <option value="MEMBER">MEMBER</option>
                  <option value="TRAINER">TRAINER</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                </select>
                <input type="date" value={uDob} onChange={(e) => setUDob(e.target.value)} className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              </div>
              <input value={uAddress} onChange={(e) => setUAddress(e.target.value)} placeholder="Address (optional)" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              <input
                type="password"
                required={!editingUserId}
                minLength={editingUserId ? 0 : 8}
                value={uPassword}
                onChange={(e) => setUPassword(e.target.value)}
                placeholder={editingUserId ? 'New password (leave blank to keep current)' : 'Password (min 8 chars)'}
                className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white"
              />
              <label className="flex items-center gap-2 text-xs text-white">
                <input type="checkbox" checked={uActive} onChange={(e) => setUActive(e.target.checked)} className="accent-[var(--color-primary)]" />
                Account Active
              </label>
              <button type="submit" className="btn-press min-h-11 w-full cursor-pointer rounded-xl bg-[var(--color-primary)] text-sm font-bold text-[var(--color-on-primary)]">
                Save User
              </button>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Edit / Create Plan & Fees Modal */}
      <Dialog.Root open={planModalOpen} onOpenChange={setPlanModalOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-display text-2xl font-bold uppercase">
                {editingPlanId ? 'Edit Plan & Fees' : 'Add Membership Plan'}
              </Dialog.Title>
              <Dialog.Close className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white"><X className="h-4 w-4" /></Dialog.Close>
            </div>
            <form onSubmit={handleSavePlan} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={pLabel} onChange={(e) => setPLabel(e.target.value)} placeholder="Plan Label (e.g. 3 Months)" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <select value={pDuration} onChange={(e) => setPDuration(Number(e.target.value) as 1 | 2 | 3 | 6 | 12)} className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white">
                  {[1, 2, 3, 6, 12].map((m) => (
                    <option key={m} value={m}>{m} Month{m > 1 ? 's' : ''}</option>
                  ))}
                </select>
                <input required type="number" min="100" value={pPrice} onChange={(e) => setPPrice(e.target.value)} placeholder="Fee in INR (₹)" className="tabular-nums min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <input type="number" value={pOrder} onChange={(e) => setPOrder(e.target.value)} placeholder="Display Order" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              </div>
              <input required value={pTagline} onChange={(e) => setPTagline(e.target.value)} placeholder="Short tagline" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              <div>
                <label className="block text-[11px] text-[var(--color-muted)] uppercase">Features (one bullet per line)</label>
                <textarea required rows={4} value={pFeaturesText} onChange={(e) => setPFeaturesText(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white" />
              </div>
              <div className="flex gap-5 text-xs text-white">
                <label className="flex items-center gap-2"><input type="checkbox" checked={pPopular} onChange={(e) => setPPopular(e.target.checked)} className="accent-[var(--color-primary)]" /> Popular Badge</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={pActive} onChange={(e) => setPActive(e.target.checked)} className="accent-[var(--color-primary)]" /> Active &amp; Visible</label>
              </div>
              <button type="submit" className="btn-press min-h-11 w-full cursor-pointer rounded-xl bg-[var(--color-primary)] text-sm font-bold text-[var(--color-on-primary)]">
                Save Plan &amp; Fees
              </button>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Edit / Create Trainer Modal */}
      <Dialog.Root open={trainerModalOpen} onOpenChange={setTrainerModalOpen}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-display text-2xl font-bold uppercase">
                {editingTrainerId ? 'Edit Trainer' : 'Add Trainer'}
              </Dialog.Title>
              <Dialog.Close className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white"><X className="h-4 w-4" /></Dialog.Close>
            </div>
            <form onSubmit={handleSaveTrainer} className="mt-4 space-y-3">
              <input required value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Trainer Name" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={tRole} onChange={(e) => setTRole(e.target.value)} placeholder="Role (e.g. Head Coach)" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <input required value={tSpecialty} onChange={(e) => setTSpecialty(e.target.value)} placeholder="Specialty" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
              </div>
              <textarea required rows={3} value={tBio} onChange={(e) => setTBio(e.target.value)} placeholder="Short bio..." className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-white" />
              <div className="flex items-center gap-2">
                <input required value={tImage} onChange={(e) => setTImage(e.target.value)} placeholder="Photo URL" className="min-h-10 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-xl border border-[var(--color-border)] px-3 text-xs text-white">
                  <Upload className="h-3.5 w-3.5" /> Upload
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUploadAsset(e, 'trainers', setTImage)} />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-5 text-xs text-white">
                <label className="flex items-center gap-2">
                  Display order
                  <input type="number" min="0" value={tOrder} onChange={(e) => setTOrder(e.target.value)} className="tabular-nums min-h-9 w-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm text-white" />
                </label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={tHead} onChange={(e) => setTHead(e.target.checked)} className="accent-[var(--color-primary)]" /> Head Coach</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={tActive} onChange={(e) => setTActive(e.target.checked)} className="accent-[var(--color-primary)]" /> Active</label>
              </div>
              <button type="submit" className="btn-press min-h-11 w-full cursor-pointer rounded-xl bg-[var(--color-primary)] text-sm font-bold text-[var(--color-on-primary)]">
                Save Trainer
              </button>
            </form>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Edit Email Template Modal */}
      <Dialog.Root open={Boolean(editingTemplate)} onOpenChange={(o) => { if (!o) setEditingTemplate(null); }}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs" />
          <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-2xl">
            {editingTemplate && (
              <>
                <div className="flex items-center justify-between">
                  <Dialog.Title className="font-display text-2xl font-bold uppercase">
                    Edit {editingTemplate.name}
                  </Dialog.Title>
                  <Dialog.Close className="cursor-pointer rounded-lg border border-[var(--color-border)] p-1.5 text-white"><X className="h-4 w-4" /></Dialog.Close>
                </div>
                <form onSubmit={handleSaveTemplate} className="mt-4 space-y-3">
                  <input required value={editingTemplate.subject} onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })} placeholder="Subject" className="min-h-10 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm text-white" />
                  <textarea required rows={4} value={editingTemplate.htmlBody} onChange={(e) => setEditingTemplate({ ...editingTemplate, htmlBody: e.target.value })} placeholder="HTML body" className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs text-white font-mono" />
                  <textarea required rows={3} value={editingTemplate.textBody} onChange={(e) => setEditingTemplate({ ...editingTemplate, textBody: e.target.value })} placeholder="Plain text body" className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs text-white" />
                  <button type="submit" className="btn-press min-h-11 w-full cursor-pointer rounded-xl bg-[var(--color-primary)] text-sm font-bold text-[var(--color-on-primary)]">
                    Save Email Template
                  </button>
                </form>
              </>
            )}
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
