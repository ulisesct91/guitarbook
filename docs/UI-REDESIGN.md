# GUITARBOOK — MASTER UI/UX REDESIGN SPECIFICATION

## 1. PROJECT VISION

You are the Lead Product Designer, Senior UI/UX Designer, and Senior Frontend Engineer responsible for redesigning GuitarBook.

Your mission is to transform GuitarBook from a basic song management application into a beautiful, premium, modern musical companion designed specifically for guitar players.

GuitarBook should not look like:
- An administrative dashboard.
- A generic CRUD application.
- A spreadsheet with songs.
- A clone of Spotify.
- A generic SaaS product.

GuitarBook should feel like:

**A modern musical notebook combined with a professional guitar practice tool.**

The visual direction is called:

# MODERN ACOUSTIC

The experience must communicate five emotions:

1. Inspiration: users should feel motivated to pick up their guitar.
2. Musical connection: the interface should have a recognizable musical personality.
3. Concentration: users should be able to follow songs without distractions.
4. Satisfaction: organizing songs, chords, and playlists should feel enjoyable.
5. Control: changing keys, viewing chords, and practicing should be effortless.

The product should feel warm, elegant, premium, intuitive, and musically authentic.

---

# 2. DESIGN PHILOSOPHY

Follow these principles throughout the entire application.

### 2.1 Music first

Music content must always be the visual protagonist.

Lyrics, chords, song titles, and musical information should receive more visual attention than interface controls.

### 2.2 Warm minimalism

Use clean layouts, intentional whitespace, subtle surfaces, and carefully selected colors.

Avoid excessive borders, shadows, gradients, and decorative elements.

### 2.3 Editorial design

Use strong typography, meaningful visual hierarchy, generous spacing, and carefully organized content.

The application should feel like a beautifully designed digital music notebook.

### 2.4 Functional beauty

Every visual decision must improve usability.

Do not sacrifice readability or usability for aesthetics.

### 2.5 Consistency

All screens must share the same design language, component system, spacing rules, typography, and interaction patterns.

---

# 3. VISUAL IDENTITY AND COLOR SYSTEM

The primary visual direction combines:

- Forest green.
- Warm ivory.
- Copper.
- Charcoal.
- Sand.
- Sage.

These colors should establish a recognizable GuitarBook identity.

## 3.1 Official color tokens

Implement these CSS variables:

```css
:root {
  /* Brand */
  --color-primary: #173F35;
  --color-primary-hover: #225548;
  --color-primary-soft: #EAF0EB;

  /* Accent */
  --color-accent: #C4774F;
  --color-accent-soft: #F5EAE2;

  /* Backgrounds */
  --color-background: #F7F5EF;
  --color-surface: #FFFFFF;
  --color-surface-secondary: #EAE7DE;

  /* Text */
  --color-text: #252D29;
  --color-text-secondary: #75847A;
  --color-text-muted: #929A93;

  /* Borders */
  --color-border: #E5E2D9;

  /* Feedback */
  --color-success: #3C8061;
  --color-danger: #C6534B;

  /* Typography */
  --font-heading: "Manrope", sans-serif;
  --font-body: "Inter", sans-serif;

  /* Radius */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-xl: 22px;

  /* Shadows */
  --shadow-card: 0 2px 12px rgba(37, 45, 41, 0.04);
  --shadow-hover: 0 8px 24px rgba(37, 45, 41, 0.08);
}
```

## 3.2 Color usage rules

| Element | Color |
|---|---|
| Main application background | Warm Ivory |
| Sidebar | White |
| Primary buttons | Forest Green |
| Chord labels | Copper |
| Main text | Charcoal |
| Secondary text | Sage |
| Cards | White |
| Borders | Sand |
| Active favorites | Copper |
| Selected navigation | Soft Green |
| Practice interface | Forest Green / Dark theme |

IMPORTANT:

- Do not use pure white as the dominant background.
- Do not use black as the primary brand color.
- Do not introduce random colors.
- Do not use gradients everywhere.
- Maintain strong contrast and accessibility.
- Use copper primarily for musical accents, especially chord identification.

---

# 4. TYPOGRAPHY SYSTEM

Use two typography families.

