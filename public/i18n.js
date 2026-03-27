/**
 * AlShrouq Support — i18n (Internationalization)
 * Supports: Arabic (ar) + English (en)
 * Usage:
 *   1. Include <script src="/i18n.js"></script> in HTML
 *   2. Add data-i18n="key" to elements for text content
 *   3. Add data-i18n-placeholder="key" for input placeholders
 *   4. Add data-i18n-title="key" for title attributes
 *   5. Use i18n.t('key') in JavaScript for dynamic text
 *   6. Call i18n.init() on page load
 *   7. Call i18n.translatePage() after dynamic content changes
 */

const i18n = {
  currentLang: localStorage.getItem('sq_lang') || 'ar',

  translations: {
    // ========================
    //  ARABIC
    // ========================
    ar: {
      // --- Common ---
      app_name: 'AlShrouq Support',
      dashboard_title: 'لوحة تحكم دعم الشروق',
      version: 'الإصدار',
      refresh: '↻ تحديث',
      users_btn: '👥 المستخدمين',
      logout: '🚪 خروج',
      save: 'حفظ',
      cancel: 'إلغاء',
      confirm: 'تأكيد',
      close: 'إغلاق',
      loading: 'جاري التحميل...',
      connecting: '⏳ جاري الاتصال...',
      connected: '🟢 متصل',
      disconnected: '🔴 غير متصل',
      no_results: 'لا توجد نتائج',
      error_connection: 'خطأ في الاتصال بالسيرفر',
      server_not_running: 'السيرفر مش شغال',

      // --- Login ---
      login_title: 'تسجيل دخول لوحة تحكم الدعم الفني',
      username_label: 'اسم المستخدم',
      password_label: 'كلمة المرور',
      login_btn: 'تسجيل الدخول',
      logging_in: 'جاري تسجيل الدخول...',
      invalid_credentials: 'اسم المستخدم أو كلمة المرور غلط',
      login_footer: 'AlShrouq Express — Support System v3.0',

      // --- Dashboard Tabs ---
      tab_tickets: '📋 التذاكر',
      tab_reports: '📊 التقارير',
      tab_logs: '📝 السجلات',

      // --- KPI ---
      kpi_total: 'إجمالي التذاكر',
      kpi_open: 'مفتوحة / AI نشط',
      kpi_escalated: 'مصعّدة',
      kpi_closed: 'مغلقة',
      kpi_ai_rate: 'نسبة حل AI %',
      kpi_avg_time: 'متوسط وقت الحل',

      // --- Filters ---
      filter_all: 'الكل',
      filter_open: 'مفتوحة',
      filter_ai_active: 'AI نشط',
      filter_escalated: 'مصعّدة',
      filter_closed: 'مغلقة',
      filter_driver: '🚗 سائق',
      filter_restaurant: '🍽️ مطعم',
      filter_btn: '🔧 فلاتر',
      search_placeholder: '🔍 بحث بالأوردر، المطعم، السائق...',
      adv_from: 'من:',
      adv_to: 'إلى:',
      adv_category: 'التصنيف:',
      adv_all_cats: 'الكل',
      adv_reset: '✕ إعادة ضبط',

      // --- Ticket Panel ---
      tickets_title: 'التذاكر',
      select_ticket: 'اختر تذكرة لعرض التفاصيل',
      no_tickets: 'لا توجد تذاكر',

      // --- Status ---
      status_open: 'مفتوحة',
      status_ai_active: 'AI نشط',
      status_escalated: 'مصعّدة',
      status_closed: 'مغلقة',

      // --- Ticket Types ---
      type_driver: '🚗 سائق',
      type_restaurant: '🍽️ مطعم',

      // --- Ticket Detail ---
      label_type: 'النوع',
      label_category: 'التصنيف',
      label_branch: 'الفرع',
      label_brand: 'البراند',
      label_driver: 'السائق',
      label_restaurant: 'المطعم',
      label_created: 'تاريخ الإنشاء',
      label_resolved: 'تاريخ الحل',

      // --- Actions ---
      btn_escalate: '⬆ تصعيد',
      btn_close: '✓ إغلاق',
      btn_reopen: '↩ إعادة فتح',
      btn_send: 'إرسال',
      reply_placeholder: 'اكتب رد الإيجنت...',

      // --- Chat ---
      role_user: '👤 المستخدم',
      role_agent: '🧑‍💻 الإيجنت',
      role_ai: '🤖 AI',
      no_messages: 'لا توجد رسائل',

      // --- Quick Replies ---
      qr_hello: '👋 مرحبا',
      qr_solved: '✅ تم الحل',
      qr_checking: '⏳ جاري التحقق',
      qr_escalated: '⬆️ تم التصعيد',
      qr_order_num: '📦 رقم الأوردر',
      qr_thanks: '🙏 شكراً',

      // --- Time ---
      just_now: 'الآن',
      mins_ago: 'د',
      hours_ago: 'س',
      days_ago: 'ي',

      // --- Reports ---
      report_overview: '📊 نظرة عامة على التذاكر',
      report_status_dist: '📈 توزيع الحالات',
      report_by_status: 'حسب الحالة',
      report_by_type: 'حسب النوع',
      report_top_cats: '📋 أعلى التصنيفات',
      report_daily: '📅 حجم التذاكر اليومي (آخر 7 أيام)',
      report_total: 'إجمالي التذاكر',
      report_open: 'مفتوحة / AI نشط',
      report_escalated: 'مصعّدة',
      report_closed: 'مغلقة',
      report_ai_rate: 'نسبة حل AI',
      report_avg_time: 'متوسط وقت الحل',
      no_category_data: 'لا توجد بيانات تصنيف',
      chart_open: 'مفتوحة',
      chart_ai: 'AI نشط',
      chart_escalated: 'مصعّدة',
      chart_closed: 'مغلقة',

      // --- Logs ---
      log_all_levels: 'كل المستويات',
      log_info: 'ℹ️ معلومات',
      log_warn: '⚠️ تحذير',
      log_error: '❌ خطأ',
      log_all_actions: 'كل الإجراءات',
      log_login_success: 'نجاح تسجيل الدخول',
      log_login_failed: 'فشل تسجيل الدخول',
      log_ticket_created: 'تذكرة جديدة',
      log_status_changed: 'تغيير حالة',
      log_user_created: 'مستخدم جديد',
      log_user_updated: 'تحديث مستخدم',
      log_user_deleted: 'حذف مستخدم',
      log_api_request: 'طلب API',
      log_refresh: '🔄 تحديث',
      log_showing: 'عرض',
      log_logs: 'سجل',
      log_select_hint: 'اختر الفلاتر واضغط تحديث',
      log_access_denied: 'غير مسموح أو خطأ',
      log_no_logs: 'لا توجد سجلات',
      log_load_failed: 'فشل في تحميل السجلات',

      // --- Admin ---
      admin_title: '👥 إدارة المستخدمين',
      admin_back: '← الرجوع للداشبورد',
      admin_users: 'المستخدمين',
      admin_add_user: '+ إضافة مستخدم',
      admin_edit_user: 'تعديل مستخدم',
      admin_new_user: 'إضافة مستخدم جديد',
      admin_username: 'اسم المستخدم (Username)',
      admin_fullname: 'الاسم بالكامل',
      admin_password: 'كلمة المرور',
      admin_password_edit: 'كلمة مرور جديدة (اتركها فارغة لعدم التغيير)',
      admin_role: 'الدور / الصلاحية',
      th_user: 'المستخدم',
      th_name: 'الاسم',
      th_role: 'الدور',
      th_status: 'الحالة',
      th_created: 'تاريخ الإنشاء',
      th_actions: 'إجراءات',
      active: 'نشط',
      inactive: 'معطل',
      btn_edit: 'تعديل',
      btn_activate: 'تفعيل',
      btn_deactivate: 'تعطيل',
      you: 'أنت',
      admin_no_users: 'لا يوجد مستخدمين',
      admin_no_access: 'ليس لديك صلاحية الوصول لهذه الصفحة',
      confirm_toggle: 'هل أنت متأكد من {action} هذا المستخدم؟',
      error_operation: 'خطأ في العملية',

      // --- Chat Pages ---
      chat_restaurant_title: 'دعم المطاعم',
      chat_restaurant_subtitle: 'Restaurant Support',
      chat_driver_title: 'الدعم الفني',
      chat_driver_subtitle: 'AlShrouq AI Assistant',
      chat_welcome_restaurant: 'مرحبا بك في دعم المطاعم',
      chat_welcome_restaurant_desc: 'ادخل بيانات المشكلة عشان نقدر نساعدك',
      chat_welcome_driver: 'اختر نوع المشكلة:',
      chat_restaurant_name: 'اسم المطعم',
      chat_branch_name: 'اسم الفرع',
      chat_order_id: 'رقم الأوردر (اختياري)',
      chat_start: 'ابدأ الدعم',
      chat_select_issue: 'اختر نوع المشكلة',
      chat_select_issue_desc: 'اختر التصنيف اللي يوصف مشكلتك',
      chat_type_msg: 'اكتب رسالتك...',
      chat_escalate: '🧑‍💻 تواصل مع الدعم',
      chat_escalated_msg: '✅ تم تحويلك لفريق الدعم. هيتواصلوا معاك في أقرب وقت.',
      chat_ticket_escalated: '⬆️ تم تحويل التكت لفريق الدعم',
      chat_ticket_closed: '✅ تم إغلاق التكت',
      chat_ai_hello: 'مرحبا! أنا المساعد الذكي لدعم الشروق 🤖',
      chat_how_help: 'ازاي أقدر أساعدك؟',
      chat_category_selected: 'اخترت:',
      chat_describe_issue: 'اشرحلي المشكلة بالتفصيل وأنا هساعدك.',
      chat_error: 'عذراً، حصل مشكلة. حاول تاني.',
      chat_agent_reply: '🧑‍💻 رد من فريق الدعم:',

      // --- Demo ---
      demo_welcome: 'مرحبا بك في دعم الشروق',
      demo_choose_type: 'اختر نوع حسابك عشان نقدر نساعدك',
      demo_driver: '🚗 مندوب',
      demo_restaurant: '🍽️ مطعم',
      demo_ai_powered: 'دعم ذكي',
    },

    // ========================
    //  ENGLISH
    // ========================
    en: {
      // --- Common ---
      app_name: 'AlShrouq Support',
      dashboard_title: 'AlShrouq Support Dashboard',
      version: 'Version',
      refresh: '↻ Refresh',
      users_btn: '👥 Users',
      logout: '🚪 Logout',
      save: 'Save',
      cancel: 'Cancel',
      confirm: 'Confirm',
      close: 'Close',
      loading: 'Loading...',
      connecting: '⏳ Connecting...',
      connected: '🟢 Connected',
      disconnected: '🔴 Disconnected',
      no_results: 'No results found',
      error_connection: 'Server connection error',
      server_not_running: 'Server is not running',

      // --- Login ---
      login_title: 'Support Dashboard Login',
      username_label: 'Username',
      password_label: 'Password',
      login_btn: 'Login',
      logging_in: 'Logging in...',
      invalid_credentials: 'Invalid username or password',
      login_footer: 'AlShrouq Express — Support System v3.0',

      // --- Dashboard Tabs ---
      tab_tickets: '📋 Tickets',
      tab_reports: '📊 Reports',
      tab_logs: '📝 Logs',

      // --- KPI ---
      kpi_total: 'Total Tickets',
      kpi_open: 'Open / AI Active',
      kpi_escalated: 'Escalated',
      kpi_closed: 'Closed',
      kpi_ai_rate: 'AI Resolution %',
      kpi_avg_time: 'Avg Resolution',

      // --- Filters ---
      filter_all: 'All',
      filter_open: 'Open',
      filter_ai_active: 'AI Active',
      filter_escalated: 'Escalated',
      filter_closed: 'Closed',
      filter_driver: '🚗 Driver',
      filter_restaurant: '🍽️ Restaurant',
      filter_btn: '🔧 Filters',
      search_placeholder: '🔍 Search by order, restaurant, driver...',
      adv_from: 'From:',
      adv_to: 'To:',
      adv_category: 'Category:',
      adv_all_cats: 'All',
      adv_reset: '✕ Reset',

      // --- Ticket Panel ---
      tickets_title: 'Tickets',
      select_ticket: 'Select a ticket to view details',
      no_tickets: 'No tickets found',

      // --- Status ---
      status_open: 'Open',
      status_ai_active: 'AI Active',
      status_escalated: 'Escalated',
      status_closed: 'Closed',

      // --- Ticket Types ---
      type_driver: '🚗 Driver',
      type_restaurant: '🍽️ Restaurant',

      // --- Ticket Detail ---
      label_type: 'Type',
      label_category: 'Category',
      label_branch: 'Branch',
      label_brand: 'Brand',
      label_driver: 'Driver',
      label_restaurant: 'Restaurant',
      label_created: 'Created',
      label_resolved: 'Resolved',

      // --- Actions ---
      btn_escalate: '⬆ Escalate',
      btn_close: '✓ Close',
      btn_reopen: '↩ Reopen',
      btn_send: 'Send',
      reply_placeholder: 'Type agent reply...',

      // --- Chat ---
      role_user: '👤 User',
      role_agent: '🧑‍💻 Agent',
      role_ai: '🤖 AI',
      no_messages: 'No messages yet',

      // --- Quick Replies ---
      qr_hello: '👋 Hello',
      qr_solved: '✅ Solved',
      qr_checking: '⏳ Checking',
      qr_escalated: '⬆️ Escalated',
      qr_order_num: '📦 Order #',
      qr_thanks: '🙏 Thanks',

      // --- Time ---
      just_now: 'Just now',
      mins_ago: 'm ago',
      hours_ago: 'h ago',
      days_ago: 'd ago',

      // --- Reports ---
      report_overview: '📊 Ticket Overview',
      report_status_dist: '📈 Status Distribution',
      report_by_status: 'By Status',
      report_by_type: 'By Type',
      report_top_cats: '📋 Top Categories',
      report_daily: '📅 Daily Ticket Volume (Last 7 Days)',
      report_total: 'Total Tickets',
      report_open: 'Open / AI Active',
      report_escalated: 'Escalated',
      report_closed: 'Closed',
      report_ai_rate: 'AI Resolution Rate',
      report_avg_time: 'Avg Resolution Time',
      no_category_data: 'No category data',
      chart_open: 'Open',
      chart_ai: 'AI Active',
      chart_escalated: 'Escalated',
      chart_closed: 'Closed',

      // --- Logs ---
      log_all_levels: 'All Levels',
      log_info: 'ℹ️ Info',
      log_warn: '⚠️ Warning',
      log_error: '❌ Error',
      log_all_actions: 'All Actions',
      log_login_success: 'Login Success',
      log_login_failed: 'Login Failed',
      log_ticket_created: 'Ticket Created',
      log_status_changed: 'Status Changed',
      log_user_created: 'User Created',
      log_user_updated: 'User Updated',
      log_user_deleted: 'User Deleted',
      log_api_request: 'API Request',
      log_refresh: '🔄 Refresh',
      log_showing: 'Showing',
      log_logs: 'logs',
      log_select_hint: 'Select filters and click refresh',
      log_access_denied: 'Access denied or error',
      log_no_logs: 'No logs found',
      log_load_failed: 'Failed to load logs',

      // --- Admin ---
      admin_title: '👥 User Management',
      admin_back: '← Back to Dashboard',
      admin_users: 'Users',
      admin_add_user: '+ Add User',
      admin_edit_user: 'Edit User',
      admin_new_user: 'Add New User',
      admin_username: 'Username',
      admin_fullname: 'Full Name',
      admin_password: 'Password',
      admin_password_edit: 'New Password (leave empty to keep current)',
      admin_role: 'Role / Permission',
      th_user: 'User',
      th_name: 'Name',
      th_role: 'Role',
      th_status: 'Status',
      th_created: 'Created',
      th_actions: 'Actions',
      active: 'Active',
      inactive: 'Inactive',
      btn_edit: 'Edit',
      btn_activate: 'Activate',
      btn_deactivate: 'Deactivate',
      you: 'You',
      admin_no_users: 'No users found',
      admin_no_access: 'You do not have access to this page',
      confirm_toggle: 'Are you sure you want to {action} this user?',
      error_operation: 'Operation error',

      // --- Chat Pages ---
      chat_restaurant_title: 'Restaurant Support',
      chat_restaurant_subtitle: 'Restaurant Support',
      chat_driver_title: 'Support',
      chat_driver_subtitle: 'AlShrouq AI Assistant',
      chat_welcome_restaurant: 'Welcome to Restaurant Support',
      chat_welcome_restaurant_desc: 'Enter your issue details so we can help you',
      chat_welcome_driver: 'Select issue type:',
      chat_restaurant_name: 'Restaurant Name',
      chat_branch_name: 'Branch Name',
      chat_order_id: 'Order ID (optional)',
      chat_start: 'Start Support',
      chat_select_issue: 'Select Issue Type',
      chat_select_issue_desc: 'Choose the category that best describes your issue',
      chat_type_msg: 'Type your message...',
      chat_escalate: '🧑‍💻 Talk to Agent',
      chat_escalated_msg: '✅ You have been connected to a support agent. They will reach out shortly.',
      chat_ticket_escalated: '⬆️ Ticket escalated to agent',
      chat_ticket_closed: '✅ Ticket closed',
      chat_ai_hello: "Hi! I'm AlShrouq AI Support 🤖",
      chat_how_help: 'How can I help you?',
      chat_category_selected: 'Category:',
      chat_describe_issue: 'Please describe your issue in detail and I will help you.',
      chat_error: 'Sorry, something went wrong. Please try again.',
      chat_agent_reply: '🧑‍💻 Agent reply:',

      // --- Demo ---
      demo_welcome: 'Welcome to AlShrouq Support',
      demo_choose_type: 'Choose your account type so we can help you',
      demo_driver: '🚗 Driver',
      demo_restaurant: '🍽️ Restaurant',
      demo_ai_powered: 'AI Powered',
    }
  },

  /**
   * Get translation for a key
   */
  t(key) {
    const lang = this.translations[this.currentLang];
    return (lang && lang[key]) || this.translations['en'][key] || key;
  },

  /**
   * Set language and update page
   */
  setLang(lang) {
    if (lang !== 'ar' && lang !== 'en') lang = 'ar';
    this.currentLang = lang;
    localStorage.setItem('sq_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    this.translatePage();
    // Fire custom event so pages can react
    window.dispatchEvent(new CustomEvent('langChanged', { detail: { lang } }));
  },

  /**
   * Toggle between Arabic and English
   */
  toggleLang() {
    this.setLang(this.currentLang === 'ar' ? 'en' : 'ar');
  },

  /**
   * Translate all elements with data-i18n attributes
   */
  translatePage() {
    // Text content
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const val = this.t(key);
      if (val) el.textContent = val;
    });
    // Placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = this.t(key);
      if (val) el.placeholder = val;
    });
    // Title attributes
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      const val = this.t(key);
      if (val) el.title = val;
    });
    // innerHTML (for elements needing HTML like <br>)
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      const val = this.t(key);
      if (val) el.innerHTML = val;
    });
    // Update toggle buttons
    document.querySelectorAll('.lang-toggle').forEach(btn => {
      btn.textContent = this.currentLang === 'ar' ? '🌐 EN' : '🌐 عربي';
    });
  },

  /**
   * Initialize i18n — call this on page load
   */
  init() {
    document.documentElement.lang = this.currentLang;
    document.documentElement.dir = this.currentLang === 'ar' ? 'rtl' : 'ltr';
    this.translatePage();
  },

  /**
   * Helper: get status label
   */
  statusLabel(status) {
    const map = { open: 'status_open', ai_active: 'status_ai_active', escalated: 'status_escalated', closed: 'status_closed' };
    return this.t(map[status] || status);
  },

  /**
   * Helper: get type label
   */
  typeLabel(type) {
    return type === 'driver' ? this.t('type_driver') : this.t('type_restaurant');
  },

  /**
   * Helper: relative time
   */
  timeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return this.t('just_now');
    if (mins < 60) return mins + this.t('mins_ago');
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + this.t('hours_ago');
    return Math.floor(hrs / 24) + this.t('days_ago');
  },

  /**
   * Helper: role label
   */
  roleLabel(role) {
    const map = { user: 'role_user', agent: 'role_agent', assistant: 'role_ai' };
    return this.t(map[role] || role);
  },

  /**
   * Is current language RTL?
   */
  isRTL() {
    return this.currentLang === 'ar';
  }
};
