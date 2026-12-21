import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flex, Input, Modal, Tag, Typography } from 'antd';
import { Search, Box as BoxIcon, Users, LayoutDashboard, ShieldCheck, Settings, Plus, ScanBarcode, BarChart3 } from 'lucide-react';
import api from '../../services/api';

const QUICK_NAV = [
  { label: 'Overview Inbox', sub: 'Dashboard metrics & alerts', path: '/', icon: LayoutDashboard },
  { label: 'Asset Register', sub: 'Search & manage hardware inventory', path: '/assets', icon: BoxIcon },
  { label: 'Register New Asset', sub: 'Add equipment to stock', path: '/assets?new=1', icon: Plus },
  { label: 'People & Custodians', sub: 'View employee holdings & exit clearance', path: '/people', icon: Users },
  { label: 'Physical Floor Audits', sub: 'Scan room barcodes & reconcile locations', path: '/audits', icon: ScanBarcode },
  { label: 'Reports & Valuation', sub: 'Depreciation, TCO, warranties & disposals', path: '/reports', icon: BarChart3 },
  { label: 'Audit Trail', sub: 'Immutable event history', path: '/audit-log', icon: ShieldCheck },
  { label: 'System Settings', sub: 'Categories & site locations', path: '/settings', icon: Settings },
];

function ResultRow({ icon: Icon, title, sub, color = '#475569', onClick }) {
  const [hover, setHover] = useState(false);
  return (
    <Flex
      align="center"
      gap={12}
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ padding: '8px 10px', borderRadius: 8, cursor: 'pointer', background: hover ? '#F1F5F9' : 'transparent' }}
    >
      <Icon size={18} color={color} />
      <div style={{ minWidth: 0 }}>
        <Typography.Text strong style={{ display: 'block', fontSize: 14 }}>{title}</Typography.Text>
        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{sub}</Typography.Text>
      </div>
    </Flex>
  );
}

export default function CommandDialog({ open, onClose }) {
  const [query, setQuery] = useState('');
  const [assets, setAssets] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      setQuery('');
      setAssets([]);
      return;
    }
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) {
        setAssets([]);
        return;
      }
      try {
        const { data } = await api.get('/assets', { params: { search: query, limit: 5 } });
        setAssets(data.items || []);
      } catch {
        setAssets([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  const filteredNav = QUICK_NAV.filter(
    (item) =>
      item.label.toLowerCase().includes(query.toLowerCase()) ||
      item.sub.toLowerCase().includes(query.toLowerCase())
  );

  const go = (path) => {
    onClose();
    navigate(path);
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={null}
      footer={null}
      closable={false}
      width={560}
      style={{ top: 60 }}
      styles={{ body: { padding: 0 } }}
    >
      <div style={{ padding: 12, borderBottom: '1px solid #E2E8F0' }}>
        <Input
          autoFocus
          size="large"
          variant="borderless"
          placeholder="Search asset codes, serials, employees, or pages..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          prefix={<Search size={18} color="#64748B" />}
          suffix={<Tag bordered>ESC</Tag>}
        />
      </div>

      <div style={{ maxHeight: 380, overflowY: 'auto', padding: 8 }}>
        {assets.length > 0 && (
          <>
            <Typography.Text type="secondary" strong style={{ display: 'block', padding: '4px 10px', fontSize: 11 }}>
              MATCHING ASSETS
            </Typography.Text>
            {assets.map((asset) => (
              <ResultRow
                key={asset.id}
                icon={BoxIcon}
                color="#4F46E5"
                title={`${asset.assetCode} · ${asset.name}`}
                sub={asset.assignedTo ? `Held by ${asset.assignedTo.name}` : 'In Stock'}
                onClick={() => go(`/assets?inspect=${asset.id}`)}
              />
            ))}
          </>
        )}

        <Typography.Text type="secondary" strong style={{ display: 'block', padding: '8px 10px 4px', fontSize: 11 }}>
          NAVIGATION & QUICK ACTIONS
        </Typography.Text>
        {filteredNav.map((item) => (
          <ResultRow
            key={item.path}
            icon={item.icon}
            title={item.label}
            sub={item.sub}
            onClick={() => go(item.path)}
          />
        ))}
      </div>
    </Modal>
  );
}
