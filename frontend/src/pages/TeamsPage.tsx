import { Plus, Users } from "lucide-react";
import { useState } from "react";
import { Avatar, Badge, Button, PageHeader } from "../components/ui";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { CreateTeamModal } from "../features/teams/CreateTeamModal";
import type { TeamMember } from "../types/domain";

export function TeamsPage() {
  const { teams, getMemberById } = useWorkspace();
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        description="Preview functional teams and member rosters (mock Week 2/3 data; Teams API arrives in later weeks)."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setModalOpen(true)}
          >
            Add Team
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {teams.map((team) => {
          const teamMembers = team.memberIds
            .map((id) => getMemberById(id))
            .filter((m): m is TeamMember => Boolean(m));
          const lead = getMemberById(team.leadId);

          return (
            <section
              key={team.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900">
                        {team.name}
                      </h2>
                      <Badge tone="neutral">Mock Preview</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {team.description}
                    </p>
                  </div>
                  <Badge tone="indigo">
                    <Users className="h-3 w-3" />
                    {teamMembers.length}{" "}
                    {teamMembers.length === 1 ? "member" : "members"}
                  </Badge>
                </div>

                {lead ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Team Lead:{" "}
                    <span className="font-semibold text-slate-800">
                      {lead.name}
                    </span>
                  </p>
                ) : null}

                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Members
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {teamMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <Avatar
                          name={member.name}
                          initials={member.initials}
                          colorClass={member.avatarColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {member.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {member.title}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <CreateTeamModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
