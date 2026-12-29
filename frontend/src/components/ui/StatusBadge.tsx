import type { ProjectStatus, TaskStatus } from "../../types/api";
import { PROJECT_STATUS_LABEL, TASK_STATUS_LABEL } from "../../utils/taskHelpers";
import { Badge, type BadgeTone } from "./Badge";

type AnyDomainStatus = TaskStatus | ProjectStatus;

type StatusBadgeProps =
  | {
      status: AnyDomainStatus;
      label?: never;
      tone?: never;
    }
  | {
      label: string;
      tone: "success" | "warning" | "error" | "neutral";
      status?: never;
    };

const STATUS_TONE_MAP: Record<AnyDomainStatus, BadgeTone> = {
  todo: "neutral",
  planned: "neutral",
  in_progress: "indigo",
  active: "indigo",
  in_review: "sky",
  on_hold: "warning",
  completed: "success",
  archived: "neutral",
};

function getStatusLabel(status: AnyDomainStatus): string {
  if (status in TASK_STATUS_LABEL) {
    return TASK_STATUS_LABEL[status as TaskStatus];
  }
  return PROJECT_STATUS_LABEL[status as ProjectStatus];
}

export function StatusBadge(props: StatusBadgeProps) {
  if ("status" in props && props.status) {
    return (
      <Badge tone={STATUS_TONE_MAP[props.status]} withDot>
        {getStatusLabel(props.status)}
      </Badge>
    );
  }

  return (
    <Badge tone={props.tone} withDot>
      {props.label}
    </Badge>
  );
}
