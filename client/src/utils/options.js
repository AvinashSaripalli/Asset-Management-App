export const assetStatusOptions = [
  { value: 'AVAILABLE', label: 'Available' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'UNDER_REPAIR', label: 'Under Repair' },
  { value: 'RETURNED', label: 'Returned' },
  { value: 'LOST', label: 'Lost' },
  { value: 'DISPOSED', label: 'Disposed' },
];

export const assetConditionOptions = [
  { value: 'NEW', label: 'New' },
  { value: 'EXCELLENT', label: 'Excellent' },
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'DAMAGED', label: 'Damaged' },
  { value: 'LOST', label: 'Lost' },
];

export const savedViews = [
  { id: '', label: 'All Assets' },
  { id: 'available', label: 'Available' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'under_repair', label: 'Under Repair' },
  { id: 'recently_purchased', label: 'Recently Purchased' },
  { id: 'expiring_warranty', label: 'Expiring Warranty' },
  { id: 'my_assets', label: 'My Assets' },
  { id: 'lost', label: 'Lost' },
  { id: 'disposed', label: 'Disposed' },
];

export const roleOptions = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'MANAGER', label: 'Manager' },
  { value: 'HR', label: 'HR' },
  { value: 'IT', label: 'IT' },
  { value: 'ACCOUNTS', label: 'Accounts' },
  { value: 'VIEWER', label: 'Viewer' },
];

export const requestStatusOptions = [
  { value: 'pending_hr', label: 'Pending HR Verification' },
  { value: 'hr_verified', label: 'HR Verified' },
  { value: 'hr_rejected', label: 'Rejected by HR' },
  { value: 'it_checking', label: 'IT Inventory Check' },
  { value: 'reserve_manager_pending', label: 'Pending Manager Approval' },
  { value: 'procurement_manager_pending', label: 'Pending Manager Approval (Procurement)' },
  { value: 'manager_rejected', label: 'Rejected by Manager' },
  { value: 'accounts_pending', label: 'Accounts Processing' },
  { value: 'it_delivery_check', label: 'IT Delivery Verification' },
  { value: 'asset_registration', label: 'Asset Registration' },
  { value: 'pending_assignment', label: 'Pending IT Assignment' },
  { value: 'final_manager_pending', label: 'Pending Final Manager Approval' },
  { value: 'return_to_it', label: 'Returned to IT' },
  { value: 'employee_pending', label: 'Awaiting Employee Acceptance' },
  { value: 'accepted', label: 'Completed — Accepted' },
  { value: 'rejected', label: 'Completed — Rejected' },
  { value: 'converted_to_procurement', label: 'Converted to Procurement' },
  { value: 'closed', label: 'Completed — Closed' },
];

export const requestStatusBadge = (status) => {
  const map = {
    pending_hr: 'amber',
    hr_verified: 'sky',
    hr_rejected: 'red',
    it_checking: 'indigo',
    reserve_manager_pending: 'amber',
    procurement_manager_pending: 'amber',
    manager_rejected: 'red',
    accounts_pending: 'violet',
    it_delivery_check: 'indigo',
    asset_registration: 'indigo',
    pending_assignment: 'indigo',
    final_manager_pending: 'amber',
    return_to_it: 'slate',
    employee_pending: 'sky',
    accepted: 'emerald',
    rejected: 'red',
    converted_to_procurement: 'slate',
    closed: 'emerald',
  };
  return map[status] || 'slate';
};
