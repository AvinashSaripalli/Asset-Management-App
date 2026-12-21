export async function listAgentEnrollments(api) { return (await api.get('/agent-admin/enrollments')).data; }
export async function createAgentEnrollment(api, payload) { return (await api.post('/agent-admin/enrollments', payload)).data; }
async function downloadInstaller(api, path, defaultName, name) {
  const res = await api.post(path, { expiresInHours: 24, ...(name ? { name } : {}) }, { responseType: 'blob' });
  const disposition = res.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const fallback = res.headers?.['x-installer-fallback'];
  const fileName = match?.[1] || (fallback === 'cmd' ? 'Install-AssetAgent.cmd' : defaultName);
  const blob = new Blob([res.data], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
  return { fileName, fallback: Boolean(fallback) };
}
export async function downloadAgentMsi(api, name) { return downloadInstaller(api, '/agent-admin/enrollments/msi', 'AssetAgent-Installer.msi', name); }
export async function downloadAgentExe(api, name) { return downloadInstaller(api, '/agent-admin/enrollments/exe', 'AssetAgent-Installer.exe', name); }
export async function listAgentDevices(api, params = {}) { return (await api.get('/agent-admin/devices', { params })).data; }
export async function getAgentDevice(api, id) { return (await api.get(`/agent-admin/devices/${id}`)).data; }
export async function revokeAgentDevice(api, id) { return (await api.post(`/agent-admin/devices/${id}/revoke`)).data; }
export async function linkAgentDeviceAsset(api, id, assetId) { return (await api.post(`/agent-admin/devices/${id}/link`, { assetId })).data; }
export async function unlinkAgentDeviceAsset(api, id) { return (await api.post(`/agent-admin/devices/${id}/unlink`)).data; }
