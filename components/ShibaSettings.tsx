"use client";

import { useEffect, useState } from "react";
import type { Coat } from "@/types";
import CoatPicker from "@/components/CoatPicker";

export const DEFAULT_NAME = "Mochi";

export default function ShibaSettings({
  open,
  onClose,
  coat,
  name,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  coat: Coat;
  name: string;
  onSave: (next: { name: string; coat: Coat }) => void;
}) {
  // Draft state — edits only take effect when "Save" is pressed.
  const [draftName, setDraftName] = useState(name);
  const [draftCoat, setDraftCoat] = useState<Coat>(coat);

  // Reset the draft to the live values each time the modal opens.
  useEffect(() => {
    if (open) {
      setDraftName(name);
      setDraftCoat(coat);
    }
  }, [open, name, coat]);

  const cleanName = draftName.trim() || DEFAULT_NAME;
  const dirty = cleanName !== name || draftCoat !== coat;

  function save() {
    onSave({ name: cleanName, coat: draftCoat });
    onClose();
  }

  return (
    <div
      className={`fixed inset-0 z-50 items-center justify-center bg-stone-900/20 p-4 backdrop-blur-sm ${
        open ? "flex" : "hidden"
      }`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-amber-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-medium uppercase tracking-wide text-stone-500">
            Customize your Shiba
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-full p-1 text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-600"
          >
            ✕
          </button>
        </div>

        <label className="block">
          <span className="text-xs uppercase tracking-wide text-stone-500">
            Name
          </span>
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            maxLength={20}
            placeholder={DEFAULT_NAME}
            className="mt-1.5 w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 text-sm text-stone-800 outline-none transition-colors focus:border-amber-400 focus:bg-white"
          />
        </label>

        <div className="mt-5">
          <span className="text-xs uppercase tracking-wide text-stone-500">
            Coat
          </span>
          <div className="mt-2">
            <CoatPicker coat={draftCoat} onChange={setDraftCoat} />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-full bg-stone-100 px-4 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-200"
          >
            Cancel
          </button>
          <button
            onClick={save}
            disabled={!dirty}
            className="rounded-full bg-amber-500 px-5 py-2 text-sm text-white shadow-sm transition-colors hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400 disabled:shadow-none"
          >
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
