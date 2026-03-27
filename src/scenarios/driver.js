const driverScenarios = {
  categories: [
    { id: 'order_issue', label_en: 'Order Issue', label_ar: 'مشكلة في الطلب' },
    { id: 'payment', label_en: 'Payment Issue', label_ar: 'مشكلة في الدفع' },
    { id: 'app_issue', label_en: 'App / Technical Issue', label_ar: 'مشكلة تقنية في التطبيق' },
    { id: 'accident', label_en: 'Accident / Emergency', label_ar: 'حادث / طوارئ' },
    { id: 'restaurant_issue', label_en: 'Restaurant Issue', label_ar: 'مشكلة مع المطعم' },
    { id: 'customer_issue', label_en: 'Customer Issue', label_ar: 'مشكلة مع العميل' },
    { id: 'other', label_en: 'Other', label_ar: 'أخرى' }
  ],

  scripts: {
    order_issue: {
      questions: [
        'What exactly is the issue with the order? (wrong items, missing items, order cancelled, can\'t find address)'
      ],
      solutions: {
        wrong_items: 'Please take a photo of the items and confirm with the restaurant. If the restaurant confirms the mistake, return the order to the branch and a new order will be prepared.',
        missing_items: 'Contact the restaurant to confirm missing items. If confirmed, return to the branch for the missing items.',
        cancelled: 'If the order was cancelled after pickup, return items to the restaurant. You will be compensated for the trip.',
        cant_find_address: 'Try calling the customer using the number in the app. If no response after 2 attempts, wait 5 minutes then mark as "Customer Unreachable".'
      },
      escalate_if: ['Customer threatening', 'Restaurant refusing', 'Multiple failed attempts']
    },

    payment: {
      questions: [
        'What is your payment issue? (missing payment, wrong amount, bonus not received)'
      ],
      solutions: {
        missing_payment: 'Payments are processed within 24-48 hours. Please check your wallet tomorrow. If still missing, we will escalate to finance.',
        wrong_amount: 'Please provide the order ID and the expected amount. We will review and correct it within 24 hours.',
        bonus: 'Bonuses are calculated at the end of each week and paid with your next payment cycle.'
      },
      escalate_always: true
    },

    app_issue: {
      questions: [
        'What issue are you having with the app? (app crashing, can\'t accept orders, GPS not working, can\'t update status)'
      ],
      solutions: {
        crashing: 'Try these steps:\n1. Close the app completely\n2. Clear app cache (Settings > Apps > AlShrouq > Clear Cache)\n3. Restart your phone\n4. Open the app again',
        cant_accept: 'Make sure you are:\n1. Online in the app\n2. GPS is enabled\n3. Internet connection is stable\n4. App is updated to latest version',
        gps: 'Enable GPS in your phone settings:\n1. Go to Settings > Location\n2. Enable "High Accuracy" mode\n3. Restart the app',
        status: 'Try refreshing the order screen. If issue persists:\n1. Take a screenshot\n2. Close and reopen the app\n3. Try updating the status again'
      },
      escalate_if: ['Issue persists after following steps']
    },

    accident: {
      immediate_response: 'Your safety is our priority! If you are injured, please call emergency services (911/999) immediately. We are connecting you with a support agent right now.',
      escalate_always: true
    },

    restaurant_issue: {
      questions: [
        'What is the issue with the restaurant? (long wait time, restaurant closed, wrong items prepared, rude staff)'
      ],
      solutions: {
        long_wait: 'If waiting exceeds 15 minutes, you can report it in the app. If exceeds 30 minutes, you may cancel with compensation.',
        closed: 'Mark the restaurant as "Closed" in the app. The order will be automatically cancelled and you will receive compensation.',
        wrong_items: 'Take a photo and confirm with the restaurant manager. If they refuse to fix it, escalate to support.',
        rude_staff: 'We are sorry about this experience. Please note the branch name and time. Your report will be documented.'
      },
      escalate_if: ['Restaurant refusing to cooperate']
    },

    customer_issue: {
      questions: [
        'What is the issue? (customer unreachable, wrong address, customer refusing order)'
      ],
      solutions: {
        unreachable: 'Try calling the customer 2 times with a 3-minute gap. After that, wait 5 minutes at the location. If still no response, mark as "Customer Unreachable".',
        wrong_address: 'Contact the customer to get the correct address. If the new address is too far (>5km difference), escalate to support for reassignment.',
        refusing: 'If the customer refuses the order, do NOT leave the items. Return them to the restaurant and mark order as "Customer Refused".'
      },
      escalate_if: ['Customer being aggressive', 'Dispute about items']
    },

    other: {
      questions: ['Please describe your issue in detail.'],
      escalate_always: true
    }
  }
};

module.exports = driverScenarios;
