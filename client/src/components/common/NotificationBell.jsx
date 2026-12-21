import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge, Button, Popover, List, Typography, Tag, Space, Empty, Tooltip } from 'antd';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import api from '../../services/api';

const TYPE_COLOR = {
  ACTION: 'blue',
  WARNING: 'orange',
  SUCCESS: 'green',
  INFO: 'default',
};

export default function NotificationBell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => (await api.get('/notifications/unread-count')).data.count || 0,
    refetchInterval: 30000,
  });

  const { data: listData, isLoading } = useQuery({
    queryKey: ['notifications', 'list', unreadOnly],
    queryFn: async () =>
      (await api.get('/notifications', { params: { limit: 15, unreadOnly: unreadOnly ? 'true' : undefined } })).data,
    enabled: open,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const markReadMut = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: refresh,
  });

  const markAllMut = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: refresh,
  });

  const deleteMut = useMutation({
    mutationFn: (id) => api.delete(`/notifications/${id}`),
    onSuccess: refresh,
  });

  const notifications = listData?.data || [];

  const handleItemClick = (item) => {
    if (!item.read) {
      markReadMut.mutate(item.id);
    }
    if (item.link) {
      setOpen(false);
      navigate(item.link);
    }
  };

  const content = (
    <div style={{ width: 350 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <Space size={6}>
          <Typography.Text strong>Notifications</Typography.Text>
          {unreadCount > 0 && <Tag color="blue">{unreadCount} unread</Tag>}
        </Space>
        <Space size={4}>
          <Button
            type={unreadOnly ? 'primary' : 'text'}
            size="small"
            onClick={() => setUnreadOnly((prev) => !prev)}
          >
            Unread
          </Button>
          {unreadCount > 0 && (
            <Tooltip title="Mark all as read">
              <Button
                type="text"
                size="small"
                icon={<CheckCheck size={14} />}
                loading={markAllMut.isPending}
                onClick={() => markAllMut.mutate()}
              />
            </Tooltip>
          )}
        </Space>
      </div>

      <List
        loading={isLoading}
        dataSource={notifications}
        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No notifications" /> }}
        style={{ maxHeight: 360, overflowY: 'auto' }}
        renderItem={(item) => (
          <List.Item
            style={{
              padding: '8px 6px',
              cursor: item.link ? 'pointer' : 'default',
              background: item.read ? 'transparent' : '#F8FAFF',
              borderRadius: 6,
            }}
            onClick={() => handleItemClick(item)}
            actions={[
              <Button
                key="del"
                type="text"
                size="small"
                icon={<Trash2 size={13} color="#94A3B8" />}
                onClick={(e) => {
                  e.stopPropagation();
                  deleteMut.mutate(item.id);
                }}
              />,
            ]}
          >
            <List.Item.Meta
              title={
                <Space size={6}>
                  <Tag color={TYPE_COLOR[item.type] || 'default'} style={{ marginInlineEnd: 0 }}>
                    {item.type}
                  </Tag>
                  <Typography.Text strong={!item.read} style={{ fontSize: 13 }}>
                    {item.title}
                  </Typography.Text>
                </Space>
              }
              description={
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                    {item.message}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {new Date(item.createdAt).toLocaleString('en-IN')}
                  </Typography.Text>
                </div>
              }
            />
          </List.Item>
        )}
      />
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={setOpen}
    >
      <Badge count={unreadCount} size="small" overflowCount={99}>
        <Button
          icon={<Bell size={16} />}
          aria-label="Notifications"
          style={{ background: '#F5F6FA', borderColor: '#E5E9F0', color: '#475569' }}
        />
      </Badge>
    </Popover>
  );
}
