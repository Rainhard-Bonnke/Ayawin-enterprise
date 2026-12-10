import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { SessionToken } from "@/lib/api-v1";
import { describeSessionDevice } from "@/lib/security";

type ActiveSessionsPanelProps = {
  sessions: SessionToken[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onRevoke: (sessionId: string) => void;
};

export function ActiveSessionsPanel({
  sessions,
  loading,
  error,
  onRetry,
  onRevoke,
}: ActiveSessionsPanelProps) {
  return (
    <Card className="mb-6">
      <CardContent className="p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Active sessions</h2>
            <p className="text-sm text-muted-foreground">
              Review and revoke current device sessions for your team.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {loading && (
            <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground" role="status">
              Loading active sessions…
            </div>
          )}
          {!loading && error && (
            <div className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive" role="alert">
              <p>{error}</p>
              <Button variant="ghost" size="sm" onClick={onRetry}>
                Retry
              </Button>
            </div>
          )}
          {!loading && !error && sessions.length === 0 && (
            <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              No active sessions for this company.
            </div>
          )}
          {!loading && !error && sessions.map((session) => (
            <div
              key={session.id}
              className="flex flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="font-medium">{session.full_name || session.username}</div>
                <div className="text-xs text-muted-foreground">{session.email}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {describeSessionDevice(session)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{session.session_type || "user"}</Badge>
                <Button variant="outline" size="sm" onClick={() => onRevoke(session.id)}>
                  Revoke
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
