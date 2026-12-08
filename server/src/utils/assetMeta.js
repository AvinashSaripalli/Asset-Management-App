export const COMPANY_CODES = {
  'KN Advisors Private Limited': 'KNPL',
  'Karncy Ventures Private Limited': 'KVPL',
  'KN Advisors Private Limited - Hyderabad': 'KNPL-HYD',
  'KN Advisors Private Limited - Hanuman Junction': 'KNPL-HJ',
  'KN Advisors Private Limited - Vizag': 'KNPL-VZG',
  'Aaroghya Distribution Private Limited': 'ADPL',
  'Streamalgo Private Limited': 'SAPL',
  'Aplus Search Private Limited': 'ASPL',
  'Sree J A & Associaties': 'SJAA',
};

export const COMPANY_LIST = Object.entries(COMPANY_CODES).map(([name, code]) => ({ name, code }));

export const CATEGORY_CODES = {
  Laptop: 'LT',
  Desktop: 'DT',
  Mobile: 'MB',
  Printer: 'PR',
  Monitor: 'MN',
  TV: 'TV',
  Tablet: 'TB',
  Server: 'SV',
  Keyboard: 'KB',
  Mouse: 'MS',
  Webcam: 'WC',
  Headset: 'HS',
  'Docking Station': 'DK',
  UPS: 'UP',
  'External HDD/SSD': 'ES',
  'Network Switch': 'SW',
  Router: 'RT',
  Firewall: 'FW',
  'Access Point': 'AP',
  Modem: 'MD',
  'Network Rack': 'RK',
  'Patch Panel': 'PP',
  Other: 'OT',
};

export const CATEGORY_LIST = Object.keys(CATEGORY_CODES);

export const STATUS_LIST = ['AVAILABLE', 'RESERVED', 'ASSIGNED', 'UNDER_REPAIR', 'RETURNED', 'LOST', 'DISPOSED'];

export const CONDITION_LIST = ['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'LOST'];

export const FIELD_GROUPS = {
  compute: ['processor', 'ram', 'storage', 'os', 'macAddress', 'ipAddress', 'hostname'],
  mobile: ['os', 'ram', 'storage'],
  network: ['ipAddress', 'macAddress', 'hostname'],
  none: [],
};

export const EXTRA_FIELDS = {
  IMEI: 'IMEI Number',
  PRINTER_TYPE: 'Printer Type (Laser / Inkjet / Dot Matrix)',
  SCREEN_SIZE: 'Screen Size (inches)',
  CAPACITY: 'Storage Capacity',
  PORT_COUNT: 'Number of Ports',
};

const COMPUTE = ['PROCESSOR', 'RAM', 'STORAGE', 'OS', 'MAC_ADDRESS', 'IP_ADDRESS', 'HOSTNAME'];
const MOBILE = ['OS', 'RAM', 'STORAGE'];
const NETWORK = ['IP_ADDRESS', 'MAC_ADDRESS', 'HOSTNAME'];

export function getCompanyCode(companyName) {
  if (!companyName) return 'KNPL';
  const trimmed = String(companyName).trim();
  const codes = Object.values(COMPANY_CODES);
  const matchedCode = codes.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (matchedCode) return matchedCode;
  if (trimmed.toUpperCase() === 'KNPL') return 'KNPL';

  if (COMPANY_CODES[trimmed]) return COMPANY_CODES[trimmed];
  const foundEntry = Object.entries(COMPANY_CODES).find(
    ([name]) => name.toLowerCase() === trimmed.toLowerCase() || name.toLowerCase().includes(trimmed.toLowerCase())
  );
  if (foundEntry) return foundEntry[1];

  return 'KNPL';
}

export function getCategoryCode(category) {
  return CATEGORY_CODES[category] || 'OT';
}

export function normalizeCategory(category) {
  const exact = CATEGORY_LIST.find((c) => c.toLowerCase() === String(category || '').toLowerCase());
  return exact || category || 'Other';
}

export function getCategoryFields(category) {
  const cat = normalizeCategory(category);
  const fields = {
    configGroup: 'none',
    config: [],
    extra: [],
  };

  switch (cat) {
    case 'Laptop':
    case 'Desktop':
    case 'Server':
      fields.configGroup = 'compute';
      fields.config = COMPUTE;
      break;
    case 'Tablet':
      fields.configGroup = 'compute';
      fields.config = MOBILE;
      break;
    case 'Mobile':
      fields.configGroup = 'compute';
      fields.config = MOBILE;
      fields.extra = ['IMEI'];
      break;
    case 'Network Switch':
    case 'Router':
      fields.configGroup = 'network';
      fields.config = NETWORK;
      break;
    case 'Firewall':
    case 'Access Point':
    case 'Modem':
      fields.configGroup = 'network';
      fields.config = ['IP_ADDRESS', 'MAC_ADDRESS'];
      break;
    case 'Printer':
      fields.extra = ['PRINTER_TYPE'];
      break;
    case 'Monitor':
    case 'TV':
      fields.extra = ['SCREEN_SIZE'];
      break;
    case 'External HDD/SSD':
      fields.extra = ['CAPACITY'];
      break;
    case 'Network Rack':
    case 'Patch Panel':
      fields.extra = ['PORT_COUNT'];
      break;
    default:
      fields.configGroup = 'none';
      fields.config = [];
      fields.extra = [];
      break;
  }

  return fields;
}

export const PLACEHOLDERS = {
  name: 'e.g. Dell Latitude 5540 Laptop',
  subcategory: 'e.g. Business Laptop',
  brand: 'e.g. Dell',
  model: 'e.g. Latitude 5540',
  serialNumber: 'e.g. ABC1234567',
  IMEI: 'e.g. 353456789012345',
  PRINTER_TYPE: 'e.g. Laser, Inkjet',
  SCREEN_SIZE: 'e.g. 27 inch',
  CAPACITY: 'e.g. 1TB, 512GB',
  PORT_COUNT: 'e.g. 24, 48',
  processor: 'e.g. Intel Core i7-1360P, AMD Ryzen 7',
  ram: 'e.g. 8 GB, 16 GB, 32 GB DDR5',
  storage: 'e.g. 256 GB SSD, 512 GB NVMe SSD',
  os: 'e.g. Windows 11 Pro, Ubuntu 22.04',
  macAddress: 'e.g. AA:BB:CC:DD:EE:FF',
  ipAddress: 'e.g. 192.168.1.100',
  hostname: 'e.g. DESKTOP-ABC123',
};

export function assetMeta() {
  return {
    companies: COMPANY_LIST,
    categoryList: CATEGORY_LIST,
    categoryCodes: CATEGORY_CODES,
    statuses: STATUS_LIST,
    conditions: CONDITION_LIST,
    fieldGroups: FIELD_GROUPS,
    extraFields: EXTRA_FIELDS,
    placeholders: PLACEHOLDERS,
  };
}