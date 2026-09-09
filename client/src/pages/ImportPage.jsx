import { useState, useRef } from 'react';
import Papa from 'papaparse';
import { FiUpload, FiFile, FiAlertTriangle, FiCheckCircle, FiX, FiDownloadCloud, FiTrash2 } from 'react-icons/fi';
import PageHeader from '../components/common/PageHeader';
import Spinner from '../components/common/Spinner';
import API from '../services/api';
import toast from 'react-hot-toast';

const VALID_STATUSES = ['AVAILABLE', 'RESERVED', 'ASSIGNED', 'UNDER_REPAIR', 'RETURNED', 'LOST', 'DISPOSED', 'TRANSFERRED_OUT'];
const VALID_CONDITIONS = ['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'DAMAGED', 'LOST'];

const ACCEPTED_COLUMNS = [
  'name',
  'description',
  'company',
  'category',
  'subcategory',
  'brand',
  'model',
  'serialNumber',
  'status',
  'condition',
  'poNumber',
  'invoiceNumber',
  'vendor',
  'purchaseDate',
  'purchasePrice',
  'currentValue',
  'currency',
  'deliveryDate',
  'warrantyStart',
  'warrantyEnd',
  'amcStart',
  'amcEnd',
  'processor',
  'ram',
  'storage',
  'os',
  'macAddress',
  'ipAddress',
  'hostname',
  'branch',
  'department',
  'storageLocation',
  'location',
  'accessories',
  'remarks',
  'assignedTo',
  'assigneeEmail',
  'assignedDate',
  'expectedReturnDate',
  'designation',
];

const TEMPLATE = `name,company,category,brand,model,serialNumber,status,condition,processor,ram,storage,os,branch,department,storageLocation,location,remarks
Dell Latitude 5540,Karncy Ventures Private Limited,Laptop,Dell,Latitude 5540,SN1234567,AVAILABLE,GOOD,Intel Core i7-1360P,16 GB,512 GB NVMe SSD,Windows 11 Pro,Bangalore,Engineering,Floor 2 Rack 3,Bangalore HQ,Imported via bulk upload
HP EliteBook 840,Karncy Ventures Private Limited,Laptop,HP,EliteBook 840,SN7654321,ASSIGNED,NEW,Intel Core i5-1335U,8 GB,256 GB SSD,Windows 11 Pro,Bangalore,Finance,Floor 1,Hyderabad HQ,Purchase approved`;

const HEADER_ALIASES = {
  'asset name': 'name',
  'asset': 'name',
  'item': 'name',
  'item name': 'name',
  'serial no': 'serialNumber',
  'serial no.': 'serialNumber',
  'serial#': 'serialNumber',
  'serial': 'serialNumber',
  's/no': 'serialNumber',
  'sno': 'serialNumber',
  'sn': 'serialNumber',
  'assignee': 'assignedTo',
  'assignee name': 'assignedTo',
  'employee name': 'assignedTo',
  'user': 'assignedTo',
  'assignee email': 'assigneeEmail',
  'employee email': 'assigneeEmail',
  'email': 'assigneeEmail',
  'company name': 'company',
  'entity': 'company',
  'organization': 'company',
  'category name': 'category',
  'asset category': 'category',
  'asset type': 'category',
  'storage location': 'storageLocation',
  'po no': 'poNumber',
  'po#': 'poNumber',
  'purchase order': 'poNumber',
  'invoice no': 'invoiceNumber',
  'invoice': 'invoiceNumber',
  'mac id': 'macAddress',
  'warranty end': 'warrantyEnd',
  'warranty expiry': 'warrantyEnd',
  'purchase date': 'purchaseDate',
  'date of purchase': 'purchaseDate',
  'purchase price': 'purchasePrice',
  'price': 'purchasePrice',
  'cost': 'purchasePrice',
  'unit cost': 'purchasePrice',
};

const normalizeHeader = (h) => {
  const trimmed = String(h || '').trim();
  const exact = ACCEPTED_COLUMNS.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (exact) return exact;

  const raw = trimmed
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();

  if (HEADER_ALIASES[raw]) return HEADER_ALIASES[raw];

  return raw
    .split(' ')
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join('');
};

export default function ImportPage() {
  const fileInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [preview, setPreview] = useState([]);
  const [columnErrors, setColumnErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const handleFile = (f) => {
    if (!f) return;
    setResult(null);
    setColumnErrors([]);
    setFile(f);
    Papa.parse(f, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: false,
      transformHeader: normalizeHeader,
      complete: (r) => {
        setHeaders(r.meta.fields || []);
        setPreview(r.data.slice(0, 10));
        setRows(r.data);
        validateColumns(r.meta.fields || []);
      },
    });
  };

  const validateColumns = (fields) => {
    const unknown = fields.filter((f) => f && !ACCEPTED_COLUMNS.includes(f));
    if (unknown.length) {
      setColumnErrors(unknown);
      toast.error(`Unknown column(s): ${unknown.join(', ')}`);
    }
  };

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'asset-import-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (!rows.length) return;
    setSubmitting(true);
    try {
      const { data } = await API.post('/assets/bulk-import', rows);
      setResult(data);
      if (data.summary.imported > 0) {
        toast.success(`Imported ${data.summary.imported} asset(s)`);
      }
      if (data.summary.failed > 0) {
        toast.error(`${data.summary.failed} row(s) failed`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setFile(null);
    setRows([]);
    setHeaders([]);
    setPreview([]);
    setColumnErrors([]);
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bulk Import Assets"
        subtitle="Upload a CSV or choose a column-mapped file to create many assets at once"
        icon={FiDownloadCloud}
        actions={
          <button
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors"
          >
            <FiDownloadCloud /> Download Template
          </button>
        }
      />

      {!result && (
        <>
          <div
            className="border-2 border-dashed border-slate-300 hover:border-indigo-400 bg-white rounded-2xl p-10 text-center transition-colors cursor-pointer"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,text/csv"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="mx-auto w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-500 mb-4">
              <FiUpload className="text-2xl" />
            </div>
            <p className="font-semibold text-slate-800">{file ? file.name : 'Click or drag & drop a CSV file'}</p>
            <p className="text-sm text-slate-400 mt-1">Supports .csv files. First row must be column headers.</p>
          </div>

          {columnErrors.length > 0 && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4 text-amber-800">
              <FiAlertTriangle className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold text-sm">Unrecognized columns will be ignored</p>
                <p className="text-sm mt-1">Valid columns: {ACCEPTED_COLUMNS.join(', ')}</p>
              </div>
            </div>
          )}

          {preview.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-slate-800">Preview — {rows.length} row(s)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Showing first 10 rows. Auto-generates asset codes & tags when blank.</p>
                </div>
                <button onClick={reset} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-rose-600">
                  <FiTrash2 /> Clear
                </button>
              </div>
              <div className="overflow-x-auto max-h-80">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                    <tr>{headers.map((h) => <th key={h} className="px-4 py-2.5 font-semibold whitespace-nowrap">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50">
                        {headers.map((h, j) => (
                          <td key={j} className="px-4 py-2.5 text-slate-600 whitespace-nowrap max-w-[200px] truncate">
                            {String(row[h] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button onClick={reset} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-xl">
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl disabled:opacity-60"
                >
                  {submitting && <Spinner size="sm" />}
                  Import {rows.length} Asset(s)
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {result && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">Import Results</h3>
            <div className="flex items-center gap-2">
              <button onClick={reset} className="px-4 py-2 text-sm text-indigo-600 hover:bg-indigo-50 rounded-xl">
                Import Another File
              </button>
              <button
                onClick={reset}
                className="px-4 py-2 text-sm text-slate-500 hover:bg-slate-100 rounded-xl"
              >
                Done
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 p-5">
            <div className="rounded-xl bg-slate-50 p-4 text-center">
              <p className="text-3xl font-extrabold text-slate-900">{result.summary.total}</p>
              <p className="text-sm text-slate-500 mt-1">Total Rows</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4 text-center">
              <p className="text-3xl font-extrabold text-emerald-600">{result.summary.imported}</p>
              <p className="text-sm text-emerald-700 mt-1">Imported</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-4 text-center">
              <p className="text-3xl font-extrabold text-rose-600">{result.summary.failed}</p>
              <p className="text-sm text-rose-700 mt-1">Failed</p>
            </div>
          </div>

          {result.errors?.length > 0 && (
            <div className="px-5 pb-5">
              <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <FiAlertTriangle className="text-amber-500" /> Failed rows
              </h4>
              <div className="max-h-64 overflow-auto rounded-xl border border-rose-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-rose-50 text-left text-xs uppercase text-rose-700">
                    <tr>
                      <th className="px-4 py-2">Row</th>
                      <th className="px-4 py-2">Name</th>
                      <th className="px-4 py-2">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100">
                    {result.errors.map((e, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2 text-slate-600">{e.row}</td>
                        <td className="px-4 py-2 text-slate-800">{e.name}</td>
                        <td className="px-4 py-2 text-rose-700">{e.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result.created?.length > 0 && (
            <div className="px-5 pb-5">
              <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <FiCheckCircle className="text-emerald-500" /> Created assets
              </h4>
              <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
                <table className="min-w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2">Name</th>
                      <th className="px-4 py-2">Asset Code</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.created.map((c, i) => (
                      <tr key={i}>
                        <td className="px-4 py-2 text-slate-800">{c.name}</td>
                        <td className="px-4 py-2 text-slate-600">{c.assetCode}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-sm text-indigo-800 flex items-start gap-3">
        <FiFile className="mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Mapping notes</p>
          <ul className="list-disc list-inside mt-1 text-indigo-700 space-y-0.5">
            <li>Required: <strong>name</strong>. Auto-generated: <strong>assetCode</strong>, <strong>tagNumber</strong>.</li>
            <li><strong>category</strong> maps to the closest KN category; unknown values fall back to &quot;Other&quot;.</li>
            <li><strong>location</strong> should match an existing Location name; otherwise it is stored as storageLocation.</li>
            <li><strong>assigneeEmail</strong> links to an existing user for assignment.</li>
            <li>Valid statuses: {VALID_STATUSES.join(', ')}. Valid conditions: {VALID_CONDITIONS.join(', ')}.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
