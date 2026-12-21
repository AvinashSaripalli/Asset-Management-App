import { Card, Flex, Typography } from 'antd';

export default function StatCard({ icon: Icon, label, value, sub, color = '#4F46E5', onClick, active = false }) {
  return (
    <Card
      className="af-hover-card"
      onClick={onClick}
      styles={{ body: { padding: 18 } }}
      style={{
        minWidth: 0,
        cursor: onClick ? 'pointer' : undefined,
        borderRadius: 16,
        borderColor: active ? '#C7D2FE' : undefined,
        boxShadow: active ? '0 0 0 3px rgba(79,70,229,0.12)' : undefined,
      }}
    >
      <Flex gap={14} align="flex-start">
        {Icon && (
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: `linear-gradient(140deg, ${color}22 0%, ${color}0D 100%)`,
              color,
              border: `1px solid ${color}1F`,
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            <Icon size={20} />
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <Typography.Text
            style={{
              display: 'block',
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: '#94A3B8',
            }}
          >
            {label}
          </Typography.Text>
          <Typography.Text
            strong
            style={{ display: 'block', fontSize: 24, lineHeight: 1.15, letterSpacing: '-0.02em', wordBreak: 'break-word', marginTop: 2 }}
          >
            {value || '-'}
          </Typography.Text>
          {sub ? (
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, wordBreak: 'break-word', marginTop: 2 }}>
              {sub}
            </Typography.Text>
          ) : null}
        </div>
      </Flex>
    </Card>
  );
}
