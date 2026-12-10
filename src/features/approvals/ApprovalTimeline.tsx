export function ApprovalTimeline({ actions }: { actions: unknown }) {
  const events = Array.isArray(actions) ? (actions as Array<Record<string, unknown>>) : [];
  if (!events.length) return <p className="text-xs text-muted-foreground">No actions recorded.</p>;
  return (
    <ol className="space-y-2 border-l pl-3">
      {events.map((event, index) => (
        <li key={`${String(event.timestamp || index)}-${index}`} className="text-xs">
          <span className="font-medium capitalize">{String(event.action || "action")}</span>
          {event.actorId != null && (
            <span className="text-muted-foreground"> · {String(event.actorId)}</span>
          )}
          {event.comment != null && (
            <p className="text-muted-foreground">{String(event.comment)}</p>
          )}
          {event.timestamp != null && (
            <time className="text-muted-foreground">
              {new Date(String(event.timestamp)).toLocaleString()}
            </time>
          )}
        </li>
      ))}
    </ol>
  );
}
