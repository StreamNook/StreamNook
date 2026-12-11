// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const hoisted = vi.hoisted(() => ({
    openExternalMock: vi.fn<(url: string) => Promise<boolean>>(async () => true),
}));

vi.mock('@tauri-apps/api/core', () => ({
    invoke: vi.fn(async () => null),
    convertFileSrc: (p: string) => p,
}));

vi.mock('@tauri-apps/api/event', () => ({
    listen: vi.fn(async () => () => {}),
    emit: vi.fn(),
}));

vi.mock('../utils/openExternal', () => ({
    openExternal: (url: string) => hoisted.openExternalMock(url),
}));

vi.mock('../utils/spellcheck', () => ({
    isKnownChatToken: () => true,
    suggestWord: vi.fn(async () => ({ correct: true, suggestions: [] })),
    addToCustomDictionary: vi.fn(async () => {}),
}));

import { StreamContextMenu } from './StreamContextMenu';
import { useContextMenuStore } from '../stores/contextMenuStore';
import { useAppStore } from '../stores/AppStore';

describe('StreamContextMenu web search', () => {
    let container: HTMLDivElement;
    let root: Root;

    beforeEach(() => {
        hoisted.openExternalMock.mockReset();
        hoisted.openExternalMock.mockResolvedValue(true);
        useContextMenuStore.getState().closeMenu();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        useContextMenuStore.getState().closeMenu();
    });

    it('renders Search the web in selection menu, uses 260px flip width, and opens external search', async () => {
        const fakeSelection = {
            toString: () => 'hello world',
            isCollapsed: false,
            containsNode: () => true,
        };
        vi.spyOn(window, 'getSelection').mockReturnValue(fakeSelection as unknown as Selection);

        act(() => {
            useContextMenuStore.getState().openSelectionMenu(
                new MouseEvent('contextmenu', { clientX: 780, clientY: 100 }),
            );
            root.render(<StreamContextMenu />);
        });

        const menu = document.body.querySelector('.glass-flyout') as HTMLDivElement | null;
        expect(menu).not.toBeNull();
        expect(menu!.className).toContain('w-[260px]');
        expect(menu!.style.right).toBe('220px');

        const buttons = Array.from(document.body.querySelectorAll('button'));
        const searchBtn = buttons.find((b) => b.textContent?.includes('Search the web for "hello world"'));
        expect(searchBtn).toBeDefined();
        expect(searchBtn!.getAttribute('title')).toBeNull();

        await act(async () => {
            searchBtn!.click();
        });

        expect(hoisted.openExternalMock).toHaveBeenCalledWith('https://www.google.com/search?q=hello%20world');
        expect(useContextMenuStore.getState().isOpen).toBe(false);
    });

    it('shows error toast when openExternal returns false', async () => {
        hoisted.openExternalMock.mockResolvedValue(false);
        const addToast = vi.fn();
        const prevAddToast = useAppStore.getState().addToast;
        useAppStore.setState({ addToast });

        vi.spyOn(window, 'getSelection').mockReturnValue({
            toString: () => 'streamnook',
            isCollapsed: false,
            containsNode: () => true,
        } as unknown as Selection);

        act(() => {
            useContextMenuStore.getState().openSelectionMenu(
                new MouseEvent('contextmenu', { clientX: 100, clientY: 100 }),
            );
            root.render(<StreamContextMenu />);
        });

        const searchBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
            b.textContent?.includes('Search the web for "streamnook"'),
        );
        expect(searchBtn).toBeDefined();

        await act(async () => {
            searchBtn!.click();
        });

        expect(addToast).toHaveBeenCalledWith('Could not open browser for web search.', 'error');
        useAppStore.setState({ addToast: prevAddToast });
    });

    it('snapshots text input selection and never leaks password input selection', () => {
        const textInput = document.createElement('input');
        textInput.type = 'text';
        textInput.value = 'find pogchamp emote';
        document.body.appendChild(textInput);
        textInput.setSelectionRange(5, 13);

        act(() => {
            useContextMenuStore.getState().openInputMenu(
                new MouseEvent('contextmenu', { clientX: 100, clientY: 100 }),
                textInput,
            );
            root.render(<StreamContextMenu />);
        });

        expect(useContextMenuStore.getState().selectionText).toBe('pogchamp');
        expect(document.body.textContent).toContain('Search the web for "pogchamp"');
        textInput.remove();

        const pwInput = document.createElement('input');
        pwInput.type = 'password';
        pwInput.value = 'super-secret';
        document.body.appendChild(pwInput);
        pwInput.setSelectionRange(0, 12);

        act(() => {
            useContextMenuStore.getState().openInputMenu(
                new MouseEvent('contextmenu', { clientX: 100, clientY: 100 }),
                pwInput,
            );
            root.render(<StreamContextMenu />);
        });

        expect(useContextMenuStore.getState().selectionText).toBeNull();
        expect(document.body.textContent).not.toContain('Search the web');
        const menu = document.body.querySelector('.glass-flyout') as HTMLDivElement | null;
        expect(menu!.className).toContain('w-44');
        pwInput.remove();
    });
});
