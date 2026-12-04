/**
 * Bilingual French / Arabic Translation Dictionary for Huilerie Jemai ERP
 */

export type Language = 'fr' | 'ar';

export const translations = {
  fr: {
    // Brand
    brandName: 'HUILERIE JEMAI',
    brandSubtitle: 'معصرة جماعي لإنتاج وتخزين زيت الزيتون',
    companyTagline: 'Gestion de Stock & Système ERP Oléicole Intégré',
    
    // Nav
    navCuves: 'Gestion Cuves & Stock',
    navReceptions: 'Réception Olives',
    navProduction: 'Trituration & File',
    navCustomerHistory: 'Historique Clients',
    navGrignons: 'Vente Grignons',
    navPurchases: 'Achats & Fournisseurs',
    navFinances: 'Caisse & Finances ERP',
    navOperations: 'Mouvements & Bons',
    navClients: 'Répertoire Clients',
    navSettings: 'Paramètres & Sauvegarde',
    
    // Roles
    roleAdmin: 'Administrateur (Gérant)',
    roleOperator: 'Opérateur Machine',
    currentUser: 'Utilisateur connecté',
    switchRole: 'Changer de rôle',

    // Cuves Module
    cuvesTitle: 'État du Parc de Stockage (Cuves & Bassins)',
    cuvesSubtitle: 'Contrôle strict des capacités, taux de remplissage et répartition par producteur',
    totalCapacity: 'Capacité Totale',
    totalStockInTanks: 'Huile Stockée en Cuves',
    availableCapacity: 'Capacité Disponible',
    fillingRate: 'Taux Moyen de Remplissage',
    alertThreshold: 'Seuil d’alerte',
    activeTanks: 'Cuves Actives',
    newOperation: 'Nouveau Mouvement',
    stockIn: 'Réception / Entrée Stock',
    stockOut: 'Sortie / Retrait Stock',
    transfer: 'Transfert Inter-Cuves',
    tankDetails: 'Détail de la Cuve',
    emptyTank: 'Cuve Vide',
    fullTank: 'Cuve Pleine',
    clientAllocations: 'Répartition Clients dans cette Cuve',
    capacityReached: 'Capacité dépassée !',

    // Olive Reception
    receptionTitle: 'Réception & Pesée des Olives',
    receptionSubtitle: 'Enregistrement des arrivages, pesée brute/tare/net et émission des tickets',
    newOliveReception: 'Nouvelle Réception Olives',
    oliveVariety: 'Variété d’olives',
    boxesCount: 'Nombre de caisses / sacs',
    grossWeight: 'Poids Brut (KG)',
    tareWeight: 'Tare (KG)',
    netWeight: 'Poids Net (KG)',
    quality: 'Qualité / État sanitaire',
    qualitySuperieure: 'Supérieure / Saine',
    qualityStandard: 'Standard',
    qualityLeaves: 'Avec Feuilles / Rameaux',
    qualityPiquee: 'Piquée / Tombée',
    sendToQueue: 'Mettre en File de Trituration',
    receptionTicket: 'Ticket Réception Olives',
    
    // Production / Milling
    productionTitle: 'File de Trituration & Presse',
    productionSubtitle: 'Gestion des lots en attente, saisie opérateur en KG/L et calcul automatique du rendement',
    queueWaiting: 'En Attente de Broyage',
    queueInProgress: 'En Cours de Trituration',
    queueCompleted: 'Trituration Terminée & Confirmée',
    pressLine: 'Ligne de Presse / Broyeur',
    operatorInput: 'Saisie Opérateur d’Huile Produite',
    oilProducedKg: 'Huile Produite en KG',
    oilProducedL: 'Huile Produite en Litres',
    oilDensity: 'Densité appliquée (KG/L)',
    yieldPercent: 'Rendement Huile (%)',
    yieldL100Kg: 'Rendement (L / 100 KG)',
    grignonsEst: 'Frituration / Grignons Estimés (KG)',
    millingFees: 'Frais de Trituration',
    millingRateKg: 'Tarif Trituration (TND / KG)',
    millingMode: 'Mode de Paiement Frais',
    modeCash: 'Espèces (نقدا)',
    modeNature: 'En Nature / Huile (فائدة)',
    modeCheque: 'Chèque (شيك)',
    modeCredit: 'À terme / Crédit (مؤجل)',
    confirmProduction: 'Confirmer la Production',
    lockWarning: 'Une fois confirmée, la fiche est définitivement verrouillée pour les opérateurs ordinaires.',
    oilDestination: 'Destination de l’huile produite',
    destTakenHome: 'Enlèvement immédiat par le client (Sortie directe)',
    destStoreInTank: 'Déposer en Cuve de Stockage (Créer Bon d’Entrée Stock)',
    destUndefined: 'À définir avec le producteur',

    // Customer History
    customerHistoryTitle: 'Historique de Production par Client',
    customerHistorySubtitle: 'Suivi permanent des récoltes triturées, rendements obtenus et solde des frais',
    filterByClient: 'Filtrer par Client / Producteur',
    totalOlivesCrushed: 'Total Olives Triturées',
    totalOilProduced: 'Total Huile Produite',
    averageYield: 'Rendement Moyen',
    feesPaid: 'Frais Réglés',
    feesDue: 'Reste à Régler',
    oilTakenDirectly: 'Huile Emportée Directement',
    oilInStorage: 'Huile en Cuves de Stockage',
    transferToTankAction: 'Transférer en Cuve de Stockage',
    
    // Grignons Sales
    grignonsTitle: 'Vente des Grignons (Faytous / الفيتورة)',
    grignonsSubtitle: 'Bons de vente indépendants sans gestion de stock (chargement direct par camion)',
    newGrignonSale: 'Nouveau Bon de Vente Grignons',
    buyerName: 'Acheteur / Usine d’extraction',
    truckPlate: 'Matricule du Camion (optionnel)',
    driverName: 'Nom du Chauffeur',
    netWeightTonnes: 'Poids Net (KG)',
    pricePerTonne: 'Prix par kg (TND / KG)',
    totalSaleTnd: 'Montant Total (TND)',
    paymentStatus: 'Statut Paiement',
    statusPaid: 'Payé',
    statusUnpaid: 'Non Payé / Crédit',
    
    // Common / UI
    search: 'Rechercher...',
    client: 'Client / Producteur',
    date: 'Date & Heure',
    operator: 'Opérateur',
    status: 'Statut',
    actions: 'Actions',
    save: 'Enregistrer',
    cancel: 'Annuler',
    print: 'Imprimer le Bon',
    exportExcel: 'Exporter Excel',
    downloadZip: 'Télécharger Projet (ZIP Complet)',
    confirm: 'Confirmer',
    delete: 'Supprimer',
    edit: 'Modifier',
    notes: 'Observations / Remarques',
    phone: 'Téléphone',
    code: 'Code',
    valide: 'Validé',
    annule: 'Annulé',
    syncStatus: 'Synchronisation Serveur',
    syncOnline: 'Connecté au Serveur',
    syncOffline: 'Mode Hors-Ligne (Stockage Local)',
    unitL: 'Litres (L)',
    unitKg: 'Kilogrammes (KG)',
    currency: 'TND',
    close: 'Fermer',
    back: 'Retour',
    all: 'Tous',
  },
  ar: {
    // Brand
    brandName: 'معصرة جماعي',
    brandSubtitle: 'معصرة جماعي لإنتاج وتخزين زيت الزيتون',
    companyTagline: 'نظام إدارة المخزون والمخطط الشامل لمعاصر الزيتون',
    
    // Nav
    navCuves: 'إدارة الخزانات والمخزون',
    navReceptions: 'استلام الزيتون',
    navProduction: 'العصر وخط الإنتاج',
    navCustomerHistory: 'سجل الحرفاء والإنتاج',
    navGrignons: 'بيع الفيتورة (القرين)',
    navPurchases: 'المشتريات والمزودين',
    navFinances: 'الصندوق والمالية',
    navOperations: 'الحركات والوصولات',
    navClients: 'دليل الحرفاء والفلاحين',
    navSettings: 'الإعدادات والنسخ الاحتياطي',
    
    // Roles
    roleAdmin: 'مدير المعصرة (مشرف)',
    roleOperator: 'عامل الماكينة والوزن',
    currentUser: 'المستخدم الحالي',
    switchRole: 'تغيير الدور',

    // Cuves Module
    cuvesTitle: 'وضعية خزانات الزيت (البيال والمصارف)',
    cuvesSubtitle: 'مراقبة دقيقة للطاقة الاستيعابية، نسبة الامتلاء وتوزيع الزيت حسب كل حريف',
    totalCapacity: 'طاقة الاستيعاب الإجمالية',
    totalStockInTanks: 'الزيت المخزن بالخزانات',
    availableCapacity: 'الطاقة الشاغرة',
    fillingRate: 'معدل الامتلاء العام',
    alertThreshold: 'حد التنبيه',
    activeTanks: 'الخزانات قيد الاستخدام',
    newOperation: 'حركة جديدة',
    stockIn: 'وصل دخول / إيداع زيت',
    stockOut: 'وصل خروج / تسليم زيت',
    transfer: 'تحويل بين الخزانات',
    tankDetails: 'تفاصيل الخزان',
    emptyTank: 'خزان فارغ',
    fullTank: 'خزان ممتلئ',
    clientAllocations: 'تفصيل الحرفاء في هذا الخزان',
    capacityReached: 'تم تجاوز طاقة استيعاب الخزان !',

    // Olive Reception
    receptionTitle: 'استلام ووزن الزيتون',
    receptionSubtitle: 'تسجيل وصولات الزيتون، الوزن الإجمالي/الفارغ/الصافي وطباعة الوصولات',
    newOliveReception: 'تسجيل استلام زيتون جديد',
    oliveVariety: 'صنف الزيتون',
    boxesCount: 'عدد الصناديق / الأكياس',
    grossWeight: 'الوزن الجملي (كغ)',
    tareWeight: 'وزن الفارغ (كغ)',
    netWeight: 'الوزن الصافي (كغ)',
    quality: 'الحالة والجودة',
    qualitySuperieure: 'ممتازة / سليمة',
    qualityStandard: 'عادية',
    qualityLeaves: 'تحتوي على أوراق وأغصان',
    qualityPiquee: 'ساقطة / مصابة',
    sendToQueue: 'إحالة إلى طابور العصر',
    receptionTicket: 'تذكرة استلام الزيتون',
    
    // Production / Milling
    productionTitle: 'طابور العصر والماكينات',
    productionSubtitle: 'متابعة الدفعات قيد الانتظار، إدخال كمية الزيت بالكغ أو اللتر واحتساب المردود تلقائياً',
    queueWaiting: 'في انتظار العصر',
    queueInProgress: 'قيد العصر الآن',
    queueCompleted: 'تم العصر وتأكيد الدفعة',
    pressLine: 'خط العصر / الماكينة',
    operatorInput: 'إدخال المشغّل لكمية الزيت',
    oilProducedKg: 'الزيت المنتج بالكيلوغرام',
    oilProducedL: 'الزيت المنتج باللتر',
    oilDensity: 'الكثافة المعتمدة (كغ/ل)',
    yieldPercent: 'مردود الزيت (%)',
    yieldL100Kg: 'المردود (لتر لكل 100 كغ)',
    grignonsEst: 'الفيتورة الناتجة التقديرية (كغ)',
    millingFees: 'معلوم العصر (أتعاب المعصرة)',
    millingRateKg: 'سعر العصر (د.ت / كغ)',
    millingMode: 'طريقة دفع معلوم العصر',
    modeCash: 'نقداً',
    modeNature: 'بالفائدة (زيت)',
    modeCheque: 'شيك',
    modeCredit: 'مؤجل / على الحساب',
    confirmProduction: 'تأكيد عملية العصر',
    lockWarning: 'بعد التأكيد يتم قفل المعطيات نهائياً ولا يمكن تعديلها إلا من قبل المدير.',
    oilDestination: 'وجهة الزيت المستخرج',
    destTakenHome: 'استلام فوري من قبل الحريف',
    destStoreInTank: 'إيداع في خزانات المعصرة (إنشاء وصل دخول مخزون)',
    destUndefined: 'لم يحدد بعد',

    // Customer History
    customerHistoryTitle: 'سجل إنتاج الحرفاء والفلاحين',
    customerHistorySubtitle: 'متابعة شاملة لكميات الزيتون المعصورة، المردود ومستحقات المعصرة',
    filterByClient: 'تصفية حسب الحريف',
    totalOlivesCrushed: 'مجموع الزيتون المعصور',
    totalOilProduced: 'مجموع الزيت المستخرج',
    averageYield: 'معدل المردود',
    feesPaid: 'المبالغ المستخلصة',
    feesDue: 'المتبقي للخلاص',
    oilTakenDirectly: 'الزيت المستلم فوراً',
    oilInStorage: 'الزيت المودع بالخزانات',
    transferToTankAction: 'تحويل إلى خزان التخزين',
    
    // Grignons Sales
    grignonsTitle: 'بيع الفيتورة (عقد بيع فوري)',
    grignonsSubtitle: 'وصولات بيع مستقلة بدون إدارة مخزون محدد (شحن مباشر على الشاحنات)',
    newGrignonSale: 'وصل بيع فيتورة جديد',
    buyerName: 'الشاري / مصنع الفيتورة',
    truckPlate: 'رقم تسجيل الشاحنة (اختياري)',
    driverName: 'اسم السائق',
    netWeightTonnes: 'الوزن الصافي (كغ)',
    pricePerTonne: 'سعر الكيلوغرام (د.ت / كغ)',
    totalSaleTnd: 'المبلغ الجملي (دينار تونسي)',
    paymentStatus: 'حالة الخلاص',
    statusPaid: 'خالص',
    statusUnpaid: 'غير خالص / مؤجل',
    
    // Common / UI
    search: 'بحث...',
    client: 'الحريف / الفلاح',
    date: 'التاريخ والتوقيت',
    operator: 'المشغّل',
    status: 'الحالة',
    actions: 'الإجراءات',
    save: 'حفظ',
    cancel: 'إلغاء',
    print: 'طباعة الوصل',
    exportExcel: 'تصدير إكسل',
    downloadZip: 'تحميل المشروع (ملف ZIP كامل)',
    confirm: 'تأكيد',
    delete: 'حذف',
    edit: 'تعديل',
    notes: 'ملاحظات',
    phone: 'الهاتف',
    code: 'الرمز',
    valide: 'مؤكد',
    annule: 'ملغى',
    syncStatus: 'حالة الاتصال',
    syncOnline: 'متصل',
    syncOffline: 'وضع العمل المحلي (دون إنترنت)',
    unitL: 'لتر',
    unitKg: 'كغ',
    currency: 'د.ت',
    close: 'إغلاق',
    back: 'رجوع',
    all: 'الكل',
  }
};

