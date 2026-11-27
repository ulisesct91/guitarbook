
# CLAUDE.md — GuitarBook

## 1. Project Overview

GuitarBook is a personal guitar songbook application.

Its main purpose is to help users learn and practice guitar songs by displaying lyrics with chords positioned directly above the corresponding words.

The application must allow users to:
- Create and manage songs.
- Paste lyrics and visually assign chords to words.
- Display chords above lyrics.
- Transpose entire songs into different keys.
- View guitar chord diagrams.
- Organize songs into playlists.
- Practice songs on desktop and mobile.
- Access songs without an internet connection.
- Synchronize songs between devices.

This is a personal application, not a public social platform.

## 2. Product Principles

Always prioritize:

1. Simplicity.
2. Musical accuracy.
3. Excellent mobile experience.
4. Offline-first functionality.
5. Data integrity.
6. Maintainable architecture.

The application should feel like a dedicated music practice tool, not a generic CRUD dashboard.

Do not introduce features that do not directly improve the guitar learning and practice experience without discussing their value first.

## 3. Technology Stack

Use the following technologies:

- React
- JavaScript (ES Modules)
- Vite
- React Router
- Zustand
- Dexie.js (IndexedDB)
- Supabase
- PostgreSQL
- Tonal.js
- Vitest
- Playwright
- vite-plugin-pwa

### Important restrictions

- JavaScript only. Do not introduce TypeScript.
- Do not use Next.js.
- Do not implement server-side rendering.
- Do not introduce Redux.
- Do not introduce unnecessary state management libraries.
- Do not use Tailwind unless explicitly approved.
- Prefer small, focused dependencies.

## 4. Architecture

Use a feature-based architecture.

Expected structure:

src/
  app/
    App.jsx
    router.jsx
    providers.jsx

  components/
    layout/
    ui/

  features/
    songs/
      pages/
      components/
      hooks/
      services/

    song-editor/
      components/
      hooks/
      utils/

    music-engine/
      services/
      utils/

    chord-library/
      components/
      data/
      services/

    practice/
      components/
      hooks/

    playlists/
      components/
      services/

    settings/
      pages/

  infrastructure/
    database/
    supabase/
    sync/

  store/
  hooks/
  utils/
  styles/

  main.jsx

Follow these architectural boundaries:

- UI components must not contain complex business logic.
- Music engine must be independent of React.
- Music engine must be independent of Supabase.
- Feature modules should own their business logic.
- Infrastructure must be accessed through services.
- Avoid circular dependencies.
- Avoid unnecessary abstractions.

## 5. Main Features

### 5.1 Song Library

Users must be able to:

- View all saved songs.
- Search by title or artist.
- Filter by category.
- Filter by musical key.
- Mark songs as favorites.
- Open, edit, and delete songs.

Each song contains:

- Title.
- Artist.
- Original musical key.
- Category.
- Sections.
- Lyrics.
- Chord events.
- Favorite status.
- Creation and modification timestamps.

### 5.2 Visual Song Editor

This is one of the most important features.

The user must be able to:

1. Create a song.
2. Enter song metadata.
3. Paste complete lyrics.
4. Divide lyrics into sections.
5. Select a word using mouse or touch.
6. Open a chord selector.
7. Assign a chord to the selected word.
8. Edit or remove assigned chords.
9. Save changes automatically.

Supported sections:

- Intro
- Verse
- Chorus
- Bridge
- Pre-Chorus
- Outro
- Instrumental
- Custom

The editor must support chord placement:

- At the beginning of a word.
- At a specific character position.
- At the beginning of a line without a word anchor.

### 5.3 Chord Positioning

Do not represent songs using plain text and manually inserted spaces.

Store lyrics and chord events separately.

Each chord event must contain:

- Unique ID.
- Root note.
- Chord quality.
- Optional bass note.
- Character position.
- Anchor text.
- Anchor start.
- Anchor end.

The editor must preserve valid chord anchors when lyrics are modified.

When anchors become ambiguous, ask the user to resolve them rather than silently moving chords.

### 5.4 Music Engine

The music engine is critical.

Use Tonal.js as a musical theory utility where appropriate.

Implement independent services for:

- Chord parsing.
- Chord validation.
- Note transposition.
- Chord transposition.
- Key handling.
- Enharmonic notation.
- Chord symbol formatting.

The engine must support:

- Major chords.
- Minor chords.
- Diminished chords.
- Augmented chords.
- Dominant seventh chords.
- Major seventh chords.
- Minor seventh chords.
- Suspended chords.
- Extended chords.
- Slash chords.
- Chords with alterations.

Examples:

G
Em
D7
Cmaj7
F#m7
G/B
Bb
Bdim

#### Transposition rules

- Never overwrite original chord data.
- Transposition must be calculated from the original chord.
- Preserve chord quality and extensions.
- Preserve slash chord intervals.
- Support semitone increments and decrements.
- Support destination key selection.
- Respect enharmonic spelling where possible.

The user must be able to transpose songs without editing the original data.

### 5.5 Practice Mode

Practice mode must provide:

- Large readable lyrics.
- Chords positioned above words.
- Chord diagrams on selection.
- Font size controls.
- Fullscreen mode.
- Automatic scrolling.
- Manual scrolling.
- Transposition controls.
- Original key information.
- Current practice key information.

Transposition controls must be accessible without entering the song editor.

