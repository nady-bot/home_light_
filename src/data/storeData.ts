export type CategoryId = string;

export type VisualKind =
  | { type: 'photo'; src: string }
  | {
      type: 'illustration';
      motif: string;
    };

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: CategoryId;
  categoryLabel: string;
  price: number;
  oldPrice?: number;
  shortSpec: string;
  description: string;
  warranty: string;
  inStock: boolean;
  stockQuantity?: number;
  featured: boolean;
  variants: string[];
  specs: ProductSpec[];
  visual: VisualKind;
  galleryImages?: string[];
}

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  subtitle: string;
  image: string;
  alt: string;
}

export interface HomePackage {
  id: string;
  name: string;
  areaLabel: string;
  description: string;
  price: number;
  regularPrice: number;
  items: string[];
  warranty: string;
  productIdToAdd: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  duration: string;
  startingPrice: number;
  deliverables: string[];
}

export interface BranchInfo {
  id: string;
  city: string;
  name: string;
  address: string;
  hours: string;
  phone: string;
}

export interface ShippingRate {
  id: string;
  governorate: string;
  fee: number;
  freeThreshold: number;
  estimatedDays: string;
}

export interface CouponCode {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
  description: string;
  expiresAt?: string;
  usageLimit?: number;
  usedCount?: number;
}

export interface StoredOrder {
  orderNumber: string;
  createdAt: string;
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
  paymentMethod: 'cod' | 'card' | 'wallet';
  status: 'قيد التجهيز' | 'خرج للشحن' | 'تم التسليم' | 'ملغي';
  subtotal?: number;
  shippingFee?: number;
  discountAmount?: number;
  couponCode?: string;
  total: number;
  items: Array<{
    productId?: string;
    name: string;
    variant: string;
    quantity: number;
    price: number;
  }>;
}

export const HERO_IMAGE = '/src/assets/images/homelite_hero_lighting_1797575641259.jpg';
export const SHOWROOM_IMAGE = '/src/assets/images/homelite_showroom_craft_1797575641334.jpg';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'lighting',
    name: 'الإضاءة والثريات',
    subtitle: 'مصابيح معمارية، سبوتات، وأبليكات حائط',
    image: '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
    alt: 'تشكيلة إضاءة منزلية معمارية من النحاس المصقول والأسود المطفي',
  },
  {
    id: 'appliances',
    name: 'الأجهزة المنزلية',
    subtitle: 'أجهزة المطبخ، تنقية الهواء، والراحة اليومية',
    image: '/src/assets/images/homelite_cat_appliances_1797575640749.jpg',
    alt: 'أجهزة كهربائية منزلية حديثة للمطبخ وتنقية الهواء',
  },
  {
    id: 'tools',
    name: 'العدد والمعدات',
    subtitle: 'دريلات شحن، أجهزة قياس، ومفكات معزولة',
    image: '/src/assets/images/homelite_cat_tools_1797575640302.jpg',
    alt: 'معدات كهربائية وعدد صيانة منزلية احترافية',
  },
  {
    id: 'switches',
    name: 'المفاتيح واللوحات',
    subtitle: 'مفاتيح ذكية، قواطع أمان، وكابلات نحاس',
    image: '/src/assets/images/homelite_cat_switches_1797575640831.jpg',
    alt: 'مفاتيح إضاءة ذكية ولوحة قواطع كهربائية مع أسلاك نحاسية',
  },
];

