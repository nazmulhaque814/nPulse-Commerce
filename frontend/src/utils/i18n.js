const TRANSLATIONS = {
  en: {
    Dashboard: 'Dashboard',
    Orders: 'Orders',
    Products: 'Products',
    Customers: 'Customers',
    Inventory: 'Inventory',
    Finance: 'Finance',
    Employees: 'Employees',
    Reports: 'Reports',
    Income: 'Income',
    Settings: 'Settings',
    Admin: 'Platform Admin',
    welcomeTitle: 'Welcome back! 👋',
    welcomeSubtitle: 'Here is what is happening with your business today.',
    addNewOrder: '+ Add New Order',
    mainMenu: 'MAIN MENU',
    management: 'MANAGEMENT',
  },
  bn: {
    Dashboard: 'ড্যাশবোর্ড',
    Orders: 'অর্ডারসমূহ',
    Products: 'পণ্য তালিকা',
    Customers: 'কাস্টমার',
    Inventory: 'ইনভেন্টরি ও স্টক',
    Finance: 'ফিন্যান্স',
    Employees: 'কর্মচারী ও রোল',
    Reports: 'রিপোর্ট ও বিশ্লেষণ',
    Income: 'অতিরিক্ত আয়',
    Settings: 'সেটিংস',
    Admin: 'প্ল্যাটফর্ম অ্যাডমিন',
    welcomeTitle: 'স্বাগতম! 👋',
    welcomeSubtitle: 'আজ আপনার ব্যবসার সর্বশেষ অবস্থা এখানে দেখুন।',
    addNewOrder: '+ নতুন অর্ডার যোগ করুন',
    mainMenu: 'মূল মেনু',
    management: 'ম্যানেজমেন্ট',
  },
}

export function t(language, key) {
  const lang = language === 'bn' ? 'bn' : 'en'
  return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key
}
