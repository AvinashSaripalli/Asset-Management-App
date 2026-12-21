import { Flex, Typography } from 'antd';

export default function EmptyState({ icon: Icon, title, message, action, hint }) {
  return (
    <Flex vertical align="center" style={{ textAlign: 'center', padding: '52px 24px' }}>
      {Icon && (
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: 22,
            background: 'linear-gradient(150deg, #EEF2FF 0%, #F5F6FA 100%)',
            border: '1px solid #E0E7FF',
            display: 'grid',
            placeItems: 'center',
            marginBottom: 18,
            color: '#6366F1',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.9)',
          }}
        >
          <Icon size={32} strokeWidth={1.6} />
        </div>
      )}
      <Typography.Title level={5} style={{ marginBottom: 6, fontSize: 16, fontWeight: 700 }}>
        {title}
      </Typography.Title>
      {(message || hint) && (
        <Typography.Paragraph type="secondary" style={{ maxWidth: 420, marginBottom: 20, fontSize: 13 }}>
          {message || hint}
        </Typography.Paragraph>
      )}
      {action}
    </Flex>
  );
}
