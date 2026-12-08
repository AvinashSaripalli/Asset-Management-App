export const STATUS_TONES = {
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const ASSET_STATUS_META = {
  AVAILABLE: { label: 'Available', tone: 'emerald' },
  RESERVED: { label: 'Reserved', tone: 'amber' },
  ASSIGNED: { label: 'Assigned', tone: 'sky' },
  UNDER_REPAIR: { label: 'Under Repair', tone: 'red' },
  IN_TRANSIT: { label: 'In Transit', tone: 'sky' },
  TRANSFERRED_OUT: { label: 'Transferred Out', tone: 'indigo' },
  MAINTENANCE: { label: 'Maintenance', tone: 'amber' },
  RETURNED: { label: 'Returned', tone: 'teal' },
  LOST: { label: 'Lost', tone: 'rose' },
  DISPOSED: { label: 'Disposed', tone: 'slate' },
};

export const CONDITION_STATUS_META = {
  NEW: { label: 'New', tone: 'emerald' },
  EXCELLENT: { label: 'Excellent', tone: 'emerald' },
  GOOD: { label: 'Good', tone: 'sky' },
  FAIR: { label: 'Fair', tone: 'amber' },
  DAMAGED: { label: 'Damaged', tone: 'red' },
  LOST: { label: 'Lost', tone: 'rose' },
};

export const REQUEST_STATUS_META = {
  pending_hr: { label: 'Pending HR Verification', tone: 'amber' },
  hr_verified: { label: 'HR Verified', tone: 'sky' },
  hr_rejected: { label: 'Rejected by HR', tone: 'red' },
  it_checking: { label: 'IT Inventory Check', tone: 'indigo' },
  reserve_manager_pending: { label: 'Pending Manager Approval', tone: 'amber' },
  procurement_manager_pending: { label: 'Pending Manager Approval (Procurement)', tone: 'amber' },
  manager_rejected: { label: 'Rejected by Manager', tone: 'red' },
  accounts_pending: { label: 'Accounts Processing', tone: 'violet' },
  it_delivery_check: { label: 'IT Delivery Verification', tone: 'indigo' },
  asset_registration: { label: 'Asset Registration', tone: 'emerald' },
  pending_assignment: { label: 'Pending IT Assignment', tone: 'indigo' },
  final_manager_pending: { label: 'Pending Final Manager Approval', tone: 'amber' },
  return_to_it: { label: 'Returned to IT', tone: 'slate' },
  employee_pending: { label: 'Awaiting Employee Acceptance', tone: 'sky' },
  accepted: { label: 'Completed — Accepted', tone: 'emerald' },
  rejected: { label: 'Completed — Rejected', tone: 'red' },
  converted_to_procurement: { label: 'Converted to Procurement', tone: 'indigo' },
  closed: { label: 'Completed — Closed', tone: 'emerald' },
};

export const REPAIR_STATUS_META = {
  pending_manager: { label: 'Pending Manager Approval', tone: 'amber' },
  manager_rejected: { label: 'Manager Rejected', tone: 'red' },
  pending_accounts: { label: 'Pending Accounts Approval', tone: 'violet' },
  accounts_rejected: { label: 'Accounts Rejected', tone: 'red' },
  pending_it: { label: 'Pending IT Action', tone: 'sky' },
  in_progress: { label: 'Repair In Progress', tone: 'sky' },
  completed: { label: 'Completed (Back in Service)', tone: 'emerald' },
  unrepairable: { label: 'Unrepairable (Auto-Disposed)', tone: 'rose' },
  it_rejected: { label: 'IT Rejected', tone: 'slate' },
};

export const RETURN_STATUS_META = {
  pending_it: { label: 'Pending IT Inspection', tone: 'sky' },
  pending_hr: { label: 'Pending HR Finalization', tone: 'rose' },
  completed: { label: 'Completed', tone: 'emerald' },
  rejected: { label: 'Rejected', tone: 'red' },
};

export const TRANSFER_STATUS_META = {
  pending_manager: { label: 'Pending Manager Approval', tone: 'amber' },
  manager_rejected: { label: 'Manager Rejected', tone: 'red' },
  pending_hr: { label: 'Pending HR Processing', tone: 'rose' },
  hr_rejected: { label: 'HR Rejected', tone: 'red' },
  completed: { label: 'Completed (Tag Re-issued)', tone: 'emerald' },
};

export const DISPOSAL_STATUS_META = {
  pending_manager: { label: 'Pending Manager Approval', tone: 'amber' },
  manager_rejected: { label: 'Manager Rejected', tone: 'red' },
  it_processing: { label: 'Pending IT Processing', tone: 'sky' },
  it_rejected: { label: 'IT Rejected', tone: 'red' },
  completed: { label: 'Disposed / Retired', tone: 'slate' },
};

export const PROCUREMENT_STATUS_META = {
  procurement_manager_pending: { label: 'Pending Manager Approval', tone: 'amber' },
  it_procurement_pending: { label: 'IT Purchase Setup', tone: 'sky' },
  accounts_pending: { label: 'Accounts PO & Checklist', tone: 'violet' },
  payment_approval_pending: { label: 'Pending Payment Approval', tone: 'amber' },
  payment_approved: { label: 'Payment Approved', tone: 'teal' },
  procurement_delivered: { label: 'Asset Delivered (Pending IT)', tone: 'sky' },
  it_delivery_check: { label: 'Delivery Verification', tone: 'indigo' },
  asset_registration: { label: 'Ready for Registration', tone: 'emerald' },
  closed: { label: 'Completed', tone: 'slate' },
};

export const STATUS_META = {
  ...ASSET_STATUS_META,
  ...CONDITION_STATUS_META,
  ...REQUEST_STATUS_META,
  ...REPAIR_STATUS_META,
  ...RETURN_STATUS_META,
  ...TRANSFER_STATUS_META,
  ...DISPOSAL_STATUS_META,
  ...PROCUREMENT_STATUS_META,
};

export const getStatusMeta = (status, map) => map?.[status] || STATUS_META[status] || null;