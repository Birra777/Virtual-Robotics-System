import { useEffect } from 'react';
import { useAppStore } from '../store/appStore';

export interface KeyboardShortcut {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  action: () => void;
  description: string;
}

export function useKeyboardShortcuts() {
  const {
    toggleSidebar,
    toggleInspector,
    toggleTheme,
    startSimulation,
    pauseSimulation,
    stopSimulation,
    resetSimulation,
    setActiveTab,
  } = useAppStore();

  const shortcuts: KeyboardShortcut[] = [
    // UI Controls
    {
      key: 'b',
      ctrl: true,
      action: toggleSidebar,
      description: 'Toggle sidebar',
    },
    {
      key: 'i',
      ctrl: true,
      action: toggleInspector,
      description: 'Toggle inspector panel',
    },
    {
      key: 't',
      ctrl: true,
      action: toggleTheme,
      description: 'Toggle theme (light/dark)',
    },
    {
      key: '1',
      ctrl: true,
      action: () => setActiveTab('simulation'),
      description: 'Switch to simulation mode',
    },
    {
      key: '2',
      ctrl: true,
      action: () => setActiveTab('builder'),
      description: 'Switch to robot builder mode',
    },

    // Simulation Controls
    {
      key: ' ',
      action: () => {
        const { simulation } = useAppStore.getState();
        if (simulation.isRunning) {
          pauseSimulation();
        } else {
          startSimulation();
        }
      },
      description: 'Play/Pause simulation',
    },
    {
      key: 's',
      ctrl: true,
      action: startSimulation,
      description: 'Start simulation',
    },
    {
      key: 'p',
      ctrl: true,
      action: pauseSimulation,
      description: 'Pause simulation',
    },
    {
      key: 'Escape',
      action: stopSimulation,
      description: 'Stop simulation',
    },
    {
      key: 'r',
      ctrl: true,
      action: resetSimulation,
      description: 'Reset simulation',
    },

    // Builder shortcuts will be added later
    {
      key: 'Delete',
      action: () => {
        const { ui, builder, removeComponentFromBuild } = useAppStore.getState();
        if (ui.activeTab === 'builder' && ui.selectedComponent) {
          removeComponentFromBuild(ui.selectedComponent);
        }
      },
      description: 'Delete selected component',
    },
    {
      key: 'g',
      ctrl: true,
      action: () => {
        const { builder } = useAppStore.getState();
        // Toggle snap to grid
        useAppStore.setState((state) => ({
          builder: { ...state.builder, snapToGrid: !state.builder.snapToGrid },
        }));
      },
      description: 'Toggle snap to grid',
    },
  ];

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore shortcuts when typing in input fields
      const target = event.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.contentEditable === 'true'
      ) {
        return;
      }

      for (const shortcut of shortcuts) {
        const ctrlMatch = shortcut.ctrl ? event.ctrlKey || event.metaKey : !event.ctrlKey && !event.metaKey;
        const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;
        const altMatch = shortcut.alt ? event.altKey : !event.altKey;

        if (
          event.key === shortcut.key &&
          ctrlMatch &&
          shiftMatch &&
          altMatch
        ) {
          event.preventDefault();
          shortcut.action();
          break;
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);

  return { shortcuts };
}

// Hook for displaying keyboard shortcuts help
export function useKeyboardShortcutsHelp() {
  const { shortcuts } = useKeyboardShortcuts();

  const formatShortcut = (shortcut: KeyboardShortcut): string => {
    const parts = [];

    if (shortcut.ctrl) {
      parts.push(navigator.platform.includes('Mac') ? '⌘' : 'Ctrl');
    }
    if (shortcut.shift) {
      parts.push('Shift');
    }
    if (shortcut.alt) {
      parts.push(navigator.platform.includes('Mac') ? '⌥' : 'Alt');
    }

    parts.push(shortcut.key === ' ' ? 'Space' : shortcut.key);

    return parts.join(' + ');
  };

  const shortcutGroups = {
    'UI Controls': shortcuts.filter(s =>
      ['b', 'i', 't', '1', '2'].includes(s.key)
    ),
    'Simulation': shortcuts.filter(s =>
      [' ', 's', 'p', 'Escape', 'r'].includes(s.key)
    ),
    'Builder': shortcuts.filter(s =>
      ['Delete', 'g'].includes(s.key)
    ),
  };

  return { shortcutGroups, formatShortcut };
}