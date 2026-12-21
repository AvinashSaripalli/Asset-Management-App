import { Modal, Typography } from 'antd';

export default function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false, loading = false }) {
  return (
    <Modal
      open={Boolean(open)}
      title={title}
      onCancel={() => !loading && onClose()}
      onOk={onConfirm}
      okText={loading ? 'Working...' : confirmText}
      cancelText={cancelText}
      confirmLoading={loading}
      okButtonProps={{ danger, disabled: loading }}
      cancelButtonProps={{ disabled: loading }}
      maskClosable={!loading}
      width={420}
    >
      {typeof message === 'string' ? <Typography.Text type="secondary">{message}</Typography.Text> : message}
    </Modal>
  );
}