export const PRODUCTS: Product[] = [
  {
    id: 'p-brass-pendant',
    sku: 'HL-LT-101',
    name: 'طقم إضاءة معمارية ثلاثي (دلاية نحاس + سبوت + أبليك)',
    category: 'lighting',
    categoryLabel: 'الإضاءة والثريات',
    price: 4850,
    oldPrice: 5400,
    shortSpec: '36 واط إجمالي · CRI 95',
    description:
      'مجموعة إضاءة متناسقة لغرف المعيشة والمداخل تجمع بين دلاية خطية من النحاس المصقول وسبوت أسود موجه وأبليك حائط من الألاباستر لإضاءة دافئة مريحة للعين.',
    warranty: 'ضمان 3 سنوات',
    inStock: true,
    stockQuantity: 14,
    featured: true,
    variants: ['3000K إضاءة دافئة', '4000K إضاءة محايدة', 'دافئة قابلة للتعتيم'],
    specs: [
      { label: 'القدرة الكهربائية', value: '36 واط LED موفر' },
      { label: 'معامل وضوح الألوان', value: 'CRI ≥ 95' },
      { label: 'الجهد التشغيلي', value: '220–240 فولت / 50 هرتز' },
      { label: 'الخامات', value: 'نحاس مصقول + ألومنيوم + ألاباستر' },
      { label: 'درجة الحماية', value: 'IP20 داخلي' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
    },
  },
  {
    id: 'p-smart-kitchen-trio',
    sku: 'HL-AP-204',
    name: 'مجموعة المطبخ الذكية (إسبريسو + منقي هواء + غلاية)',
    category: 'appliances',
    categoryLabel: 'الأجهزة المنزلية',
    price: 11900,
    oldPrice: 13200,
    shortSpec: 'تحكم رقمي · ستانلس ستيل',
    description:
      'باقة متكاملة من الأجهزة اليومية بتشطيب أسود مطفي وستانلس ستيل مقاوم للبصمات، تضم ماكينة إسبريسو بضغط 15 بار ومنقي هواء بفلتر HEPA وغلاية سريعة التسخين.',
    warranty: 'ضمان سنتين شامل',
    inStock: true,
    stockQuantity: 9,
    featured: true,
    variants: ['أسود مطفي + ستانلس', 'ستانلس فضي كامل'],
    specs: [
      { label: 'ضغط ماكينة القهوة', value: '15 بار إيطالي' },
      { label: 'قدرة الغلاية', value: '2200 واط / 1.7 لتر' },
      { label: 'تغطية منقي الهواء', value: 'حتى 42 م² (HEPA H13)' },
      { label: 'استهلاك الطاقة', value: 'فئة A++ موفرة' },
      { label: 'الأمان', value: 'فصل تلقائي عند الغليان أو الجفاف' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_cat_appliances_1797575640749.jpg',
    },
  },
  {
    id: 'p-electrician-pro-kit',
    sku: 'HL-TL-302',
    name: 'عدة الصيانة الكهربائية المتكاملة (دريل 12V + كلامب ميتر + مفكات)',
    category: 'tools',
    categoryLabel: 'العدد والمعدات',
    price: 3650,
    shortSpec: 'عزل 1000 فولت · بطاريتان',
    description:
      'طقم احترافي للبيت والفنيين يضم دريل شحن ليثيوم 12 فولت، وجهاز قياس تيار وجهد رقمي (Clamp Meter)، وطقم 6 مفكات معزولة حتى 1000 فولت بشهادة أمان.',
    warranty: 'ضمان سنتين',
    inStock: true,
    stockQuantity: 18,
    featured: true,
    variants: ['حقيبة كاملة (بطاريتان)', 'عدة أساسية (بطارية واحدة)'],
    specs: [
      { label: 'عزم الدريل', value: '35 نيوتن·متر / سرعتان' },
      { label: 'قياس الجهد والتيار', value: 'حتى 600V AC/DC و 400A' },
      { label: 'عزل المفكات', value: 'معتمد حتى 1000 فولت VDE' },
      { label: 'زمن الشحن', value: '60 دقيقة شحن سريع' },
      { label: 'الوزن الإجمالي', value: '2.4 كجم مع الحقيبة' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_cat_tools_1797575640302.jpg',
    },
  },
  {
    id: 'p-smart-panel-bundle',
    sku: 'HL-SW-401',
    name: 'طقم مفاتيح نحاس ذكية ولوحة قواطع أمان + كابل نحاس',
    category: 'switches',
    categoryLabel: 'المفاتيح واللوحات',
    price: 2980,
    oldPrice: 3350,
    shortSpec: '16–32 أمبير · نحاس نقي',
    description:
      'حل متكامل لتأسيس وتحديث مفاتيح الغرف مع لوحة توزيع مدمجة بـ 4 قواطع حماية ضد القصر والتسريب ولفة سلك نحاس معزول عالية النقاء.',
    warranty: 'ضمان 5 سنوات',
    inStock: true,
    stockQuantity: 24,
    featured: true,
    variants: ['إطار فحمي + نحاس', 'إطار أبيض + فضي'],
    specs: [
      { label: 'تيار المفاتيح', value: '16 أمبير / 250 فولت' },
      { label: 'القواطع المرفقة', value: '4 خطوط (10A / 16A / 20A / 32A)' },
      { label: 'خامة الموصلات', value: 'نحاس أحمر نقي 99.9%' },
      { label: 'مقاومة الاشتعال', value: 'بولي كربونات مقاوم للحرارة 850°م' },
      { label: 'التوافق', value: 'علب ماجيك القياسية والماجيك المزدوجة' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_cat_switches_1797575640831.jpg',
    },
  },
  {
    id: 'p-magnetic-track',
    sku: 'HL-LT-108',
    name: 'مسار إضاءة مغناطيسي مدفون 3 متر مع 4 وحدات ليد',
    category: 'lighting',
    categoryLabel: 'الإضاءة والثريات',
    price: 3450,
    shortSpec: '48 فولت آمن · 40 واط',
    description:
      'نظام إضاءة مسار مغناطيسي منخفض الجهد 48 فولت يسمح بتحريك وإضافة الكشافات بسهولة تامة في أسقف الجبس بورد لإبراز اللوحات وطاولات الطعام.',
    warranty: 'ضمان 3 سنوات',
    inStock: true,
    stockQuantity: 11,
    featured: true,
    variants: ['3000K دافئ · أسود', '4000K محايد · أسود'],
    specs: [
      { label: 'طول المسار', value: '3 متر (قابل للتوصيل والقص)' },
      { label: 'الجهد الداخلي', value: '48 فولت DC آمن للمس' },
      { label: 'القدرة الضوئية', value: '3600 لومن (40 واط)' },
      { label: 'المحول المرفق', value: 'ترانس 100 واط نحيف مخفي' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_track_light_1797664743640.jpg',
    },
  },
  {
    id: 'p-led-profile',
    sku: 'HL-LT-114',
    name: 'بروفايل ألومنيوم ليد مخفي 10 متر مقاوم للرطوبة',
    category: 'lighting',
    categoryLabel: 'الإضاءة والثريات',
    price: 1420,
    shortSpec: 'IP65 · 14.4 واط/متر',
    description:
      'شريط إضاءة ليد عالي الكثافة داخل مجرى ألومنيوم بغطاء مشتت للضوء دون نقاط مرئية، مثالي لأسفل دواليب المطبخ، الحمامات، والأدراج.',
    warranty: 'ضمان سنتين',
    inStock: true,
    stockQuantity: 32,
    featured: false,
    variants: ['3000K دافئ', '4000K محايد', '6500K أبيض ناصع'],
    specs: [
      { label: 'كثافة الإضاءة', value: '120 ليد / متر (بدون تنقيط)' },
      { label: 'مقاومة الماء', value: 'IP65 مقاوم للرطوبة والبخار' },
      { label: 'الطول باللفة', value: '10 متر + 5 بروفايل × 2 م' },
      { label: 'التحكم', value: 'داعم للديمر ومفاتيح اللمس' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_led_profile_1797664742998.jpg',
    },
  },
  {
    id: 'p-induction-hob',
    sku: 'HL-AP-211',
    name: 'مسطح طهي حثي رقمي عينان زجاج سيراميك',
    category: 'appliances',
    categoryLabel: 'الأجهزة المنزلية',
    price: 6750,
    oldPrice: 7300,
    shortSpec: '3500 واط · قفل أطفال',
    description:
      'موقد كهربائي بتقنية الحث الحراري السريع يسخن الأواني مباشرة مع سطح زجاجي سهل التنظيف، 9 مستويات حرارة، ومؤقت إغلاق لكل عين.',
    warranty: 'ضمان سنتين',
    inStock: true,
    stockQuantity: 7,
    featured: true,
    variants: ['عينان مدمج 30 سم', 'عينان سطحي محمول'],
    specs: [
      { label: 'القدرة الكلية', value: '3500 واط (2000 + 1500)' },
      { label: 'مستويات الطاقة', value: '9 درجات لمسية دقيقة' },
      { label: 'الحماية', value: 'قفل أطفال + حساس حرارة زائدة' },
      { label: 'السطح', value: 'كريستال سيراميك مقاوم للخدش' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_induction_hob_1797664743352.jpg',
    },
  },
  {
    id: 'p-smart-ceiling-fan',
    sku: 'HL-AP-218',
    name: 'مروحة سقف DC صامتة بإضاءة ليد مدمجة وريموت',
    category: 'appliances',
    categoryLabel: 'الأجهزة المنزلية',
    price: 4290,
    shortSpec: 'موتور انفرتر 38 واط · 6 سرعات',
    description:
      'مروحة سقف عصرية بموتور تيار مستمر (DC) هادئ تماماً أثناء النوم وتستهلك نصف طاقة المراوح التقليدية مع وحدة إضاءة ثلاثية الألوان.',
    warranty: 'ضمان 3 سنوات على الموتور',
    inStock: true,
    stockQuantity: 10,
    featured: false,
    variants: ['أبيض مطفي + خشب طبيعي', 'أسود مطفي + جوزي'],
    specs: [
      { label: 'القطر', value: '52 بوصة (132 سم)' },
      { label: 'استهلاك الموتور', value: '38 واط DC صامت (≤ 28 dB)' },
      { label: 'السرعات', value: '6 سرعات + وضع عكسي للشتاء' },
      { label: 'الإضاءة', value: '24 واط (3000K / 4000K / 6500K)' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_ceiling_fan_1797664743475.jpg',
    },
  },
  {
    id: 'p-hammer-drill',
    sku: 'HL-TL-309',
    name: 'هيلتي ومثقاب خرسانة 850 واط ثلاثي الأوضاع',
    category: 'tools',
    categoryLabel: 'العدد والمعدات',
    price: 2890,
    shortSpec: 'SDS-Plus · 3.2 جول',
    description:
      'مطرقة دوارة قوية لثقب الخرسانة والطوب وتثبيت الحوامل الثقيلة والتكييفات مع مقبض مضاد للاهتزاز وطقم بنط وأزاميل في شنطة صلبة.',
    warranty: 'ضمان سنة',
    inStock: true,
    stockQuantity: 16,
    featured: false,
    variants: ['850 واط + طقم 5 بنط', '1100 واط احترافي'],
    specs: [
      { label: 'قوة المحرك', value: '850 واط ملفات نحاس' },
      { label: 'طاقة الطرق', value: '3.2 جول / 4200 طرقة بالدقيقة' },
      { label: 'ظرف التثبيت', value: 'SDS-Plus سريع الفك' },
      { label: 'الملحقات', value: '3 بنط خرسانة + 2 إزميل + مسطرة عمق' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_hammer_drill_1797664758934.jpg',
    },
  },
  {
    id: 'p-voltage-stabilizer',
    sku: 'HL-TL-315',
    name: 'منظم ومثبت جهد أوتوماتيك للشقة 5 كيلو فولت أمبير',
    category: 'tools',
    categoryLabel: 'العدد والمعدات',
    price: 5600,
    oldPrice: 6100,
    shortSpec: '5000VA · شاشة رقمية',
    description:
      'يحمي التكييفات والثلاجات والأجهزة الحساسة من انخفاض أو ارتفاع التيار المفاجئ مع تأخير زمني ذكي عند عودة الكهرباء.',
    warranty: 'ضمان سنتين',
    inStock: true,
    stockQuantity: 4,
    featured: false,
    variants: ['5 kVA جداري / أرضي', '10 kVA للفلل والمنازل الكبيرة'],
    specs: [
      { label: 'القدرة القصوى', value: '5000 فولت أمبير (4000 واط فعلي)' },
      { label: 'نطاق الدخل', value: '140V – 260V AC' },
      { label: 'دقة الخرج', value: '220V ± 3%' },
      { label: 'الحماية', value: 'حماية من الارتفاع، الانخفاض، والحمل الزائد' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_stabilizer_1797664759973.jpg',
    },
  },
  {
    id: 'p-smart-breaker',
    sku: 'HL-SW-408',
    name: 'قاطع حماية ذكي Wi-Fi لقياس الاستهلاك والفصل التلقائي',
    category: 'switches',
    categoryLabel: 'المفاتيح واللوحات',
    price: 1180,
    shortSpec: '63 أمبير · تطبيق موبايل',
    description:
      'يركب داخل لوحة التوزيع على سكة DIN القياسية لمراقبة استهلاك الشقة لحظياً بالواط والفولت وضبط حدود الفصل التلقائي عن بعد.',
    warranty: 'ضمان سنتين',
    inStock: true,
    stockQuantity: 28,
    featured: false,
    variants: ['1 فاز 63 أمبير', '3 فاز 100 أمبير'],
    specs: [
      { label: 'التيار الاسمي', value: 'قابل للضبط 1A – 63A' },
      { label: 'الاتصال', value: 'Wi-Fi 2.4GHz (يعمل بدون Hub)' },
      { label: 'القراءات', value: 'فولت، أمبير، واط، كيلوواط/ساعة' },
      { label: 'زمن الاستجابة', value: 'أقل من 0.1 ثانية عند القصر' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_smart_breaker_1797664760130.jpg',
    },
  },
  {
    id: 'p-surge-reel',
    sku: 'HL-SW-414',
    name: 'بكرة تمديد وكابل حماية 15 متر + 4 مخارج مؤرضة',
    category: 'switches',
    categoryLabel: 'المفاتيح واللوحات',
    price: 940,
    shortSpec: 'سلك 3×2.5 مم · قاطع حراري',
    description:
      'بكرة توصيل عملية للأجهزة والعدد الكهربائية في البيت والحديقة مزودة بـ 4 مخارج شوكو بغطاء حماية وزر فصل عند السخونة الزائدة.',
    warranty: 'ضمان سنة',
    inStock: false,
    stockQuantity: 0,
    featured: false,
    variants: ['15 متر · 3×2.5 مم', '25 متر · 3×2.5 مم'],
    specs: [
      { label: 'أقصى حمل مفرود', value: '3600 واط (16 أمبير)' },
      { label: 'مقطع السلك', value: '3 × 2.5 مم² نحاس مرن' },
      { label: 'الحماية', value: 'قاطع حراري أوتوماتيك + مصاريع أمان للأطفال' },
      { label: 'درجة الحماية', value: 'IP44 مناسب للحدائق والورش' },
    ],
    visual: {
      type: 'photo',
      src: '/src/assets/images/homelite_prod_surge_reel_1797664762807.jpg',
    },
  },
];

export const PACKAGES: HomePackage[] = [
  {
    id: 'pkg-apartment-light',
    name: 'باقة إضاءة شقة عصرية (120–160 م²)',
    areaLabel: 'تغطية 3 غرف + ريسيبشن + مطبخ وحمام',
    description:
      'تشمل طقم الإضاءة المعمارية الرئيسي للريسيبشن، مسارين مغناطيسيين، 20 متر ليد بروفايل مخفي، و18 سبوت موفر مانع للتوهج.',
    price: 12900,
    regularPrice: 14850,
    items: [
      'طقم إضاءة معمارية ثلاثي (نحاس + ألاباستر)',
      'مسار إضاءة مغناطيسي مدفون 3 متر مع 4 وحدات',
      'لفّتان بروفايل ليد مخفي IP65 (إجمالي 20 متر)',
      '18 سبوت لايت 9 واط مضاد للتوهج 3000K',
    ],
    warranty: 'ضمان 3 سنوات مع معاينة توزيع مجانية',
    productIdToAdd: 'p-brass-pendant',
  },
  {
    id: 'pkg-kitchen-essentials',
    name: 'باقة المطبخ والأجهزة اليومية',
    areaLabel: 'تجهيز كامل للمطبخ العصري',
    description:
      'اجمع بين مسطح الطهي الحثي السريع ومجموعة القهوة ومنقي الهواء والغلاية في باقة واحدة موفرة للطاقة ومجهزة للتركيب الفوري.',
    price: 17200,
    regularPrice: 19400,
    items: [
      'مجموعة المطبخ الذكية (إسبريسو + منقي هواء + غلاية)',
      'مسطح طهي حثي رقمي عينان زجاج سيراميك 3500W',
      'مشترك حماية رباعي ضد تذبذب التيار للمطبخ',
      'توصيل واختبار تشغيل مجاني داخل القاهرة والجيزة',
    ],
    warranty: 'ضمان سنتين شامل الصيانة المنزلية',
    productIdToAdd: 'p-smart-kitchen-trio',
  },
  {
    id: 'pkg-safety-grid',
    name: 'باقة الأمان الكهربائي وحماية اللوحات',
    areaLabel: 'حماية شاملة ضد انقطاع وارتفاع التيار',
    description:
      'تحمي أجهزة البيت بالكامل عبر مثبت جهد 5kVA، قاطع ذكي Wi-Fi لمراقبة الاستهلاك، وطقم مفاتيح ولوحة توزيع نحاسية.',
    price: 8950,
    regularPrice: 10130,
    items: [
      'منظم ومثبت جهد أوتوماتيك 5 كيلو فولت أمبير',
      'طقم مفاتيح نحاس ذكية ولوحة قواطع + كابل نحاس',
      'قاطع حماية ذكي Wi-Fi 63 أمبير',
      'فحص مجاني لأحمال اللوحة الرئيسية',
    ],
    warranty: 'ضمان حتى 5 سنوات على المفاتيح والقواطع',
    productIdToAdd: 'p-smart-panel-bundle',
  },
  {
    id: 'pkg-home-maintenance',
    name: 'باقة عدة الكهرباء والصيانة المنزلية',
    areaLabel: 'كل ما تحتاجه لتجهيز وصيانة البيت',
    description:
      'عدة يدوية وكهربائية متكاملة تناسب كل منزل وفني محترف للتعامل مع الخرسانة، التوصيلات، وفحص الأعطال بأمان تام.',
    price: 6150,
    regularPrice: 6890,
    items: [
      'دريل شحن 12V + جهاز كلامب ميتر + طقم مفكات معزولة',
      'هيلتي خرسانة 850 واط ثلاثي الأوضاع مع شنطة بنط',
      'حقيبة تخزين منظمة مقاومة للصدمات',
    ],
    warranty: 'ضمان سنتين على الدريل وأجهزة القياس',
    productIdToAdd: 'p-electrician-pro-kit',
  },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'srv-lighting-plan',
    number: '01',
    title: 'معاينة وتوزيع الإضاءة المعمارية',
    summary:
      'زيارة مهندس إضاءة لمساحة شقتك أو فيلتك لحساب شدة الإضاءة (Lux) وتوزيع المسارات والسبوتات قبل التشطيب.',
    duration: 'زيارة 60 دقيقة + مخطط PDF خلال 48 ساعة',
    startingPrice: 450,
    deliverables: [
      'حساب درجات اللون المناسبة لكل غرفة (2700K–4000K)',
      'تحديد مواقع المحولات والأسلاك لتفادي الهدر',
      'خصم قيمة المعاينة بالكامل عند طلب المنتجات من هوم لايت',
    ],
  },
  {
    id: 'srv-installation',
    number: '02',
    title: 'تركيب الثريات والمسارات والمفاتيح الذكية',
    summary:
      'تنفيذ دقيق على يد فنيين معتمدين بأجهزة قياس الليزر وعزل كامل للوصلات دون إتلاف الجبس أو الدهانات.',
    duration: 'نفس اليوم أو خلال 24 ساعة',
    startingPrice: 300,
    deliverables: [
      'تركيب المسارات المغناطيسية والبروفايل الليد باحترافية',
      'توصيل المفاتيح الذكية وربطها بشبكة Wi-Fi المنزلية',
      'اختبار الأحمال وتأريض الوصلات قبل التسليم',
    ],
  },
  {
    id: 'srv-panel-check',
    number: '03',
    title: 'فحص لوحات القواطع وحماية الأجهزة',
    summary:
      'مراجعة توازن الفازات، استبدال القواطع التالفة، وتركيب أجهزة الحماية ضد تذبذب التيار لحماية التكييفات والثلاجات.',
    duration: '90 دقيقة داخل المنزل',
    startingPrice: 350,
    deliverables: [
      'تصوير حراري واكتشاف نقاط السخونة داخل اللوحة',
      'تركيب منظم الجهد أو قاطع الحماية الذكي',
      'ترقيم خطوط اللوحة لسهولة التعرف على كل غرفة',
    ],
  },
  {
    id: 'srv-warranty-care',
    number: '04',
    title: 'صيانة وضمان الأجهزة المنزلية',
    summary:
      'خدمة فحص وصيانة معتمدة بقطع غيار أصلية مع استبدال فوري في حال وجود عيب صناعة خلال فترة الضمان.',
    duration: 'استجابة خلال 48 ساعة عمل',
    startingPrice: 200,
    deliverables: [
      'قطع غيار أصلية مختومة من الوكيل',
      'صيانة منزلية للأجهزة الثقيلة دون الحاجة للنقل',
      'ضمان 6 أشهر على قطع الغيار بعد انتهاء الضمان الأساسي',
    ],
  },
];

export const BRANCHES: BranchInfo[] = [
  {
    id: 'br-main',
    city: 'البصراط',
    name: 'معرض هوم لايت للإضاءة الحديثة',
    address: 'البصراط - أول شارع المحطة',
    hours: 'يومياً 10:00 صباحاً – 11:00 مساءً',
    phone: '01104968989 - 01286694321',
  },
];

export const SAMPLE_ORDERS: StoredOrder[] = [
  {
    orderNumber: 'HL-1042',
    createdAt: '2026-12-15',
    customerName: 'كريم محمود السيد',
    phone: '01012345678',
    governorate: 'القاهرة',
    address: 'مدينة نصر، الحي السابع، عمارة 14، الدور الرابع',
    paymentMethod: 'cod',
    status: 'خرج للشحن',
    total: 4850,
    items: [
      {
        name: 'طقم إضاءة معمارية ثلاثي (دلاية نحاس + سبوت + أبليك)',
        variant: '3000K إضاءة دافئة',
        quantity: 1,
        price: 4850,
      },
    ],
  },
  {
    orderNumber: 'HL-1038',
    createdAt: '2026-12-12',
    customerName: 'سلمى أحمد نصار',
    phone: '01122334455',
    governorate: 'الجيزة',
    address: 'الشيخ زايد، الحي الرابع، فيلا 28',
    paymentMethod: 'card',
    status: 'تم التسليم',
    total: 6630,
    items: [
      {
        name: 'طقم مفاتيح نحاس ذكية ولوحة قواطع أمان + كابل نحاس',
        variant: 'إطار فحمي + نحاس',
        quantity: 1,
        price: 2980,
      },
      {
        name: 'عدة الصيانة الكهربائية المتكاملة (دريل 12V + كلامب ميتر + مفكات)',
        variant: 'حقيبة كاملة (بطاريتان)',
        quantity: 1,
        price: 3650,
      },
    ],
  },
];

export const SHIPPING_RATES: ShippingRate[] = [
  {
    id: 'ship-cairo',
    governorate: 'القاهرة',
    fee: 60,
    freeThreshold: 3000,
    estimatedDays: '24 ساعة عمل',
  },
  {
    id: 'ship-giza',
    governorate: 'الجيزة',
    fee: 65,
    freeThreshold: 3000,
    estimatedDays: '24–48 ساعة عمل',
  },
  {
    id: 'ship-alex',
    governorate: 'الإسكندرية',
    fee: 85,
    freeThreshold: 3500,
    estimatedDays: '48 ساعة عمل',
  },
  {
    id: 'ship-dakahlia',
    governorate: 'الدقهلية',
    fee: 95,
    freeThreshold: 3500,
    estimatedDays: '2–3 أيام عمل',
  },
  {
    id: 'ship-sharqia',
    governorate: 'الشرقية',
    fee: 95,
    freeThreshold: 3500,
    estimatedDays: '2–3 أيام عمل',
  },
  {
    id: 'ship-delta',
    governorate: 'مدن القناة والدلتا',
    fee: 105,
    freeThreshold: 4000,
    estimatedDays: '2–4 أيام عمل',
  },
  {
    id: 'ship-upper',
    governorate: 'محافظات الصعيد',
    fee: 125,
    freeThreshold: 4500,
    estimatedDays: '3–5 أيام عمل',
  },
];

export const DEFAULT_COUPONS: CouponCode[] = [
  {
    code: 'HOMELITE10',
    type: 'percent',
    value: 10,
    minOrder: 1500,
    active: true,
    description: 'خصم 10% على الطلبات فوق 1,500 ج.م',
  },
  {
    code: 'WELCOME200',
    type: 'fixed',
    value: 200,
    minOrder: 2000,
    active: true,
    description: 'خصم فوري 200 ج.م على الطلبات فوق 2,000 ج.م',
  },
];

export interface StoreSettings {
  storeName: string;
  tagline: string;
  phonePrimary: string;
  phoneSecondary: string;
  whatsappNumber: string;
  address: string;
  workingHours: string;
  freeShippingThreshold: number;
  announcementEnabled: boolean;
  announcementText: string;
  announcementLink: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  gaMeasurementId: string;
  metaPixelId: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
  createdAtMs?: number;
}

export const STORE_WHATSAPP_NUMBER = '201104968989';
export const STORE_PHONE_PRIMARY = '01104968989';
export const STORE_PHONE_SECONDARY = '01286694321';
export const STORE_ADDRESS = 'البصراط - أول شارع المحطة';
export const FREE_SHIPPING_THRESHOLD = 3000;
export const SHIPPING_FEE = 75;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'هوم لايت',
  tagline: 'للإضاءة الحديثة والأجهزة الكهربائية المنزلية',
  phonePrimary: STORE_PHONE_PRIMARY,
  phoneSecondary: STORE_PHONE_SECONDARY,
  whatsappNumber: STORE_WHATSAPP_NUMBER,
  address: STORE_ADDRESS,
  workingHours: 'يومياً 10:00 صباحاً – 11:00 مساءً',
  freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
  announcementEnabled: true,
  announcementText: 'شحن مجاني للطلبات فوق 3,000 ج.م · استخدم كود HOMELITE10 لخصم 10%',
  announcementLink: '/shop',
  heroTitle: 'إضاءة معمارية وأجهزة منزلية تليق بتفاصيل بيتك',
  heroSubtitle:
    'نوفر لك كل ما يلزم منزلك من وحدات الإضاءة الحديثة، الأجهزة الكهربائية اليومية، عدد الصيانة المعتمدة، ومفاتيح ولوحات الأمان بضمان استبدال فعلي وتوصيل سريع.',
  heroImage: HERO_IMAGE,
  gaMeasurementId: '',
  metaPixelId: '',
};

export const STORE_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: 'ما مدة الضمان وسياسة الاستبدال والاسترجاع؟',
    answer:
      'جميع منتجات الإضاءة والأجهزة تشمل ضماناً معتمداً ضد عيوب الصناعة يتراوح من سنتين إلى 5 سنوات حسب المنتج، مع إمكانية الاستبدال أو الاسترجاع خلال 14 يوماً وفق حالة العبوة والفاتورة.',
  },
  {
    question: 'كم يستغرق التوصيل وكيف يتم حساب الشحن؟',
    answer:
      'يتم الشحن خلال 24 إلى 72 ساعة لجميع محافظات مصر حسب المنطقة، وتظهر تكلفة الشحن بدقة داخل صفحة إتمام الشراء مع شحن مجاني للطلبات التي تتجاوز الحد المحدد.',
  },
  {
    question: 'هل تتوفر خدمة معاينة أو تركيب داخل المنزل؟',
    answer:
      'نعم، يمكنك حجز زيارة معاينة أو تركيب عبر صفحة الخدمات وسيتواصل معك فريقنا لتأكيد الموعد والتكلفة المبدئية حسب المساحة وعدد النقاط.',
  },
  {
    question: 'كيف يمكنني تتبع طلبي أو إعادة طلب نفس المنتجات؟',
    answer:
      'احتفظ برقم الطلب (مثل HL-261225-XXXX) وأدخله في صفحة «تواصل معنا»، أو سجّل الدخول بحساب Google لمشاهدة سجل طلباتك وإعادة طلبها بضغطة واحدة.',
  },
  {
    question: 'ما طرق الدفع المتاحة حالياً؟',
    answer:
      'يمكنك الدفع نقداً عند الاستلام، أو اختيار الدفع ببطاقة بنكية/محفظة إلكترونية لحجز الطلب وسيتواصل معك المعرض هاتفياً أو عبر واتساب لإتمام التأكيد قبل خروج الشحنة.',
  },
];

export function formatEGP(amount: number): string {
  return `${amount.toLocaleString('en-US')} ج.م`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  let international = digits;
  if (digits.startsWith('01') && digits.length === 11) {
    international = `2${digits}`;
  } else if (digits.startsWith('00')) {
    international = digits.slice(2);
  }
  return `https://wa.me/${international}?text=${encodeURIComponent(text)}`;
}
