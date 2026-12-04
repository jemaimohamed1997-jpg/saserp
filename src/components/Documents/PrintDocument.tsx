import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  FileText,
  Receipt,
  Info,
  MapPin,
  Phone,
  Mail,
  Globe,
  Calendar,
  User,
} from 'lucide-react';
import { AppSettings } from '../../types/stock';
import {
  OliveReception,
  ProductionBatch,
  GrignonSale,
  PurchaseBatch,
  SalaryAdvance,
  SalaryPayment,
  SalesVoucher,
} from '../../types/production';
import { resolveGrignonPricePerKg } from '../../lib/grignonPricing';
import { Language, formatPaymentStatusLabel } from '../../lib/i18n';
import { sanitizeSafeUrl } from '../../lib/sanitize';
import type {
  CustomerAccountStatementData,
  SupplierAccountStatementData,
  SalesCustomerAccountStatementData,
} from '../../lib/statements';

export type PrintableDocType =
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'STOCK_TRANSFER'
  | 'OLIVE_RECEPTION'
  | 'PRODUCTION_TICKET'
  | 'BON_VENTE'
  | 'GRIGNON_SALE'
  | 'PURCHASE_RECEIPT'
  | 'CLIENT_STATEMENT'
  | 'CUSTOMER_FINANCIAL_STATEMENT'
  | 'SUPPLIER_STATEMENT'
  | 'SALES_CUSTOMER_STATEMENT'
  | 'SALARY_ADVANCE'
  | 'SALARY_SETTLEMENT';

export type PrintFormat = 'A4' | 'RP80';

interface PrintDocumentProps {
  docType: PrintableDocType;
  settings: AppSettings;
  data: any;
  initialFormat?: PrintFormat;
  lang?: Language;
  onClose: () => void;
}

