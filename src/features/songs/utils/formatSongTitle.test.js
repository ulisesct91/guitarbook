import { describe, expect, it } from 'vitest';
import { formatSongTitle } from './formatSongTitle.js';

describe('formatSongTitle', () => {
  it('turns ALL CAPS titles into sentence case and drops the final period', () => {
    expect(formatSongTitle('ABRE TU MI CORAZÓN.')).toBe('Abre tu mi corazón');
    expect(formatSongTitle('¡ÉL VIVE HOY!')).toBe('¡Él vive hoy!');
    expect(formatSongTitle('ÑANDÚ')).toBe('Ñandú');
  });

  it('starts each sentence with a capital and keeps roman numerals', () => {
    expect(formatSongTitle('SANTO. GLORIA A DIOS')).toBe('Santo. Gloria a dios');
    expect(formatSongTitle('SALMO II')).toBe('Salmo II');
  });

  it('leaves titles that already use lower case as written', () => {
    expect(formatSongTitle('Cuán grande es Él')).toBe('Cuán grande es Él');
    expect(formatSongTitle('Let It Be.')).toBe('Let It Be');
  });

  it('keeps an intentional ellipsis and tidies spaces', () => {
    expect(formatSongTitle('Y  sigo esperando...')).toBe('Y sigo esperando...');
    expect(formatSongTitle('  Amigo soy de Dios . ')).toBe('Amigo soy de Dios');
  });

  it('copes with titles without letters or missing titles', () => {
    expect(formatSongTitle('23')).toBe('23');
    expect(formatSongTitle(undefined)).toBe('');
  });
});