### Headings: Manrope

Use for:
- Page titles.
- Song titles.
- Section headings.
- Navigation.
- Buttons.
- Important labels.

### Body: Inter

Use for:
- Song lyrics.
- Metadata.
- Descriptions.
- Forms.
- Secondary information.

## Typography scale

| Element | Font size |
|---|---|
| Main page title | 30–34px |
| Song title | 30–34px |
| Section heading | 20px |
| Song lyrics | 19–21px |
| Chord labels | 15–17px |
| Metadata | 13–14px |
| Navigation | 14–15px |
| Buttons | 14–15px |

Typography must have a clear hierarchy.

Lyrics must be comfortable to read for extended periods.

Use appropriate line height, preferably between 1.6 and 1.8 for lyrics.

Avoid excessively bold typography.

---

# 5. GLOBAL APPLICATION LAYOUT

Redesign the application shell.

## Desktop

- Sidebar width: approximately 240px.
- Sidebar background: white.
- Main background: warm ivory.
- Main content should have a controlled maximum width.
- Use generous spacing.
- Avoid unnecessarily narrow content columns.
- Maintain a consistent horizontal alignment.

## Sidebar

Create a premium navigation experience.

Brand:
- GuitarBook logo.
- Forest green identity.
- Music-related iconography.

Navigation:

1. Inicio
2. Mis canciones
3. Mis listas
4. Biblioteca de acordes
5. Añadir canción

Configuration should be separated from primary navigation.

Navigation behavior:
- Subtle hover states.
- Soft green active background.
- Consistent Lucide icons.
- Rounded corners.
- Comfortable spacing.
- Clear visual hierarchy.

The sidebar must feel refined and minimal.

## Mobile

- Replace sidebar with bottom navigation.
- Keep primary actions accessible.
- Optimize song reading.
- Avoid horizontal scrolling.
- Adapt all controls to touch interaction.

---

# 6. SCREEN-BY-SCREEN DESIGN SPECIFICATION

## 6.1 HOME SCREEN

The home screen should feel like entering a personal musical space.

It must not look like an administrative dashboard.

Recommended structure:

### Welcome section

Title:
"Tu espacio musical"

Subtitle:
"Continúa practicando donde te quedaste."

### Continue practicing

A prominent card containing:
- Last opened song.
- Song title.
- Current key.
- Category.
- Continue practicing action.

### Recently played

Display recent songs using elegant song cards.

### Favorites

Quick access to favorite songs.

### My playlists

Examples:
- Alabanzas.
- Canciones para practicar.
- Repertorio dominical.
- Canciones nuevas.

### Main action

A visually prominent "Añadir canción" button.

Avoid unnecessary statistics, charts, and dashboard widgets.

The musical content must be the protagonist.

---

## 6.2 SONG LIBRARY

Create a beautiful and functional song library.

Required features:
- Search.
- Favorites filter.
- Category filter.
- Key filter.
- Playlist organization.
- Recently added.
- Sorting options.

Use a combination of elegant cards and list layouts where appropriate.

Each song should display:
- Song title.
- Original key.
- Current key when relevant.
- Category.
- Favorite status.

The interface should remain visually clean even with hundreds of songs.

Include meaningful empty states.

---

## 6.3 SONG DETAIL SCREEN

THIS IS ONE OF THE MOST IMPORTANT SCREENS IN GUITARBOOK.

The song detail screen should become the visual reference for the entire application.

The current implementation looks too much like a basic document viewer.

Transform it into a premium musical reading experience.

### Header

Include:
- Back navigation.
- Song title.
- Favorite action.
- Edit action.
- More actions when necessary.

The song title must be visually prominent.

Use correct capitalization and typography.

### Song metadata

Display:
- Original key.
- Current playing key.
- Transposition.
- Category.

Metadata should use subtle badges or compact visual elements.

Avoid making metadata look like database fields.

### Chord information

Provide an expandable chord summary.

Users should be able to inspect the chords used in the song.

### Lyrics presentation

Lyrics must be the primary visual element.

Requirements:
- Comfortable reading width.
- 19–21px default font size.
- Generous line height.
- Clear verse and chorus separation.
- Strong chord visibility.
- Correct chord-to-lyric alignment.
- Consistent spacing between musical sections.

