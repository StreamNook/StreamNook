export interface GlobalChatSearchController {
  open(): void;
  close(): void;
  isOpen(): boolean;
}

let activeController: GlobalChatSearchController | null = null;

export function registerGlobalChatSearchController(
  controller: GlobalChatSearchController,
): () => void {
  activeController = controller;
  return () => {
    if (activeController === controller) activeController = null;
  };
}

export function getGlobalChatSearchController(): GlobalChatSearchController | null {
  return activeController;
}
