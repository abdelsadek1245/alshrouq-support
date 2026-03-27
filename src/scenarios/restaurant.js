const restaurantScenarios = {
  categories: [
    { id: 'order_issue', label_en: 'Order Issue', label_ar: 'مشكلة في الطلب' },
    { id: 'driver_issue', label_en: 'Driver Issue', label_ar: 'مشكلة مع المندوب' },
    { id: 'payment', label_en: 'Payment / Invoice', label_ar: 'الدفع / الفواتير' },
    { id: 'system_issue', label_en: 'System / Dashboard Issue', label_ar: 'مشكلة في النظام' },
    { id: 'menu_update', label_en: 'Menu Update', label_ar: 'تحديث القائمة' },
    { id: 'other', label_en: 'Other', label_ar: 'أخرى' }
  ],

  scripts: {
    order_issue: {
      questions: [
        'What is the issue with the order? (no driver assigned, order delayed, order cancelled unexpectedly)'
      ],
      solutions: {
        no_driver: 'We are checking driver availability in your area. During peak hours, assignment may take up to 10 minutes. If it exceeds 15 minutes, we will escalate immediately.',
        delayed: 'Please confirm the order is ready for pickup. Delays can happen due to driver availability or traffic. We will check the driver current status.',
        cancelled: 'Please provide the order ID. Cancellations can happen if the customer cancels or if no driver is available within the time limit. We will review and provide details.'
      },
      escalate_if: ['Repeated no-driver issues', 'Financial loss claimed']
    },

    driver_issue: {
      questions: [
        'What is the issue with the driver? (driver late for pickup, driver rude, driver not following instructions)'
      ],
      solutions: {
        late: 'We apologize for the delay. We will note this and review the driver performance. For urgent orders, we can try to reassign.',
        rude: 'We take this very seriously. Please provide the order ID and driver name/ID. We will investigate and take appropriate action.',
        instructions: 'Please specify what instructions were not followed. We will add notes to the driver profile and provide additional training if needed.'
      },
      escalate_if: ['Driver caused damage', 'Repeated issues with same driver']
    },

    payment: {
      questions: [
        'What is your payment concern? (missing payment, invoice discrepancy, commission question)'
      ],
      solutions: {
        missing: 'Payments are processed on the scheduled payment cycle day. Please check your statement for the current period. If still missing after the cycle, we will escalate to finance.',
        invoice: 'Please provide the specific order IDs and amounts in question. We will compare with our records and send a corrected statement within 24 hours.',
        commission: 'Commission rates are set in your contract. For questions about specific deductions, please provide the order ID and we will break down the charges.'
      },
      escalate_always: true
    },

    system_issue: {
      questions: [
        'What issue are you experiencing? (can not access dashboard, orders not showing, can not update menu)'
      ],
      solutions: {
        access: 'Try these steps:\n1. Clear your browser cache\n2. Try a different browser (Chrome recommended)\n3. Make sure your credentials are correct\n4. If using the app, update to the latest version',
        orders_not_showing: 'This could be a sync issue. Try:\n1. Refresh the page\n2. Check your internet connection\n3. Log out and log back in\nIf the issue persists, we will check the system.',
        menu: 'Menu updates can take up to 30 minutes to reflect. If changes are not showing after that:\n1. Clear cache\n2. Check that items are marked as Active\n3. Verify pricing is in the correct format'
      },
      escalate_if: ['System error codes shown', 'Data loss reported']
    },

    menu_update: {
      questions: [
        'What do you need to update? (add new items, change prices, remove items, update availability)'
      ],
      solutions: {
        add_items: 'You can add new items through your dashboard:\n1. Go to Menu Management\n2. Click "Add Item"\n3. Fill in name, price, category, and photo\n4. Click Save',
        change_prices: 'To update prices:\n1. Go to Menu Management\n2. Find the item\n3. Click Edit\n4. Update the price\n5. Click Save',
        remove: 'To remove or hide items:\n1. Go to Menu Management\n2. Find the item\n3. Toggle "Active" to off\nThis will hide it without deleting it.',
        availability: 'You can mark items as unavailable temporarily through the dashboard. This will not affect your menu permanently.'
      },
      escalate_if: ['Bulk menu changes needed', 'Special pricing setup']
    },

    other: {
      questions: ['Please describe your issue in detail.'],
      escalate_always: true
    }
  }
};

module.exports = restaurantScenarios;
