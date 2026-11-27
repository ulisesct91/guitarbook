import Modal from '../../../components/ui/Modal.jsx';
import { formatChord } from '../../music-engine/index.js';
import ChordVoicings from './ChordVoicings.jsx';

/** Diagram of a chord tapped in the lyrics. Render only while open. */
export default function ChordDiagramDialog({ chord, onClose }) {
  const name = formatChord(chord);
  return (
    <Modal title={name} onClose={onClose} className="chord-diagram-dialog">
      <ChordVoicings key={name} chord={chord} />
      <div className="modal__actions">
        <button type="button" className="button" onClick={onClose} autoFocus>
          Cerrar
        </button>
      </div>
    </Modal>
  );
}