export const PrintDocument: React.FC<PrintDocumentProps> = ({
  docType,
  settings,
  data,
  initialFormat = 'A4',
  lang = 'fr',
  onClose,
}) => {
  const [format, setFormat] = useState<PrintFormat>(initialFormat);
  const [showPrinterTips, setShowPrinterTips] = useState<boolean>(false);
  const safeLogoUrl = sanitizeSafeUrl(settings.logo_url);

  const handlePrint = () => {
    window.print();
  };

  const isStatementDoc =
    docType === 'CUSTOMER_FINANCIAL_STATEMENT' ||
    docType === 'SUPPLIER_STATEMENT' ||
    docType === 'SALES_CUSTOMER_STATEMENT';
  const effectiveFormat: PrintFormat = isStatementDoc ? 'A4' : format;
  const hasDedicatedRP80 = !isStatementDoc;
  const useRP80Layout = effectiveFormat === 'RP80' && hasDedicatedRP80;

  const headerDocBadge =
    data.doc_number ||
    data.ticket_number ||
    (docType === 'CUSTOMER_FINANCIAL_STATEMENT'
      ? data.party?.code || 'REL-CLIENT'
      : docType === 'SUPPLIER_STATEMENT'
      ? 'REL-FOURN'
      : docType === 'SALES_CUSTOMER_STATEMENT'
      ? 'REL-VENTES'
      : docType === 'CLIENT_STATEMENT'
      ? data.party_code || 'REL-PROD'
      : 'DOC-OFFICIEL');

  const docHeaderMeta = getA4HeaderMeta(docType, data, lang);
  const docDateRaw =
    data.date ||
    data.advance_date ||
    data.payment_date ||
    data.operation_date ||
    data.started_at ||
    data.generatedAt;
  const docDueDateRaw = data.due_date || data.date_echeance || null;

  const modalNode = (
    <div
      id="print-portal-root"
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <style>{`
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: ${effectiveFormat === 'RP80' ? '80mm' : 'auto'} !important;
            height: auto !important;
            min-height: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #root {
            display: none !important;
          }
          .no-print {
            display: none !important;
          }
          #print-portal-root,
          #print-modal-card,
          #print-preview-scroll {
            position: static !important;
            display: block !important;
            width: auto !important;
            max-width: none !important;
            max-height: none !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
          }
          #printable-area {
            position: static !important;
            margin: ${effectiveFormat === 'RP80' ? '0 auto' : '0'} !important;
            padding: ${effectiveFormat === 'RP80' ? '2mm 2mm' : '0'} !important;
            width: ${effectiveFormat === 'RP80' ? '74mm' : '100%'} !important;
            max-width: ${effectiveFormat === 'RP80' ? '74mm' : 'none'} !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-size: ${effectiveFormat === 'RP80' ? '12px' : '11px'} !important;
            line-height: ${effectiveFormat === 'RP80' ? '1.45' : '1.45'} !important;
          }
          #printable-area img {
            filter: grayscale(100%) contrast(120%);
          }
          #printable-area table {
            width: 100%;
            border-collapse: collapse;
          }
          #printable-area thead {
            display: table-header-group;
          }
          #printable-area tfoot {
            display: table-row-group;
          }
          #printable-area tr,
          #printable-area .print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          #printable-area .bg-stone-900,
          #printable-area .bg-emerald-950,
          #printable-area .bg-amber-950 {
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #000000 !important;
            border: 2px solid #000000 !important;
          }
          #printable-area .a4-dark-bar {
            background: #27272a !important;
            background-color: #27272a !important;
            color: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: ${effectiveFormat === 'RP80' ? '80mm auto' : 'A4 portrait'};
            margin: ${effectiveFormat === 'RP80' ? '2mm 3mm' : '11mm 12mm'};
          }
        }
      `}</style>

      <div
        id="print-modal-card"
        className={`erp-glass-surface text-white rounded-3xl shadow-2xl w-full my-4 overflow-hidden flex flex-col max-h-[94vh] ${
          effectiveFormat === 'RP80' ? 'max-w-md' : 'max-w-4xl'
        }`}
      >
        {/* Modal Toolbar (Non-printed) */}
        <div className="no-print bg-[#1c1730]/95 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 border-b border-violet-300/12">
          <div className="flex items-center gap-2.5">
            <Printer className="w-5 h-5 text-violet-300 shrink-0" />
            <div>
              <span className="font-extrabold text-xs sm:text-sm block">
                {effectiveFormat === 'A4'
                  ? lang === 'ar'
                    ? 'معاينة الطباعة — ورقة رسمية A4 (أبيض وأسود)'
                    : 'Aperçu Impression — Format A4 Noir & Blanc'
                  : lang === 'ar'
                    ? 'معاينة الطباعة — تذكرة حرارية 80 مم'
                    : 'Aperçu Impression — Ticket Thermique 80 mm'}
              </span>
              <span className="text-[10px] text-violet-300/70 font-mono">{headerDocBadge}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {!isStatementDoc && (
              <div className="bg-[#120f1e]/90 p-0.5 rounded-full border border-violet-300/18 flex items-center">
                <button
                  type="button"
                  onClick={() => setFormat('A4')}
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    effectiveFormat === 'A4'
                      ? 'erp-pill-cta text-white shadow-xs'
                      : 'text-violet-200/75 hover:text-white'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>A4</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('RP80')}
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    effectiveFormat === 'RP80'
                      ? 'erp-pill-cta text-white shadow-xs'
                      : 'text-violet-200/75 hover:text-white'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تذكرة' : 'Ticket'}</span>
                </button>
              </div>
            )}

            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 erp-pill-cta text-white font-bold text-xs rounded-full transition-colors shadow-xs active:scale-95 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'طباعة / PDF' : 'Imprimer / PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPrinterTips(!showPrinterTips)}
              className="p-1.5 hover:bg-white/[0.08] rounded-full text-violet-300 hover:text-white transition cursor-pointer"
              title={
                lang === 'ar'
                  ? 'إرشادات ضبط الطابعة'
                  : 'Conseils de configuration impression'
              }
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 hover:bg-white/[0.08] rounded-full text-violet-300 hover:text-white transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showPrinterTips && (
          <div className="no-print bg-[#151126]/95 border-b border-violet-300/12 px-4 py-2.5 text-xs text-violet-100 flex items-start justify-between gap-3">
            <div>
              <span className="font-bold block mb-0.5 text-white">
                {effectiveFormat === 'RP80'
                  ? lang === 'ar'
                    ? 'الإعدادات الموصى بها للطابعة الحرارية 80 مم:'
                    : "Configuration recommandée pour l'imprimante RP80 :"
                  : lang === 'ar'
                    ? 'إرشادات الطباعة الاحترافية A4:'
                    : 'Conseils pour une impression A4 optimale :'}
              </span>
              <ul className="list-disc list-inside text-[11px] text-violet-200/80 space-y-0.5">
                {effectiveFormat === 'RP80' ? (
                  <>
                    <li>
                      {lang === 'ar' ? (
                        <>اختر قياس الورق <strong>80 مم</strong> (أو شريط التذاكر).</>
                      ) : (
                        <>Sélectionnez la taille de papier <strong>80 mm</strong>.</>
                      )}
                    </li>
                    <li>
                      {lang === 'ar' ? (
                        <>اضبط الهوامش على <strong>«بدون هوامش»</strong>.</>
                      ) : (
                        <>Réglez les marges sur <strong>« Aucune » (ou « Minimum »)</strong>.</>
                      )}
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      {lang === 'ar' ? (
                        <>اختر قياس الورق <strong>A4</strong> واتجاه <strong>عمودي (Portrait)</strong>.</>
                      ) : (
                        <>Sélectionnez le format <strong>A4</strong> en orientation <strong>Portrait</strong>.</>
                      )}
                    </li>
                    <li>
                      {lang === 'ar' ? (
                        <>فعّل خيار <strong>«رسومات الخلفية»</strong> لإظهار التدرجات الرمادية الخفيفة بوضوح.</>
                      ) : (
                        <>Cochez <strong>« Graphiques d&apos;arrière-plan »</strong> pour afficher les nuances de gris.</>
                      )}
                    </li>
                  </>
                )}
              </ul>
            </div>
            <button
              onClick={() => setShowPrinterTips(false)}
              className="text-violet-300 hover:text-white font-bold text-xs cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Printable Document Viewport */}
        <div
          id="print-preview-scroll"
          className="p-4 sm:p-6 overflow-y-auto bg-[#0f0c1a]/90 flex justify-center"
        >
          <div
            id="printable-area"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
            className={`bg-white text-black ${
              useRP80Layout
                ? 'w-full max-w-[315px] p-3.5 font-sans text-[12px] leading-[1.45] border border-zinc-400 shadow-sm'
                : 'w-full max-w-[794px] p-7 sm:p-10 text-xs border border-zinc-300 shadow-sm'
            }`}
          >
            {effectiveFormat === 'RP80' && docType === 'OLIVE_RECEPTION' ? (
              renderOliveReceptionRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'GRIGNON_SALE' ? (
              renderGrignonSaleRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'PURCHASE_RECEIPT' ? (
              renderPurchaseReceiptRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'SALARY_ADVANCE' ? (
              renderSalaryAdvanceRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'PRODUCTION_TICKET' ? (
              renderProductionTicketRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'BON_VENTE' ? (
              renderBonVenteRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' &&
              (docType === 'STOCK_IN' || docType === 'STOCK_OUT') ? (
              renderStockOperationRP80(data, docType, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'STOCK_TRANSFER' ? (
              renderStockTransferRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'CLIENT_STATEMENT' ? (
              renderClientStatementRP80(data, settings, lang)
            ) : effectiveFormat === 'RP80' && docType === 'SALARY_SETTLEMENT' ? (
              renderSalarySettlementRP80(data, settings, lang)
            ) : (
              <div className="space-y-5 bg-white text-black">
                {/* Unified Modern Monochrome A4 Header */}
                <A4DocumentHeader
                  settings={settings}
                  safeLogoUrl={safeLogoUrl}
                  categoryLabel={docHeaderMeta.category}
                  titleLabel={docHeaderMeta.title}
                  arabicTitle={docHeaderMeta.titleAr}
                  docNumber={headerDocBadge}
                  dateLabel={formatTicketDate(docDateRaw)}
                  dueDateLabel={docDueDateRaw ? formatTicketDate(docDueDateRaw) : undefined}
                  statusLabel={docHeaderMeta.statusLabel}
                  operatorLabel={docHeaderMeta.operatorLabel}
                  lang={lang}
                />

                {docType === 'OLIVE_RECEPTION' && renderOliveReceptionA4(data, lang)}
                {docType === 'STOCK_IN' && renderStockOperation(data, lang)}
                {docType === 'STOCK_OUT' && renderStockOperation(data, lang)}
                {docType === 'STOCK_TRANSFER' && renderStockTransfer(data, lang)}
                {docType === 'PRODUCTION_TICKET' && renderProductionTicket(data, lang)}
                {docType === 'BON_VENTE' && renderBonVenteA4(data, lang)}
                {docType === 'GRIGNON_SALE' && renderGrignonSale(data, lang)}
                {docType === 'PURCHASE_RECEIPT' && renderPurchaseReceipt(data, lang)}
                {docType === 'CLIENT_STATEMENT' && renderClientStatement(data, lang)}
                {docType === 'CUSTOMER_FINANCIAL_STATEMENT' &&
                  renderCustomerFinancialStatementA4(data, lang)}
                {docType === 'SUPPLIER_STATEMENT' && renderSupplierStatementA4(data, lang)}
                {docType === 'SALES_CUSTOMER_STATEMENT' &&
                  renderSalesCustomerStatementA4(data, lang)}
                {docType === 'SALARY_ADVANCE' && renderSalaryAdvance(data, lang)}
                {docType === 'SALARY_SETTLEMENT' && renderSalarySettlement(data, lang)}

                {/* Unified Modern Monochrome A4 Footer & Signatures */}
                <A4DocumentFooter docType={docType} settings={settings} lang={lang} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modalNode, document.body);
  }
  return modalNode;
};

// ==========================================
// UNIFIED MODERN MONOCHROME A4 SYSTEM
// ==========================================

function resolveSettingsContact(settings: AppSettings) {
  const json =
    settings.settings_json && typeof settings.settings_json === 'object'
      ? settings.settings_json
      : {};
  const email = (settings.email || (json.email ? String(json.email) : '')).trim();
  const website = (settings.website || (json.website ? String(json.website) : '')).trim();
  const address = (settings.address || '').trim();
  const phone = (settings.phone || '').trim();
  return { address, phone, email, website };
}

function MonochromeLogoMark({
  safeLogoUrl,
  companyName,
}: {
  safeLogoUrl: string | null;
  companyName: string;
}) {
  return (
    <div className="w-16 h-16 flex items-center justify-center shrink-0 overflow-hidden bg-white">
      {safeLogoUrl ? (
        <img
          src={safeLogoUrl}
          alt={companyName}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain grayscale contrast-125"
        />
      ) : (
        <svg
          viewBox="0 0 80 56"
          className="w-16 h-12 text-zinc-900"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 38 C24 30, 46 21, 70 14"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M22 31 C18 22, 24 14, 33 17 C31 24, 27 29, 22 31 Z"
            fill="currentColor"
          />
          <path
            d="M39 24 C36 14, 44 7, 53 11 C50 18, 45 22, 39 24 Z"
            fill="currentColor"
          />
          <path
            d="M52 20 C56 26, 65 27, 72 21 C65 17, 58 17, 52 20 Z"
            fill="currentColor"
          />
          <ellipse cx="32" cy="36" rx="5.5" ry="7.8" transform="rotate(-18 32 36)" fill="currentColor" />
          <ellipse cx="47" cy="30" rx="5" ry="7.2" transform="rotate(14 47 30)" fill="currentColor" />
          <path d="M30 33 C29.5 36, 30.5 38.5, 32 40" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M45.5 27 C45 30, 46 32.5, 47.5 34" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

function getA4HeaderMeta(
  docType: PrintableDocType,
  data: any,
  lang: Language
): {
  category: string;
  title: string;
  titleAr?: string;
  statusLabel?: string;
  operatorLabel?: string;
} {
  const isAr = lang === 'ar';
  switch (docType) {
    case 'BON_VENTE':
      return {
        category: isAr ? 'وثيقة تجارية' : 'Facturation & Ventes',
        title: isAr ? 'فاتورة / وصل بيع' : 'BON DE VENTE',
        titleAr: 'وصل بيع',
        statusLabel: formatPaymentStatusLabel(data.payment_status, lang),
        operatorLabel: data.operator,
      };
    case 'PURCHASE_RECEIPT':
      return {
        category: isAr ? 'وثيقة شراء' : 'Approvisionnement',
        title: isAr ? 'وصل شراء مباشر' : 'BON D’ACHAT DIRECT',
        titleAr: 'وصل شراء لحساب المعصرة',
        statusLabel: formatPaymentStatusLabel(data.payment_status, lang),
        operatorLabel: data.operator,
      };
    case 'OLIVE_RECEPTION':
      return {
        category: isAr ? 'استلام ووزن' : 'Réception & Pesage',
        title: isAr ? 'وصل استلام الزيتون' : 'BON DE RÉCEPTION OLIVES',
        titleAr: 'وصل استلام ووزن الزيتون',
        statusLabel: formatPaymentStatusLabel(data.payment_status, lang),
        operatorLabel: data.operator,
      };
    case 'PRODUCTION_TICKET':
      return {
        category: isAr ? 'الإنتاج والعصر' : 'Production & Extraction',
        title: isAr ? 'وصل عصر الزيتون والمردود' : 'BON DE TRITURATION',
        titleAr: 'وصل عصر الزيتون واحتساب المردود',
        statusLabel: data.is_confirmed
          ? isAr
            ? 'مؤكد ومختوم'
            : 'CONFIRMÉ'
          : isAr
          ? 'قيد الإدخال'
          : 'EN COURS',
        operatorLabel: data.operator,
      };
    case 'GRIGNON_SALE':
      return {
        category: isAr ? 'مبيعات الفيتورة' : 'Expédition Grignons',
        title: isAr ? 'وصل بيع الفيتورة' : 'BON DE VENTE GRIGNONS',
        titleAr: 'وصل بيع ونقل الفيتورة',
        statusLabel: formatPaymentStatusLabel(data.payment_status, lang),
        operatorLabel: data.operator,
      };
    case 'STOCK_IN':
      return {
        category: isAr ? 'حركة المخزون' : 'Mouvement de Stock',
        title: isAr ? 'وصل استلام وإيداع زيت' : 'BON D’ENTRÉE HUILE',
        titleAr: 'وصل إيداع زيت',
        statusLabel:
          data.status === 'VALIDE'
            ? isAr
              ? 'مصادق عليه'
              : 'VALIDÉ'
            : isAr
            ? 'ملغى'
            : 'ANNULÉ',
        operatorLabel: data.operator,
      };
    case 'STOCK_OUT':
      return {
        category: isAr ? 'حركة المخزون' : 'Mouvement de Stock',
        title: isAr ? 'وصل تسليم وإخراج زيت' : 'BON DE LIVRAISON / SORTIE',
        titleAr: 'وصل تسليم زيت',
        statusLabel:
          data.status === 'VALIDE'
            ? isAr
              ? 'مصادق عليه'
              : 'VALIDÉ'
            : isAr
            ? 'ملغى'
            : 'ANNULÉ',
        operatorLabel: data.operator,
      };
    case 'STOCK_TRANSFER':
      return {
        category: isAr ? 'حركة داخلية' : 'Transfert Interne',
        title: isAr ? 'وصل تحويل بين الخزانات' : 'BON DE TRANSFERT',
        titleAr: 'وصل تحويل داخلي بين الخزانات',
        operatorLabel: data.operator,
      };
    case 'CLIENT_STATEMENT':
      return {
        category: isAr ? 'ملخص الإنتاج' : 'Synthèse Production',
        title: isAr ? 'كشف إنتاج الفلاح' : 'RELEVÉ PRODUCTEUR',
        titleAr: 'كشف حساب الفلاح',
      };
    case 'CUSTOMER_FINANCIAL_STATEMENT':
      return {
        category: isAr ? 'كشف مالي' : 'État Financier',
        title: isAr ? 'كشف حساب الحريف' : 'RELEVÉ DE COMPTE CLIENT',
        titleAr: 'كشف حساب الحريف المفصل',
      };
    case 'SUPPLIER_STATEMENT':
      return {
        category: isAr ? 'كشف مالي' : 'État Fournisseur',
        title: isAr ? 'كشف حساب المزود' : 'RELEVÉ FOURNISSEUR',
        titleAr: 'كشف حساب المزود المفصل',
      };
    case 'SALES_CUSTOMER_STATEMENT':
      return {
        category: isAr ? 'كشف مالي' : 'État des Ventes',
        title: isAr ? 'كشف حساب المبيعات' : 'RELEVÉ CLIENT — VENTES',
        titleAr: 'كشف حساب الحريف — المبيعات',
      };
    case 'SALARY_ADVANCE':
      return {
        category: isAr ? 'الموارد البشرية' : 'Ressources Humaines',
        title: isAr ? 'وصل تسبقة على الأجرة' : 'BON D’AVANCE SALAIRE',
        titleAr: 'وصل تسبقة على الأجرة',
        statusLabel: data.is_settled
          ? isAr
            ? 'مخصومة'
            : 'SOLDÉE'
          : isAr
          ? 'جارية'
          : 'EN COURS',
        operatorLabel: data.operator,
      };
    case 'SALARY_SETTLEMENT':
      return {
        category: isAr ? 'الموارد البشرية' : 'Ressources Humaines',
        title: isAr ? 'كشف وخلاص الأجرة' : 'BULLETIN DE SALAIRE',
        titleAr: 'وصل خلاص الأجرة الشهرية',
        operatorLabel: data.operator,
      };
  }
}

function A4DocumentHeader({
  settings,
  safeLogoUrl,
  categoryLabel,
  titleLabel,
  arabicTitle,
  docNumber,
  dateLabel,
  dueDateLabel,
  statusLabel,
  operatorLabel,
  lang = 'fr',
}: {
  settings: AppSettings;
  safeLogoUrl: string | null;
  categoryLabel: string;
  titleLabel: string;
  arabicTitle?: string;
  docNumber: string;
  dateLabel: string;
  dueDateLabel?: string;
  statusLabel?: string;
  operatorLabel?: string;
  lang?: Language;
}) {
  const isAr = lang === 'ar';
  const contact = resolveSettingsContact(settings);

  return (
    <header className="relative overflow-hidden print-avoid-break">
      {/* Subtle monochrome botanical olive branch accent in top-right corner (low toner usage) */}
      <svg
        viewBox="0 0 260 110"
        className="pointer-events-none select-none absolute -top-2 end-0 w-56 h-24 text-zinc-200"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M258 18 C205 26, 154 34, 96 42"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M190 28 C166 12, 146 14, 134 29 C155 34, 174 33, 190 28 Z"
          fill="currentColor"
        />
        <path
          d="M236 22 C214 6, 194 7, 182 21 C203 26, 220 26, 236 22 Z"
          fill="currentColor"
        />
        <path
          d="M148 35 C124 22, 108 24, 98 37 C118 41, 134 40, 148 35 Z"
          fill="currentColor"
        />
        <ellipse cx="176" cy="48" rx="9" ry="12" transform="rotate(-16 176 48)" stroke="#d4d4d8" strokeWidth="1.6" fill="#f4f4f5" />
        <ellipse cx="212" cy="43" rx="10" ry="13.5" transform="rotate(10 212 43)" stroke="#d4d4d8" strokeWidth="1.6" fill="#f4f4f5" />
        <ellipse cx="242" cy="54" rx="8.5" ry="11.5" transform="rotate(-12 242 54)" stroke="#d4d4d8" strokeWidth="1.6" fill="#f4f4f5" />
      </svg>

      {/* Top Branding + Vertical Divider + Contact Details */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 pb-4">
        {/* Left: Official Logo + Dynamic Company Name & Subtitle */}
        <div className="flex items-center gap-3.5 min-w-0">
          <MonochromeLogoMark safeLogoUrl={safeLogoUrl} companyName={settings.company_name} />
          <div className="min-w-0">
            <h1 className="text-[19px] font-black tracking-tight text-black uppercase leading-tight">
              {settings.company_name}
            </h1>
            {settings.arabic_subtitle && (
              <div className="flex items-center gap-2 mt-1">
                <span className="h-px w-4 bg-zinc-400 shrink-0" aria-hidden="true" />
                <p className="text-[11px] font-arabic font-bold text-zinc-600 truncate" dir="rtl">
                  {settings.arabic_subtitle}
                </p>
                <span className="h-px w-4 bg-zinc-400 shrink-0" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>

        {/* Vertical hairline separator + Contact Info (renders ONLY non-empty fields) */}
        {(contact.address || contact.phone || contact.email || contact.website) && (
          <div className="sm:border-s sm:border-zinc-300 sm:ps-5 space-y-1 text-[10.5px] text-zinc-700 min-w-0">
            {contact.address && (
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span className="truncate">{contact.address}</span>
              </div>
            )}
            {contact.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span className="font-mono tabular-nums" dir="ltr">
                  {contact.phone}
                </span>
              </div>
            )}
            {contact.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span className="font-mono truncate" dir="ltr">
                  {contact.email}
                </span>
              </div>
            )}
            {contact.website && (
              <div className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span className="font-mono truncate" dir="ltr">
                  {contact.website}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Document Title Band + Rounded Light-Grey Date/Metadata Card */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1 pb-3.5 border-b-[1.5px] border-zinc-900">
        <div className="space-y-1 min-w-0">
          <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">
            {categoryLabel}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-2xl sm:text-[26px] font-black tracking-tight text-black uppercase leading-none">
              {titleLabel}
            </h2>
            {!isAr && arabicTitle && (
              <span className="text-xs font-arabic font-bold text-zinc-600" dir="rtl">
                {arabicTitle}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span dir="ltr" className="font-mono text-xs font-extrabold tracking-wide text-zinc-800 tabular-nums">
              N° {docNumber}
            </span>
            {statusLabel && (
              <span className="px-2 py-0.5 border border-zinc-800 bg-white rounded text-[9.5px] font-black uppercase tracking-wider text-black">
                {statusLabel}
              </span>
            )}
          </div>
        </div>

        {/* Light-grey rounded date & metadata card matching reference */}
        <div className="bg-zinc-100 border border-zinc-200 rounded-xl px-4 py-2.5 text-[11px] text-zinc-800 space-y-1 shrink-0 min-w-[210px]">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
            <span>
              {isAr ? 'تاريخ الإصدار :' : "Date d'émission :"}{' '}
              <strong className="font-mono tabular-nums text-black">{dateLabel}</strong>
            </span>
          </div>
          {dueDateLabel && (
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
              <span>
                {isAr ? 'تاريخ الاستحقاق :' : "Date d'échéance :"}{' '}
                <strong className="font-mono tabular-nums text-black">{dueDateLabel}</strong>
              </span>
            </div>
          )}
          {operatorLabel && (
            <div className="flex items-center gap-2 text-[10px] text-zinc-600">
              <User className="w-3 h-3 text-zinc-600 shrink-0" />
              <span>
                {isAr ? 'المشغّل :' : 'Opérateur :'}{' '}
                <strong className="text-zinc-900">{operatorLabel}</strong>
              </span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function A4CircularStamp({
  companyName,
  address,
}: {
  companyName: string;
  address?: string;
}) {
  const cleanName = (companyName || 'ENTREPRISE').toUpperCase().slice(0, 26);
  const cleanAddr = (address || '').slice(0, 28);
  return (
    <svg viewBox="0 0 120 120" className="w-24 h-24 text-zinc-900 shrink-0" aria-hidden="true">
      <defs>
        <path id="stampTopArc" d="M 18,60 A 42,42 0 1,1 102,60" />
        <path id="stampBottomArc" d="M 102,62 A 42,42 0 1,1 18,62" />
      </defs>
      <circle cx="60" cy="60" r="55" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="0.9" />
      <circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" strokeWidth="0.9" />

      <text
        fill="currentColor"
        fontSize="8.5"
        fontWeight="900"
        letterSpacing="1.2"
        textAnchor="middle"
      >
        <textPath href="#stampTopArc" startOffset="50%">
          {cleanName}
        </textPath>
      </text>

      {cleanAddr && (
        <text
          fill="#3f3f46"
          fontSize="6.8"
          fontWeight="700"
          letterSpacing="0.4"
          textAnchor="middle"
        >
          <textPath href="#stampBottomArc" startOffset="50%">
            {cleanAddr}
          </textPath>
        </text>
      )}

      {/* Center olive branch emblem */}
      <path d="M44 66 C53 62, 65 57, 76 53" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M51 62 C49 56, 53 51, 59 53 C57 58, 54 61, 51 62 Z" fill="currentColor" />
      <path d="M62 57 C61 51, 66 47, 71 50 C69 55, 65 57, 62 57 Z" fill="currentColor" />
      <ellipse cx="58" cy="67" rx="3.4" ry="4.8" transform="rotate(-14 58 67)" fill="currentColor" />
      <ellipse cx="68" cy="63" rx="3.1" ry="4.4" transform="rotate(14 68 63)" fill="currentColor" />

      {/* Decorative side stars */}
      <circle cx="20" cy="60" r="1.6" fill="currentColor" />
      <circle cx="100" cy="60" r="1.6" fill="currentColor" />
    </svg>
  );
}

function A4DocumentFooter({
  docType,
  settings,
  lang = 'fr',
}: {
  docType: PrintableDocType;
  settings: AppSettings;
  lang?: Language;
}) {
  const isAr = lang === 'ar';
  const contact = resolveSettingsContact(settings);
  const leftSigFr =
    docType === 'SALARY_ADVANCE' || docType === 'SALARY_SETTLEMENT'
      ? 'Signature de l’Employé / Bénéficiaire'
      : docType === 'SUPPLIER_STATEMENT' || docType === 'PURCHASE_RECEIPT'
      ? 'Signature du Fournisseur'
      : 'Signature du Client / Producteur';
  const leftSigAr =
    docType === 'SALARY_ADVANCE' || docType === 'SALARY_SETTLEMENT'
      ? 'توقيع العامل / المستفيد'
      : docType === 'SUPPLIER_STATEMENT' || docType === 'PURCHASE_RECEIPT'
      ? 'توقيع المزود'
      : 'توقيع الحريف / الفلاح';

  return (
    <footer className="mt-6 pt-3 print-avoid-break">
      {/* Centered gratitude note with subtle curved flourish */}
      <div className="text-center mb-4">
        <p className="text-xs font-bold italic text-zinc-800">
          {isAr ? 'شكراً لثقتكم بمعصرتنا' : 'Merci pour votre confiance'}
        </p>
        <svg viewBox="0 0 180 12" className="w-36 h-2.5 mx-auto mt-0.5 text-zinc-700" fill="none" aria-hidden="true">
          <path d="M8 9 C54 2, 122 2, 172 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </div>

      {/* Signatures & Dynamic Monochrome Circular Stamp */}
      <div className="flex flex-wrap items-end justify-between gap-6 px-1">
        <div className="min-w-[190px] text-center space-y-6">
          <span className="text-[11px] font-bold text-zinc-900 block">
            {isAr ? leftSigAr : leftSigFr}
          </span>
          <div className="pt-4">
            <div className="w-44 border-b border-dashed border-zinc-400 mx-auto" />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-center space-y-1">
            <span className="text-[11px] font-bold text-zinc-900 block">
              {isAr ? 'الإدارة / الختم' : 'La Direction'}
            </span>
            <div className="h-12 flex items-end justify-center">
              <div className="w-32 border-b border-dashed border-zinc-400" />
            </div>
          </div>
          <A4CircularStamp companyName={settings.company_name} address={contact.address} />
        </div>
      </div>

      {/* Subtle ink-saving botanical olive grove line-art + monochrome footer bar */}
      <div className="mt-4">
        <svg
          viewBox="0 0 720 34"
          className="w-full h-7 text-zinc-300 block"
          fill="none"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 31 Q180 22 360 28 T720 26" stroke="currentColor" strokeWidth="1.2" />
          <path d="M36 31 L36 16 M36 22 C26 20 24 11 36 10 C48 11 46 20 36 22 Z" stroke="currentColor" strokeWidth="1.2" fill="#f4f4f5" />
          <path d="M82 30 L82 19 M82 23 C74 22 73 15 82 14 C91 15 90 22 82 23 Z" stroke="currentColor" strokeWidth="1.1" fill="#f4f4f5" />
          <path d="M135 29 L135 20 M135 23 C129 22 128 17 135 16 C142 17 141 22 135 23 Z" stroke="currentColor" strokeWidth="1" fill="#f4f4f5" />
          <path d="M585 28 L585 19 M585 22 C579 21 578 16 585 15 C592 16 591 21 585 22 Z" stroke="currentColor" strokeWidth="1" fill="#f4f4f5" />
          <path d="M640 28 L640 16 M640 21 C631 19 630 12 640 11 C650 12 649 19 640 21 Z" stroke="currentColor" strokeWidth="1.1" fill="#f4f4f5" />
        </svg>
        <div className="border-t-2 border-zinc-800 bg-zinc-100 px-3.5 py-2 rounded-b-lg flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-zinc-700">
          <span className="font-bold text-zinc-900">
            {isAr
              ? `وثيقة رسمية صادرة عن ${settings.company_name}`
              : `Document officiel · ${settings.company_name}`}
          </span>
          <span className="font-mono text-zinc-600">
            {[contact.address, contact.phone, contact.email, contact.website]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
      </div>
    </footer>
  );
}

function A4PartyCard({
  tabLabel,
  children,
}: {
  tabLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="print-avoid-break">
      <div className="a4-dark-bar inline-flex items-center gap-1.5 bg-zinc-800 text-white px-3.5 py-1 rounded-t-lg text-[10.5px] font-bold tracking-wide">
        <User className="w-3.5 h-3.5 shrink-0" />
        <span>{tabLabel}</span>
      </div>
      <div className="bg-zinc-100 border border-zinc-200 rounded-b-xl rounded-tr-xl rtl:rounded-tr-none rtl:rounded-tl-xl px-4 py-3 text-xs text-black">
        {children}
      </div>
    </div>
  );
}

function A4InfoBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="p-3 bg-zinc-100 border border-zinc-200 rounded-xl">
      <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-zinc-500 block mb-1">
        {label}
      </span>
      <div className="text-xs text-black">{children}</div>
    </div>
  );
}

function A4SectionHeading({ title }: { title: string }) {
  return (
    <h3 className="text-[10px] font-black uppercase tracking-[0.1em] text-zinc-700 border-b border-zinc-300 pb-1.5 mb-2.5">
      {title}
    </h3>
  );
}

function A4MetricCell({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`p-3 rounded-xl ${
        highlight
          ? 'border-2 border-zinc-900 bg-zinc-100'
          : 'border border-zinc-200 bg-zinc-50'
      }`}
    >
      <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-600 block">
        {label}
      </span>
      <span
        className={`font-mono tabular-nums block mt-0.5 ${
          highlight ? 'text-base font-black text-black' : 'text-sm font-bold text-black'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

// Shared compact formatting helpers for receipts
function formatTicketDate(val?: string | null): string {
  if (!val) return new Date().toLocaleDateString('fr-TN');
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [y, m, d] = val.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? String(val) : dt.toLocaleDateString('fr-TN');
}

function formatPaymentModeFr(mode?: string, lang: Language = 'fr'): string {
  switch (mode) {
    case 'ESPECES':
      return lang === 'ar' ? 'نقداً (كاش)' : 'Espèces';
    case 'CHEQUE':
      return lang === 'ar' ? 'شيك' : 'Chèque';
    case 'VIREMENT':
      return lang === 'ar' ? 'تحويل بنكي' : 'Virement';
    case 'A_TERME':
      return lang === 'ar' ? 'آجل (على الحساب)' : 'À terme';
    default:
      return mode || '-';
  }
}

function ThermalRow({
  label,
  value,
  bold = false,
  nowrapValue = false,
  lang = 'fr',
}: {
  label: string;
  value: string;
  bold?: boolean;
  nowrapValue?: boolean;
  lang?: Language;
}) {
  return (
    <div className="flex justify-between items-baseline gap-2 py-[2px]">
      <span className="text-[11px] font-semibold text-black shrink-0">{label}</span>
      <span
        className={`${lang === 'ar' ? 'text-left' : 'text-right'} min-w-0 font-mono text-[12px] ${
          bold ? 'font-black text-black' : 'font-bold text-black'
        } ${nowrapValue ? 'whitespace-nowrap tabular-nums' : 'break-words'}`}
      >
        {value}
      </span>
    </div>
  );
}

function ThermalHeader({
  settings,
  titleFr,
  titleAr,
  docNumber,
  dateStr,
  badgeText,
  lang = 'fr',
}: {
  settings: AppSettings;
  titleFr: string;
  titleAr?: string;
  docNumber: string;
  dateStr: string;
  badgeText?: string;
  lang?: Language;
}) {
  return (
    <>
      <div className="text-center space-y-1">
        <h1 className="text-[16px] font-black tracking-tight uppercase text-black leading-snug">
          {settings.company_name}
        </h1>
        {settings.arabic_subtitle && (
          <p className="font-arabic font-bold text-[12px] leading-snug text-black" dir="rtl">
            {settings.arabic_subtitle}
          </p>
        )}
        <p className="text-[11px] font-semibold text-black leading-snug">
          {lang === 'ar' ? 'الهاتف:' : 'Tél:'} {settings.phone}
          {settings.address ? ` · ${settings.address}` : ''}
        </p>
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-2" />

      <div className="text-center space-y-1">
        <div className="text-[13px] font-black uppercase tracking-wide text-black">
          {lang === 'ar' ? titleAr || titleFr : titleFr}
        </div>
        {titleAr && lang !== 'ar' && (
          <div className="font-arabic text-[12px] font-bold text-black leading-snug" dir="rtl">
            {titleAr}
          </div>
        )}
        <div className="flex items-center justify-between text-[12px] font-bold pt-1 gap-2">
          <span className="font-mono font-black text-black break-all">{docNumber}</span>
          <span className="font-mono font-bold whitespace-nowrap tabular-nums text-black">
            {dateStr}
          </span>
        </div>
        {badgeText && (
          <div className="pt-1">
            <span className="inline-block px-2.5 py-0.5 border-[1.5px] border-black text-[11px] font-black uppercase tracking-wider text-black">
              {badgeText}
            </span>
          </div>
        )}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-2" />
    </>
  );
}

// ==========================================
// 1. BON DE RÉCEPTION OLIVES — FORMAT A4
// ==========================================
function renderOliveReceptionA4(rec: OliveReception, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const rem = Math.max(0, rec.remaining_amount_tnd || 0);
  const unitKg = isAr ? 'كغ' : 'KG';
  const cur = isAr ? 'د.ت' : 'TND';

  return (
    <div className="space-y-4 bg-white text-black">
      {/* Producteur & Transport */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'الفلاح / الحريف' : 'Producteur / Fellaḥ'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{rec.party_name}</strong>
              {rec.party_code && (
                <span className="ms-2 font-mono text-[10.5px] text-zinc-600">({rec.party_code})</span>
              )}
            </div>
            {rec.phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {rec.phone}
                </span>
              </div>
            )}
          </div>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'النقل والشاحنة' : 'Transport & Véhicule'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'ترقيم الشاحنة : ' : 'Matricule : '}</span>
              <span className="font-mono font-bold">{rec.vehicle_plate || '-'}</span>
            </div>
            <div>
              <span className="text-zinc-600">{isAr ? 'السائق : ' : 'Chauffeur : '}</span>
              <span className="font-bold">{rec.driver_name || '-'}</span>
            </div>
          </div>
        </A4InfoBlock>
      </div>

      {/* Résultats de la Pesée */}
      <div className="print-avoid-break">
        <A4SectionHeading
          title={isAr ? 'نتائج الوزن بالميزان' : 'Résultats de la Pesée'}
        />
        <div className="grid grid-cols-3 gap-3 text-center">
          <A4MetricCell
            label={isAr ? 'الوزن الجملي' : 'Poids Brut'}
            value={`${rec.gross_weight_kg} ${unitKg}`}
          />
          <A4MetricCell
            label={isAr ? 'وزن الفارغ' : 'Tare Déduite'}
            value={`${rec.tare_weight_kg} ${unitKg}`}
          />
          <A4MetricCell
            label={isAr ? 'صافي الزيتون' : "Poids Net d'Olives"}
            value={`${rec.net_weight_kg} ${unitKg}`}
            highlight
          />
        </div>
      </div>

      {/* Décompte Financier */}
      <div className="print-avoid-break space-y-4">
        <div className="border border-zinc-300 rounded-lg overflow-hidden">
          <table className={`w-full border-collapse text-xs ${isAr ? 'text-right' : 'text-left'}`}>
            <thead className="a4-dark-bar bg-zinc-800 text-white text-[10px] font-bold uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3 border-e border-zinc-700">
                  {isAr ? 'البيان' : 'Désignation'}
                </th>
                <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                  {isAr ? 'الكمية الصافية' : 'Poids Net Facturé'}
                </th>
                <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                  {isAr ? 'تعريفة العصر' : 'Tarif Trituration'}
                </th>
                <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                  {isAr ? 'المبلغ الجملي' : 'Montant Total'}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-white">
                <td className="p-2.5 border-e border-zinc-200 font-bold">
                  {isAr ? 'خدمة عصر الزيتون' : 'Prestation de trituration d’olives'}
                </td>
                <td className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                  {rec.net_weight_kg} {unitKg}
                </td>
                <td className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                  {(rec.milling_fee_per_kg || 0).toFixed(3)} {cur}/{unitKg}
                </td>
                <td className={`p-2.5 font-mono font-bold tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                  {(rec.total_milling_fee_tnd || 0).toFixed(3)} {cur}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-6">
            {rec.notes && (
              <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs">
                <div className="flex items-center gap-1.5 font-bold text-black mb-1">
                  <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                  <span>{isAr ? 'ملاحظات :' : 'Observations :'}</span>
                </div>
                <p className="text-zinc-700">{rec.notes}</p>
              </div>
            )}
          </div>

          <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white">
            <div className="px-3.5 py-2 border-b border-zinc-200 bg-zinc-50 flex items-baseline justify-between gap-3 text-xs">
              <span className="font-bold text-zinc-800">
                {isAr ? 'المبلغ الجملي :' : 'Total Frais de Trituration'}
              </span>
              <span className="font-mono font-bold tabular-nums">
                {(rec.total_milling_fee_tnd || 0).toFixed(3)} {cur}
              </span>
            </div>
            <div className="px-3.5 py-2 border-b border-zinc-200 flex items-baseline justify-between gap-3 text-xs">
              <span className="text-zinc-600 font-semibold">
                {isAr ? 'المدفوع مسبقاً :' : 'Montant Déjà Réglé'}
              </span>
              <span className="font-mono font-bold tabular-nums">
                {(rec.paid_amount_tnd || 0).toFixed(3)} {cur}
              </span>
            </div>
            <div className="a4-dark-bar px-3.5 py-2.5 bg-zinc-800 text-white flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-black uppercase tracking-wider">
                {isAr ? 'الباقي للخلاص' : 'Reste à Régler'}
              </span>
              <span className="font-mono text-base font-black tabular-nums">
                {rem.toFixed(3)} {cur}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// 2. BON DE RÉCEPTION OLIVES — TICKET THERMIQUE
// ==========================================
function renderOliveReceptionRP80(rec: OliveReception, settings: AppSettings, lang: Language = 'fr') {
  const recDateStr = formatTicketDate(rec.date);
  const rem = Math.max(0, rec.remaining_amount_tnd || 0);
  const unitKg = lang === 'ar' ? 'كغ' : 'KG';
  const cur = lang === 'ar' ? 'د.ت' : 'TND';
  const statusLabel =
    rec.payment_status === 'PAYE'
      ? lang === 'ar'
        ? 'خالص'
        : 'PAYÉ'
      : rec.payment_status === 'PARTIEL'
        ? lang === 'ar'
          ? 'خلاص جزئي'
          : 'PARTIEL'
        : lang === 'ar'
          ? 'غير خالص'
          : 'IMPAYÉ';

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-2 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="TICKET RÉCEPTION OLIVES"
        titleAr="وصل استلام ووزن الزيتون"
        docNumber={rec.ticket_number}
        dateStr={recDateStr}
        badgeText={statusLabel}
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'الفلاح :' : 'Producteur :'} value={rec.party_name} bold lang={lang} />
        {rec.phone && <ThermalRow label={lang === 'ar' ? 'الهاتف :' : 'Téléphone :'} value={rec.phone} nowrapValue lang={lang} />}
        {rec.vehicle_plate && (
          <ThermalRow label={lang === 'ar' ? 'الترقيم :' : 'Matricule :'} value={rec.vehicle_plate} nowrapValue lang={lang} />
        )}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'الوزن الجملي :' : 'Poids Brut :'} value={`${rec.gross_weight_kg} ${unitKg}`} nowrapValue lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'الفارغ :' : 'Tare :'} value={`${rec.tare_weight_kg} ${unitKg}`} nowrapValue lang={lang} />
        <div className="flex justify-between items-baseline gap-2 pt-1 mt-1 border-t border-black">
          <span className="text-[12px] font-black uppercase">
            {lang === 'ar' ? 'الوزن الصافي :' : 'POIDS NET :'}
          </span>
          <span className="font-mono text-[15px] font-black whitespace-nowrap tabular-nums">
            {rec.net_weight_kg} {unitKg}
          </span>
        </div>
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow
          label={lang === 'ar' ? 'تعريفة العصر :' : 'Prix trituration :'}
          value={`${(rec.milling_fee_per_kg || 0).toFixed(3)} ${cur}/${unitKg}`}
          nowrapValue
          lang={lang}
        />
        <div className="border-y-2 border-black py-1.5 my-1.5 flex justify-between items-baseline gap-2">
          <span className="text-[12px] font-black uppercase">
            {lang === 'ar' ? 'المبلغ الجملي :' : 'TOTAL À PAYER :'}
          </span>
          <span className="font-mono text-[15px] font-black whitespace-nowrap tabular-nums">
            {(rec.total_milling_fee_tnd || 0).toFixed(3)} {cur}
          </span>
        </div>
        <ThermalRow
          label={lang === 'ar' ? 'المدفوع :' : 'Déjà réglé :'}
          value={`${(rec.paid_amount_tnd || 0).toFixed(3)} ${cur}`}
          nowrapValue
          lang={lang}
        />
        <ThermalRow
          label={lang === 'ar' ? 'الباقي :' : 'Reste à payer :'}
          value={`${rem.toFixed(3)} ${cur}`}
          bold
          nowrapValue
          lang={lang}
        />
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="text-center text-[11px] space-y-1 pt-0.5">
        <p className="font-bold text-black">
          {lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} {rec.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')}
        </p>
        {lang !== 'ar' && <p className="font-bold text-black">Merci de votre confiance !</p>}
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          مع الشكر لثقتكم بمعصرتنا
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 3. STOCK IN / OUT & TRANSFER — FORMAT A4
// ==========================================
function renderStockOperation(op: any, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const unitL = isAr ? 'ل' : 'L';
  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'الفلاح / الحريف' : 'Producteur / Client'}>
          <span className="font-black text-sm">{op.party_name || op.party_id}</span>
        </A4PartyCard>
        <A4InfoBlock label={isAr ? 'المشغّل المسؤول' : 'Opérateur responsable'}>
          <span className="font-bold">
            {op.operator || (isAr ? 'طاقم المعصرة' : 'Personnel Huilerie')}
          </span>
        </A4InfoBlock>
      </div>

      <div className="border border-zinc-300 rounded-lg overflow-hidden">
        <table className={`w-full border-collapse text-xs ${isAr ? 'text-right' : 'text-left'}`}>
          <thead className="a4-dark-bar bg-zinc-800 text-white text-[10px] font-bold uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3 border-e border-zinc-700">{isAr ? 'الخزان المعني' : 'Cuve Affectée'}</th>
              <th className="py-2.5 px-3 border-e border-zinc-700">{isAr ? 'نوع الحركة' : 'Mouvement'}</th>
              <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'الكمية (لتر)' : 'Quantité (Litres)'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {op.movements && op.movements.length > 0 ? (
              op.movements.map((m: any, idx: number) => (
                <tr key={idx} className={idx % 2 === 1 ? 'bg-zinc-50' : 'bg-white'}>
                  <td className="p-2.5 border-e border-zinc-200 font-mono font-bold">
                    {m.tank_code || m.tank_id}
                  </td>
                  <td className="p-2.5 border-e border-zinc-200 text-zinc-700 font-semibold">
                    {m.direction === 'IN'
                      ? isAr
                        ? 'دخول (+)'
                        : 'Entrée (+)'
                      : isAr
                      ? 'خروج (-)'
                      : 'Sortie (-)'}
                  </td>
                  <td className={`p-2.5 font-mono font-bold tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                    {m.quantity} {unitL}
                  </td>
                </tr>
              ))
            ) : (
              <tr className="bg-white">
                <td className="p-2.5 border-e border-zinc-200 font-bold">
                  {isAr ? 'الخزان المعيّن' : 'Cuve assignée'}
                </td>
                <td className="p-2.5 border-e border-zinc-200 text-zinc-700 font-semibold">
                  {op.type === 'ENTREE'
                    ? isAr
                      ? 'دخول (+)'
                      : 'Entrée (+)'
                    : isAr
                    ? 'خروج (-)'
                    : 'Sortie (-)'}
                </td>
                <td className={`p-2.5 font-mono font-bold tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                  {op.total_quantity} {unitL}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start print-avoid-break">
        <div className="sm:col-span-6">
          {op.notes && (
            <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs">
              <div className="flex items-center gap-1.5 font-bold text-black mb-1">
                <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <span>{isAr ? 'ملاحظات :' : 'Observations :'}</span>
              </div>
              <p className="text-zinc-700">{op.notes}</p>
            </div>
          )}
        </div>
        <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white">
          <div className="a4-dark-bar bg-zinc-800 text-white px-4 py-2.5 flex items-baseline justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isAr ? 'المجموع العام' : 'TOTAL GÉNÉRAL'}
            </span>
            <span className="font-mono text-base font-black tabular-nums">
              {op.total_quantity} {unitL}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderStockTransfer(op: any, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-2 gap-3.5 print-avoid-break">
        <A4InfoBlock label={isAr ? 'خزان المصدر' : 'Cuve Source (Origine)'}>
          <span className="font-mono font-black text-sm">
            {op.source_tank_code || (isAr ? 'المصدر' : 'Cuve Source')}
          </span>
        </A4InfoBlock>
        <A4InfoBlock label={isAr ? 'الخزان المستقبِل' : 'Cuve Destination (Réceptrice)'}>
          <span className="font-mono font-black text-sm">
            {op.target_tank_code || (isAr ? 'الوجهة' : 'Cuve Destination')}
          </span>
        </A4InfoBlock>
      </div>

      <div className="a4-dark-bar rounded-xl bg-zinc-800 text-white px-4 py-3.5 flex items-center justify-between print-avoid-break">
        <span className="text-xs font-black uppercase tracking-wider">
          {isAr ? 'الكمية المحوّلة :' : 'VOLUME TRANSFÉRÉ :'}
        </span>
        <span className="font-mono text-xl font-black tabular-nums">
          {op.total_quantity} {isAr ? 'لتر' : 'Litres'}
        </span>
      </div>
    </div>
  );
}

// ==========================================
// 4. BON DE TRITURATION & RENDEMENT — A4 & TICKET
// ==========================================
function renderProductionTicket(batch: ProductionBatch, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const inputUnit = batch.oil_input_unit || 'KG';
  const unitDisplay = isAr ? (inputUnit === 'L' ? 'ل' : 'كغ') : inputUnit;
  const unitKg = isAr ? 'كغ' : 'KG';
  const unitL = isAr ? 'ل' : 'L';
  const enteredQty =
    batch.oil_quantity_entered !== undefined && batch.oil_quantity_entered !== null
      ? batch.oil_quantity_entered
      : inputUnit === 'L'
      ? batch.oil_quantity_litres
      : batch.oil_quantity_kg;

  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'الفلاح / الحريف' : 'Producteur / Client'}>
          <span className="font-black text-sm">
            {batch.party_name} {batch.party_code ? `(${batch.party_code})` : ''}
          </span>
        </A4PartyCard>
        <A4InfoBlock label={isAr ? 'وصل استلام الزيتون المرتبط' : 'Bon Réception Olives lié'}>
          <span className="font-mono font-bold text-sm">{batch.reception_ticket}</span>
        </A4InfoBlock>
      </div>

      <div className="print-avoid-break">
        <A4SectionHeading
          title={isAr ? 'الكميات المستخرجة والمردود' : 'Production & Rendement'}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <A4MetricCell
            label={isAr ? 'صافي الزيتون' : 'Olives Net'}
            value={`${batch.olives_net_kg} ${unitKg}`}
          />
          <A4MetricCell
            label={isAr ? `الكمية المدخلة (${unitDisplay})` : `Huile Saisie (${inputUnit})`}
            value={`${enteredQty} ${unitDisplay}`}
          />
          <A4MetricCell
            label={isAr ? 'الزيت (كغ / لتر)' : 'Huile (KG / L)'}
            value={`${batch.oil_quantity_kg} ${unitKg} · ${batch.oil_quantity_litres} ${unitL}`}
          />
          <A4MetricCell
            label={isAr ? 'نسبة الاستخراج %' : 'Rendement %'}
            value={`${batch.yield_percentage.toFixed(2)} %`}
            highlight
          />
        </div>
      </div>

      <div className="border border-zinc-300 rounded-lg overflow-hidden print-avoid-break">
        <table className={`w-full border-collapse text-xs ${isAr ? 'text-right' : 'text-left'}`}>
          <thead className="a4-dark-bar bg-zinc-800 text-white text-[10px] font-bold uppercase tracking-wider">
            <tr>
              <th className="py-2 px-3 border-e border-zinc-700">{isAr ? 'البيان' : 'Paramètre'}</th>
              <th className="py-2 px-3">{isAr ? 'القيمة' : 'Valeur'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            <tr className="bg-white">
              <td className="p-2.5 border-e border-zinc-200 bg-zinc-50 font-bold text-zinc-700 w-1/2">
                {isAr ? 'المردود باللتر لكل 100 كغ زيتون' : 'Rendement en Litres / 100 KG'}
              </td>
              <td className="p-2.5 font-mono font-bold tabular-nums">
                {batch.yield_litres_per_100kg.toFixed(2)} {isAr ? 'ل / 100 كغ' : 'L / 100 KG'}
              </td>
            </tr>
            <tr className="bg-zinc-50/50">
              <td className="p-2.5 border-e border-zinc-200 bg-zinc-50 font-bold text-zinc-700">
                {isAr ? 'وجهة الزيت' : "Destination de l'huile"}
              </td>
              <td className="p-2.5 font-bold">
                {batch.oil_destination === 'SORTIE_CLIENT'
                  ? isAr
                    ? 'استلمه الفلاح مباشرة'
                    : 'Enlèvement par le producteur'
                  : batch.oil_destination === 'STOCKAGE_CUVE'
                  ? isAr
                    ? `إيداع بالخزان (${batch.destination_tank_id || 'معيّن'})`
                    : `Mise en Cuve (${batch.destination_tank_id || 'assignée'})`
                  : isAr
                  ? 'في انتظار قرار الحريف'
                  : 'En attente de décision client'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function renderProductionTicketRP80(
  batch: ProductionBatch,
  settings: AppSettings,
  lang: Language = 'fr'
) {
  const inputUnit = batch.oil_input_unit || 'KG';
  const unitDisplay = lang === 'ar' ? (inputUnit === 'L' ? 'ل' : 'كغ') : inputUnit;
  const unitKg = lang === 'ar' ? 'كغ' : 'KG';
  const unitL = lang === 'ar' ? 'ل' : 'L';
  const enteredQty =
    batch.oil_quantity_entered !== undefined && batch.oil_quantity_entered !== null
      ? batch.oil_quantity_entered
      : inputUnit === 'L'
      ? batch.oil_quantity_litres
      : batch.oil_quantity_kg;

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-2 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="TICKET TRITURATION & HUILE"
        titleAr="وصل عصر الزيتون والزيت"
        docNumber={batch.ticket_number}
        dateStr={formatTicketDate(batch.completed_at || batch.started_at)}
        badgeText={
          batch.is_confirmed
            ? lang === 'ar'
              ? 'مؤكد'
              : 'CONFIRMÉ'
            : lang === 'ar'
              ? 'جاري'
              : 'EN COURS'
        }
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'الفلاح :' : 'Producteur :'} value={batch.party_name} bold lang={lang} />
        {batch.reception_ticket && (
          <ThermalRow label={lang === 'ar' ? 'وصل الاستلام :' : 'Réception :'} value={batch.reception_ticket} nowrapValue lang={lang} />
        )}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'صافي الزيتون :' : 'Olives Net :'} value={`${batch.olives_net_kg} ${unitKg}`} nowrapValue lang={lang} />
        <ThermalRow
          label={lang === 'ar' ? `الكمية المدخلة (${unitDisplay}) :` : `Quantité saisie (${inputUnit}) :`}
          value={`${enteredQty} ${unitDisplay}`}
          bold
          nowrapValue
          lang={lang}
        />
        <ThermalRow label={lang === 'ar' ? 'الزيت (كغ) :' : 'Huile (KG) :'} value={`${batch.oil_quantity_kg} ${unitKg}`} nowrapValue lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'الزيت (لتر) :' : 'Huile (L) :'} value={`${batch.oil_quantity_litres} ${unitL}`} nowrapValue lang={lang} />
      </div>

      <div className="border-y-2 border-black py-1.5 my-1.5 space-y-1">
        <div className="flex justify-between items-baseline gap-2">
          <span className="text-[12px] font-black uppercase">
            {lang === 'ar' ? 'نسبة الاستخراج (%) :' : 'RENDEMENT (%) :'}
          </span>
          <span className="font-mono text-[15px] font-black tabular-nums">
            {batch.yield_percentage.toFixed(2)} %
          </span>
        </div>
        <div className="flex justify-between items-baseline gap-2">
          <span className="text-[11px] font-bold">
            {lang === 'ar' ? 'المردود (لتر/100 كغ) :' : 'Rendement (L/100kg) :'}
          </span>
          <span className="font-mono text-[13px] font-black tabular-nums">
            {batch.yield_litres_per_100kg.toFixed(2)} {lang === 'ar' ? 'ل/100 كغ' : 'L/100 KG'}
          </span>
        </div>
      </div>

      <div className="text-center text-[11px] space-y-1 pt-0.5">
        <p className="font-bold text-black">
          {lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} {batch.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')}
        </p>
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          شكرا لثقتكم بمعصرتنا
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 5. BON DE VENTE (BON-VTE) — A4 & TICKET
// ==========================================
function renderBonVenteA4(voucher: SalesVoucher, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const totalTnd = Number(voucher.total_price_tnd || 0);
  const paidTnd =
    voucher.paid_amount_tnd !== undefined && voucher.paid_amount_tnd !== null
      ? Number(voucher.paid_amount_tnd)
      : voucher.payment_status === 'PAYE'
      ? totalTnd
      : 0;
  const remainingTnd =
    voucher.remaining_amount_tnd !== undefined && voucher.remaining_amount_tnd !== null
      ? Math.max(0, Number(voucher.remaining_amount_tnd))
      : Math.max(0, Math.round((totalTnd - paidTnd) * 1000) / 1000);
  const hasNotesOrPaymentInfo = Boolean(voucher.notes || voucher.payment_status);

  return (
    <div className="space-y-4 bg-white text-black">
      {/* Reference-style Client Tab Card */}
      <div className="max-w-md">
        <A4PartyCard tabLabel={isAr ? 'الحريف' : 'Client'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{voucher.client_name}</strong>
            </div>
            {voucher.client_phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {voucher.client_phone}
                </span>
              </div>
            )}
            {voucher.client_id_number && (
              <div>
                <span className="text-zinc-600">{isAr ? 'رقم الهوية : ' : 'CIN / ID : '}</span>
                <span className="font-mono font-bold tabular-nums">{voucher.client_id_number}</span>
              </div>
            )}
            {voucher.tax_id && (
              <div>
                <span className="text-zinc-600">{isAr ? 'المعرّف الجبائي : ' : 'Matricule Fiscal : '}</span>
                <span className="font-mono font-bold tabular-nums">{voucher.tax_id}</span>
              </div>
            )}
          </div>
        </A4PartyCard>
      </div>

      {/* Items Table — Compact dark charcoal header, crisp rows & tabular numbers */}
      <div className="border border-zinc-300 rounded-lg overflow-hidden">
        <table
          className={`w-full border-collapse text-xs bg-white text-black ${
            isAr ? 'text-right' : 'text-left'
          }`}
        >
          <thead className="a4-dark-bar bg-zinc-800 text-white font-bold uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-2.5 px-3 border-e border-zinc-700 w-10 text-center">#</th>
              <th className="py-2.5 px-3 border-e border-zinc-700">
                {isAr ? 'البيان / الصنف' : 'Désignation'}
              </th>
              <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'الكمية' : 'Quantité'}
              </th>
              <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'سعر الوحدة' : `Prix Unitaire (${cur})`}
              </th>
              <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'المبلغ الجملي' : `Montant Total (${cur})`}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {(voucher.items || []).map((item, idx) => (
              <tr key={idx} className={idx % 2 === 1 ? 'bg-zinc-50' : 'bg-white'}>
                <td className="p-2.5 border-e border-zinc-200 text-center font-mono text-zinc-500 tabular-nums">
                  {idx + 1}
                </td>
                <td className="p-2.5 border-e border-zinc-200 font-bold text-black">
                  {item.designation}
                </td>
                <td
                  className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums text-black ${
                    isAr ? 'text-left' : 'text-right'
                  }`}
                >
                  {Number(item.quantity).toFixed(3)}
                </td>
                <td
                  className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums text-black ${
                    isAr ? 'text-left' : 'text-right'
                  }`}
                >
                  {Number(item.unit_price_tnd).toFixed(3)}
                </td>
                <td
                  className={`p-2.5 font-mono font-bold tabular-nums text-black ${
                    isAr ? 'text-left' : 'text-right'
                  }`}
                >
                  {Number(item.total_price_tnd).toFixed(3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom 2-Column Block: Left Info/Notes + Right Totals Box */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start print-avoid-break">
        <div className="sm:col-span-6">
          {hasNotesOrPaymentInfo && (
            <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs text-black space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-black">
                <Info className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span>{isAr ? 'تفاصيل الخلاص والملاحظات :' : 'Informations de règlement :'}</span>
              </div>
              <p className="text-zinc-700 ps-5">
                {isAr ? 'حالة الدفع : ' : 'Statut : '}
                <strong className="text-black">
                  {formatPaymentStatusLabel(voucher.payment_status, lang)}
                </strong>
              </p>
              {voucher.notes && <p className="text-zinc-700 ps-5">{voucher.notes}</p>}
            </div>
          )}
        </div>

        <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white text-black">
          {(paidTnd > 0.001 || voucher.payment_status === 'PARTIEL') && (
            <>
              <div className="px-3.5 py-2 border-b border-zinc-200 flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-zinc-700">
                  {isAr ? 'المبلغ الجملي :' : 'Sous-total Vente'}
                </span>
                <span className="font-mono font-bold tabular-nums text-black">
                  {totalTnd.toFixed(3)} {cur}
                </span>
              </div>
              <div className="px-3.5 py-2 border-b border-zinc-200 flex items-baseline justify-between gap-3 text-xs">
                <span className="font-semibold text-zinc-700">
                  {isAr ? 'المبلغ المدفوع :' : 'Déjà Payé'}
                </span>
                <span className="font-mono font-bold tabular-nums text-black">
                  {paidTnd.toFixed(3)} {cur}
                </span>
              </div>
              <div className="px-3.5 py-2 border-b border-zinc-200 bg-zinc-50 flex items-baseline justify-between gap-3 text-xs">
                <span className="font-bold text-black">
                  {isAr ? 'المبلغ المتبقي :' : 'Reste à Payer'}
                </span>
                <span className="font-mono font-black tabular-nums text-black">
                  {remainingTnd.toFixed(3)} {cur}
                </span>
              </div>
            </>
          )}
          <div className="a4-dark-bar px-3.5 py-2.5 bg-zinc-800 text-white flex items-baseline justify-between gap-3">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isAr ? 'المبلغ الجملي' : 'Montant Total'}
            </span>
            <span className="font-mono text-base font-black tabular-nums">
              {totalTnd.toFixed(3)} {cur}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderBonVenteRP80(voucher: SalesVoucher, settings: AppSettings, lang: Language = 'fr') {
  const totalTnd = Number(voucher.total_price_tnd || 0);
  const paidTnd =
    voucher.paid_amount_tnd !== undefined && voucher.paid_amount_tnd !== null
      ? Number(voucher.paid_amount_tnd)
      : voucher.payment_status === 'PAYE'
      ? totalTnd
      : 0;
  const remainingTnd =
    voucher.remaining_amount_tnd !== undefined && voucher.remaining_amount_tnd !== null
      ? Math.max(0, Number(voucher.remaining_amount_tnd))
      : Math.max(0, Math.round((totalTnd - paidTnd) * 1000) / 1000);
  const cur = lang === 'ar' ? 'د.ت' : 'TND';
  const badgeText = formatPaymentStatusLabel(voucher.payment_status, lang).toUpperCase();

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-2 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="BON DE VENTE"
        titleAr="وصل بيع"
        docNumber={voucher.doc_number}
        dateStr={formatTicketDate(voucher.date)}
        badgeText={badgeText}
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'الحريف :' : 'Client :'} value={voucher.client_name} bold lang={lang} />
        {voucher.client_phone && (
          <ThermalRow label={lang === 'ar' ? 'الهاتف :' : 'Téléphone :'} value={voucher.client_phone} nowrapValue lang={lang} />
        )}
        {voucher.client_id_number && (
          <ThermalRow label={lang === 'ar' ? 'رقم الهوية :' : 'N° ID :'} value={voucher.client_id_number} nowrapValue lang={lang} />
        )}
        {voucher.tax_id && (
          <ThermalRow label={lang === 'ar' ? 'المعرف الجبائي :' : 'Mat. Fiscal :'} value={voucher.tax_id} nowrapValue lang={lang} />
        )}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-2">
        <div className="flex justify-between text-[11px] font-black uppercase border-b border-black pb-1">
          <span>{lang === 'ar' ? 'الصنف / التفاصيل' : 'Article / Détail'}</span>
          <span>{lang === 'ar' ? `المجموع (${cur})` : 'Total (TND)'}</span>
        </div>
        {(voucher.items || []).map((item, idx) => (
          <div key={idx} className="space-y-0.5 border-b border-dotted border-black pb-1.5 last:border-b-0">
            <div className="font-black text-[12px] text-black break-words">{item.designation}</div>
            <div className="flex justify-between items-baseline text-[11px] font-mono text-black">
              <span>
                {Number(item.quantity).toFixed(3)} x {Number(item.unit_price_tnd).toFixed(3)}
              </span>
              <span className="font-black text-[12px] tabular-nums">
                {Number(item.total_price_tnd).toFixed(3)} {cur}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="border-y-2 border-black py-2 my-2 space-y-1">
        <div className="flex justify-between items-baseline gap-2">
          <span className="text-[13px] font-black uppercase">
            {lang === 'ar' ? 'المبلغ الجملي :' : 'TOTAL À PAYER :'}
          </span>
          <span className="font-mono text-[16px] font-black whitespace-nowrap tabular-nums">
            {totalTnd.toFixed(3)} {cur}
          </span>
        </div>
        {(paidTnd > 0.001 || voucher.payment_status === 'PARTIEL') && remainingTnd > 0.001 && (
          <>
            <ThermalRow
              label={lang === 'ar' ? 'المدفوع :' : 'Déjà payé :'}
              value={`${paidTnd.toFixed(3)} ${cur}`}
              nowrapValue
              lang={lang}
            />
            <ThermalRow
              label={lang === 'ar' ? 'المتبقي :' : 'Reste dû :'}
              value={`${remainingTnd.toFixed(3)} ${cur}`}
              bold
              nowrapValue
              lang={lang}
            />
          </>
        )}
      </div>

      {voucher.notes && (
        <div className="text-[11px] text-black break-words mb-1.5">
          <span className="font-bold">{lang === 'ar' ? 'ملاحظة :' : 'Obs :'}</span> {voucher.notes}
        </div>
      )}

      <div className="text-center text-[11px] space-y-1 pt-1">
        <p className="font-bold text-black">
          {lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} {voucher.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')}
        </p>
        <div className="pt-3 border-b border-dashed border-black mx-4" />
        <p className="text-[10.5px] font-semibold text-black">
          {lang === 'ar' ? 'الختم والإمضاء' : 'Signature & Cachet'}
        </p>
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          شكرا لتعاملكم مع معصرتنا
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 6. VENTE DES GRIGNONS — A4 & TICKET
// ==========================================
function renderGrignonSale(sale: GrignonSale, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const unitPriceKg = resolveGrignonPricePerKg(sale);
  const netKg = Number(sale.net_weight_kg || 0);
  const totalTnd = Number(sale.total_price_tnd || 0);
  const unitKg = isAr ? 'كغ' : 'KG';
  const cur = isAr ? 'د.ت' : 'TND';

  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'المشتري / المعمل' : 'Acheteur / Usine'}>
          <span className="font-black text-sm">{sale.buyer_name}</span>
        </A4PartyCard>
        <A4InfoBlock label={isAr ? 'ترقيم الشاحنة / السائق' : 'Matricule Camion / Chauffeur'}>
          <span className="font-mono font-bold">
            {sale.truck_plate || (isAr ? 'غير محدد' : 'Non renseigné')}
            {sale.driver_name ? ` (${sale.driver_name})` : ''}
          </span>
        </A4InfoBlock>
      </div>

      <div className="print-avoid-break space-y-4">
        <div>
          <A4SectionHeading
            title={isAr ? 'تفاصيل الوزن والمحاسبة' : 'Pesée & Facturation'}
          />
          <div className="grid grid-cols-3 gap-3 text-center">
            <A4MetricCell
              label={isAr ? 'الوزن الجملي' : 'Poids Brut'}
              value={`${Number(sale.gross_weight_kg || 0).toLocaleString()} ${unitKg}`}
            />
            <A4MetricCell
              label={isAr ? 'وزن الشاحنة فارغة' : 'Tare Camion'}
              value={`${Number(sale.tare_weight_kg || 0).toLocaleString()} ${unitKg}`}
            />
            <A4MetricCell
              label={isAr ? 'الوزن الصافي المحمّل' : 'Poids Net Chargé'}
              value={`${netKg.toLocaleString()} ${unitKg}`}
              highlight
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
          <div className="sm:col-span-6">
            <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-black">
                <Info className="w-3.5 h-3.5 text-zinc-800 shrink-0" />
                <span>{isAr ? 'شروط الخلاص والملاحظات :' : 'Conditions de paiement :'}</span>
              </div>
              <p className="text-zinc-700 ps-5">
                {isAr ? 'طريقة الخلاص : ' : 'Mode de règlement : '}
                <strong className="text-black">{formatPaymentModeFr(sale.payment_mode, lang)}</strong>
              </p>
              {sale.notes && <p className="text-zinc-700 ps-5">{sale.notes}</p>}
            </div>
          </div>

          <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white">
            <div className="px-3.5 py-2 border-b border-zinc-200 flex justify-between text-xs">
              <span className="text-zinc-600 font-semibold">
                {isAr ? 'السعر للكيلوغرام' : 'Prix unitaire par KG'}
              </span>
              <span className="font-mono font-bold tabular-nums">
                {unitPriceKg.toFixed(3)} {cur}/{unitKg}
              </span>
            </div>
            <div className="a4-dark-bar px-3.5 py-2.5 bg-zinc-800 text-white flex items-baseline justify-between gap-3">
              <span className="text-[11px] font-black uppercase tracking-wider">
                {isAr ? 'المبلغ الجملي' : 'TOTAL À RÉGLER'}
              </span>
              <span className="font-mono text-base font-black tabular-nums">
                {totalTnd.toFixed(3)} {cur}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderGrignonSaleRP80(sale: GrignonSale, settings: AppSettings, lang: Language = 'fr') {
  const unitPriceKg = resolveGrignonPricePerKg(sale);
  const grossKg = Number(sale.gross_weight_kg || 0);
  const tareKg = Number(sale.tare_weight_kg || 0);
  const netKg = Number(sale.net_weight_kg || 0);
  const totalTnd = Number(sale.total_price_tnd || 0);
  const statusLabel =
    sale.payment_status === 'PAYE'
      ? lang === 'ar'
        ? 'خالص'
        : 'PAYÉ'
      : lang === 'ar'
        ? 'غير خالص'
        : 'IMPAYÉ';
  const unitKg = lang === 'ar' ? 'كغ' : 'kg';
  const cur = lang === 'ar' ? 'د.ت' : 'TND';

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="BON VENTE GRIGNONS"
        titleAr="وصل بيع الفيتورة"
        docNumber={sale.doc_number}
        dateStr={formatTicketDate(sale.date)}
        badgeText={statusLabel}
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'المشتري :' : 'Acheteur :'} value={sale.buyer_name} bold lang={lang} />
        {sale.truck_plate && (
          <ThermalRow label={lang === 'ar' ? 'الترقيم :' : 'Matricule :'} value={sale.truck_plate} bold nowrapValue lang={lang} />
        )}
        {sale.driver_name && <ThermalRow label={lang === 'ar' ? 'السائق :' : 'Chauffeur :'} value={sale.driver_name} lang={lang} />}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'الوزن الجملي :' : 'Poids Brut :'} value={`${grossKg.toLocaleString()} ${unitKg}`} nowrapValue lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'الفارغ :' : 'Tare :'} value={`${tareKg.toLocaleString()} ${unitKg}`} nowrapValue lang={lang} />
        <div className="flex justify-between items-baseline gap-2 pt-1 mt-1 border-t border-black">
          <span className="text-[12px] font-black uppercase">
            {lang === 'ar' ? 'الوزن الصافي :' : 'POIDS NET :'}
          </span>
          <span className="font-mono text-[15px] font-black whitespace-nowrap tabular-nums">
            {netKg.toLocaleString()} {lang === 'ar' ? 'كغ' : 'KG'}
          </span>
        </div>
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow
          label={lang === 'ar' ? 'السعر / كغ :' : 'Prix / kg :'}
          value={`${unitPriceKg.toFixed(3)} ${cur}/${unitKg}`}
          nowrapValue
          lang={lang}
        />
        <ThermalRow label={lang === 'ar' ? 'الخلاص :' : 'Règlement :'} value={formatPaymentModeFr(sale.payment_mode, lang)} lang={lang} />
      </div>

      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline gap-2">
        <span className="text-[13px] font-black uppercase">{lang === 'ar' ? 'المجموع :' : 'TOTAL :'}</span>
        <span className="font-mono text-[16px] font-black whitespace-nowrap tabular-nums">
          {totalTnd.toFixed(3)} {cur}
        </span>
      </div>

      {sale.notes && (
        <div className="text-[11px] text-black break-words mb-1.5">
          <span className="font-bold">{lang === 'ar' ? 'ملاحظة:' : 'Obs:'}</span> {sale.notes}
        </div>
      )}

      <div className="text-center text-[11px] space-y-1 pt-0.5">
        <p className="font-bold text-black">
          {lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} {sale.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')}
        </p>
        <div className="pt-3 border-b border-dashed border-black mx-4" />
        <p className="text-[10.5px] font-semibold text-black">
          {lang === 'ar' ? 'الإمضاء / الختم' : 'Signature / Cachet'}
        </p>
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          شكرا لثقتكم بمعصرتنا
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 7. RELEVÉ PRODUCTEUR (SYNTHÈSE) — A4 & TICKET
// ==========================================
function renderClientStatement(clientSummary: any, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  return (
    <div className="space-y-4 bg-white text-black">
      <div className="max-w-md">
        <A4PartyCard tabLabel={isAr ? 'الحريف / الفلاح' : 'Client / Producteur'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{clientSummary.party_name}</strong>
            </div>
            {clientSummary.party_code && (
              <div>
                <span className="text-zinc-600">{isAr ? 'المعرّف : ' : 'Code Client : '}</span>
                <span className="font-mono font-bold">{clientSummary.party_code}</span>
              </div>
            )}
          </div>
        </A4PartyCard>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center print-avoid-break">
        <A4MetricCell
          label={isAr ? 'إجمالي الزيتون المورّد' : 'Total Olives Apportées'}
          value={`${clientSummary.total_olives_kg || 0} ${isAr ? 'كغ' : 'KG'}`}
        />
        <A4MetricCell
          label={isAr ? 'إجمالي الزيت المستخرج' : 'Huile Totale Extraite'}
          value={`${clientSummary.total_oil_litres || 0} ${isAr ? 'ل' : 'L'}`}
          highlight
        />
        <A4MetricCell
          label={isAr ? 'متوسط المردود' : 'Rendement Moyen'}
          value={`${clientSummary.average_yield_percent?.toFixed(2) || '0.00'} %`}
        />
      </div>
    </div>
  );
}

// ==========================================
// 8. BON D'ACHAT DIRECT — A4 & TICKET
// ==========================================
function renderPurchaseReceipt(purchase: any, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const unitLabel =
    purchase.item_type === 'OLIVES' ? (isAr ? 'كغ' : 'KG') : isAr ? 'ل' : 'L';
  const productLabel =
    purchase.item_type === 'OLIVES'
      ? isAr
        ? 'زيتون سائب'
        : 'Olives en Vrac'
      : isAr
      ? 'زيت زيتون سائب'
      : 'Huile d’Olive en Vrac';

  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'المزوّد / الفلاح' : 'Fournisseur / Agriculteur'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{purchase.supplier_name}</strong>
            </div>
            {purchase.supplier_phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {purchase.supplier_phone}
                </span>
              </div>
            )}
          </div>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'طبيعة البضاعة وطريقة الدفع' : 'Nature & Règlement'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'البضاعة : ' : 'Produit : '}</span>
              <strong className="font-bold">{productLabel}</strong>
            </div>
            <div>
              <span className="text-zinc-600">{isAr ? 'الدفع : ' : 'Mode : '}</span>
              <strong className="font-bold">{formatPaymentModeFr(purchase.payment_mode, lang)}</strong>
            </div>
          </div>
        </A4InfoBlock>
      </div>

      <div className="border border-zinc-300 rounded-lg overflow-hidden print-avoid-break">
        <table className={`w-full border-collapse text-xs ${isAr ? 'text-right' : 'text-left'}`}>
          <thead className="a4-dark-bar bg-zinc-800 text-white text-[10px] font-bold uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3 border-e border-zinc-700">{isAr ? 'البضاعة' : 'Désignation'}</th>
              <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'الكمية المشتراة' : 'Quantité Achetée'}
              </th>
              <th className={`py-2.5 px-3 border-e border-zinc-700 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'سعر الوحدة' : `Prix Unitaire (${cur})`}
              </th>
              <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? 'المبلغ الجملي' : `Montant Total (${cur})`}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-white">
              <td className="p-2.5 border-e border-zinc-200 font-bold">{productLabel}</td>
              <td className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                {purchase.quantity} {unitLabel}
              </td>
              <td className={`p-2.5 border-e border-zinc-200 font-mono tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                {purchase.unit_price_tnd?.toFixed(3)}
              </td>
              <td className={`p-2.5 font-mono font-bold tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                {purchase.total_price_tnd?.toFixed(3)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start print-avoid-break">
        <div className="sm:col-span-6">
          {purchase.notes && (
            <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs">
              <div className="flex items-center gap-1.5 font-bold text-black mb-1">
                <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <span>{isAr ? 'ملاحظة :' : 'Observations :'}</span>
              </div>
              <p className="text-zinc-700 ps-5">{purchase.notes}</p>
            </div>
          )}
        </div>
        <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white">
          <div className="a4-dark-bar px-3.5 py-2.5 bg-zinc-800 text-white flex items-baseline justify-between gap-3">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isAr ? 'المبلغ الجملي للدفع' : 'TOTAL À PAYER'}
            </span>
            <span className="font-mono text-base font-black tabular-nums">
              {purchase.total_price_tnd?.toFixed(3)} {cur}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function renderPurchaseReceiptRP80(
  purchase: PurchaseBatch,
  settings: AppSettings,
  lang: Language = 'fr'
) {
  const cur = lang === 'ar' ? 'د.ت' : 'TND';
  const unitLabel =
    purchase.item_type === 'OLIVES' ? (lang === 'ar' ? 'كغ' : 'KG') : lang === 'ar' ? 'ل' : 'L';
  const unitPriceSuffix =
    purchase.item_type === 'OLIVES'
      ? lang === 'ar'
        ? 'د.ت/كغ'
        : 'TND/kg'
      : lang === 'ar'
        ? 'د.ت/ل'
        : 'TND/L';
  const productLabel =
    purchase.item_type === 'OLIVES'
      ? lang === 'ar'
        ? 'زيتون سائب'
        : 'Olives en vrac'
      : lang === 'ar'
        ? 'زيت زيتون سائب'
        : "Huile d'olive en vrac";
  const qty = Number(purchase.quantity || 0);
  const unitPrice = Number(purchase.unit_price_tnd || 0);
  const totalTnd = Number(purchase.total_price_tnd || 0);
  const statusLabel =
    purchase.payment_status === 'PAYE'
      ? lang === 'ar'
        ? 'خالص'
        : 'PAYÉ'
      : lang === 'ar'
        ? 'غير خالص'
        : 'IMPAYÉ';

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="BON D'ACHAT HUILERIE"
        titleAr="وصل شراء للمعصرة"
        docNumber={purchase.doc_number}
        dateStr={formatTicketDate(purchase.date)}
        badgeText={statusLabel}
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'المزوّد :' : 'Fournisseur :'} value={purchase.supplier_name} bold lang={lang} />
        {purchase.supplier_phone && (
          <ThermalRow label={lang === 'ar' ? 'الهاتف :' : 'Téléphone :'} value={purchase.supplier_phone} nowrapValue lang={lang} />
        )}
      </div>

      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'المادة :' : 'Produit :'} value={productLabel} bold lang={lang} />
        <ThermalRow
          label={lang === 'ar' ? 'الكمية :' : 'Quantité :'}
          value={`${qty.toLocaleString()} ${unitLabel}`}
          bold
          nowrapValue
          lang={lang}
        />
        <ThermalRow
          label={lang === 'ar' ? 'سعر الوحدة :' : 'Prix Unit. :'}
          value={`${unitPrice.toFixed(3)} ${unitPriceSuffix}`}
          nowrapValue
          lang={lang}
        />
        <ThermalRow label={lang === 'ar' ? 'الخلاص :' : 'Règlement :'} value={formatPaymentModeFr(purchase.payment_mode, lang)} lang={lang} />
      </div>

      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline gap-2">
        <span className="text-[13px] font-black uppercase">
          {lang === 'ar' ? 'إجمالي الشراء :' : 'TOTAL ACHAT :'}
        </span>
        <span className="font-mono text-[16px] font-black whitespace-nowrap tabular-nums">
          {totalTnd.toFixed(3)} {cur}
        </span>
      </div>

      {purchase.notes && (
        <div className="text-[11px] text-black break-words mb-1.5">
          <span className="font-bold">{lang === 'ar' ? 'ملاحظة:' : 'Obs:'}</span> {purchase.notes}
        </div>
      )}

      <div className="text-center text-[11px] space-y-1 pt-0.5">
        <p className="font-bold text-black">
          {lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} {purchase.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')}
        </p>
        <div className="pt-3 border-b border-dashed border-black mx-4" />
        <p className="text-[10.5px] font-semibold text-black">
          {lang === 'ar' ? 'إمضاء المزوّد والختم' : 'Signature Fournisseur & Cachet'}
        </p>
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          شكرا لتعاملكم مع معصرتنا
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 9. AVANCE SUR SALAIRE — A4 & TICKET
// ==========================================
function renderSalaryAdvance(adv: SalaryAdvance, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'العامل / المستفيد' : 'Employé / Bénéficiaire'}>
          <span className="font-black text-sm">{adv.employee_name}</span>
        </A4PartyCard>
        <A4InfoBlock label={isAr ? 'الشهر وطريقة الدفع' : 'Période & Versement'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الفترة : ' : 'Période : '}</span>
              <span className="font-mono font-bold tabular-nums">
                {formatTicketDate(adv.advance_date || adv.created_at)} ({adv.period_month})
              </span>
            </div>
            <div>
              <span className="text-zinc-600">{isAr ? 'الطريقة : ' : 'Mode : '}</span>
              <span className="font-bold">{formatPaymentModeFr(adv.payment_mode, lang)}</span>
            </div>
          </div>
        </A4InfoBlock>
      </div>

      <div className="a4-dark-bar rounded-xl bg-zinc-800 text-white p-4 flex items-center justify-between gap-4 print-avoid-break">
        <div>
          <span className="text-[11px] font-black uppercase tracking-wider block">
            {isAr ? 'مبلغ التسبقة المدفوع' : "Montant de l'Avance Versée"}
          </span>
          {adv.operator && (
            <span className="text-[10.5px] text-zinc-300 font-mono">
              {isAr ? 'المشغّل :' : 'Opérateur :'} {adv.operator}
            </span>
          )}
        </div>
        <span className="font-mono text-2xl font-black tabular-nums">
          {Number(adv.amount_tnd).toFixed(3)} {cur}
        </span>
      </div>

      {adv.notes && (
        <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs print-avoid-break">
          <div className="flex items-center gap-1.5 font-bold text-black mb-0.5">
            <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
            <span>{isAr ? 'ملاحظات :' : 'Observations :'}</span>
          </div>
          <p className="text-zinc-700 ps-5">{adv.notes}</p>
        </div>
      )}
    </div>
  );
}

function renderSalaryAdvanceRP80(
  adv: SalaryAdvance,
  settings: AppSettings,
  lang: Language = 'fr'
) {
  const cur = lang === 'ar' ? 'د.ت' : 'TND';
  const statusLabel = adv.is_settled
    ? lang === 'ar'
      ? 'مخصومة / خالصة'
      : 'DÉDUIT / SOLDÉ'
    : lang === 'ar'
      ? 'جارية'
      : 'EN COURS';
  const amountTnd = Number(adv.amount_tnd || 0);

  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="BON D'AVANCE SALAIRE"
        titleAr="وصل تسبقة على الأجرة"
        docNumber={adv.doc_number}
        dateStr={formatTicketDate(adv.advance_date || adv.created_at)}
        badgeText={statusLabel}
        lang={lang}
      />

      <div className="space-y-0.5">
        <ThermalRow label={lang === 'ar' ? 'العامل :' : 'Employé :'} value={adv.employee_name} bold lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'الشهر :' : 'Période :'} value={adv.period_month} nowrapValue lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'الطريقة :' : 'Mode :'} value={formatPaymentModeFr(adv.payment_mode, lang)} lang={lang} />
        <ThermalRow label={lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} value={adv.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')} lang={lang} />
      </div>

      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline gap-2">
        <span className="text-[13px] font-black uppercase">
          {lang === 'ar' ? 'التسبقة المدفوعة :' : 'AVANCE VERSÉE :'}
        </span>
        <span className="font-mono text-[16px] font-black whitespace-nowrap tabular-nums">
          {amountTnd.toFixed(3)} {cur}
        </span>
      </div>

      {adv.notes && (
        <div className="text-[11px] text-black break-words mb-1.5">
          <span className="font-bold">{lang === 'ar' ? 'السبب :' : 'Motif :'}</span> {adv.notes}
        </div>
      )}

      <div className="text-center text-[11px] space-y-1 pt-0.5">
        <div className="pt-3 border-b border-dashed border-black mx-4" />
        {lang !== 'ar' && (
          <p className="text-[10.5px] font-semibold text-black">Signature de l&apos;Employé (Pour acquit)</p>
        )}
        <p className="font-arabic font-bold text-[12px] text-black" dir="rtl">
          إمضاء العامل بالاستلام
        </p>
      </div>
    </div>
  );
}

// ==========================================
// 10. RELEVÉ CLIENT OLIVES — FORMAT A4
// ==========================================
function renderCustomerFinancialStatementA4(
  stmt: CustomerAccountStatementData,
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const unitKg = isAr ? 'كغ' : 'KG';
  const periodLabel =
    stmt.startDate || stmt.endDate
      ? `${stmt.startDate ? formatTicketDate(stmt.startDate) : '...'} → ${
          stmt.endDate ? formatTicketDate(stmt.endDate) : '...'
        }`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  return (
    <div className="space-y-4 bg-white text-black">
      {/* Customer & Period Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'الحريف / الفلاح' : 'Client / Producteur'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">
                {stmt.party.name} ({stmt.party.code})
              </strong>
            </div>
            {stmt.party.phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {stmt.party.phone}
                </span>
              </div>
            )}
          </div>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'الفترة المختارة' : 'Période sélectionnée'}>
          <span className="font-mono font-bold">{periodLabel}</span>
        </A4InfoBlock>
      </div>

      {/* 5 Monochrome Summary Cells */}
      <div className="grid grid-cols-5 gap-2 text-center print-avoid-break">
        <A4MetricCell
          label={isAr ? 'الوصولات' : 'Bons'}
          value={stmt.periodSummary.receiptsCount}
        />
        <A4MetricCell
          label={isAr ? 'الكمية' : 'Quantité'}
          value={`${stmt.periodSummary.totalQuantityKg.toLocaleString()} ${unitKg}`}
        />
        <A4MetricCell
          label={isAr ? 'إجمالي الفترة' : 'Total Période'}
          value={`${stmt.periodSummary.totalAmountTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المدفوع' : 'Payé'}
          value={`${stmt.periodSummary.totalPaidTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المتبقي (الفترة)' : 'Reste Période'}
          value={`${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} ${cur}`}
          highlight
        />
      </div>

      {/* Global Account Balance Bar */}
      <div className="a4-dark-bar rounded-xl p-3 bg-zinc-800 text-white flex items-center justify-between text-xs font-black print-avoid-break">
        <span>
          {isAr
            ? 'الرصيد الإجمالي العام للحساب (كل الفترات):'
            : 'SOLDE GLOBAL DU COMPTE (Toutes périodes) :'}
        </span>
        <span className="font-mono text-sm tabular-nums">
          {stmt.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
        </span>
      </div>

      {/* Detailed Receipts Table */}
      <div className="border border-zinc-300 rounded-lg overflow-hidden">
        <table className="w-full border-collapse text-[10.5px] bg-white text-black">
          <thead className="a4-dark-bar bg-zinc-800 text-white font-bold uppercase text-[9.5px] tracking-wider">
            <tr>
              <th className="border-e border-zinc-700 p-2 text-start">{isAr ? 'رقم الوصل' : 'N° Bon'}</th>
              <th className="border-e border-zinc-700 p-2 text-start">{isAr ? 'التاريخ' : 'Date & Heure'}</th>
              <th className="border-e border-zinc-700 p-2 text-end">{isAr ? 'الكمية' : 'Qté (KG)'}</th>
              <th className="border-e border-zinc-700 p-2 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
              <th className="border-e border-zinc-700 p-2 text-end">{isAr ? 'المدفوع' : 'Payé'}</th>
              <th className="border-e border-zinc-700 p-2 text-end">{isAr ? 'المتبقي' : 'Reste'}</th>
              <th className="p-2 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {stmt.receipts.map((line, idx) => (
              <tr key={line.reception.id} className={idx % 2 === 1 ? 'bg-zinc-50' : 'bg-white'}>
                <td className="border-e border-zinc-200 p-1.5 font-mono font-bold">
                  {line.reception.ticket_number}
                </td>
                <td className="border-e border-zinc-200 p-1.5 font-mono tabular-nums">
                  {line.dateTimeDisplay}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.netWeightKg.toLocaleString()} {unitKg}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.totalAmountTnd.toFixed(3)}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.paidAmountTnd.toFixed(3)}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono font-bold tabular-nums">
                  {line.remainingAmountTnd.toFixed(3)}
                </td>
                <td className="p-1.5 text-center font-bold uppercase text-[9.5px]">
                  {formatPaymentStatusLabel(line.paymentStatus, lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================
// 11. RELEVÉ FOURNISSEUR — FORMAT A4
// ==========================================
function renderSupplierStatementA4(
  stmt: SupplierAccountStatementData,
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const periodLabel =
    stmt.startDate || stmt.endDate
      ? `${stmt.startDate ? formatTicketDate(stmt.startDate) : '...'} → ${
          stmt.endDate ? formatTicketDate(stmt.endDate) : '...'
        }`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'المزود' : 'Fournisseur'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{stmt.supplier.name}</strong>
            </div>
            {stmt.supplier.phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {stmt.supplier.phone}
                </span>
              </div>
            )}
          </div>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'الفترة المختارة' : 'Période sélectionnée'}>
          <span className="font-mono font-bold">{periodLabel}</span>
        </A4InfoBlock>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center print-avoid-break">
        <A4MetricCell
          label={isAr ? 'المشتريات' : 'Achats'}
          value={stmt.periodSummary.purchasesCount}
        />
        <A4MetricCell
          label={isAr ? 'إجمالي المشتريات' : 'Total Achats'}
          value={`${stmt.periodSummary.totalAmountTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المدفوع' : 'Payé'}
          value={`${stmt.periodSummary.totalPaidTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المستحق (الفترة)' : 'Reste Dû (Période)'}
          value={`${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} ${cur}`}
          highlight
        />
      </div>

      <div className="a4-dark-bar rounded-xl p-3 bg-zinc-800 text-white flex items-center justify-between text-xs font-black print-avoid-break">
        <span>
          {isAr
            ? 'الرصيد الإجمالي العام المستحق للمزود (كل الفترات):'
            : 'SOLDE GLOBAL DÛ AU FOURNISSEUR (Toutes périodes) :'}
        </span>
        <span className="font-mono text-sm tabular-nums">
          {stmt.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
        </span>
      </div>

      <div className="border border-zinc-300 rounded-lg overflow-hidden">
        <table className="w-full border-collapse text-[10px] bg-white text-black">
          <thead className="a4-dark-bar bg-zinc-800 text-white font-bold uppercase text-[9px] tracking-wider">
            <tr>
              <th className="border-e border-zinc-700 p-1.5 text-start">{isAr ? 'رقم الوصل' : 'N° Doc'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-start">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-start">{isAr ? 'المنتج' : 'Produit'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'الكمية' : 'Qté'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'س.و' : 'P.U'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'المدفوع' : 'Payé'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'المتبقي' : 'Reste'}</th>
              <th className="p-1.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {stmt.purchases.map((line, idx) => (
              <tr key={line.purchase.id} className={idx % 2 === 1 ? 'bg-zinc-50' : 'bg-white'}>
                <td className="border-e border-zinc-200 p-1.5 font-mono font-bold">
                  {line.purchase.doc_number}
                </td>
                <td className="border-e border-zinc-200 p-1.5 font-mono tabular-nums">
                  {formatTicketDate(line.isoDate)}
                </td>
                <td className="border-e border-zinc-200 p-1.5">
                  {isAr ? line.productDescriptionAr : line.productDescriptionFr}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.quantity.toLocaleString()} {isAr ? line.unitLabelAr : line.unitLabelFr}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.unitPriceTnd.toFixed(3)}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.totalAmountTnd.toFixed(3)}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                  {line.paidAmountTnd.toFixed(3)}
                </td>
                <td className="border-e border-zinc-200 p-1.5 text-end font-mono font-bold tabular-nums">
                  {line.remainingAmountTnd.toFixed(3)}
                </td>
                <td className="p-1.5 text-center font-bold uppercase text-[9px]">
                  {formatPaymentStatusLabel(line.paymentStatus, lang)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================
// 12. RELEVÉ CLIENT VENTES — FORMAT A4
// ==========================================
function renderSalesCustomerStatementA4(
  stmt: SalesCustomerAccountStatementData,
  lang: Language = 'fr'
) {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  const periodLabel =
    stmt.startDate || stmt.endDate
      ? `${stmt.startDate ? formatTicketDate(stmt.startDate) : '...'} → ${
          stmt.endDate ? formatTicketDate(stmt.endDate) : '...'
        }`
      : isAr
      ? 'جميع الفترات'
      : 'Toutes les dates';

  return (
    <div className="space-y-4 bg-white text-black">
      {/* Customer Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'الحريف' : 'Client'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الاسم : ' : 'Nom : '}</span>
              <strong className="font-black text-sm">{stmt.customer.name}</strong>
            </div>
            {stmt.customer.phone && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهاتف : ' : 'Tél. : '}</span>
                <span className="font-mono font-bold tabular-nums" dir="ltr">
                  {stmt.customer.phone}
                </span>
              </div>
            )}
            {(stmt.customer.clientIdNumber || stmt.customer.taxId) && (
              <div>
                <span className="text-zinc-600">{isAr ? 'الهوية / المعرّف : ' : 'ID / Mat. Fiscal : '}</span>
                <span className="font-mono font-bold tabular-nums">
                  {[stmt.customer.clientIdNumber, stmt.customer.taxId].filter(Boolean).join(' · ')}
                </span>
              </div>
            )}
          </div>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'الفترة المختارة' : 'Période sélectionnée'}>
          <span className="font-mono font-bold">{periodLabel}</span>
        </A4InfoBlock>
      </div>

      {/* 6 Financial Summary Boxes */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center print-avoid-break">
        <A4MetricCell label={isAr ? 'الفواتير' : 'Factures'} value={stmt.periodSummary.vouchersCount} />
        <A4MetricCell
          label={isAr ? 'إجمالي المبيعات' : 'Total Ventes'}
          value={`${stmt.periodSummary.totalAmountTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المدفوع' : 'Payé'}
          value={`${stmt.periodSummary.totalPaidTnd.toFixed(3)} ${cur}`}
        />
        <A4MetricCell
          label={isAr ? 'المتبقي (الفترة)' : 'Reste Période'}
          value={`${stmt.periodSummary.totalOutstandingTnd.toFixed(3)} ${cur}`}
          highlight
        />
        <A4MetricCell label={isAr ? 'غير خالصة' : 'Impayées'} value={stmt.periodSummary.unpaidCount} />
        <A4MetricCell label={isAr ? 'جزئية' : 'Partielles'} value={stmt.periodSummary.partialCount} />
      </div>

      {/* Overall Balance Box */}
      <div className="a4-dark-bar rounded-xl p-3 bg-zinc-800 text-white flex items-center justify-between text-xs font-black print-avoid-break">
        <span>
          {isAr
            ? 'الرصيد الإجمالي العام على الحريف (كل الفترات):'
            : 'SOLDE GLOBAL CLIENT RESTANT DÛ (Toutes périodes) :'}
        </span>
        <span className="font-mono text-sm tabular-nums">
          {stmt.overallSummary.totalOutstandingTnd.toFixed(3)} {cur}
        </span>
      </div>

      {/* Detailed Sales Table */}
      <div className="border border-zinc-300 rounded-lg overflow-hidden">
        <table className="w-full border-collapse text-[10px] bg-white text-black">
          <thead className="a4-dark-bar bg-zinc-800 text-white font-bold uppercase text-[9px] tracking-wider">
            <tr>
              <th className="border-e border-zinc-700 p-1.5 text-start">
                {isAr ? 'رقم الفاتورة' : 'N° Bon'}
              </th>
              <th className="border-e border-zinc-700 p-1.5 text-start">
                {isAr ? 'التاريخ والتوقيت' : 'Date & Heure'}
              </th>
              <th className="border-e border-zinc-700 p-1.5 text-start">
                {isAr ? 'المنتجات والكميات والأسعار' : 'Produits, Qtés & P.U'}
              </th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'الإجمالي' : 'Total'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'المدفوع' : 'Payé'}</th>
              <th className="border-e border-zinc-700 p-1.5 text-end">{isAr ? 'المتبقي' : 'Reste'}</th>
              <th className="p-1.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {stmt.vouchers.map((line, idx) => (
              <React.Fragment key={line.voucher.id}>
                <tr className={idx % 2 === 1 ? 'bg-zinc-50' : 'bg-white'}>
                  <td className="border-e border-zinc-200 p-1.5 font-mono font-bold">
                    {line.voucher.doc_number}
                  </td>
                  <td className="border-e border-zinc-200 p-1.5 font-mono tabular-nums">
                    {line.dateTimeDisplay}
                  </td>
                  <td className="border-e border-zinc-200 p-1.5">
                    {(line.voucher.items || [])
                      .map(
                        (it) =>
                          `${it.designation}: ${Number(it.quantity).toFixed(3)} × ${Number(
                            it.unit_price_tnd
                          ).toFixed(3)}`
                      )
                      .join(' | ')}
                  </td>
                  <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                    {line.totalAmountTnd.toFixed(3)}
                  </td>
                  <td className="border-e border-zinc-200 p-1.5 text-end font-mono tabular-nums">
                    {line.paidAmountTnd.toFixed(3)}
                  </td>
                  <td className="border-e border-zinc-200 p-1.5 text-end font-mono font-bold tabular-nums">
                    {line.remainingAmountTnd.toFixed(3)}
                  </td>
                  <td className="p-1.5 text-center font-bold uppercase text-[9px]">
                    {formatPaymentStatusLabel(line.paymentStatus, lang)}
                  </td>
                </tr>
                {line.payments.length > 0 && (
                  <tr>
                    <td colSpan={7} className="bg-zinc-50 px-2.5 py-1 text-[9px] text-zinc-800">
                      <strong className="text-black">{isAr ? 'الدفعات:' : 'Paiements :'}</strong>{' '}
                      {line.payments
                        .map(
                          (p) =>
                            `${formatTicketDate(p.payment_date)} · ${Number(p.amount_tnd).toFixed(
                              3
                            )} ${cur} (${formatPaymentModeFr(p.payment_mode, lang)}${
                              p.reference ? ` - ${p.reference}` : ''
                            })`
                        )
                        .join(' | ')}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ==========================================
// 13. BULLETIN DE PAIE — FORMAT A4
// ==========================================
function renderSalarySettlement(pay: SalaryPayment, lang: Language = 'fr') {
  const isAr = lang === 'ar';
  const cur = isAr ? 'د.ت' : 'TND';
  return (
    <div className="space-y-4 bg-white text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-end print-avoid-break">
        <A4PartyCard tabLabel={isAr ? 'العامل' : 'Employé'}>
          <span className="font-black text-sm">{pay.employee_name}</span>
        </A4PartyCard>

        <A4InfoBlock label={isAr ? 'الفترة وتاريخ الخلاص' : 'Période & Date de Règlement'}>
          <div className="space-y-1">
            <div>
              <span className="text-zinc-600">{isAr ? 'الشهر : ' : 'Mois : '}</span>
              <span className="font-mono font-bold tabular-nums">{pay.period_month}</span>
            </div>
            <div>
              <span className="text-zinc-600">{isAr ? 'التاريخ : ' : 'Date : '}</span>
              <span className="font-mono font-bold tabular-nums">
                {new Date(pay.payment_date || pay.created_at).toLocaleDateString('fr-TN')}
              </span>
            </div>
          </div>
        </A4InfoBlock>
      </div>

      <div className="border border-zinc-300 rounded-lg overflow-hidden print-avoid-break">
        <table className={`w-full border-collapse text-xs ${isAr ? 'text-right' : 'text-left'}`}>
          <thead className="a4-dark-bar bg-zinc-800 text-white font-bold uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-2.5 px-3 border-e border-zinc-700">{isAr ? 'البند' : 'Rubrique'}</th>
              <th className={`py-2.5 px-3 ${isAr ? 'text-left' : 'text-right'}`}>
                {isAr ? `المبلغ (${cur})` : `Montant (${cur})`}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            <tr className="bg-white">
              <td className="p-2.5 border-e border-zinc-200 font-bold">
                {isAr ? 'الأجر الشهري الأساسي' : 'Salaire Mensuel de Base'}
              </td>
              <td className={`p-2.5 font-mono font-bold tabular-nums ${isAr ? 'text-left' : 'text-right'}`}>
                {Number(pay.base_salary_tnd).toFixed(3)} {cur}
              </td>
            </tr>
            <tr className="bg-zinc-50">
              <td className="p-2.5 border-e border-zinc-200 text-zinc-700">
                {isAr
                  ? `(-) مجموع التسبقات المخصومة (${pay.period_month})`
                  : `(-) Total Avances Déduites (${pay.period_month})`}
              </td>
              <td className={`p-2.5 font-mono font-bold tabular-nums text-zinc-800 ${isAr ? 'text-left' : 'text-right'}`}>
                - {Number(pay.total_advances_tnd).toFixed(3)} {cur}
              </td>
            </tr>
            {Number(pay.previous_payments_tnd || 0) > 0 && (
              <tr className="bg-white">
                <td className="p-2.5 border-e border-zinc-200 text-zinc-700">
                  {isAr ? '(-) دفعات سابقة' : '(-) Règlements Antérieurs'}
                </td>
                <td className={`p-2.5 font-mono font-bold tabular-nums text-zinc-800 ${isAr ? 'text-left' : 'text-right'}`}>
                  - {Number(pay.previous_payments_tnd).toFixed(3)} {cur}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start print-avoid-break">
        <div className="sm:col-span-6">
          {pay.notes && (
            <div className="p-3.5 bg-zinc-100 border border-zinc-200 rounded-xl text-xs">
              <div className="flex items-center gap-1.5 font-bold text-black mb-1">
                <Info className="w-3.5 h-3.5 text-zinc-700 shrink-0" />
                <span>{isAr ? 'ملاحظات :' : 'Observations :'}</span>
              </div>
              <p className="text-zinc-700 ps-5">{pay.notes}</p>
            </div>
          )}
        </div>
        <div className="sm:col-span-6 border border-zinc-300 rounded-xl overflow-hidden bg-white">
          <div className="a4-dark-bar bg-zinc-800 text-white px-4 py-2.5 flex items-baseline justify-between gap-3">
            <span className="text-[11px] font-black uppercase tracking-wider">
              {isAr
                ? `الصافي المدفوع (${formatPaymentModeFr(pay.payment_mode, lang)})`
                : `NET PAYÉ (${formatPaymentModeFr(pay.payment_mode, lang)})`}
            </span>
            <span className="font-mono text-base font-black tabular-nums">
              {Number(pay.net_paid_tnd).toFixed(3)} {cur}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// DEDICATED TICKET THERMIQUE FOR OTHER DOC TYPES
// ==========================================
function renderStockOperationRP80(
  op: any,
  docType: 'STOCK_IN' | 'STOCK_OUT',
  settings: AppSettings,
  lang: Language = 'fr'
) {
  const unitL = lang === 'ar' ? 'ل' : 'L';
  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr={docType === 'STOCK_IN' ? "ENTRÉE HUILE EN CUVE" : "SORTIE HUILE DE CUVE"}
        titleAr={docType === 'STOCK_IN' ? 'وصل إيداع زيت' : 'وصل تسليم زيت'}
        docNumber={op.doc_number || 'BON-STOCK'}
        dateStr={formatTicketDate(op.operation_date)}
        badgeText={
          op.status === 'VALIDE'
            ? lang === 'ar'
              ? 'مصادق عليه'
              : 'VALIDÉ'
            : lang === 'ar'
              ? 'ملغى'
              : 'ANNULÉ'
        }
        lang={lang}
      />
      <ThermalRow label={lang === 'ar' ? 'الحريف :' : 'Client :'} value={op.party_name || op.party_id || '-'} bold lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'المشغّل :' : 'Opérateur :'} value={op.operator || (lang === 'ar' ? 'المعصرة' : 'Huilerie')} lang={lang} />
      <div className="border-t-[1.5px] border-dashed border-black my-1.5" />
      {op.movements && op.movements.length > 0 ? (
        op.movements.map((m: any, idx: number) => (
          <ThermalRow
            key={idx}
            label={`${lang === 'ar' ? 'خزان' : 'Cuve'} ${m.tank_code || m.tank_id} :`}
            value={`${m.quantity} ${unitL}`}
            bold
            nowrapValue
            lang={lang}
          />
        ))
      ) : (
        <ThermalRow label={lang === 'ar' ? 'الكمية :' : 'Quantité :'} value={`${op.total_quantity} ${unitL}`} bold nowrapValue lang={lang} />
      )}
      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline">
        <span className="text-[13px] font-black uppercase">
          {lang === 'ar' ? 'إجمالي الزيت :' : 'TOTAL HUILE :'}
        </span>
        <span className="font-mono text-[16px] font-black tabular-nums">
          {op.total_quantity} {unitL}
        </span>
      </div>
    </div>
  );
}

function renderStockTransferRP80(op: any, settings: AppSettings, lang: Language = 'fr') {
  const unitL = lang === 'ar' ? 'ل' : 'L';
  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="TRANSFERT INTER-CUVES"
        titleAr="تحويل بين الخزانات"
        docNumber={op.doc_number || 'BON-TRF'}
        dateStr={formatTicketDate(op.operation_date)}
        lang={lang}
      />
      <ThermalRow label={lang === 'ar' ? 'المصدر :' : 'Origine :'} value={op.source_tank_code || '-'} bold lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'الوجهة :' : 'Destination :'} value={op.target_tank_code || '-'} bold lang={lang} />
      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline">
        <span className="text-[13px] font-black uppercase">{lang === 'ar' ? 'الكمية :' : 'VOLUME :'}</span>
        <span className="font-mono text-[16px] font-black tabular-nums">
          {op.total_quantity} {unitL}
        </span>
      </div>
    </div>
  );
}

function renderClientStatementRP80(clientSummary: any, settings: AppSettings, lang: Language = 'fr') {
  const unitKg = lang === 'ar' ? 'كغ' : 'KG';
  const unitL = lang === 'ar' ? 'ل' : 'L';
  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="RELEVÉ PRODUCTEUR"
        titleAr="كشف حساب الفلاح"
        docNumber={clientSummary.party_code || 'RELEVÉ'}
        dateStr={formatTicketDate()}
        lang={lang}
      />
      <ThermalRow label={lang === 'ar' ? 'الفلاح :' : 'Producteur :'} value={clientSummary.party_name || '-'} bold lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'الزيتون المورّد :' : 'Olives apportées :'} value={`${clientSummary.total_olives_kg || 0} ${unitKg}`} nowrapValue lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'الزيت المستخرج :' : 'Huile extraite :'} value={`${clientSummary.total_oil_litres || 0} ${unitL}`} bold nowrapValue lang={lang} />
      <ThermalRow
        label={lang === 'ar' ? 'متوسط المردود :' : 'Rendement moyen :'}
        value={`${Number(clientSummary.average_yield_percent || 0).toFixed(2)} %`}
        nowrapValue
        lang={lang}
      />
    </div>
  );
}

function renderSalarySettlementRP80(pay: SalaryPayment, settings: AppSettings, lang: Language = 'fr') {
  const cur = lang === 'ar' ? 'د.ت' : 'TND';
  return (
    <div className="text-[12px] leading-[1.45] text-black space-y-1.5 py-1">
      <ThermalHeader
        settings={settings}
        titleFr="RÈGLEMENT SALAIRE"
        titleAr="وصل خلاص الأجرة"
        docNumber={pay.doc_number}
        dateStr={formatTicketDate(pay.payment_date || pay.created_at)}
        lang={lang}
      />
      <ThermalRow label={lang === 'ar' ? 'العامل :' : 'Employé :'} value={pay.employee_name} bold lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'الشهر :' : 'Période :'} value={pay.period_month} nowrapValue lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'الأجر الأساسي :' : 'Salaire base :'} value={`${Number(pay.base_salary_tnd).toFixed(3)} ${cur}`} nowrapValue lang={lang} />
      <ThermalRow label={lang === 'ar' ? 'التسبقات المخصومة :' : 'Avances déduites :'} value={`-${Number(pay.total_advances_tnd).toFixed(3)} ${cur}`} nowrapValue lang={lang} />
      <div className="border-y-2 border-black py-1.5 my-2 flex justify-between items-baseline">
        <span className="text-[13px] font-black uppercase">
          {lang === 'ar' ? 'الصافي المدفوع :' : 'NET PAYÉ :'}
        </span>
        <span className="font-mono text-[16px] font-black tabular-nums">
          {Number(pay.net_paid_tnd).toFixed(3)} {cur}
        </span>
      </div>
      <ThermalRow label={lang === 'ar' ? 'الطريقة :' : 'Mode :'} value={formatPaymentModeFr(pay.payment_mode, lang)} lang={lang} />
    </div>
  );
}
