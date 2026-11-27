import { useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';

export default function SongPage() {
  const { id } = useParams();
  return <PageHeader title="Canción" description={`Identificador: ${id}`} />;
}
