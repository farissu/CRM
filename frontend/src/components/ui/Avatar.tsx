import clsx from 'clsx';

type AvatarSize = 'sm' | 'md' | 'lg';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

// Biru Senja avatar gradients. Each keeps white initials at a readable contrast.
const AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #3f6590 0%, #6f9cc8 100%)',
  'linear-gradient(135deg, #c96f4a 0%, #e9a07c 100%)',
  'linear-gradient(135deg, #2f4a66 0%, #597ea3 100%)',
  'linear-gradient(135deg, #4f8a7e 0%, #7fb3a6 100%)',
  'linear-gradient(135deg, #6a5f9e 0%, #9a8fc6 100%)',
] as const;

/** The same name always gets the same gradient. */
function gradientFor(name: string): string {
  const hash = Array.from(name).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

interface AvatarProps {
  name: string;
  size?: AvatarSize;
  className?: string;
}

export default function Avatar({ name, size = 'md', className }: AvatarProps) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <div
      className={clsx(
        'rounded-full text-white font-medium flex items-center justify-center flex-shrink-0',
        SIZE_CLASSES[size],
        className,
      )}
      style={{ backgroundImage: gradientFor(name) }}
      aria-hidden
    >
      {initial}
    </div>
  );
}
