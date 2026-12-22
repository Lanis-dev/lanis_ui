# Module UI style guide

The source of truth for these styles is `src/index.css` (`@layer components`).
Use the shared classes rather than copying their Tailwind utilities into each module.
This guide covers authenticated modules, including their demo and loading views.
Landing pages, authentication and legal content have their own composition.
The desktop homepage demo uses the module layout without app navigation. Its module controls sit below the preview. Narrow or touch-first screens use a comparison slider with prerendered dashboard images and a link that opens the live demo. Narrow and touch-first layouts omit both sets of theme controls. On desktop, mode controls sit to the left of the preview and accent colors to the right. The feature section repeats these controls horizontally with a live course detail view. Both sets of controls update the site theme and save the selection in this browser. Comparison captions align with the image edges.

## Layout

- Standard page: `module-page` (full width, centered, maximum 80rem; 1rem padding below 640px, 1.5rem above). Do not add another padded wrapper.
- When the page needs a full-height outer canvas: `module-padding` on that canvas; it shares the width limit and gutters of `module-page`. Existing inner width wrappers may remain, but must not add padding.
- Header: `page-header` (1.5rem bottom margin, 2rem from 640px). Add `page-header-actions` when there are actions: stacked with 1rem gap on mobile, aligned at the top on desktop.
- Sections: `space-y-6`; repeated cards: `gap-4`. Wider content such as lesson timelines may use `gap-6` when grouping information.
- Cards: `card`; clickable cards additionally use `card-hover`. Use `p-4` for dense rows, retaining `card` surfaces and borders. Avoid custom shadows and corner radii for equivalent cards.

## Typography

Keep semantic heading levels independent of size. Use one h1 for the active page.

- Page heading: `page-title`: 24px / 32px line height on mobile; 30px / 36px from 640px; weight 700, tight tracking, surface-900 / surface-100.
- Page description or date range: `page-subtitle`: 14px / 20px on mobile, 16px / 24px from 640px; weight 400; surface-500 / surface-400; 4px top margin.
- Section heading: `section-title`: 18px / 28px, weight 600, surface-900 / surface-100.
- Item heading or dialog title: `item-title`: 16px / 24px, weight 600, same colors.
- Body: `text-sm` (14px / 20px), weight 400. Labels and interactive controls use weight 500. Metadata: `text-xs`, surface-500 / surface-400.
- Empty-state heading: `empty-state-title`: 14px / 20px, weight 500, surface-700 / surface-300. Description: `empty-state-text`. Use `empty-state` and `empty-state-icon` for standalone empty panels.

Preserve truncation, wrapping and layout helpers alongside these classes. Do not add competing font-size, font-weight, text-color or margin utilities to shared typography classes.

## Controls and colors

Use `btn` with `btn-primary`, `btn-secondary` or `btn-ghost`; use `input`, `label` and `badge` for their corresponding controls. Standard buttons are 14px, weight 500, with 10px vertical and 16px horizontal padding. Icons are normally 20px; 16px inside labeled buttons.

Use `SettingsSwitch` for boolean settings so switch dimensions, focus treatment and disabled states stay consistent.

Use `settings-preview-option` alongside `segmented-control-option` for choices with previews, and `settings-preview` for non-interactive miniature previews inside settings choices. Keep illustrative content hidden from assistive technology and provide a visible option label.

Use `segmented-control` with `segmented-control-option` for mutually exclusive settings choices; the selected option is indicated by `aria-checked="true"`.

Use `Select`/`SelectOption` from `components/ui/Select` for dropdowns (Radix), `TimeInput` for editable 24-hour times (React Aria), and `ColorPicker` for compact course-color popovers (Radix + react-colorful). Appearance dialogs use the inline `ThemeColorPicker`. These controls replace browser-native select, time and color pickers on every platform. Give each control a visible label or an accessible name. Popups stay inside their containing modal, restore focus on dismissal, and consume Android back before route navigation. Keep system file-access, biometric, permission, sharing and installation prompts: the platform controls access to those capabilities. Existing styled HTML dialogs remain in use.

