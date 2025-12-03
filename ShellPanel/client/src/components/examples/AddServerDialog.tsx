import { useState } from "react";
import AddServerDialog, { ServerFormData } from "../AddServerDialog";
import { Button } from "@/components/ui/button";

export default function AddServerDialogExample() {
  const [open, setOpen] = useState(false);

  const handleSave = (data: ServerFormData) => {
    console.log("Save server:", data);
    setOpen(false);
  };

  return (
    <div className="p-4">
      <Button onClick={() => setOpen(true)}>Open Dialog</Button>
      <AddServerDialog
        open={open}
        onOpenChange={setOpen}
        onSave={handleSave}
      />
    </div>
  );
}
