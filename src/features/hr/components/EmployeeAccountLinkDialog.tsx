import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type EmployeeAccountLinkDialogProps = {
  employeeName: string;
  email: string;
  saving: boolean;
  onEmailChange: (email: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

export function EmployeeAccountLinkDialog({
  employeeName,
  email,
  saving,
  onEmailChange,
  onClose,
  onSubmit,
}: EmployeeAccountLinkDialogProps) {
  return (
    <Dialog open={Boolean(employeeName)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link employee login</DialogTitle>
          <DialogDescription>
            {employeeName} can use My Work only after linking an active account with the same
            company email.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Employee login email</Label>
          <Input type="email" value={email} onChange={(event) => onEmailChange(event.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={saving || !email.trim()} onClick={onSubmit}>
            {saving ? "Linking..." : "Link account"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
