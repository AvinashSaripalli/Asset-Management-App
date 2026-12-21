import { Flex, Pagination, Typography } from 'antd';

export default function TablePager({ count, page, pageSize, setPage, setPageSize, rowsPerPageOptions = [10, 25, 50] }) {
  return (
    <Flex
      justify="space-between"
      align="center"
      gap={12}
      wrap="wrap"
      style={{ paddingTop: 14, marginTop: 6, borderTop: '1px solid #EEF1F6' }}
    >
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {count} {count === 1 ? 'record' : 'records'}
      </Typography.Text>
      <Pagination
        current={page + 1}
        pageSize={pageSize}
        total={count}
        showSizeChanger
        size="small"
        pageSizeOptions={rowsPerPageOptions.map(String)}
        onChange={(nextPage, nextSize) => {
          if (nextSize !== pageSize) {
            setPageSize(nextSize);
            setPage(0);
          } else {
            setPage(nextPage - 1);
          }
        }}
      />
    </Flex>
  );
}
