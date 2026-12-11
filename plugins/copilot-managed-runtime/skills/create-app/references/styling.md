# Styling

Apply this baseline without asking for style preferences. Follow the user's explicit design choices. For unspecified choices, use the existing app's components and conventions where available. No palette or color mode is required. Accessibility requirements still apply.

## Plan around the task

- Identify who uses the screen, what they need to decide, and which result tells them they succeeded. Give that result visual priority. For a file search, the query and matching files matter more than a welcome banner.
- Sketch the populated screen in reading order before choosing components. For a lookup tool, a useful sequence is **collection name and source → search or filter → matching records**. Put one clear action next to its query. Do not introduce a separate welcome section or repeat the collection title inside another panel.
- Choose the working area by content: align comparable values in columns, give a summary readable paragraphs, and group profile fields with their labels. On a wide screen, avoid shrinking a table to the width of its controls. On a narrow screen, keep names and long addresses accessible without clipping.

## Build for real use

- Give each screen one recognizable detail tied to its content. Use typography, alignment, and a small set of related colors to carry that detail through the records and controls. For example, file symbols can aid recognition; labeled status marks can help users compare projects. Do not add a legend, statistic, or category unsupported by the data.
- Use labeled native controls. Keep keyboard focus visible. Check small labels and help text at the intended size. Normal text needs at least 4.5:1 contrast against its actual background.
- Use one control height and spacing rhythm for each toolbar. Make the current step's action look like a button, not another input. Keep destructive actions distinct. Pair meaningful color marks with a visible cue, such as bold sender text and an “Unread” label; do not make users infer status from a border.
- Design the populated view first. Keep long names identifiable at narrow widths. Distinguish loading, no matches, and request failure. Show the next useful action when the user can act.
- Keep setup, selection, and results in task order. Until the user can act on the next step, explain what unlocks it rather than displaying a second empty panel of equal weight. Style the existing connector operations; do not change bindings, issue extra requests, or fabricate records for presentation.

## Review one task

Review the initial, populated, and one-match layouts. At a wide viewport, let the working surface end when the records end instead of stretching an empty card. At a narrow viewport, preserve the identifying part of a long name. Remove any label, header, or footer that only repeats information. Keep the primary action, keyboard focus, and result clear in each state.
