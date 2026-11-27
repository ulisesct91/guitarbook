import { useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';

export default function PlaylistPage() {
  const { id } = useParams();
  return <PageHeader title="Lista" description={`Identificador: ${id}`} />;
}
