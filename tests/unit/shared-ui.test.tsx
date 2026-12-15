import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Inbox } from "lucide-react";
import { NexoraLogo } from "@/components/shared/nexora-logo";
import { EmptyState } from "@/components/shared/empty-state";

describe("shared UI components", () => {
  it("renders NEXORA CRM wordmark when expanded and hides text when collapsed", () => {
    const { rerender } = render(<NexoraLogo />);
    expect(screen.getByText("NEXORA")).toBeInTheDocument();
    expect(screen.getByText("CRM")).toBeInTheDocument();

    rerender(<NexoraLogo collapsed />);
    expect(screen.queryByText("NEXORA")).not.toBeInTheDocument();
  });

  it("renders empty state title and description", () => {
    render(
      <EmptyState
        icon={Inbox}
        title="No records found"
        description="Create your first lead to begin tracking pipeline activity."
      />
    );
    expect(screen.getByText("No records found")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Create your first lead to begin tracking pipeline activity."
      )
    ).toBeInTheDocument();
  });
});
