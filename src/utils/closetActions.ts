// Putting on and deleting a saved look, with the message each one leaves.
import { t as translate } from '../i18n';
import { useAppStore } from '../stores/AppStore';
import { formatClosetApplySummary, useCosmeticsClosetStore, type CosmeticLook } from '../stores/cosmeticsClosetStore';

const toastError = (err: unknown) => useAppStore.getState().addToast(String(err), 'error');

export async function wearLook(look: CosmeticLook): Promise<void> {
  const user = useAppStore.getState().currentUser;
  const closet = useCosmeticsClosetStore.getState();
  if (!user?.user_id || closet.applyingLookId) return;
  try {
    const result = await closet.applyLook(look.id, user.user_id, user.login || user.username || '');
    const { message, kind } = formatClosetApplySummary(result, translate);
    useAppStore.getState().addToast(message, kind);
  } catch (err) {
    toastError(err);
  }
}

export async function deleteLookWithUndo(look: CosmeticLook): Promise<void> {
  const before = useCosmeticsClosetStore.getState().looks.map((l) => l.id);
  try {
    await useCosmeticsClosetStore.getState().deleteLook(look.id);
  } catch (err) {
    toastError(err);
    return;
  }
  useAppStore.getState().addToast(translate('closet-actions-deleted', { name: look.name }), 'info', {
    label: translate('common-undo'),
    onClick: () => {
      void (async () => {
        try {
          const looks = await useCosmeticsClosetStore.getState().saveLook(look);
          const added = looks.map((l) => l.id).filter((id) => !before.includes(id));
          const order = [...before.filter((id) => looks.some((l) => l.id === id)), ...added];
          if (order.length > 1) await useCosmeticsClosetStore.getState().reorderLooks(order);
        } catch (err) {
          toastError(err);
        }
      })();
    },
  });
}
