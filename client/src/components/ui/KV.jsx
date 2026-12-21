import { Typography } from 'antd';

export default function KV({ label, value, mono }) {
  return (
    <div style={{ minWidth: 0 }}>
      <Typography.Text
        style={{
          display: 'block',
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          color: '#94A3B8',
          marginBottom: 3,
        }}
      >
        {label}
      </Typography.Text>
      <Typography.Text
        style={{
          fontWeight: 600,
          color: '#1E293B',
          wordBreak: 'break-word',
          fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : undefined,
          fontSize: mono ? 12 : 13.5,
        }}
      >
        {value ?? '-'}
      </Typography.Text>
    </div>
  );
}
