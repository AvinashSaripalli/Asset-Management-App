import { Button, Flex, Typography } from 'antd';
import { ArrowLeft } from 'lucide-react';

export default function PageHeader({ title, subtitle, eyebrow, actions, onBack, extra }) {
  return (
    <Flex vertical gap={16}>
      <Flex justify="space-between" align="flex-end" gap={16} wrap="wrap">
        <Flex gap={12} align="flex-start" style={{ minWidth: 0 }}>
          {onBack && (
            <Button
              type="text"
              icon={<ArrowLeft size={18} />}
              onClick={onBack}
              style={{ marginTop: 4, background: '#FFFFFF', boxShadow: '0 1px 2px rgba(15,23,42,0.06)' }}
            />
          )}
          <div style={{ minWidth: 0 }}>
            {eyebrow && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 8,
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: '#EEF2FF',
                  color: '#4338CA',
                  fontSize: 10.5,
                  fontWeight: 700,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                }}
              >
                <span style={{ width: 5, height: 5, borderRadius: 999, background: '#6366F1' }} />
                {eyebrow}
              </span>
            )}
            <Typography.Title level={2} style={{ margin: 0, fontSize: 'clamp(21px, 2.4vw, 26px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.2 }}>
              {title}
            </Typography.Title>
            {subtitle && (
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 13.5, lineHeight: 1.55 }}>
                {subtitle}
              </Typography.Text>
            )}
          </div>
        </Flex>
        {actions && (
          <Flex gap={8} align="center" wrap="wrap" style={{ paddingBottom: 2 }}>
            {actions}
          </Flex>
        )}
      </Flex>
      {extra}
    </Flex>
  );
}
