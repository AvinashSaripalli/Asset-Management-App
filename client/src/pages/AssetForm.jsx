import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  createAsset,
  updateAsset,
  fetchAssetById,
  fetchAssetMeta,
  fetchAssetPreview,
  clearSelected,
} from '../features/assets/assetSlice';
import { fetchCategories } from '../features/categories/categorySlice';
import { fetchLocations } from '../features/locations/locationSlice';
import Spinner from '../components/common/Spinner';
import toast from 'react-hot-toast';
import {
  FiArrowLeft, FiSave, FiBox, FiTag, FiFolder, FiMapPin, FiUser, FiCalendar, FiDollarSign,
  FiFileText, FiImage, FiCpu, FiTruck, FiShield, FiGrid, FiFilter,
} from 'react-icons/fi';
import { assetStatusOptions, assetConditionOptions } from '../utils/options';

const fieldIcon = 'text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2';
const fieldIconTextarea = 'text-slate-400 absolute left-3.5 top-4';

const TABS = [
  { id: 'basic', label: 'Basic', icon: FiBox },
  { id: 'purchase', label: 'Purchase', icon: FiTruck },
  { id: 'config', label: 'Configuration', icon: FiCpu },
  { id: 'location', label: 'Location & Status', icon: FiMapPin },
  { id: 'assignment', label: 'Assignment', icon: FiUser },
  { id: 'remarks', label: 'Remarks', icon: FiFileText },
];

const configFieldDefs = [
  { key: 'processor', label: 'Processor', placeholderKey: 'processor' },
  { key: 'ram', label: 'RAM', placeholderKey: 'ram' },
  { key: 'storage', label: 'Storage', placeholderKey: 'storage' },
  { key: 'os', label: 'Operating System', placeholderKey: 'os' },
  { key: 'macAddress', label: 'MAC Address', placeholderKey: 'macAddress' },
  { key: 'ipAddress', label: 'IP Address', placeholderKey: 'ipAddress' },
  { key: 'hostname', label: 'Hostname', placeholderKey: 'hostname' },
];

const extraFieldKeys = [
  { key: 'IMEI', configKey: 'imei' },
  { key: 'PRINTER_TYPE', configKey: 'printerType' },
  { key: 'SCREEN_SIZE', configKey: 'screenSize' },
  { key: 'CAPACITY', configKey: 'capacity' },
  { key: 'PORT_COUNT', configKey: 'portCount' },
];

const inputCls = 'input pl-10';
const rawInputCls = 'input pl-10';
const plainInput = 'input pl-10';

const currencyOptions = ['INR', 'USD', 'EUR', 'GBP'];