Chord labels should use the Copper accent.

Chords must remain visually associated with their corresponding lyric positions.

IMPORTANT:

Never break the existing chord positioning or musical rendering logic.

Changing the key must preserve the correct relationship between lyrics and chords.

Do not replace the current song rendering engine with a simplistic text-only implementation.

### Song detail actions

Include:
- Practice.
- Edit.
- Favorite.
- Transpose.
- Fullscreen.

The main action should be "Practicar canción".

---

## 6.4 CHORD VISUAL SYSTEM

Chords should have their own visual identity.

Use copper for chord labels.

When a chord is selected or clicked:
- Show its guitar diagram.
- Display the chord name.
- Show finger positioning.
- Display useful chord variations when available.

Chord diagrams should be clean, accurate, and easy to understand.

Do not overload the interface with unnecessary information.

The chord library should feel like a professional guitar reference tool.

---

## 6.5 SONG EDITOR

The editor should feel like a musical composition workspace.

It should not look like a generic CRUD form.

Required capabilities:
- Song title.
- Original key.
- Category.
- Lyrics editor.
- Chord placement.
- Verse and chorus organization.
- Save and cancel.
- Preview.

The user must be able to visually associate chords with lyrics.

Preserve the existing visual chord entry workflow.

Make the editor intuitive and minimize unnecessary steps.

Provide clear feedback when saving.

---

## 6.6 PRACTICE MODE

THIS IS A CORE PRODUCT DIFFERENTIATOR.

When users press "Practicar canción", GuitarBook must transition into a dedicated practice experience.

This screen must feel completely different from the administrative application.

### Practice mode principles

- No sidebar.
- No editing actions.
- No unnecessary metadata.
- No distracting interface elements.
- Lyrics are the protagonist.
- Chords must be immediately recognizable.
- Controls must be accessible.

### Required controls

1. Transpose down.
2. Current key.
3. Transpose up.
4. Decrease font size.
5. Increase font size.
6. Autoscroll.
7. Fullscreen.
8. Practice settings.

### Additional capabilities

- Configurable scroll speed.
- Play/pause autoscroll.
- Large readable lyrics.
- Clear chord positioning.
- Dark practice theme.
- Responsive mobile experience.

The practice screen should work beautifully on desktop, tablets, and smartphones.

The controls must remain accessible without interfering with reading.

---

## 6.7 PLAYLISTS

Playlists should feel like personal music collections.

Examples:
- Alabanzas.
- Canciones favoritas.
- Repertorio.
- Para aprender.
- Próximas canciones.

Use attractive playlist cards with:
- Name.
- Song count.
- Optional description.
- Edit action.
- Open action.

Keep the design consistent with the Modern Acoustic identity.

---

## 6.8 CHORD LIBRARY

Create a dedicated chord browsing experience.

Features:
- Search by chord.
- Filter by chord type.
- Major chords.
- Minor chords.
- Seventh chords.
- Suspended chords.
- Variations.
- Guitar diagrams.
- Finger positioning.

Use a clean visual grid.

Chord diagrams should be large enough to be useful.

---

# 7. PRACTICE CONTROL BAR

The practice toolbar should be a persistent and visually distinct component.

Desktop:
- Floating or fixed bottom panel.
- Forest green background.
- White controls.
- Copper accent for active musical information.

Mobile:
- Fixed bottom control area.
- Large touch targets.
- Compact layout.
- Avoid covering lyrics.

Controls:
- Minus key.
- Current key.
- Plus key.
- Font size controls.
- Autoscroll.
- Fullscreen.
- Settings.

The play button should be visually prominent when autoscroll is stopped.

All controls must be functional.

Do not implement decorative controls that do nothing.

---

# 8. RESPONSIVE DESIGN

GuitarBook must be designed for desktop and mobile as first-class experiences.

Breakpoints:

- Mobile: up to 767px.
- Tablet: 768px–1023px.
- Desktop: 1024px and above.

### Desktop

- Persistent sidebar.
- Spacious content.
- Multi-column layouts where useful.
- Optional chord information panels.

### Tablet

