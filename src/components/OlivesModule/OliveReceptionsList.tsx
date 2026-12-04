import React, { useState } from 'react';
import {
  Search,
  Plus,
  Printer,
  FileSpreadsheet,
  ArrowRight,
  CheckCircle2,
  Clock,
  Calendar,
  AlertCircle,
  Banknote,
  Receipt,
  Edit3,
  History,
} from 'lucide-react';
import { Party } from '../../types/stock';
import { OliveReception } from '../../types/production';
import {
  translations,
  Language,
  formatPaymentStatusLabel,
  formatReceptionStatusLabel,
} from '../../lib/i18n';
import { ReceptionPaymentModal, ReceptionPaymentSubmitPayload } from './ReceptionPaymentModal';
import { EditOliveReceptionModal } from './EditOliveReceptionModal';
import { getLocalTodayIsoDate, normalizeIsoDate } from '../../lib/dateUtils';

interface OliveReceptionsListProps {
  receptions: OliveReception[];
  parties: Party[];
  currentOperator: string;
  lang: Language;
  canCreate: boolean;
  canEdit: boolean;
  canPay: boolean;
  canExport: boolean;
  onNewReception: () => void;
  onEditReception: (params: {
    receptionId: string;
    date: string;
    partyId: string;
    partyName: string;
    partyCode?: string;
    phone?: string;
    vehiclePlate?: string;
    driverName?: string;
    grossWeightKg: number;
    tareWeightKg: number;
    millingFeePerKg: number;
    notes?: string;
    reason: string;
  }) => Promise<void>;
  onSendToQueue: (receptionId: string) => void;
  onPrintA4: (reception: OliveReception) => void;
  onPrintRP80: (reception: OliveReception) => void;
  onConfirmPayment: (payment: ReceptionPaymentSubmitPayload) => Promise<void>;
  onExportExcel: () => void;
}

type DateFilterMode = 'TODAY' | 'EXACT' | 'RANGE' | 'ALL';

