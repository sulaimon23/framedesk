import { useId, useState, type FormEvent } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Visibility } from '@/graphql/generated/graphql';
import { errorMessage } from '@/lib/errors';
import { humanize } from '@/lib/utils';
import { VISIBILITIES, type ContentItem } from './types';
import { useUpdateMetadata } from './useUpdateMetadata';

interface FormState {
  title: string;
  description: string;
  visibility: Visibility;
  /** The version these values were read from; sent as `expectedUpdatedAt`. */
  baseUpdatedAt: string;
}

function seed(c: ContentItem): FormState {
  return {
    title: c.title,
    description: c.description ?? '',
    visibility: c.visibility,
    baseUpdatedAt: c.updatedAt,
  };
}

interface EditMetadataDialogProps {
  content: ContentItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Network read of the item; resolves to the latest version (or null if gone). */
  reloadContent: () => Promise<ContentItem | null | undefined>;
  /** Called after a FORBIDDEN so permissions are re-read and the UI re-gates. */
  onForbidden: () => void;
}

export function EditMetadataDialog(props: EditMetadataDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>
        {/* Radix unmounts content when closed, so every open seeds a fresh form. */}
        <EditMetadataForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function EditMetadataForm({
  content,
  onOpenChange,
  reloadContent,
  onForbidden,
}: EditMetadataDialogProps) {
  const ids = useId();
  const [form, setForm] = useState<FormState>(() => seed(content));
  const [titleError, setTitleError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const { update, loading } = useUpdateMetadata(content.workspaceId, content.id);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setTitleError('Title is required.');
      return;
    }
    setTitleError(null);
    const result = await update(
      { title, description: form.description.trim() || null, visibility: form.visibility },
      form.baseUpdatedAt,
    );
    if (result.ok) {
      toast.success('Saved');
      onOpenChange(false);
      return;
    }
    switch (result.code) {
      case 'CONFLICT':
        // Keep the dialog (and the user's edits) open; let them decide.
        setConflict(true);
        return;
      case 'FORBIDDEN':
        // UI gating said yes, the server said no: the server wins. Re-sync and close.
        toast.error(errorMessage('FORBIDDEN'));
        onForbidden();
        onOpenChange(false);
        return;
      default:
        // NETWORK included: retrying is safe here because a retry of an applied write
        // comes back as CONFLICT (expectedUpdatedAt no longer matches).
        toast.error(errorMessage(result.code));
    }
  }

  async function reloadLatest() {
    setReloading(true);
    try {
      const latest = await reloadContent();
      if (!latest) {
        toast.error(errorMessage('NOT_FOUND'));
        onOpenChange(false);
        return;
      }
      setForm(seed(latest));
      setConflict(false);
    } catch {
      toast.error(errorMessage('NETWORK'));
    } finally {
      setReloading(false);
    }
  }

  const busy = loading || reloading;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Edit details</DialogTitle>
        <DialogDescription>Update the title, description and visibility.</DialogDescription>
      </DialogHeader>

      {conflict && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-status-unknown/30 bg-status-unknown/10 p-3 text-sm"
        >
          <div className="flex gap-2">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-status-unknown" />
            <div>
              <p className="font-medium">This item was changed elsewhere</p>
              <p className="text-muted-foreground">
                Reload the latest version to continue. Your unsaved edits will be replaced.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void reloadLatest()}
            disabled={reloading}
            className="self-start"
          >
            {reloading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            Reload latest
          </Button>
        </div>
      )}

      <div className="grid gap-2">
        <Label htmlFor={`${ids}-title`}>Title</Label>
        <Input
          id={`${ids}-title`}
          value={form.title}
          required
          aria-invalid={!!titleError || undefined}
          aria-describedby={titleError ? `${ids}-title-error` : undefined}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
        />
        {titleError && (
          <p id={`${ids}-title-error`} className="text-xs text-destructive">
            {titleError}
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Label htmlFor={`${ids}-description`}>Description</Label>
        <Textarea
          id={`${ids}-description`}
          value={form.description}
          rows={3}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
        />
      </div>

      <div className="grid gap-2">
        <Label id={`${ids}-visibility-label`} htmlFor={`${ids}-visibility`}>
          Visibility
        </Label>
        <Select
          value={form.visibility}
          onValueChange={(v) => setForm((f) => ({ ...f, visibility: v as Visibility }))}
        >
          <SelectTrigger
            id={`${ids}-visibility`}
            aria-labelledby={`${ids}-visibility-label`}
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {VISIBILITIES.map((v) => (
              <SelectItem key={v} value={v}>
                {humanize(v)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || conflict} className="active:scale-[0.98]">
          {loading && <Loader2 className="animate-spin" />}
          {loading ? 'Saving…' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  );
}
