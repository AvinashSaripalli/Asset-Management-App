import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  Flex,
  Grid,
  Input,
  Modal,
  Progress,
  Select,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { ArrowLeft, Cpu, Download, HardDrive, KeyRound, Link2, Monitor, Package, RefreshCw, Search, Shield, ShieldOff, Unlink, Wifi } from 'lucide-react';
import api from '../services/api';
import { downloadAgentExe, downloadAgentMsi, getAgentDevice, linkAgentDeviceAsset, listAgentDevices, listAgentEnrollments, revokeAgentDevice, unlinkAgentDeviceAsset } from '../services/agentApi';
import { useAuth } from '../context/AuthContext';
import { PERMISSIONS, can } from '../permissions';

import { DataTable, EmptyState, KV, PageHeader, SavedViewsBar, Section, StatCard, StatGrid, TablePager } from '../components/ui';
import SoftwareComplianceSection from '../components/devices/SoftwareComplianceSection';
import { ago, fmtDate, fmtDateTime as fmt, gb as bytesGb, pct, yn } from '../utils/format';
import useSavedViews from '../hooks/useSavedViews';
import useClientPagination from '../hooks/useClientPagination';


const CHASSIS_TYPES = { 3: 'Desktop', 4: 'Low-profile desktop', 5: 'Pizza box', 6: 'Mini tower', 7: 'Tower', 8: 'Portable', 9: 'Laptop', 10: 'Notebook', 11: 'Handheld', 12: 'Docking station', 13: 'All-in-one', 14: 'Sub-notebook', 15: 'Space-saving', 16: 'Lunch box', 17: 'Main system chassis', 23: 'Rack mount', 30: 'Tablet', 31: 'Convertible', 32: 'Detachable' };
function chassisLabel(v) {
  if (!v) return '-';
  const parts = String(v).split(/[,; ]+/).filter(Boolean).map((n) => CHASSIS_TYPES[Number(n)] || `Type ${n}`);
  return parts.join(', ') || '-';
}

const BATTERY_STATUS = { 1: 'Discharging', 2: 'AC power', 3: 'Fully charged', 4: 'Low', 5: 'Critical', 6: 'Charging', 7: 'Charging (high)', 8: 'Charging (low)', 9: 'Charging (critical)', 11: 'Partially charged' };
function batteryLabel(status) { return BATTERY_STATUS[Number(status)] || (status == null ? '-' : `Status ${status}`); }

const MONO = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 };
const autoGrid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 };

function AssetLinkDialog({ open, device, onClose, onSave, saving, error }) {
  const [options, setOptions] = useState([]);
  const [search, setSearch] = useState('');
  const [value, setValue] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setLoading(true);
    api.get('/assets', { params: { search, limit: 25 } })
      .then((r) => { if (!cancelled) setOptions(r.data?.items || []); })
      .catch(() => { if (!cancelled) setOptions([]); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open, search]);

  useEffect(() => { if (open) { setValue(null); setSearch(''); } }, [open]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`Link asset to ${device?.hostname || 'device'}`}
      okText={saving ? 'Linking...' : 'Link asset'}
      cancelText="Cancel"
      confirmLoading={saving}
      okButtonProps={{ disabled: !value || saving }}
      onOk={() => onSave(value.id)}
    >
      <Flex vertical gap={12} style={{ marginTop: 8 }}>
        <Select
          showSearch
          filterOption={false}
          value={value?.id}
          onChange={(id) => setValue(options.find((o) => o.id === id) || null)}
          onSearch={setSearch}
          loading={loading}
          placeholder="Search assets (code, name, serial...)"
          notFoundContent={loading ? 'Searching...' : 'No assets found'}
          options={options.map((o) => ({ value: o.id, label: `${o.assetCode} - ${o.name}${o.serialNumber ? ` (${o.serialNumber})` : ''}` }))}
        />
        {device?.asset && <Typography.Text type="secondary" style={{ fontSize: 12 }}>Currently linked: {device.asset.assetCode} - {device.asset.name}</Typography.Text>}
        {error && <Alert type="error" showIcon message={error} />}
      </Flex>
    </Modal>
  );
}

