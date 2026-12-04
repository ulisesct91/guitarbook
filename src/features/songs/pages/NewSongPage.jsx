import { useNavigate } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import SongMetadataForm from '../components/SongMetadataForm.jsx';
import { useSongList } from '../hooks/useSongs.js';
import { getCategoryOptions, getHymnalOptions } from '../services/songFilters.js';
import { getSongService } from '../services/songService.js';

export default function NewSongPage() {
  const navigate = useNavigate();
  const { data: songs = [] } = useSongList();

  async function createSong(values) {
    const song = await getSongService().createSong(values);
    navigate(`/songs/${song.id}/edit`, { replace: true });
  }

  return (
    <>
      <PageHeader title="Nueva canción" backTo="/songs" backLabel="Canciones" />
      <SongMetadataForm
        submitLabel="Crear canción"
        onSubmit={createSong}
        onCancel={() => navigate(-1)}
        categoryOptions={getCategoryOptions(songs)}
        hymnalOptions={getHymnalOptions(songs)}
      />
    </>
  );
}
