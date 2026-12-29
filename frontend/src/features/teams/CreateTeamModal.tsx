import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Select, Textarea } from "../../components/ui";
import { useWorkspace } from "../../context/WorkspaceDataContext";

const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Team name must be at least 2 characters.")
    .max(60, "Team name must be 60 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(8, "Description must be at least 8 characters.")
    .max(250, "Description must be 250 characters or fewer."),
  leadId: z.string().min(1, "Please select a team lead."),
  memberIds: z.array(z.string()).min(1, "Select at least one team member."),
});

type CreateTeamFormValues = z.infer<typeof createTeamSchema>;

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateTeamModal({ isOpen, onClose }: CreateTeamModalProps) {
  const { members, createTeam } = useWorkspace();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateTeamFormValues>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: {
      name: "",
      description: "",
      leadId: members[0]?.id ?? "",
      memberIds: members[0] ? [members[0].id] : [],
    },
  });

  const selectedMemberIds = watch("memberIds");

  useEffect(() => {
    if (isOpen) {
      reset({
        name: "",
        description: "",
        leadId: members[0]?.id ?? "",
        memberIds: members[0] ? [members[0].id] : [],
      });
    }
  }, [isOpen, members, reset]);

  const toggleMember = (memberId: string) => {
    const exists = selectedMemberIds.includes(memberId);
    const next = exists
      ? selectedMemberIds.filter((id) => id !== memberId)
      : [...selectedMemberIds, memberId];
    setValue("memberIds", next, { shouldValidate: true });
  };

  const onSubmit = (values: CreateTeamFormValues) => {
    createTeam(values);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Team"
      description="Frontend-only team creation using Week 2 mock workspace state."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          label="Team Name"
          placeholder="e.g., Growth & Analytics"
          error={errors.name?.message}
          {...register("name")}
        />

        <Textarea
          label="Description"
          placeholder="Describe team responsibilities and focus area..."
          error={errors.description?.message}
          {...register("description")}
        />

        <Select
          label="Team Lead"
          error={errors.leadId?.message}
          options={members.map((m) => ({
            value: m.id,
            label: `${m.name} (${m.title})`,
          }))}
          {...register("leadId")}
        />

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            Members
          </span>
          <div className="grid gap-2 sm:grid-cols-2">
            {members.map((member) => {
              const checked = selectedMemberIds.includes(member.id);
              return (
                <label
                  key={member.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-xs transition-colors hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMember(member.id)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="font-medium text-slate-800">
                    {member.name}
                  </span>
                </label>
              );
            })}
          </div>
          {errors.memberIds?.message ? (
            <p className="text-xs text-rose-600" role="alert">
              {errors.memberIds.message}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Add Team
          </Button>
        </div>
      </form>
    </Modal>
  );
}
