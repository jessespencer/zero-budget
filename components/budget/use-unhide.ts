import { useTransition } from "react";
import {
  unarchiveCategoryWithSnapshot,
  restoreUnarchiveCategorySnapshot,
  unarchiveGroupWithSnapshot,
  restoreUnarchiveGroupSnapshot,
} from "@/app/(app)/budget/actions";
import { useToast } from "@/components/ui/toast";
import { useUndoRedo } from "@/lib/use-undo-redo";
import type { MutationEntry, MutationId } from "@/lib/use-undo-redo";

type Named = { id: string; name: string };

/**
 * Unhide a category or group with undo and a toast. Shared by the Hidden
 * section and the hidden-overspending banner.
 *
 * Unhide lands the row back in its group, usually scrolled away from where the
 * click happened — the effect is off-screen, which CLAUDE.md's table answers
 * with a toast.
 */
export function useUnhide(onMutate: (entry: MutationEntry) => MutationId) {
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  // The undo stack is a module singleton, so this reaches the same stack
  // budget-table pushes to — no need to thread undoEntry down as a prop.
  const { undoEntry } = useUndoRedo();

  const unhideGroup = (group: Named) => {
    startTransition(async () => {
      try {
        const snapshot = await unarchiveGroupWithSnapshot(group.id);
        const entryId = onMutate({
          label: `Unhide "${group.name}"`,
          forward: async () => {
            await unarchiveGroupWithSnapshot(group.id);
          },
          backward: async () => {
            await restoreUnarchiveGroupSnapshot(snapshot);
          },
        });
        toast({
          message: `Unhid group "${group.name}"`,
          action: { label: "Undo", onClick: () => undoEntry(entryId) },
        });
      } catch {
        toast({
          message: `Couldn't unhide "${group.name}". Nothing was changed.`,
          variant: "error",
        });
      }
    });
  };

  const unhideCategory = (category: Named) => {
    startTransition(async () => {
      try {
        const snapshot = await unarchiveCategoryWithSnapshot(category.id);
        const entryId = onMutate({
          label: `Unhide "${category.name}"`,
          forward: async () => {
            await unarchiveCategoryWithSnapshot(category.id);
          },
          backward: async () => {
            await restoreUnarchiveCategorySnapshot(snapshot);
          },
        });
        toast({
          message: `Unhid "${category.name}"`,
          action: { label: "Undo", onClick: () => undoEntry(entryId) },
        });
      } catch {
        toast({
          message: `Couldn't unhide "${category.name}". Nothing was changed.`,
          variant: "error",
        });
      }
    });
  };

  return { unhideGroup, unhideCategory, isPending };
}
