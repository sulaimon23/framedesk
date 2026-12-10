import type { ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';

export interface SimulationFlags {
  workspaceLatency: Record<string, number>;
  defaultLatencyMs: number;
  rejectNextPublish: boolean;
  timeoutAfterCommit: boolean;
  partialThumbnail: boolean;
  failWorkspaceContent: boolean;
}

interface SimulationPanelProps extends SimulationFlags {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaces: { id: string; name: string }[];
  onChange: (patch: Partial<SimulationFlags>) => void;
  onReset: () => void;
}

const LATENCIES = [0, 1500, 4000];
const label = (ms: number) => (ms === 0 ? 'None' : `${ms} ms`);

function LatencySelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: number;
  onChange: (ms: number) => void;
}) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger id={id} size="sm" className="min-h-11 w-28 md:min-h-8">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LATENCIES.map((ms) => (
          <SelectItem key={ms} value={String(ms)}>
            {label(ms)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ToggleRow({
  id,
  title,
  description,
  checked,
  onCheckedChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <Label htmlFor={id} className="text-sm font-medium">
          {title}
        </Label>
        <p id={`${id}-desc`} className="text-xs text-muted-foreground">
          {description}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-desc`}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="mt-0.5"
      />
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * Developer-only failure injection for the mock API. Fully controlled (open state and
 * flags); mounted only through `src/devtools`, never part of the product chrome.
 */
export function SimulationPanel({
  open,
  onOpenChange,
  workspaces,
  onChange,
  onReset,
  ...flags
}: SimulationPanelProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Developer tools — failure scenarios</SheetTitle>
          <SheetDescription>
            Reproduce slow networks and failures against the mock API. Not part of the product;
            excluded from production builds.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-8 px-4 pb-4">
          <Group title="Scenario A — Workspace switching">
            <p className="text-xs text-muted-foreground">
              Add latency so rapid workspace switches expose stale or out-of-order responses.
            </p>
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="sim-default-latency" className="text-sm font-medium">
                Default latency
              </Label>
              <LatencySelect
                id="sim-default-latency"
                value={flags.defaultLatencyMs}
                onChange={(ms) => onChange({ defaultLatencyMs: ms })}
              />
            </div>
            {workspaces.map((w) => (
              <div key={w.id} className="flex items-center justify-between gap-4">
                <Label htmlFor={`sim-latency-${w.id}`} className="text-sm">
                  {w.name} latency
                </Label>
                <LatencySelect
                  id={`sim-latency-${w.id}`}
                  value={flags.workspaceLatency[w.id] ?? 0}
                  onChange={(ms) =>
                    onChange({ workspaceLatency: { ...flags.workspaceLatency, [w.id]: ms } })
                  }
                />
              </div>
            ))}
            <ToggleRow
              id="sim-fail-content"
              title="Fail workspace content"
              description="Content query errors for the selected workspace; previous rows should be kept."
              checked={flags.failWorkspaceContent}
              onCheckedChange={(v) => onChange({ failWorkspaceContent: v })}
            />
          </Group>
          <Group title="Scenario B — Role & publish rejection">
            <ToggleRow
              id="sim-reject-publish"
              title="Reject next publish"
              description="The next publish or unpublish is rejected with FORBIDDEN, as if your role changed on the server. Nothing is applied."
              checked={flags.rejectNextPublish}
              onCheckedChange={(v) => onChange({ rejectNextPublish: v })}
            />
          </Group>
          <Group title="Scenario C — Uncertain outcome">
            <ToggleRow
              id="sim-timeout-commit"
              title="Timeout after commit"
              description="The publish succeeds on the server but the response times out: the UI shows “Outcome unknown”."
              checked={flags.timeoutAfterCommit}
              onCheckedChange={(v) => onChange({ timeoutAfterCommit: v })}
            />
          </Group>
          <Group title="Scenario D — Processing items">
            <ToggleRow
              id="sim-partial-thumb"
              title="Partial thumbnail data"
              description="The thumbnail field errors on every item; pages still render the rest, with a notice."
              checked={flags.partialThumbnail}
              onCheckedChange={(v) => onChange({ partialThumbnail: v })}
            />
          </Group>
        </div>
        <SheetFooter>
          <Button variant="outline" onClick={onReset} className="min-h-11 md:min-h-9">
            <RotateCcw /> Reset to defaults
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
