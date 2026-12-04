import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dialog,
  Box,
  TextField,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  Chip,
  InputAdornment,
} from '@mui/material';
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
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      sx={{ '& .MuiDialog-container': { alignItems: 'flex-start', pt: { xs: 4, sm: 10 } } }}
      PaperProps={{ sx: { borderRadius: 3, overflow: 'hidden', m: 2 } }}
    >
      <Box sx={{ p: 1.5, borderBottom: '1px solid #E2E8F0' }}>
        <TextField
          autoFocus
          fullWidth
          placeholder="Search asset codes, serials, employees, or pages..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={18} color="#64748B" />
              </InputAdornment>
            ),
            endAdornment: <Chip label="ESC" size="small" variant="outlined" />,
          }}
          sx={{ '& fieldset': { border: 'none' } }}
        />
      </Box>

      <List sx={{ maxHeight: 380, overflowY: 'auto', p: 1 }}>
        {assets.length > 0 && (
          <>
            <Typography variant="caption" sx={{ px: 2, py: 0.5, display: 'block', color: 'text.secondary', fontWeight: 700 }}>
              MATCHING ASSETS
            </Typography>
            {assets.map((asset) => (
              <ListItemButton key={asset.id} onClick={() => go(`/assets?inspect=${asset.id}`)} sx={{ borderRadius: 2 }}>
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <BoxIcon size={18} color="#4F46E5" />
                </ListItemIcon>
                <ListItemText
                  primary={`${asset.assetCode} · ${asset.name}`}
                  secondary={asset.assignedTo ? `Held by ${asset.assignedTo.name}` : 'In Stock'}
                  primaryTypographyProps={{ fontWeight: 600, fontSize: 14 }}
                  secondaryTypographyProps={{ fontSize: 12 }}
                />
              </ListItemButton>
            ))}
          </>
        )}

        <Typography variant="caption" sx={{ px: 2, py: 0.5, mt: 0.5, display: 'block', color: 'text.secondary', fontWeight: 700 }}>
          NAVIGATION & QUICK ACTIONS
        </Typography>
        {filteredNav.map((item) => {
          const Icon = item.icon;
          return (
            <ListItemButton key={item.path} onClick={() => go(item.path)} sx={{ borderRadius: 2 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <Icon size={18} color="#475569" />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                secondary={item.sub}
                primaryTypographyProps={{ fontWeight: 500, fontSize: 14 }}
                secondaryTypographyProps={{ fontSize: 12 }}
              />
            </ListItemButton>
          );
        })}
      </List>
    </Dialog>
  );
}
