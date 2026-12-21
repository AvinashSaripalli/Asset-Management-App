import { Card, Flex, Typography } from 'antd';

export default function Section({
  title,
  description,
  children,
  action,
  icon: Icon,
  flush = false,
  bordered = true,
  sx,
  style,
  bodyStyle,
}) {
  const hasHeader = Boolean(title || action || description);
  return (
    <Card
      variant={bordered ? 'outlined' : 'borderless'}
      style={{ borderRadius: 16, boxShadow: '0 1px 2px rgba(15,23,42,0.04)', ...sx, ...style }}
      styles={{ body: { padding: flush ? 0 : 20, ...bodyStyle } }}
    >
      {hasHeader && (
        <Flex
          justify="space-between"
          align="flex-start"
          gap={12}
          wrap="wrap"
          style={{ padding: flush ? '18px 20px' : 0, marginBottom: flush ? 0 : 16, borderBottom: flush ? '1px solid #EEF1F6' : 'none' }}
        >
          <div style={{ minWidth: 0 }}>
            <Flex align="center" gap={10}>
              {Icon && (
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: 'linear-gradient(140deg, rgba(99,102,241,0.16) 0%, rgba(99,102,241,0.05) 100%)',
                    border: '1px solid rgba(99,102,241,0.16)',
                    color: '#4F46E5',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={17} />
                </div>
              )}
              {typeof title === 'string' ? (
                <Typography.Text strong style={{ fontSize: 15, letterSpacing: '-0.01em' }}>
                  {title}
                </Typography.Text>
              ) : (
                title
              )}
            </Flex>
            {description && (
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 3, fontSize: 12.5 }}>
                {description}
              </Typography.Text>
            )}
          </div>
          {action}
        </Flex>
      )}
      {children}
    </Card>
  );
}
