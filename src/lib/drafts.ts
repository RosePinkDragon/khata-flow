import type {DraftTemplate} from '../types/finance';

export const LENDER_DRAFT_TEMPLATES: DraftTemplate[] = [
  {
    id: 'hardship-restructure',
    title: 'EMI Restructuring / Hardship Request',
    category: 'hardship',
    summary:
      'Polite email or ticket to request temporary tenure extension or EMI restructuring without making legal claims.',
    body: `Subject: Request for Temporary Repayment Assistance — [Lender / Card Nickname]

Dear [Bank / Lender Support Team],

I am writing regarding my [Credit Card / Loan] account with [Lender Name] (held under my registered mobile number / email).

Due to a temporary change in my cash flow, I am facing difficulty meeting the current monthly payment of ₹[Current EMI/Minimum]. I want to continue repaying my dues responsibly and avoid missing payments.

Could you please let me know what structured repayment options are available, such as:
1. Converting the current outstanding into a lower-EMI tenure plan, or
2. A temporary reduction in monthly payment for [2–3] months while keeping my repayment track regular?

Please share any available options and written terms on my registered email address so I can review and confirm.

Thank you for your help.

Regards,
[Your Name]
[Registered Mobile / Email]`,
  },
  {
    id: 'delay-notice',
    title: 'Short-Term Payment Date Notice',
    category: 'restructure',
    summary:
      'Proactive note informing your lender of a specific upcoming payment date.',
    body: `Subject: Payment Date Update for [Lender / Card Nickname]

Dear [Bank / Lender Support Team],

I am writing to inform you in advance that my upcoming payment of ₹[Amount] due on [Due Date] will be delayed by [Number] days due to a salary/invoice timing gap.

I plan to pay ₹[Amount] on or before [Expected Payment Date]. Please note this update on my file and let me know if any partial payment now would help keep the account regularized.

Please confirm receipt on my registered email.

Regards,
[Your Name]
[Registered Mobile]`,
  },
  {
    id: 'recovery-reply',
    title: 'Calm Reply to Recovery Agent / Collection Call',
    category: 'recovery',
    summary:
      'Firm, respectful message requesting written communication and itemized balance details.',
    body: `Hello,

Thank you for reaching out regarding my [Lender Name] account.

I intend to resolve my dues properly, and I request that all repayment terms, settlement/restructuring offers, and itemized balance statements be sent to me in writing from the lender's official email domain.

Please also ensure all calls or messages stay within polite, standard daytime hours. Once I receive the written statement from [Lender Name], I will review it and reply with my payment plan.

Thank you,
[Your Name]`,
  },
];
