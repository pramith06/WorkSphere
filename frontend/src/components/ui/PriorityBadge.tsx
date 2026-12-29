import type { TaskPriority } from "../../types/domain";
import { TASK_PRIORITY_LABEL } from "../../utils/taskHelpers";
import { Badge, type BadgeTone } from "./Badge";

interface PriorityBadgeProps {
  priority: TaskPriority;
}

const PRIORITY_TONE_MAP: Record<TaskPriority, BadgeTone> = {
  low: "neutral",
  medium: "sky",
  high: "warning",
  urgent: "error",
};

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  return (
    <Badge tone={PRIORITY_TONE_MAP[priority]}>
      {TASK_PRIORITY_LABEL[priority]}
    </Badge>
  );
}
