import { useRouteError } from 'react-router';
import StatusMessage from '../ui/StatusMessage.jsx';
import PageHeader from './PageHeader.jsx';

/** Shown inside the layout when a page fails to load or render; navigation keeps working. */
export default function RouteErrorPage() {
  const error = useRouteError();
  console.error(error);
  return (
    <>
      <PageHeader title="Algo salió mal" />
      <StatusMessage
        variant="error"
        title="No se pudo mostrar esta página"
        action={
          <button type="button" className="button" onClick={() => window.location.reload()}>
            Recargar
          </button>
        }
      >
        Tus canciones están a salvo en este dispositivo.
      </StatusMessage>
    </>
  );
}
