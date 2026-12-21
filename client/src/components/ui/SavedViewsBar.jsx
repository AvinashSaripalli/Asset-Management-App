import { useState } from 'react';
import { Button, Flex, Input, Modal, Select, Tooltip, Typography } from 'antd';
import { BookmarkPlus, Trash2 } from 'lucide-react';

export default function SavedViewsBar({ views = [], viewId, onApply, onSave, onDelete, label = 'Saved view', allLabel = 'All' }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setOpen(false);
  };

  return (
    <>
      <Select
        aria-label={label}
        title={label}
        value={viewId || ''}
        onChange={onApply}
        style={{ minWidth: 190 }}
        options={[{ value: '', label: allLabel }, ...views.map((v) => ({ value: v.id, label: v.name }))]}
      />
      <Tooltip title="Save current filters as a view">
        <Button
          icon={<BookmarkPlus size={18} />}
          onClick={() => {
            setName('');
            setOpen(true);
          }}
        />
      </Tooltip>
      {viewId && (
        <Tooltip title="Delete this view">
          <Button danger icon={<Trash2 size={18} />} onClick={() => onDelete(viewId)} />
        </Tooltip>
      )}

      <Modal
        open={open}
        title="Save view"
        onCancel={() => setOpen(false)}
        onOk={submit}
        okText="Save view"
        okButtonProps={{ disabled: !name.trim() }}
        width={420}
      >
        <Flex vertical gap={8}>
          <Input
            autoFocus
            placeholder="e.g. My floor - in repair"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onPressEnter={submit}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Saves the current filters. Saving an existing name updates that view.
          </Typography.Text>
        </Flex>
      </Modal>
    </>
  );
}
