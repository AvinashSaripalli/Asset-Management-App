import StatusBadge from '../common/StatusBadge';
import { REQUEST_STATUS_META } from '../../utils/statusBadges';

export default function RequestStatusBadge({ status }) {
  return <StatusBadge status={status} map={REQUEST_STATUS_META} />;
}