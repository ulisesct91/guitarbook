import PageHeader from '../../../components/layout/PageHeader.jsx';
import AppearanceSection from '../components/AppearanceSection.jsx';
import BackupSection from '../components/BackupSection.jsx';
import SyncSection from '../components/SyncSection.jsx';
import TrashSection from '../components/TrashSection.jsx';

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" />
      <AppearanceSection />
      <SyncSection />
      <BackupSection />
      <TrashSection />
    </>
  );
}