### 5.6 Chord Library

Provide guitar chord diagrams and alternative fingerings.

Chord diagrams must display:

- Strings.
- Frets.
- Finger positions.
- Open strings.
- Muted strings.
- Suggested fingering.

Do not invent chord diagrams. Use validated chord voicings.

### 5.7 Playlists

Users must be able to:

- Create playlists.
- Rename playlists.
- Add and remove songs.
- Reorder songs.
- Open songs directly from a playlist.

Examples:

- Songs to practice.
- Sunday songs.
- Easy songs.
- Favorite songs.

## 6. Data Model

Use PostgreSQL as the cloud database and Dexie.js as the local database.

Main entities:

### songs

- id
- user_id
- title
- artist
- original_key
- category
- is_favorite
- version
- created_at
- updated_at
- deleted_at

### song_sections

- id
- song_id
- type
- name
- position

### song_lines

- id
- section_id
- lyrics
- position

### chord_events

- id
- line_id
- char_position
- anchor_text
- anchor_start
- anchor_end
- root
- quality
- bass
- position

### playlists

- id
- user_id
- name
- created_at
- updated_at

### playlist_songs

- playlist_id
- song_id
- position

### song_preferences

- song_id
- transpose_semitones
- notation
- font_size

Use UUIDs for entity identifiers.

Use foreign keys and appropriate indexes.

Use database migrations for schema changes.

Never silently delete user data.

## 7. Offline-First Architecture

The application must work without an internet connection.

Use IndexedDB through Dexie.js.

Rules:

1. Read data from local storage first.
2. Save local changes immediately.
3. Mark modified records as pending synchronization.
4. Synchronize when connectivity returns.
5. Download remote changes.
6. Update local records.
7. Mark successful operations as synchronized.

Do not make essential functionality dependent on Supabase availability.

Implement:

- Local persistence.
- Synchronization queue.
- Retry handling.
- Soft deletion.
- Conflict detection.
- Conflict resolution interface.
- JSON backup and restore.

Use optimistic concurrency with record versions.

Never silently overwrite a newer remote version.

## 8. User Interface

The application must be responsive.

### Desktop

Use a sidebar navigation layout.

### Mobile

Use bottom navigation with:

- Home.
- Songs.
- Add.
- Playlists.
- Settings.

### Design direction

- Modern.
- Minimal.
- Clean.
- Music-oriented.
- High readability.
- Comfortable spacing.
- Clear visual hierarchy.

Practice mode must prioritize lyrics and chords.

Avoid excessive cards, decorations, animations, and unnecessary UI elements.

Support light and dark themes.

All interactive controls must have accessible labels and keyboard support where appropriate.

## 9. Routing

Expected routes:

/
 /songs
 /songs/new
 /songs/:id
 /songs/:id/edit
 /playlists
 /playlists/:id
 /chords
 /settings

Use React Router.

## 10. State Management

Use Zustand for lightweight global application state.

Use Dexie.js for persistent local data.

Use TanStack Query when remote server state and synchronization queries benefit from it.

Avoid duplicating the same state across multiple stores.

Keep editor state separate from general application state.

## 11. Testing Requirements

Use Vitest for unit tests.

Use Playwright for end-to-end tests.

Prioritize testing:

- Chord parser.
- Chord transposition.
- Key transposition.
- Enharmonic notation.
- Chord positioning.
- Anchor reconciliation.
- Song persistence.
- Offline behavior.
- Synchronization.
- Conflict detection.

Important transposition tests:

G -> A = A
Em -> F#m
D7 -> E7
Cmaj7 -> Dmaj7
G/B -> A/C#
Am7 -> Bm7
Bdim -> Cdim

Test repeated transpositions to ensure the original chord is never modified.

## 12. Development Workflow

Work incrementally.

Do not implement the entire application in one task.

For every task:

1. Inspect the existing code.
2. Identify affected modules.
3. Explain the implementation approach.
4. Implement only the requested scope.
5. Add or update tests.
6. Run relevant tests.
7. Report modified files.
8. Report any remaining issues.

Do not rewrite working modules without a concrete reason.

Do not introduce dependencies without explaining why they are needed.

Do not leave placeholder implementations for core functionality.

## 13. Git and Code Quality

- Use descriptive component and function names.
- Keep functions focused.
- Prefer composition over complicated inheritance.
- Avoid duplicated business logic.
- Avoid unnecessary comments.
- Add comments for non-obvious musical calculations.
- Handle errors explicitly.
- Avoid hardcoded environment credentials.
- Never commit secrets.
- Keep .env.example updated.

## 14. Environment Variables

Use:

VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

Never expose service-role keys in frontend code.

Configure Supabase Row Level Security for user-owned records.

## 15. Definition of Done

A feature is complete only when:

- It works on desktop and mobile.
- It handles loading and error states.
- It preserves user data.
- It works with the offline architecture where applicable.
- Tests pass.
- It respects the architectural boundaries.
- No unrelated functionality has been broken.

## 16. Product Priorities

Development priority:

1. Song creation and storage.
2. Visual lyrics and chord editor.
3. Accurate chord transposition.
4. Practice mode.
5. Chord diagrams.
6. Offline support.
7. Cloud synchronization.
8. Playlists and advanced features.

The primary product goal is:

"Let the guitarist focus on playing music instead of remembering lyrics and chords."

Always optimize engineering decisions around this goal.
