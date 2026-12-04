import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  Download,
  FileCheck,
  Share2,
  Mail,
  MessageCircle,
  Copy,
  Check,
  Smartphone,
} from 'lucide-react';
import { Movement, Client, Cuve, AppSettings } from '../types';
import { Language } from '../lib/i18n';
import { sanitizeSafeUrl } from '../lib/sanitize';
import {
  buildReceiptShareSummary,
  downloadReceiptPDF,
  shareViaWhatsApp,
  shareViaMessenger,
  shareViaEmail,
  shareNatively,
} from '../services/receiptShare';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  movement: Movement | null;
  clients: Client[];
  cuves: Cuve[];
  settings: AppSettings;
  isDuplicate?: boolean;
  lang?: Language;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  movement,
  clients,
  cuves,
  settings,
  isDuplicate = false,
  lang = 'fr',
}) => {
  const isAr = lang === 'ar';
  const locale = isAr ? 'ar-TN' : 'fr-FR';
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen || !movement) return null;

  const client = clients.find((c) => c.id === movement.clientId);
  const cuve = cuves.find((c) => c.id === movement.cuveId);
  const safeLogoUrl = sanitizeSafeUrl(settings.logoUrl);

  const typeConfig: Record<string, { label: string; category: string; badge: string }> = {
    ENTREE: {
      category: isAr ? 'حركة المخزون' : 'Mouvement de Stock',
      label: isAr ? 'وصل استلام وإيداع زيت زيتون' : "BON DE RÉCEPTION D'HUILE D'OLIVE",
      badge: isAr ? 'دخول (+)' : 'ENTRÉE',
    },
    SORTIE: {
      category: isAr ? 'حركة المخزون' : 'Mouvement de Stock',
      label: isAr ? 'وصل تسليم / إخراج زيت زيتون' : "BON DE LIVRAISON / SORTIE D'HUILE",
      badge: isAr ? 'خروج (-)' : 'SORTIE',
    },
    TRANSFERT_SORTIE: {
      category: isAr ? 'تحويل داخلي' : 'Transfert Interne',
      label: isAr ? 'وصل تحويل زيت (إخراج من الصهريج)' : 'BON DE TRANSFERT (SORTIE DE PILE)',
      badge: isAr ? 'تحويل (-)' : 'TRANSFERT',
    },
    TRANSFERT_ENTREE: {
      category: isAr ? 'تحويل داخلي' : 'Transfert Interne',
      label: isAr ? 'وصل تحويل زيت (إدخال إلى الصهريج)' : 'BON DE TRANSFERT (ENTRÉE EN PILE)',
      badge: isAr ? 'تحويل (+)' : 'TRANSFERT',
    },
    ANNULATION: {
      category: isAr ? 'إشعار محاسبي' : 'Régularisation',
      label: isAr ? 'إشعار إلغاء / قيد عكسي' : "AVIS D'ANNULATION / CONTRE-PASSATION",
      badge: isAr ? 'ملغى' : 'ANNULÉ',
    },
  };

  const currentType = typeConfig[movement.typeMouvement] || {
    category: isAr ? 'حركة المخزون' : 'Mouvement de Stock',
    label: isAr ? 'وصل حركة زيت' : "BON DE MOUVEMENT D'HUILE",
    badge: isAr ? 'حركة' : 'MOUVEMENT',
  };

  const handlePrint = () => {
    window.print();
  };

  const summaryText = buildReceiptShareSummary(movement, client, cuve, settings);
  const pdfFilename = `${movement.numeroBon}_${
    client?.nomComplet ? client.nomComplet.replace(/[^a-zA-Z0-9]/g, '_') : 'Bon'
  }`;

  // 1. Partage natif smartphone
  const handleNativeShare = async () => {
    setIsGeneratingPdf(true);
    try {
      const blob = await downloadReceiptPDF('printable-voucher', pdfFilename);
      await shareNatively(
        summaryText,
        `${movement.numeroBon} - Huilerie Jemai`,
        blob,
        `${pdfFilename}.pdf`
      );
    } finally {
      setIsGeneratingPdf(false);
      setShowShareMenu(false);
    }
  };

  // 2. Téléchargement PDF
  const handleDownloadPDF = async () => {
    setIsGeneratingPdf(true);
    try {
      await downloadReceiptPDF('printable-voucher', pdfFilename);
    } finally {
      setIsGeneratingPdf(false);
      setShowShareMenu(false);
    }
  };

  // 3. Partage WhatsApp
  const handleWhatsApp = () => {
    shareViaWhatsApp(summaryText, client?.telephone);
    setShowShareMenu(false);
  };

  // 4. Partage Messenger
  const handleMessenger = () => {
    shareViaMessenger(summaryText);
    setShowShareMenu(false);
  };

  // 5. Partage Email
  const handleEmail = () => {
    shareViaEmail(movement, summaryText);
    setShowShareMenu(false);
  };

  // 6. Copier le résumé
  const handleCopy = () => {
    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formattedDate = new Date(movement.dateMouvement).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const formattedTime = new Date(movement.dateMouvement).toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const hasNativeShare = typeof navigator !== 'undefined' && Boolean(navigator.share);

  const modalNode = (
    <div
      id="receipt-portal-root"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <style>{`
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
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
          #receipt-portal-root,
          #receipt-modal-card {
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
          #printable-voucher {
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: none !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #000000 !important;
          }
          #printable-voucher img {
            filter: grayscale(100%) contrast(120%);
          }
          @page {
            size: A4 portrait;
            margin: 12mm 13mm;
          }
        }
      `}</style>

      <div
        id="receipt-modal-card"
        className="erp-glass-surface rounded-3xl max-w-3xl w-full shadow-2xl flex flex-col my-auto max-h-[95vh] overflow-hidden"
      >
        {/* Barre d'outils (Non imprimée) */}
        <div className="no-print bg-[#1c1730]/95 text-white px-4 sm:px-5 py-3 flex items-center justify-between border-b border-violet-300/12 relative">
          <div className="flex items-center gap-2">
            <FileCheck className="w-4 h-4 text-violet-300" />
            <span className="text-xs font-bold tracking-wide">
              {isAr ? 'معاينة الوصل الرسمي' : 'Aperçu du Bon Officiel'} &bull;{' '}
              <span className="font-mono text-violet-200" dir="ltr">
                {movement.numeroBon}
              </span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Bouton WhatsApp direct sur mobile */}
            <button
              type="button"
              onClick={handleWhatsApp}
              className="sm:hidden inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-full text-xs font-bold shadow transition cursor-pointer active:scale-95"
              title={isAr ? 'إرسال عبر واتساب' : 'Envoyer sur WhatsApp'}
            >
              <span>{isAr ? 'واتساب' : 'WhatsApp'}</span>
            </button>

            {/* Bouton Partager */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowShareMenu(!showShareMenu)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.08] hover:bg-white/[0.15] border border-violet-300/20 text-violet-100 rounded-full text-xs font-bold shadow transition cursor-pointer active:scale-95"
                title={
                  isAr
                    ? 'مشاركة هذا الوصل عبر واتساب أو البريد أو PDF'
                    : 'Partager ce bon via WhatsApp, Messenger, Email ou Menu Natif'
                }
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isAr ? 'مشاركة' : 'Partager'}</span>
              </button>

              {showShareMenu && (
                <div
                  className={`absolute ${
                    isAr ? 'left-0' : 'right-0'
                  } top-full mt-2 w-64 bg-[#1c1730]/98 backdrop-blur-xl rounded-2xl shadow-2xl border border-violet-300/20 py-1.5 z-50 text-xs text-violet-100`}
                >
                  <div className="px-3 py-1.5 border-b border-violet-300/12 text-[10px] font-bold uppercase tracking-wider text-violet-300/70">
                    {isAr ? 'مشاركة الوصل الرسمي' : 'Partager le bon officiel'}
                  </div>

                  {hasNativeShare && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      disabled={isGeneratingPdf}
                      className={`w-full ${
                        isAr ? 'text-right' : 'text-left'
                      } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                    >
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="font-bold text-white">
                          {isAr ? 'قائمة المشاركة بالهاتف' : 'Menu Natif Smartphone'}
                        </div>
                        <div className="text-[10px] text-violet-300/65">
                          {isAr
                            ? 'واتساب، الرسائل، مشاركة سريعة...'
                            : 'WhatsApp, AirDrop, Messages...'}
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleWhatsApp}
                    className={`w-full ${
                      isAr ? 'text-right' : 'text-left'
                    } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                  >
                    <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold">W</span>
                    </div>
                    <div>
                      <div className="font-bold text-white">{isAr ? 'واتساب' : 'WhatsApp'}</div>
                      <div className="text-[10px] text-violet-300/65">
                        {client?.telephone
                          ? isAr
                            ? `إلى ${client.telephone}`
                            : `Vers ${client.telephone}`
                          : isAr
                          ? 'فتح واتساب'
                          : 'Ouvrir WhatsApp'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleMessenger}
                    className={`w-full ${
                      isAr ? 'text-right' : 'text-left'
                    } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                  >
                    <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                      <MessageCircle className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-bold text-white">Facebook Messenger</div>
                      <div className="text-[10px] text-violet-300/65">
                        {isAr ? 'إرسال إلى الحريف' : 'Envoyer au client'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleEmail}
                    className={`w-full ${
                      isAr ? 'text-right' : 'text-left'
                    } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                  >
                    <Mail className="w-4 h-4 text-amber-300" />
                    <div>
                      <div className="font-bold text-white">
                        {isAr ? 'البريد الإلكتروني' : 'Email'}
                      </div>
                      <div className="text-[10px] text-violet-300/65">
                        {isAr ? 'فتح تطبيق البريد' : 'Ouvrir client de messagerie'}
                      </div>
                    </div>
                  </button>

                  <div className="border-t border-violet-300/12 my-1"></div>

                  <button
                    type="button"
                    onClick={handleDownloadPDF}
                    disabled={isGeneratingPdf}
                    className={`w-full ${
                      isAr ? 'text-right' : 'text-left'
                    } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                  >
                    <Download
                      className={`w-4 h-4 text-emerald-400 ${
                        isGeneratingPdf ? 'animate-bounce' : ''
                      }`}
                    />
                    <div>
                      <div className="font-bold text-white">
                        {isGeneratingPdf
                          ? isAr
                            ? 'جاري إنشاء PDF...'
                            : 'Génération PDF...'
                          : isAr
                          ? 'تحميل بصيغة PDF A4'
                          : 'Télécharger en PDF A4'}
                      </div>
                      <div className="text-[10px] text-violet-300/65">
                        {isAr ? 'نسخة معتمدة للطباعة' : 'Format certifié pour impression'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`w-full ${
                      isAr ? 'text-right' : 'text-left'
                    } px-3.5 py-2 hover:bg-violet-400/[0.10] flex items-center gap-2.5 transition cursor-pointer`}
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4 text-violet-300" />
                    )}
                    <div>
                      <div className="font-bold text-white">
                        {copied
                          ? isAr
                            ? 'تم نسخ النص!'
                            : 'Texte Copié !'
                          : isAr
                          ? 'نسخ نص الوصل'
                          : 'Copier le Texte du Bon'}
                      </div>
                      <div className="text-[10px] text-violet-300/65">
                        {isAr ? 'التفاصيل والملخص الكامل' : 'Détails et récapitulatif complet'}
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 erp-pill-cta text-white rounded-full text-xs font-bold shadow transition cursor-pointer active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAr ? 'طباعة (A4)' : 'Imprimer (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={`text-violet-300 hover:text-white hover:bg-white/[0.08] p-1.5 rounded-full cursor-pointer transition ${
                isAr ? 'mr-1' : 'ml-1'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corps Imprimable — Pure HEX/RGB Monochrome Design (html2pdf & B&W Printer safe) */}
        <div
          id="printable-voucher"
          style={{
            backgroundColor: '#ffffff',
            color: '#000000',
            padding: '28px 32px',
            fontFamily: "'Plus Jakarta Sans', Arial, sans-serif",
            fontSize: '12px',
            lineHeight: '1.45',
            position: 'relative',
            overflowY: 'auto',
          }}
        >
          {/* Filigrane Duplicata ou Annulé en Noir & Blanc */}
          {(isDuplicate || movement.estAnnule) && (
            <div
              style={{
                display: 'inline-block',
                marginBottom: '12px',
                border: '1.5px dashed #000000',
                backgroundColor: '#f4f4f5',
                color: '#000000',
                padding: '4px 10px',
                fontWeight: 800,
                fontSize: '10px',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              {movement.estAnnule
                ? isAr
                  ? 'ملغى / قيد عكسي'
                  : 'ANNULÉ / CONTRE-PASSÉ'
                : isAr
                ? 'نسخة مطابقة لإعادة الطباعة'
                : 'DUPLICATA DE RÉIMPRESSION'}
            </div>
          )}

          {/* En-tête unifié avec Logo et Identité Entreprise */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '16px',
              paddingBottom: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  backgroundColor: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {safeLogoUrl ? (
                  <img
                    src={safeLogoUrl}
                    alt={settings.nomEntreprise}
                    referrerPolicy="no-referrer"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain',
                      filter: 'grayscale(100%) contrast(125%)',
                    }}
                  />
                ) : (
                  <svg viewBox="0 0 80 56" style={{ width: '54px', height: '40px' }} fill="none">
                    <path d="M8 38 C24 30, 46 21, 70 14" stroke="#18181b" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M22 31 C18 22, 24 14, 33 17 C31 24, 27 29, 22 31 Z" fill="#18181b" />
                    <path d="M39 24 C36 14, 44 7, 53 11 C50 18, 45 22, 39 24 Z" fill="#18181b" />
                    <path d="M52 20 C56 26, 65 27, 72 21 C65 17, 58 17, 52 20 Z" fill="#18181b" />
                    <ellipse cx="32" cy="36" rx="5.5" ry="7.8" transform="rotate(-18 32 36)" fill="#18181b" />
                    <ellipse cx="47" cy="30" rx="5" ry="7.2" transform="rotate(14 47 30)" fill="#18181b" />
                  </svg>
                )}
              </div>
              <div>
                <div
                  style={{
                    fontSize: '18px',
                    fontWeight: 900,
                    letterSpacing: '-0.02em',
                    color: '#000000',
                    textTransform: 'uppercase',
                  }}
                >
                  {settings.nomEntreprise}
                </div>
                {settings.sousTitreArabe && (
                  <div
                    style={{
                      fontSize: '11.5px',
                      fontWeight: 700,
                      color: '#52525b',
                      marginTop: '2px',
                    }}
                    dir="rtl"
                  >
                    {settings.sousTitreArabe}
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                borderLeft: isAr ? 'none' : '1px solid #d4d4d8',
                borderRight: isAr ? '1px solid #d4d4d8' : 'none',
                paddingLeft: isAr ? '0' : '16px',
                paddingRight: isAr ? '16px' : '0',
                fontSize: '9.5px',
                color: '#3f3f46',
                lineHeight: '1.55',
              }}
            >
              {settings.adresse && <div>{settings.adresse}</div>}
              {settings.contactTelephone && (
                <div style={{ fontFamily: 'monospace' }} dir="ltr">
                  {settings.contactTelephone}
                </div>
              )}
              {settings.email && (
                <div style={{ fontFamily: 'monospace' }} dir="ltr">
                  {settings.email}
                </div>
              )}
              {settings.website && (
                <div style={{ fontFamily: 'monospace' }} dir="ltr">
                  {settings.website}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '16px',
              borderBottom: '1.5px solid #18181b',
              paddingBottom: '12px',
              marginBottom: '16px',
            }}
          >
            <div>
              <div
                style={{
                  fontSize: '9px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  color: '#71717a',
                }}
              >
                {currentType.category}
              </div>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: 900,
                  color: '#000000',
                  textTransform: 'uppercase',
                  marginTop: '2px',
                  lineHeight: '1.1',
                }}
              >
                {currentType.label}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                <span
                  dir="ltr"
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontWeight: 800,
                    fontSize: '11.5px',
                    color: '#27272a',
                  }}
                >
                  N° {movement.numeroBon}
                </span>
                <span
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 900,
                    border: '1px solid #27272a',
                    borderRadius: '4px',
                    backgroundColor: '#ffffff',
                    padding: '1px 7px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#000000',
                  }}
                >
                  {currentType.badge}
                </span>
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#f4f4f5',
                border: '1px solid #e4e4e7',
                borderRadius: '10px',
                padding: '9px 14px',
                fontSize: '10.5px',
                color: '#27272a',
                flexShrink: 0,
              }}
            >
              {isAr ? (
                <>
                  التاريخ: <strong style={{ color: '#000000' }}>{formattedDate}</strong> ·{' '}
                  <strong style={{ color: '#000000' }}>{formattedTime}</strong>
                </>
              ) : (
                <>
                  Date d&apos;émission : <strong style={{ color: '#000000' }}>{formattedDate}</strong> à{' '}
                  <strong style={{ color: '#000000' }}>{formattedTime}</strong>
                </>
              )}
            </div>
          </div>

          {/* Grille Informations Client et Cuve */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              marginBottom: '18px',
            }}
          >
            <div
              style={{
                backgroundColor: '#fafafa',
                padding: '12px',
                border: '1px solid #d4d4d8',
              }}
            >
              <div
                style={{
                  fontSize: '9.5px',
                  textTransform: 'uppercase',
                  fontWeight: 800,
                  color: '#71717a',
                  letterSpacing: '0.08em',
                  borderBottom: '1px solid #e4e4e7',
                  paddingBottom: '4px',
                  marginBottom: '8px',
                }}
              >
                {isAr ? 'هوية الحريف / المودع' : 'Identité du Client / Déposant'}
              </div>
              <div style={{ fontSize: '11.5px', lineHeight: '1.6' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#52525b' }}>
                    {isAr ? 'رمز الحريف:' : 'Code Client :'}
                  </span>
                  <span dir="ltr" style={{ fontFamily: 'monospace', fontWeight: 700, color: '#000000' }}>
                    {client?.codeClient || 'CLI-000'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#52525b' }}>
                    {isAr ? 'الاسم / الصفة:' : 'Nom / Raison :'}
                  </span>
                  <span style={{ fontWeight: 800, color: '#000000' }}>
                    {client?.nomComplet || (isAr ? 'حريف غير معروف' : 'Client Inconnu')}
                  </span>
                </div>
                {client?.telephone && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#52525b' }}>{isAr ? 'الهاتف:' : 'Téléphone :'}</span>
                    <span dir="ltr" style={{ fontFamily: 'monospace', fontWeight: 600, color: '#000000' }}>
                      {client.telephone}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#fafafa',
                padding: '12px',
                border: '1px solid #d4d4d8',
              }}
            >
              <div
                style={{
                  fontSize: '9.5px',
                  textTransform: 'uppercase',
                  fontWeight: 800,
                  color: '#71717a',
                  letterSpacing: '0.08em',
                  borderBottom: '1px solid #e4e4e7',
                  paddingBottom: '4px',
                  marginBottom: '8px',
                }}
              >
                {isAr ? 'موقع التخزين' : 'Emplacement de Stockage'}
              </div>
              <div style={{ fontSize: '11.5px', lineHeight: '1.6' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#52525b' }}>
                    {isAr ? 'رقم الصهريج:' : 'N° Pile / Cuve :'}
                  </span>
                  <span dir="ltr" style={{ fontFamily: 'monospace', fontWeight: 700, color: '#000000' }}>
                    {cuve?.numero || 'P-00'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#52525b' }}>{isAr ? 'التسمية:' : 'Désignation :'}</span>
                  <span style={{ fontWeight: 800, color: '#000000' }}>
                    {cuve?.nom || (isAr ? 'صهريج ستانلس' : 'Cuve Inox')}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#52525b' }}>{isAr ? 'المشغّل:' : 'Opérateur :'}</span>
                  <span style={{ fontWeight: 600, color: '#000000' }}>{movement.utilisateur}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Tableau Quantité Officielle */}
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              border: '1px solid #d4d4d8',
              fontSize: '11.5px',
              marginBottom: '16px',
              textAlign: isAr ? 'right' : 'left',
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#27272a', color: '#ffffff' }}>
                <th style={{ padding: '9px 12px', border: '1px solid #3f3f46', fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>
                  {isAr ? 'البيان' : 'Désignation'}
                </th>
                <th style={{ padding: '9px 12px', border: '1px solid #3f3f46', fontWeight: 700, fontSize: '10px', textTransform: 'uppercase' }}>
                  {isAr ? 'الصهريج المخصّص' : 'Pile Assignée'}
                </th>
                <th
                  style={{
                    padding: '9px 12px',
                    border: '1px solid #3f3f46',
                    fontWeight: 700,
                    fontSize: '10px',
                    textTransform: 'uppercase',
                    textAlign: isAr ? 'left' : 'right',
                  }}
                >
                  {isAr ? 'الكمية الرسمية' : 'Quantité Officielle'}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '12px', border: '1px solid #d4d4d8' }}>
                  <strong style={{ color: '#000000', fontSize: '12px' }}>
                    {isAr ? 'زيت زيتون بكر ممتاز' : "Huile d'olive extra-vierge"}
                  </strong>
                  <div style={{ fontSize: '10.5px', color: '#52525b', marginTop: '3px' }}>
                    {movement.observations ||
                      movement.motif ||
                      (isAr
                        ? 'مطابق لمعايير الوزن والتخزين'
                        : 'Conforme aux normes de pesée et de cuverie')}
                  </div>
                </td>
                <td style={{ padding: '12px', border: '1px solid #d4d4d8', fontWeight: 600, color: '#000000' }}>
                  {cuve?.numero} &bull; {cuve?.nom}
                </td>
                <td
                  style={{
                    padding: '12px',
                    border: '1px solid #d4d4d8',
                    textAlign: isAr ? 'left' : 'right',
                    fontFamily: 'monospace',
                  }}
                >
                  <span style={{ fontSize: '18px', fontWeight: 900, color: '#000000' }}>
                    {movement.quantite.toLocaleString(locale, {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#000000',
                      marginLeft: isAr ? '0' : '5px',
                      marginRight: isAr ? '5px' : '0',
                    }}
                  >
                    {isAr ? 'لتر (L)' : 'Litres (L)'}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>

          {/* Motif d'annulation si annulé */}
          {movement.estAnnule && (
            <div
              style={{
                padding: '10px 12px',
                backgroundColor: '#f4f4f5',
                border: '1.5px solid #000000',
                fontSize: '11px',
                color: '#000000',
                marginBottom: '16px',
              }}
            >
              <strong>{isAr ? 'سبب الإلغاء:' : "Motif d'annulation :"}</strong>{' '}
              {movement.motifAnnulation}
              <br />
              <span style={{ fontSize: '10px', color: '#52525b' }}>
                {isAr
                  ? `تم الإلغاء بتاريخ ${new Date(movement.dateAnnulation || '').toLocaleString(
                      locale
                    )} بواسطة ${movement.utilisateurAnnulation}`
                  : `Annulé le ${new Date(movement.dateAnnulation || '').toLocaleString(
                      locale
                    )} par ${movement.utilisateurAnnulation}`}
              </span>
            </div>
          )}

          {/* Signatures */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '20px',
              paddingTop: '14px',
              marginTop: '18px',
              borderTop: '1px solid #d4d4d8',
              fontSize: '11px',
            }}
          >
            <div
              style={{
                border: '1px solid #d4d4d8',
                backgroundColor: '#fafafa',
                padding: '12px',
                height: '88px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'center',
              }}
            >
              <span style={{ fontWeight: 700, color: '#000000' }}>
                {isAr ? 'إمضاء وتوقيع المودع' : 'Visa & Signature du Déposant'}
              </span>
              <div>
                <div
                  style={{
                    width: '130px',
                    borderBottom: '1px dashed #a1a1aa',
                    margin: '0 auto 4px auto',
                  }}
                />
                <span style={{ fontSize: '9.5px', color: '#71717a' }}>
                  {isAr ? '(عبارة "قُرئ وصودق عليه")' : '(Mention "Lu et approuvé")'}
                </span>
              </div>
            </div>

            <div
              style={{
                border: '1px solid #d4d4d8',
                backgroundColor: '#fafafa',
                padding: '12px',
                height: '88px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                textAlign: 'center',
              }}
            >
              <span style={{ fontWeight: 700, color: '#000000' }}>
                {isAr ? `عن ${settings.nomEntreprise}` : `Cachet & Signature ${settings.nomEntreprise}`}
              </span>
              <div>
                <div
                  style={{
                    width: '130px',
                    borderBottom: '1px dashed #a1a1aa',
                    margin: '0 auto 4px auto',
                  }}
                />
                <span style={{ fontSize: '9.5px', color: '#71717a' }}>
                  {isAr ? 'ختم وتوقيع المشغّل' : "Cachet & Signature de l'Opérateur"}
                </span>
              </div>
            </div>
          </div>

          {/* Bas de page officiel */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '9.5px',
              color: '#52525b',
              marginTop: '14px',
              padding: '8px 12px',
              backgroundColor: '#f4f4f5',
              borderTop: '2px solid #27272a',
              borderRadius: '0 0 8px 8px',
              fontFamily: 'monospace',
            }}
          >
            <span style={{ fontWeight: 700, color: '#18181b' }}>
              {isAr
                ? `وثيقة رسمية — ${settings.nomEntreprise}`
                : `Document officiel · ${settings.nomEntreprise}`}
            </span>
            <span>
              {[settings.adresse, settings.contactTelephone, settings.email, settings.website]
                .filter(Boolean)
                .join(' · ')}
            </span>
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
