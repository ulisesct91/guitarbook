import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import Dropdown from '../../../components/ui/Dropdown.jsx';
import EmptyState from '../../../components/ui/EmptyState.jsx';
import Icon from '../../../components/ui/Icon.jsx';
import StatusMessage from '../../../components/ui/StatusMessage.jsx';
import { useAsyncAction } from '../../../hooks/useAsyncAction.js';
import { SYNC_STATUS } from '../../../infrastructure/database/db.js';
import { showToast } from '../../../store/toastStore.js';
import PlaylistNavigation from '../../playlists/components/PlaylistNavigation.jsx';
import SongPlaylistsDialog from '../../playlists/components/SongPlaylistsDialog.jsx';
import SongTags from '../../tags/components/SongTags.jsx';
import SongTagsDialog from '../../tags/components/SongTagsDialog.jsx';
import { usePlaylist } from '../../playlists/hooks/usePlaylists.js';
import { PLAYLIST_PARAM, practiceInPlaylistPath } from '../../playlists/utils/playlistNavigation.js';
import SongChordsPanel from '../../practice/components/SongChordsPanel.jsx';
import SongKeyInfo from '../../practice/components/SongKeyInfo.jsx';
import SongLyricsView from '../../practice/components/SongLyricsView.jsx';
import TextSizeControl from '../../practice/components/TextSizeControl.jsx';
import TransposeControl from '../../practice/components/TransposeControl.jsx';
import { useSongDisplay } from '../../practice/hooks/useSongDisplay.js';
import { recordSongOpened } from '../../practice/services/recentSongsStore.js';
import FavoriteButton from '../components/FavoriteButton.jsx';
import SongbookNavigation from '../components/SongbookNavigation.jsx';
import SongLoadState from '../components/SongLoadState.jsx';
import { getSongErrorMessage } from '../components/songLabels.js';
import { useSong } from '../hooks/useSongs.js';
import { getSongService } from '../services/songService.js';
import { formatHymnReference } from '../utils/formatHymnReference.js';
import { formatSongTitle } from '../utils/formatSongTitle.js';

export default function SongPage() {
  const { id } = useParams();
  const songResult = useSong(id);

  return (
    <SongLoadState result={songResult}>
      {(song) => <SongDetail key={song.id} song={song} />}
    </SongLoadState>
  );
}

