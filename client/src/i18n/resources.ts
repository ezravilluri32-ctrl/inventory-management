export const resources = {
  en: {
    translation: {
      'app.name': 'Dukaan',
      'app.loading': 'Loading your workspace…',
      'common.backToDashboard': 'Back to dashboard',
      'navigation.dashboard': 'Dashboard',
      'navigation.billing': 'Billing',
      'navigation.inventory': 'Inventory',
      'navigation.customers': 'Customers & credit',
      'navigation.reports': 'Reports',
      'navigation.settings': 'Settings',
      'features.billing.description': 'Create bills and record payments while offline.',
      'features.inventory.description': 'Manage products, stock levels, and restocking.',
      'features.customers.description': 'Keep customer details and udhaar balances together.',
      'features.reports.description': 'Understand sales, stock movement, and shop performance.',
      'features.settings.description': 'Configure language, shop preferences, and team access.',
    },
  },
  te: {
    translation: {
      'app.name': 'దుకాణం',
      'app.loading': 'మీ వర్క్‌స్పేస్ లోడ్ అవుతోంది…',
      'common.backToDashboard': 'డాష్‌బోర్డ్‌కు తిరిగి వెళ్లండి',
      'navigation.dashboard': 'డాష్‌బోర్డ్',
      'navigation.billing': 'బిల్లింగ్',
      'navigation.inventory': 'ఇన్వెంటరీ',
      'navigation.customers': 'కస్టమర్లు & ఉధార్',
      'navigation.reports': 'నివేదికలు',
      'navigation.settings': 'సెట్టింగ్‌లు',
      'features.billing.description': 'ఆఫ్‌లైన్‌లో బిల్లులు సృష్టించి చెల్లింపులను నమోదు చేయండి.',
      'features.inventory.description': 'ఉత్పత్తులు, స్టాక్ స్థాయిలు మరియు తిరిగి నిల్వను నిర్వహించండి.',
      'features.customers.description': 'కస్టమర్ వివరాలు మరియు ఉధార్ బకాయిలను నిర్వహించండి.',
      'features.reports.description': 'అమ్మకాలు, స్టాక్ కదలికలు మరియు దుకాణ పనితీరును తెలుసుకోండి.',
      'features.settings.description': 'భాష, దుకాణ ప్రాధాన్యతలు మరియు బృంద ప్రాప్యతను సెట్ చేయండి.',
    },
  },
} as const

export type TranslationKey = keyof typeof resources.en.translation