export function formatPaymentModeLabel(mode: string | undefined | null, lang: Language = 'fr'): string {
  const m = (mode || '').toUpperCase();
  if (lang === 'ar') {
    if (m === 'ESPECES') return 'نقداً';
    if (m === 'CHEQUE') return 'صك بنكي';
    if (m === 'VIREMENT') return 'تحويل بنكي';
    if (m === 'NATURE_HUILE' || m === 'EN_NATURE') return 'بالفائدة (زيت)';
    if (m === 'CREDIT' || m === 'A_TERME') return 'مؤجل / على الحساب';
    if (m === 'CARTE') return 'بطاقة بنكية';
    return mode || 'غير محدد';
  }
  if (m === 'ESPECES') return 'Espèces';
  if (m === 'CHEQUE') return 'Chèque';
  if (m === 'VIREMENT') return 'Virement bancaire';
  if (m === 'NATURE_HUILE' || m === 'EN_NATURE') return 'En Nature (Fayda)';
  if (m === 'CREDIT' || m === 'A_TERME') return 'À terme / Crédit';
  if (m === 'CARTE') return 'Carte bancaire';
  return mode || 'Non précisé';
}

export function formatPaymentStatusLabel(status: string | undefined | null, lang: Language = 'fr', feminine = false): string {
  const s = (status || '').toUpperCase();
  if (lang === 'ar') {
    if (s === 'PAYE') return 'خالص';
    if (s === 'PARTIEL') return 'خلاص جزئي';
    return 'غير خالص';
  }
  if (s === 'PAYE') return feminine ? 'Payée' : 'Payé';
  if (s === 'PARTIEL') return 'Partiel';
  return feminine ? 'Impayée' : 'Impayé';
}