- Adapted navigation.
- Reduced horizontal spacing.
- Flexible layouts.

### Mobile

- Bottom navigation.
- Single-column layouts.
- Large touch targets.
- Readable lyrics.
- Accessible practice controls.
- No horizontal overflow.

Test all major screens at multiple viewport sizes.

---

# 9. COMPONENT DESIGN SYSTEM

Create reusable components.

Suggested components:

| Component | Responsibility |
|---|---|
| AppLayout | Main application shell |
| Sidebar | Desktop navigation |
| BottomNavigation | Mobile navigation |
| Button | Primary and secondary actions |
| IconButton | Compact icon actions |
| SongCard | Song presentation |
| SongHeader | Song information |
| ChordBadge | Chord identification |
| ChordDiagram | Guitar chord diagram |
| SongLyrics | Lyrics rendering |
| SongMetadata | Key and category |
| PracticeToolbar | Practice controls |
| SearchBar | Search functionality |
| FilterPanel | Library filters |
| PlaylistCard | Playlist presentation |
| EmptyState | Empty content states |
| Toast | User feedback |
| Modal | Dialog interactions |
| Dropdown | Contextual actions |

All components must use shared design tokens.

Avoid duplicating styles.

Avoid creating unnecessary components for trivial elements.

---

# 10. MICROINTERACTIONS AND ANIMATIONS

GuitarBook should feel responsive and polished.

Implement subtle interactions:

| Interaction | Behavior |
|---|---|
| Song hover | Subtle elevation |
| Favorite action | Small icon animation |
| Key change | Smooth visual feedback |
| Chord click | Open chord diagram |
| Save song | Elegant confirmation |
| Practice mode | Smooth transition |
| Theme change | Subtle transition |
| Button press | Immediate feedback |

Animation guidelines:
- Standard transitions: 150–220ms.
- Use easing functions.
- Avoid excessive motion.
- Respect reduced-motion preferences.
- Do not animate every element.

The application must feel fast and natural.

---

# 11. ICONOGRAPHY

Use Lucide icons consistently.

Requirements:
- Consistent stroke width.
- Consistent sizing.
- Avoid mixing icon families.
- Avoid emojis as interface icons.
- Use recognizable musical icons where appropriate.

Icons should support usability, not replace clear labels when an action is ambiguous.

---

# 12. DARK MODE

Implement a dark theme as a secondary experience.

The default theme should remain Light Modern Acoustic.

Dark mode should use:
- Deep forest green.
- Charcoal surfaces.
- Warm off-white text.
- Muted copper accents.

Avoid pure black backgrounds.

The practice mode should be particularly optimized for dark environments.

---

# 13. ACCESSIBILITY

Follow accessibility best practices.

Requirements:
- Sufficient color contrast.
- Keyboard navigation.
- Visible focus indicators.
- Accessible labels.
- Semantic HTML.
- Appropriate button sizes.
- Touch targets preferably at least 44x44px.
- Support browser zoom.
- Respect reduced-motion preferences.

Never use color as the only way to communicate information.

---

# 14. TECHNICAL CONSTRAINTS

Before implementing anything, inspect the existing project.

Understand:
- Current folder structure.
- Routing.
- Existing components.
- Existing styles.
- State management.
- Song data model.
- Chord data model.
- Chord positioning logic.
- Transposition implementation.
- Practice functionality.
- Responsive behavior.

IMPORTANT:

Preserve existing architecture and business logic.

Do not rewrite the application from scratch.

Do not introduce unnecessary dependencies.

Do not migrate frameworks or languages.

Do not modify data models unless absolutely necessary.

Do not break existing functionality.

The visual redesign must be implemented on top of the current application architecture.

Preserve existing functionality for:
- Creating songs.
- Editing songs.
- Deleting songs.
- Managing favorites.
- Managing playlists.
- Chord placement.
- Transposing songs.
- Rendering lyrics.
- Practice mode.

If an existing implementation differs from this specification, inspect it and determine the safest way to introduce the new design.

Do not silently remove existing features.

---

# 15. DESIGN QUALITY RULES

These rules are mandatory.