function SongDetail({ song }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const playlistId = searchParams.get(PLAYLIST_PARAM);
  const playlist = usePlaylist(playlistId).data ?? null;
  const display = useSongDisplay(song);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [choosingPlaylists, setChoosingPlaylists] = useState(false);
  const [editingTags, setEditingTags] = useState(false);

  useEffect(() => recordSongOpened(song.id), [song.id]);

  const deleteSong = useCallback(async () => {
    await getSongService().deleteSong(song.id);
    navigate('/songs', { replace: true });
    showToast(`«${song.title}» se movió a la papelera`, {
      action: { label: 'Deshacer', onSelect: () => getSongService().restoreSong(song.id).catch(console.error) },
    });
  }, [song.id, song.title, navigate]);
  const { run: runDelete, pending: deleting, error: deleteError } = useAsyncAction(deleteSong);

  const actions = (
    <>
      <FavoriteButton song={song} />
      <Link to={`/songs/${song.id}/edit`} className="icon-button" aria-label="Editar" data-tooltip="Editar">
        <Icon name="edit" size={21} />
      </Link>
      <Dropdown
        label="Más acciones"
        items={[
          { label: 'Añadir a listas', icon: 'playlists', onSelect: () => setChoosingPlaylists(true) },
          { label: 'Etiquetas', icon: 'category', onSelect: () => setEditingTags(true) },
          { label: 'Eliminar', icon: 'trash', danger: true, onSelect: () => setConfirmingDelete(true) },
        ]}
      />
    </>
  );

  const hasLyrics = song.sections.length > 0;

  return (
    <>
      <nav className="song-topbar" aria-label="Canción">
        <Link to={playlist ? `/playlists/${playlist.id}` : '/songs'} className="song-topbar__back">
          <Icon name="back" size={20} />
          <span>{playlist ? playlist.name : 'Mis canciones'}</span>
        </Link>
        <div className="song-topbar__actions">{actions}</div>
      </nav>

      <header className="song-hero">
        {(song.category || song.artist || formatHymnReference(song)) && (
          <p className="song-hero__eyebrow">
            {formatHymnReference(song) && <span className="song-hero__hymn">{formatHymnReference(song)}</span>}
            {song.category && <span className="song-hero__category">{song.category}</span>}
            {song.artist && <span className="song-hero__artist">{song.artist}</span>}
          </p>
        )}
        <h1 className="song-hero__title">{formatSongTitle(song.title)}</h1>
        <SongTags tagIds={song.tag_ids} onEdit={() => setEditingTags(true)} className="song-hero__tags" />
      </header>

      {deleteError && <StatusMessage variant="error">{getSongErrorMessage(deleteError)}</StatusMessage>}
      {song.sync_status === SYNC_STATUS.CONFLICT && (
        <StatusMessage
          variant="error"
          title="Esta canción también cambió en otro dispositivo"
          action={
            <Link to="/settings" className="button">
              Elegir versión
            </Link>
          }
        >
          Ves la versión de este dispositivo. Ninguna se sobrescribe hasta que elijas.
        </StatusMessage>
      )}
      {display.preferencesError && (
        <StatusMessage variant="error">No se pudieron cargar tus ajustes de práctica; se usan los predeterminados.</StatusMessage>
      )}

      <div className="song-keybar">
        <SongKeyInfo
          originalKey={display.originalKey}
          practiceKey={display.practiceKey}
          semitones={display.semitones}
          showCurrent={false}
        />
        <TransposeControl
          practiceKey={display.practiceKey}
          semitones={display.semitones}
          onTranspose={(delta) =>
            display.updatePreferences((current) => ({ transpose_semitones: current.transpose_semitones + delta }))
          }
        />
        {hasLyrics && (
          <TextSizeControl fontSize={display.preferences.font_size} onChange={display.updatePreferences} />
        )}
      </div>

      {hasLyrics && (
        // Styled as an instrument control: a play disc set in a forest-green plate.
        <Link to={practiceInPlaylistPath(song.id, playlist?.id)} className="practice-fab" aria-label="Practicar canción">
          <span className="practice-fab__disc" aria-hidden="true">
            <Icon name="play" size={18} filled />
          </span>
          <span className="practice-fab__label">
            Practicar
            {display.practiceKey && <span className="practice-fab__key">en {display.practiceKey}</span>}
          </span>
        </Link>
      )}

      {hasLyrics ? (
        display.ready && (
          <>
            <SongChordsPanel chords={display.songChords} />
            <SongLyricsView
              song={song}
              display={display}
              className="song-lyrics"
              style={{ '--lyrics-scale': display.preferences.font_size / 100 }}
            />
          </>
        )
      ) : (
        <EmptyState
          icon="edit"
          title="Sin letra todavía"
          action={
            <Link to={`/songs/${song.id}/edit`} className="button button--primary">
              Añadir letra y acordes
            </Link>
          }
        >
          Pega la letra y coloca los acordes sobre cada palabra.
        </EmptyState>
      )}

      {playlist ? <PlaylistNavigation playlist={playlist} songId={song.id} /> : <SongbookNavigation songId={song.id} />}
      {choosingPlaylists && <SongPlaylistsDialog song={song} onClose={() => setChoosingPlaylists(false)} />}
      {editingTags && <SongTagsDialog song={song} onClose={() => setEditingTags(false)} />}

      <ConfirmDialog
        open={confirmingDelete}
        title={`¿Eliminar «${song.title}»?`}
        description="Irá a la papelera; puedes restaurarla desde Ajustes."
        confirmLabel="Eliminar"
        destructive
        busy={deleting}
        onConfirm={async () => {
          await runDelete();
          setConfirmingDelete(false);
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </>
  );
}