export function formatReceptionStatusLabel(status: string | undefined | null, lang: Language = 'fr'): string {
  const s = (status || '').toUpperCase();
  if (lang === 'ar') {
    if (s === 'RECU') return 'مستلم (جديد)';
    if (s === 'EN_FILE') return 'في طابور العصر';
    if (s === 'EN_COURS') return 'قيد العصر الآن';
    if (s === 'TERMINE') return 'تم العصر';
    return status || '';
  }
  if (s === 'RECU') return 'Reçu';
  if (s === 'EN_FILE') return 'En file';
  if (s === 'EN_COURS') return 'En cours';
  if (s === 'TERMINE') return 'Terminé';
  return status || '';
}

export function formatMovementTypeLabel(type: string | undefined | null, lang: Language = 'fr'): string {
  const t = (type || '').toUpperCase();
  if (lang === 'ar') {
    if (t === 'ENTREE') return 'إيداع (دخول)';
    if (t === 'SORTIE') return 'تسليم (خروج)';
    if (t === 'TRANSFERT_SORTIE') return 'تحويل (سحب)';
    if (t === 'TRANSFERT_ENTREE') return 'تحويل (إيداع)';
    if (t === 'ANNULATION') return 'إلغاء حركة';
    return type || '';
  }
  return type || '';
}