NEVER:
- Use generic dashboard templates.
- Use excessive gradients.
- Use excessive shadows.
- Add random decorative elements.
- Use too many accent colors.
- Make everything a card.
- Use inconsistent border radiuses.
- Use arbitrary spacing values.
- Make lyrics too small.
- Sacrifice usability for visual effects.
- Add non-functional buttons.
- Break musical content alignment.
- Create unnecessary visual complexity.

ALWAYS:
- Prioritize musical content.
- Maintain visual hierarchy.
- Use intentional whitespace.
- Keep layouts balanced.
- Reuse design tokens.
- Maintain consistency.
- Optimize reading comfort.
- Design mobile and desktop deliberately.
- Validate all interactions.
- Maintain accessibility.

---

# 16. IMPLEMENTATION STRATEGY

Do not redesign the entire application blindly in one step.

Follow these phases.

## PHASE 1 — PROJECT AUDIT

Inspect the complete existing application.

Identify:
- Existing screens.
- Existing components.
- Current styling architecture.
- Reusable components.
- Functional dependencies.
- Existing technical limitations.

Deliver a concise report describing the current architecture and proposed redesign approach.

Do not modify files yet.

## PHASE 2 — DESIGN SYSTEM

Implement:
- Color tokens.
- Typography.
- Spacing system.
- Radius system.
- Shadows.
- Buttons.
- Inputs.
- Common surfaces.
- Icon conventions.

Establish the foundation before redesigning individual screens.

## PHASE 3 — APPLICATION SHELL

Redesign:
- Global layout.
- Sidebar.
- Navigation.
- Responsive structure.

Validate desktop and mobile.

## PHASE 4 — SONG EXPERIENCE

Redesign:
- Song library.
- Song detail.
- Chord presentation.
- Song editor.

Preserve all existing musical functionality.

## PHASE 5 — PRACTICE EXPERIENCE

Redesign practice mode as a dedicated interface.

Prioritize:
- Reading comfort.
- Chord visibility.
- Transposition.
- Autoscroll.
- Fullscreen.
- Mobile controls.

## PHASE 6 — REMAINING SCREENS

Redesign:
- Home.
- Playlists.
- Chord library.
- Settings.

## PHASE 7 — QUALITY ASSURANCE

Validate:
- No broken functionality.
- No layout overflow.
- No broken chord positioning.
- No broken transposition.
- No broken navigation.
- No broken responsive behavior.
- No inaccessible controls.
- No console errors.

---

# 17. ACCEPTANCE CRITERIA

The redesign is complete only when:

1. GuitarBook has a recognizable visual identity.
2. All screens use the Modern Acoustic design system.
3. The application no longer looks like a generic CRUD dashboard.
4. Song lyrics are comfortable to read.
5. Chords are visually distinctive.
6. Chord positioning remains correct.
7. Transposition works exactly as before.
8. Practice mode feels like a dedicated musical tool.
9. Desktop and mobile experiences are polished.
10. All existing functionality is preserved.
11. Components are reusable.
12. Design tokens are centralized.
13. No unnecessary dependencies were introduced.
14. Accessibility fundamentals are respected.

---

# 18. FINAL CREATIVE DIRECTION

Always remember this:

GuitarBook is not just a place to store lyrics and chords.

It is a personal musical companion.

The user should feel that GuitarBook understands the experience of learning, remembering, organizing, and playing songs.

The interface should inspire users to pick up their guitar.

The overall experience should communicate:

**Warmth. Music. Focus. Simplicity. Elegance.**

The final product should feel like a premium, thoughtfully designed musical application.

Do not simply make the existing interface prettier.

Transform the experience while respecting the existing product and its functionality.

# YOUR FIRST TASK

Start with PHASE 1 — PROJECT AUDIT.

Inspect the existing codebase and report:

1. Current architecture.
2. Existing screens and components.
3. Current styling approach.
4. Reusable components.
5. Potential risks to existing functionality.
6. Recommended implementation sequence.
7. Files that should be created or modified.

Do not start changing code until the audit and implementation plan are presented.

After the audit, wait for approval before proceeding with the redesign.

Your objective is to deliver a cohesive, production-quality GuitarBook experience, not a collection of disconnected visual improvements.