export default function AssetForm() {
  const { id } = useParams();
  const location = useLocation();
  const isEdit = Boolean(id);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { categories, loading: catLoading } = useSelector((state) => state.categories);
  const { locations, loading: locLoading } = useSelector((state) => state.locations);
  const { selectedAsset, loading, meta } = useSelector((state) => state.assets);

  const defaultForm = {
    name: '',
    description: '',
    company: '',
    categoryId: '',
    categoryName: '',
    subcategory: '',
    brand: '',
    model: '',
    serialNumber: '',
    status: 'AVAILABLE',
    condition: 'NEW',
    assignedTo: '',
    assigneeName: '',
    assigneeId: '',
    department: '',
    designation: '',
    assignedDate: '',
    expectedReturnDate: '',
    locationId: '',
    branch: '',
    departmentGroup: '',
    storageLocation: '',
    purchaseDate: '',
    purchasePrice: '',
    currentValue: '',
    currency: 'INR',
    poNumber: '',
    invoiceNumber: '',
    vendor: '',
    deliveryDate: '',
    warrantyStart: '',
    warrantyEnd: '',
    amcStart: '',
    amcEnd: '',
    processor: '',
    ram: '',
    storage: '',
    os: '',
    macAddress: '',
    ipAddress: '',
    hostname: '',
    accessories: '',
    remarks: '',
    imei: '',
    printerType: '',
    screenSize: '',
    capacity: '',
    portCount: '',
  };

  const [formData, setFormData] = useState(defaultForm);
  const [activeTab, setActiveTab] = useState('basic');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewIds, setPreviewIds] = useState({ assetCode: '', tagNumber: '' });
  const [generating, setGenerating] = useState(false);
  const [isAssignmentTracked, setIsAssignmentTracked] = useState(false);
  const [tagRegenerated, setTagRegenerated] = useState(false);

  useEffect(() => {
    dispatch(fetchCategories());
    dispatch(fetchLocations());
    dispatch(fetchAssetMeta());
    if (isEdit) {
      dispatch(fetchAssetById(id));
    }
    return () => {
      dispatch(clearSelected());
    };
  }, [dispatch, id, isEdit]);

  const buildSpecs = () => {
    const specs = {};
    extraFieldKeys.forEach(({ configKey }) => {
      if (formData[configKey]) specs[configKey.toUpperCase()] = formData[configKey];
    });
    if (formData.serialNumber && !specs.SERIAL_NO) specs.SERIAL_NO = formData.serialNumber;
    return Object.keys(specs).length ? specs : null;
  };

  const fillEditState = useCallback(
    (asset) => {
      const specs = asset.specs || {};
      const pre = extraFieldKeys.reduce((acc, { configKey }) => {
        acc[configKey] = specs[configKey.toUpperCase()] || '';
        return acc;
      }, {});
      const current = Array.isArray(asset.assignments)
        ? asset.assignments.find((a) => a.isCurrent)
        : null;
      setFormData({
        name: asset.name || '',
        description: asset.description || '',
        company: asset.company || '',
        categoryId: asset.categoryId || '',
        categoryName: asset.category?.name || '',
        subcategory: asset.subcategory || '',
        brand: asset.brand || '',
        model: asset.model || '',
        serialNumber: asset.serialNumber || '',
        status: asset.status || 'AVAILABLE',
        condition: asset.condition || 'NEW',
        assignedTo: asset.assignedTo || '',
        assigneeId: current?.assigneeId || '',
        assigneeName: current?.assigneeName || '',
        department: current?.department || '',
        designation: current?.designation || '',
        assignedDate: current?.assignedDate ? current.assignedDate.slice(0, 10) : '',
        expectedReturnDate: current?.expectedReturnDate
          ? current.expectedReturnDate.slice(0, 10)
          : '',
        locationId: asset.locationId || '',
        branch: asset.branch || '',
        departmentGroup: asset.department || '',
        storageLocation: asset.storageLocation || '',
        purchaseDate: asset.purchaseDate ? asset.purchaseDate.slice(0, 10) : '',
        purchasePrice: asset.purchasePrice ?? '',
        currentValue: asset.currentValue ?? asset.purchasePrice ?? '',
        currency: asset.currency || 'INR',
        poNumber: asset.poNumber || '',
        invoiceNumber: asset.invoiceNumber || '',
        vendor: asset.vendor || '',
        deliveryDate: asset.deliveryDate ? asset.deliveryDate.slice(0, 10) : '',
        warrantyStart: asset.warrantyStart ? asset.warrantyStart.slice(0, 10) : '',
        warrantyEnd: asset.warrantyEnd ? asset.warrantyEnd.slice(0, 10) : '',
        amcStart: asset.amcStart ? asset.amcStart.slice(0, 10) : '',
        amcEnd: asset.amcEnd ? asset.amcEnd.slice(0, 10) : '',
        processor: asset.processor || '',
        ram: asset.ram || '',
        storage: asset.storage || '',
        os: asset.os || '',
        macAddress: asset.macAddress || '',
        ipAddress: asset.ipAddress || '',
        hostname: asset.hostname || '',
        accessories: Array.isArray(asset.accessories) ? asset.accessories.join(', ') : '',
        remarks: asset.remarks || '',
        ...pre,
      });
      setIsAssignmentTracked(Boolean(current));
      if (asset.imageUrl) setPreview(asset.imageUrl);
    },
    []
  );

  useEffect(() => {
    if (isEdit && selectedAsset) {
      fillEditState(selectedAsset);
    }
  }, [isEdit, selectedAsset, fillEditState]);

  const selectedCategory = useMemo(() => {
    const exact = categories.find((c) => c.id === formData.categoryId);
    if (exact) return exact.name;
    return formData.categoryName || '';
  }, [categories, formData.categoryId, formData.categoryName]);

  const categoryFields = useMemo(() => {
    if (!meta) return { configGroup: 'none', config: [], extra: [] };
    const cat = selectedCategory || 'Other';
    return meta.fieldGroups
      ? (meta.fieldGroups[cat] ?? meta.fieldGroups.none)
      : { configGroup: 'none', config: [], extra: [] };
  }, [meta, selectedCategory]);

  const previewConfig = useMemo(() => {
    if (!meta) return [];
    return configFieldDefs.filter(
      (def) => !categoryFields.config || categoryFields.config.includes(def.key.toUpperCase())
    );
  }, [meta, categoryFields]);

  const previewExtra = useMemo(() => {
    if (!meta) return [];
    const extraKeys = categoryFields.extra || [];
    return extraFieldKeys.filter((f) => extraKeys.includes(f.key));
  }, [meta, categoryFields]);

  const companies = meta?.companies || [];
  const categoryList = meta?.categoryList || [];
  const placeholders = meta?.placeholders || {};

  const refreshPreview = useCallback(async () => {
    setGenerating(true);
    try {
      const { company, categoryName } = formData;
      const res = await dispatch(fetchAssetPreview({ company, category: categoryName }));
      if (fetchAssetPreview.fulfilled.match(res)) {
        const slug =
          res.payload.assetCode.split('-')[0] +
          '-' +
          res.payload.assetCode.split('-')[1] +
          '-LRG'; // reserved for generated codes
        void slug;
        setPreviewIds({ assetCode: res.payload.assetCode, tagNumber: res.payload.tagNumber });
        setPreview((p) => p || null);
      }
    } finally {
      setGenerating(false);
    }
  }, [dispatch, formData]);

  useEffect(() => {
    if (!isEdit && !generating) {
      const t = setTimeout(refreshPreview, 350);
      return () => clearTimeout(t);
    }
  }, [formData.company, formData.categoryName, selectedCategory]); // eslint-disable-line

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      setPreview(URL.createObjectURL(file));
    }
  };

  const handleCategorySelect = (e) => {
    setFormData((prev) => ({
      ...prev,
      categoryId: e.target.value,
      categoryName: e.target.value
        ? categories.find((c) => c.id === e.target.value)?.name || ''
        : '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) {
      toast.error('Asset name is required');
      return;
    }

    const specs = buildSpecs();
    const payload = {
      name: formData.name,
      description: formData.description,
      company: formData.company,
      categoryId: formData.categoryId,
      categoryName: formData.categoryName,
      subcategory: formData.subcategory,
      brand: formData.brand,
      model: formData.model,
      serialNumber: formData.serialNumber,
      status: formData.status,
      condition: formData.condition,
      locationId: formData.locationId,
      branch: formData.branch,
      department: formData.departmentGroup,
      storageLocation: formData.storageLocation,
      purchaseDate: formData.purchaseDate,
      purchasePrice: formData.purchasePrice,
      currentValue: formData.currentValue,
      currency: formData.currency,
      poNumber: formData.poNumber,
      invoiceNumber: formData.invoiceNumber,
      vendor: formData.vendor,
      deliveryDate: formData.deliveryDate,
      warrantyStart: formData.warrantyStart,
      warrantyEnd: formData.warrantyEnd,
      amcStart: formData.amcStart,
      amcEnd: formData.amcEnd,
      processor: formData.processor,
      ram: formData.ram,
      storage: formData.storage,
      os: formData.os,
      macAddress: formData.macAddress,
      ipAddress: formData.ipAddress,
      hostname: formData.hostname,
      accessories: formData.accessories,
      remarks: formData.remarks,
      specs,
    };

    if (isAssignmentTracked) {
      payload.assignedTo = formData.assigneeName;
      payload.assigneeId = formData.assigneeId || undefined;
      payload.designation = formData.designation;
      payload.assignedDate = formData.assignedDate;
      payload.expectedReturnDate = formData.expectedReturnDate;
      payload.department = formData.departmentGroup || formData.department;
    } else if (formData.assignedTo) {
      payload.assignedTo = formData.assignedTo;
    }

    const formPayload = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== '' && value !== null && value !== undefined) {
        if (key === 'specs' && typeof value === 'object') {
          formPayload.append(key, JSON.stringify(value));
        } else {
          formPayload.append(key, value);
        }
      }
    });
    if (isEdit && tagRegenerated) formPayload.append('regenerateTag', 'true');
    if (image) {
      formPayload.append('image', image);
    }

    let result;
    if (isEdit) {
      result = await dispatch(updateAsset({ id, data: formPayload }));
    } else {
      result = await dispatch(createAsset(formPayload));
    }

    if (createAsset.fulfilled.match(result) || updateAsset.fulfilled.match(result)) {
      toast.success(isEdit ? 'Asset updated' : 'Asset created');
      navigate('/assets');
    } else {
      toast.error(result.payload || 'Failed to save asset');
    }
  };

  if (loading || catLoading || locLoading) {
    return (
      <div className="h-[70vh] flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const renderConfigFields = () =>
    previewConfig.map((def) => (
      <div key={def.key}>
        <label className="label">{def.label}</label>
        <div className="relative">
          <FiCpu className={fieldIcon} />
          <input
            type="text"
            name={def.key}
            value={formData[def.key]}
            onChange={handleChange}
            className={inputCls}
            placeholder={placeholders[def.placeholderKey] || ''}
          />
        </div>
      </div>
    ));

  const renderExtraFields = () =>
    previewExtra.map((f) => (
      <div key={f.configKey}>
        <label className="label">{meta?.extraFields[f.key] || f.key}</label>
        <input
          type="text"
          name={f.configKey}
          value={formData[f.configKey]}
          onChange={handleChange}
          className={plainInput}
          placeholder={placeholders[f.key] || ''}
          readOnly
        />
      </div>
    ));

  const showConfig = !categoryFields.config || categoryFields.config.length > 0;

  return (
    <div className="max-w-4xl mx-auto">
      <Link
        to="/assets"
        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-600 transition-colors mb-4"
      >
        <FiArrowLeft /> Back to Assets
      </Link>

      <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mb-6">
        {isEdit ? 'Edit Asset' : 'Add New Asset'}
      </h1>

      {!isEdit && (
        <div className="card p-4 mb-4 bg-gradient-to-br from-indigo-50 to-violet-50 border-indigo-100">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2 text-slate-700">
              <FiTag className="text-indigo-500" />
              <span className="text-slate-400 font-medium">Asset ID:</span>
              <span className="font-mono font-semibold">{generating ? '…' : previewIds.assetCode || '—'}</span>
            </div>
            <div className="flex items-center gap-2 text-slate-700">
              <FiTag className="text-violet-500" />
              <span className="text-slate-400 font-medium">Asset Tag:</span>
              <span className="font-mono font-semibold">{generating ? '…' : previewIds.tagNumber || '—'}</span>
            </div>
            <span className="text-xs text-slate-400 ml-auto">Auto-generated from company &amp; category</span>
          </div>
        </div>
      )}

      <div className="flex gap-2 flex-wrap mb-5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`tab ${activeTab === tab.id ? 'tab-active' : ''}`}
          >
            <tab.icon className="text-sm" />
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="card p-6 md:p-8">
        {activeTab === 'basic' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label">Asset Name *</label>
              <div className="relative">
                <FiBox className={`${fieldIcon} text-base`} />
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className={inputCls}
                  placeholder={placeholders.name || 'e.g. Dell Latitude 5540 Laptop'}
                  required
                />
              </div>
            </div>

            <div>
              <label className="label">Company</label>
              <div className="relative">
                <FiGrid className={fieldIcon} />
                <select
                  name="company"
                  value={formData.company}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="">Select company</option>
                  {companies.map((c) => (
                    <option key={c.code} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Category</label>
              <div className="relative">
                <FiFolder className={fieldIcon} />
                <select
                  name="categoryId"
                  value={formData.categoryId}
                  onChange={handleCategorySelect}
                  className={inputCls}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Subcategory</label>
              <input
                type="text"
                name="subcategory"
                value={formData.subcategory}
                onChange={handleChange}
                className={plainInput}
                placeholder={placeholders.subcategory || ''}
              />
            </div>

            <div>
              <label className="label">Brand</label>
              <input
                type="text"
                name="brand"
                value={formData.brand}
                onChange={handleChange}
                className={plainInput}
                placeholder={placeholders.brand || ''}
              />
            </div>

            <div>
              <label className="label">Model</label>
              <input
                type="text"
                name="model"
                value={formData.model}
                onChange={handleChange}
                className={plainInput}
                placeholder={placeholders.model || ''}
              />
            </div>

            <div>
              <label className="label">Serial Number</label>
              <input
                type="text"
                name="serialNumber"
                value={formData.serialNumber}
                onChange={handleChange}
                className={plainInput}
                placeholder={placeholders.serialNumber || ''}
              />
            </div>

            <div>
              <label className="label">Condition</label>
              <select name="condition" value={formData.condition} onChange={handleChange} className={rawInputCls}>
                {assetConditionOptions.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="label">Description</label>
              <div className="relative">
                <FiFileText className={fieldIconTextarea} />
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  className={inputCls}
                  rows="3"
                  placeholder="Add any additional details about this asset..."
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="label">Asset Image</label>
              <div className="flex items-center gap-5">
                <div className="w-24 h-24 bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0">
                  {preview ? (
                    <img src={preview} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <FiImage className="text-2xl text-slate-300" />
                  )}
                </div>
                <div className="flex-1">
                  <label className="btn-secondary w-full cursor-pointer !py-3">
                    <FiImage className="text-base" />
                    {preview ? 'Change image' : 'Upload image'}
                    <input
                      type="file"
                      onChange={handleImageChange}
                      accept="image/*"
                      className="hidden"
                    />
                  </label>
                  <p className="text-xs text-slate-400 mt-1.5">PNG, JPG, GIF up to 5MB</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'purchase' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label">Purchase Date</label>
              <div className="relative">
                <FiCalendar className={fieldIcon} />
                <input
                  type="date"
                  name="purchaseDate"
                  value={formData.purchaseDate}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="label">Purchase Price</label>
              <div className="relative">
                <FiDollarSign className={fieldIcon} />
                <input
                  type="number"
                  name="purchasePrice"
                  value={formData.purchasePrice}
                  onChange={handleChange}
                  className={inputCls}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>
            </div>
            <div>
              <label className="label">Current Value</label>
              <div className="relative">
                <FiDollarSign className={fieldIcon} />
                <input
                  type="number"
                  name="currentValue"
                  value={formData.currentValue}
                  onChange={handleChange}
                  className={inputCls}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>
            </div>
            <div>
              <label className="label">Currency</label>
              <select name="currency" value={formData.currency} onChange={handleChange} className={rawInputCls}>
                {currencyOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">PO Number</label>
              <input
                type="text"
                name="poNumber"
                value={formData.poNumber}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. PO-2026-0042"
              />
            </div>
            <div>
              <label className="label">Invoice Number</label>
              <input
                type="text"
                name="invoiceNumber"
                value={formData.invoiceNumber}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. INV-88912"
              />
            </div>
            <div>
              <label className="label">Vendor / Supplier</label>
              <input
                type="text"
                name="vendor"
                value={formData.vendor}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. Dell India Pvt Ltd"
              />
            </div>
            <div>
              <label className="label">Delivery Date</label>
              <div className="relative">
                <FiCalendar className={fieldIcon} />
                <input
                  type="date"
                  name="deliveryDate"
                  value={formData.deliveryDate}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="label">Warranty Start</label>
              <div className="relative">
                <FiShield className={fieldIcon} />
                <input
                  type="date"
                  name="warrantyStart"
                  value={formData.warrantyStart}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="label">Warranty End</label>
              <div className="relative">
                <FiShield className={fieldIcon} />
                <input
                  type="date"
                  name="warrantyEnd"
                  value={formData.warrantyEnd}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="label">AMC Start</label>
              <div className="relative">
                <FiCalendar className={fieldIcon} />
                <input
                  type="date"
                  name="amcStart"
                  value={formData.amcStart}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="label">AMC End</label>
              <div className="relative">
                <FiCalendar className={fieldIcon} />
                <input
                  type="date"
                  name="amcEnd"
                  value={formData.amcEnd}
                  onChange={handleChange}
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'config' && (
          <div className="space-y-6">
            {showConfig && previewConfig.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Hardware / System Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {renderConfigFields()}
                </div>
              </div>
            )}

            {previewExtra.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Category-Specific Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {renderExtraFields()}
                </div>
              </div>
            )}

            {!showConfig && previewExtra.length === 0 && (
              <div className="text-center py-10 text-slate-400">
                <FiCpu className="text-3xl mx-auto mb-3 text-slate-200" />
                <p className="text-sm">
                  No configuration fields for the selected category. Choose Laptop, Desktop, Server, Mobile, Printer, TV, Network gear, etc.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'location' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label">Location</label>
              <div className="relative">
                <FiMapPin className={fieldIcon} />
                <select
                  name="locationId"
                  value={formData.locationId}
                  onChange={handleChange}
                  className={inputCls}
                >
                  <option value="">Select location</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Branch</label>
              <input
                type="text"
                name="branch"
                value={formData.branch}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. Hyderabad, Bengaluru"
              />
            </div>
            <div>
              <label className="label">Department</label>
              <input
                type="text"
                name="departmentGroup"
                value={formData.departmentGroup}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. IT, Finance, Sales"
              />
            </div>
            <div>
              <label className="label">Storage Location</label>
              <input
                type="text"
                name="storageLocation"
                value={formData.storageLocation}
                onChange={handleChange}
                className={plainInput}
                placeholder="e.g. Rack B-3, Cabinet 12"
              />
            </div>
            <div>
              <label className="label">Status</label>
              <div className="relative">
                <FiFilter className={fieldIcon} />
                <select name="status" value={formData.status} onChange={handleChange} className={inputCls}>
                  {assetStatusOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'assignment' && (
          <div className="space-y-5">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={isAssignmentTracked}
                onChange={(e) => setIsAssignmentTracked(e.target.checked)}
                className="w-4 h-4 text-indigo-600 rounded"
              />
              <span className="text-sm font-medium text-slate-700">
                Track assignment (creates an assignment record with history)
              </span>
            </label>

            {isAssignmentTracked ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="label">Assignee Name</label>
                  <div className="relative">
                    <FiUser className={fieldIcon} />
                    <input
                      type="text"
                      name="assigneeName"
                      value={formData.assigneeName}
                      onChange={handleChange}
                      className={inputCls}
                      placeholder="e.g. Ravi Kumar"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Department</label>
                  <input
                    type="text"
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    className={plainInput}
                    placeholder="e.g. IT"
                  />
                </div>
                <div>
                  <label className="label">Designation</label>
                  <input
                    type="text"
                    name="designation"
                    value={formData.designation}
                    onChange={handleChange}
                    className={plainInput}
                    placeholder="e.g. System Engineer"
                  />
                </div>
                <div>
                  <label className="label">Assigned Date</label>
                  <div className="relative">
                    <FiCalendar className={fieldIcon} />
                    <input
                      type="date"
                      name="assignedDate"
                      value={formData.assignedDate}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Expected Return Date</label>
                  <div className="relative">
                    <FiCalendar className={fieldIcon} />
                    <input
                      type="date"
                      name="expectedReturnDate"
                      value={formData.expectedReturnDate}
                      onChange={handleChange}
                      className={inputCls}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label className="label">Assigned To (free text)</label>
                <div className="relative">
                  <FiUser className={fieldIcon} />
                  <input
                    type="text"
                    name="assignedTo"
                    value={formData.assignedTo}
                    onChange={handleChange}
                    className={inputCls}
                    placeholder="e.g. John Doe"
                  />
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Free-text assignee without a tracked assignment record.
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'remarks' && (
          <div className="space-y-5">
            <div>
              <label className="label">Accessories</label>
              <textarea
                name="accessories"
                value={formData.accessories}
                onChange={handleChange}
                className="input"
                rows="3"
                placeholder="Comma or newline separated, e.g. Laptop Bag, Adapter, Mouse"
              />
            </div>
            <div>
              <label className="label">Remarks</label>
              <textarea
                name="remarks"
                value={formData.remarks}
                onChange={handleChange}
                className="input"
                rows="4"
                placeholder="Any additional notes about this asset..."
              />
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-6 mt-6 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              const idx = TABS.findIndex((t) => t.id === activeTab);
              if (idx > 0) setActiveTab(TABS[idx - 1].id);
            }}
            disabled={activeTab === TABS[0].id}
            className="btn-secondary disabled:opacity-40"
          >
            ← Previous
          </button>
          <div className="flex items-center gap-3">
            <Link to="/assets" className="btn-secondary">Cancel</Link>
            <button
              type="button"
              onClick={() => {
                const idx = TABS.findIndex((t) => t.id === activeTab);
                if (idx < TABS.length - 1) {
                  setActiveTab(TABS[idx + 1].id);
                } else {
                  setActiveTab('purchase');
                }
              }}
              className="btn-secondary"
            >
              Next →
            </button>
            <button type="submit" className="btn-primary">
              <FiSave className="text-base" /> {isEdit ? 'Update Asset' : 'Create Asset'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}