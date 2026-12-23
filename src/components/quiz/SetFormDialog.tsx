import { useState, type FormEvent } from "react";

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

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  submitLabel: string;
  initialSubject?: string;
  initialChapter?: string;
  onSubmit: (subject: string, chapter: string) => void;
}

export function SetFormDialog(props: Props) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] rounded-3xl sm:max-w-md">
        {props.open ? <SetForm {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function SetForm({ title, submitLabel, initialSubject, initialChapter, onSubmit, onOpenChange }: Props) {
  const [subject, setSubject] = useState(initialSubject ?? "");
  const [chapter, setChapter] = useState(initialChapter ?? "");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!subject.trim()) return;
    onSubmit(subject, chapter);
    onOpenChange(false);
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogHeader>
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription>Đặt tên theo môn học và chương để dễ tìm lại.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="set-subject">Tên môn</Label>
        <Input
          id="set-subject"
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
          placeholder="Ví dụ: Toán kinh tế"
          className="h-11 rounded-xl text-base"
          autoFocus
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="set-chapter">Chương</Label>
        <Input
          id="set-chapter"
          value={chapter}
          onChange={(event) => setChapter(event.target.value)}
          placeholder="Ví dụ: Chương 1 – Ma trận"
          className="h-11 rounded-xl text-base"
        />
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Hủy
        </Button>
        <Button type="submit" disabled={!subject.trim()}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
