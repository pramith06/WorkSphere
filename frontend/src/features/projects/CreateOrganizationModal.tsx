import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Textarea } from "../../components/ui";
import { useWorkspace } from "../../context/WorkspaceDataContext";
import { useCreateOrganizationMutation } from "../../hooks/useWorkspaceApi";

const createOrgSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(150, "Organization name must be 150 characters or fewer."),
  slug: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(val),
      "Slug must use lowercase letters, numbers, and hyphens only."
    ),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional(),
});

type CreateOrgFormValues = z.infer<typeof createOrgSchema>;

interface CreateOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (organizationId: string) => void;
}

export function CreateOrganizationModal({
  isOpen,
  onClose,
  onCreated,
}: CreateOrganizationModalProps) {
  const { addLocalActivity } = useWorkspace();
  const createOrgMutation = useCreateOrganizationMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateOrgFormValues>({
    resolver: zodResolver(createOrgSchema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      createOrgMutation.reset();
      reset({ name: "", slug: "", description: "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reset]);

  const onSubmit = async (values: CreateOrgFormValues) => {
    const created = await createOrgMutation.mutateAsync({
      name: values.name,
      slug: values.slug || undefined,
      description: values.description || undefined,
    });
    addLocalActivity("created organization", created.name);
    onClose();
    onCreated?.(created.id);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Organization"
      description="Persists to PostgreSQL via POST /api/v1/organizations (Week 3 pre-auth mode)."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {createOrgMutation.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {createOrgMutation.error instanceof Error
              ? createOrgMutation.error.message
              : "Failed to create organization."}
          </div>
        ) : null}

        <Input
          label="Organization Name"
          placeholder="e.g., Acme Engineering"
          error={errors.name?.message}
          {...register("name")}
        />

        <Input
          label="Slug (Optional)"
          placeholder="e.g., acme-engineering (auto-generated if blank)"
          error={errors.slug?.message}
          {...register("slug")}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Workspace mission or team overview..."
          error={errors.description?.message}
          {...register("description")}
        />

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={createOrgMutation.isPending}>
            Create Organization
          </Button>
        </div>
      </form>
    </Modal>
  );
}