Use theme-aware `primary-*`, `secondary-*` and `surface-*` tokens. The secondary palette is derived from the saved homework hex color and is reserved for homework. Settings show a homework preview. All browsers use react-colorful saturation, hue and hex controls for color selection. Pair custom light surfaces and text with dark variants. Keep semantic status colors for errors, warnings and success. Verify light, dark and OLED modes; do not hardcode white text in place of surface-100 for ordinary headings.

A/B school-week markers use `week-tag` with `week-tag-a` (primary) or `week-tag-b` (neutral surface, keeping the secondary palette reserved for homework): a single letter in a small tinted pill, shown next to the lesson period badge (`A` before `5–6 Std.`) instead of a wide `A-Woche` badge. Keep the week and period badges in the same flex group, including on exam cards. Include the full week name as screen-reader text and a tooltip. The compact timetable grid keeps a neutral `bg-white/20` letter chip because its cells use arbitrary class colours.

## Intentional exceptions

Onboarding presents notification topics as full-card toggle buttons. Highlight the selected cards and expose their state with `aria-pressed`. The selection is applied when the user confirms the step. The Notifications settings page uses `SettingsSwitch` for changes that save immediately.

The Android app shows a thin main-page scroll indicator during scrolling and hides it at rest. Nested scroll areas use WebView scrollbar behavior.

Messaging uses the available height with independent scrolling, pane borders and compact controls. On phones, fill the layout’s available height with flex sizing so the demo bar, mobile header, Android navigation and status notices leave room for the panes. The inbox, conversation body and draft fields scroll while pane headers and the reply composer stay visible. The draft header aligns its controls with the form edges, with Discard before the title and Send at the trailing edge. On larger screens, conversations appear in the right pane alongside the inbox. New-message drafts fill the message area at every screen width and hide the inbox. Drafts show the formatting strip and attachment icon above the editor. Replies open the strip from the plus menu. Keep the mode toggle and the reply Close button on the first row, with formatting buttons using the full width below them. The rendered preview uses the editor area and preserves input focus during typing. Its inbox heading uses the standard `page-title`; the mobile inbox uses the surrounding module background. The calendar fills the available page height and grows with its week rows. Calendar content scrolls with the module page. Timetables retain their dense cells. These content layouts do not change the surrounding module typography or gutters.

In the calendar month grid, `calendar-entry` uses category dots for single-day events and a tinted span with chevrons at week boundaries for continuing events.

## Loading skeletons

Use `Skeleton` for placeholder shapes and `SkeletonRegion` for a loading section with one screen-reader status. Use `SkeletonStatus` beside existing content when only a few fields or cells are loading. Match the populated view’s breakpoints, gutters, row heights and card surfaces. Keep known headings and dates visible where they clarify the layout. Use the shared `.skeleton` theme colors and motion, which stops when reduced motion is enabled.

## Review checklist

Check the affected demo routes at a narrow mobile width and desktop width. Include loading, empty and populated states where available. Confirm long titles wrap or truncate appropriately, header actions fit, there is only one set of page gutters, and light/dark/OLED text remains legible. Run `npm run build`. When introducing a new recurring pattern, add its shared class and update this guide in the same PR.

Agents uses compact connection rows and shared controls. OAuth approval uses the existing themed AppIcon and three access presets; individual permissions appear only under Custom.

The dashboard’s winter greeting uses a small interactive snow globe. Its illustration keeps a fixed night-sky, snow and gold palette across themes. The card and text use the standard theme tokens. Snow moves only on activation and respects reduced motion.

In both timetable layouts, school holidays replace routine day columns. Show only the original timetable toggle below the holiday card. Exams and substitution notices on those dates appear when expanded. A full Christmas break uses a night-sky background with high-contrast snow text and the dashboard snow globe.

Easter, summer and autumn use an interactive meadow, beach and woodland in the timetable. The dashboard and mixed weeks use circular crops. Single days off use a cocoa scene. The artwork has fixed seasonal colors, with text on theme surfaces. Activation toggles between two poses, including when reduced motion disables transitions.
