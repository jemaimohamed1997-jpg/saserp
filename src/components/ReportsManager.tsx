import React, { useState, useEffect } from 'react';
import {
  Download,
  Printer,
  Calendar,
  Users,
  Layers,
} from 'lucide-react';
import { CuveDetails, Client, Movement, AppSettings, Cuve } from '../types';
import { exporterSituationStockExcel, exporterHistoriqueMouvementsExcel, exporterReleveClientExcel } from '../services/excelExport';
import { Language, formatMovementTypeLabel } from '../lib/i18n';
import { sanitizeSafeUrl } from '../lib/sanitize';
import { getLocalTodayIsoDate } from '../lib/dateUtils';

interface ReportsManagerProps {
  cuvesDetails: CuveDetails[];
  cuves: Cuve[];
  clients: Client[];
  mouvements: Movement[];
  onPrintBon: (mouv: Movement) => void;
  settings: AppSettings;
  lang?: Language;
}

export const ReportsManager: React.FC<ReportsManagerProps> = ({
  cuvesDetails,
  cuves,
  clients,
  mouvements,
  onPrintBon,
  settings,
  lang = 'fr'
}) => {
  const isAr = lang === 'ar';
  const [reportType, setReportType] = useState<'situation' | 'client' | 'cuve' | 'periode'>('situation');

  // Filtres
  const [selectedClientId, setSelectedClientId] = useState<string>(clients[0]?.id || '');
  const [selectedCuveId, setSelectedCuveId] = useState<string>(cuves[0]?.id || '');
  const [selectedPeriod, setSelectedPeriod] = useState<'jour' | 'mois' | 'annee'>('mois');
  const [customDate, setCustomDate] = useState<string>(getLocalTodayIsoDate());

  useEffect(() => {
    if (clients.length === 0) {
      if (selectedClientId) setSelectedClientId('');
      return;
    }
    if (!clients.some((c) => c.id === selectedClientId)) {
      setSelectedClientId(clients[0].id);
    }
  }, [clients, selectedClientId]);

  useEffect(() => {
    if (cuves.length === 0) {
      if (selectedCuveId) setSelectedCuveId('');
      return;
    }
    if (!cuves.some((c) => c.id === selectedCuveId)) {
      setSelectedCuveId(cuves[0].id);
    }
  }, [cuves, selectedCuveId]);

  // Client sélectionné
  const currentClient = clients.find(c => c.id === selectedClientId);
  const clientMouvements = mouvements.filter(m => m.clientId === selectedClientId);
  const clientSoldeTotal = clientMouvements
    .filter(m => !m.estAnnule)
    .reduce((acc, m) => {
      if (m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE') return acc + m.quantite;
      if (m.typeMouvement === 'SORTIE' || m.typeMouvement === 'TRANSFERT_SORTIE') return acc - m.quantite;
      return acc;
    }, 0);

  // Cuve sélectionnée
  const currentCuve = cuvesDetails.find(c => c.id === selectedCuveId);
  const cuveMouvements = mouvements.filter(m => m.cuveId === selectedCuveId);

  // Mouvements selon période
  const filteredByPeriod = mouvements.filter(m => {
    if (selectedPeriod === 'jour') {
      return m.dateMouvement.slice(0, 10) === customDate;
    } else if (selectedPeriod === 'mois') {
      return m.dateMouvement.slice(0, 7) === customDate.slice(0, 7);
    } else {
      return m.dateMouvement.slice(0, 4) === customDate.slice(0, 4);
    }
  });

  const totalPeriodEntrees = filteredByPeriod
    .filter(m => (m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE') && !m.estAnnule)
    .reduce((a, m) => a + m.quantite, 0);

  const totalPeriodSorties = filteredByPeriod
    .filter(m => (m.typeMouvement === 'SORTIE' || m.typeMouvement === 'TRANSFERT_SORTIE') && !m.estAnnule)
    .reduce((a, m) => a + m.quantite, 0);

  const safeLogoUrl = sanitizeSafeUrl(settings.logoUrl);

  const reportHeaderMeta = (() => {
    switch (reportType) {
      case 'situation':
        return {
          category: isAr ? 'تقرير المخزون الرسمي' : 'RAPPORT OFFICIEL DE STOCK',
          title: isAr ? 'الوضعية العامة لخزانات وصهاريج الزيت' : 'Situation Globale des Piles & Cuves d\'Huile',
        };
      case 'client':
        return {
          category: isAr ? 'كشف حساب حريف / مودع' : 'RELEVÉ DE COMPTE DÉPOSANT',
          title: isAr ? 'كشف حركات ورصيد المودع' : 'Relevé Déposant / Client',
        };
      case 'cuve':
        return {
          category: isAr ? 'سجل حركة صهريج' : 'REGISTRE DE PILE / CUVE',
          title: isAr ? 'حركات خزان محدد' : 'Mouvements d\'une Cuve',
        };
      case 'periode':
        return {
          category: isAr ? 'الحصيلة الدورية للمخزون' : 'BILAN PÉRIODIQUE',
          title: isAr ? 'الحصيلة الدورية للحركات' : 'Bilan Périodique des Mouvements',
        };
    }
  })();

  return (
    <div className="space-y-6 reports-printable-root">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 12mm 13mm;
          }
          .reports-printable-root {
            background: #ffffff !important;
            color: #000000 !important;
          }
          .reports-printable-root img {
            filter: grayscale(100%) contrast(125%) !important;
          }
          .reports-printable-root thead {
            display: table-header-group !important;
          }
          .reports-printable-root tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* En-tête Monochrome Officiel (visible uniquement à l'impression A4) */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="hidden print:flex justify-between items-start gap-6 pb-4 border-b-2 border-black"
      >
        <div className="flex items-start gap-3.5">
          {safeLogoUrl ? (
            <div className="w-16 h-16 border border-zinc-400 bg-white flex items-center justify-center p-1 shrink-0">
              <img
                src={safeLogoUrl}
                alt={settings.nomEntreprise}
                className="max-w-full max-h-full object-contain grayscale contrast-125"
              />
            </div>
          ) : (
            <div className="w-16 h-16 border-2 border-black bg-zinc-50 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-9 h-9" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path
                  d="M18 4C18 4 8.5 15.2 8.5 22.2C8.5 27.6 12.75 31.5 18 31.5C23.25 31.5 27.5 27.6 27.5 22.2C27.5 15.2 18 4 18 4Z"
                  stroke="#000000"
                  strokeWidth="2.2"
                  fill="#f4f4f5"
                />
                <path
                  d="M14.2 22.5C14.2 25.1 15.9 27 18.2 27.2"
                  stroke="#000000"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
          <div className="space-y-0.5">
            <div className="text-[16px] font-extrabold uppercase tracking-tight text-black leading-tight">
              {settings.nomEntreprise}
            </div>
            {settings.sousTitreArabe && (
              <div className="text-[13px] font-bold text-zinc-800" style={{ fontFamily: "'Amiri', serif" }}>
                {settings.sousTitreArabe}
              </div>
            )}
            <div className="text-[10px] text-zinc-700 leading-snug">
              {settings.adresse && <div>{settings.adresse}</div>}
              {settings.contactTelephone && (
                <div dir="ltr" className="font-mono text-zinc-900">
                  Tél : {settings.contactTelephone}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={`${isAr ? 'text-left' : 'text-right'} shrink-0`}>
          <div className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-600">
            {reportHeaderMeta.category}
          </div>
          <div className="text-[15px] font-extrabold tracking-tight text-black mt-0.5">
            {reportHeaderMeta.title}
          </div>
          <div className="text-[10px] font-mono text-zinc-700 mt-1 tabular-nums">
            {isAr ? 'تاريخ الطباعة:' : 'Édité le'}{' '}
            {new Date().toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
            })}
          </div>
        </div>
      </div>

      {/* Sélecteur de type de rapport */}
      <div className="no-print erp-glass-card p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setReportType('situation')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              reportType === 'situation'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? 'الجرد العام للخزانات' : 'Inventaire Global des Cuves'}</span>
          </button>

          <button
            onClick={() => setReportType('client')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              reportType === 'client'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{isAr ? 'كشف حساب مودِع / حريف' : 'Relevé Déposant / Client'}</span>
          </button>

          <button
            onClick={() => setReportType('cuve')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              reportType === 'cuve'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? 'حركات خزان محدد' : 'Mouvements d\'une Cuve'}</span>
          </button>

          <button
            onClick={() => setReportType('periode')}
            className={`px-3.5 py-2 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              reportType === 'periode'
                ? 'erp-pill-cta text-white'
                : 'bg-white/[0.06] text-violet-200/80 hover:bg-white/[0.12] border border-violet-300/15'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{isAr ? 'الحصيلة الدورية (يوم / شهر)' : 'Bilan Périodique (Jour / Mois)'}</span>
          </button>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white/[0.08] hover:bg-white/[0.14] border border-violet-300/20 text-white rounded-full text-xs font-bold cursor-pointer transition"
        >
          <Printer className="w-3.5 h-3.5 text-violet-300" />
          <span>{isAr ? 'طباعة صفحة A4' : 'Imprimer la page A4'}</span>
        </button>
      </div>

      {/* 1. Situation du Stock des Cuves */}
      {reportType === 'situation' && (
        <div className="erp-glass-surface rounded-2xl p-6 space-y-4 print:bg-white print:text-black print:border-0 print:shadow-none print:p-0 print:rounded-none">
          <div className="flex justify-between items-start pb-4 border-b border-violet-300/12 print:hidden">
            <div>
              <span className="text-[11px] font-bold text-violet-300/60 uppercase tracking-wider">
                {isAr ? 'تقرير رسمي' : 'Rapport Officiel'}
              </span>
              <h2 className="text-lg font-bold text-white mt-0.5">
                {isAr ? 'الوضعية العامة لخزانات وصهاريج الزيت' : 'Situation Globale des Piles & Cuves d\'Huile'}
              </h2>
              <p className="text-xs text-violet-300/65">
                {isAr
                  ? `موقوف بتاريخ ${new Date().toLocaleDateString('ar-TN')} • ${settings.nomEntreprise}`
                  : `Arrêté au ${new Date().toLocaleDateString('fr-FR')} • ${settings.nomEntreprise}`}
              </p>
            </div>

            <button
              onClick={() => exporterSituationStockExcel(cuvesDetails, id => {
                const c = cuvesDetails.find(x => x.id === id);
                return c ? c.stockActuel : 0;
              }, settings.nomEntreprise)}
              className="no-print inline-flex items-center gap-1.5 px-4 py-2 border border-emerald-400/25 bg-emerald-500/15 text-emerald-200 rounded-full text-xs font-bold hover:bg-emerald-500/25 cursor-pointer transition"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              <span>{isAr ? 'تحميل ملف إكسل (.xlsx)' : 'Télécharger Excel (.xlsx)'}</span>
            </button>
          </div>

          <div className="overflow-x-auto print:overflow-visible">
            <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs print:border print:border-zinc-300`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase tracking-wider border-b border-violet-300/12 print:bg-zinc-100 print:text-black print:border-b-2 print:border-black">
                <tr>
                  <th className="py-2.5 px-3">{isAr ? 'رقم الخزان' : 'N° Pile'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'التسمية' : 'Désignation'}</th>
                  <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'السعة القصوى' : 'Capacité Max'}</th>
                  <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'المخزون الحالي' : 'Stock Actuel'}</th>
                  <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'السعة المتاحة' : 'Disponible'}</th>
                  <th className="py-2.5 px-3 text-center">{isAr ? 'النسبة' : 'Taux'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'المودِعون المرتبطون' : 'Clients Associés'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8 print:divide-zinc-200">
                {cuvesDetails.map((c, idx) => (
                  <tr key={c.id} className={`hover:bg-violet-400/[0.06] ${idx % 2 === 1 ? 'print:bg-zinc-50' : ''}`}>
                    <td className="py-2.5 px-3 font-mono font-bold text-white print:text-black">{c.numero}</td>
                    <td className="py-2.5 px-3 font-semibold text-violet-100 print:text-black">{c.nom}</td>
                    <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums text-violet-200/80 print:text-black`} dir="ltr">{c.capaciteMax.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L</td>
                    <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono font-bold tabular-nums text-emerald-300 print:text-black`} dir="ltr">{c.stockActuel.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L</td>
                    <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono tabular-nums text-violet-200/80 print:text-zinc-800`} dir="ltr">{c.capaciteRestante.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L</td>
                    <td className="py-2.5 px-3 text-center font-bold tabular-nums text-white print:text-black">{c.tauxRemplissage}%</td>
                    <td className="py-2.5 px-3 text-[11px] text-violet-300/70 print:text-zinc-800">
                      {c.clients.map(cl => `${cl.client.nomComplet} (${cl.quantite}L)`).join(isAr ? '، ' : ', ') || (isAr ? 'فارغ' : 'Vide')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Relevé Déposant / Client */}
      {reportType === 'client' && (
        <div className="erp-glass-surface rounded-2xl p-6 space-y-4 print:bg-white print:text-black print:border-0 print:shadow-none print:p-0 print:rounded-none">
          <div className="no-print flex flex-wrap justify-between items-center gap-4 pb-4 border-b border-violet-300/12">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-violet-200/80">
                {isAr ? 'اختيار حريف:' : 'Sélectionner un Client :'}
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="px-3 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              >
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.codeClient} - {c.nomComplet}</option>
                ))}
              </select>
            </div>

            {currentClient && (
              <button
                onClick={() => exporterReleveClientExcel(currentClient, clientMouvements, cuves, clientSoldeTotal)}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-emerald-400/25 bg-emerald-500/15 text-emerald-200 rounded-full text-xs font-bold hover:bg-emerald-500/25 cursor-pointer transition"
              >
                <Download className="w-4 h-4 text-emerald-300" />
                <span>{isAr ? 'تصدير كشف الحريف (.xlsx)' : 'Exporter Relevé Client (.xlsx)'}</span>
              </button>
            )}
          </div>

          {currentClient && (
            <div className="space-y-4">
              <div className="bg-[#151126]/80 p-4 rounded-2xl border border-violet-300/12 flex justify-between items-center print:bg-zinc-50 print:border-2 print:border-black print:rounded-none">
                <div>
                  <h3 className="text-base font-extrabold text-white print:text-black">{currentClient.nomComplet}</h3>
                  <div className="text-xs text-violet-300/65 font-mono mt-0.5 print:text-zinc-700">
                    {currentClient.codeClient} {currentClient.telephone && <>&bull; <span dir="ltr">{currentClient.telephone}</span></>}
                  </div>
                </div>
                <div className={isAr ? 'text-left' : 'text-right'}>
                  <span className="text-[10px] font-bold text-violet-300/60 uppercase print:text-zinc-600">
                    {isAr ? 'الرصيد الصافي المتاح' : 'Solde Net Disponible'}
                  </span>
                  <div className="text-2xl font-black font-mono tabular-nums text-emerald-300 print:text-black" dir="ltr">
                    {clientSoldeTotal.toLocaleString(isAr ? 'ar-TN' : 'fr-FR', { minimumFractionDigits: 1 })} L
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto print:overflow-visible">
                <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs border border-violet-300/12 rounded-xl print:border-zinc-300 print:rounded-none`}>
                  <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase print:bg-zinc-100 print:text-black print:border-b-2 print:border-black">
                    <tr>
                      <th className="py-2.5 px-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'العملية' : 'Opération'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'الخزان' : 'Cuve'}</th>
                      <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية' : 'Quantité'}</th>
                      <th className="no-print py-2.5 px-3 text-center">{isAr ? 'وصل A4' : 'Bon A4'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8 print:divide-zinc-200">
                    {clientMouvements.map((m, idx) => {
                      const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                      const cuve = cuves.find(c => c.id === m.cuveId);
                      return (
                        <tr
                          key={m.id}
                          className={
                            m.estAnnule
                              ? 'bg-rose-500/[0.08] line-through text-violet-300/45 print:bg-zinc-50 print:text-zinc-500'
                              : idx % 2 === 1
                              ? 'hover:bg-violet-400/[0.06] print:bg-zinc-50'
                              : 'hover:bg-violet-400/[0.06]'
                          }
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-white print:text-black">{m.numeroBon}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-violet-200/80 print:text-zinc-800">{new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}</td>
                          <td className="py-2.5 px-3 uppercase font-bold text-[10px] text-violet-100 print:text-black">{formatMovementTypeLabel(m.typeMouvement, lang)}</td>
                          <td className="py-2.5 px-3 text-violet-200/80 print:text-black">{cuve ? `${cuve.numero} - ${cuve.nom}` : '-'}</td>
                          <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono font-bold tabular-nums ${isEntree ? 'text-emerald-300' : 'text-amber-300'} print:text-black`} dir="ltr">
                            {isEntree ? '+' : '-'}{m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                          </td>
                          <td className="no-print py-2.5 px-3 text-center">
                            <button
                              onClick={() => onPrintBon(m)}
                              className="p-1.5 rounded-lg text-violet-200/75 hover:text-emerald-300 hover:bg-emerald-500/15 cursor-pointer transition"
                              title={isAr ? 'إعادة طباعة الوصل' : 'Réimprimer le bon'}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Mouvements d'une cuve */}
      {reportType === 'cuve' && (
        <div className="erp-glass-surface rounded-2xl p-6 space-y-4 print:bg-white print:text-black print:border-0 print:shadow-none print:p-0 print:rounded-none">
          <div className="no-print flex items-center gap-3 pb-4 border-b border-violet-300/12">
            <label className="text-xs font-bold text-violet-200/80">
              {isAr ? 'اختيار الخزان:' : 'Sélectionner la Cuve :'}
            </label>
            <select
              value={selectedCuveId}
              onChange={(e) => setSelectedCuveId(e.target.value)}
              className="px-3 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white font-medium focus:outline-none focus:ring-2 focus:ring-violet-500/30"
            >
              {cuves.map(c => (
                <option key={c.id} value={c.id}>{c.numero} - {c.nom}</option>
              ))}
            </select>
          </div>

          {currentCuve && (
            <div className="space-y-4">
              <div className="bg-[#151126]/80 p-4 rounded-2xl border border-violet-300/12 flex justify-between items-center print:bg-zinc-50 print:border-2 print:border-black print:rounded-none">
                <div>
                  <h3 className="text-base font-extrabold text-white print:text-black">{currentCuve.numero} - {currentCuve.nom}</h3>
                  <div className="text-xs text-violet-300/65 mt-0.5 print:text-zinc-700">
                    {isAr
                      ? `السعة القصوى: ${currentCuve.capaciteMax.toLocaleString('ar-TN')} لتر • المتاح: ${currentCuve.capaciteRestante.toLocaleString('ar-TN')} لتر`
                      : `Capacité max : ${currentCuve.capaciteMax.toLocaleString('fr-FR')} L • Libre : ${currentCuve.capaciteRestante.toLocaleString('fr-FR')} L`}
                  </div>
                </div>
                <div className={isAr ? 'text-left' : 'text-right'}>
                  <span className="text-[10px] font-bold text-violet-300/60 uppercase print:text-zinc-600">
                    {isAr ? 'المخزون الحالي' : 'Stock Actuel'}
                  </span>
                  <div className="text-2xl font-black font-mono tabular-nums text-emerald-300 print:text-black" dir="ltr">
                    {currentCuve.stockActuel.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L ({currentCuve.tauxRemplissage}%)
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto print:overflow-visible">
                <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs border border-violet-300/12 rounded-xl print:border-zinc-300 print:rounded-none`}>
                  <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase print:bg-zinc-100 print:text-black print:border-b-2 print:border-black">
                    <tr>
                      <th className="py-2.5 px-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'التاريخ' : 'Date'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'النوع' : 'Type'}</th>
                      <th className="py-2.5 px-3">{isAr ? 'الحريف' : 'Client'}</th>
                      <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية' : 'Quantité'}</th>
                      <th className="no-print py-2.5 px-3 text-center">{isAr ? 'الوصل' : 'Bon'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-300/8 print:divide-zinc-200">
                    {cuveMouvements.map((m, idx) => {
                      const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                      const cl = clients.find(c => c.id === m.clientId);
                      return (
                        <tr
                          key={m.id}
                          className={
                            m.estAnnule
                              ? 'bg-rose-500/[0.08] line-through text-violet-300/45 print:bg-zinc-50 print:text-zinc-500'
                              : idx % 2 === 1
                              ? 'hover:bg-violet-400/[0.06] print:bg-zinc-50'
                              : 'hover:bg-violet-400/[0.06]'
                          }
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-white print:text-black">{m.numeroBon}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-violet-200/80 print:text-zinc-800">{new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}</td>
                          <td className="py-2.5 px-3 uppercase font-bold text-[10px] text-violet-100 print:text-black">{formatMovementTypeLabel(m.typeMouvement, lang)}</td>
                          <td className="py-2.5 px-3 text-violet-100 print:text-black">{cl?.nomComplet}</td>
                          <td className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono font-bold tabular-nums ${isEntree ? 'text-emerald-300' : 'text-amber-300'} print:text-black`} dir="ltr">
                            {isEntree ? '+' : '-'}{m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                          </td>
                          <td className="no-print py-2.5 px-3 text-center">
                            <button
                              onClick={() => onPrintBon(m)}
                              className="p-1.5 rounded-lg text-violet-200/75 hover:text-emerald-300 hover:bg-emerald-500/15 cursor-pointer transition"
                              title={isAr ? 'إعادة طباعة الوصل' : 'Réimprimer le bon'}
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Bilan Périodique */}
      {reportType === 'periode' && (
        <div className="erp-glass-surface rounded-2xl p-6 space-y-4 print:bg-white print:text-black print:border-0 print:shadow-none print:p-0 print:rounded-none">
          <div className="no-print flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-violet-300/12">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-violet-200/80">
                {isAr ? 'الفترة:' : 'Période :'}
              </span>
              <div className="flex rounded-full bg-white/[0.06] p-0.5 border border-violet-300/15">
                {(['jour', 'mois', 'annee'] as const).map(p => (
                  <button
                    key={p}
                    onClick={() => setSelectedPeriod(p)}
                    className={`px-3 py-1 rounded-full text-xs font-bold capitalize transition cursor-pointer ${
                      selectedPeriod === p ? 'bg-violet-500/30 text-white shadow-xs' : 'text-violet-300/70 hover:text-white'
                    }`}
                  >
                    {isAr ? (p === 'jour' ? 'يوم' : p === 'mois' ? 'شهر' : 'سنة') : p}
                  </button>
                ))}
              </div>

              <input
                type={selectedPeriod === 'jour' ? 'date' : selectedPeriod === 'mois' ? 'month' : 'number'}
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="px-2.5 py-1.5 bg-[#120f1e]/90 border border-violet-300/20 rounded-xl text-xs text-white focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              />
            </div>

            <button
              onClick={() => exporterHistoriqueMouvementsExcel(filteredByPeriod, clients, cuves)}
              className="inline-flex items-center gap-1.5 px-4 py-2 border border-emerald-400/25 bg-emerald-500/15 text-emerald-200 rounded-full text-xs font-bold hover:bg-emerald-500/25 cursor-pointer transition"
            >
              <Download className="w-4 h-4 text-emerald-300" />
              <span>{isAr ? 'تصدير حصيلة الفترة (.xlsx)' : 'Exporter Bilan Période (.xlsx)'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-emerald-500/15 border border-emerald-400/25 p-4 rounded-2xl print:bg-zinc-50 print:border-2 print:border-black print:rounded-none">
              <span className="text-xs font-bold text-emerald-200 uppercase print:text-zinc-700">
                {isAr ? 'إجمالي الإيداعات المستلمة' : 'Total Entrées Réceptionnées'}
              </span>
              <div className="text-2xl font-black font-mono tabular-nums text-emerald-300 mt-1 print:text-black" dir="ltr">
                +{totalPeriodEntrees.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} {isAr ? 'لتر' : 'Litres'}
              </div>
            </div>

            <div className="bg-amber-500/15 border border-amber-400/25 p-4 rounded-2xl print:bg-zinc-50 print:border-2 print:border-black print:rounded-none">
              <span className="text-xs font-bold text-amber-200 uppercase print:text-zinc-700">
                {isAr ? 'إجمالي السحوبات المسلّمة' : 'Total Sorties Livrées'}
              </span>
              <div className="text-2xl font-black font-mono tabular-nums text-amber-300 mt-1 print:text-black" dir="ltr">
                -{totalPeriodSorties.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} {isAr ? 'لتر' : 'Litres'}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto mt-4 print:overflow-visible">
            <table className={`w-full ${isAr ? 'text-right' : 'text-left'} text-xs border border-violet-300/12 rounded-xl print:border-zinc-300 print:rounded-none`}>
              <thead className="bg-[#251f3f]/90 text-violet-200/80 font-bold uppercase print:bg-zinc-100 print:text-black print:border-b-2 print:border-black">
                <tr>
                  <th className="py-2.5 px-3">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'التاريخ' : 'Date'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'النوع' : 'Type'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'الحريف' : 'Client'}</th>
                  <th className="py-2.5 px-3">{isAr ? 'الخزان' : 'Cuve'}</th>
                  <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>{isAr ? 'الكمية (لتر)' : 'Quantité (L)'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-violet-300/8 print:divide-zinc-200">
                {filteredByPeriod.map((m, idx) => {
                  const isEntree = m.typeMouvement === 'ENTREE' || m.typeMouvement === 'TRANSFERT_ENTREE';
                  const cl = clients.find(c => c.id === m.clientId);
                  const cu = cuves.find(c => c.id === m.cuveId);
                  return (
                    <tr
                      key={m.id}
                      className={
                        m.estAnnule
                          ? 'bg-rose-500/[0.08] line-through text-violet-300/45 print:bg-zinc-50 print:text-zinc-500'
                          : idx % 2 === 1
                          ? 'hover:bg-violet-400/[0.06] print:bg-zinc-50'
                          : 'hover:bg-violet-400/[0.06]'
                      }
                    >
                      <td className="py-2 px-3 font-mono font-bold text-white print:text-black">{m.numeroBon}</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-violet-200/80 print:text-zinc-800">{new Date(m.dateMouvement).toLocaleDateString(isAr ? 'ar-TN' : 'fr-FR')}</td>
                      <td className="py-2 px-3 uppercase text-[10px] font-bold text-violet-100 print:text-black">{formatMovementTypeLabel(m.typeMouvement, lang)}</td>
                      <td className="py-2 px-3 text-violet-100 print:text-black">{cl?.nomComplet}</td>
                      <td className="py-2 px-3 text-violet-200/80 print:text-black">{cu?.numero}</td>
                      <td className={`py-2 px-3 ${isAr ? 'text-left' : 'text-right'} font-mono font-bold tabular-nums ${isEntree ? 'text-emerald-300' : 'text-amber-300'} print:text-black`} dir="ltr">
                        {isEntree ? '+' : '-'}{m.quantite.toLocaleString(isAr ? 'ar-TN' : 'fr-FR')} L
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
