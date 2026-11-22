type Props = { url: string | undefined; username: string; size?: number; round?: boolean };

// A player's Roblox picture, or a circle with their first letter when Roblox has none.
export default function PlayerAvatar({ url, username, size = 32, round = true }: Props) {
  const shape = { width: size, height: size, borderRadius: round ? '50%' : 12, flex: 'none' as const };
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={`${username}'s Roblox avatar`}
        width={size}
        height={size}
        loading="lazy"
        style={{ ...shape, objectFit: 'cover', background: 'var(--surface-2)' }}
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{
        ...shape,
        display: 'inline-grid',
        placeItems: 'center',
        background: 'var(--brand-2)',
        color: '#fff',
        fontWeight: 700,
        fontSize: size * 0.42,
      }}
    >
      {username.charAt(0).toUpperCase()}
    </span>
  );
}
