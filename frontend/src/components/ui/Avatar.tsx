import type { TeamMember } from "../../types/domain";
import { cn } from "../../utils/cn";

type AvatarSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-7 w-7 text-xs",
  md: "h-9 w-9 text-xs",
  lg: "h-12 w-12 text-sm",
};

interface AvatarProps {
  name: string;
  initials: string;
  colorClass?: string;
  size?: AvatarSize;
  className?: string;
}

export function Avatar({
  name,
  initials,
  colorClass = "bg-indigo-600",
  size = "sm",
  className,
}: AvatarProps) {
  return (
    <span
      title={name}
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-2 ring-white",
        colorClass,
        SIZE_CLASSES[size],
        className
      )}
    >
      {initials}
    </span>
  );
}

interface AvatarGroupProps {
  members: TeamMember[];
  max?: number;
  size?: AvatarSize;
}

export function AvatarGroup({
  members,
  max = 4,
  size = "xs",
}: AvatarGroupProps) {
  const visible = members.slice(0, max);
  const overflow = members.length - visible.length;

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((member) => (
        <Avatar
          key={member.id}
          name={member.name}
          initials={member.initials}
          colorClass={member.avatarColor}
          size={size}
        />
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-full bg-slate-200 font-semibold text-slate-700 ring-2 ring-white",
            SIZE_CLASSES[size]
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
