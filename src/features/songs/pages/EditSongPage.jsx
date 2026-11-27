import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import PageHeader from '../../../components/layout/PageHeader.jsx';
import SongLoadState from '../components/SongLoadState.jsx';
import SongMetadataForm from '../components/SongMetadataForm.jsx';
import { useSong, useSongList } from '../hooks/useSongs.js';
import { getCategoryOptions } from '../services/songFilters.js';
import { getSongService } from '../services/songService.js';

export default function EditSongPage() {
  const { id } = useParams();
  const songResult = useSong(id);

  return (
    <>
      <PageHeader title="Editar canción" backTo={`/songs/${id}`} backLabel="Canción" />
      <SongLoadState result={songResult}>{(song) => <EditSongForm key={song.id} song={song} />}</SongLoadState>
    </>
  );
}

function EditSongForm({ song }) {
  const navigate = useNavigate();
  const { data: songs = [] } = useSongList();
  // The song is a live query and may update while the form is open; saving must
  // be checked against the version the user started editing, not the latest one.
  const [baseVersion] = useState(song.version);

  async function saveSong(values) {
    await getSongService().updateSongMetadata(song.id, values, { expectedVersion: baseVersion });
    navigate(`/songs/${song.id}`, { replace: true });
  }

  return (
    <SongMetadataForm
      initialSong={song}
      submitLabel="Guardar cambios"
      onSubmit={saveSong}
      onCancel={() => navigate(`/songs/${song.id}`)}
      categoryOptions={getCategoryOptions(songs)}
    />
  );
}