export const OliveReceptionsList: React.FC<OliveReceptionsListProps> = ({
  receptions,
  parties,
  currentOperator,
  lang,
  canCreate,
  canEdit,
  canPay,
  canExport,
  onNewReception,
  onEditReception,
  onSendToQueue,
  onPrintA4,
  onPrintRP80,
  onConfirmPayment,
  onExportExcel,
}) => {
  const t = translations[lang];
  const todayStr = getLocalTodayIsoDate();

  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('ALL');
  const [exactDate, setExactDate] = useState<string>(todayStr);
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');

  const [payingReception, setPayingReception] = useState<OliveReception | null>(null);
  const [editingModal, setEditingModal] = useState<{
    reception: OliveReception;
    tab: 'edit' | 'history';
  } | null>(null);

  const getRecDateStr = (dateVal: string): string => normalizeIsoDate(dateVal, todayStr);

  const formatDisplayDate = (dateVal: string): string => {
    const iso = getRecDateStr(dateVal);
    const [y, m, d] = iso.split('-');
    return y && m && d ? `${d}/${m}/${y}` : iso;
  };

  const filtered = receptions.filter((r) => {
    const rDate = getRecDateStr(r.date);
    let matchesDate = true;
    if (dateFilterMode === 'TODAY') matchesDate = rDate === todayStr;
    else if (dateFilterMode === 'EXACT') matchesDate = rDate === exactDate;
    else if (dateFilterMode === 'RANGE') {
      matchesDate = (!startDate || rDate >= startDate) && (!endDate || rDate <= endDate);
    }

    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (r.party_name || '').toLowerCase().includes(q) ||
      (r.ticket_number || '').toLowerCase().includes(q) ||
      (r.phone && r.phone.toLowerCase().includes(q)) ||
      (r.vehicle_plate && r.vehicle_plate.toLowerCase().includes(q));

    const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchesPayment = paymentFilter === 'ALL' || r.payment_status === paymentFilter;

    return matchesDate && matchesSearch && matchesStatus && matchesPayment;
  });

  const totalBons = filtered.length;
  const totalOlivesKg = filtered.reduce((sum, r) => sum + r.net_weight_kg, 0);
  const totalFactureTnd = filtered.reduce((sum, r) => sum + (r.total_milling_fee_tnd || 0), 0);
  const totalEncaisseTnd = filtered.reduce((sum, r) => sum + (r.paid_amount_tnd || 0), 0);
  const totalRestantTnd = filtered.reduce((sum, r) => sum + (r.remaining_amount_tnd || 0), 0);

  const countPayes = filtered.filter((r) => r.payment_status === 'PAYE').length;
  const countPartiels = filtered.filter((r) => r.payment_status === 'PARTIEL').length;
  const countImpayes = filtered.filter((r) => r.payment_status === 'IMPAYE').length;

  const dailyBreakdown = React.useMemo(() => {
    const map = new Map<string, { count: number; netKg: number; facture: number; encaisse: number; restant: number }>();
    filtered.forEach((r) => {
      const d = getRecDateStr(r.date);
      const curr = map.get(d) || { count: 0, netKg: 0, facture: 0, encaisse: 0, restant: 0 };
      curr.count += 1;
      curr.netKg += r.net_weight_kg || 0;
      curr.facture += r.total_milling_fee_tnd || 0;
      curr.encaisse += r.paid_amount_tnd || 0;
      curr.restant += r.remaining_amount_tnd || 0;
      map.set(d, curr);
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([date, data]) => ({ date, ...data }));
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* 1. Date Filter Navigation Bar */}
      <div className="erp-glass-card p-4 sm:p-5 rounded-2xl">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-violet-300">
                {lang === 'ar' ? 'فترة العرض' : "Période d'affichage"}
              </span>
              <p className="text-[11px] text-violet-200/70">
                {dateFilterMode === 'TODAY' &&
                  (lang === 'ar'
                    ? `عرض وصولات اليوم فقط (${todayStr})`
                    : `Affichage exclusif des réceptions d'aujourd'hui (${todayStr})`)}
                {dateFilterMode === 'EXACT' &&
                  (lang === 'ar' ? `وصولات الاستلام ليوم ${exactDate}` : `Bons de réception du ${exactDate}`)}
                {dateFilterMode === 'RANGE' &&
                  (lang === 'ar'
                    ? `وصولات الاستلام من ${startDate} إلى ${endDate}`
                    : `Bons de réception du ${startDate} au ${endDate}`)}
                {dateFilterMode === 'ALL' &&
                  (lang === 'ar'
                    ? 'عرض السجل الكامل لجميع وصولات الاستلام'
                    : "Affichage de l'historique complet des réceptions")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'TODAY', label: lang === 'ar' ? 'اليوم' : "Aujourd'hui" },
                { id: 'EXACT', label: lang === 'ar' ? 'تاريخ محدد' : 'Date précise' },
                { id: 'RANGE', label: lang === 'ar' ? 'فترة (من ... إلى ...)' : 'Période (Du ... Au ...)' },
                { id: 'ALL', label: lang === 'ar' ? 'جميع الوصولات' : 'Tous les bons' },
              ] as { id: DateFilterMode; label: string }[]
            ).map((btn) => (
              <button
                key={btn.id}
                onClick={() => setDateFilterMode(btn.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  dateFilterMode === btn.id
                    ? 'bg-violet-600 text-white shadow-[0_6px_16px_-6px_rgba(139,92,246,0.6)] border border-violet-400/35'
                    : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/12'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {dateFilterMode === 'EXACT' && (
          <div className="mt-3 pt-3 border-t border-violet-300/10 flex items-center gap-3">
            <label className="text-xs text-violet-200/85 font-semibold">
              {lang === 'ar' ? 'اختر التاريخ:' : 'Choisir la date :'}
            </label>
            <input
              type="date"
              value={exactDate}
              onChange={(e) => setExactDate(e.target.value)}
              className="px-3 py-1.5 bg-[#130f21]/90 text-violet-50 border border-violet-300/20 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-violet-400"
            />
          </div>
        )}

        {dateFilterMode === 'RANGE' && (
          <div className="mt-3 pt-3 border-t border-violet-300/10 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <label className="text-xs text-violet-200/85 font-semibold">{lang === 'ar' ? 'من:' : 'Du :'}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-1.5 bg-[#130f21]/90 text-violet-50 border border-violet-300/20 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-violet-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs text-violet-200/85 font-semibold">{lang === 'ar' ? 'إلى:' : 'Au :'}</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-1.5 bg-[#130f21]/90 text-violet-50 border border-violet-300/20 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Synthesis Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="erp-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] text-violet-300/75 font-bold uppercase block">
            {lang === 'ar' ? 'عدد الوصولات' : 'Bons Réception'}
          </span>
          <span className="font-mono tabular-nums text-xl font-black text-white block mt-0.5">{totalBons}</span>
          <span className="text-[10px] text-violet-300/55">
            {lang === 'ar' ? 'حسب البحث المحدد' : 'sur la sélection'}
          </span>
        </div>

        <div className="erp-glass-card p-3.5 rounded-2xl border-amber-400/20">
          <span className="text-[10px] text-amber-300 font-bold uppercase block">
            {lang === 'ar' ? 'الوزن الصافي للزيتون' : 'Poids Net Olives'}
          </span>
          <span className="font-mono tabular-nums text-xl font-black text-amber-200 block mt-0.5">
            {totalOlivesKg.toLocaleString()} <span className="text-xs font-semibold">{lang === 'ar' ? 'كغ' : 'KG'}</span>
          </span>
          <span className="text-[10px] text-amber-300/70">
            {(totalOlivesKg / 1000).toFixed(2)} {lang === 'ar' ? 'طن' : 'tonnes'}
          </span>
        </div>

        <div className="erp-glass-card p-3.5 rounded-2xl">
          <span className="text-[10px] text-violet-300/75 font-bold uppercase block">
            {lang === 'ar' ? 'إجمالي أتعاب العصر' : 'Total Facturé'}
          </span>
          <span className="font-mono tabular-nums text-xl font-black text-white block mt-0.5">{totalFactureTnd.toFixed(3)}</span>
          <span className="text-[10px] text-violet-300/55">
            {lang === 'ar' ? 'د.ت (الوزن × التسعيرة)' : 'TND (Poids × Tarif)'}
          </span>
        </div>

        <div className="erp-glass-card p-3.5 rounded-2xl border-emerald-400/25 bg-emerald-500/[0.08]">
          <span className="text-[10px] text-emerald-300 font-bold uppercase block">
            {lang === 'ar' ? 'المقبوض الفعلي' : 'Réellement Encaissé'}
          </span>
          <span className="font-mono tabular-nums text-xl font-black text-emerald-200 block mt-0.5">{totalEncaisseTnd.toFixed(3)}</span>
          <span className="text-[10px] text-emerald-300/75 font-semibold">
            {lang === 'ar' ? 'د.ت بالصندوق' : 'TND en caisse'}
          </span>
        </div>

        <div className="erp-glass-card p-3.5 rounded-2xl border-amber-400/25 bg-amber-500/[0.08]">
          <span className="text-[10px] text-amber-300 font-bold uppercase block">
            {lang === 'ar' ? 'الباقي للخلاص' : 'Reste à Encaisser'}
          </span>
          <span className="font-mono tabular-nums text-xl font-black text-amber-200 block mt-0.5">{totalRestantTnd.toFixed(3)}</span>
          <span className="text-[10px] text-amber-300/75 font-semibold">
            {lang === 'ar' ? 'د.ت مستحقات' : 'TND créances'}
          </span>
        </div>

        <div className="erp-glass-card p-3.5 rounded-2xl flex flex-col justify-between">
          <span className="text-[10px] text-violet-300/75 font-bold uppercase block">
            {lang === 'ar' ? 'توزيع الخلاص' : 'Répartition Règlements'}
          </span>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums font-bold mt-1">
            <span className="text-emerald-300">{countPayes} {lang === 'ar' ? 'خالص' : 'payés'}</span>
            <span className="text-amber-300">{countPartiels} {lang === 'ar' ? 'جزئي' : 'part.'}</span>
            <span className="text-rose-300">{countImpayes} {lang === 'ar' ? 'غير خالص' : 'imp.'}</span>
          </div>
        </div>
      </div>

      {/* 3. Filter Toolbar */}
      <div className="erp-glass-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl">
        <div className="relative flex-1">
          <Search className={`w-4 h-4 absolute ${lang === 'ar' ? 'right-3.5' : 'left-3.5'} top-1/2 -translate-y-1/2 text-violet-300/60`} />
          <input
            type="text"
            placeholder={
              lang === 'ar'
                ? 'ابحث باسم الفلاح، رقم الوصل، الهاتف أو رقم الشاحنة...'
                : 'Rechercher par producteur, n° bon, téléphone, matricule...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full ${lang === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2 bg-[#130f21]/85 border border-violet-300/15 rounded-xl text-xs sm:text-sm text-violet-50 placeholder-violet-300/40 focus:outline-none focus:ring-2 focus:ring-violet-500/30 focus:border-violet-400`}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'ALL', label: lang === 'ar' ? 'كل حالات الخلاص' : 'Tous Règlements' },
            { id: 'PAYE', label: lang === 'ar' ? 'خالص' : 'Payés' },
            { id: 'PARTIEL', label: lang === 'ar' ? 'خلاص جزئي' : 'Partiels' },
            { id: 'IMPAYE', label: lang === 'ar' ? 'غير خالص' : 'Impayés' },
          ].map((pf) => (
            <button
              key={pf.id}
              onClick={() => setPaymentFilter(pf.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                paymentFilter === pf.id
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/10'
              }`}
            >
              {pf.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {[
            { id: 'ALL', label: lang === 'ar' ? 'كل الحالات' : 'Tous Statuts' },
            { id: 'RECU', label: lang === 'ar' ? 'مستلم' : 'Reçus' },
            { id: 'EN_FILE', label: lang === 'ar' ? 'في طابور العصر' : 'En File' },
            { id: 'TERMINE', label: lang === 'ar' ? 'تم العصر' : 'Triturés' },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st.id
                  ? 'bg-indigo-500/30 text-white border border-indigo-400/40'
                  : 'bg-white/[0.05] text-violet-200/80 hover:bg-white/[0.1] border border-violet-300/10'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <button
              onClick={onExportExcel}
              className="px-3.5 py-2 bg-white/[0.06] hover:bg-white/[0.12] border border-violet-300/15 text-violet-100 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title={lang === 'ar' ? 'تصدير القائمة بصيغة Excel' : 'Exporter la liste au format Excel'}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span className="hidden sm:inline">{lang === 'ar' ? 'إكسل' : 'Excel'}</span>
            </button>
          )}

          {canCreate && (
            <button
              onClick={onNewReception}
              className="px-4 py-2 erp-pill-cta text-white rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.newOliveReception}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4. Table */}
      <div className="erp-glass-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
            <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold border-b border-violet-300/12 uppercase tracking-wider text-[11px]">
              <tr>
                <th className="p-3.5">{lang === 'ar' ? 'رقم الوصل والتاريخ' : 'Ticket & Date'}</th>
                <th className="p-3.5">{lang === 'ar' ? 'الفلاح / الحريف' : 'Producteur / Client'}</th>
                <th className="p-3.5 text-right">{lang === 'ar' ? 'الوزن الصافي' : 'Poids Net'}</th>
                <th className="p-3.5 text-right">{lang === 'ar' ? 'التسعيرة والإجمالي' : 'Tarif & Total'}</th>
                <th className="p-3.5 text-right">{lang === 'ar' ? 'المدفوع والباقي' : 'Règlement & Reste'}</th>
                <th className="p-3.5 text-center">{lang === 'ar' ? 'حالة الخلاص' : 'Statut Paiement'}</th>
                <th className="p-3.5 text-center">{lang === 'ar' ? 'وضعية العصر' : 'Statut Presse'}</th>
                <th className="p-3.5 text-right">{t.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-300/8">
              {filtered.length > 0 ? (
                filtered.map((rec) => {
                  const rem = Math.max(0, rec.remaining_amount_tnd);
                  const isFullyPaid = rec.payment_status === 'PAYE';

                  return (
                    <tr key={rec.id} className="hover:bg-violet-400/[0.06] transition-colors">
                      <td className="p-3.5">
                        <span className="font-mono font-bold text-white block">{rec.ticket_number}</span>
                        <span className="text-[11px] text-violet-300/65 flex items-center gap-1 mt-0.5">
                          <Calendar className="w-3 h-3 text-violet-400/70" />
                          {formatDisplayDate(rec.date)}
                        </span>
                      </td>

                      <td className="p-3.5">
                        <span className="font-bold text-violet-50 block">{rec.party_name}</span>
                        <div className="flex items-center gap-2 text-[11px] text-violet-300/65 mt-0.5">
                          {rec.phone && <span>{lang === 'ar' ? 'هاتف:' : 'Tél:'} {rec.phone}</span>}
                          {rec.vehicle_plate && <span>{lang === 'ar' ? 'ترقيم:' : 'Matr:'} {rec.vehicle_plate}</span>}
                        </div>
                      </td>

                      <td className="p-3.5 text-right tabular-nums">
                        <span className="font-mono font-black text-amber-200 text-sm block">
                          {rec.net_weight_kg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
                        </span>
                        <span className="text-[10px] text-violet-300/55">
                          {lang === 'ar'
                            ? `جملي ${rec.gross_weight_kg} · فارغ ${rec.tare_weight_kg}`
                            : `Brut ${rec.gross_weight_kg} · Tare ${rec.tare_weight_kg}`}
                        </span>
                      </td>

                      <td className="p-3.5 text-right tabular-nums">
                        <span className="font-mono font-bold text-white block">
                          {(rec.total_milling_fee_tnd || 0).toFixed(3)} {t.currency}
                        </span>
                        <span className="text-[11px] font-mono text-violet-300/65">
                          {(rec.milling_fee_per_kg || 0).toFixed(3)} {lang === 'ar' ? 'د.ت/كغ' : 'TND/kg'}
                        </span>
                      </td>

                      <td className="p-3.5 text-right tabular-nums">
                        <span className="font-mono text-emerald-300 font-bold block">
                          {lang === 'ar' ? 'مدفوع:' : 'Payé :'} {(rec.paid_amount_tnd || 0).toFixed(3)} {t.currency}
                        </span>
                        <span className={`font-mono text-[11px] font-bold block ${rem > 0 ? 'text-amber-300' : 'text-violet-300/45'}`}>
                          {lang === 'ar' ? 'الباقي:' : 'Reste :'} {rem.toFixed(3)} {t.currency}
                        </span>
                      </td>

                      <td className="p-3.5 text-center">
                        {rec.payment_status === 'PAYE' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-200 bg-emerald-500/15 border border-emerald-400/25 px-2.5 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                            {formatPaymentStatusLabel('PAYE', lang)}
                          </span>
                        )}
                        {rec.payment_status === 'PARTIEL' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 bg-amber-500/15 border border-amber-400/25 px-2.5 py-0.5 rounded-full">
                            <Clock className="w-3 h-3 text-amber-300" />
                            {formatPaymentStatusLabel('PARTIEL', lang)}
                          </span>
                        )}
                        {rec.payment_status === 'IMPAYE' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-200 bg-rose-500/15 border border-rose-400/25 px-2.5 py-0.5 rounded-full">
                            <AlertCircle className="w-3 h-3 text-rose-300" />
                            {formatPaymentStatusLabel('IMPAYE', lang)}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-center">
                        {rec.status === 'TERMINE' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-200 bg-white/[0.06] border border-violet-300/15 px-2.5 py-0.5 rounded-md">
                            {lang === 'ar' ? 'تم العصر' : 'Trituré'}
                          </span>
                        )}
                        {rec.status === 'EN_COURS' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-200 bg-sky-500/15 border border-sky-400/25 px-2.5 py-0.5 rounded-md">
                            {formatReceptionStatusLabel('EN_COURS', lang)}
                          </span>
                        )}
                        {rec.status === 'EN_FILE' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-200 bg-amber-500/15 border border-amber-400/25 px-2.5 py-0.5 rounded-md">
                            {lang === 'ar' ? 'في طابور العصر' : 'En File'}
                          </span>
                        )}
                        {rec.status === 'RECU' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-200 bg-indigo-500/15 border border-indigo-400/25 px-2.5 py-0.5 rounded-md">
                            {lang === 'ar' ? 'مستلم' : 'Reçu'}
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          {canPay && !isFullyPaid && (
                            <button
                              onClick={() => setPayingReception(rec)}
                              className="px-2.5 py-1 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-lg font-bold text-[11px] flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                              title={lang === 'ar' ? 'تسجيل دفعة مالية' : 'Enregistrer un versement'}
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              <span>{lang === 'ar' ? 'خلاص' : 'Payer'}</span>
                            </button>
                          )}

                          {canEdit && (
                            <button
                              onClick={() => setEditingModal({ reception: rec, tab: 'edit' })}
                              className="px-2 py-1 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30 rounded-lg font-semibold text-[11px] flex items-center gap-1 transition cursor-pointer"
                              title={lang === 'ar' ? 'تعديل وصل الاستلام' : 'Modifier ce bon de réception (avec audit)'}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>{t.edit}</span>
                            </button>
                          )}

                          <button
                            onClick={() => setEditingModal({ reception: rec, tab: 'history' })}
                            className="p-1.5 bg-white/[0.05] hover:bg-white/[0.12] text-violet-200 border border-violet-300/15 rounded-lg cursor-pointer transition"
                            title={lang === 'ar' ? 'سجل التعديلات' : 'Historique des modifications'}
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => onPrintA4(rec)}
                            className="px-2 py-1 bg-white/[0.05] hover:bg-white/[0.12] text-violet-100 border border-violet-300/15 rounded-lg font-semibold text-[11px] flex items-center gap-1 transition cursor-pointer"
                            title={lang === 'ar' ? 'طباعة بصيغة A4' : 'Imprimer au Format A4 Officiel'}
                          >
                            <Printer className="w-3.5 h-3.5 text-violet-300" />
                            <span>A4</span>
                          </button>

                          <button
                            onClick={() => onPrintRP80(rec)}
                            className="px-2 py-1 bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/30 rounded-lg font-bold text-[11px] flex items-center gap-1 transition cursor-pointer"
                            title={lang === 'ar' ? 'طباعة تذكرة حرارية' : 'Imprimer Ticket'}
                          >
                            <Receipt className="w-3.5 h-3.5 text-violet-300" />
                            <span>{lang === 'ar' ? 'تذكرة' : 'Ticket'}</span>
                          </button>

                          {rec.status === 'RECU' && canCreate && (
                            <button
                              onClick={() => onSendToQueue(rec.id)}
                              className="p-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/30 rounded-lg cursor-pointer transition"
                              title={lang === 'ar' ? 'إرسال إلى طابور العصر' : 'Envoyer en file de trituration'}
                            >
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-violet-300/70">
                    {receptions.length > 0 ? (
                      <div className="space-y-2">
                        <p className="font-semibold text-violet-100">
                          {lang === 'ar'
                            ? `تم العثور على ${receptions.length} وصل استلام، لكن لا يوجد ما يطابق خيارات التصفية الحالية.`
                            : `${receptions.length} bon(s) de réception enregistré(s), mais aucun ne correspond aux filtres actifs.`}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setDateFilterMode('ALL');
                            setSearchTerm('');
                            setStatusFilter('ALL');
                            setPaymentFilter('ALL');
                          }}
                          className="px-4 py-1.5 erp-pill-cta text-white rounded-full text-xs font-bold transition cursor-pointer"
                        >
                          {lang === 'ar' ? 'إعادة ضبط التصفية (عرض الكل)' : 'Réinitialiser les filtres (Tout afficher)'}
                        </button>
                      </div>
                    ) : (
                      <span className="italic text-violet-300/50">
                        {lang === 'ar'
                          ? 'لم يتم تسجيل أي وصل استلام زيتون حتى الآن.'
                          : "Aucun bon de réception d'olives enregistré pour le moment."}
                      </span>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Daily Breakdown */}
      {dailyBreakdown.length > 1 && (
        <div className="erp-glass-surface rounded-2xl overflow-hidden">
          <div className="p-4 bg-[#251f3f]/70 border-b border-violet-300/12 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-100 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-300" />
              <span>
                {lang === 'ar' ? 'ملخص المداخيل اليومية' : 'Récapitulatif des encaissements journaliers'}
              </span>
            </h3>
            <span className="text-[11px] text-violet-300/70 font-mono">
              {lang === 'ar' ? `${dailyBreakdown.length} يوم نشاط` : `${dailyBreakdown.length} journée(s) active(s)`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className={`w-full ${lang === 'ar' ? 'text-right' : 'text-left'} text-xs`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="p-3 text-center">{lang === 'ar' ? 'الوصولات' : 'Bons'}</th>
                  <th className="p-3 text-right">{lang === 'ar' ? 'الوزن الصافي (كغ)' : 'Poids Net (KG)'}</th>
                  <th className="p-3 text-right">{lang === 'ar' ? 'المبلغ المفوتر (د.ت)' : 'Facturé (TND)'}</th>
                  <th className="p-3 text-right text-emerald-300">{lang === 'ar' ? 'المقبوض الفعلي (د.ت)' : 'Encaissé Réel (TND)'}</th>
                  <th className="p-3 text-right text-amber-300">{lang === 'ar' ? 'الباقي (د.ت)' : 'Reste (TND)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8">
                {dailyBreakdown.map((row) => (
                  <tr key={row.date} className="hover:bg-violet-400/[0.06] tabular-nums">
                    <td className="p-3 font-mono font-bold text-white">{row.date}</td>
                    <td className="p-3 text-center font-mono text-violet-200">{row.count}</td>
                    <td className="p-3 text-right font-mono font-bold text-violet-100">
                      {row.netKg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
                    </td>
                    <td className="p-3 text-right font-mono text-violet-100">{row.facture.toFixed(3)}</td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-300">{row.encaisse.toFixed(3)}</td>
                    <td className="p-3 text-right font-mono font-bold text-amber-300">{row.restant.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {payingReception && (
        <ReceptionPaymentModal
          reception={payingReception}
          currentOperator={currentOperator}
          lang={lang}
          onClose={() => setPayingReception(null)}
          onConfirmPayment={async (payment) => {
            await onConfirmPayment(payment);
            setPayingReception(null);
          }}
        />
      )}

      {editingModal && (
        <EditOliveReceptionModal
          reception={editingModal.reception}
          parties={parties}
          initialTab={editingModal.tab}
          canEdit={canEdit}
          lang={lang}
          onClose={() => setEditingModal(null)}
          onSaveEdit={onEditReception}
        />
      )}
    </div>
  );
};
