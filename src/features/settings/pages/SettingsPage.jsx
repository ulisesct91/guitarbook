import PageHeader from '../../../components/layout/PageHeader.jsx';
import BackupSection from '../components/BackupSection.jsx';
import TrashSection from '../components/TrashSection.jsx';

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <BackupSection />
      <TrashSection />
    </>
  );
}
