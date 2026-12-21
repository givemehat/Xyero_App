import { EmojiPicker } from 'frimousse';

/**
 * Lazy-loaded accessible virtualized emoji picker powered by Frimousse (MIT).
 * Kept in its own async chunk so it never bloats first paint or sheet open.
 */
export default function EmojiPickerLazy({
  onSelect,
}: {
  onSelect: (emoji: string) => void;
}) {
  return (
    <EmojiPicker.Root
      className="flex h-[280px] w-full max-w-[320px] flex-col rounded-2xl border border-line bg-panel text-ink shadow-xl overflow-hidden"
      onEmojiSelect={({ emoji }) => onSelect(emoji)}
    >
      <div className="border-b border-line p-2">
        <EmojiPicker.Search
          autoFocus
          placeholder="Search emoji…"
          className="h-9 w-full rounded-lg border border-line bg-subtle px-3 text-xs text-ink placeholder:text-muted focus:border-action"
        />
      </div>
      <EmojiPicker.Viewport className="relative flex-1 overflow-y-auto px-2 pb-2">
        <EmojiPicker.Loading className="flex h-full items-center justify-center text-xs text-muted">
          Loading emojis…
        </EmojiPicker.Loading>
        <EmojiPicker.Empty className="flex h-full items-center justify-center text-xs text-muted">
          No emoji found.
        </EmojiPicker.Empty>
        <EmojiPicker.List
          className="select-none pb-2"
          components={{
            CategoryHeader: ({ category, ...props }) => (
              <div
                {...props}
                className="sticky top-0 z-10 bg-panel/95 px-1.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted"
              >
                {category.label}
              </div>
            ),
            Row: ({ children, ...props }) => (
              <div {...props} className="grid grid-cols-8 gap-0.5">
                {children}
              </div>
            ),
            Emoji: ({ emoji, ...props }) => (
              <button
                type="button"
                {...props}
                className="grid size-8 place-items-center rounded-lg text-lg transition-colors hover:bg-subtle data-[active]:bg-action/20"
              >
                {emoji.emoji}
              </button>
            ),
          }}
        />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  );
}
