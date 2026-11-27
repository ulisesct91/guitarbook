import { useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';

export default function EditSongPage() {
  const { id } = useParams();
  return <PageHeader title="Editar canción" description={`Identificador: ${id}`} />;
}