function DeviceDetails({ device, snapshot, canManage, onBack, onRevoke, revoking, onLink, onUnlink, linking }) {
  const [tab, setTab] = useState(0);
  const inv = snapshot?.payload || {};
  const cpu = inv.cpu || {};
  const mem = inv.memory || {};
  const os = inv.os || {};
  const hw = inv.hardware || {};
  const bios = inv.bios || {};
  const bb = inv.baseboard || {};
  const id = inv.identity || {};
  const sec = inv.security || {};
  const disks = inv.disks || [];
  const vols = inv.volumes || [];
  const apps = inv.installedApps || [];
  const nics = inv.nics || [];
  const gpus = inv.gpus || [];
  const ports = inv.ports || [];
  const printers = inv.printers || [];
  const hotfixes = inv.hotfixes || [];
  const monitors = inv.monitors || [];
  const adapters = inv.adapters || [];
  const bitlocker = inv.bitlocker || [];
  const battery = inv.battery || null;
  const activation = inv.activation || null;
  const profiles = inv.profiles || [];
  const monitorIds = inv.monitorIdentities || [];
  const collectErrors = inv.errors || [];

  const totalDisk = useMemo(() => disks.reduce((s, d) => s + (Number(d.sizeGb) || 0), 0), [disks]);
  const usedDisk = useMemo(() => vols.reduce((s, v) => s + ((Number(v.sizeGb) || 0) - (Number(v.freeGb) || 0)), 0), [vols]);
  const osLabel = [device.osName || os.name, device.osVersion || os.version].filter(Boolean).join(' ');
  const modelLabel = [device.manufacturer || hw.manufacturer, device.model || hw.model].filter(Boolean).join(' ');

  return (
    <Flex vertical gap={20}>
      <Flex justify="space-between" gap={16} wrap="wrap">
        <Flex gap={12} align="flex-start">
          <Button type="text" icon={<ArrowLeft size={18} />} onClick={onBack} />
          <div>
            <Flex gap={8} align="center" wrap="wrap">
              <Typography.Title level={3} style={{ margin: 0, fontWeight: 800 }}>{device.hostname || 'Device'}</Typography.Title>
              <Tag color={device.status === 'ACTIVE' ? 'success' : 'default'}>{device.status}</Tag>
              {device.asset && <Tag bordered>{`Asset: ${device.asset.assetCode}`}</Tag>}
            </Flex>
            <Typography.Text type="secondary">{modelLabel || 'Unknown model'}{id.domain ? ` • ${id.domain}` : ''}</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Last seen {fmt(device.lastSeenAt)} ({ago(device.lastSeenAt)}) • Snapshot {fmt(device.lastSnapshotAt)} • IP {device.lastIp || '-'}
            </Typography.Text>
          </div>
        </Flex>
        <Flex gap={8} align="center" wrap="wrap">
          {canManage && (
            <>
              <Button size="small" icon={<Link2 size={15} />} onClick={onLink} disabled={linking}>Link asset</Button>
              {device.asset && <Button type="text" size="small" icon={<Unlink size={15} />} onClick={onUnlink} disabled={linking}>Unlink</Button>}
            </>
          )}
          {canManage && device.status === 'ACTIVE' && <Button danger size="small" icon={<ShieldOff size={15} />} onClick={onRevoke} disabled={revoking}>{revoking ? 'Revoking…' : 'Revoke'}</Button>}
        </Flex>
      </Flex>

      <Flex gap={12} wrap="wrap">
        <div style={{ flex: '1 1 220px' }}><StatCard icon={Cpu} label="Processor" value={cpu.name || '-'} sub={cpu.cores ? `${cpu.cores} cores / ${cpu.logicalProcessors || '-'} threads` : null} color="#4F46E5" /></div>
        <div style={{ flex: '1 1 220px' }}><StatCard icon={Monitor} label="Memory" value={mem.installedGb || mem.totalGb ? `${mem.installedGb || mem.totalGb} GB` : '-'} sub={[mem.installedGb && mem.totalGb && mem.installedGb !== mem.totalGb ? `${mem.totalGb} GB usable` : null, mem.modules?.length ? `${mem.modules.length} module(s)` : null, mem.maxCapacityGb ? `max ${mem.maxCapacityGb} GB` : null].filter(Boolean).join(' • ') || null} color="#0891B2" /></div>
        <div style={{ flex: '1 1 220px' }}><StatCard icon={HardDrive} label="Storage" value={totalDisk ? `${totalDisk.toFixed(0)} GB total` : '-'} sub={vols.length ? `${usedDisk.toFixed(0)} GB used across ${vols.length} volume(s)` : null} color="#059669" /></div>
        <div style={{ flex: '1 1 220px' }}><StatCard icon={Shield} label="Security" value={sec.defender?.realTimeProtectionEnabled ? 'Defender active' : (sec.antivirusProducts?.[0]?.name || 'Check status')} sub={sec.tpm?.present ? `TPM ${sec.tpm.specVersion || ''} • Secure Boot: ${yn(sec.secureBoot)}` : `Secure Boot: ${yn(sec.secureBoot)}`} color="#D97706" /></div>
      </Flex>

      <Tabs
        activeKey={String(tab)}
        onChange={(k) => setTab(Number(k))}
        items={['Overview', 'Hardware', 'Storage', 'Network', 'Software', 'Security', 'Raw JSON'].map((l, i) => ({ key: String(i), label: l }))}
      />

      {collectErrors.length > 0 && (
        <Alert type="warning" showIcon message={`${collectErrors.length} collector section(s) failed on this device: ${collectErrors.map((e) => e.section).join(', ')}. Data may be incomplete.`} />
      )}

      {tab === 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <Section title="Identity & OS">
            <div style={{ ...autoGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <KV label="Hostname" value={device.hostname || id.hostname} />
              <KV label="Logged-in user" value={id.loggedOnUser || device.lastUser || id.currentUser} />
              <KV label="Collector user" value={id.currentUser} />
              <KV label="Domain / Workgroup" value={id.domain || device.domain} />
              <KV label="Domain joined" value={yn(id.partOfDomain)} />
              <KV label="Manufacturer" value={device.manufacturer || hw.manufacturer} />
              <KV label="Model" value={device.model || hw.model} />
              <KV label="Serial number" value={device.serialNumber || id.serialNumber} mono />
              <KV label="SMBIOS UUID" value={device.smbiosUuid || id.smbiosUuid} mono />
              <KV label="Operating system" value={osLabel} />
              <KV label="Product ID" value={os.serialNumber} mono />
              <KV label="Registered user / org" value={[os.registeredUser, os.organization].filter(Boolean).join(' • ')} />
              <KV label="OS build / arch" value={[os.build, os.architecture].filter(Boolean).join(' / ') || '-'} />
              <KV label="Install date" value={fmt(os.installDate)} />
              <KV label="Last boot / uptime" value={`${fmt(os.lastBoot)}${os.uptimeSeconds ? ` (${Math.floor(os.uptimeSeconds / 3600)}h)` : ''}`} />
              <KV label="Time zone" value={os.timeZone} />
              <KV label="Agent version" value={device.agentVersion || inv.agent?.version} />
            </div>
          </Section>
          <Section title="Hardware summary">
            <Flex vertical gap={16}>
              <KV label="CPU" value={cpu.name} />
              <KV label="CPU details" value={[cpu.cores && `${cpu.cores} cores`, cpu.logicalProcessors && `${cpu.logicalProcessors} threads`, cpu.maxClockMhz && `${cpu.maxClockMhz} MHz`, cpu.socket && `socket ${cpu.socket}`].filter(Boolean).join(' • ') || '-'} />
              <KV label="RAM" value={mem.totalGb ? `${mem.installedGb && mem.installedGb !== mem.totalGb ? `${mem.installedGb} GB installed (` : ''}${mem.totalGb} GB${mem.installedGb && mem.installedGb !== mem.totalGb ? ' usable)' : ' total'}${mem.slots ? ` • ${mem.modules?.length || 0}/${mem.slots} slots` : ''}` : '-'} />
              <KV label="Graphics" value={gpus.length ? gpus.map((g) => `${g.name}${g.ramGb ? ` (${g.ramGb} GB)` : ''}`).join(', ') : '-'} />
              <KV label="System type" value={hw.systemType} />
              <KV label="BIOS" value={[bios.manufacturer, bios.version].filter(Boolean).join(' ') || '-'} />
              <KV label="BIOS date / version" value={[fmtDate(bios.releaseDate), bios.biosVersion].filter((x) => x && x !== '-').join(' • ') || '-'} />
              <KV label="BIOS serial" value={bios.serialNumber} mono />
              <KV label="Baseboard" value={[bb.manufacturer, bb.product].filter(Boolean).join(' ') || '-'} />
              <KV label="Baseboard serial" value={bb.serialNumber} mono />
              <KV label="Chassis" value={chassisLabel(hw.chassisType)} />
              <KV label="Asset tag" value={hw.assetTag || '-'} mono />
              <KV label="Boot mode" value={hw.bootMode} />
              <KV label="Virtual machine" value={hw.isVirtual ? 'Yes' : 'No'} />
              <KV label="Pen / touch" value={inv.penTouch ? `Pen: ${yn(inv.penTouch.pen)} • Touch: ${yn(inv.penTouch.touch)}` : '-'} />
              <KV label="Windows activation" value={activation ? `${activation.status}${activation.description ? ` (${activation.description})` : ''}` : '-'} />
              <KV label="Asset link" value={device.asset ? `${device.asset.assetCode} — ${device.asset.name} (${device.asset.status})` : 'Unlinked'} />
            </Flex>
          </Section>
        </div>
      )}

      {tab === 1 && (
        <Flex vertical gap={16}>
          <Section title="CPU">
            <div style={{ ...autoGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <KV label="Name" value={cpu.name} />
              <KV label="Manufacturer" value={cpu.manufacturer} />
              <KV label="Cores / Threads" value={cpu.cores ? `${cpu.cores} / ${cpu.logicalProcessors || '-'}` : '-'} />
              <KV label="Max clock" value={cpu.maxClockMhz ? `${cpu.maxClockMhz} MHz` : '-'} />
              <KV label="Socket" value={cpu.socket} />
              <KV label="Virtualization" value={yn(cpu.virtualizationEnabled)} />
              <KV label="L2 cache" value={cpu.l2CacheKb ? `${cpu.l2CacheKb} KB` : '-'} />
              <KV label="L3 cache" value={cpu.l3CacheKb ? `${cpu.l3CacheKb} KB` : '-'} />
            </div>
          </Section>
          <Section title={`Memory modules (${mem.modules?.length || 0})`}>
            <DataTable columns={[{ key: 'deviceLocator', label: 'Slot' }, { key: 'capacityGb', label: 'Size', render: (r) => bytesGb(r.capacityGb) }, { key: 'speedMhz', label: 'Speed', render: (r) => r.speedMhz ? `${r.speedMhz} MHz` : '-' }, { key: 'manufacturer', label: 'Manufacturer' }, { key: 'partNumber', label: 'Part number' }, { key: 'serialNumber', label: 'Serial' }]} rows={mem.modules || []} />
          </Section>
          <Section title={`Graphics (${gpus.length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'ramGb', label: 'VRAM (WMI)', render: (r) => bytesGb(r.ramGb) }, { key: 'driverVersion', label: 'Driver' }, { key: 'driverDate', label: 'Driver date', render: (r) => fmtDate(r.driverDate) }, { key: 'resolution', label: 'Resolution', render: (r) => r.currentHorizontalResolution ? `${r.currentHorizontalResolution}x${r.currentVerticalResolution}` : '-' }]} rows={gpus} />
          </Section>
          <Section title={`Monitors (${monitors.length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'manufacturer', label: 'Manufacturer' }, { key: 'resolution', label: 'Resolution', render: (r) => r.screenWidth ? `${r.screenWidth}x${r.screenHeight}` : '-' }, { key: 'pnpDeviceId', label: 'PNP ID' }]} rows={monitors} empty="No monitor details reported (common on laptops/remote sessions)." />
          </Section>
          {monitorIds.length > 0 && (
            <Section title={`Monitor identities / EDID (${monitorIds.length})`}>
              <DataTable columns={[{ key: 'manufacturer', label: 'Manufacturer' }, { key: 'name', label: 'Name' }, { key: 'serialNumber', label: 'Serial' }, { key: 'year', label: 'Year' }, { key: 'week', label: 'Week' }]} rows={monitorIds} />
            </Section>
          )}
          {battery && (
            <Section title="Battery">
              <div style={{ ...autoGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                <KV label="Name" value={battery.name} />
                <KV label="Charge" value={battery.chargePercent != null ? `${battery.chargePercent}%` : '-'} />
                <KV label="Status" value={batteryLabel(battery.status)} />
                <KV label="Health" value={battery.healthPercent != null ? `${battery.healthPercent}%` : '-'} />
                <KV label="Design capacity" value={battery.designCapacityMwh ? `${battery.designCapacityMwh} mWh` : '-'} />
                <KV label="Full charge capacity" value={battery.fullChargeCapacityMwh ? `${battery.fullChargeCapacityMwh} mWh` : '-'} />
              </div>
            </Section>
          )}
          <Section title="BIOS / Baseboard">
            <div style={{ ...autoGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <KV label="BIOS manufacturer" value={bios.manufacturer} />
              <KV label="BIOS version" value={bios.version || bios.biosVersion} />
              <KV label="BIOS release date" value={fmtDate(bios.releaseDate)} />
              <KV label="Baseboard manufacturer" value={bb.manufacturer} />
              <KV label="Baseboard product" value={bb.product} />
              <KV label="Baseboard serial" value={bb.serialNumber} mono />
            </div>
          </Section>
        </Flex>
      )}

      {tab === 2 && (
        <Flex vertical gap={16}>
          <Section title={`Physical disks (${disks.length})`}>
            <DataTable columns={[{ key: 'model', label: 'Model' }, { key: 'sizeGb', label: 'Size', render: (r) => bytesGb(r.sizeGb) }, { key: 'mediaType', label: 'Type', render: (r) => r.mediaType || r.busType || '-' }, { key: 'interfaceType', label: 'Interface' }, { key: 'serialNumber', label: 'Serial', render: (r) => <span style={MONO}>{r.serialNumber || '-'}</span> }, { key: 'status', label: 'Status', render: (r) => r.healthStatus || r.status || '-' }]} rows={disks} />
          </Section>
          <Section title={`Volumes (${vols.length})`}>
            <Flex vertical gap={10}>
              {vols.length === 0 && <Typography.Text type="secondary">No volumes reported.</Typography.Text>}
              {vols.map((v, i) => {
                const used = (Number(v.sizeGb) || 0) - (Number(v.freeGb) || 0);
                const p = pct(used, Number(v.sizeGb) || 0);
                return (
                  <div key={i} style={{ padding: 10, border: '1px solid #EEF1F6', borderRadius: 8 }}>
                    <Flex justify="space-between" align="center" style={{ marginBottom: 6 }} wrap="wrap" gap={8}>
                      <Typography.Text strong>{v.drive} {v.volumeName ? `— ${v.volumeName}` : ''} <Typography.Text type="secondary" style={{ fontSize: 12 }}>{v.fileSystem || ''}</Typography.Text></Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>{used.toFixed(1)} / {Number(v.sizeGb || 0).toFixed(1)} GB used ({v.freeGb ?? '-'} GB free)</Typography.Text>
                    </Flex>
                    <Progress percent={p} showInfo={false} strokeWidth={8} strokeColor={p > 90 ? '#DC2626' : p > 75 ? '#D97706' : '#059669'} />
                  </div>
                );
              })}
            </Flex>
          </Section>
          <Section title={`BitLocker (${bitlocker.length})`}>
            <DataTable columns={[{ key: 'mountPoint', label: 'Volume' }, { key: 'protectionStatus', label: 'Protection' }, { key: 'volumeStatus', label: 'Status' }, { key: 'encryptionMethod', label: 'Method' }, { key: 'lockStatus', label: 'Lock' }]} rows={bitlocker} empty="No BitLocker volumes reported / not accessible." />
          </Section>
        </Flex>
      )}

      {tab === 3 && (
        <Flex vertical gap={16}>
          <Section title={`Network adapters (${nics.length})`}>
            <DataTable columns={[{ key: 'name', label: 'Adapter' }, { key: 'mac', label: 'MAC', render: (r) => <span style={MONO}>{r.mac || '-'}</span> }, { key: 'ipAddresses', label: 'IP addresses', render: (r) => (r.ipAddresses || []).filter(Boolean).join(', ') || '-' }, { key: 'gateways', label: 'Gateway', render: (r) => (r.gateways || []).filter(Boolean).join(', ') || '-' }, { key: 'dns', label: 'DNS', render: (r) => (r.dns || []).filter(Boolean).slice(0, 3).join(', ') || '-' }, { key: 'dhcpEnabled', label: 'DHCP', render: (r) => yn(r.dhcpEnabled) }]} rows={nics} />
          </Section>
          <Section title={`Interfaces (${adapters.length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'interfaceDescription', label: 'Description' }, { key: 'status', label: 'Status', render: (r) => <Tag color={r.status === 'Up' ? 'success' : 'default'} bordered>{r.status || '-'}</Tag> }, { key: 'linkSpeed', label: 'Link speed' }, { key: 'mac', label: 'MAC' }]} rows={adapters} />
          </Section>
          <Section title={`Ports / USB devices (${ports.length})`}>
            <DataTable columns={[{ key: 'type', label: 'Type' }, { key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }, { key: 'instanceId', label: 'Instance / Device ID', render: (r) => <span style={{ ...MONO, fontSize: 11, wordBreak: 'break-all' }}>{r.instanceId || r.deviceId || '-'}</span> }]} rows={ports} />
          </Section>
          <Section title={`Printers (${printers.length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'driverName', label: 'Driver' }, { key: 'portName', label: 'Port' }, { key: 'default', label: 'Default', render: (r) => yn(r.default) }, { key: 'network', label: 'Network', render: (r) => yn(r.network) }]} rows={printers} />
          </Section>
        </Flex>
      )}

      {tab === 4 && (
        <Flex vertical gap={16}>
          <Section title={`Installed applications (${apps.length})`} action={<Tag bordered>{`${apps.length} apps`}</Tag>}>
            <DataTable columns={[{ key: 'name', label: 'Name', render: (r) => <Typography.Text style={{ fontWeight: 500 }}>{r.name || '-'}</Typography.Text> }, { key: 'version', label: 'Version' }, { key: 'publisher', label: 'Publisher' }, { key: 'installDate', label: 'Install date' }]} rows={apps} />
          </Section>
          <Section title={`Hotfixes (${hotfixes.length})`}>
            <DataTable columns={[{ key: 'id', label: 'KB / ID' }, { key: 'description', label: 'Description' }, { key: 'installedOn', label: 'Installed on' }]} rows={hotfixes} />
          </Section>
        </Flex>
      )}

      {tab === 5 && (
        <Flex vertical gap={16}>
          <Section title="Windows Security / Defender">
            <div style={{ ...autoGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <KV label="Antivirus enabled" value={yn(sec.defender?.antivirusEnabled)} />
              <KV label="Real-time protection" value={yn(sec.defender?.realTimeProtectionEnabled)} />
              <KV label="Antispyware enabled" value={yn(sec.defender?.antispywareEnabled)} />
              <KV label="Behavior monitor" value={yn(sec.defender?.behaviorMonitorEnabled)} />
              <KV label="Signature updated" value={fmt(sec.defender?.signatureLastUpdated)} />
              <KV label="Quick / Full scan age (days)" value={sec.defender ? `${sec.defender.quickScanAgeDays ?? '-'} / ${sec.defender.fullScanAgeDays ?? '-'}` : '-'} />
              <KV label="TPM present / ready" value={sec.tpm ? `${yn(sec.tpm.present)} / ${yn(sec.tpm.ready)}` : '-'} />
              <KV label="TPM spec" value={sec.tpm?.specVersion} />
              <KV label="Secure Boot" value={yn(sec.secureBoot)} />
            </div>
          </Section>
          <Section title={`AV products (${(sec.antivirusProducts || []).length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'state', label: 'State' }, { key: 'path', label: 'Path' }]} rows={sec.antivirusProducts || []} />
          </Section>
          <Section title={`Firewall profiles (${(sec.firewall || []).length})`}>
            <DataTable columns={[{ key: 'name', label: 'Profile' }, { key: 'enabled', label: 'Enabled', render: (r) => yn(r.enabled) }, { key: 'defaultInboundAction', label: 'Inbound default' }, { key: 'defaultOutboundAction', label: 'Outbound default' }]} rows={sec.firewall || []} />
          </Section>
          <Section title={`Local administrators (${(sec.localAdmins || []).length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'objectClass', label: 'Type' }, { key: 'principalSource', label: 'Source' }]} rows={sec.localAdmins || []} />
          </Section>
          <Section title={`Local users (${(sec.localUsers || []).length})`}>
            <DataTable columns={[{ key: 'name', label: 'Name' }, { key: 'enabled', label: 'Enabled', render: (r) => yn(r.enabled) }, { key: 'lastLogon', label: 'Last logon', render: (r) => fmt(r.lastLogon) }, { key: 'description', label: 'Description' }]} rows={sec.localUsers || []} />
          </Section>
          <Section title={`User profiles on device (${profiles.length})`}>
            <DataTable columns={[{ key: 'localPath', label: 'Profile path' }, { key: 'lastUseTime', label: 'Last used', render: (r) => fmt(r.lastUseTime) }, { key: 'loaded', label: 'Loaded', render: (r) => yn(r.loaded) }, { key: 'sid', label: 'SID' }]} rows={profiles} empty="No profiles reported." />
          </Section>
        </Flex>
      )}

      {tab === 6 && (
        <Section title="Raw snapshot (JSON)" action={<Tag bordered>{snapshot?.collectedAt ? `Collected ${fmt(snapshot.collectedAt)}` : 'No snapshot'}</Tag>}>
          {!snapshot && <Typography.Text type="secondary">No snapshot received yet.</Typography.Text>}
          {snapshot && <pre style={{ margin: 0, padding: 12, background: '#F8FAFC', border: '1px solid #EEF1F6', borderRadius: 8, maxHeight: 560, overflow: 'auto', fontSize: 11, lineHeight: 1.5 }}>{JSON.stringify(snapshot.payload, null, 2)}</pre>}
        </Section>
      )}
    </Flex>
  );
}

export default function DevicesPage() {
  const { user } = useAuth();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;
  const qc = useQueryClient();
  const canManage = can(user, PERMISSIONS.DEVICE_MANAGE);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [viewId, setViewId] = useState('');
  const [selected, setSelected] = useState(null);
  const { views, saveView, removeView } = useSavedViews('assetflow.devices.views');

  const devicesQ = useQuery({ queryKey: ['agent-devices'], queryFn: () => listAgentDevices(api), refetchInterval: 30000 });
  const enrollQ = useQuery({ queryKey: ['agent-enrollments'], queryFn: () => listAgentEnrollments(api), enabled: canManage });
  const detailQ = useQuery({ queryKey: ['agent-device', selected], queryFn: () => getAgentDevice(api, selected), enabled: Boolean(selected) });

  const [downloadInfo, setDownloadInfo] = useState(null);
  const msiMut = useMutation({
    mutationFn: () => downloadAgentMsi(api, name.trim() || undefined),
    onSuccess: (info) => { setDownloadInfo(info); qc.invalidateQueries({ queryKey: ['agent-enrollments'] }); },
  });
  const exeMut = useMutation({
    mutationFn: () => downloadAgentExe(api, name.trim() || undefined),
    onSuccess: (info) => { setDownloadInfo(info); qc.invalidateQueries({ queryKey: ['agent-enrollments'] }); },
  });
  const revokeMut = useMutation({
    mutationFn: (id) => revokeAgentDevice(api, id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agent-devices'] }); qc.invalidateQueries({ queryKey: ['agent-device', selected] }); },
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const linkMut = useMutation({
    mutationFn: (assetId) => linkAgentDeviceAsset(api, selected, assetId),
    onSuccess: () => { setLinkOpen(false); qc.invalidateQueries({ queryKey: ['agent-devices'] }); qc.invalidateQueries({ queryKey: ['agent-device', selected] }); qc.invalidateQueries({ queryKey: ['assets'] }); },
  });
  const unlinkMut = useMutation({
    mutationFn: () => unlinkAgentDeviceAsset(api, selected),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['agent-devices'] }); qc.invalidateQueries({ queryKey: ['agent-device', selected] }); qc.invalidateQueries({ queryKey: ['assets'] }); },
  });

  const devices = devicesQ.data?.items || [];
  const selectedDevice = detailQ.data?.device || null;

  const q = search.trim().toLowerCase();
  const filteredDevices = q
    ? devices.filter((d) =>
        [d.hostname, d.lastUser, d.manufacturer, d.model, d.serialNumber, d.smbiosUuid, d.osName, d.domain, d.asset?.assetCode]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      )
    : devices;
  const { paged: pagedDevices, count: deviceCount, page: devicePage, pageSize: devicePageSize, setPage: setDevicePage, setPageSize: setDevicePageSize } = useClientPagination(filteredDevices, 10);

  const applyView = (id) => {
    setViewId(id);
    const v = views.find((x) => x.id === id);
    setSearch(v?.filters?.search || '');
  };
  const handleSaveView = (viewName) => {
    const id = saveView(viewName, { search });
    setViewId(id);
  };
  const handleDeleteView = (id) => {
    removeView(id);
    setViewId('');
  };

  if (selected) {
    if (detailQ.isLoading) return <Card loading />;
    if (detailQ.isError) return <Alert type="error" showIcon message={detailQ.error?.response?.data?.message || detailQ.error.message} />;
    if (selectedDevice) {
      return (
        <>
          <DeviceDetails
            device={selectedDevice}
            snapshot={detailQ.data?.latestSnapshot}
            canManage={canManage}
            onBack={() => setSelected(null)}
            onRevoke={() => revokeMut.mutate(selected)}
            revoking={revokeMut.isPending}
            onLink={() => setLinkOpen(true)}
            onUnlink={() => unlinkMut.mutate()}
            linking={linkMut.isPending || unlinkMut.isPending}
          />
          <AssetLinkDialog
            open={linkOpen}
            device={selectedDevice}
            onClose={() => setLinkOpen(false)}
            onSave={(assetId) => linkMut.mutate(assetId)}
            saving={linkMut.isPending}
            error={linkMut.isError ? (linkMut.error?.response?.data?.message || linkMut.error.message) : null}
          />
        </>
      );
    }
  }

  const columns = [
    {
      title: 'Host', key: 'host', width: 180,
      render: (_, d) => (
        <Flex gap={8} align="center">
          <Monitor size={15} />
          <div>
            <Typography.Text strong style={{ display: 'block', fontSize: 14 }}>{d.hostname || '-'}</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>{d.domain || ''}</Typography.Text>
          </div>
        </Flex>
      ),
    },
    { title: 'User', key: 'lastUser', render: (_, d) => d.lastUser || '-' },
    {
      title: 'Model / Serial', key: 'model',
      render: (_, d) => (
        <div>
          <Typography.Text style={{ display: 'block', fontSize: 14 }}>{[d.manufacturer, d.model].filter(Boolean).join(' ') || '-'}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{d.serialNumber || d.smbiosUuid || '-'}</Typography.Text>
        </div>
      ),
    },
    { title: 'OS', key: 'os', render: (_, d) => [d.osName, d.osVersion].filter(Boolean).join(' ') || '-' },
    {
      title: 'Last seen', key: 'lastSeen',
      render: (_, d) => (
        <div>
          <Typography.Text style={{ display: 'block', fontSize: 14 }}>{fmt(d.lastSeenAt)}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>{ago(d.lastSeenAt)}</Typography.Text>
        </div>
      ),
    },
    { title: 'Status', key: 'status', render: (_, d) => <Tag color={d.status === 'ACTIVE' ? 'success' : 'default'} bordered>{d.status}</Tag> },
    { title: 'Asset', key: 'asset', render: (_, d) => (d.asset ? `${d.asset.assetCode} (${d.asset.status})` : <Typography.Text type="secondary" style={{ fontSize: 12 }}>Unlinked</Typography.Text>) },
  ];

  return (
    <Flex vertical gap={20}>
      <PageHeader
        eyebrow="Endpoint"
        title="Devices"
        subtitle="Enrolled endpoints reporting hardware & software inventory."
        actions={<Button icon={<RefreshCw size={16} />} onClick={() => { devicesQ.refetch(); enrollQ.refetch(); }}>Refresh</Button>}
      />

      {canManage && (
        <Section
          icon={Download}
          title="Enroll a device"
          description="Download a personalized installer (valid 24h) and run it on the target Windows machine as Administrator. The device registers automatically."
        >
          <Flex gap={12} wrap="wrap">
            <Input placeholder="Device / token name (optional)" value={name} onChange={(e) => setName(e.target.value)} style={{ minWidth: 260, flex: 1 }} />
            <Button type="primary" icon={<Download size={16} />} onClick={() => exeMut.mutate()} disabled={exeMut.isPending || msiMut.isPending}>{exeMut.isPending ? 'Building EXE…' : 'Download EXE installer'}</Button>
            <Button icon={<Download size={16} />} onClick={() => msiMut.mutate()} disabled={exeMut.isPending || msiMut.isPending}>{msiMut.isPending ? 'Building MSI…' : 'Download MSI'}</Button>
          </Flex>
          {(exeMut.isError || msiMut.isError) && <Alert type="error" showIcon style={{ marginTop: 16 }} message={(exeMut.error || msiMut.error)?.response?.data?.message || (exeMut.error || msiMut.error)?.message || 'Failed to build installer'} />}
          {(exeMut.isSuccess || msiMut.isSuccess) && (
            <Alert
              type={downloadInfo?.fallback ? 'warning' : 'success'}
              showIcon
              style={{ marginTop: 16 }}
              message={downloadInfo?.fallback
                ? `A personalized one-click installer (${downloadInfo.fileName}) was downloaded (MSI builder unavailable). Run it as Administrator on the target machine (no URL/token).`
                : `${downloadInfo?.fileName || 'Installer'} downloaded. Run it on the target machine as Administrator (no URL/token).`}
            />
          )}
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12, fontSize: 12 }}>
            EXE is the recommended one-click installer. MSI is available when WiX is installed on the server host. Token is embedded per download.
          </Typography.Text>
        </Section>
      )}

      <StatGrid>
        <StatCard icon={Monitor} label="Total devices" value={String(devices.length)} sub="Enrolled endpoints" />
        <StatCard icon={Wifi} label="Active" value={String(devices.filter((d) => d.status === 'ACTIVE').length)} sub="Reporting / enabled" color="#059669" />
        <StatCard icon={Package} label="Linked to assets" value={String(devices.filter((d) => d.asset).length)} sub="Matched to asset records" color="#0891B2" />
      </StatGrid>

      <Section flush>
        <Flex gap={12} align="center" wrap="wrap" style={{ padding: 16, borderBottom: '1px solid #EEF1F6' }}>
          <Flex align="center" gap={8}>
            <Monitor size={18} color="#4F46E5" />
            <Typography.Title level={5} style={{ margin: 0 }}>{`Enrolled devices (${filteredDevices.length})`}</Typography.Title>
          </Flex>
          <div style={{ flex: 1 }} />
          <Input
            placeholder="Search host, user, model, serial, asset..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setViewId(''); }}
            prefix={<Search size={16} color="#64748B" />}
            style={{ minWidth: screens.sm ? 320 : '100%' }}
          />
          <SavedViewsBar
            views={views}
            viewId={viewId}
            onApply={applyView}
            onSave={handleSaveView}
            onDelete={handleDeleteView}
            allLabel="All devices"
          />
        </Flex>
        {devicesQ.isError && <Alert type="error" showIcon style={{ margin: 16 }} message={devicesQ.error?.response?.data?.message || devicesQ.error.message} />}
        {isMobile ? (
          <Flex vertical gap={10} style={{ padding: 16 }}>
            {pagedDevices.map((d) => (
              <div key={d.id} style={{ padding: 14, cursor: 'pointer', borderRadius: 10, border: '1px solid #EEF1F6' }} onClick={() => setSelected(d.id)}>
                <Flex justify="space-between" align="center" gap={8}>
                  <Flex gap={8} align="center" style={{ minWidth: 0 }}>
                    <Monitor size={16} />
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text strong style={{ display: 'block' }} ellipsis>{d.hostname || 'Device'}</Typography.Text>
                      <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }} ellipsis>
                        {d.lastUser || 'No user'} • {[d.manufacturer, d.model].filter(Boolean).join(' ') || 'Unknown model'}
                      </Typography.Text>
                    </div>
                  </Flex>
                  <Tag color={d.status === 'ACTIVE' ? 'success' : 'default'} bordered>{d.status}</Tag>
                </Flex>
                <Flex gap={16} wrap="wrap" style={{ marginTop: 6 }}>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>Seen {ago(d.lastSeenAt)}</Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>{d.asset ? d.asset.assetCode : 'Unlinked'}</Typography.Text>
                </Flex>
              </div>
            ))}
            {filteredDevices.length === 0 && !devicesQ.isLoading && (
              <EmptyState icon={Monitor} title="No endpoints yet" message="Download an installer above and run it on a Windows machine to enroll your first device." />
            )}
            {deviceCount > 0 && <TablePager count={deviceCount} page={devicePage} pageSize={devicePageSize} setPage={setDevicePage} setPageSize={setDevicePageSize} />}
          </Flex>
        ) : (
          <>
            <Table
              rowKey="id"
              size="small"
              columns={columns}
              dataSource={pagedDevices}
              loading={devicesQ.isLoading}
              pagination={false}
              onRow={(d) => ({ onClick: () => setSelected(d.id), style: { cursor: 'pointer' } })}
              scroll={{ x: 900 }}
              locale={{ emptyText: <EmptyState icon={Monitor} title="No endpoints yet" message="Download an installer above and run it on a Windows machine to enroll your first device." /> }}
            />
            {deviceCount > 0 && <TablePager count={deviceCount} page={devicePage} pageSize={devicePageSize} setPage={setDevicePage} setPageSize={setDevicePageSize} />}
          </>
        )}
      </Section>

      {canManage && (
        <Section icon={KeyRound} title="Recent enrollment tokens">
          <Flex vertical gap={8}>
            {(enrollQ.data?.items || []).slice(0, 8).map((t) => {
              const used = Boolean(t.usedAt);
              const expired = new Date(t.expiresAt) < new Date();
              return (
                <Flex key={t.id} gap={8} align="center" wrap="wrap">
                  <Tag color={used ? 'default' : expired ? 'warning' : 'success'} bordered>{used ? 'used' : expired ? 'expired' : 'active'}</Tag>
                  <Typography.Text>{t.name || 'Enrollment token'}</Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>expires {fmt(t.expiresAt)}</Typography.Text>
                </Flex>
              );
            })}
            {(enrollQ.data?.items || []).length === 0 && <Typography.Text type="secondary">No tokens yet. Build an installer to issue one.</Typography.Text>}
          </Flex>
        </Section>
      )}

      <SoftwareComplianceSection canManage={canManage} />
    </Flex>
  );
}
