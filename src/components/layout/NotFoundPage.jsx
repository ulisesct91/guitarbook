import { Link } from 'react-router';
import PageHeader from './PageHeader.jsx';

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Página no encontrada" description="La dirección no corresponde a ninguna sección." />
      <Link to="/">Volver al inicio</Link>
    </>
  );
}
